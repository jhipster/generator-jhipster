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
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

import chalk from 'chalk';
import isEqual from 'lodash-es/isEqual.js';
import { lt as semverLessThan } from 'semver';

import { lookupBlueprintsConfigs } from '../../lib/command/lookup-commands-configs.ts';
import type {
  ExportGeneratorOptionsFromCommand,
  ExportStoragePropertiesFromCommand,
  JHipsterConfigs,
  ParsableCommand,
} from '../../lib/command/types.ts';
import { packageJson } from '../../lib/index.ts';
import { getGeneratorAlias } from '../../lib/resolver/blueprint-aliases.ts';
import { requireGeneratorCommand } from '../../lib/resolver/generator-command.ts';
import { normalizeBlueprintName } from '../../lib/utils/blueprint-name.ts';
import { packageNameToNamespace } from '../../lib/utils/index.ts';
import type { EditorMetadata } from '../base-core/api.ts';
import CoreGenerator from '../base-core/index.ts';
import { PRIORITY_NAMES } from '../base-core/priorities.ts';
import type { CustomObjectsOf, GenericTask, TaskGroup } from '../base-core/types.ts';
import { isDockerComposeAvailable } from '../docker/support/check-docker.ts';
import { GENERATOR_JHIPSTER } from '../generator-constants.ts';

import { getBlueprintsResolver } from './internal/index.ts';
import {
  NEXT_VERSION_MIGRATIONS,
  type NextVersionMigration,
  getStoredJHipsterMigrations,
  getStoredJHipsterVersion,
  isJHipsterCheckout,
  isStoredMigrationPending,
} from './internal/stored-version.ts';
import {
  CONTEXT_DATA_BLUEPRINTS_TO_COMPOSE,
  CONTEXT_DATA_EXISTING_PROJECT,
  CONTEXT_DATA_REPRODUCIBLE_TIMESTAMP,
  LOCAL_BLUEPRINT_PACKAGE_NAMESPACE,
  formatDateForChangelog,
  parseChangelog,
} from './support/index.ts';
import type { TaskTypes as BaseTasks } from './tasks.ts';
import type {
  CleanupArgumentType,
  Config as BaseConfig,
  Control,
  Features as BaseFeatures,
  Options as BaseOptions,
  Source as BaseSource,
} from './types.ts';

const { WRITING } = PRIORITY_NAMES;

const CONTEXT_DATA_CONFIG_CHANGES = 'jhipster:configChanges';
const CONTEXT_DATA_PERSISTED_CONFIG = 'jhipster:persistedConfig';
const CONTEXT_DATA_APPLIED_MIGRATIONS = 'jhipster:appliedMigrations';

type ConfigChanges = Record<string, { newValue: any; oldValue: any }>;

/**
 * Base class that contains blueprints support.
 * Provides built-in state support with control object.
 */
/** The old version of the blueprint of a generator, read through its view of the shared control. */
const BLUEPRINT_OLD_VERSION = Symbol('blueprintOldVersion');
const APPLICATION_CONFIG = Symbol('applicationConfig');

export default class BaseGenerator<
  Config extends BaseConfig = BaseConfig,
  Options extends BaseOptions = BaseOptions,
  Source extends BaseSource = BaseSource,
  Features extends BaseFeatures = BaseFeatures,
  Tasks extends BaseTasks<Source> = BaseTasks<Source>,
> extends CoreGenerator<Config, Options, Features> {
  fromBlueprint!: boolean;
  #controlView?: Control;
  sbsBlueprint?: boolean;
  delegateToBlueprint = false;
  blueprintConfig?: Record<string, any>;
  jhipsterContext?: BaseGenerator;

  constructor(args?: string[], options?: Options, features?: Features) {
    const { jhipsterContext, ...opts } = options ?? {};
    super(args, opts as Options, { blueprintSupport: true, ...features } as Features);

    if (this.options.help) {
      return;
    }

    if (this.options.unreleased !== undefined) {
      // Told to one generator, shared with the ones it composes with.
      this.env.sharedOptions.unreleased ??= this.options.unreleased;
    }

    const {
      sbsBlueprint = false,
      checkBlueprint,
      jhipsterBootstrap = this._namespace !== 'jhipster:project-name' &&
        !this._namespace.split(':')[1]?.startsWith('bootstrap') &&
        !this._namespace.endsWith(':bootstrap'),
    } = this.features;

    this.sbsBlueprint = sbsBlueprint;
    // A generator of the package of jhipster, whatever its name, like a fork published under a scope, is no blueprint:
    // generator-jhipster by its namespace (`rootGeneratorNameFromNamespace`), the name of its package without one.
    this.fromBlueprint = ![GENERATOR_JHIPSTER, packageJson.name].includes(this.rootGeneratorName());

    if (this.fromBlueprint) {
      this.blueprintStorage = this._getStorage(undefined, { transform: this.features.configTransform });
      this.blueprintConfig = this.blueprintStorage.createProxy();
      if (this._namespaceId?.generator) {
        // The storages of the generator and of its instance belong to the section of the blueprint, not to the forced config.
        this.generatorConfig = this.blueprintStorage.createStorage(`[${JSON.stringify(`:${this._namespaceId.generator}`)}]`);
      }

      // jhipsterContext is the original generator
      this.jhipsterContext = jhipsterContext;

      if (checkBlueprint && !this.jhipsterContext) {
        throw new Error(
          `This is a JHipster blueprint and should be used only like ${chalk.yellow(
            `jhipster --blueprints ${this.options.namespace.split(':')[0]}`,
          )}`,
        );
      }

      try {
        // Fallback to the original generator if the file does not exist in the blueprint.
        const blueprintedTemplatePath = this.jhipsterTemplatePath();
        if (!this.jhipsterTemplatesFolders.includes(blueprintedTemplatePath)) {
          this.jhipsterTemplatesFolders.push(blueprintedTemplatePath);
        }
      } catch (error) {
        this.log.warn('Error adding current blueprint templates as alternative for JHipster templates.');
        this.log.log(error);
      }
    }

    if (jhipsterBootstrap) {
      // jhipster:bootstrap is always required. Run it once the environment starts.
      this.env.queueTask(
        'environment:run',
        async () => {
          const bootstrapGenerator = await this.composeWithJHipster('bootstrap');
          // The bootstrap generator can be replaced by a blueprint or mocked at tests.
          bootstrapGenerator.registerExportPath?.(this.destinationPath());
        },
        {
          startQueue: false,
        },
      );
    }

    this.on('before:queueOwnTasks', () => {
      const { storeBlueprintVersion, storeJHipsterVersion, queueCommandTasks = true } = this.features;
      if (this.fromBlueprint && storeBlueprintVersion && !this.options.reproducibleTests) {
        try {
          const alias = getGeneratorAlias(this._meta);
          if (alias) {
            // A generator of a package the blueprint takes stores the version of that package, by its name.
            const aliasVersions: Record<string, string> = this.blueprintConfig!.aliasVersions ?? {};
            if (aliasVersions[alias.aliasOf]) {
              this.getContextData(this.#getBlueprintOldVersionKey(), { factory: () => aliasVersions[alias.aliasOf] });
            }
            this.blueprintConfig!.aliasVersions = { ...aliasVersions, [alias.aliasOf]: alias.getPackageVersion?.() };
          } else {
            if (this.blueprintConfig!.blueprintVersion) {
              this.getContextData(this.#getBlueprintOldVersionKey(), { factory: () => this.blueprintConfig!.blueprintVersion });
            }
            this.blueprintConfig!.blueprintVersion = this._meta.getPackageVersion?.();
          }
        } catch {
          this.log(`Could not retrieve version of blueprint '${this.options.namespace}'`);
        }
      }
      if (!this.fromBlueprint && !this.delegateToBlueprint && storeJHipsterVersion && !this.options.reproducibleTests) {
        const { jhipsterUnreleased: unreleased, jhipsterOldVersion } = this.#sharedControl;
        this.jhipsterConfig.jhipsterVersion = getStoredJHipsterVersion(this._meta.getPackageVersion?.(), unreleased);
        const jhipsterMigrations = getStoredJHipsterMigrations({
          unreleased,
          newApplication: !jhipsterOldVersion,
          appliedMigrations: this.#appliedMigrations,
        });
        if (jhipsterMigrations) {
          this.jhipsterConfig.jhipsterMigrations = jhipsterMigrations;
        } else {
          delete this.jhipsterConfig.jhipsterMigrations;
        }
      }
      if ((this.fromBlueprint || !this.delegateToBlueprint) && queueCommandTasks) {
        this._queueCurrentJHipsterCommandTasks();
      }
    });
  }

  /** The config of the application persisted on the disk when the run started: the one in memory may be changed or replaced. */
  get #persistedConfig(): Config | undefined {
    return this.getContextData<Config | undefined>(CONTEXT_DATA_PERSISTED_CONFIG, {
      factory: () => (existsSync(this.config.path) ? JSON.parse(readFileSync(this.config.path, 'utf-8'))[GENERATOR_JHIPSTER] : undefined),
    });
  }

  /**
   * The migrations the application has: the ones persisted on the disk and the ones the generators asked for in this run. A new
   * application has them all.
   */
  get #appliedMigrations(): string[] {
    return this.getContextData<string[]>(CONTEXT_DATA_APPLIED_MIGRATIONS, {
      factory: () => {
        const persistedConfig = this.#persistedConfig;
        return persistedConfig?.jhipsterVersion ? [...(persistedConfig.jhipsterMigrations ?? [])] : [...NEXT_VERSION_MIGRATIONS];
      },
    });
  }

  #getBlueprintOldVersionKey(): string {
    // The old version of a package the blueprint takes is its own, the blueprint and the package may be both declared.
    const alias = getGeneratorAlias(this._meta);
    return alias ? `oldVersion:${this.rootGeneratorName()}:${alias.aliasOf}` : `oldVersion:${this.rootGeneratorName()}`;
  }

  #getBlueprintOldVersion(): string | undefined {
    try {
      return this.getContextData(this.#getBlueprintOldVersionKey());
    } catch {
      return undefined;
    }
  }

  /**
   * The tasks of a generator are its priorities: a generator without one, like a generator that delegates its tasks to a
   * blueprint, is not an empty generator for yeoman.
   */
  override customLifecycle = true;

  /**
   * A bootstrap generator: a part of its namespace after the package has bootstrap, like jhipster:bootstrap,
   * jhipster:server:bootstrap or jhipster:base-application:database-bootstrap.
   */
  #isBootstrapGenerator(): boolean {
    return this._namespace
      .split(':')
      .slice(1)
      .some(part => part.includes('bootstrap'));
  }

  /**
   * The priorities a generator still runs when it delegates its tasks to a blueprint, like a preparation of the data other
   * generators read.
   */
  static undelegatedPriorities?: string[];

  /**
   * Override yeoman-generator method to delegate the tasks to the blueprint: a generator of JHipster that composed a blueprint
   * replacing it (not side-by-side) extracts only the tasks of its undelegated priorities, whatever its priority getters return.
   * Every task group is extracted here, the ones queued by priority name and the ones of the entities base-application queues.
   */
  override extractTasksFromPriority(
    ...args: Parameters<CoreGenerator['extractTasksFromPriority']>
  ): ReturnType<CoreGenerator['extractTasksFromPriority']> {
    const [priorityName] = args;
    const undelegatedPriorities = (this.constructor as typeof BaseGenerator).undelegatedPriorities ?? [];
    if (
      this.delegateToBlueprint &&
      this.features.autoDelegateToBlueprint !== false &&
      // A bootstrap, like jhipster:server:bootstrap, prepares the data the other generators read: its blueprint complements it.
      !this.#isBootstrapGenerator() &&
      !undelegatedPriorities.includes(priorityName)
    ) {
      return [];
    }
    return super.extractTasksFromPriority(...args);
  }

  /**
   * Adds the `removeNeedles` project configuration to the written files metadata.
   */
  get editorMetadata(): EditorMetadata | undefined {
    const editorMetadata = super.editorMetadata;
    return this.jhipsterConfig?.removeNeedles ? { ...editorMetadata, removeNeedles: true } : editorMetadata;
  }

  /**
   * The control of the context, shared by its generators, seen by this generator: `cleanupBlueprintFiles` uses the old
   * version of this generator's blueprint and `isMigrationPending` stores a migration in the config of this generator,
   * whichever generator created the control.
   */
  get #control(): Control {
    this.#controlView ??= new Proxy(this.#sharedControl, {
      get: (target, property, receiver) => {
        if (property === BLUEPRINT_OLD_VERSION) return this.#getBlueprintOldVersion();
        if (property === APPLICATION_CONFIG) return this.jhipsterConfig;
        return Reflect.get(target, property, receiver);
      },
    });
    return this.#controlView;
  }

  get #sharedControl(): Control {
    const generator = this;
    return this.getContextData<Control>('jhipster:control', {
      factory: () => {
        const customizeRemoveFiles: ((file: string) => string | undefined)[] = [];

        const collectCleanupFiles = (cleanup: CleanupArgumentType) =>
          Object.entries(cleanup).map(([version, files]) => {
            const stringFiles: string[] = [];
            for (const file of files) {
              if (Array.isArray(file)) {
                const [condition, ...fileParts] = file;
                if (condition) {
                  stringFiles.push(...fileParts);
                }
              } else {
                stringFiles.push(file);
              }
            }
            return {
              removedInVersion: version,
              files: stringFiles,
            };
          });

        return {
          get existingProject(): boolean {
            try {
              return generator.getContextData<boolean>(CONTEXT_DATA_EXISTING_PROJECT);
            } catch {
              return false;
            }
          },
          get jhipsterOldVersion(): string | null {
            return generator.#persistedConfig?.jhipsterVersion ?? null;
          },
          /** Whether `docker compose` is installed, see `isDockerComposeAvailable`: detected when read, once for the process. */
          get environmentHasDockerCompose(): boolean {
            return isDockerComposeAvailable();
          },
          customizeRemoveFiles,
          get jhipsterUnreleased(): boolean {
            return generator.options.unreleased ?? isJHipsterCheckout();
          },
          isJhipsterVersionLessThan(version: string): boolean {
            const { jhipsterOldVersion } = this;
            return jhipsterOldVersion ? semverLessThan(jhipsterOldVersion, version) : false;
          },
          isMigrationPending(migration: NextVersionMigration, version: string): boolean {
            const { jhipsterOldVersion } = this;
            const pending =
              jhipsterOldVersion ?
                isStoredMigrationPending(jhipsterOldVersion, version, migration, generator.#persistedConfig?.jhipsterMigrations)
              : false;
            // The config of the generator asking, a generator shared by every application has none.
            const applicationConfig: Config | undefined = (this as any)[APPLICATION_CONFIG];
            const appliedMigrations = generator.#appliedMigrations;
            if (applicationConfig && !generator.options.reproducibleTests) {
              // The generator of the migration is running: the application has the migration from this run on.
              if (!appliedMigrations.includes(migration)) {
                appliedMigrations.push(migration);
              }
              const jhipsterMigrations = getStoredJHipsterMigrations({ unreleased: this.jhipsterUnreleased, appliedMigrations });
              if (jhipsterMigrations) {
                applicationConfig.jhipsterMigrations = jhipsterMigrations;
              }
            }
            return pending;
          },
          async removeFiles(assertions: { oldVersion?: string; removedInVersion?: string } | string, ...files: string[]) {
            const versions = typeof assertions === 'string' ? { removedInVersion: undefined, oldVersion: undefined } : assertions;
            if (typeof assertions === 'string') {
              files = [assertions, ...files];
            }

            for (const customize of this.customizeRemoveFiles) {
              files = files.map(customize).filter(Boolean) as string[];
            }

            const { removedInVersion, oldVersion = this.jhipsterOldVersion } = versions;
            if (removedInVersion && oldVersion && !semverLessThan(oldVersion, removedInVersion)) {
              return;
            }

            generator.removeLegacyFiles(files.map(file => generator.destinationPath(file)));
          },
          async cleanupFiles(oldVersionOrCleanup: string | CleanupArgumentType, cleanup?: CleanupArgumentType) {
            if (!this.jhipsterOldVersion) return;
            let oldVersion: string;
            if (typeof oldVersionOrCleanup === 'string') {
              oldVersion = oldVersionOrCleanup;
              assert(cleanup, 'cleanupFiles requires cleanup object');
            } else {
              cleanup = oldVersionOrCleanup;
              oldVersion = this.jhipsterOldVersion;
            }
            await Promise.all(
              collectCleanupFiles(cleanup).map(async ({ removedInVersion, files }) =>
                this.removeFiles({ oldVersion, removedInVersion }, ...files),
              ),
            );
          },
          async cleanupBlueprintFiles(cleanup: CleanupArgumentType) {
            // The old version of the blueprint of the generator calling it, given by its view of the control.
            const oldVersion: string | undefined = (this as any)[BLUEPRINT_OLD_VERSION];
            if (!oldVersion) return;
            await Promise.all(
              collectCleanupFiles(cleanup).map(async ({ removedInVersion, files }) =>
                this.removeFiles({ oldVersion, removedInVersion }, ...files),
              ),
            );
          },
        };
      },
    });
  }

  /**
   * Generate the changelog date of an entity, after the last one given, stored as `lastChangelogTimestamp`.
   * @param after - a changelog date the new one comes after too, which can be far in the future.
   */
  nextTimestamp(after?: string): string {
    if (this.features.uniqueGlobally) {
      throw new Error('Timestamp generation is not supported in unique globally generators.');
    }
    // Milliseconds are ignored for changelogDate.
    const toSeconds = (time: number) => Math.floor(time / 1000) * 1000;
    // lastLiquibaseTimestamp is its former name, read from the projects that have it.
    const { lastChangelogTimestamp = this.jhipsterConfig.lastLiquibaseTimestamp ?? 0 } = this.jhipsterConfig;
    const creationTimestamp = this.options.creationTimestamp ? this.config.get('creationTimestamp') : undefined;
    const reproducible = this.options.reproducible || creationTimestamp;
    let next: number;
    if (reproducible) {
      // One minute per changelog from the creation timestamp, after the changelogs of a previous run.
      const previous = this.getContextData<Date>(CONTEXT_DATA_REPRODUCIBLE_TIMESTAMP, {
        factory: () =>
          new Date(
            Math.max(new Date(creationTimestamp ?? this.config.get('creationTimestamp') ?? Date.now()).getTime(), lastChangelogTimestamp),
          ),
      });
      next = toSeconds(previous.getTime()) + 60_000;
    } else {
      // The stored timestamp can be in the future, after a reproducible run.
      const now = toSeconds(Date.now());
      next = lastChangelogTimestamp >= now ? toSeconds(lastChangelogTimestamp) + 1000 : now;
    }
    if (after && formatDateForChangelog(new Date(next)) <= after) {
      next = parseChangelog(after).getTime() + (reproducible ? 60_000 : 1000);
    }
    if (reproducible) {
      this.getContextData(CONTEXT_DATA_REPRODUCIBLE_TIMESTAMP, { replacement: new Date(next) });
    }
    this.jhipsterConfig.lastChangelogTimestamp = next;
    this.config.delete('lastLiquibaseTimestamp');
    return formatDateForChangelog(new Date(next));
  }

  /**
   * Get arguments for the priority
   */
  override getArgsForPriority(priorityName: string) {
    const [firstArg] = super.getArgsForPriority(priorityName);
    const control = this.#control;
    if (priorityName === WRITING) {
      const configChanges = this.getContextData(CONTEXT_DATA_CONFIG_CHANGES, { factory: () => this.#computeConfigChanges() });
      if (configChanges) {
        return [{ ...firstArg, control, configChanges }];
      }
    }
    return [{ ...firstArg, control }];
  }

  /**
   * Changes of the config since the last run: the config at the writing priority compared to the .yo-rc.json file on
   * disk, which is only written when the files are committed. Undefined when the file does not exist or cannot be parsed.
   */
  #computeConfigChanges(): ConfigChanges | undefined {
    if (!existsSync(this.config.path)) return undefined;
    let oldConfig: Record<string, any>;
    try {
      oldConfig = JSON.parse(readFileSync(this.config.path).toString())[GENERATOR_JHIPSTER] ?? {};
    } catch {
      // Fail to parse
      return undefined;
    }
    const newConfig: Record<string, any> = this.config.getAll();
    const keys = [...new Set([...Object.keys(oldConfig), ...Object.keys(newConfig)])];
    return Object.fromEntries(
      keys
        .filter(key => !isEqual(newConfig[key], oldConfig[key]))
        .map(key => [key, { newValue: newConfig[key], oldValue: oldConfig[key] }]),
    );
  }

  /**
   * Check if the generator should ask for prompts.
   */
  override shouldAskForPrompts({ control }: { control: Control }): boolean {
    if (!control) throw new Error(`Control object not found in ${this.options.namespace}`);
    return !control.existingProject || this.options.askAnswered === true;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Initializing priority is used to show logo and tasks related to preparing for prompts, like loading constants.
   */
  get initializing() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asInitializingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['InitializingTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Prompting priority is used to prompt users for configuration values.
   */
  get prompting() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPromptingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PromptingTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Configuring priority is used to customize and validate the configuration.
   */
  get configuring() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asConfiguringTaskGroup<const T extends Record<string, GenericTask<this, Tasks['ConfiguringTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Composing should be used to compose with others generators.
   */
  get composing() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asComposingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['ComposingTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * ComposingComponent priority should be used to handle component configuration order.
   */
  get composingComponent() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asComposingComponentTaskGroup<const T extends Record<string, GenericTask<this, Tasks['ComposingTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Loading should be used to load application configuration from jhipster configuration.
   * Before this priority the configuration should be considered dirty, while each generator configures itself at configuring priority, another generator composed at composing priority can still change it.
   */
  get loading() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asLoadingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['LoadingTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Loading should be used to load application configuration from jhipster configuration.
   * Before this priority the configuration should be considered dirty, while each generator configures itself at configuring priority, another generator composed at composing priority can still change it.
   */
  get composingBootstrap() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asComposingBootstrapTaskGroup<const T extends Record<string, GenericTask<this, Tasks['ComposingBootstrapTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Preparing should be used to generate derived properties.
   */
  get preparing() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPreparingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PreparingTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Preparing should be used to generate derived properties.
   */
  get postPreparing() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostPreparingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PostPreparingTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Default priority should be used as misc customizations.
   */
  get default() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asDefaultTaskGroup<const T extends Record<string, GenericTask<this, Tasks['DefaultTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Writing priority should be used to write files.
   */
  get writing() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asWritingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['WritingTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * PostWriting priority should be used to customize files.
   */
  get postWriting() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostWritingTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PostWritingTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete: the tasks of a phase of a custom object (`loadingService`,
   * `preparingService`, `postPreparingService`), its objects coming by its name, with the type of its getter, for a name
   * the generator declares as `customObjectNames`.
   * @example
   * get [Generator.objectPriority('service', 'preparing')]() {
   *   return this.asCustomObjectTaskGroup('service', { prepareServices({ application, service }) {} });
   * }
   */
  asCustomObjectTaskGroup<
    const N extends keyof CustomObjectsOf<this>,
    const T extends Record<string, GenericTask<this, Tasks['CustomObjectTaskParam'] & Pick<CustomObjectsOf<this>, N>>>,
  >(_name: N, taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete: the custom objects of the generator come by name, with the type
   * of their getters, for the names it declares as `customObjectNames`.
   */
  asWritingObjectsTaskGroup<const T extends Record<string, GenericTask<this, Tasks['WritingTaskParam'] & CustomObjectsOf<this>>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete: the custom objects of the generator come by name, with the type
   * of their getters, for the names it declares as `customObjectNames`.
   */
  asPostWritingObjectsTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PostWritingTaskParam'] & CustomObjectsOf<this>>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Install priority should be used to prepare the project.
   */
  get install() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asInstallTaskGroup<const T extends Record<string, GenericTask<this, Tasks['InstallTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * PostWriting priority should be used to customize files.
   */
  get postInstall() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostInstallTaskGroup<const T extends Record<string, GenericTask<this, Tasks['PostInstallTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Priority API stub for blueprints.
   *
   * End priority should be used to say goodbye and print instructions.
   */
  get end() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asEndTaskGroup<const T extends Record<string, GenericTask<this, Tasks['EndTaskParam']>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Composes with blueprint generators, if any.
   * @protected
   */
  protected async composeWithBlueprints() {
    if (this.fromBlueprint) {
      throw new Error('Only the main generator can compose with blueprints');
    }
    const namespace = this._namespace;
    if (!namespace?.startsWith('jhipster:')) {
      throw new Error(`Generator is not blueprintable ${namespace}`);
    }
    const subGen = namespace.slice('jhipster:'.length);

    this.delegateToBlueprint = false;

    if (this.options.disableBlueprints) {
      return [];
    }

    let blueprints = await getBlueprintsResolver(this).getBlueprints();
    if (this.options.composeWithLocalBlueprint) {
      blueprints = blueprints.concat('@jhipster/local');
    }
    const composedBlueprints: any[] = [];
    for (const blueprintName of blueprints) {
      const blueprintGenerator = await this.#composeBlueprint(blueprintName, subGen);
      let blueprintCommand;
      if (blueprintGenerator) {
        composedBlueprints.push(blueprintGenerator);
        if (blueprintGenerator.sbsBlueprint) {
          // If sbsBlueprint, add templatePath to the original generator templatesFolder.
          this.jhipsterTemplatesFolders.unshift(blueprintGenerator.templatePath());
        } else {
          // If the blueprints do not set sbsBlueprint property, ignore normal workflow.
          this.delegateToBlueprint = true;
          this.#checkBlueprintImplementsPriorities(blueprintGenerator);
        }
        blueprintCommand = requireGeneratorCommand(blueprintGenerator._meta);
      } else {
        const generatorName = packageNameToNamespace(normalizeBlueprintName(blueprintName));
        const generatorNamespace = `${generatorName}:${subGen}`;
        const blueprintMeta = this.env.findMeta(generatorNamespace);
        blueprintCommand = requireGeneratorCommand(blueprintMeta);
        if (blueprintCommand?.compose) {
          this.generatorsToCompose.push(...blueprintCommand.compose);
        }
      }
      if (blueprintCommand?.override) {
        if (this.generatorCommand) {
          this.log.warn('Command already set, multiple blueprints may be overriding the command. Unexpected behavior may occur.');
        }
        // Use the blueprint command if it is set to override.
        this.generatorCommand = blueprintCommand;
      }
    }
    if (this.features.uniqueGlobally && composedBlueprints.length) {
      // TODO: Evaluate blueprint support in uniqueGlobally generators (bootstrap generator).
      this.log.warn('Blueprint support in the bootstrap generator may not be applied when it runs within a workspace.');
    }
    return composedBlueprints;
  }

  protected override getBlueprintsStorageConfigs(): JHipsterConfigs {
    if (this.options.disableBlueprints) return {};
    const blueprints = [...this.getContextData<string[]>(CONTEXT_DATA_BLUEPRINTS_TO_COMPOSE, { factory: () => [] })];
    if (this.options.composeWithLocalBlueprint) {
      blueprints.push(LOCAL_BLUEPRINT_PACKAGE_NAMESPACE);
    }
    // Shared by the generators of the destination, by blueprints as a jdl may change them.
    return this.getContextData<JHipsterConfigs>(`jhipster:blueprintsStorageConfigs:${blueprints.join()}`, {
      factory: () =>
        lookupBlueprintsConfigs(this.env, blueprints.map(packageNameToNamespace), { filter: ({ scope }) => scope === 'storage' }),
    });
  }

  /**
   * Check if the blueprint implements every priority implemented by the parent generator
   * @param {BaseGenerator} blueprintGenerator
   */
  #checkBlueprintImplementsPriorities(blueprintGenerator: BaseGenerator) {
    const { taskPrefix: baseGeneratorTaskPrefix = '' } = this.features;
    const { taskPrefix: blueprintTaskPrefix = '' } = blueprintGenerator.features;
    // v8 remove deprecated priorities
    const DEPRECATED_PRIORITIES = new Set(['preConflicts']);
    for (const priorityName of Object.values(PRIORITY_NAMES).filter(p => !DEPRECATED_PRIORITIES.has(p))) {
      const baseGeneratorPriorityName = `${baseGeneratorTaskPrefix}${priorityName}`;
      if (baseGeneratorPriorityName in this) {
        const blueprintPriorityName = `${blueprintTaskPrefix}${priorityName}`;
        if (!Object.hasOwn(Object.getPrototypeOf(blueprintGenerator), blueprintPriorityName)) {
          this.log.debug(`Priority ${blueprintPriorityName} not implemented at ${blueprintGenerator.options.namespace}.`);
        }
      }
    }
  }

  /**
   * Compose external blueprint module
   */
  async #composeBlueprint(blueprint: string, subGen: string) {
    blueprint = normalizeBlueprintName(blueprint);
    if (!this.skipEnvironmentChecks && blueprint !== LOCAL_BLUEPRINT_PACKAGE_NAMESPACE) {
      this.#checkBlueprint(blueprint);
    }

    const generatorName = packageNameToNamespace(blueprint);
    const generatorNamespace = `${generatorName}:${subGen}`;
    if (!(await this.env.get(generatorNamespace))) {
      this.log.debug(
        `No blueprint found for blueprint ${chalk.yellow(blueprint)} and ${chalk.yellow(subGen)} with namespace ${chalk.yellow(
          generatorNamespace,
        )} subgenerator: falling back to default generator`,
      );
      return undefined;
    }
    this.log.debug(
      `Found blueprint ${chalk.yellow(blueprint)} and ${chalk.yellow(subGen)} with namespace ${chalk.yellow(generatorNamespace)}`,
    );

    const blueprintGenerator = await this.composeWith<BaseGenerator>(generatorNamespace, {
      forwardOptions: true,
      schedule: generator => generator.sbsBlueprint!,
      generatorArgs: this._args,
      generatorOptions: {
        jhipsterContext: this,
      },
    });
    if (blueprintGenerator instanceof Error) {
      throw blueprintGenerator;
    }
    this._debug(`Using blueprint ${chalk.yellow(blueprint)} for ${chalk.yellow(subGen)} subgenerator`);
    return blueprintGenerator;
  }

  /**
   * Check if the generator specified as blueprint is installed.
   */
  #checkBlueprint(blueprint: string) {
    if (blueprint === 'generator-jhipster' || blueprint === packageJson.name) {
      throw new Error(`You cannot use ${chalk.yellow(blueprint)} as the blueprint.`);
    }
  }
}

export class CommandBaseGenerator<
  Command extends ParsableCommand,
  AdditionalOptions = unknown,
  AdditionalFeatures = unknown,
> extends BaseGenerator<
  BaseConfig & ExportStoragePropertiesFromCommand<Command>,
  BaseOptions & ExportGeneratorOptionsFromCommand<Command> & AdditionalOptions,
  BaseSource,
  BaseFeatures & AdditionalFeatures,
  BaseTasks
> {}
