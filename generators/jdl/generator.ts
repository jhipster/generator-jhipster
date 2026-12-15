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
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

import { type Store as MemFs, create as createMemFs } from 'mem-fs';
import { type MemFsEditor, type MemFsEditorFile, create as createMemFsEditor } from 'mem-fs-editor';
import { isFilePending } from 'mem-fs-editor/state';

import { downloadJdlFile } from '../../cli/download.ts';
import EnvironmentBuilder from '../../cli/environment-builder.ts';
import { CLI_NAME } from '../../cli/utils.ts';
import type { YoRcFileContent } from '../../lib/constants/yeoman.ts';
import { type ApplicationWithEntities, createImporterFromContent } from '../../lib/jdl/jdl-importer.ts';
import { normalizeBlueprintName } from '../../lib/utils/blueprint-name.ts';
import { upperFirst } from '../../lib/utils/string-utils.ts';
import { mergeConfigContent, mergeYoRcContent } from '../../lib/utils/yo-rc.ts';
import { updateApplicationEntitiesTransform } from '../base-application/support/update-application-entities-transform.ts';
import BaseCoreGenerator from '../base-core/index.ts';
import { optionsForAnotherProject } from '../base-core/internal/index.ts';
import type { Features as CoreFeatures } from '../base-core/types.d.ts';
import type { Options as BootstrapOptions } from '../bootstrap/types.d.ts';
import { GENERATOR_JHIPSTER, JHIPSTER_CONFIG_DIR } from '../generator-constants.ts';
import type { Options as GitOptions } from '../git/types.d.ts';

import { allNewApplications, resolveJDLDefinitionsOf } from './internal/index.ts';
import type { Config as JdlConfig, Options as JdlOptions } from './types.ts';

/**
 * Add jdl extension to the file
 */
const toJdlFile = (file: string): string => {
  if (!extname(file)) {
    return `${file}.jdl`;
  }
  return file;
};

type ApplicationWithEntitiesAndPath = ApplicationWithEntities & { folder?: string; sharedFs?: MemFs<MemFsEditorFile> };

/**
 * Keeps the back reference name an entity file has for a relationship the jdl gives again without one: the relationships of
 * the jdl replace the ones of the file, and a jdl written before the name was saved does not have it. The name is the saved
 * one, or the one the relationship of the file gives, so its fields and columns keep their names.
 */
const keepBackReferenceNames = (oldConfig: { relationships?: any[] }, entity: { relationships?: any[] }): void => {
  for (const relationship of entity.relationships ?? []) {
    if (relationship.otherEntityRelationshipName || relationship.options?.backReferenceName !== undefined) continue;
    const oldRelationship = oldConfig.relationships?.find(
      old => old.relationshipName === relationship.relationshipName && old.otherEntityName === relationship.otherEntityName,
    );
    const backReferenceName = oldRelationship?.options?.backReferenceName ?? oldRelationship?.otherEntityRelationshipName;
    if (backReferenceName !== undefined) {
      relationship.options = { ...relationship.options, backReferenceName };
    }
  }
};

/** Keeps the field of the document an entity file has for a relationship the jdl gives again without one, as the back reference names. */
const keepDocumentFieldNames = (oldConfig: { relationships?: any[] }, entity: { relationships?: any[] }): void => {
  for (const relationship of entity.relationships ?? []) {
    if (relationship.options?.documentFieldName !== undefined) continue;
    const documentFieldName = oldConfig.relationships?.find(
      old => old.relationshipName === relationship.relationshipName && old.otherEntityName === relationship.otherEntityName,
    )?.options?.documentFieldName;
    if (documentFieldName !== undefined) {
      relationship.options = { ...relationship.options, documentFieldName };
    }
  }
};

/**
 * Generates the applications, the entities and the deployments of jdl files.
 *
 * It is not blueprinted: a blueprint customizing it provides a jdl generator of its own, composing this one, and registers
 * it in its cli. The applications it generates in their own folders use the blueprints their jdl declares, not the ones
 * given to it.
 */
export default class JdlGenerator extends BaseCoreGenerator<JdlConfig, JdlOptions> {
  jdlFiles?: string[];
  inline?: string;
  jdlContents: string[] = [];
  entrypointGenerator = `${CLI_NAME}:app`;
  entitiesGenerator = 'entities';
  workspacesGenerator = 'workspaces';

  constructor(args?: string[], options?: JdlOptions, features?: CoreFeatures) {
    // It takes no blueprint: the applications it generates take theirs.
    super(args, options, { autoDelegateToBlueprint: false, ...features });
  }

  interactive?: boolean;
  jsonOnly?: boolean;
  ignoreApplication?: boolean;
  ignoreDeployments?: boolean;
  skipSampleRepository?: boolean;
  force?: boolean;
  reproducible?: boolean;
  createEnvBuilder = EnvironmentBuilder.createDefaultBuilder;
  existingProject?: boolean;

  applications!: ApplicationWithEntitiesAndPath[];
  exportedApplicationsWithEntities!: Record<string, ApplicationWithEntities>;
  exportedEntities!: any[];
  exportedDeployments!: any[];

  async beforeQueue() {
    // The bootstrap generator commits the files the jdl writes, the configuration files sorted.
    const bootstrapGenerator = await this.composeWithJHipster('bootstrap');
    bootstrapGenerator.registerExportPath?.(this.destinationPath());
  }

  get initializing() {
    return this.asAnyTaskGroup({
      loadArguments() {
        if (this.jdlFiles) {
          this.log.verboseInfo('Generating jdls', ...this.jdlFiles);
        }
      },
      initializeOptions() {
        // The cli gives the builder of its environment: the applications are generated in environments built like it,
        // with its blueprints and lookups.
        if (this.options.createEnvBuilder) {
          this.createEnvBuilder = this.options.createEnvBuilder;
        }
      },
      existingProject() {
        this.existingProject = this.jhipsterConfig.baseName !== undefined && this.config.existed;
      },
      checkOptions() {
        if (!this.skipChecks && !this.inline && !this.jdlFiles?.length) {
          throw new Error('At least one jdl file is required.');
        }
      },
    });
  }

  get [BaseCoreGenerator.INITIALIZING]() {
    return this.initializing;
  }

  get configuring() {
    return this.asAnyTaskGroup({
      async downloadJdlFiles() {
        if (this.jdlFiles) {
          this.jdlFiles = await Promise.all(
            this.jdlFiles.map(toJdlFile).map(async filename => {
              try {
                // A jdl file is read where it is, outside the destination too.
                this.readDestination(filename, { allowOutsideRoot: true });
              } catch {
                this.log.warn(`File not found: ${filename}. Attempting download from jdl-samples repository`);
                const downloadedFile = await downloadJdlFile(filename, { skipSampleRepository: this.skipSampleRepository });
                // The file has null content at mem-fs, update with actual content.
                this.writeDestination(downloadedFile, (await readFile(downloadedFile)).toString());
                return downloadedFile;
              }
              return filename;
            }),
          );
        }
      },
      readJdlFiles() {
        if (this.inline) {
          this.jdlContents.push(this.inline);
        }
        for (const jdlFile of this.jdlFiles ?? []) {
          this.jdlContents.push(this.readDestination(jdlFile, { allowOutsideRoot: true }) ?? '');
        }
      },
      parseJDL() {
        // The blueprints option, which the base command declares.
        const { blueprints } = this.options as { blueprints?: string };
        const importer = createImporterFromContent(
          this.jdlContents.join('\n'),
          {
            applicationName: this.options.baseName ?? (this.existingProject ? this.jhipsterConfig.baseName : undefined),
            applicationType: this.options.applicationType ?? (this.existingProject ? this.jhipsterConfig.applicationType : undefined),
            // Deployment configuration is written through the in-memory file system, like the application one.
            skipDeploymentFileGeneration: true,
          },
          // The cli passes the definitions; run through the environment with blueprints, they are built as the cli does.
          this.options.jdlDefinitions ??
            (blueprints ?
              resolveJDLDefinitionsOf({
                blueprints,
                entrypointGenerator: this.entrypointGenerator,
                getGeneratorMeta: namespace => this.env.getGeneratorMeta(namespace),
              })
            : undefined),
        );

        const importState = importer.import();

        this.exportedDeployments = importState.exportedDeployments;
        this.exportedEntities = importState.exportedEntities;
        this.exportedApplicationsWithEntities = importState.exportedApplicationsWithEntities;

        const applicationsWithEntities = Object.values(importState.exportedApplicationsWithEntities);
        this.applications =
          applicationsWithEntities.length === 1 ?
            applicationsWithEntities
          : [
              ...applicationsWithEntities.filter((app: ApplicationWithEntitiesAndPath) => app.config.applicationType === 'gateway'),
              ...applicationsWithEntities.filter((app: ApplicationWithEntitiesAndPath) => app.config.applicationType !== 'gateway'),
            ];
      },
      configure() {
        const nrApplications = this.applications.length;
        const allNew = allNewApplications(this.applications);
        const interactiveFallback = !allNew;

        this.interactive ??= interactiveFallback;
        this.force = (this.options.force ?? (nrApplications > 0 && allNew)) ? true : undefined;
        this.reproducible = allNew;
      },
      customizeApplication() {
        for (const app of this.applications) {
          app.config.entities = app.entities.map(entity => entity.name);
        }
        if (this.applications.length > 1) {
          for (const app of this.applications) {
            app.folder = app.config.baseName;
            if (!this.interactive && !this.jsonOnly && !this.ignoreApplication) {
              app.sharedFs = createMemFs();
            }
          }
        }
      },
      async generateJson() {
        if (this.applications.length === 0) {
          this.writeConfig({ entities: this.exportedEntities });
          await this.env.sharedFs.pipeline(
            { refresh: true },
            updateApplicationEntitiesTransform({ destinationPath: this.destinationPath(), throwOnMissingConfig: false }),
          );
        } else {
          this.writeConfig(...this.applications.map(app => (this.ignoreApplication ? { ...app, config: undefined } : app)));
        }

        if (!this.ignoreDeployments) {
          // Deployment configuration must be in place before the workspaces generator looks deployments up.
          for (const deployment of this.exportedDeployments ?? []) {
            this.writeDeploymentConfig(deployment[GENERATOR_JHIPSTER].deploymentType, deployment);
          }
        }
      },
      async generate() {
        if (this.jsonOnly) {
          return;
        }

        const generatorOptions: any = { defaults: true, reproducible: this.options.reproducible ?? this.reproducible, force: this.force };

        if (this.ignoreApplication !== false && (this.ignoreApplication || this.applications.length === 0)) {
          if (this.applications.length === 0) {
            const entities = this.exportedEntities;
            await this.composeWithJHipster(this.entitiesGenerator, {
              generatorArgs: entities.map(entity => entity.name),
              generatorOptions: {
                ...generatorOptions,
                // Generation should match entities command behavior.
                commandName: 'entities',
              },
            });
          } else {
            for (const app of this.applications) {
              await this.composeWithJHipster(this.entitiesGenerator, {
                generatorArgs: app.entities.map(entity => entity.name),
                generatorOptions: {
                  ...generatorOptions,
                  destinationRoot: app.folder ? this.destinationPath(app.folder) : undefined,
                },
              });
            }
          }
        } else if (this.applications.length > 1) {
          this.log.info(`Generating ${this.applications.length} applications`);
          await this.composeWithJHipster(this.workspacesGenerator as 'workspaces', {
            generatorOptions: {
              /** TODO types contains appsFolders which is not correctly handled, {@see file:../workspaces/command.ts} */
              workspacesFolders: this.applications.map(app => app.folder!),
              generateApplications: async (workspacesOptions: Record<string, unknown>) =>
                this.runNonInteractive(this.applications, { ...generatorOptions, ...workspacesOptions }),
            } as any,
          });
        } else {
          this.log.info('Generating 1 application');
          await this.composeWithJHipster(this.entrypointGenerator, { generatorOptions });
        }
      },
    });
  }

  get [BaseCoreGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get end() {
    return this.asAnyTaskGroup({
      async generateDeployments() {
        if (!this.exportedDeployments?.length) {
          this.log.info('No deployment configured');
          return;
        }
        if (this.ignoreDeployments) {
          this.log.info(`Ignoring ${this.exportedDeployments.length} deployments`);
          return;
        }

        this.log.info(`Generating ${this.exportedDeployments.length} deployments`);
        for (const deployment of this.exportedDeployments) {
          const deploymentConfig = deployment[GENERATOR_JHIPSTER];
          const { deploymentType } = deploymentConfig;
          this.log.debug(`Generating deployment: ${JSON.stringify(deploymentConfig, null, 2)}`);

          // The deployment generator delegates to the one of the deploymentType, in the folder named after it.
          await this.composeWithJHipster('deployment', {
            generatorOptions: {
              destinationRoot: this.destinationPath(deploymentType),
              force: true,
            },
          });
        }
      },
    });
  }

  get [BaseCoreGenerator.END]() {
    return this.end;
  }

  async runNonInteractive(applications: ApplicationWithEntitiesAndPath[], options: any) {
    // The archive is written once, by the workspace root, children defer their commit and hand the files over.
    const deferCommit = Boolean((this.options as BootstrapOptions).exportApplication) && applications.length > 1;
    await Promise.all(
      applications.map(async application => {
        const rootCwd = this.destinationPath();
        const cwd = application.folder ? this.destinationPath(application.folder) : rootCwd;
        const adapter = this.env.adapter.newAdapter?.() ?? this.env.adapter;
        const envOptions: any = { cwd, logCwd: rootCwd, sharedFs: application.sharedFs, adapter };
        // Each application uses the blueprints its jdl declares, stored in its own .yo-rc.json, not the ones of the cli.
        const generatorOptions: any = { ...optionsForAnotherProject(this.options), ...options, skipPriorities: ['prompting'] };

        if (deferCommit) {
          generatorOptions.exportApplication = undefined;
          generatorOptions.deferCommit = true;
        }

        // Install should happen at the root of the monorepository. Force skip install at children.
        if ((this.options as GitOptions).monorepository) {
          generatorOptions.skipInstall = true;
        }
        const envBuilder = await this.createEnvBuilder(envOptions, { disableBlueprints: this.options.disableBlueprints });
        const env = envBuilder.getEnvironment();
        await env.run([this.entrypointGenerator], generatorOptions);

        if (deferCommit && application.sharedFs) {
          // Every environment commits its own mem-fs: the files must be moved to this environment's mem-fs before it
          // commits, otherwise they are never exported.
          this.adoptPendingFiles(application.sharedFs);
        }
      }),
    );
  }

  /**
   * Moves the files a child environment left pending to this environment's mem-fs, so that they are committed
   * (exported) with the rest of the workspace.
   */
  private adoptPendingFiles(childFs: MemFs<MemFsEditorFile>) {
    childFs.each(file => {
      if (isFilePending(file)) {
        this.env.sharedFs.add(file);
      }
    });
  }

  /**
   * Writes the deployment `.yo-rc.json` through the in-memory file system, so that it goes through the commit
   * pipeline like every other generated file.
   */
  writeDeploymentConfig(deploymentType: string, deployment: Record<string, any>) {
    const configFile = this.destinationPath(deploymentType, '.yo-rc.json');
    const oldConfig: YoRcFileContent = this.fs.readJSON(configFile, {}) as YoRcFileContent;
    this.fs.writeJSON(configFile, mergeYoRcContent(oldConfig, deployment as YoRcFileContent));
  }

  writeConfig(...applications: Partial<ApplicationWithEntitiesAndPath>[]) {
    for (const application of applications) {
      const { folder = '', entities = [], sharedFs } = application;
      let { config, namespaceConfigs } = application;

      const appPath = folder ? `${folder}/` : folder;
      const fs: MemFsEditor = sharedFs ? createMemFsEditor(sharedFs) : this.fs;
      if (config) {
        const configFile = this.destinationPath(`${appPath}.yo-rc.json`);
        const oldConfig: YoRcFileContent = fs.readJSON(configFile, {}) as YoRcFileContent;
        if (Array.isArray(config.blueprints)) {
          config = {
            ...config,
            blueprints: config.blueprints.map(({ name, ...remaining }) => ({ ...remaining, name: normalizeBlueprintName(name) })),
          };
        }
        if (namespaceConfigs) {
          namespaceConfigs = Object.fromEntries(
            Object.entries(namespaceConfigs).map(([ns, config]) => [normalizeBlueprintName(ns), config]),
          );
        }

        fs.writeJSON(configFile, mergeYoRcContent(oldConfig, { ...namespaceConfigs, [GENERATOR_JHIPSTER]: config }));
      }
      for (const entity of entities) {
        const configFile = this.destinationPath(`${appPath}${JHIPSTER_CONFIG_DIR}/${upperFirst(entity.name)}.json`);
        // An entity written before, in memory or on the disk, keeps what the jdl does not state, like its changelog date.
        const oldConfig: any = fs.readJSON(configFile, {});
        keepBackReferenceNames(oldConfig, entity);
        keepDocumentFieldNames(oldConfig, entity);
        fs.writeJSON(configFile, mergeConfigContent(oldConfig, entity));
      }
    }
  }
}
