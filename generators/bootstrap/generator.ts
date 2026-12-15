/**
 * Copyright 2013-2026 the original author or authors from the JHipster project.
 *
 * This file is part of the JHipster project, see https://www.jhipster.tech/
 * for more information.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { Conflicter, type createConflicterTransform, createYoResolveTransform, forceYoFiles } from '@yeoman/conflicter';
import { createCommitTransform, createFileTransform } from '@yeoman/conflicter/commit';
import { zipSync } from 'fflate';
import { type FileTransform, type PipelineOptions, isFileTransform } from 'mem-fs';
import type { MemFsEditorFile, VinylMemFsEditorFile } from 'mem-fs-editor';
import { isFilePending, isFileStateDeleted, isFileStateModified } from 'mem-fs-editor/state';
import type { Options as PrettierOptions } from 'prettier';
import type { GeneratorPipelineOptions } from 'yeoman-generator';

import { isWin32 } from '../../lib/utils/index.ts';
import BaseGenerator, { CommandBaseGenerator } from '../base/index.ts';
import type { Features as BaseFeatures, Options as BaseOptions } from '../base/types.d.ts';
import { PRIORITY_NAMES, QUEUES } from '../base-application/priorities.ts';
import type { EditorMetadata } from '../base-core/api.d.ts';
import { createNeedleTransform } from '../base-core/support/needles.ts';
import type { CommitTransformFactory } from '../base-core/types.d.ts';
import { PRETTIER_EXTENSIONS } from '../generator-constants.ts';

import type command from './command.ts';
import {
  autoCrlfTransform,
  createESLintTransform,
  createForceWriteConfigFilesTransform,
  createMultiStepTransform,
  createPrettierTransform,
  createSortConfigFilesTransform,
  isGitConfigFilePath,
  isPrettierConfigFilePath,
} from './support/index.ts';
import TemplateFileFs from './support/multi-step-transform/template-file-fs.ts';

const { MULTISTEP_TRANSFORM } = PRIORITY_NAMES;
const { MULTISTEP_TRANSFORM_QUEUE } = QUEUES;

const MULTISTEP_TRANSFORM_PRIORITY = BaseGenerator.asPriority(MULTISTEP_TRANSFORM);

// Zip entries always use forward slashes, regardless of the host platform.
const toArchiveEntry = (filePath: string) => filePath.split(sep).join('/');

/**
 * Removes the folder, and the folders below it, left empty.
 * @returns whether the folder was removed
 */
const removeEmptyFolders = async (folder: string): Promise<boolean> => {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => undefined);
  if (!entries) {
    // Already removed, or not a folder.
    return false;
  }
  // Links are entries, not folders to look into.
  const removed = await Promise.all(entries.map(async entry => entry.isDirectory() && removeEmptyFolders(join(folder, entry.name))));
  if (!removed.every(Boolean)) {
    return false;
  }
  return rmdir(folder).then(
    () => true,
    () => false,
  );
};

export default class BootstrapGenerator extends CommandBaseGenerator<typeof command> {
  static readonly MULTISTEP_TRANSFORM = MULTISTEP_TRANSFORM_PRIORITY;

  upgradeCommand?: boolean;
  skipPrettier?: boolean;
  skipEslint?: boolean;
  exportApplication?: boolean;
  deferCommit?: boolean;
  /** Paths, outside of the destination root, whose files must be part of the exported archive. */
  private exportPaths: string[] = [];
  prettierExtensions: string[] = PRETTIER_EXTENSIONS.split(',');
  private lateTemplatesListener?: (filePath: string) => void;
  prettierJava = false;
  prettierOptions: PrettierOptions = { plugins: [] };
  refreshOnCommit = false;

  constructor(args?: string[], options?: BaseOptions, features?: BaseFeatures) {
    super(args, options, { uniqueGlobally: true, customCommitTask: () => this.commitTask(), ...features });
  }

  async beforeQueue() {
    // Force npm override later if needed
    this.env.options.nodePackageManager = 'npm';
    this.upgradeCommand = this.options.commandName === 'upgrade';

    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (this.delegateToBlueprint) {
      throw new Error('Only sbs blueprint is supported');
    }
  }

  get multistepTransform(): Record<string, (this: this) => unknown> {
    return {
      queueMultistepTransform() {
        this.queueMultistepTransform();
      },
    };
  }

  get [MULTISTEP_TRANSFORM_PRIORITY]() {
    return this.multistepTransform;
  }

  /**
   * Queue multi step templates transform
   */
  queueMultistepTransform() {
    const multiStepTransform = createMultiStepTransform({ log: message => this.log.debug(message) });
    const listener = (filePath: string) => {
      if (multiStepTransform.templateFileFs.isTemplate(filePath)) {
        this.env.sharedFs.removeListener('change', listener);
        this.queueMultistepTransform();
      }
    };

    this.queueTask({
      method: async () => {
        await this.pipeline(
          {
            name: 'applying multi-step templates',
            filter: file => isFileStateModified(file) && multiStepTransform.templateFileFs.isTemplate(file.path),
            refresh: true,
            resolveConflict: (current, newFile) => (isFileStateModified(current) ? current : newFile),
          },
          multiStepTransform,
        );

        this.env.sharedFs.on('change', listener);
      },
      taskName: MULTISTEP_TRANSFORM_QUEUE,
      queueName: MULTISTEP_TRANSFORM_QUEUE,
      once: true,
    });
  }

  async commitTask() {
    // The transforms the generators add to the commit apply whatever its destination: the disk, the archive or the parent.
    const factories: CommitTransformFactory[] = this.env.findFeature('commitTransformFactory').map(({ feature }) => feature);
    if (this.deferCommit) {
      await this.deferSharedFs(...factories);
    } else if (this.exportApplication) {
      await this.exportSharedFs(...factories);
    } else {
      await this.commitSharedFs({ refresh: this.refreshOnCommit }, ...factories);
    }
    this.logLateTemplates();
  }

  /**
   * A multi-step template written after the commit is never merged.
   */
  private logLateTemplates() {
    if (this.lateTemplatesListener) return;
    const templateFileFs = new TemplateFileFs();
    this.lateTemplatesListener = (filePath: string) => {
      if (templateFileFs.isTemplate(filePath)) {
        this.log.debug(`The template ${filePath} was written after the commit, it will not be merged.`);
      }
    };
    this.env.sharedFs.on('change', this.lateTemplatesListener);
  }

  /**
   * Serializes the in-memory application to a single zip archive instead of committing it to disk.
   *
   * Reuses the {@link commitSharedFs} pipeline so the archived files go through the same transforms as a
   * regular generation (prettier, eslint, needles, ...); only the disk-commit transforms (`forceYoFiles`,
   * conflicter, commit) are skipped and replaced by an in-memory collector.
   *
   * This lets server-side consumers generate from an untrusted `.yo-rc.json` without the generator writing
   * attacker-controlled paths onto the host filesystem: every generated path becomes a zip entry (data),
   * not a real file write.
   */
  async exportSharedFs(...factories: CommitTransformFactory[]) {
    const entries: Record<string, Uint8Array> = {};
    await this.commitSharedFs({ exportFiles: entries }, ...factories);
    const archivePath = this.destinationPath('export-application.zip');
    await writeFile(archivePath, zipSync(entries));
    this.log.ok(`application exported to ${archivePath} (${Object.keys(entries).length} files)`);
  }

  /**
   * Applies the commit transforms without writing anything, leaving the files pending in this environment's mem-fs.
   *
   * A parent generator running the application in a child environment (`jhipster jdl` with multiple applications) then
   * copies the pending files to its own mem-fs and exports them along with the rest of the workspace.
   */
  async deferSharedFs(...factories: CommitTransformFactory[]) {
    await this.commitSharedFs({ defer: true }, ...factories);
  }

  /**
   * Registers a path whose files must be part of the exported archive.
   *
   * Deployments are generated in a destination root of their own (`jhipster jdl` composes them with a
   * `destinationRoot` option), which is not necessarily below the root being exported.
   */
  registerExportPath(exportPath: string) {
    const resolved = resolve(exportPath);
    if (!this.isOutsidePath(this.destinationPath(), resolved) || this.exportPaths.some(path => !this.isOutsidePath(path, resolved))) {
      // Already exported, through the destination root or through a registered parent path.
      return;
    }

    // Keep a single entry per tree: the registered paths below the new one are exported through it.
    this.exportPaths = this.exportPaths.filter(path => this.isOutsidePath(resolved, path));
    this.exportPaths.push(resolved);
  }

  /**
   * Returns the archive entry a file must be written at, or `undefined` when the file is not exportable.
   */
  private exportEntryName(root: string, filePath: string): string | undefined {
    if (!this.isOutsidePath(root, filePath)) {
      return toArchiveEntry(relative(root, filePath));
    }
    const exportPath = this.exportPaths.find(exportPath => !this.isOutsidePath(exportPath, filePath));
    // A registered path is not below the archive root, keep its folder name so the entries don't escape the archive.
    return exportPath === undefined ? undefined : toArchiveEntry(join(basename(exportPath), relative(exportPath, filePath)));
  }

  private isOutsidePath(root: string, filePath: string): boolean {
    const relativePath = relative(root, filePath);
    return isAbsolute(relativePath) || relativePath === '..' || relativePath.startsWith(`..${sep}`);
  }

  /**
   * Collects committed files into `entries` (a zip-entries map) instead of writing them to disk.
   * Files resolving outside the destination root are warned about and ignored.
   */
  private createExportTransform(
    entries: Record<string, Uint8Array>,
    fileTransformOptions?: ReturnType<Conflicter['getTransformOptions']>,
  ): FileTransform<MemFsEditorFile> {
    const root = this.destinationPath();
    return createFileTransform<MemFsEditorFile>(
      'export',
      file => {
        const entry = this.exportEntryName(root, file.path);
        if (entry === undefined) {
          this.log.warn(`Ignoring file outside of the destination root: ${file.path}`);
          return;
        }
        entries[entry] = new Uint8Array(file.contents!);
      },
      // Deleted files have nothing to add to a fresh archive, only the modified ones are exported.
      fileTransformOptions,
    );
  }

  /**
   * Commits the MemFs to the disc.
   */
  async commitSharedFs(
    {
      exportFiles,
      defer,
      ...options
    }: PipelineOptions<MemFsEditorFile> & { exportFiles?: Record<string, Uint8Array>; defer?: boolean } = {},
    ...factories: CommitTransformFactory[]
  ) {
    const exportMode = Boolean(exportFiles);
    // Neither export nor defer write to disk, the disk only transforms must be skipped in both.
    const diskMode = !exportMode && !defer;
    // The legacy folders of the files the commit removes, removed once left empty, see `removeFolder` at base-core.
    const legacyFolders = new Set<string>();
    const { autoCrlf = isWin32, devBlueprintEnabled, skipYoResolve } = this.options;
    const pipelineOptions: GeneratorPipelineOptions = {
      refresh: false,
      // Every file passes through: the transforms of the generators read files that are not pending, like the jdl store export
      // reads the entities it imported, and the transforms of the commit act on the pending ones only.
      pendingFiles: false,
      ...options,
      // Disable progress since it blocks stdin.
      disabled: true,
    };

    let customizeActions: NonNullable<Parameters<typeof createConflicterTransform>[1]>['customizeActions'];
    if (devBlueprintEnabled && diskMode) {
      customizeActions = (actions, { separator }) => {
        return [
          ...(actions as any),
          ...(separator ? [separator()] : []),
          {
            key: 't',
            name: 'apply to template',
            value: async ({ file }) => {
              const { applyChangesToFileOrCopy } = await import('../../lib/ci/apply-patch-to-template.ts');

              if ((file as VinylMemFsEditorFile).history?.[0] && file.conflicterData?.diskContents) {
                const templateFile = (file as VinylMemFsEditorFile).history[0];
                if (file.contents) {
                  const oldFileContents = file.conflicterData.diskContents.toString();
                  const newFileContents = file.contents.toString();

                  applyChangesToFileOrCopy({ templateFile, oldFileContents, newFileContents });
                } else {
                  await rm(templateFile, { force: true });
                }
              }

              return 'skip';
            },
          },
        ];
      };
    }

    const { yoResolveFileName, ...conflicterOptions } = (this.env.conflicterOptions ?? {}) as NonNullable<
      Parameters<typeof createConflicterTransform>[1]
    >;
    const conflicter = new Conflicter(this.env.adapter, { ...conflicterOptions, customizeActions });
    // The options of the conflicter for the file transforms of the commit, like how they record their pass in the file state.
    const fileTransformOptions = conflicter.getTransformOptions();

    const commitTransforms = factories.map(factory => {
      const created = factory({ fileTransformOptions });
      if (Array.isArray(created) || isFileTransform(created as any)) {
        throw new Error('The commitTransformFactory feature must return an object with the transforms: { configFiles, transforms }.');
      }
      return created;
    });
    const configFilters = commitTransforms.flatMap(({ configFiles }) => (configFiles ? [configFiles.filter] : []));
    if (!this.skipPrettier) {
      configFilters.push(file => isPrettierConfigFilePath(file.path));
    }
    const configTransforms = commitTransforms.flatMap(({ configFiles }) => configFiles?.transforms ?? []);
    const transforms = commitTransforms.flatMap(({ transforms = [] }) => transforms);

    // A stream runs in one pipeline only, create them for each one.
    const createFileTransforms = async (): Promise<FileTransform<MemFsEditorFile>[]> => {
      const ignoreErrors = this.options.ignoreErrors || this.upgradeCommand;
      return [
        ...(skipYoResolve ? [] : [createYoResolveTransform()]),
        // forceYoFiles only matters when committing to disk through the conflicter, skip it otherwise.
        ...(diskMode ? [forceYoFiles()] : []),
        createSortConfigFilesTransform(undefined, { fileTransformOptions }),
        createForceWriteConfigFilesTransform(),
        // Needles are removed from the files whose project enabled `removeNeedles`, see `editorMetadata` at base-core.
        createNeedleTransform({ filter: file => Boolean(file.editorMetadata?.removeNeedles), fileTransformOptions }),
        ...(this.skipEslint ?
          []
        : [await createESLintTransform.call(this, { ignoreErrors, cwd: this.destinationPath(), fileTransformOptions })]),
        ...(this.skipPrettier ?
          []
        : [
            await createPrettierTransform.call(this, {
              ignoreErrors,
              prettierPackageJson: true,
              prettierJava: this.prettierJava,
              // For .properties files written with the `prettier` editor metadata, like sonar-project.properties.
              prettierProperties: true,
              extensions: this.prettierExtensions.join(','),
              prettierOptions: this.prettierOptions,
              // Export and defer don't write the prettier config files to disk.
              configFromMemFs: !diskMode,
              fileTransformOptions,
            }),
          ]),
        ...(autoCrlf ? [await autoCrlfTransform({ fileTransformOptions })] : []),
      ];
    };

    const createDestinationTransforms = (): FileTransform<MemFsEditorFile>[] => {
      if (defer) {
        // Nothing to do, the files are left pending for the parent generator.
        return [];
      }
      if (exportMode) {
        // Collect the transformed files in memory instead of committing them to disk.
        return [this.createExportTransform(exportFiles!, fileTransformOptions)];
      }
      return [
        conflicter.createTransform({ yoResolveFileName }),
        // The commit removes the files of the deletions the conflicter didn't skip, collect their legacy folders.
        createFileTransform<MemFsEditorFile>(
          'legacy-folders',
          file => {
            const { legacyFolder } = (file.editorMetadata ?? {}) as EditorMetadata;
            if (legacyFolder) {
              legacyFolders.add(legacyFolder);
            }
          },
          {
            ...fileTransformOptions,
            modifiedOnly: false,
            // The configuration files are already committed.
            filter: file => (isFilePending(file) ? isFileStateDeleted(file) : Boolean(file.committed) && file.stateCleared === 'deleted'),
          },
        ),
        createCommitTransform(),
      ];
    };

    if (autoCrlf && diskMode) {
      this.log.info('autoCrlf is enabled, line endings will be detected and normalized');
      // The transforms of the generators are left to the commit of the other files: a stream runs in one pipeline only, and the
      // ones that read every file, like the jdl store export, would take the git configuration files for the whole application.
      await this.pipeline(
        {
          ...pipelineOptions,
          filter: file => isGitConfigFilePath(file.path),
        },
        ...(await createFileTransforms()),
        ...createDestinationTransforms(),
      );
    }

    if (diskMode) {
      await this.pipeline(
        pipelineOptions,
        // Commit the config files, which can be refused, before transforming the others.
        ...(configFilters.length > 0 ?
          [
            conflicter.createBlockingCommitTransform<MemFsEditorFile>({
              filter: file => configFilters.some(filter => filter(file)),
              yoResolveFileName,
              transforms: [...configTransforms, ...(await createFileTransforms())],
            }),
          ]
        : []),
        ...transforms,
        ...(await createFileTransforms()),
        ...createDestinationTransforms(),
      );
    } else {
      const { filter = () => true } = pipelineOptions;
      const isConfigFile = (file: MemFsEditorFile) => configFilters.some(filter => filter(file));
      if (configFilters.length > 0) {
        // Nothing is committed, the config files are only transformed before the others.
        await this.pipeline(
          { ...pipelineOptions, refresh: false, filter: file => filter(file) && isConfigFile(file) },
          ...configTransforms,
          ...(await createFileTransforms()),
          ...createDestinationTransforms(),
        );
      }
      await this.pipeline(
        { ...pipelineOptions, filter: file => filter(file) && !isConfigFile(file) },
        ...transforms,
        ...(await createFileTransforms()),
        ...createDestinationTransforms(),
      );
    }

    if (diskMode) {
      for (const legacyFolder of legacyFolders) {
        await removeEmptyFolders(legacyFolder);
      }
      this.log.ok('files committed to disk');
    }
  }
}
