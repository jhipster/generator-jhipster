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
import type { Conflicter } from '@yeoman/conflicter';
import type { FileTransform } from 'mem-fs';
import type { MemFsEditorFile } from 'mem-fs-editor';
import type { BaseFeatures as YeomanFeatures, BaseOptions as YeomanOptions } from 'yeoman-generator';

import type { JHipsterCommandDefinition, JHipsterConfigs } from '../../lib/command/types.ts';
import type { JDLDefinitions } from '../../lib/jdl/core/parsing/index.ts';

import type { BuildScriptFilter } from './internal/build-script-data.ts';

/**
 * A transform a generator adds to the commit. A stream runs once only: create it at the factory.
 */
export type CommitStageTransform = {
  /**
   * - `start`: before the transforms of JHipster, like to add or drop files.
   * - `format`: after the ones of JHipster, prettier included, and before the line endings are converted.
   *
   * The transforms of a stage run in the order of the list. Files already committed, like configuration files, pass through too:
   * act on the pending files only.
   */
  stage: 'start' | 'format';
  transform: FileTransform<MemFsEditorFile>;
};

export type CommitTransformOptions = {
  /** The options for the file transforms of `@yeoman/conflicter/commit`, like how they record their pass in the file state. */
  fileTransformOptions: ReturnType<Conflicter['getTransformOptions']>;
  /**
   * Creates a transform for the `format` stage that commits the files of the filter before the others go on, for the next
   * transforms to read them, like the configuration of a formatter: the user can refuse it, the disk has the one of the project.
   * When the application is exported or its commit deferred, they are committed in memory only: read them from the mem-fs, then
   * from the disk.
   */
  createBlockingCommitTransform: (options: { filter: (file: MemFsEditorFile) => boolean }) => FileTransform<MemFsEditorFile>;
};

export type CommitTransformFactory = (options: CommitTransformOptions) => CommitStageTransform[];

export type GenericTask<ThisType, Arg1Type> = (this: ThisType, arg1: Arg1Type) => unknown;

/**
 * The tasks of a priority by name, as a generator hands them to the environment. The type of the parameter of a task is
 * of no use to a consumer of the generator, and leaving it out of the declaration of every priority keeps the
 * declaration of a generator small: a blueprint that compiles with `skipLibCheck: false` checks those declarations, and
 * the structural type of a task parameter is large enough to exhaust the heap of the compiler. The names are kept, so
 * the tasks a priority holds stay visible to whoever overrides it.
 */
export type TaskGroup<Names extends PropertyKey = string> = Record<Names, GenericTask<any, any>>;

/**
 * The custom objects of a generator by name, with the type of their getters: the ones of the names it declares as the
 * `customObjectNames` type, the names of its `customObjects` feature:
 * `declare readonly customObjectNames: readonly ['service']`.
 */
export type CustomObjectsOf<G> =
  G extends { readonly customObjectNames: readonly (infer N)[] } ? { [K in N & keyof G]: G[K] } : Record<never, never>;

export type Config = {
  defaultCommand?: string;
};

export type Options = YeomanOptions & {
  /* yeoman options */
  skipYoResolve?: boolean;
  force?: boolean;

  /* cli options */
  commandName: string;
  programName: string;
  positionalArguments?: unknown[];
  devBlueprintEnabled?: boolean;

  skipPriorities?: string[];

  /**
   * The definitions of the jdl, the JHipster ones completing those not passed.
   * @experimental
   */
  jdlDefinitions?: Partial<JDLDefinitions>;
  /** @experimental */
  commandsConfigs?: JHipsterConfigs;

  /** bootstrap options */
  applyDefaults?: <const T = any>(data: T) => T;
  autoCrlf?: boolean;
};

export type Features = YeomanFeatures & {
  /**
   * Custom objects, like `[{ name: 'service' }]`, each with its phases before the `before` priority, the post preparing
   * one by default: `loadingService`, `preparingService` and `postPreparingService`, with the `service` object. The
   * generator implements the `service` getter giving the object.
   */
  customObjects?: { name: string; before?: string }[];

  /**
   * Filters of the data of the build scripts, the files that run when the project is built, by their name: the templates of
   * the files of a filter get the strings without its unsafe characters, and only the objects it keeps. A filter with the name
   * of a registered one replaces what it sets and adds its objects. They are shared by the generators of the project.
   */
  buildScriptFilters?: Record<string, Partial<BuildScriptFilter>>;

  /**
   * Wraps write context and shows removed fields and replacements if exists.
   */
  jhipster7Migration?: boolean | 'verbose' | 'silent';

  /**
   * Whether the entities the writing priorities of a generator get have the content type field next to each blob of a
   * file, true by default: the server templates of JHipster write the content type through it, the clients skip it, a
   * skipClient field. false leaves that field out, for templates that write the content type from the blob field.
   */
  contentTypeFields?: boolean;

  /**
   * Indicates that the generators extends base.
   */
  blueprintSupport?: boolean;

  /**
   * Disable skipPriorities flag.
   */
  disableSkipPriorities?: boolean;

  /**
   * Create transforms for commit.
   */
  commitTransformFactory?: CommitTransformFactory;

  /**
   * Queue tasks to handle command definitions.
   *  - parse options and configurations from cli.
   *  - prompt configurations.
   *  - configure configurations.
   *  - compose with generators defined in command.
   *  - load configurations.
   *
   * Defaults to true for built-in generator-jhipster generators and false for blueprints.
   */
  queueCommandTasks?: boolean;

  /**
   * Delegate the tasks of the generator to a blueprint replacing it (not side-by-side), whatever its priority getters return.
   * A generator that does not take blueprints, or runs its tasks with them, sets it to false.
   *
   * Defaults to true.
   */
  autoDelegateToBlueprint?: boolean;

  /**
   * Queue tasks to load and prepare properties from command.
   * This is useful for bootstrap generator.
   */
  loadCommand?: JHipsterCommandDefinition[] | string[];

  /**
   * Skip load and prepare properties from command.
   * This is useful when the command is loaded and prepared by a bootstrap generator.
   * @see loadCommand
   */
  skipLoadCommand?: boolean;
};
