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

import {
  CHANGELOGS_CUSTOM_OBJECT,
  changelogsCustomObject,
  getEntityChangelogChanges,
  getEntityChangelogs,
  getPreviousEntityOfChangelog,
  hasFormerEntityChangelogs,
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
  LiquibaseChangelogSection,
  Options as LiquibaseOptions,
  Source as LiquibaseSource,
} from '../../types.ts';

/** A changelog object of the application, by its name, with the files its changelogs write. */
type ChangelogObject = EntityChangelogObject & { name: string; liquibaseFiles?: LiquibaseChangelogSection[] };

/** The sections of master.xml, by the needle closing each one, in their order. */
const MASTER_XML_SECTIONS = [
  { needle: 'jhipster-needle-liquibase-add-changelog', section: 'base' },
  { needle: 'jhipster-needle-liquibase-add-constraints-changelog', section: 'constraints' },
  { needle: 'jhipster-needle-liquibase-add-incremental-changelog', section: 'incremental' },
] as const;

/** A field as a changelog records it, without its default value, the only change of a field a changelog migrates. */
const withoutDefaultValue = (field: Record<string, any> = {}) => ({ ...field, defaultValue: undefined, defaultValueComputed: undefined });

/** A field of an entity as a changelog records it, by its name. */
const recordedField = (entity: Record<string, any> | undefined, fieldName: string) =>
  (entity?.fields as Record<string, any>[] | undefined)?.find(field => field.fieldName === fieldName);

/**
 * The changes of the entities the liquibase generator writes the changelogs of, from the changelog objects the
 * database-changelogs generator records. A changelog is written once: the files it writes are recorded in its object
 * (liquibaseFiles), never changed afterwards, and a file the project has is never written again. Every file of a changelog
 * that can be written is declared at each generation, the one the project has kept, written back as it is (override
 * false): the changelogs of this generation and the creation of an entity no changelog followed. The files of the other
 * changelogs cannot be written again, the entity before an update or a removal only known to the generation recording it:
 * a missing one is told. Every recorded file is added to master.xml, in the order of the changelogs. A project adopting the changelog objects keeps the changelogs it
 * has: the creation of each entity records the files master.xml has for the entity, its creation and its former updates,
 * and writes nothing; an entity whose creation master.xml does not have is written. A removal of an entity drops its table,
 * the entity at its previous state.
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
  readonly #changelogsToWrite: ChangelogObject[] = [];
  /**
   * The changelog objects creating the entities a project adopting the changelog objects has, recording the files master.xml
   * has, the ones it does not have written.
   */
  #changelogsToAdopt: ChangelogObject[] = [];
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
        // A project without changelogs before this generation adopts the changelog objects: the changelogs creating the
        // entities it has record the files it has, the creation at the current state would have the columns its former
        // updates add.
        const adopting = !hasFormerEntityChangelogs(this);
        this.#changelogsToAdopt = changelogs.filter(
          changelog => adopting && !changelog.liquibaseFiles && !isNewEntityChangelog(this, changelog),
        );
        // The last changelog of each entity, the changelogs being sorted by date.
        const lastChangelogs = new Map(changelogs.map(changelog => [changelog.entityName, changelog]));
        // The creation recording the former updates of a project that adopted the changelog objects, which its files follow.
        const recordsFormerUpdates = ({ liquibaseFiles = [] }: ChangelogObject) =>
          liquibaseFiles.some(({ changelogName }) => changelogName.includes('_updated_entity_'));
        for (const changelog of changelogs) {
          if (this.#changelogsToAdopt.includes(changelog)) continue;
          // The changelogs of this generation, and the creation of an entity no changelog followed, written from the entity,
          // which has not changed since: declared at each generation, the files the project has kept.
          if (
            isNewEntityChangelog(this, changelog) ||
            (changelog.operation === 'create' && lastChangelogs.get(changelog.entityName) === changelog && !recordsFormerUpdates(changelog))
          ) {
            this.#changelogsToWrite.push(changelog);
          } else if (!changelog.liquibaseFiles) {
            // The entity before an update or a removal is only known to the generation recording it.
            this.log.warn(
              `The changelog ${changelog.name} of the entity ${changelog.entityName} has no file recorded and cannot be written: the database has to be changed by hand.`,
            );
          }
        }
      },
    };
  }

  get default() {
    return this.asDefaultTaskGroup({
      adoptChangelogs({ application, entities }) {
        if (this.#changelogsToAdopt.length === 0) return;
        const entitiesByName = new Map(entities.map(entity => [entity.name, entity]));
        const masterXmlFiles = this.#masterXmlFiles(`${application.srcMainResources}config/liquibase/master.xml`);
        for (const changelog of this.#changelogsToAdopt) {
          const entityClass = entitiesByName.get(changelog.entityName)?.entityClass ?? changelog.entityName;
          const creationFiles = masterXmlFiles.filter(({ changelogName }) =>
            new RegExp(`^\\d+_added_entity_(constraints_)?${entityClass}$`).test(changelogName),
          );
          if (creationFiles.length === 0) {
            // An entity whose creation master.xml does not have, like the entity files of a new project: written from the
            // entity, the only changelog of the entity.
            this.#changelogsToWrite.push(changelog);
            continue;
          }
          // The files of the creation, then the ones of the former updates, in the order of master.xml.
          const liquibaseFiles = [
            ...creationFiles,
            ...masterXmlFiles.filter(({ changelogName }) =>
              new RegExp(`^\\d+_updated_entity_((migrate|constraints)_)?${entityClass}$`).test(changelogName),
            ),
          ];
          this.setObjectConfig(changelog.name, { ...this.getObjectConfig(changelog.name)!, liquibaseFiles } as ApplicationObjectConfig);
        }
        // The changelogs in their order, the ones of the entities created here among them.
        this.#changelogsToWrite.sort((a, b) => a.changelogDate.localeCompare(b.changelogDate));
      },
      tellMissingFiles({ application }) {
        // The files of the changelogs that cannot be written again, which master.xml includes all the same.
        const declared = new Set(this.#changelogsToWrite.map(({ name }) => name));
        for (const { name } of this.changelogs) {
          if (declared.has(name)) continue;
          const { liquibaseFiles = [] } = (this.getObjectConfig(name) ?? {}) as Pick<ChangelogObject, 'liquibaseFiles'>;
          const missing = liquibaseFiles
            .map(({ changelogName }) => changelogName)
            .filter(
              changelogName => !this.existsDestination(`${application.srcMainResources}config/liquibase/changelog/${changelogName}.xml`),
            );
          if (missing.length > 0) {
            this.log.warn(
              `The files ${missing.join(', ')} of the changelog ${name} are missing and cannot be written again: master.xml includes them, the database has to be changed by hand.`,
            );
          }
        }
      },
      giveEntityChanges({ entities }) {
        // The changelogs of the changelog objects are incremental, each one written once.
        this.getContextData<LiquibaseEntityChanges>(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, {
          override: { entityChanges: this.#entityChangesFromObjects(entities), incremental: true, writeOnce: true },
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
        // The files the changelogs of this generation write, which the liquibase generator records in their changes: none
        // for a changelog the liquibase generator writes nothing of, written all the same. The files recorded never change.
        for (const [{ liquibaseFiles = [] }, name] of this.#changelogObjectNames) {
          const changelog = this.getObjectConfig(name)! as ApplicationObjectConfig & Pick<ChangelogObject, 'liquibaseFiles'>;
          if (!changelog.liquibaseFiles?.length) {
            this.setObjectConfig(name, { ...changelog, liquibaseFiles } as ApplicationObjectConfig);
          }
        }
        // Every changelog the changelog objects record, in their order, the ones of this generation included.
        const recordedChangelogs = this.changelogs.map(({ name, operation }) => ({
          operation,
          liquibaseFiles: ((this.getObjectConfig(name) ?? {}) as Pick<ChangelogObject, 'liquibaseFiles'>).liquibaseFiles ?? [],
        }));
        for (const [index, { operation, liquibaseFiles }] of recordedChangelogs.entries()) {
          if (operation === 'create' && recordedChangelogs[index - 1]?.operation !== 'create') {
            // The tables of the entities created one after the other first: the constraints of each one can reference any of them.
            const following = recordedChangelogs.slice(index);
            const otherIndex = following.findIndex(changelog => changelog.operation !== 'create');
            for (const { liquibaseFiles: createdFiles } of following.slice(0, otherIndex === -1 ? undefined : otherIndex)) {
              const [tableFile] = createdFiles;
              if (tableFile?.section === 'incremental') {
                source.addLiquibaseChangelog!(tableFile);
              }
            }
          }
          for (const changelogFile of liquibaseFiles) {
            source.addLiquibaseChangelog!(changelogFile);
          }
        }
      },
    };
  }

  /**
   * The changelogs master.xml includes, by their section, in their order: read once, when a project adopts the changelog
   * objects, master.xml written from the objects afterwards.
   */
  #masterXmlFiles(masterXmlPath: string): LiquibaseChangelogSection[] {
    let rest = this.readDestination(masterXmlPath, { defaults: '' });
    const files: LiquibaseChangelogSection[] = [];
    for (const { needle, section } of MASTER_XML_SECTIONS) {
      const [content, after = ''] = rest.split(needle);
      rest = after;
      for (const [, changelogName] of content.matchAll(/<include\s+file="config\/liquibase\/changelog\/(\w+)\.xml"/g)) {
        files.push({ changelogName, section });
      }
    }
    return files;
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
    const entityChanges: LiquibaseEntityChange[] = [];
    for (const changelog of this.#changelogsToWrite) {
      const { changelogDate, entityName, operation } = changelog;
      // A removed entity is written from its previous state, the one the relationships removed with it have too.
      const entity =
        operation === 'remove' ? getPreviousEntityOfChangelog<LiquibaseEntity>(this, changelog) : entitiesByName.get(entityName);
      if (!entity) {
        this.log.warn(`The entity ${entityName} has no state to write its changelog from: the database has to be changed by hand.`);
        continue;
      }
      const base = {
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
        if (!entity.skipServer) {
          this.log.warn(`The entity ${entityName} is removed: its changelog drops the table ${entity.entityTableName}, deleting its data.`);
        }
        // The entity at its previous state, prepared like the previous state of an update.
        entityChanges.push(this.#ofObject(changelog, { ...base, newEntity: false, removedEntity: true, previousEntity: entity }));
        continue;
      }
      if (changelog.changedProperties?.length) {
        this.log.warn(
          `The ${changelog.changedProperties.join(', ')} of the entity ${entityName} changed: the changelog does not migrate it, the database has to be changed by hand.`,
        );
      }
      // Of a changed field, the changelog migrates its default value only.
      const notMigratedFields = (changelog.changedFields ?? []).filter(
        fieldName =>
          !isDeepStrictEqual(
            withoutDefaultValue(recordedField(changelog.previousEntity, fieldName)),
            withoutDefaultValue(recordedField(changelog.entity, fieldName)),
          ),
      );
      if (notMigratedFields.length > 0) {
        this.log.warn(
          `The fields ${notMigratedFields.join(', ')} of the entity ${entityName} changed: the changelog migrates their default value only, the database has to be changed by hand.`,
        );
      }
      entityChanges.push(this.#ofObject(changelog, this.#entityUpdate(base, changelog)));
    }
    return entityChanges;
  }

  /** A change given from a changelog object, the files its changelogs write recorded in the object once written. */
  #ofObject(changelog: ChangelogObject, entityChange: LiquibaseEntityChange): LiquibaseEntityChange {
    this.#changelogObjectNames.set(entityChange, changelog.name);
    return entityChange;
  }

  /** The changes of an entity a changelog object updates, its previous state an entity to prepare like an entity file. */
  #entityUpdate(base: Omit<LiquibaseDatabaseChangelog, 'newEntity'>, changelog: ChangelogObject): LiquibaseDatabaseChangelog {
    const changes = getEntityChangelogChanges<LiquibaseEntity>(this, changelog);
    if (!changes) {
      throw new Error(`The changelog ${changelog.name} of the entity ${changelog.entityName} has no previous state to be written from.`);
    }
    const { optionsChangedRelationships, addedRelationships, removedRelationships, ...fieldChanges } = changes;
    // The relationships changed in their options only recreate their foreign key, the previous and the current one.
    const changedRelationships = optionsChangedRelationships.map(({ relationship }) => relationship);
    const previousRelationships = optionsChangedRelationships.map(({ previousRelationship }) => previousRelationship);
    const inOrderOf = (relationships: LiquibaseEntity['relationships'], ...items: LiquibaseEntity['relationships'][]) => {
      const selected = new Set(items.flat());
      return relationships.filter(relationship => selected.has(relationship));
    };
    return {
      ...base,
      ...fieldChanges,
      newEntity: false,
      addedRelationships: inOrderOf(base.entity.relationships, addedRelationships, changedRelationships),
      removedRelationships: inOrderOf(changes.previousEntity.relationships, removedRelationships, previousRelationships),
      relationshipsToRecreateForeignKeysOnly: [...changedRelationships, ...previousRelationships],
    };
  }
}
