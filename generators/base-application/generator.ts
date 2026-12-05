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
import { isDeepStrictEqual } from 'node:util';

import type { ComposeOptions, Storage } from 'yeoman-generator';

import type { Entity as BaseEntity } from '../../lib/jhipster/types/entity.ts';
import { mutateDefaults } from '../../lib/utils/object.ts';
import { upperFirst } from '../../lib/utils/string-utils.ts';
import { POST_WRITING_OBJECTS, WRITING_OBJECTS, priorityMatches } from '../base-core/priorities.ts';
import type { GenericTask, TaskGroup } from '../base-core/types.ts';
import BaseGenerator from '../base-simple-application/index.ts';
import { JHIPSTER_CONFIG_DIR } from '../generator-constants.ts';
import type GeneratorsByNamespace from '../types.ts';

import { isContentTypeField } from './internal/content-type-fields.ts';
import { getChangelogDateForBuiltInEntities } from './internal/utils.ts';
import { type ApplicationObject, type ApplicationObjectConfig, isJdlObjectName } from './objects.ts';
import { CUSTOM_PRIORITIES, PRIORITY_NAMES, QUEUES } from './priorities.ts';
import {
  CONTEXT_DATA_APPLICATION_ENTITIES_KEY,
  CONTEXT_DATA_APPLICATION_ENTITIES_TO_LOAD_KEY,
  CONTEXT_DATA_APPLICATION_ENTITY_STORAGES_KEY,
  CONTEXT_DATA_APPLICATION_ENUMS_KEY,
  CONTEXT_DATA_APPLICATION_OBJECTS_KEY,
  CONTEXT_DATA_APPLICATION_OBJECTS_STORAGE_KEY,
  enumsCustomObject,
  getEntitiesFromDir,
  loadApplicationEnums,
} from './support/index.ts';
import type {
  ConfiguringEachEntityTaskParam,
  EntityToLoad,
  PreparingEachEntityFieldTaskParam,
  PreparingEachEntityRelationshipTaskParam,
  PreparingEachEntityTaskParam,
  TaskTypes as DefaultTasks,
} from './tasks.ts';
import type {
  Application as BaseApplication,
  Config as BaseApplicationConfig,
  Entity as BaseApplicationEntity,
  Enum,
  Features as BaseApplicationFeatures,
  Options as BaseApplicationOptions,
  Source as BaseApplicationSource,
} from './types.ts';

const {
  LOADING,
  COMPOSING_BOOTSTRAP,
  PREPARING,
  POST_PREPARING,
  CONFIGURING_EACH_ENTITY,
  LOADING_ENTITIES,
  POST_LOADING_ENTITIES,
  PREPARING_EACH_ENTITY,
  PREPARING_EACH_ENTITY_FIELD,
  PREPARING_EACH_ENTITY_RELATIONSHIP,
  POST_PREPARING_EACH_ENTITY,
  DEFAULT,
  WRITING,
  POST_WRITING,
  WRITING_ENTITIES,
  POST_WRITING_ENTITIES,
  PRE_CONFLICTS,
  INSTALL,
  END,
} = PRIORITY_NAMES;

const {
  CONFIGURING_EACH_ENTITY_QUEUE,
  LOADING_ENTITIES_QUEUE,
  POST_LOADING_ENTITIES_QUEUE,
  PREPARING_EACH_ENTITY_QUEUE,
  PREPARING_EACH_ENTITY_FIELD_QUEUE,
  PREPARING_EACH_ENTITY_RELATIONSHIP_QUEUE,
  POST_PREPARING_EACH_ENTITY_QUEUE,
  WRITING_ENTITIES_QUEUE,
  POST_WRITING_ENTITIES_QUEUE,
} = QUEUES;

const { asPriority } = BaseGenerator;

const PRIORITY_WITH_ENTITIES_TO_LOAD = new Set<string>([LOADING_ENTITIES, POST_LOADING_ENTITIES]);
const PRIORITY_WITH_ENTITIES = new Set<string>([DEFAULT]);
const PRIORITY_WITH_FILTERED_ENTITIES = new Set<string>([WRITING_ENTITIES, POST_WRITING_ENTITIES]);

const PRIORITY_WITH_SOURCE = new Set<string>([PREPARING, POST_PREPARING, POST_WRITING, POST_WRITING_ENTITIES, POST_WRITING_OBJECTS]);
const PRIORITY_WITH_APPLICATION_DEFAULTS = new Set<string>([PREPARING, LOADING]);
// A `*` matches the priorities a name starts, the ones of the custom objects (`loadingService`) included.
const PRIORITY_WITH_APPLICATION = new Set<string>([
  'loading*',
  'preparing*',
  'postPreparing*',
  WRITING_OBJECTS,
  POST_WRITING_OBJECTS,
  LOADING,
  COMPOSING_BOOTSTRAP,
  PREPARING,
  POST_PREPARING,

  DEFAULT,
  WRITING,
  POST_WRITING,
  PRE_CONFLICTS,
  INSTALL,
  END,

  CONFIGURING_EACH_ENTITY,
  LOADING_ENTITIES,
  POST_LOADING_ENTITIES,
  PREPARING_EACH_ENTITY,
  PREPARING_EACH_ENTITY_FIELD,
  PREPARING_EACH_ENTITY_RELATIONSHIP,
  POST_PREPARING_EACH_ENTITY,

  WRITING_ENTITIES,
  POST_WRITING_ENTITIES,
]);

/**
 * Applies defaults to an entity, a field or a relationship, as `applicationDefaults` does to the application: a value it
 * already has is kept. A default may return the delay marker, it is applied once the entities are prepared
 * (`finalizeMutations`).
 */
const withDefaults =
  (data: Record<string, any>) =>
  (...defaults: any[]): void =>
    mutateDefaults(data, ...defaults);

const getFirstArgForPriority = (priorityName: string) => ({
  source: priorityMatches(PRIORITY_WITH_SOURCE, priorityName),
  application: priorityMatches(PRIORITY_WITH_APPLICATION, priorityName),
  applicationDefaults: PRIORITY_WITH_APPLICATION_DEFAULTS.has(priorityName),
  entitiesToLoad: PRIORITY_WITH_ENTITIES_TO_LOAD.has(priorityName),
  entities: PRIORITY_WITH_ENTITIES.has(priorityName),
  filteredEntities: PRIORITY_WITH_FILTERED_ENTITIES.has(priorityName),
});

/**
 * This is the base class for a generator that generates entities.
 */
export default class BaseApplicationGenerator<
  Entity extends BaseApplicationEntity = BaseApplicationEntity,
  Application extends BaseApplication<Entity> = BaseApplication<Entity>,
  Config extends BaseApplicationConfig = BaseApplicationConfig,
  Options extends BaseApplicationOptions = BaseApplicationOptions,
  Source extends BaseApplicationSource = BaseApplicationSource,
  Features extends BaseApplicationFeatures = BaseApplicationFeatures,
  Tasks extends DefaultTasks<Entity, Application, Source> = DefaultTasks<Entity, Application, Source>,
> extends BaseGenerator<Application, Config, Options, Source, Features, Tasks> {
  static readonly CONFIGURING_EACH_ENTITY = asPriority(CONFIGURING_EACH_ENTITY);

  static readonly LOADING_ENTITIES = asPriority(LOADING_ENTITIES);

  static readonly POST_LOADING_ENTITIES = asPriority(POST_LOADING_ENTITIES);

  static readonly PREPARING_EACH_ENTITY = asPriority(PREPARING_EACH_ENTITY);

  static readonly PREPARING_EACH_ENTITY_FIELD = asPriority(PREPARING_EACH_ENTITY_FIELD);

  static readonly PREPARING_EACH_ENTITY_RELATIONSHIP = asPriority(PREPARING_EACH_ENTITY_RELATIONSHIP);

  static readonly POST_PREPARING_EACH_ENTITY = asPriority(POST_PREPARING_EACH_ENTITY);

  static readonly WRITING_ENTITIES = asPriority(WRITING_ENTITIES);

  static readonly POST_WRITING_ENTITIES = asPriority(POST_WRITING_ENTITIES);

  constructor(args?: string[], options?: Options, features?: Features) {
    super(args, options, {
      ...features,
      customPriorities: [...CUSTOM_PRIORITIES, ...(features?.customPriorities ?? [])],
      // The enums of the application, prepared once before the entities, for every generator of the application.
      customObjects: [enumsCustomObject, ...(features?.customObjects ?? [])],
    } as Features);

    if (this.options.help) {
      return;
    }

    /* Add tasks allowing entities priorities to match normal priorities pattern */
    this.on('queueOwnTasks', () => {
      this.log.debug('Queueing entity tasks');
      this.#queueEntityTasks();
    });

    this.on('before:render', (sourceBasename, context) => {
      const seed = `${context.entityClass}-${sourceBasename}${context.fakerSeed ?? ''}`;
      this.resetEntitiesFakeData(seed);
    });
  }

  /**
   * The enums of the application (the \`enums\` custom object), loaded from the fields of the entities once they are
   * loaded, shared by the generators: read from the loading of the enums on.
   */
  get enums(): Enum<Entity, Entity['fields'][number]>[] {
    return this.getContextData(CONTEXT_DATA_APPLICATION_ENUMS_KEY, {
      factory: () => {
        this.#syncLoadedEntities();
        return loadApplicationEnums([...this.#entities.values()]) as Enum<Entity, Entity['fields'][number]>[];
      },
    });
  }

  get #entities(): Map<string, BaseEntity> {
    return this.getContextData(CONTEXT_DATA_APPLICATION_ENTITIES_KEY, { factory: () => new Map() });
  }

  /** The entities to load, built once and shared by the generators of the application. */
  get #entitiesToLoad(): { list?: EntityToLoad<any>[] } {
    return this.getContextData(CONTEXT_DATA_APPLICATION_ENTITIES_TO_LOAD_KEY, { factory: () => ({}) });
  }

  get #entitiesForTasks() {
    return [...this.#entities.entries()].map(([key, value]) => ({
      description: key,
      entityName: key,
      entity: value as any,
    }));
  }

  /**
   * @deprecated use dependsOnBootstrap('app')
   */
  dependsOnBootstrapApplication(
    options?: ComposeOptions<GeneratorsByNamespace['jhipster:base-application:bootstrap']>,
  ): Promise<GeneratorsByNamespace['jhipster:base-application:bootstrap']> {
    return this.dependsOnJHipster('jhipster:base-application:bootstrap', options);
  }

  /**
   * @deprecated use dependsOnBootstrap('server')
   */
  dependsOnBootstrapApplicationServer(
    options?: ComposeOptions<GeneratorsByNamespace['jhipster:server:bootstrap']>,
  ): Promise<GeneratorsByNamespace['jhipster:server:bootstrap']> {
    return this.dependsOnJHipster('jhipster:server:bootstrap', options);
  }

  /**
   * @deprecated use dependsOnBootstrap('client')
   */
  dependsOnBootstrapApplicationClient(
    options?: ComposeOptions<GeneratorsByNamespace['jhipster:client:bootstrap']>,
  ): Promise<GeneratorsByNamespace['jhipster:client:bootstrap']> {
    return this.dependsOnJHipster('jhipster:client:bootstrap', options);
  }

  /**
   * Get Entities configuration path
   */
  getEntitiesConfigPath(...args: string[]): string {
    return this.destinationPath(JHIPSTER_CONFIG_DIR, ...args);
  }

  /**
   * Get Entity configuration path
   * @param entityName Entity name
   */
  getEntityConfigPath(entityName: string): string {
    return this.getEntitiesConfigPath(`${upperFirst(entityName)}.json`);
  }

  /**
   * Get all the generator configuration from the .yo-rc.json file
   * @param entityName - Name of the entity to load.
   * @param create - Create storage if it doesn't exist.
   */
  getEntityConfig(entityName: string, create = false): Storage | undefined {
    const entityPath = this.getEntityConfigPath(entityName);
    if (!create && !this.fs.exists(entityPath)) return undefined;
    // The storage of each entity file is shared by the generators of the application: it keeps the config it read.
    const storages = this.getContextData<Map<string, Storage>>(CONTEXT_DATA_APPLICATION_ENTITY_STORAGES_KEY, {
      factory: () => new Map(),
    });
    let storage = storages.get(entityPath);
    if (!storage) {
      storage = this.createStorage(entityPath, { transform: this.features.configTransform });
      storages.set(entityPath, storage);
    }
    return storage;
  }

  /** The configuration of an object of the application, by its name, as the `objects` of the `.yo-rc.json` file declare it. */
  getObjectConfig(name: string): ApplicationObjectConfig | undefined {
    return this.#objectsStorage.get(name);
  }

  /** Declares an object of the application, by its name, in the `objects` of the `.yo-rc.json` file. */
  setObjectConfig(name: string, config: ApplicationObjectConfig): void {
    // An object already declared keeps its name, the project is warned about it once.
    if (!isJdlObjectName(name) && this.#objectsStorage.get(name) === undefined) {
      throw new Error(`The object ${name} cannot be declared: a name of the JDL starts with a letter or an underscore`);
    }
    this.#objectsStorage.set(name, config);
  }

  /**
   * An object of the application, by its name: its configuration with the objects and the entities it references embedded
   * in place of their reference, each the same instance wherever it is referenced, an entity the one the application
   * prepares. An entity is embedded once the entities are loaded.
   */
  getObject(name: string): ApplicationObject {
    const objects = this.getContextData<Map<string, ApplicationObject>>(CONTEXT_DATA_APPLICATION_OBJECTS_KEY, {
      factory: () => new Map(),
    });
    let object = objects.get(name);
    if (!object) {
      const config = this.getObjectConfig(name);
      if (!config) {
        throw new Error(`The object ${name} is not declared in the objects of the .yo-rc.json file`);
      }
      if (
        config.fields !== undefined &&
        (!Array.isArray(config.fields) || config.fields.some(field => typeof (field as { name?: unknown })?.name !== 'string'))
      ) {
        throw new Error(`The fields of the object ${name} of the .yo-rc.json file must be a list of fields with their name`);
      }
      object = { ...structuredClone(config), name } as ApplicationObject;
      // Kept before its references are embedded, so an object referencing itself, directly or not, is the same instance.
      objects.set(name, object);
      this.#embedReferences(object);
    }
    return object;
  }

  /**
   * The objects of the application of a type, the name of the custom object handling them (`service`), sorted by name,
   * typed as the ones of that type are: `findObjects<Service>('service')`.
   */
  findObjects<T extends object = ApplicationObject>(type: string): T[] {
    return Object.entries<ApplicationObjectConfig>(this.#objectsStorage.getAll())
      .filter(([_name, config]) => config.type === type)
      .map(([name]) => name)
      .sort()
      .map(name => this.getObject(name) as unknown as T);
  }

  /** The `objects` of the `.yo-rc.json` file, shared by the generators of the application. */
  get #objectsStorage(): Storage {
    return this.getContextData<Storage>(CONTEXT_DATA_APPLICATION_OBJECTS_STORAGE_KEY, {
      factory: () => {
        const storage = this.createStorage('.yo-rc.json', 'objects');
        const names = Object.keys(storage.getAll()).filter(name => !isJdlObjectName(name));
        if (names.length > 0) {
          this.log.warn(
            `The objects ${names.join(', ')} of the .yo-rc.json file cannot be declared in a JDL: a name of the JDL starts with a letter or an underscore`,
          );
        }
        return storage;
      },
    });
  }

  /**
   * Replaces, in place, each reference (`{ "$ref": ... }`) of a value by the object or the entity it references. A
   * reference with other fields gives a copy of the referenced one with the fields merged over it.
   */
  #embedReferences(value: unknown): unknown {
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        value[index] = this.#embedReferences(item);
      });
    } else if (value && typeof value === 'object') {
      const { $ref, ...fields } = value as { $ref?: unknown } & Record<string, unknown>;
      if (typeof $ref === 'string') {
        const referenced = this.#resolveReference($ref) as Record<string, unknown>;
        return Object.keys(fields).length === 0 ?
            referenced
          : this.#mergeOver(referenced, this.#embedReferences(fields) as Record<string, unknown>);
      }
      for (const [key, item] of Object.entries(value)) {
        (value as Record<string, unknown>)[key] = this.#embedReferences(item);
      }
    }
    return value;
  }

  /** The objects and the entities embedded in place of a reference, kept as they are by a merge. */
  readonly #embedded = new WeakSet<object>();

  /**
   * A copy of a value with the fields merged over it, the nested objects merged too: the referenced objects and entities
   * are kept, the fields of an object are merged by their name, in the order of the value with the new ones at the end,
   * and another list or a value of the fields replaces the one of the value.
   */
  #mergeOver(value: Record<string, unknown>, fields: Record<string, unknown>): Record<string, unknown> {
    const mergeable = (item: unknown): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item) && !this.#embedded.has(item as object);
    const merged: Record<string, unknown> = { ...value };
    for (const [key, field] of Object.entries(fields)) {
      if (key === 'fields' && Array.isArray(field) && Array.isArray(value[key])) {
        merged[key] = this.#mergeFieldsOver(value[key] as Record<string, unknown>[], field as Record<string, unknown>[]);
      } else {
        merged[key] = mergeable(field) && mergeable(value[key]) ? this.#mergeOver(value[key], field) : field;
      }
    }
    return merged;
  }

  /** The fields of an object with the ones of the same name merged over them, and the other ones added at the end. */
  #mergeFieldsOver(fields: Record<string, unknown>[], overFields: Record<string, unknown>[]): Record<string, unknown>[] {
    const overByName = new Map(overFields.map(field => [field.name, field]));
    const merged = fields.map(field => {
      const over = overByName.get(field.name);
      return over ? this.#mergeOver(field, over) : field;
    });
    const names = new Set(fields.map(field => field.name));
    return [...merged, ...overFields.filter(field => !names.has(field.name))];
  }

  /** The object (`#/objects/<Name>`) or the entity (`.jhipster/<Entity>.json`) a reference names. */
  #resolveReference(reference: string): unknown {
    const referenced = this.#referencedBy(reference);
    this.#embedded.add(referenced);
    return referenced;
  }

  #referencedBy(reference: string): object {
    if (reference.startsWith('#/objects/')) {
      return this.getObject(reference.slice('#/objects/'.length));
    }
    const entityName = /([^/]+)\.json$/.exec(reference)?.[1];
    const entity = entityName ? this.#entities.get(entityName) : undefined;
    if (!entity) {
      throw new Error(`The reference ${reference} is not an object nor a loaded entity of the application`);
    }
    return entity;
  }

  /**
   * get sorted list of entity names according to changelog date (i.e. the order in which they were added)
   */
  getExistingEntityNames(): string[] {
    return this.#getExistingEntityStorages().map(({ name }) => name);
  }

  /**
   * get sorted list of entities according to changelog date (i.e. the order in which they were added)
   */
  getExistingEntities(): { name: string; definition: Entity }[] {
    return this.#getExistingEntityStorages().map(({ name, storage }) => ({ name, definition: storage.getAll() as unknown as Entity }));
  }

  /**
   * The storages of the existing entities, sorted according to changelog date.
   * Only the annotations of each entity are read, as stored.
   */
  #getExistingEntityStorages(): { name: string; storage: Storage }[] {
    // An entity without changelog date is ordered by the one it gets: a built-in entity the one of the creation timestamp,
    // another one the next timestamp, after the others. So the order is the same at each generation.
    const builtInDates: Record<string, string> = getChangelogDateForBuiltInEntities(this.jhipsterConfig.creationTimestamp);
    type ExistingEntity = {
      name: string;
      storage: Storage;
      annotations?: { changelogDate?: number | string; incrementalChangelogDate?: number | string };
    };
    const date = ({ name, annotations }: ExistingEntity): number =>
      Number(annotations?.incrementalChangelogDate ?? annotations?.changelogDate ?? builtInDates[name] ?? Infinity);
    // Two entities without date, both after the others, compare as equal (Infinity - Infinity is NaN).
    const isBefore = (e1: ExistingEntity, e2: ExistingEntity): number => date(e1) - date(e2) || 0;

    const configDir = this.getEntitiesConfigPath();

    const entities: ExistingEntity[] = [];
    for (const entityName of new Set([...((this.jhipsterConfig.entities as string[]) || []), ...getEntitiesFromDir(configDir)])) {
      const storage = this.getEntityConfig(entityName);
      if (storage) {
        entities.push({ name: entityName, storage, annotations: storage.get('annotations', { raw: true }) });
      }
    }
    entities.sort(isBefore);
    const names = entities.map(({ name }) => name);
    if (!isDeepStrictEqual(this.jhipsterConfig.entities, names)) {
      this.jhipsterConfig.entities = names;
    }
    return entities;
  }

  /**
   * Priority API stub for blueprints.
   *
   * Configuring each entity should configure entities.
   */
  get configuringEachEntity() {
    return {};
  }

  get loadingEntities() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   * The entities to load are loaded: every generator added its entities to them at the loadingEntities priority.
   */
  get postLoadingEntities() {
    return {};
  }

  get preparingEachEntity() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   */
  get preparingEachEntityField() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   */
  get preparingEachEntityRelationship() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   */
  get postPreparingEachEntity() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   */
  get writingEntities() {
    return {};
  }

  /**
   * Priority API stub for blueprints.
   */
  get postWritingEntities() {
    return {};
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asConfiguringEachEntityTaskGroup<T extends Record<string, GenericTask<this, Tasks['ConfiguringEachEntityTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asLoadingEntitiesTaskGroup<T extends Record<string, GenericTask<this, Tasks['LoadingEntitiesTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostLoadingEntitiesTaskGroup<T extends Record<string, GenericTask<this, Tasks['PostLoadingEntitiesTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPreparingEachEntityTaskGroup<T extends Record<string, GenericTask<this, Tasks['PreparingEachEntityTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPreparingEachEntityFieldTaskGroup<T extends Record<string, GenericTask<this, Tasks['PreparingEachEntityFieldTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPreparingEachEntityRelationshipTaskGroup<
    T extends Record<string, GenericTask<this, Tasks['PreparingEachEntityRelationshipTaskParam']>>,
  >(taskGroup: T): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostPreparingEachEntityTaskGroup<T extends Record<string, GenericTask<this, Tasks['PostPreparingEachEntityTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asWritingEntitiesTaskGroup<T extends Record<string, GenericTask<this, Tasks['WritingEntitiesTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Utility method to get typed objects for autocomplete.
   */
  asPostWritingEntitiesTaskGroup<T extends Record<string, GenericTask<this, Tasks['PostWritingEntitiesTaskParam']>>>(
    taskGroup: T,
  ): TaskGroup<keyof T> {
    return taskGroup;
  }

  /**
   * Reset entities fake data seed.
   * @param {string} seed
   */
  resetEntitiesFakeData(seed: string | undefined): void {
    seed = `${this.context.baseName}-${seed}`;
    this.log.debug(`Resetting entities seed with '${seed}'`);
    for (const entity of this.#entities.values()) {
      (entity as Entity).resetFakerSeed?.(seed);
    }
  }

  getArgsForPriority(priorityName: (typeof PRIORITY_NAMES)[keyof typeof PRIORITY_NAMES]): any {
    const args = super.getArgsForPriority(priorityName as any);
    let firstArg = this.getTaskFirstArgForPriority(priorityName);
    if (args.length > 0) {
      firstArg = { ...args[0], ...firstArg };
    }
    return [firstArg];
  }

  /**
   * @protected
   */
  protected getTaskFirstArgForPriority(priorityName: string): any {
    const { application, applicationDefaults, source, entitiesToLoad, entities, filteredEntities } = getFirstArgForPriority(priorityName);
    const args = this.getApplicationArgForPriority({ application, applicationDefaults, source }) as Record<string, any>;
    if (entitiesToLoad) {
      args.entitiesToLoad = this.#getEntitiesDataToLoad();
    }
    if (entities || filteredEntities) {
      this.#syncLoadedEntities();
    }
    if (entities) {
      args.entities = [...this.#entities.values()];
    }
    if (filteredEntities) {
      const { entities: entitiesToFilter = [] } = this.options;
      if (entitiesToFilter.length === 0) {
        args.entities = [...this.#entities.values()];
      } else {
        args.entities = [...this.#entities.values()].filter(entity => entitiesToFilter.includes(entity.name));
      }
    }
    if (
      args.entities &&
      this.features.contentTypeFields === false &&
      ([PRIORITY_NAMES.WRITING_ENTITIES, PRIORITY_NAMES.POST_WRITING_ENTITIES] as string[]).includes(priorityName)
    ) {
      // A generator that turns off the contentTypeFields feature writes the content type of a blob by hand, from the blob field.
      args.entities = (args.entities as Entity[]).map(entity => ({
        ...entity,
        fields: entity.fields.filter(field => !isContentTypeField(field)),
      }));
    }
    return args;
  }

  /**
   * @private
   * Get entities to configure.
   * This method doesn't filter entities. A filtered config can be changed at this priority.
   * @returns {string[]}
   */
  #getEntitiesDataToConfigure(): ConfiguringEachEntityTaskParam<Entity, Application>[] {
    return this.getExistingEntityNames().map(entityName => {
      const entityStorage = this.getEntityConfig(entityName, true);
      return { entityName, entityStorage, entityConfig: entityStorage!.createProxy() } as ConfiguringEachEntityTaskParam<
        Entity,
        Application
      >;
    });
  }

  /**
   * @private
   * Get entities to load.
   * This method doesn't filter entities. A filtered config can be changed at this priority.
   * @returns {string[]}
   */
  #getEntitiesDataToLoad(): EntityToLoad<any>[] {
    // Built once and shared by the generators: the bootstrap adds the built-in entities to it.
    const entitiesToLoad = this.#entitiesToLoad;
    entitiesToLoad.list ??= this.getExistingEntityNames().map(entityName => {
      const generator = this;
      if (!this.#entities.has(entityName)) {
        this.#entities.set(entityName, { name: entityName, fields: [], relationships: [] });
      }
      return {
        entityName,
        get entityStorage() {
          return generator.getEntityConfig(entityName, true);
        },
        get entityConfig() {
          return generator.getEntityConfig(entityName, true)!.createProxy();
        },
        entityBootstrap: this.#entities.get(entityName),
      } as EntityToLoad<any>;
    });
    return entitiesToLoad.list;
  }

  /** The entities, in the order of the entities loaded, with the ones added to the entities to load. */
  #syncLoadedEntities(): void {
    const { list } = this.#entitiesToLoad;
    if (!list) return;
    this.#entities.clear();
    for (const { entityName, entityBootstrap } of list) {
      this.#entities.set(entityName, entityBootstrap);
    }
  }

  /**
   * @private
   * Get entities to prepare.
   * @returns {object[]}
   */
  #getEntitiesDataToPrepare(): Pick<PreparingEachEntityTaskParam<Entity, Application>, 'entity' | 'entityName' | 'description'>[] {
    this.#syncLoadedEntities();
    return this.#entitiesForTasks;
  }

  /**
   * @private
   * Get entities and fields to prepare.
   * @returns {object[]}
   */
  #getEntitiesFieldsDataToPrepare(): Pick<
    PreparingEachEntityFieldTaskParam<Entity, Application>,
    'entity' | 'entityName' | 'field' | 'fieldName' | 'description'
  >[] {
    return this.#getEntitiesDataToPrepare().flatMap(({ entity, entityName, ...data }) => {
      if (!entity.fields) return [];

      return entity.fields.map(field => ({
        entity,
        entityName,
        ...data,
        field,
        fieldName: field.fieldName,
        description: `${entityName}#${field.fieldName}`,
      }));
    }) as any;
  }

  /**
   * @private
   * Get entities and relationships to prepare.
   * @returns {object[]}
   */
  #getEntitiesRelationshipsDataToPrepare(): Pick<
    PreparingEachEntityRelationshipTaskParam<Entity, Application>,
    'entity' | 'entityName' | 'relationship' | 'relationshipName' | 'description'
  >[] {
    return this.#getEntitiesDataToPrepare().flatMap(({ entity, entityName, ...data }) => {
      if (!entity.relationships) return [];

      return entity.relationships.map(relationship => ({
        entity,
        entityName,
        ...data,
        relationship,
        relationshipName: relationship.relationshipName,
        description: `${entityName}#${relationship.relationshipName}`,
      }));
    }) as any;
  }

  /**
   * @private
   * Get entities to post prepare.
   * @returns {object[]}
   */
  #getEntitiesDataToPostPrepare() {
    return this.#getEntitiesDataToPrepare();
  }

  /**
   * @private
   * Queue entity tasks.
   */
  #queueEntityTasks() {
    this.queueTask({
      queueName: CONFIGURING_EACH_ENTITY_QUEUE,
      taskName: 'queueConfiguringEachEntity',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(CONFIGURING_EACH_ENTITY)) return;
        this.log.debug(`Queueing entity tasks ${CONFIGURING_EACH_ENTITY}`);
        const tasks = this.extractTasksFromPriority(CONFIGURING_EACH_ENTITY, { skip: false });
        this.#getEntitiesDataToConfigure().forEach(({ entityName, entityStorage, entityConfig }) => {
          this.log.debug(`Queueing entity tasks ${CONFIGURING_EACH_ENTITY} for ${entityName}`);
          const args = this.getArgsForPriority(CONFIGURING_EACH_ENTITY);
          tasks.forEach(task => {
            this.queueTask({
              ...task,
              args: [{ ...args[0], entityName, entityStorage, entityConfig }],
            });
          });
        });
      },
    });

    this.queueTask({
      queueName: LOADING_ENTITIES_QUEUE,
      taskName: 'queueLoadingEntities',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(LOADING_ENTITIES)) return;
        this.log.debug(`Queueing entity tasks ${LOADING_ENTITIES}`);
        const tasks = this.extractTasksFromPriority(LOADING_ENTITIES, { skip: false });
        this.log.debug(`Queueing entity tasks ${LOADING_ENTITIES}`);
        const args = this.getArgsForPriority(LOADING_ENTITIES);
        tasks.forEach(task => {
          this.queueTask({
            ...task,
            args,
          });
        });
      },
    });

    this.queueTask({
      queueName: POST_LOADING_ENTITIES_QUEUE,
      taskName: 'queuePostLoadingEntities',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(POST_LOADING_ENTITIES)) return;
        this.log.debug(`Queueing entity tasks ${POST_LOADING_ENTITIES}`);
        const tasks = this.extractTasksFromPriority(POST_LOADING_ENTITIES, { skip: false });
        this.log.debug(`Queueing entity tasks ${POST_LOADING_ENTITIES}`);
        const args = this.getArgsForPriority(POST_LOADING_ENTITIES);
        tasks.forEach(task => {
          this.queueTask({
            ...task,
            args,
          });
        });
      },
    });

    this.queueTask({
      queueName: PREPARING_EACH_ENTITY_QUEUE,
      taskName: 'queuePreparingEachEntity',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(PREPARING_EACH_ENTITY)) return;
        this.log.debug(`Queueing entity tasks ${PREPARING_EACH_ENTITY}`);
        const tasks = this.extractTasksFromPriority(PREPARING_EACH_ENTITY, { skip: false });
        this.#getEntitiesDataToPrepare().forEach(({ description, ...data }) => {
          this.log.debug(`Queueing entity tasks ${PREPARING_EACH_ENTITY} for ${description}`);
          const args = this.getArgsForPriority(PREPARING_EACH_ENTITY);
          const entityDefaults = withDefaults(this.enableDelayedMutations(data.entity, { finalizeAt: POST_PREPARING_EACH_ENTITY_QUEUE }));
          tasks.forEach(task => {
            this.queueTask({
              ...task,
              args: [{ ...args[0], description, ...data, entityDefaults }],
            });
          });
        });
      },
    });

    this.queueTask({
      queueName: PREPARING_EACH_ENTITY_FIELD_QUEUE,
      taskName: 'queuePreparingEachEntityField',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(PREPARING_EACH_ENTITY_FIELD)) return;
        const tasks = this.extractTasksFromPriority(PREPARING_EACH_ENTITY_FIELD, { skip: false });
        this.#getEntitiesFieldsDataToPrepare().forEach(({ description, ...data }) => {
          this.log.debug(`Queueing entity tasks ${PREPARING_EACH_ENTITY_FIELD} for ${description}`);
          const args = this.getArgsForPriority(PREPARING_EACH_ENTITY_FIELD);
          const fieldDefaults = withDefaults(this.enableDelayedMutations(data.field, { finalizeAt: POST_PREPARING_EACH_ENTITY_QUEUE }));
          tasks.forEach(task => {
            this.queueTask({
              ...task,
              args: [{ ...args[0], description, ...data, fieldDefaults }],
            });
          });
        });
      },
    });

    this.queueTask({
      queueName: PREPARING_EACH_ENTITY_RELATIONSHIP_QUEUE,
      taskName: 'queuePreparingEachEntityRelationship',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(PREPARING_EACH_ENTITY_RELATIONSHIP)) return;
        const tasks = this.extractTasksFromPriority(PREPARING_EACH_ENTITY_RELATIONSHIP, { skip: false });
        this.#getEntitiesRelationshipsDataToPrepare().forEach(({ description, ...data }) => {
          this.log.debug(`Queueing entity tasks ${PREPARING_EACH_ENTITY_RELATIONSHIP} for ${description}`);
          const args = this.getArgsForPriority(PREPARING_EACH_ENTITY_RELATIONSHIP);
          const relationshipDefaults = withDefaults(
            this.enableDelayedMutations(data.relationship, { finalizeAt: POST_PREPARING_EACH_ENTITY_QUEUE }),
          );
          tasks.forEach(task => {
            this.queueTask({
              ...task,
              args: [{ ...args[0], description, ...data, relationshipDefaults }],
            });
          });
        });
      },
    });

    // The delayed defaults of the entities, their fields and their relationships are applied once every generator prepared
    // them: queued once by the folder of the application, it runs before every post preparing task of its entities.
    this.queueMutationsFinalization(POST_PREPARING_EACH_ENTITY_QUEUE);

    this.queueTask({
      queueName: POST_PREPARING_EACH_ENTITY_QUEUE,
      taskName: 'queuePostPreparingEachEntity',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(POST_PREPARING_EACH_ENTITY)) return;
        const tasks = this.extractTasksFromPriority(POST_PREPARING_EACH_ENTITY, { skip: false });
        this.#getEntitiesDataToPostPrepare().forEach(({ description, ...data }) => {
          this.log.debug(`Queueing entity tasks ${POST_PREPARING_EACH_ENTITY} for ${description}`);
          const args = this.getArgsForPriority(POST_PREPARING_EACH_ENTITY);
          tasks.forEach(task => {
            this.queueTask({
              ...task,
              args: [{ ...args[0], description, ...data }],
            });
          });
        });
      },
    });

    this.queueTask({
      queueName: WRITING_ENTITIES_QUEUE,
      taskName: 'queueWritingEachEntity',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(WRITING_ENTITIES)) return;
        const tasks = this.extractTasksFromPriority(WRITING_ENTITIES, { skip: false });
        const args = this.getArgsForPriority(WRITING_ENTITIES);
        tasks.forEach(task => {
          this.queueTask({
            ...task,
            args,
          });
        });
      },
    });

    this.queueTask({
      queueName: POST_WRITING_ENTITIES_QUEUE,
      taskName: 'queuePostWritingEachEntity',
      cancellable: true,
      method: () => {
        if (this.options.skipPriorities?.includes(POST_WRITING_ENTITIES)) return;
        const tasks = this.extractTasksFromPriority(POST_WRITING_ENTITIES, { skip: false });
        const args = this.getArgsForPriority(POST_WRITING_ENTITIES);
        tasks.forEach(task => {
          this.queueTask({
            ...task,
            args,
          });
        });
      },
    });
  }
}
