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
import type { FileTransform, PipelineOptions } from 'mem-fs';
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

const { MULTISTEP_TRANSFORM, PRE_CONFLICTS } = PRIORITY_NAMES;
const { MULTISTEP_TRANSFORM_QUEUE, PRE_CONFLICTS_QUEUE } = QUEUES;

const MULTISTEP_TRANSFORM_PRIORITY = BaseGenerator.asPriority(MULTISTEP_TRANSFORM);
const PRE_CONFLICTS_PRIORITY = BaseGenerator.asPriority(PRE_CONFLICTS);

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

  static readonly PRE_CONFLICTS = PRE_CONFLICTS_PRIORITY;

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

  get preConflicts(): Record<string, (this: this) => unknown> {
    return {
      queueCommitPrettierConfig() {
        this.queueCommitPrettierConfig();
      },
    };
  }

  get [PRE_CONFLICTS_PRIORITY]() {
    return this.preConflicts;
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

  queueCommitPrettierConfig() {
    const listener = (filePath: string): void => {
      if (isPrettierConfigFilePath(filePath)) {
        this.env.sharedFs.removeListener('change', listener);
        this.queueCommitPrettierConfig();
      }
    };

    this.queueTask({
      method: async () => {
        await this.commitPrettierConfig();
        this.env.sharedFs.on('change', listener);
      },
      taskName: 'commitPrettierConfig',
      queueName: PRE_CONFLICTS_QUEUE,
      once: true,
    });
  }

  async commitPrettierConfig() {
    if (this.exportApplication || this.deferCommit) {
      // Nothing is written to disk; the prettier config files are captured with the rest of the application.
      return;
    }
    await this.commitSharedFs({
      log: 'prettier configuration files committed to disk',
      filter: file => isPrettierConfigFilePath(file.path),
    });
  }

  async commitTask() {
    // The transforms the generators add to the commit apply whatever its destination: the disk, the archive or the parent.
    const transforms: FileTransform<MemFsEditorFile>[] = this.env.findFeature('commitTransformFactory').flatMap(({ feature }) => feature());
    if (this.deferCommit) {
      await this.deferSharedFs(...transforms);
    } else if (this.exportApplication) {
      await this.exportSharedFs(...transforms);
    } else {
      await this.commitSharedFs({ refresh: this.refreshOnCommit }, ...transforms);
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
  async exportSharedFs(...transforms: FileTransform<MemFsEditorFile>[]) {
    const entries: Record<string, Uint8Array> = {};
    await this.commitSharedFs({ exportFiles: entries }, ...transforms);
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
  async deferSharedFs(...transforms: FileTransform<MemFsEditorFile>[]) {
    await this.commitSharedFs({ defer: true }, ...transforms);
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
      log,
      exportFiles,
      defer,
      ...options
    }: PipelineOptions<MemFsEditorFile> & { log?: string; exportFiles?: Record<string, Uint8Array>; defer?: boolean } = {},
    ...transforms: FileTransform<MemFsEditorFile>[]
  ) {
    const exportMode = Boolean(exportFiles);
    // Neither export nor defer write to disk, the disk only transforms must be skipped in both.
    const diskMode = !exportMode && !defer;
    // The legacy folders of the files the commit removes, removed once left empty, see `removeFolder` at base-core.
    const legacyFolders = new Set<string>();
    const { autoCrlf = isWin32, devBlueprintEnabled, skipYoResolve } = this.options;
    const pipelineOptions: GeneratorPipelineOptions = {
      refresh: false,
      // Let pending files pass through.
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

    // Holds back the files that are not pending, which the commit has nothing to do with.
    const createPendingFilesFilter = () =>
      createFileTransform<MemFsEditorFile>('pending-files', file => isFilePending(file), {
        ...fileTransformOptions,
        modifiedOnly: false,
      });

    const createTransformStreams = async () => {
      const transformStreams: FileTransform<MemFsEditorFile>[] = [];
      if (!skipYoResolve) {
        transformStreams.push(createYoResolveTransform());
      }

      transformStreams.push(
        // forceYoFiles only matters when committing to disk through the conflicter, skip it otherwise.
        ...(diskMode ? [forceYoFiles()] : []),
        createSortConfigFilesTransform(undefined, { fileTransformOptions }),
        createForceWriteConfigFilesTransform(),
        // Needles are removed from the files whose project enabled `removeNeedles`, see `editorMetadata` at base-core.
        createNeedleTransform({ filter: file => Boolean(file.editorMetadata?.removeNeedles), fileTransformOptions }),
      );

      const ignoreErrors = this.options.ignoreErrors || this.upgradeCommand;
      if (!this.skipEslint) {
        transformStreams.push(await createESLintTransform.call(this, { ignoreErrors, cwd: this.destinationPath(), fileTransformOptions }));
      }
      if (!this.skipPrettier) {
        transformStreams.push(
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
        );
      }

      if (autoCrlf) {
        transformStreams.push(await autoCrlfTransform({ fileTransformOptions }));
      }

      if (defer) {
        // Nothing to do, the files are left pending for the parent generator.
      } else if (exportMode) {
        // Collect the transformed files in memory instead of committing them to disk.
        transformStreams.push(this.createExportTransform(exportFiles!, fileTransformOptions));
      } else {
        transformStreams.push(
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
            { ...fileTransformOptions, modifiedOnly: false, filter: file => isFileStateDeleted(file) },
          ),
          createCommitTransform(),
        );
      }

      return transformStreams;
    };

    if (autoCrlf && diskMode) {
      this.log.info('autoCrlf is enabled, line endings will be detected and normalized');
      await this.pipeline(
        {
          ...pipelineOptions,
          filter: file => isGitConfigFilePath(file.path),
        },
        ...transforms,
        // Filter out pending files.
        createPendingFilesFilter(),
        ...(await createTransformStreams()),
      );
    }

    await this.pipeline(
      pipelineOptions,
      ...transforms,
      // Filter out pending files.
      createPendingFilesFilter(),
      ...(await createTransformStreams()),
    );
    if (diskMode) {
      for (const legacyFolder of legacyFolders) {
        await removeEmptyFolders(legacyFolder);
      }
      this.log.ok(log ?? 'files committed to disk');
    }
  }
}
