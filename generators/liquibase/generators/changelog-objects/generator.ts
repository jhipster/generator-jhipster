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
import { upperFirst } from '../../../../lib/utils/string-utils.ts';
import {
  CHANGELOGS_CUSTOM_OBJECT,
  changelogsCustomObject,
  getEntityChangelogs,
  isNewEntityChangelog,
} from '../../../base-application/generators/database-changelogs/support/index.ts';
import type { EntityChangelogObject } from '../../../base-application/generators/database-changelogs/types.ts';
import BaseApplicationGenerator from '../../../base-application/index.ts';
import type { ApplicationObjectConfig } from '../../../base-application/objects.ts';
import { CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY } from '../../internal/constants.ts';
import type { LiquibaseDatabaseChangelog, LiquibaseEntityChange, LiquibaseEntityChanges } from '../../internal/types.ts';
import type {
  Application as LiquibaseApplication,
  Config as LiquibaseConfig,
  Entity as LiquibaseEntity,
  Field as LiquibaseField,
  LiquibaseChangelogSection,
  Options as LiquibaseOptions,
  Source as LiquibaseSource,
} from '../../types.ts';

/** A changelog object of the application, by its name, with the files its changelogs write. */
type ChangelogObject = EntityChangelogObject & { name: string; liquibaseFiles?: LiquibaseChangelogSection[] };

/**
 * The changes of the entities the liquibase generator writes the changelogs of, from the changelog objects the
 * database-changelogs generator records: the changelogs of this generation, and again the creation of an entity no
 * changelog followed. The files of each changelog are recorded in its object (liquibaseFiles), and every recorded one is
 * added to master.xml. A removal of an entity drops its table, the entity at its previous state.
 */
export default class LiquibaseChangelogObjectsGenerator extends BaseApplicationGenerator<
  LiquibaseEntity,
  LiquibaseApplication<LiquibaseEntity>,
  LiquibaseConfig,
  LiquibaseOptions,
  LiquibaseSource
> {
  declare readonly customObjectNames: readonly ['changelogs'];

  /** The changelog objects whose changelogs this generation writes. */
  #changelogsToWrite: ChangelogObject[] = [];
  /** The name of the changelog object of each change this generator gives. */
  readonly #changelogObjectNames = new Map<LiquibaseEntityChange, string>();

  constructor(args: any, options: any, features: any) {
    super(args, options, { ...features, customObjects: [...(features?.customObjects ?? []), changelogsCustomObject] });
  }

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('java');
    await this.dependsOnBootstrap('server');
  }

  get composing() {
    return this.asComposingTaskGroup({
      async composeChangelogs() {
        await this.composeWithJHipster('jhipster:base-application:database-changelogs');
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get [BaseApplicationGenerator.objectPriority(CHANGELOGS_CUSTOM_OBJECT, 'postPreparing')]() {
    return {
      selectChangelogs: ({ changelogs }: { changelogs: ChangelogObject[] }) => {
        // The last changelog of each entity, the changelogs being sorted by date.
        const lastChangelogs = new Map(changelogs.map(changelog => [changelog.entityName, changelog]));
        // The changelogs of this generation, and the creation of an entity no changelog followed, written again from the
        // entity, which has not changed since: the ones of an update recorded before are kept, the entity before it is only
        // known to the generation recording it.
        this.#changelogsToWrite = changelogs.filter(
          changelog =>
            isNewEntityChangelog(this, changelog) ||
            (changelog.operation === 'create' && lastChangelogs.get(changelog.entityName) === changelog),
        );
      },
    };
  }

  get default() {
    return this.asDefaultTaskGroup({
      giveEntityChanges({ entities }) {
        // The changelogs of the changelog objects are incremental, each one written once.
        this.getContextData<LiquibaseEntityChanges>(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, {
          override: { entityChanges: this.#entityChangesFromObjects(entities), incremental: true },
        });
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get [BaseApplicationGenerator.POST_WRITING_OBJECTS]() {
    return {
      addChangelogsOfObjects: ({ source }: { source: LiquibaseSource }) => {
        // The files the changelogs of this generation write, which the liquibase generator records in their changes.
        for (const [{ liquibaseFiles }, name] of this.#changelogObjectNames) {
          if (liquibaseFiles) {
            this.setObjectConfig(name, { ...this.getObjectConfig(name)!, liquibaseFiles } as ApplicationObjectConfig);
          }
        }
        // Every changelog the changelog objects record, in their order, the ones of this generation included.
        for (const changelog of this.changelogs) {
          const { liquibaseFiles = [] } = (this.getObjectConfig(changelog.name) ?? {}) as Pick<ChangelogObject, 'liquibaseFiles'>;
          for (const changelogFile of liquibaseFiles) {
            source.addLiquibaseChangelog!(changelogFile);
          }
        }
      },
    };
  }

  /** The changelog objects of the application (see getEntityChangelogs). */
  get changelogs(): ChangelogObject[] {
    return getEntityChangelogs(this) as ChangelogObject[];
  }

  /**
   * The changes of the entities, from the changelog objects whose changelogs this generation writes: a creation writes the
   * changelog of the entity, an update the changelogs of its changes and a removal the one dropping its table, the previous
   * state of the entity the one its former changelog recorded.
   */
  #entityChangesFromObjects(entities: LiquibaseEntity[]): LiquibaseEntityChange[] {
    const entitiesByName = new Map(entities.map(entity => [entity.name, entity]));
    // The entities this generation removes, at their previous state: the other entity of the relationships removed with them.
    const removedEntities = new Map(
      this.#changelogsToWrite
        .filter(({ operation, previousEntity }) => operation === 'remove' && previousEntity)
        .map(({ entityName, previousEntity }) => [entityName, this.#recordedEntity(entityName, previousEntity!)]),
    );
    const otherEntities = new Map([...removedEntities, ...entitiesByName]);
    for (const [entityName, removedEntity] of removedEntities) {
      this.#linkRelationships(entityName, removedEntity, otherEntities);
    }
    const entityChanges: LiquibaseEntityChange[] = [];
    for (const changelog of this.#changelogsToWrite) {
      const { changelogDate, entityName, operation } = changelog;
      const entity = operation === 'remove' ? removedEntities.get(entityName) : entitiesByName.get(entityName);
      if (!entity) {
        this.log.warn(`The entity ${entityName} has no state to write its changelog from: the database has to be changed by hand.`);
        continue;
      }
      const base = {
        changedEntity: false,
        incremental: true,
        previousEntity: undefined,
        addedFields: [],
        removedFields: [],
        addedRelationships: [],
        removedRelationships: [],
        relationshipsToRecreateForeignKeysOnly: [],
        removedDefaultValueFields: [],
        addedDefaultValueFields: [],
        changelogDate,
        entityName,
        entity,
      } satisfies Omit<LiquibaseDatabaseChangelog, 'newEntity'>;
      if (operation === 'create') {
        // An entity created again after its removal is created after the changelog dropping its table, an incremental one.
        const createdAgain = this.changelogs.some(other => other.entityName === entityName && other.changelogDate < changelogDate);
        entityChanges.push(
          this.#ofObject(changelog, { ...base, newEntity: true, incremental: Boolean(entity.incrementalChangelogDate) || createdAgain }),
        );
        continue;
      }
      if (operation === 'remove') {
        // The entity at its previous state, prepared like the previous state of an update.
        entityChanges.push(this.#ofObject(changelog, { ...base, newEntity: false, removedEntity: true, previousEntity: entity }));
        continue;
      }
      if (changelog.changedProperties?.length) {
        this.log.warn(
          `The ${changelog.changedProperties.join(', ')} of the entity ${entityName} changed: the changelog does not migrate it, the database has to be changed by hand.`,
        );
      }
      entityChanges.push(this.#ofObject(changelog, this.#entityUpdate(base, changelog, otherEntities)));
    }
    return entityChanges;
  }

  /** A change given from a changelog object, the files its changelogs write recorded in the object once written. */
  #ofObject(changelog: ChangelogObject, entityChange: LiquibaseEntityChange): LiquibaseEntityChange {
    this.#changelogObjectNames.set(entityChange, changelog.name);
    return entityChange;
  }

  /** An entity as a changelog object records it, to prepare like an entity file. */
  #recordedEntity(entityName: string, recorded: Record<string, any>): LiquibaseEntity {
    const entity = structuredClone(recorded);
    return {
      ...entity,
      name: entityName,
      fields: entity.fields ?? [],
      relationships: entity.relationships ?? [],
    } as unknown as LiquibaseEntity;
  }

  /**
   * Gives the relationships of a recorded entity the handlers the entity files declare in their options, and their other
   * entity, whose primary key their foreign key references: the entity as it is now, or at its previous state when this
   * generation removes it.
   */
  #linkRelationships(entityName: string, entity: LiquibaseEntity, otherEntities: Map<string, LiquibaseEntity>): void {
    entity.relationships = entity.relationships.map(({ onDelete, onUpdate, ...relationship }: Record<string, any>) => {
      const otherEntity = otherEntities.get(upperFirst(relationship.otherEntityName));
      if (!otherEntity) {
        throw new Error(
          `The relationship ${relationship.relationshipName} of the entity ${entityName} references the entity ${relationship.otherEntityName}, which does not exist: its changelog cannot be written.`,
        );
      }
      return { ...relationship, otherEntity, options: { ...relationship.options, onDelete, onUpdate } };
    }) as unknown as LiquibaseEntity['relationships'];
  }

  /** The changes of an entity a changelog object updates, its previous state an entity to prepare like an entity file. */
  #entityUpdate(
    base: Omit<LiquibaseDatabaseChangelog, 'newEntity'>,
    changelog: EntityChangelogObject,
    otherEntities: Map<string, LiquibaseEntity>,
  ): LiquibaseDatabaseChangelog {
    const { entity } = base;
    const previousEntity = this.#recordedEntity(changelog.entityName, changelog.previousEntity ?? {});
    this.#linkRelationships(changelog.entityName, previousEntity, otherEntities);
    const byName = <T, K extends keyof T>(items: T[], key: K, names: string[] = []) =>
      items.filter(item => names.includes(item[key] as string));
    const fields = entity.fields.filter(field => !field.transient);
    const hasDefaultValue = (field?: LiquibaseField) => field?.defaultValue !== undefined || field?.defaultValueComputed !== undefined;
    const defaultValueChanged = byName(fields, 'fieldName', changelog.changedFields).filter(field => {
      const previous = previousEntity.fields.find(previousField => previousField.fieldName === field.fieldName);
      return field.defaultValue !== previous?.defaultValue || field.defaultValueComputed !== previous?.defaultValueComputed;
    });
    const changedDefaultValueNames = defaultValueChanged.map(field => field.fieldName);
    const recreatedNames = [...(changelog.recreatedRelationships ?? []), ...(changelog.optionsChangedRelationships ?? [])];
    // The relationships changed in their handlers only recreate their foreign key, the previous and the current one.
    const relationshipsToRecreateForeignKeysOnly = [
      ...byName(entity.relationships, 'relationshipName', changelog.optionsChangedRelationships),
      ...byName(previousEntity.relationships, 'relationshipName', changelog.optionsChangedRelationships),
    ];
    return {
      ...base,
      newEntity: false,
      changedEntity: true,
      previousEntity,
      addedFields: byName(fields, 'fieldName', changelog.addedFields),
      removedFields: byName(previousEntity.fields, 'fieldName', changelog.removedFields),
      addedRelationships: byName(entity.relationships, 'relationshipName', [...(changelog.addedRelationships ?? []), ...recreatedNames]),
      removedRelationships: byName(previousEntity.relationships, 'relationshipName', [
        ...(changelog.removedRelationships ?? []),
        ...recreatedNames,
      ]),
      relationshipsToRecreateForeignKeysOnly,
      removedDefaultValueFields: byName(previousEntity.fields, 'fieldName', changedDefaultValueNames).filter(field =>
        hasDefaultValue(field),
      ),
      addedDefaultValueFields: defaultValueChanged.filter(field => hasDefaultValue(field)),
    };
  }
}
