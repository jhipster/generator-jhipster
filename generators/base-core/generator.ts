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
import { existsSync, statSync } from 'node:fs';
import { basename, extname, isAbsolute, join, join as joinPath, relative, resolve, sep } from 'node:path';
import { relative as posixRelative } from 'node:path/posix';

import { setConflicterStatus } from '@yeoman/conflicter';
import { createEjsFormat } from '@yeoman/ejs-format';
import { requireNamespace } from '@yeoman/namespace';
import chalk from 'chalk';
import latestVersion from 'latest-version';
import get from 'lodash-es/get.js';
import merge from 'lodash-es/merge.js';
import set from 'lodash-es/set.js';
import { isFileStateDeleted } from 'mem-fs-editor/state';
import { minimatch } from 'minimatch';
import semver, { lt as semverLessThan } from 'semver';
import { globSync } from 'tinyglobby';
import type { PackageJson, SetRequired } from 'type-fest';
import { stringify as stringifyYaml } from 'yaml';
import type Environment from 'yeoman-environment';
import YeomanGenerator, { type ComposeOptions, type Storage, type Task } from 'yeoman-generator';

import {
  type ExportGeneratorOptionsFromCommand,
  type ExportStoragePropertiesFromCommand,
  type JHipsterArguments,
  type JHipsterCommandDefinition,
  type JHipsterConfigs,
  type ParsableCommand,
  convertConfigToOption,
  extractArgumentsFromConfigs,
} from '../../lib/command/index.ts';
import {
  getCommandBlueprintLoadingMutations,
  getCommandDefaultMutations,
  getCommandDerivedPropertyMutations,
} from '../../lib/command/mutations.ts';
import { matchesPattern, validateConfigs } from '../../lib/command/validate-configs.ts';
import { packageJson } from '../../lib/index.ts';
import { requireGeneratorCommand } from '../../lib/resolver/generator-command.ts';
import { resolveGeneratorNamespace } from '../../lib/resolver/namespace.ts';
import {
  CRLF,
  LF,
  type Logger,
  droppedMutationMessage,
  enableDelayedMutations,
  finalizeMutations,
  hasCrlf,
  isWin32,
  mutateData,
  normalizeLineEndings,
  removeFieldsWithNullishValues,
} from '../../lib/utils/index.ts';
import { kebabCase, snakeCase } from '../../lib/utils/string-utils.ts';
import baseCommand from '../base/command.ts';
import type BaseGenerator from '../base/generator.ts';
import { dockerPlaceholderGenerator } from '../docker/utils.ts';
import { GENERATOR_JHIPSTER } from '../generator-constants.ts';
import { getGradleLibsVersionsProperties } from '../java-simple-application/generators/gradle/support/dependabot-gradle.ts';
import type GeneratorsByNamespace from '../types.ts';
import type { GeneratorsWithBootstrap } from '../types.ts';

import type {
  CascadedEditFileCallback,
  EditFileCallback,
  EditFileOptions,
  EditorMetadata,
  ValidationResult,
  WriteContext,
  WriteFileOptions,
} from './api.ts';
import {
  type BuildScriptFilters,
  createBuildScriptData,
  findBuildScriptFilter,
  registerBuildScriptFilters,
} from './internal/build-script-data.ts';
import {
  convertWriteFileSectionsToBlocks,
  loadConfig,
  mergeYamlContent,
  optionsForAnotherProject,
  yamlMergeFormat,
} from './internal/index.ts';
import { createJHipster7Context } from './internal/jhipster7-context.ts';
import {
  CUSTOM_PRIORITIES,
  type CustomObjectPhase,
  POST_WRITING_OBJECTS,
  PRIORITY_NAMES,
  PRIORITY_PREFIX,
  QUEUES,
  WRITING_OBJECTS,
  customObjectPriorities,
  customObjectPriorityName,
  writingObjectsPriorities,
} from './priorities.ts';
import {
  CONTEXT_DATA_BUILD_SCRIPT_FILTERS_KEY,
  CONTEXT_DATA_GIT_ROOT_KEY,
  type NeedleInsertion,
  createNeedleCallback,
  joinCallbacks,
} from './support/index.ts';
import type { Config as CoreConfig, Features as CoreFeatures, GenericTask, Options as CoreOptions, TaskGroup } from './types.ts';

const {
  INITIALIZING,
  PROMPTING,
  CONFIGURING,
  COMPOSING,
  COMPOSING_COMPONENT,
  LOADING,
  COMPOSING_BOOTSTRAP,
  PREPARING,
  POST_PREPARING,
  DEFAULT,
  WRITING,
  POST_WRITING,
  INSTALL,
  POST_INSTALL,
  END,
} = PRIORITY_NAMES;

const asPriority = (priorityName: string) => `${PRIORITY_PREFIX}${priorityName}`;

const relativeDir = (from: string, to: string) => {
  const rel = posixRelative(from, to);
  return rel ? `${rel}/` : '';
};

/**
 * The utilities given to the templates in their data.
 */
const templateUtilities = { relativeDir };

/**
 * The format editor of the generators: their EJS templates rendered by `@yeoman/ejs-format`, with their data only, and a
 * value merged into a yaml file keeping the rest of it as written.
 */
const formatEditor = {
  renderEditors: { '*.ejs': createEjsFormat() },
  mergeEditors: { '*.yml': yamlMergeFormat, '*.yaml': yamlMergeFormat },
};

/**
 * This is the base class for a generator for every generator.
 */
export default class CoreGenerator<
  Config extends CoreConfig = CoreConfig,
  Options extends CoreOptions = CoreOptions,
  Features extends CoreFeatures = CoreFeatures,
> extends YeomanGenerator<Config, Options, Features> {
  static readonly asPriority = asPriority;

  /** The priority of a phase of a custom object (the `customObjects` feature), like `>preparingService`. */
  static readonly objectPriority = (name: string, phase: CustomObjectPhase): string => asPriority(customObjectPriorityName(name, phase));

  static readonly INITIALIZING = asPriority(INITIALIZING);

  static readonly PROMPTING = asPriority(PROMPTING);

  static readonly CONFIGURING = asPriority(CONFIGURING);

  static readonly COMPOSING = asPriority(COMPOSING);

  static readonly COMPOSING_COMPONENT = asPriority(COMPOSING_COMPONENT);

  static readonly LOADING = asPriority(LOADING);

  static readonly COMPOSING_BOOTSTRAP = asPriority(COMPOSING_BOOTSTRAP);

  static readonly PREPARING = asPriority(PREPARING);

  static readonly POST_PREPARING = asPriority(POST_PREPARING);

  static readonly DEFAULT = asPriority(DEFAULT);

  static readonly WRITING = asPriority(WRITING);

  static readonly POST_WRITING = asPriority(POST_WRITING);

  /** The priority the custom objects of a generator are written in, after the writing priority. */
  static readonly WRITING_OBJECTS = asPriority(WRITING_OBJECTS);

  /** The priority the files of the custom objects of a generator are changed in, after the post writing priority. */
  static readonly POST_WRITING_OBJECTS = asPriority(POST_WRITING_OBJECTS);

  static readonly INSTALL = asPriority(INSTALL);

  static readonly POST_INSTALL = asPriority(POST_INSTALL);

  static readonly END = asPriority(END);

  useVersionPlaceholders?: boolean;
  /** Skips every check: the ones of the environment and the ones of consistency. */
  skipChecks?: boolean;
  #skipEnvironmentChecks?: boolean;
  #skipConsistencyChecks?: boolean;
  ignoreNeedlesError?: boolean;
  experimental?: boolean;
  debugEnabled?: boolean;
  relativeDir = relativeDir;
  relative = posixRelative;

  readonly logger: Logger;
  jhipsterConfig!: Config;
  /**
   * @deprecated
   */
  jhipsterTemplatesFolders!: string[];

  blueprintStorage?: Storage;
  /** Allow to use a specific definition at current command operations */
  generatorCommand?: JHipsterCommandDefinition;
  /**
   * @experimental
   * Additional commands to be considered
   */
  generatorsToCompose: string[] = [];

  #jhipsterGeneratorRelativePath_?: string;

  // Override the type of `env` to be a full Environment
  declare env: Environment;
  declare log: Logger;

  constructor(args?: string[], options?: Options, features?: Features) {
    super(args, options, {
      skipParseOptions: true,
      tasksMatchingPriority: true,
      taskPrefix: PRIORITY_PREFIX,
      unique: 'namespace',
      disableInGeneratorOptionsSupport: true,
      allowTemplatesOutsideRoot: true,
      // The config of a package installed under an alias, like a blueprint published under a scope, is the one of its alias.
      rootGeneratorNameFromNamespace: true,
      // The EJS templates are rendered by the EJS format: a template reads only its data, the generator is not its context.
      formatEditor,
      ...features,
      // Registered by yeoman-generator, after the queues they reference: the ones of a class before the ones of its
      // subclasses, which come in the features, so a subclass priority added before the same queue runs after them, and
      // the ones of the custom objects last, in their declaration order. None for the help.
      customPriorities:
        options?.help ? undefined : (
          [
            ...CUSTOM_PRIORITIES,
            ...(features?.customPriorities ?? []),
            ...(features?.customObjects ?? []).flatMap(({ name, before }) => customObjectPriorities(name, before)),
            ...(features?.customObjects?.length ? writingObjectsPriorities(features.customObjects.map(({ name }) => name)) : []),
          ]
        ),
    });

    if (this.options.namespace?.startsWith('jhipster:')) {
      // The JHipster generators import the lodash functions they use: reading this._ throws.
      this.setFeatures({ disableLodashProperty: true } as Features);
    }

    if (!this.options.help) {
      /* Force config to use 'generator-jhipster' namespace. */
      this._config = this._getStorage('generator-jhipster', { transform: this.features.configTransform });

      // Ignore jhipsterConfig in uniqueGlobally generators, as it should not be dependent on a specific project.
      if (!this.features.uniqueGlobally) {
        /* JHipster config using proxy mode used as a plain object instead of using get/set. */
        this.jhipsterConfig = this.config.createProxy();
      }

      /* Options parsing must be executed after forcing jhipster storage namespace and after sharedData have been populated */
      this.#parseJHipsterConfigs(baseCommand.configs);
    }

    this.logger = this.log;

    if (this.options.help) {
      return;
    }

    const { blueprintSupport = false, queueCommandTasks = true, buildScriptFilters } = this.features;
    if (buildScriptFilters) {
      registerBuildScriptFilters(this.#buildScriptFilters, buildScriptFilters);
    }

    // Add base template folder.
    this.jhipsterTemplatesFolders = [this.templatePath()];

    if (!blueprintSupport && queueCommandTasks) {
      this.on('before:queueOwnTasks', () => {
        this._queueCurrentJHipsterCommandTasks();
      });
    }
  }

  /**
   * The mutation contexts each queue finalizes, in the order they were declared, shared by the generators of the folder:
   * a queue whose finalization ran has none, the data declared to finalize at it then mutated at once.
   */
  get #mutationsToFinalize(): Map<string, Set<object> | null> {
    return this.getContextData('jhipster:mutationsToFinalize', {
      factory: () => new Map<string, Set<object> | null>(),
    });
  }

  get #buildScriptFilters(): BuildScriptFilters {
    return this.getContextData(CONTEXT_DATA_BUILD_SCRIPT_FILTERS_KEY, { factory: (): BuildScriptFilters => new Map() });
  }

  get #commandsToLoad(): Set<string> {
    return this.getContextData('jhipster:loadedNamespaces', {
      factory: () => new Set<string>(),
    });
  }

  get context(): any {
    return undefined;
  }

  /**
   * Override yeoman generator's usage function to fine tune --help message.
   */
  usage(): string {
    return super.usage().replace('yo jhipster:', 'jhipster ');
  }

  /**
   * Metadata attached by yeoman-generator to the files written through the write helpers (`writeFiles`, `editFile`,
   * `writeDestination`, `renderTemplate`, `copyTemplate`, ...), available as `file.editorMetadata` to the
   * `jhipster:bootstrap` commit transforms. Generators that are not bound to a project (`uniqueGlobally` feature)
   * attach no metadata. `gitRoot` is the directory where the `jhipster:git` generator of the current context
   * initializes the repository, if any.
   */
  override get editorMetadata(): EditorMetadata | undefined {
    if (this.features.uniqueGlobally) {
      return undefined;
    }
    const gitRoot = this.getContextData<string | undefined>(CONTEXT_DATA_GIT_ROOT_KEY, { factory: () => undefined });
    return gitRoot ? { gitRoot } : {};
  }

  /**
   * JHipster config with default values fallback
   */
  get jhipsterConfigWithDefaults(): Readonly<Config> {
    if (this.features.uniqueGlobally) {
      throw new Error('jhipsterConfigWithDefaults is not available in uniqueGlobally generators');
    }
    return removeFieldsWithNullishValues(this.config.getAll());
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asAnyTaskGroup<const T extends Record<string, GenericTask<this, any>>>(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /** Whether to skip the checks of the environment, like the required tools, the versions and the blueprints installed. */
  get skipEnvironmentChecks(): boolean | undefined {
    return this.skipChecks || this.#skipEnvironmentChecks;
  }

  set skipEnvironmentChecks(skipEnvironmentChecks: boolean | undefined) {
    this.#skipEnvironmentChecks = skipEnvironmentChecks;
  }

  /** Whether to skip the checks of consistency of what is asked, like the options, the config and the entities. */
  get skipConsistencyChecks(): boolean | undefined {
    return this.skipChecks || this.#skipConsistencyChecks;
  }

  set skipConsistencyChecks(skipConsistencyChecks: boolean | undefined) {
    this.#skipConsistencyChecks = skipConsistencyChecks;
  }

  /**
   * Warn or throws check failure based on current skipConsistencyChecks option.
   * @param message
   */
  handleCheckFailure(message: string) {
    if (this.skipConsistencyChecks) {
      this.log.warn(message);
    } else {
      throw new Error(`${message}
You can ignore this error by passing '--skip-consistency-checks' to jhipster command.`);
    }
  }

  /**
   * Wrapper for `semver.lt` to check if the oldVersion exists and is less than the newVersion.
   * Can be used by blueprints.
   */
  isVersionLessThan(oldVersion: string | null, newVersion: string): boolean {
    return oldVersion ? semverLessThan(oldVersion, newVersion) : false;
  }

  /**
   * Get arguments for the priority
   */
  getArgsForPriority(_priorityName: string) {
    return [{}];
  }

  /**
   * Check if the generator should ask for prompts.
   */
  shouldAskForPrompts(_firstArg: any): boolean {
    return true;
  }

  /**
   * Override yeoman-generator method to drop the tasks of skipped priorities at the queue.
   *
   * Filtering here instead of at `getTaskNames()` also reaches the tasks a generator queues itself,
   * like the file transforms queued by `queueTransformStream()` at the `transform` queue, and leaves
   * yeoman-generator's lifecycle alone: the tasks are still found, they are just never queued.
   *
   * A task with `ignoreSkipPriorities` is queued anyway, for a caller that skips a priority to drop the
   * generator's own tasks and adds a task of its own to that same priority.
   */
  override queueTask(task: Task<this> & { ignoreSkipPriorities?: boolean }): void {
    const { skipPriorities } = this.options;
    if (skipPriorities && !task.ignoreSkipPriorities && !this.features.disableSkipPriorities) {
      const queueName = task.queueName ?? PRIORITY_NAMES.DEFAULT;
      // Every base registers its own priorities, so the queue of a priority is looked up at the
      // generator instead of a static map: base-application and base-workspaces priorities such as
      // writingEntities or promptingWorkspaces are not known by base-core.
      const [priorityName = queueName] = Object.entries(this._queues).find(([, queue]) => queue.queueName === queueName) ?? [];
      if (skipPriorities.includes(priorityName)) {
        return;
      }
    }
    super.queueTask(task);
  }

  _queueCurrentJHipsterCommandTasks() {
    this.queueTask({
      queueName: QUEUES.INITIALIZING_QUEUE,
      taskName: 'parseCurrentCommand',
      cancellable: true,
      method() {
        try {
          this.#getCurrentJHipsterCommand();
        } catch {
          return;
        }
        this.#parseCurrentJHipsterCommand();
      },
    });

    this.queueTask({
      queueName: QUEUES.PROMPTING_QUEUE,
      taskName: 'promptCurrentCommand',
      cancellable: true,
      async method() {
        try {
          const command = this.#getCurrentJHipsterCommand();
          if (!command.configs) return;
        } catch {
          return;
        }
        const [firstArg] = this.getArgsForPriority(PRIORITY_NAMES.INITIALIZING);
        if (!this.shouldAskForPrompts(firstArg)) return;
        await this.#promptCurrentJHipsterCommand();
      },
    });

    this.queueTask({
      queueName: QUEUES.CONFIGURING_QUEUE,
      taskName: 'configureCurrentCommand',
      cancellable: true,
      method() {
        try {
          const command = this.#getCurrentJHipsterCommand();
          if (!command.configs) return;
        } catch {
          return;
        }
        this.#configureCurrentJHipsterCommandConfig();
      },
    });

    this.queueTask({
      queueName: QUEUES.COMPOSING_QUEUE,
      taskName: 'composeCurrentCommand',
      cancellable: true,
      async method() {
        try {
          this.#getCurrentJHipsterCommand();
        } catch {
          return;
        }
        await this.#composeCurrentJHipsterCommand();
      },
    });

    const { loadCommand = [], skipLoadCommand = true } = this.features;
    if (skipLoadCommand) {
      return;
    }

    const commandWithConfigs = (command: JHipsterCommandDefinition): command is SetRequired<JHipsterCommandDefinition, 'configs'> =>
      !!command.configs;

    const mergeCommandsConfigs = (commands: JHipsterCommandDefinition[]): JHipsterConfigs => {
      const mergedConfigs: JHipsterConfigs = {};
      for (const command of commands.filter(commandWithConfigs)) {
        Object.assign(mergedConfigs, command.configs);
      }
      return mergedConfigs;
    };

    type NamespaceCommand = { namespace: string; command: JHipsterCommandDefinition };
    /** The imports of a command, `:<generator>` being a generator of the package of the importing one. */
    const importsOf = ({ namespace, command }: NamespaceCommand) =>
      (command.import ?? []).map(imported => ({ imported, importedBy: namespace }));

    /**
     * The commands of the generators, with their imports when `loadImports`. A generator imported (`importedBy`) is
     * required to be registered.
     */
    const collectNamespaceCommands = async (
      { loadImports }: { loadImports: boolean },
      ...generators: { imported: string; importedBy?: string }[]
    ): Promise<NamespaceCommand[]> => {
      const result: NamespaceCommand[] = [];
      for (const { imported, importedBy } of generators) {
        const namespace = resolveGeneratorNamespace(imported, { from: importedBy });
        const commandsToLoad = this.#commandsToLoad;
        if (!commandsToLoad.has(namespace)) {
          commandsToLoad.add(namespace);
          const meta = this.env.getGeneratorMeta(namespace);
          if (!meta && importedBy) {
            throw new Error(`The generator ${namespace} imported by ${importedBy} is not registered`);
          }
          const command = requireGeneratorCommand(meta);
          if (command) {
            const namespaceCommand = { namespace, command };
            result.push(namespaceCommand);
            if (loadImports) {
              result.push(...(await collectNamespaceCommands({ loadImports: true }, ...importsOf(namespaceCommand))));
            }
          }
        }
      }
      return result;
    };

    const directCommands: NamespaceCommand[] = [];
    let directCommandsMergedConfigs: JHipsterConfigs = {};
    this.queueTask({
      queueName: QUEUES.LOADING_QUEUE,
      taskName: 'loadingCommand',
      cancellable: true,
      async method() {
        try {
          const commandsToLoad = this.#commandsToLoad;
          if (!commandsToLoad.has(this.options.namespace)) {
            const command = this.#getCurrentJHipsterCommand();
            if (command.configs) {
              commandsToLoad.add(this.options.namespace);
              directCommands.push({ namespace: this.options.namespace, command });
            } else {
              directCommands.push(...(await collectNamespaceCommands({ loadImports: false }, { imported: this.options.namespace })));
            }
          }
        } catch {
          // Ignore non-existing command
        }

        const split = this.options.namespace.split(':');
        if (split.length === 3 && split[2] === 'bootstrap') {
          const mainNamespace = this.options.namespace.replace(':bootstrap', '');
          directCommands.push(...(await collectNamespaceCommands({ loadImports: false }, { imported: mainNamespace })));
        }

        directCommandsMergedConfigs = mergeCommandsConfigs(directCommands.map(({ command }) => command));

        // The options of JHipster are checked when loaded, the ones a generator adds to its own command are known here only.
        this.validateStoredConfigs(directCommandsMergedConfigs);
        if (this.blueprintStorage) {
          validateConfigs(directCommandsMergedConfigs, 'blueprint', this.blueprintStorage.getAll());
          mutateData(this.context, getCommandBlueprintLoadingMutations(this as unknown as BaseGenerator, directCommandsMergedConfigs));
        }
      },
    });

    this.queueTask({
      queueName: QUEUES.PREPARING_QUEUE,
      taskName: 'preparingCurrentCommand',
      cancellable: true,
      method() {
        mutateData(
          this.context,
          getCommandDefaultMutations(directCommandsMergedConfigs),
          getCommandDerivedPropertyMutations(directCommandsMergedConfigs),
        );

        const imports = directCommands.flatMap(importsOf);
        if (imports.length > 0 || loadCommand.length > 0) {
          // Populate imported commands and loadCommand, to allow the generator itself to load them.
          this.queueTask({
            queueName: QUEUES.PREPARING_QUEUE,
            taskName: 'preparingImportedCommand',
            cancellable: true,
            async method() {
              // The commands the generator loads, and the imports of a command it loads, are of the generator.
              const importedBy = this.options.namespace;
              const importedCommandNamespaces = [
                ...loadCommand.filter(l => typeof l === 'string').map(imported => ({ imported, importedBy })),
                ...loadCommand
                  .filter(l => typeof l === 'object')
                  .flatMap(l => l.import ?? [])
                  .map(imported => ({ imported, importedBy })),
                ...imports,
              ];
              const importedCommands = [
                ...loadCommand.filter(l => typeof l === 'object'),
                ...(await collectNamespaceCommands({ loadImports: true }, ...importedCommandNamespaces)).map(({ command }) => command),
              ];
              const mergedImportedConfigs = mergeCommandsConfigs(importedCommands);
              mutateData(
                this.context,
                getCommandDefaultMutations(mergedImportedConfigs),
                getCommandDerivedPropertyMutations(mergedImportedConfigs),
              );
            },
          });
        }
      },
    });
  }

  /**
   * The options stored in the configuration of JHipster the blueprints in use define, none without support of blueprints.
   */
  protected getBlueprintsStorageConfigs(): JHipsterConfigs {
    return {};
  }

  /**
   * Checks the values of the configuration of JHipster with the options given. An option a blueprint defines too is checked by the
   * definition of the blueprint, which takes precedence in the command line.
   */
  protected validateStoredConfigs(configs: JHipsterConfigs): void {
    validateConfigs({ ...configs, ...this.getBlueprintsStorageConfigs() }, 'storage', this.config.getAll());
  }

  /**
   * Get the current Command Definition for the generator.
   * `generatorCommand` takes precedence.
   */
  #getCurrentJHipsterCommand(): JHipsterCommandDefinition {
    if (!this.generatorCommand) {
      const command = requireGeneratorCommand(this._meta);
      if (!command) {
        throw new Error(`Command not found for generator ${this.options.namespace}`);
      }
      this.generatorCommand = command;
      return command;
    }
    return this.generatorCommand;
  }

  /**
   * Parse command definition arguments, options and configs.
   * Blueprints with command override takes precedence.
   */
  #parseCurrentJHipsterCommand() {
    const generatorCommand = this.#getCurrentJHipsterCommand();
    this.#parseJHipsterCommand(generatorCommand);
  }

  /**
   * Prompts for command definition configs.
   * Blueprints with command override takes precedence.
   */
  async #promptCurrentJHipsterCommand() {
    const generatorCommand = this.#getCurrentJHipsterCommand();
    if (!generatorCommand.configs) {
      throw new Error(`Configs not found for generator ${this.options.namespace}`);
    }
    return this.prompt(this.#prepareQuestions(generatorCommand.configs));
  }

  /**
   * Configure the current JHipster command.
   * Blueprints with command override takes precedence.
   */
  #configureCurrentJHipsterCommandConfig() {
    const generatorCommand = this.#getCurrentJHipsterCommand();
    if (!generatorCommand.configs) {
      throw new Error(`Configs not found for generator ${this.options.namespace}`);
    }

    for (const [name, def] of Object.entries(generatorCommand.configs)) {
      def.configure?.(this, (this.options as any)[name]);
    }
  }

  /**
   * Load the current JHipster command storage configuration into the context.
   * Blueprints with command override takes precedence.
   */
  loadCurrentJHipsterCommandConfig(context: any) {
    const generatorCommand = this.#getCurrentJHipsterCommand();
    if (!generatorCommand.configs) {
      throw new Error(`Configs not found for generator ${this.options.namespace}`);
    }

    loadConfig.call(this, generatorCommand.configs, { application: context });
  }

  /**
   * @experimental
   * Compose the current JHipster command compose.
   * Blueprints commands compose without generators will be composed.
   */
  async #composeCurrentJHipsterCommand() {
    const generatorCommand = this.#getCurrentJHipsterCommand();
    for (const compose of generatorCommand.compose ?? []) {
      await this.composeWithJHipster(compose);
    }

    for (const compose of this.generatorsToCompose) {
      await this.composeWithJHipster(compose);
    }
  }

  #parseJHipsterCommand(commandDef: JHipsterCommandDefinition) {
    // @ts-expect-error removed property.
    if (!this.skipConsistencyChecks && commandDef.options) {
      throw new Error('Options are not supported anymore in JHipster commands, please use configs instead');
    }
    if (commandDef.arguments) {
      this._parseJHipsterArguments(commandDef.arguments);
    } else if (commandDef.configs) {
      this._parseJHipsterArguments(extractArgumentsFromConfigs(commandDef.configs));
    }
    if (commandDef.configs) {
      this.#parseJHipsterConfigs(commandDef.configs);
    }
  }

  #parseJHipsterConfigs(configs: JHipsterConfigs = {}) {
    Object.entries(configs).forEach(([optionName, configDesc]) => {
      const optionsDesc = convertConfigToOption(optionName, configDesc);
      if (!optionsDesc?.type) return;

      let optionValue;
      const { name, type } = optionsDesc;
      const envName = configDesc.cli?.env;
      // Hidden options are test options, which doesn't rely on commander for options parsing.
      // We must parse environment variables manually
      if ((this.options as Record<string, any>)[name!] === undefined && envName && process.env[envName]) {
        optionValue = process.env[envName];
      } else {
        optionValue = (this.options as Record<string, any>)[name!];
      }
      if (optionValue !== undefined) {
        optionValue = type !== Array && type !== Function ? type(optionValue) : optionValue;
        switch (optionsDesc.scope) {
          case 'storage': {
            this.config.set(optionName as keyof Config, optionValue);
            break;
          }
          case 'blueprint': {
            if (!this.blueprintStorage) {
              throw new Error('Blueprint storage is not initialized');
            }
            this.blueprintStorage.set(optionName, optionValue);
            break;
          }
          case 'generator': {
            (this as Record<string, any>)[optionName] = optionValue;
            break;
          }
          case 'context': {
            this.context[optionName] = optionValue;
            break;
          }
          default: {
            if (optionsDesc.scope !== 'none') {
              throw new Error(`Scope ${optionsDesc.scope} not supported`);
            }
          }
        }
      } else if (
        optionsDesc.default !== undefined &&
        optionsDesc.scope === 'generator' &&
        (this as Record<string, any>)[optionName] === undefined
      ) {
        (this as Record<string, any>)[optionName] = optionsDesc.default;
      }
    });
  }

  _parseJHipsterArguments(jhipsterArguments: JHipsterArguments = {}) {
    const hasPositionalArguments = Boolean(this.options.positionalArguments);
    let positionalArguments: unknown[] = hasPositionalArguments ? this.options.positionalArguments! : this._args;
    const argumentEntries = Object.entries(jhipsterArguments);
    if (hasPositionalArguments && positionalArguments.length > argumentEntries.length) {
      throw new Error('More arguments than allowed');
    }

    argumentEntries.find(([argumentName, argumentDef]) => {
      if (positionalArguments.length > 0) {
        let argument: any;
        if (hasPositionalArguments || argumentDef.type !== Array) {
          // Positional arguments already parsed or a single argument.
          argument = Array.isArray(positionalArguments) ? positionalArguments.shift() : positionalArguments;
        } else {
          // Varargs argument.
          argument = positionalArguments;
          positionalArguments = [];
        }
        // Replace varargs empty array with undefined.
        argument = Array.isArray(argument) && argument.length === 0 ? undefined : argument;
        if (argument !== undefined) {
          const convertedValue = !argumentDef.type || argumentDef.type === Array ? argument : argumentDef.type(argument);
          switch (argumentDef.scope) {
            case undefined:
            case 'generator': {
              (this as Record<string, any>)[argumentName] = convertedValue;
              break;
            }
            case 'context': {
              this.context[argumentName] = convertedValue;
              break;
            }
            case 'storage': {
              this.config.set(argumentName as keyof Config, convertedValue);
              break;
            }
            case 'blueprint': {
              if (!this.blueprintStorage) {
                throw new Error('Blueprint storage is not initialized');
              }
              this.blueprintStorage.set(argumentName, convertedValue);
              break;
            }
          }
        }
      } else {
        if (argumentDef.required) {
          throw new Error(`Missing required argument ${argumentName}`);
        }
        return true;
      }
      return false;
    });

    // Arguments should only be parsed by the root generator, cleanup to don't be forwarded.
    this.options.positionalArguments = [];
  }

  #prepareQuestions(configs: JHipsterConfigs = {}): Parameters<CoreGenerator['prompt']>[0] {
    return Object.entries(configs)
      .filter(([_name, def]) => def?.prompt)
      .map(([name, def]) => {
        let promptSpec = typeof def.prompt === 'function' ? def.prompt(this, def) : { ...def.prompt };
        const { pattern } = def;
        if (pattern && promptSpec.type === 'input' && !promptSpec.validate) {
          promptSpec = {
            ...promptSpec,
            validate: (input: string) => matchesPattern(pattern, input) || `The value is not valid, it must match ${pattern}.`,
          };
        }
        let storage: any;
        switch (def.scope) {
          case 'storage':
          case undefined: {
            storage = this.config;
            if (promptSpec.default === undefined) {
              promptSpec = { ...promptSpec, default: () => (this.jhipsterConfigWithDefaults as Record<string, any>)[name] };
            }
            break;
          }
          case 'blueprint': {
            if (!this.blueprintStorage) {
              throw new Error('Blueprint storage is not initialized');
            }
            storage = this.blueprintStorage;
            break;
          }
          case 'generator': {
            storage = {
              getPath: (path: string) => get(this, path),
              setPath: (path: string, value: any) => set(this, path, value),
            };
            break;
          }
          case 'context': {
            storage = {
              getPath: (path: string) => get(this.context, path),
              setPath: (path: string, value: any) => set(this.context, path, value),
            };
            break;
          }
        }
        return {
          name,
          choices: def.choices,
          ...promptSpec,
          storage,
        };
      }) as Parameters<CoreGenerator['prompt']>[0];
  }

  get #jhipsterGeneratorRelativePath(): string {
    if (!this.#jhipsterGeneratorRelativePath_) {
      try {
        this.#jhipsterGeneratorRelativePath_ = requireNamespace(this.options.namespace, {
          allowPackageOnlyNamespace: false,
        }).generator.replace(':', '/generators/');
      } catch {
        throw new Error('Could not determine the generator name');
      }
    }
    return this.#jhipsterGeneratorRelativePath_;
  }

  /**
   * Alternative templatePath that fetches from the blueprinted generator, instead of the blueprint.
   */
  jhipsterTemplatePath(...path: string[]): string {
    return this.fetchFromInstalledJHipster(this.#jhipsterGeneratorRelativePath, 'templates', ...path);
  }

  /**
   * Returns the resources path in the blueprinted jhipster generator
   */
  jhipsterResourcesPath(...path: string[]): string {
    return this.fetchFromInstalledJHipster(this.#jhipsterGeneratorRelativePath, 'resources', ...path);
  }

  /**
   * Reads a resource file from the generator
   */
  readResource(path: string): string | null {
    return this.fs.read(this.resourcesPath(path));
  }

  /**
   * Join a path to the source root.
   * @param dest - path parts
   * @return joined path
   */
  resourcesPath(...dest: string[]): string {
    const filepath = join(...dest);

    if (isAbsolute(filepath)) {
      return filepath;
    }

    return this.templatePath('../resources', filepath);
  }

  /**
   * Reads a resource file from the blueprinted jhipster generator
   */
  readJHipsterResource(path: string): string | null {
    return this.fs.read(this.jhipsterResourcesPath(path));
  }

  /**
   * Compose with a jhipster generator using default jhipster config, but queue it immediately.
   */
  async dependsOnJHipster<const G extends keyof GeneratorsByNamespace>(
    gen: G,
    options?: ComposeOptions<GeneratorsByNamespace[G]>,
  ): Promise<GeneratorsByNamespace[G]>;
  async dependsOnJHipster(gen: string, options?: ComposeOptions<CoreGenerator>): Promise<CoreGenerator>;
  async dependsOnJHipster(generator: string, options?: ComposeOptions<CoreGenerator>): Promise<CoreGenerator> {
    return this.composeWithJHipster(generator, {
      ...options,
      schedule: false,
    });
  }

  /**
   * Compose with a jhipster bootstrap generator using default jhipster config, but queue it immediately.
   */
  dependsOnBootstrap<const G extends GeneratorsWithBootstrap>(
    gen: G,
    options?: ComposeOptions<GeneratorsByNamespace[`jhipster:${G}:bootstrap`]>,
  ) {
    return this.dependsOnJHipster(`jhipster:${gen}:bootstrap`, options);
  }

  /**
   * Compose with a jhipster generator using default jhipster config.
   * @return {object} the composed generator
   */
  async composeWithJHipster<const G extends keyof GeneratorsByNamespace>(
    gen: G,
    options?: ComposeOptions<GeneratorsByNamespace[G]>,
  ): Promise<GeneratorsByNamespace[G]>;
  async composeWithJHipster(gen: string, options?: ComposeOptions<CoreGenerator>): Promise<CoreGenerator>;
  async composeWithJHipster(gen: string, options?: ComposeOptions<CoreGenerator>): Promise<CoreGenerator> {
    assert(typeof gen === 'string', 'generator should be a string');
    let generator: string = gen;
    if (!isAbsolute(generator)) {
      // `:<generator>` is a generator of the package of this one.
      const namespace = resolveGeneratorNamespace(generator, { from: this.options.namespace });
      if (await this.env.get(namespace)) {
        generator = namespace;
      } else {
        throw new Error(`Generator ${generator} was not found`);
      }
    }

    // The blueprints belong to the project they are given for: a generator composed in another folder uses the blueprints
    // of the .yo-rc.json of that folder, unless they are passed to it.
    const { destinationRoot } = options?.generatorOptions ?? {};
    const inheritedOptions =
      destinationRoot && resolve(this.destinationRoot(), destinationRoot) !== this.destinationRoot() ?
        optionsForAnotherProject(this.options)
      : this.options;
    return this.composeWith(generator, {
      forwardOptions: false,
      ...options,
      generatorOptions: {
        ...inheritedOptions,
        positionalArguments: undefined,
        ...options?.generatorOptions,
      },
    });
  }

  /**
   * Removes a legacy file of the project.
   * The file is deleted in the mem-fs with the conflicter status forced: the commit removes it from the disk without
   * asking, while a dry run, an exported application and a deferred commit keep it.
   */
  removeFile(...path: string[]): string {
    const destinationFile = this.destinationPath(...path);
    this.removeLegacyFiles([destinationFile]);
    return destinationFile;
  }

  /**
   * Removes a legacy folder of the project.
   * Its files, dotfiles included, are removed like {@link removeFile} does, and the commit removes the folders they
   * leave empty.
   */
  removeFolder(...path: string[]): void {
    // Without a trailing separator, to match the paths of its files.
    const destinationFolder = resolve(this.destinationPath(...path));
    if (statSync(destinationFolder, { throwIfNoEntry: false })?.isDirectory()) {
      this.log.info(`Removing legacy folder ${relative(this.env.logCwd, destinationFolder)}`);
    }
    // Links are neither followed nor removed: the files of a linked folder are not part of the folder.
    this.fs.delete(`${destinationFolder}/**`, { globOptions: { dot: true, followSymbolicLinks: false } });
    const folderPrefix = `${destinationFolder}${sep}`;
    for (const file of this.fs.store.all()) {
      if (file.path.startsWith(folderPrefix) && isFileStateDeleted(file)) {
        setConflicterStatus(file, 'force');
        file.editorMetadata = { ...file.editorMetadata, legacyFolder: destinationFolder } satisfies EditorMetadata;
      }
    }
  }

  /**
   * Deletes legacy files in the mem-fs, see {@link removeFile}.
   * @param filePaths absolute paths of the files
   */
  protected removeLegacyFiles(filePaths: string[]): void {
    this.fs.delete(filePaths);
    for (const filePath of filePaths) {
      if (statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
        this.log.info(`Removing legacy file ${relative(this.env.logCwd, filePath)}`);
      }
      if (this.fs.store.existsInMemory(filePath)) {
        const file = this.fs.store.get(filePath);
        if (isFileStateDeleted(file)) {
          setConflicterStatus(file, 'force');
        }
      }
    }
  }

  /**
   * Fetch files from the generator-jhipster instance installed
   */
  fetchFromInstalledJHipster(...path: string[]): string {
    if (path) {
      return joinPath(import.meta.dirname, '..', ...path);
    }
    return path;
  }

  /**
   * Utility function to write file.
   *
   * @param source
   * @param destination - destination
   * @param data - template data
   * @param copyOptions - the options of the copy, and `buildScript`, the name of the build script filter of the data (by
   *   default the one of the destination), or `false` to render the file with the data as it is
   */
  writeFile(
    source: string,
    destination: string,
    data?: Parameters<CoreGenerator['renderTemplate']>[2],
    { buildScript, ...copyOptions }: Parameters<CoreGenerator['renderTemplate']>[3] & { buildScript?: string | false } = {},
  ) {
    const root = this.jhipsterTemplatesFolders ?? this.templatePath();
    // Without data, the generator is the data of the template.
    const templateData = data === undefined ? (this as any) : { ...templateUtilities, ...(data as object) };
    try {
      // Without data the generator is the data: it is not filtered, a template of a build script takes its data.
      const renderData = data === undefined ? templateData : this.filterBuildScriptData(destination, templateData, buildScript);
      return this.renderTemplate(source, destination, renderData, {
        noGlob: true,
        ...copyOptions,
        transformOptions: { root, ...copyOptions.transformOptions },
      });
    } catch (error) {
      throw new Error(`Error writing file ${source} to ${destination}: ${error}`, { cause: error });
    }
  }

  /**
   * The data to render a template with: the data of a build script is filtered, so a value of the configuration cannot close
   * a literal of the build script and append code to it.
   * The filter is the one `buildScript` names, else the one registered for the destination, like the one of a `pom.xml`;
   * `false` renders the file with the data as it is.
   * The filters, named or not, are the ones of the destination root, a workspace has other ones for each of its applications,
   * and get the path of the file relative to it: a file outside of it is filtered too.
   */
  private filterBuildScriptData<DataType extends object>(destinationFile: string, data: DataType, buildScript?: string | false): DataType {
    if (buildScript === false) {
      return data;
    }
    const file = relative(this.destinationRoot(), resolve(this.destinationRoot(), destinationFile));
    const filter = findBuildScriptFilter(this.#buildScriptFilters, file, buildScript);
    if (!filter) {
      return data;
    }
    // The tests take the versions as quoted placeholders.
    return createBuildScriptData(data, { filter, allowValue: this.useVersionPlaceholders ? /^'[A-Z0-9-]+-VERSION'$/ : undefined });
  }

  /**
   * write the given files using provided options.
   *
   * @todo Convert to sync in v10.
   */
  async writeFiles<DataType>(options: WriteFileOptions<DataType, this>): Promise<string[]> {
    const paramCount = Object.keys(options).filter(key => ['sections', 'blocks', 'templates'].includes(key)).length;
    assert(paramCount > 0, 'One of sections, blocks or templates is required');
    assert(paramCount === 1, 'Only one of sections, blocks or templates must be provided');

    // The templates get the utilities they call in their data.
    let templateData: DataType = { ...templateUtilities, ...(options.context as object | undefined) } as DataType;
    const { rootTemplatesPath, customizeTemplatePath = file => file, transform: methodTransform = [] } = options;
    const startTime = performance.now();
    const { customizeTemplatePaths: contextCustomizeTemplatePaths = [] } = templateData as WriteContext;

    const { jhipster7Migration } = this.features;
    if (jhipster7Migration) {
      templateData = createJHipster7Context(this, templateData as any, {
        log: jhipster7Migration === 'verbose' ? (msg: string) => this.log.info(msg) : () => {},
      }) as DataType;
    }

    /* Build lookup order first has preference.
     * Example
     * rootTemplatesPath = ['reactive', 'common']
     * jhipsterTemplatesFolders = ['/.../generator-jhipster-blueprint/server/templates', '/.../generator-jhipster/server/templates']
     *
     * /.../generator-jhipster-blueprint/server/templates/reactive/templatePath
     * /.../generator-jhipster-blueprint/server/templates/common/templatePath
     * /.../generator-jhipster/server/templates/reactive/templatePath
     * /.../generator-jhipster/server/templates/common/templatePath
     */
    let rootTemplatesAbsolutePath: string | string[];
    if (!rootTemplatesPath) {
      rootTemplatesAbsolutePath = this.jhipsterTemplatesFolders;
    } else if (typeof rootTemplatesPath === 'string' && isAbsolute(rootTemplatesPath)) {
      rootTemplatesAbsolutePath = rootTemplatesPath;
    } else {
      rootTemplatesAbsolutePath = this.jhipsterTemplatesFolders.flatMap(templateFolder =>
        (Array.isArray(rootTemplatesPath) ? rootTemplatesPath : [rootTemplatesPath]).map(relativePath =>
          join(templateFolder, relativePath),
        ),
      );
    }

    const normalizeEjs = (file: string) => file.replace(/\.ejs$/, '');
    const resolveCallback = <ReturnType extends boolean | string | undefined>(
      maybeCallback: ReturnType | ((data: any) => ReturnType),
    ): ReturnType => {
      if (typeof maybeCallback === 'function') {
        return resolveCallback(maybeCallback.call(this, templateData));
      }
      return maybeCallback;
    };

    type RenderTemplateParam = {
      condition?: boolean;
      sourceFile: string | ((data: any) => string);
      destinationFile: string | ((data: any) => string);
      options?: { renderOptions?: any };
      noEjs?: boolean;
      transform?: any[];
      binary?: boolean;
      metadata?: EditorMetadata;
      buildScript?: string | false;
    };

    const renderTemplate = ({
      condition,
      sourceFile,
      destinationFile,
      options,
      noEjs,
      transform,
      binary,
      metadata,
      buildScript,
    }: RenderTemplateParam): undefined | string => {
      if (condition !== undefined && !resolveCallback(condition)) {
        return undefined;
      }
      sourceFile = resolveCallback(sourceFile);
      const extension = extname(sourceFile);
      const isBinary = binary || ['.png', '.jpg', '.gif', '.svg', '.ico'].includes(extension);
      const appendEjs = noEjs === undefined ? !isBinary && extension !== '.ejs' : !noEjs;
      let targetFile: string;
      if (typeof destinationFile === 'function') {
        targetFile = resolveCallback(destinationFile);
      } else {
        targetFile = appendEjs ? normalizeEjs(destinationFile) : destinationFile;
      }

      let sourceFileFrom: string;
      if (Array.isArray(rootTemplatesAbsolutePath)) {
        // Look for existing templates
        let existingTemplates = rootTemplatesAbsolutePath
          .map(rootPath => this.templatePath(rootPath, sourceFile))
          .filter(templateFile => existsSync(appendEjs ? `${templateFile}.ejs` : templateFile));

        if (existingTemplates.length === 0 && jhipster7Migration) {
          existingTemplates = rootTemplatesAbsolutePath
            .map(rootPath => this.templatePath(rootPath, appendEjs ? sourceFile : `${sourceFile}.ejs`))
            .filter(templateFile => existsSync(templateFile));
        }

        if (existingTemplates.length > 1) {
          const moreThanOneMessage = `Multiple templates were found for file ${sourceFile}, using the first
templates: ${JSON.stringify(existingTemplates, null, 2)}`;
          if (existingTemplates.length > 2) {
            this.log.warn(`Possible blueprint conflict detected: ${moreThanOneMessage}`);
          } else {
            this.log.debug(moreThanOneMessage);
          }
        }
        sourceFileFrom = existingTemplates.shift()!;
      } else {
        sourceFileFrom = this.templatePath(rootTemplatesAbsolutePath, sourceFile);
      }

      const file = customizeTemplatePath.call(this, { sourceFile, resolvedSourceFile: sourceFileFrom, destinationFile: targetFile });
      if (!file) {
        return undefined;
      }
      sourceFileFrom = file.resolvedSourceFile;
      targetFile = file.destinationFile;

      let templatesRoots = Array.isArray(rootTemplatesAbsolutePath) ? [...rootTemplatesAbsolutePath] : [rootTemplatesAbsolutePath];
      for (const contextCustomizeTemplatePath of contextCustomizeTemplatePaths) {
        const file: undefined | { sourceFile: string; resolvedSourceFile: string; destinationFile: string; templatesRoots: string[] } =
          contextCustomizeTemplatePath.call(
            this,
            {
              namespace: this.options.namespace,
              sourceFile,
              resolvedSourceFile: sourceFileFrom,
              destinationFile: targetFile,
              templatesRoots,
            },
            templateData,
          );
        if (!file) {
          return undefined;
        }
        sourceFileFrom = file.resolvedSourceFile;
        targetFile = file.destinationFile;
        ({ templatesRoots } = file);
      }

      if (sourceFileFrom === undefined) {
        throw new Error(`Template file ${sourceFile} was not found at ${rootTemplatesAbsolutePath}`);
      }

      try {
        if (noEjs || (!appendEjs && extname(sourceFileFrom) !== '.ejs')) {
          this.copyTemplate(sourceFileFrom, targetFile, { noGlob: true, metadata });
        } else {
          if ((templateData as any).entityClass) {
            if (!(templateData as any).baseName) {
              throw new Error('baseName is required at templates context');
            }
            const sourceBasename = basename(sourceFileFrom);
            this.emit('before:render', sourceBasename, templateData);
          }

          const transformOptions = {
            ...options?.renderOptions,
            // Set root for ejs to lookup for partials.
            root: templatesRoots,
          };
          const copyOptions = { noGlob: true, transformOptions, metadata };
          const renderData = this.filterBuildScriptData(targetFile, templateData as any, buildScript);
          this.renderTemplate(appendEjs ? `${sourceFileFrom}.ejs` : sourceFileFrom, targetFile, renderData, copyOptions);
        }
      } catch (error) {
        throw new Error(`Error rendering template ${sourceFileFrom} to ${targetFile}: ${error}`, { cause: error });
      }
      if (!isBinary && transform?.length) {
        this.editFile(targetFile, { metadata }, ...transform);
      }
      return targetFile;
    };

    let parsedTemplates: RenderTemplateParam[];
    if ('sections' in options || 'blocks' in options) {
      const sectionTransform = 'sections' in options ? (options.sections._?.transform ?? []) : [];

      parsedTemplates = ('sections' in options ? convertWriteFileSectionsToBlocks<DataType, this>(options.sections) : options.blocks)
        .flatMap((block, blockIdx) => {
          const {
            path: blockPathValue = './',
            from: blockFromCallback,
            to: blockToCallback,
            condition: blockConditionCallback,
            transform: blockTransform = [],
            renameTo: blockRenameTo,
            buildScript: blockBuildScript,
          } = block;

          // Temporary variable added to identify section/block
          const blockSpecPath: string = 'blockSpecPath' in block ? (block.blockSpecPath as string) : `${blockIdx}`;

          assert(typeof block === 'object', `Block must be an object for ${blockSpecPath}`);
          assert(Array.isArray(block.templates), `Block templates must be an array for ${blockSpecPath}`);
          if (blockConditionCallback !== undefined && !resolveCallback(blockConditionCallback)) {
            return undefined;
          }
          if (typeof blockPathValue === 'function') {
            throw new TypeError(`Block path should be static for ${blockSpecPath}`);
          }
          const blockPath = resolveCallback(blockFromCallback) ?? resolveCallback(blockPathValue);
          const blockTo = resolveCallback(blockToCallback) ?? resolveCallback(blockPath);
          return block.templates.map((fileSpec, fileIdx) => {
            const fileSpecPath = `${blockSpecPath}[${fileIdx}]`;
            assert(
              typeof fileSpec === 'object' || typeof fileSpec === 'string' || typeof fileSpec === 'function',
              `File must be an object, a string or a function for ${fileSpecPath}`,
            );
            if (typeof fileSpec === 'function') {
              fileSpec = fileSpec.call(this, templateData);
            }
            let noEjs: boolean | undefined;
            let derivedTransform;
            if (typeof blockTransform === 'boolean') {
              noEjs = !blockTransform;
              derivedTransform = [...methodTransform, ...sectionTransform];
            } else {
              derivedTransform = [...methodTransform, ...sectionTransform, ...blockTransform];
            }
            if (typeof fileSpec === 'string') {
              const sourceFile = join(blockPath, fileSpec);
              let destinationFile;
              if (blockRenameTo) {
                destinationFile = this.destinationPath(blockRenameTo.call(this, templateData, fileSpec));
              } else {
                destinationFile = this.destinationPath(blockTo, fileSpec);
              }
              return { sourceFile, destinationFile, noEjs, transform: derivedTransform, buildScript: blockBuildScript };
            }

            const {
              condition,
              options,
              file,
              renameTo,
              transform: fileTransform = [],
              binary,
              metadata,
              buildScript = blockBuildScript,
            } = fileSpec;
            let { sourceFile, destinationFile } = fileSpec;

            if (typeof fileTransform === 'boolean') {
              noEjs = !fileTransform;
            } else if (Array.isArray(fileTransform)) {
              derivedTransform = [...derivedTransform, ...fileTransform];
            } else if (fileTransform !== undefined) {
              throw new Error(`Transform ${fileTransform} value is not supported`);
            }

            const normalizedFile = resolveCallback(sourceFile) ?? resolveCallback(file);
            if (normalizedFile === undefined) {
              throw new Error(`sourceFile is required for ${fileSpecPath}`);
            }
            sourceFile = join(blockPath, normalizedFile);
            destinationFile = resolveCallback(destinationFile) ?? resolveCallback(renameTo) ?? normalizedFile;
            if (blockRenameTo) {
              destinationFile = this.destinationPath(blockRenameTo.call(this, templateData, destinationFile));
            } else {
              destinationFile = this.destinationPath(blockTo, destinationFile);
            }

            const writeOnce = fileSpec.override !== undefined && !resolveCallback(fileSpec.override);
            const existingFile = destinationFile.replace(/\.jhi$/, '');
            if (writeOnce && this.fs.exists(existingFile)) {
              this.log.debug(`skipping file ${destinationFile}`);
              // Written back as it is: a file a generator keeps is told apart from the files no generator writes.
              this.writeDestination(existingFile, this.fs.read(existingFile, { raw: true }), { metadata: { writeOnce: true } });
              return undefined;
            }

            return {
              condition,
              sourceFile,
              destinationFile,
              options,
              transform: derivedTransform,
              noEjs,
              binary,
              buildScript,
              // Flagged when written from its template too: the file is the generator's until it exists.
              metadata: writeOnce ? { ...metadata, writeOnce: true } : metadata,
            };
          });
        })
        .filter(Boolean) as RenderTemplateParam[];
    } else {
      parsedTemplates = options.templates.map(template => {
        if (typeof template === 'string') {
          return { sourceFile: template, destinationFile: template };
        }
        return template;
      }) as RenderTemplateParam[];
    }

    const files = parsedTemplates.map(template => renderTemplate(template)).filter(Boolean) as string[];
    this.log.debug(`Time taken to write files: ${Math.round(performance.now() - startTime)}ms`);
    return files.filter(Boolean);
  }

  /**
   * Edit file content.
   * Edits an empty file if `options.create` is truthy or no callback is passed.
   * @example
   * // Throws if `foo.txt` doesn't exist or append the content.
   * editFile('foo.txt', content => content + 'foo.txt content');
   * @example
   * // Appends `foo.txt` content whether it exists or not.
   * editFile('foo.txt', { create: true }, content => content + 'foo.txt content');
   * @example
   * // Appends `foo.txt` content whether it exists or not using the returned cascaded callback.
   * editFile('foo.txt')(content => content + 'foo.txt content');
   */
  editFile(file: string, ...transformCallbacks: EditFileCallback<this>[]): CascadedEditFileCallback<this>;
  editFile(
    file: string,
    options: EditFileOptions | NeedleInsertion,
    ...transformCallbacks: EditFileCallback<this>[]
  ): CascadedEditFileCallback<this>;

  editFile(
    file: string,
    options?: EditFileOptions | EditFileCallback<this> | NeedleInsertion,
    ...transformCallbacks: EditFileCallback<this>[]
  ): CascadedEditFileCallback<this> {
    let actualOptions: EditFileOptions;
    if (typeof options === 'function') {
      transformCallbacks = [options, ...transformCallbacks];
      actualOptions = {};
    } else if (options === undefined) {
      actualOptions = {};
    } else if ('needle' in options && 'contentToAdd' in options) {
      transformCallbacks = [createNeedleCallback(options), ...transformCallbacks];
      actualOptions = {};
    } else {
      actualOptions = options;
    }
    let filePath = this.destinationPath(file);
    if (!this.env.sharedFs.existsInMemory(filePath) && this.env.sharedFs.existsInMemory(`${filePath}.jhi`)) {
      filePath = `${filePath}.jhi`;
    }

    let originalContent: string | undefined | null;
    try {
      originalContent = this.readDestination(filePath);
    } catch {
      // null return should be treated like an error.
    }

    if (typeof originalContent !== 'string') {
      const { ignoreNonExisting, create } = actualOptions;
      const errorMessage = typeof ignoreNonExisting === 'string' ? ` ${ignoreNonExisting}.` : '';
      if (!create || transformCallbacks.length === 0) {
        // return a noop.
        const noop = () => noop;
        if (ignoreNonExisting === true && !this.ignoreNeedlesError) {
          // The caller expects the file to be missing: nothing to tell.
          this.log.debug(`Unable to find ${filePath}, not edited.`);
          return noop;
        }
        if (ignoreNonExisting || this.ignoreNeedlesError) {
          this.log(`${chalk.yellow('\nUnable to find ')}${filePath}.${chalk.yellow(errorMessage)}\n`);
          return noop;
        }
        throw new Error(`Unable to find ${filePath}. ${errorMessage}`);
      }
      // allow editing non-existing files
      originalContent = '';
    }

    let newContent = originalContent;
    const writeCallback = (...callbacks: EditFileCallback<this>[]): CascadedEditFileCallback<this> => {
      const { autoCrlf = isWin32, assertModified, metadata } = actualOptions;
      try {
        const fileHasCrlf = autoCrlf && hasCrlf(newContent);
        newContent = joinCallbacks(...callbacks).call(this, fileHasCrlf ? normalizeLineEndings(newContent, LF) : newContent, filePath);
        if (assertModified && originalContent === newContent) {
          const errorMessage = `${chalk.yellow('Fail to modify ')}${filePath}.`;
          if (!this.ignoreNeedlesError) {
            throw new Error(errorMessage);
          }
          this.log(errorMessage);
        }
        this.writeDestination(filePath, fileHasCrlf ? normalizeLineEndings(newContent, CRLF) : newContent, { metadata });
      } catch (error: unknown) {
        if (error instanceof Error) {
          throw new Error(`Error editing file ${filePath}: ${error.message} at ${error.stack}`, { cause: error });
        }
        throw new Error(`Unknown Error ${error}`, { cause: error });
      }
      return writeCallback;
    };

    return writeCallback(...transformCallbacks);
  }

  /**
   * Convert value to a yaml and write to destination
   */
  writeDestinationYaml(filepath: string, value: Record<string | number, any>) {
    this.writeDestination(filepath, stringifyYaml(value));
  }

  /**
   * Merge value to an existing yaml and write to destination, keeping the rest of the yaml as written, its comments and
   * its style included.
   */
  mergeDestinationYaml(filepath: string, value: Record<string | number, any>) {
    this.editFile(filepath, content => mergeYamlContent(content, value));
  }

  /**
   * Merge value to an existing json and write to destination
   */
  mergeDestinationJson(filepath: string, value: Record<string | number, any>) {
    this.editFile(filepath, { create: true }, content => JSON.stringify(merge(content ? JSON.parse(content) : {}, value), null, 2));
  }

  /**
   * @experimental
   * The files of the destination matching the patterns, relative to the destination root and sorted: the ones on the disk
   * and the ones in memory, written by this generation, without the ones deleted in memory.
   */
  globDestinationFiles(patterns: string | string[]): string[] {
    const cwd = this.destinationPath();
    const patternList = [patterns].flat();
    const files = new Set(globSync(patternList, { cwd, dot: true, onlyFiles: true }));
    this.env.sharedFs.each(file => {
      const relativePath = posixRelative(cwd.replaceAll('\\', '/'), file.path.replaceAll('\\', '/'));
      if (relativePath.startsWith('..') || !patternList.some(pattern => minimatch(relativePath, pattern, { dot: true }))) return;
      if (isFileStateDeleted(file)) {
        files.delete(relativePath);
      } else if (file.contents) {
        files.add(relativePath);
      }
    });
    return [...files].sort();
  }

  /**
   * Shallow clone or convert dependencies to placeholder if needed.
   */
  prepareDependencies<Dependencies extends Record<string, string>>(
    map: Dependencies,
    valuePlaceholder?: 'java' | 'docker' | ((value: string) => string),
  ): { [Dependency in keyof Dependencies]: string } {
    let placeholder: (value: string) => string;
    if (valuePlaceholder === 'java') {
      placeholder = value => `'${kebabCase(value).toUpperCase()}-VERSION'`;
    } else if (valuePlaceholder === 'docker') {
      placeholder = dockerPlaceholderGenerator;
    } else {
      placeholder = valuePlaceholder ?? (value => `${snakeCase(value).toUpperCase()}_VERSION`);
    }
    if (this.useVersionPlaceholders) {
      return Object.fromEntries(Object.keys(map).map(dep => [dep, placeholder(dep)])) as { [Dependency in keyof Dependencies]: string };
    }
    return {
      ...map,
    };
  }

  loadNodeDependencies(destination: Record<string, string>, source: Record<string, string>): void {
    mutateData(destination, this.prepareDependencies(source));
  }

  /**
   * Load Java dependencies from a gradle catalog file.
   * @param javaDependencies
   * @param gradleCatalog Gradle catalog file path, true for generator-jhipster's generator catalog or falsy for blueprint catalog
   */
  loadJavaDependenciesFromGradleCatalog(javaDependencies: Record<string, string>, gradleCatalogFile?: string): void;
  loadJavaDependenciesFromGradleCatalog(javaDependencies: Record<string, string>, mainGenerator: boolean): void;
  loadJavaDependenciesFromGradleCatalog(javaDependencies: Record<string, string>, gradleCatalog?: string | boolean): void {
    if (typeof gradleCatalog !== 'string') {
      const tomlFile = '../resources/gradle/libs.versions.toml';
      gradleCatalog = gradleCatalog ? this.jhipsterTemplatePath(tomlFile) : this.templatePath(tomlFile);
    }

    const gradleLibsVersions = this.readTemplate(gradleCatalog);
    if (gradleLibsVersions) {
      Object.assign(javaDependencies, this.prepareDependencies(getGradleLibsVersionsProperties(gradleLibsVersions), 'java'));
    }
  }

  readResourcesPackageJson(
    packageJsonFile = 'package.json',
  ): Omit<PackageJson.PackageJsonStandard, 'dependencies' | 'devDependencies'> &
    Record<'dependencies' | 'devDependencies', Record<string, string>> {
    packageJsonFile = this.resourcesPath(packageJsonFile);
    const packageJson = this.fs.readJSON(packageJsonFile, {}) as any;
    return { ...packageJson, devDependencies: { ...packageJson.devDependencies }, dependencies: { ...packageJson.dependencies } };
  }

  loadNodeDependenciesFromPackageJson(destination: Record<string, string>, packageJsonFile?: string): void {
    const { devDependencies, dependencies } = this.readResourcesPackageJson(packageJsonFile);
    this.loadNodeDependencies(destination, { ...devDependencies, ...dependencies });
  }

  /**
   * Print ValidationResult info/warnings or throw result Error.
   */
  validateResult(result: ValidationResult, { throwOnError = true } = {}) {
    // Don't print check info by default for cleaner outputs.
    if (result.debug) {
      if (Array.isArray(result.debug)) {
        for (const debug of result.debug) {
          this.log.debug(debug);
        }
      } else {
        this.log.debug(result.debug);
      }
    }
    if (result.info) {
      if (Array.isArray(result.info)) {
        for (const info of result.info) {
          this.log.info(info);
        }
      } else {
        this.log.info(result.info);
      }
    }
    if (result.warning) {
      if (Array.isArray(result.warning)) {
        for (const warning of result.warning) {
          this.log.warn(warning);
        }
      } else {
        this.log.warn(result.warning);
      }
    }
    if (result.error) {
      if (Array.isArray(result.error)) {
        if (throwOnError && result.error.length > 0) {
          throw new Error(result.error[0]);
        }
        for (const error of result.error) {
          this.log.warn(error);
        }
      } else if (throwOnError) {
        throw new Error(result.error);
      } else {
        this.log.warn(result.error);
      }
    }
  }

  /**
   * Makes the data a mutation context, as `enableDelayedMutations` does, a delayed mutation dropped told in the debug log.
   * With `finalizeAt`, the queue of a priority reading the data, its delayed mutations are applied by the task
   * `queueMutationsFinalization` queues at the start of that queue; once that task ran, the data is left as it is, its
   * mutations applied at once.
   */
  enableDelayedMutations<const T extends object>(data: T, options: { autoDelay?: boolean; finalizeAt?: string } = {}): T {
    const { finalizeAt, ...contextOptions } = options;
    if (finalizeAt) {
      const mutationsToFinalize = this.#mutationsToFinalize;
      if (!mutationsToFinalize.has(finalizeAt)) {
        mutationsToFinalize.set(finalizeAt, new Set());
      }
      const contexts = mutationsToFinalize.get(finalizeAt);
      // Finalized already: a mutation delayed now would never be applied.
      if (!contexts) return data;
      contexts.add(data);
    }
    return enableDelayedMutations(data, {
      ...contextOptions,
      onDroppedMutation: dropped => this.log.debug(droppedMutationMessage(dropped)),
    });
  }

  /**
   * Queues the task applying the delayed mutations of the contexts declared to finalize at the queue (`finalizeAt`),
   * once by folder: queued before the tasks of the generators that read them, it runs first in the queue, once every
   * generator prepared the contexts, the ones declared until then included.
   */
  queueMutationsFinalization(queueName: string): void {
    this.queueTask({
      queueName,
      taskName: `${this.destinationRoot()}#finalizeMutations#${queueName}`,
      once: true,
      // The arguments of the priority would read its data, creating it in a folder without one.
      args: [],
      method: () => {
        const mutationsToFinalize = this.#mutationsToFinalize;
        for (const context of mutationsToFinalize.get(queueName) ?? []) {
          finalizeMutations(context);
        }
        mutationsToFinalize.set(queueName, null);
      },
    });
  }

  /**
   * Checks if there is a newer JHipster version available.
   */
  protected async checkForNewVersion() {
    try {
      const latestJhipster = await latestVersion(GENERATOR_JHIPSTER);
      if (semver.lt(packageJson.version, latestJhipster)) {
        this.log.warn(
          `${
            chalk.yellow(' ______________________________________________________________________________\n\n') +
            chalk.yellow('  JHipster update available: ') +
            chalk.green.bold(latestJhipster) +
            chalk.gray(` (current: ${packageJson.version})`)
          }\n`,
        );
        this.log.log(chalk.yellow(`  Run ${chalk.magenta(`npm install -g ${GENERATOR_JHIPSTER}`)} to update.\n`));
        this.log.log(chalk.yellow(' ______________________________________________________________________________\n'));
      }
    } catch {
      // Ignore error
    }
  }

  /**
   * @deprecated Use `createSimpleGit` from the superclass instead.
   * Create a simple-git instance using current destinationPath as baseDir.
   */
  createGit(options?: Parameters<YeomanGenerator['createSimpleGit']>[0]): ReturnType<YeomanGenerator['createSimpleGit']> {
    return super.createSimpleGit(options);
  }
}

export class CommandCoreGenerator<
  Command extends ParsableCommand,
  AdditionalOptions = unknown,
  AdditionalFeatures = unknown,
> extends CoreGenerator<
  CoreConfig & ExportStoragePropertiesFromCommand<Command>,
  CoreOptions & ExportGeneratorOptionsFromCommand<Command> & AdditionalOptions,
  CoreFeatures & AdditionalFeatures
> {}
