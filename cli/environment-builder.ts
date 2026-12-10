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
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { QueuedAdapter } from '@yeoman/adapter';
import chalk from 'chalk';
import cloneDeep from 'lodash-es/cloneDeep.js';
import mergeWith from 'lodash-es/mergeWith.js';
import Environment, { type Store } from 'yeoman-environment';

import BaseGenerator from '../generators/base/index.ts';
import { type Blueprint, mergeBlueprints, parseBlueprintInfo, parseBlueprints } from '../generators/base/internal/index.ts';
import { getPackageRoot, getSourceRoot, isDistFolder } from '../lib/index.ts';
import { GeneratorsResolver, type LookupBlueprintsOptions } from '../lib/resolver/blueprints.ts';
import { getJHipsterStore } from '../lib/resolver/lookups.ts';
import { createJHipsterLogger, packageNameToNamespace } from '../lib/utils/index.ts';
import { readCurrentPathYoRcFile } from '../lib/utils/yo-rc.ts';

import type { CliCommand } from './types.d.ts';
import { logger } from './utils.ts';

/**
 * The checkout of a blueprint in development, in `JHIPSTER_DEV_PATH`: its generators are looked up, its `.blueprint` is
 * the dev blueprint. Given by the developer, like `JHIPSTER_DEV_BLUEPRINT`, `--disable-blueprints` does not affect it.
 */
const jhipsterDevPath = process.env.JHIPSTER_DEV_PATH ? resolve(process.env.JHIPSTER_DEV_PATH) : undefined;
/** The dev blueprint: the `.blueprint` of `JHIPSTER_DEV_PATH`, else the one of generator-jhipster with `JHIPSTER_DEV_BLUEPRINT=true`. */
const getJHipsterDevBlueprintPath = (): string | undefined => {
  if (jhipsterDevPath) {
    return join(jhipsterDevPath, '.blueprint');
  }
  return process.env.JHIPSTER_DEV_BLUEPRINT === 'true' ? join(import.meta.dirname, '../.blueprint') : undefined;
};
const jhipsterDevBlueprintPath = getJHipsterDevBlueprintPath();
const devBlueprintNamespace = '@jhipster/jhipster-dev';
const localBlueprintNamespace = '@jhipster/jhipster-local';
// Local and dev blueprints generators.
const localBlueprintGeneratorsLookup = ['.'];

/** The `cli/commands` file a blueprint declares its commands in, if any. */
const blueprintCommandsFile = (packagePath: string | undefined): string | undefined =>
  ['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].map(extension => `${packagePath}/cli/commands${extension}`).find(file => existsSync(file));

type EnvironmentOptions = ConstructorParameters<typeof Environment>[0];

/**
 * Options used to lookup and load generators, blueprints and shared options.
 */
export type PrepareOptions = {
  blueprints?: Record<string, string | undefined>;
  lookups?: Parameters<Environment['lookup']>[0][];
  devBlueprintPath?: string;
  /**
   * Disables the blueprints that come from the working directory: the declared ones and the local `.blueprint`.
   * The dev blueprint (`JHIPSTER_DEV_BLUEPRINT`) is deliberately not affected — it is the generator's own code
   * rather than the project's, and CI relies on it.
   * The CLI resolves this from the `--disable-blueprints` flag and the invoked command; defaults to `false`.
   */
  disableBlueprints?: boolean;
  /**
   * The command line arguments the blueprint options (`--blueprints`, `--global-blueprints`) are read from; defaults to
   * `process.argv`.
   */
  argv?: string[];
};

const createEnvironment = (options: EnvironmentOptions = {}) => {
  options.adapter ??= new QueuedAdapter({ log: createJHipsterLogger() });
  // The environment works on a clone of the store, the jhipster store unless the caller passes one.
  return new Environment({ ...options, store: options.store ?? getJHipsterStore() });
};

export default class EnvironmentBuilder {
  env: Environment;
  store: Store;
  /** Resolves the generators in the store of the environment. */
  resolver: GeneratorsResolver;
  devBlueprintPath?: string;
  localBlueprintPath?: string;
  localBlueprintExists?: boolean;
  disableBlueprints?: boolean;
  _blueprintsWithVersion: Record<string, string | undefined> = {};

  /**
   * Creates a new EnvironmentBuilder with a new Environment.
   */
  static create(options: EnvironmentOptions = {}): EnvironmentBuilder {
    const env = createEnvironment(options);
    env.setMaxListeners(0);
    return new EnvironmentBuilder(env);
  }

  /**
   * Creates a new Environment with blueprints.
   *
   * Can be used to create a new test environment (requires yeoman-test >= 2.6.0):
   * @example
   * const promise = require('yeoman-test').create('jhipster:app', {}, {createEnv: EnvironmentBuilder.createEnv}).run();
   */
  static async createEnv(...args: Parameters<typeof EnvironmentBuilder.createDefaultBuilder>): Promise<Environment> {
    const builder = await EnvironmentBuilder.createDefaultBuilder(...args);
    return builder.getEnvironment();
  }

  /**
   * Creates a new EnvironmentBuilder with a new Environment and load jhipster, blueprints and sharedOptions.
   */
  static async createDefaultBuilder(options?: EnvironmentOptions, prepareOptions?: PrepareOptions): Promise<EnvironmentBuilder> {
    return EnvironmentBuilder.create(options).prepare(prepareOptions);
  }

  static async run(
    args: Parameters<Environment['run']>[0],
    generatorOptions: Parameters<Environment['run']>[1] & Record<string, unknown> = {},
    envOptions: Parameters<typeof EnvironmentBuilder.create>[0] = {},
  ) {
    const envBuilder = await EnvironmentBuilder.createDefaultBuilder(envOptions);
    const env = envBuilder.getEnvironment();
    await env.run(args, generatorOptions);
  }

  /**
   * Class to manipulate yeoman environment for jhipster needs.
   * - Registers jhipster generators.
   * - Loads blueprints from argv and .yo-rc.json.
   * - Installs blueprints if not found.
   * - Loads sharedOptions.
   */
  constructor(env: Environment) {
    this.env = env;
    // The store the environment works on, a clone of the one it was given: the environment does not expose it.
    this.store = (env as unknown as { store: Store }).store;
    this.resolver = new GeneratorsResolver({ store: this.store });
  }

  /**
   * The generators store of the environment: jhipster generators, blueprints and whatever else it looked up.
   */
  getStore(): Store {
    return this.store;
  }

  async prepare({
    blueprints,
    lookups,
    devBlueprintPath = jhipsterDevBlueprintPath,
    disableBlueprints = false,
    argv,
  }: PrepareOptions = {}) {
    this.disableBlueprints = disableBlueprints;
    const devBlueprintEnabled = devBlueprintPath && existsSync(devBlueprintPath);
    this.env.sharedOptions.devBlueprintEnabled = devBlueprintEnabled;
    this.devBlueprintPath = devBlueprintEnabled ? devBlueprintPath : undefined;
    this.localBlueprintPath = join(process.cwd(), '.blueprint');
    // A local `.blueprint` is code from the working directory that is composed and executed without being
    // declared anywhere. `--disable-blueprints` must therefore also disable it, not only declared blueprints.
    this.localBlueprintExists =
      !this.disableBlueprints && this.localBlueprintPath !== this.devBlueprintPath && existsSync(this.localBlueprintPath);

    this._lookupJHipster({ onlyMissing: true });
    this._lookupLocalBlueprint();
    this._lookupDevBlueprint();
    this._loadBlueprints(blueprints, argv);
    this._lookups(lookups);
    if (jhipsterDevPath) {
      this._lookups([{ packagePaths: [jhipsterDevPath] }]);
    }
    this._lookupBlueprints();
    await this._loadSharedOptions();
    return this;
  }

  getBlueprintsNamespaces() {
    return [
      ...Object.keys(this._blueprintsWithVersion).map(packageName => packageNameToNamespace(packageName)),
      localBlueprintNamespace,
      ...(this.devBlueprintPath ? [devBlueprintNamespace] : []),
    ];
  }

  /**
   * Construct blueprint option value.
   *
   * @return {String}
   */
  getBlueprintsOption() {
    return Object.entries(this._blueprintsWithVersion)
      .map(([packageName, packageVersion]) => (packageVersion ? `${packageName}@${packageVersion}` : packageName))
      .join(',');
  }

  updateJHipsterGenerators() {
    this._lookupJHipster();
    this._lookupDevBlueprint();
  }

  /**
   * @private
   * Lookup current jhipster generators.
   */
  _lookupJHipster({ onlyMissing = false }: { onlyMissing?: boolean } = {}) {
    // Register jhipster generators, a clone of the jhipster store has them.
    if (!onlyMissing || !this.store.getPackagesNS().includes('jhipster')) {
      this.resolver.lookupJHipster();
    }

    // TODO: remove aliases in JHipster 10
    for (const [alias, gen] of [
      ['bootstrap-application', 'app:bootstrap'],
      ['bootstrap-application-base', 'base-application:bootstrap'],
      ['bootstrap-application-client', 'client:bootstrap'],
      ['bootstrap-application-server', 'server:bootstrap'],
      ['bootstrap-workspaces', 'base-workspaces:bootstrap'],
      ['maven', 'java-simple-application:maven'],
      ['gradle', 'java-simple-application:gradle'],
    ]) {
      this.env.register(
        class extends BaseGenerator {
          customLifecycle = true;

          async beforeQueue() {
            if (!this.fromBlueprint) {
              await this.composeWithBlueprints();
            }

            await this.dependsOnJHipster(`jhipster:${gen}`);
          }
        },
        {
          namespace: `jhipster:${alias}`,
          resolved: join(getSourceRoot(), `generators/${gen.replaceAll(':', '/generators/')}/index.${isDistFolder() ? 'j' : 't'}s`),
          packagePath: getPackageRoot(),
        },
      );
    }

    return this;
  }

  _lookupLocalBlueprint(): this {
    if (this.localBlueprintExists) {
      // A `.blueprint` folder is named after the local blueprint, even with a package name of its own.
      const missing = this.resolver.lookupBlueprints([localBlueprintNamespace], {
        packagePaths: [this.localBlueprintPath!],
        lookups: localBlueprintGeneratorsLookup,
        usePackageName: false,
        customizeNamespace: ns => ns?.replace('.blueprint', localBlueprintNamespace),
      });
      if (missing.length === 0) {
        this.env.sharedOptions.composeWithLocalBlueprint = true;
      }
    }
    return this;
  }

  _lookupDevBlueprint(): this {
    if (this.devBlueprintPath) {
      // Looked up again for the generators it creates, see `updateJHipsterGenerators`.
      this.resolver.lookupBlueprints([devBlueprintNamespace], {
        packagePaths: [this.devBlueprintPath],
        lookups: localBlueprintGeneratorsLookup,
        usePackageName: false,
        customizeNamespace: ns => ns?.replace('.blueprint', devBlueprintNamespace),
        force: true,
      });
    }
    return this;
  }

  _lookups(lookups: Parameters<Environment['lookup']>[0][] = []): this {
    for (const lookup of lookups) {
      this.resolver.lookup(lookup);
    }
    return this;
  }

  /**
   * @private
   * Load blueprints from argv, .yo-rc.json.
   */
  _loadBlueprints(blueprints: Record<string, string | undefined> | undefined, argv?: string[]): this {
    if (this.disableBlueprints) {
      // Blueprints are executable npm packages: when disabled, none must be loaded, resolved, installed or executed.
      // This has to short-circuit here, before lookup/install, not only at generator composition time.
      this._blueprintsWithVersion = {};
      return this;
    }
    this._blueprintsWithVersion = {
      ...this._getAllBlueprintsWithVersion(argv),
      ...blueprints,
    };
    return this;
  }

  /**
   * @private
   * Lookup current loaded blueprints.
   */
  _lookupBlueprints(options: Pick<LookupBlueprintsOptions, 'localOnly' | 'npmPaths'> = {}) {
    const blueprints = Object.keys(this._blueprintsWithVersion);
    // The blueprints are declared by their package name.
    this.resolver.lookupBlueprints(blueprints.map(packageNameToNamespace), {
      ...options,
      packagePatterns: blueprints,
    });
    return this;
  }

  /**
   * Lookup for generators.
   */
  lookupGenerators(generators: string[], options: Parameters<Environment['lookup']>[0] = {}): this {
    this.resolver.lookup({ filterPaths: true, ...options, packagePatterns: generators });
    return this;
  }

  /**
   * @private
   * Load sharedOptions from jhipster and blueprints.
   */
  async _loadSharedOptions(): Promise<this> {
    const blueprintsPackagePath = await this._getBlueprintPackagePaths();
    if (blueprintsPackagePath) {
      const sharedOptions = (await this._getSharedOptions(blueprintsPackagePath)) ?? {};
      // Env will forward sharedOptions to every generator
      Object.assign(this.env.sharedOptions, sharedOptions);
    }
    return this;
  }

  /**
   * Get blueprints commands.
   */
  async getBlueprintCommands() {
    let blueprintsPackagePath = await this._getBlueprintPackagePaths();
    if (this.devBlueprintPath) {
      blueprintsPackagePath ??= [];
      blueprintsPackagePath.push([devBlueprintNamespace, this.devBlueprintPath]);
    }
    // The commands the local blueprint of the project declares, with or without the dev blueprint.
    if (this.localBlueprintExists && blueprintCommandsFile(this.localBlueprintPath)) {
      blueprintsPackagePath ??= [];
      blueprintsPackagePath.push([localBlueprintNamespace, this.localBlueprintPath]);
    }
    return this._getBlueprintCommands(blueprintsPackagePath);
  }

  /**
   * Get the environment.
   */
  getEnvironment() {
    return this.env;
  }

  /**
   * Load blueprints from argv, given as `--blueprints <value>` or `--blueprints=<value>`.
   * At this point, commander has not parsed yet because we are building it.
   */
  private _getBlueprintsFromArgv(argv: string[] = process.argv): Blueprint[] {
    // The value of the first occurrence of an option, undefined when the option or its value is missing (a trailing
    // `--blueprints`).
    const getOptionValue = (option: string): string | undefined => {
      const index = argv.findIndex(argument => argument === option || argument.startsWith(`${option}=`));
      if (index === -1) return undefined;
      return argv[index] === option ? argv[index + 1] : argv[index].slice(option.length + 1);
    };
    const blueprint = getOptionValue('--blueprint');
    return [
      ...(blueprint ? [parseBlueprintInfo(blueprint)] : []),
      ...parseBlueprints(getOptionValue('--blueprints')),
      ...parseBlueprints(getOptionValue('--global-blueprints')),
    ];
  }

  /**
   * Load blueprints from .yo-rc.json.
   */
  _getBlueprintsFromYoRc(): Blueprint[] {
    return (readCurrentPathYoRcFile()?.['generator-jhipster']?.blueprints as Blueprint[]) ?? [];
  }

  /**
   * @private
   * Creates a 'blueprintName: blueprintVersion' object from argv and .yo-rc.json blueprints.
   */
  _getAllBlueprintsWithVersion(argv?: string[]): Record<string, string | undefined> {
    return mergeBlueprints(this._getBlueprintsFromArgv(argv), this._getBlueprintsFromYoRc()).reduce(
      (acc, blueprint) => {
        acc[blueprint.name] = blueprint.version;
        return acc;
      },
      {} as Record<string, string | undefined>,
    );
  }

  /**
   * @private
   * Get packagePaths from current loaded blueprints.
   */
  async _getBlueprintPackagePaths(): Promise<[string, string | undefined][] | undefined> {
    const blueprints = this._blueprintsWithVersion;
    if (!blueprints || Object.keys(blueprints).length === 0) {
      return undefined;
    }

    await Promise.all(
      Object.keys(blueprints).map(async blueprint => {
        const namespace = packageNameToNamespace(blueprint);
        if (!this.env.getPackagePath(namespace)) {
          await this.env.lookupLocalPackages([blueprint]);
        }
      }),
    );

    const blueprintsToInstall = Object.entries(blueprints)
      .filter(([blueprint]) => {
        const namespace = packageNameToNamespace(blueprint);
        return !this.env.getPackagePath(namespace);
      })
      .reduce(
        (acc, [blueprint, version]) => {
          acc[blueprint] = version;
          return acc;
        },
        {} as Record<string, string | undefined>,
      );

    if (Object.keys(blueprintsToInstall).length > 0) {
      await this.env.installLocalGenerators(blueprintsToInstall);
    }

    return Object.entries(blueprints).map(([blueprint]) => {
      const namespace = packageNameToNamespace(blueprint);
      const packagePath = this.env.getPackagePath(namespace);
      if (!packagePath) {
        logger.fatal(
          `The ${chalk.yellow(blueprint)} blueprint provided is not installed. Please install it using command ${chalk.yellow(
            `npm i -g ${blueprint}`,
          )}`,
        );
      }
      return [blueprint, packagePath];
    });
  }

  /**
   * @private
   * Get blueprints commands.
   */
  async _getBlueprintCommands(
    blueprintPackagePaths: [string, string | undefined][] | undefined,
  ): Promise<Record<string, CliCommand> | undefined> {
    if (!blueprintPackagePaths?.length) {
      return undefined;
    }
    let result: Record<string, CliCommand> = {};
    for (const [blueprint, packagePath] of blueprintPackagePaths) {
      const commandsFile = blueprintCommandsFile(packagePath);
      if (commandsFile) {
        const blueprintCommandsUrl = pathToFileURL(resolve(commandsFile));
        try {
          const blueprintCommand: Record<string, CliCommand> = (await import(blueprintCommandsUrl.href)).default;
          const blueprintCommands = cloneDeep(blueprintCommand);
          Object.entries(blueprintCommands).forEach(([_command, commandSpec]) => {
            commandSpec.blueprint ??= blueprint;
          });
          result = { ...result, ...blueprintCommands };
        } catch {
          const msg = `Error parsing custom commands found within blueprint: ${blueprint} at ${blueprintCommandsUrl}`;
          // eslint-disable-next-line no-console
          console.error(`${chalk.green.bold('INFO!')} ${msg}`);
        }
      } else {
        const msg = `No custom commands found within blueprint: ${blueprint} at ${packagePath}`;
        // eslint-disable-next-line no-console
        console.error(`${chalk.green.bold('INFO!')} ${msg}`);
      }
    }
    return result;
  }

  /**
   * @private
   * Get blueprints sharedOptions.
   */
  async _getSharedOptions(blueprintPackagePaths: [string, string | undefined][] | undefined): Promise<any> {
    function joiner(objValue: any, srcValue: any) {
      if (objValue === undefined) {
        return srcValue;
      }
      if (Array.isArray(objValue) && Array.isArray(srcValue)) {
        return objValue.concat(srcValue);
      }
      if (Array.isArray(objValue)) {
        return [...objValue, srcValue];
      }
      if (Array.isArray(srcValue)) {
        return [objValue, ...srcValue];
      }
      return [objValue, srcValue];
    }

    async function loadSharedOptionsFromFile(sharedOptionsBase: string, msg?: string, errorMsg?: string): Promise<any> {
      try {
        const baseExtension = ['.js', '.cjs', '.mjs'].find(extension => existsSync(resolve(`${sharedOptionsBase}${extension}`)));
        if (baseExtension) {
          const { default: opts } = await import(pathToFileURL(resolve(`${sharedOptionsBase}${baseExtension}`)).href);
          if (msg) {
            // eslint-disable-next-line no-console
            console.info(`${chalk.green.bold('INFO!')} ${msg}`);
          }
          return opts;
        }
      } catch (e) {
        if (errorMsg) {
          // eslint-disable-next-line no-console
          console.info(`${chalk.green.bold('INFO!')} ${errorMsg}`, e);
        }
      }
      return {};
    }

    const localPath = './.jhipster/sharedOptions';
    let result = await loadSharedOptionsFromFile(localPath, `SharedOptions found at local config ${localPath}`);

    if (!blueprintPackagePaths) {
      return undefined;
    }

    for (const [blueprint, packagePath] of blueprintPackagePaths) {
      const errorMsg = `No custom sharedOptions found within blueprint: ${blueprint} at ${packagePath}`;
      const opts = await loadSharedOptionsFromFile(`${packagePath}/cli/sharedOptions`, undefined, errorMsg);
      result = mergeWith(result, opts, joiner);
    }
    return result;
  }
}
