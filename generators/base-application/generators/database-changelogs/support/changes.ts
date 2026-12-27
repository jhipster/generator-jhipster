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

import { lowerFirst, upperFirst } from '../../../../../lib/utils/string-utils.ts';
import type { Entity as BaseApplicationEntity } from '../../../entity.ts';
import type BaseApplicationGenerator from '../../../index.ts';
import { CONTEXT_DATA_APPLICATION_ENTITIES_KEY } from '../../../support/constants.ts';
import { prepareEntityPrimaryKeyForTemplates } from '../../../support/index.ts';
import type { EntityChangelogChanges, EntityChangelogObject } from '../types.ts';

import { getEntityChangelogs } from './changelogs.ts';

/** The entities at their state before the changelogs of this generation, by the name of the entity, shared by the generators using them. */
const CONTEXT_DATA_LINKED_PREVIOUS_ENTITIES_KEY = 'jhipster:base-application:database-linked-previous-entities';

type Generator = BaseApplicationGenerator<any, any, any, any, any, any, any>;

const currentEntities = <E extends BaseApplicationEntity>(generator: Generator): Map<string, E> =>
  generator.getContextData<Map<string, E>>(CONTEXT_DATA_APPLICATION_ENTITIES_KEY, { factory: () => new Map() });

/**
 * The entities the changelogs of this generation update or remove, at their previous state, built from what the changelogs record:
 * copies, the changelogs left as they are. Their relationships have their other entity, as it is now, or at its previous state
 * when this generation removes it, and onDelete and onUpdate in their options, where the entity files declare them.
 */
const linkedPreviousEntities = (generator: Generator): Map<string, BaseApplicationEntity> =>
  generator.getContextData<Map<string, BaseApplicationEntity>>(CONTEXT_DATA_LINKED_PREVIOUS_ENTITIES_KEY, {
    factory: () => {
      const changelogs = getEntityChangelogs(generator).filter(({ previousEntity }) => previousEntity);
      const previousEntities = new Map<string, any>(
        changelogs.map(({ entityName, previousEntity }) => [
          entityName,
          // The type of a composite primary key is named after the class.
          { fields: [], relationships: [], ...structuredClone(previousEntity!), name: entityName, entityClass: upperFirst(entityName) },
        ]),
      );
      const removedNames = changelogs.filter(({ operation }) => operation === 'remove').map(({ entityName }) => entityName);
      const otherEntities = new Map<string, any>([
        ...removedNames.map(entityName => [entityName, previousEntities.get(entityName)] as const),
        ...currentEntities(generator),
      ]);
      for (const [entityName, entity] of previousEntities) {
        entity.relationships = entity.relationships.map(({ onDelete, onUpdate, ...relationship }: Record<string, any>) => {
          const otherEntity = otherEntities.get(upperFirst(relationship.otherEntityName));
          if (!otherEntity) {
            throw new Error(
              `The relationship ${relationship.relationshipName} of the entity ${entityName} references the entity ${relationship.otherEntityName}, which does not exist: its changelog cannot be written.`,
            );
          }
          return {
            ...relationship,
            relationshipFieldName: lowerFirst(relationship.relationshipName),
            otherEntity,
            options: { ...relationship.options, onDelete, onUpdate },
          };
        });
      }
      for (const entity of previousEntities.values()) {
        if (!entity.embedded) {
          prepareEntityPrimaryKeyForTemplates({ entity });
        }
      }
      return previousEntities;
    },
  });

/**
 * The entity a changelog of this generation updates or removes, at its previous state, linked to the entities it relates to and
 * with its primary key: undefined for the other changelogs, whose previous state is not recorded.
 */
export const getPreviousEntityOfChangelog = <E extends BaseApplicationEntity = BaseApplicationEntity>(
  generator: Generator,
  { entityName, previousEntity }: Pick<EntityChangelogObject, 'entityName' | 'previousEntity'>,
): E | undefined => (previousEntity ? (linkedPreviousEntities(generator).get(entityName) as E | undefined) : undefined);

/**
 * What a changelog of this generation changes in the entity it updates: the fields and the relationships themselves, the ones
 * added as the prepared entity has them, the ones removed as its previous state has them. The recreated relationships are both
 * removed and added. Undefined for the changelogs that are not an update of this generation.
 */
export const getEntityChangelogChanges = <E extends BaseApplicationEntity = BaseApplicationEntity>(
  generator: Generator,
  changelog: EntityChangelogObject,
): EntityChangelogChanges<E> | undefined => {
  const entity = currentEntities<E>(generator).get(changelog.entityName);
  const previousEntity = getPreviousEntityOfChangelog<E>(generator, changelog);
  if (changelog.operation !== 'update' || !entity || !previousEntity) return undefined;

  type Field = E['fields'][number];
  type Relationship = E['relationships'][number];
  // The changelog names no transient field, which has no column.
  const { fields } = entity as { fields: Field[] };
  const fieldsNamed = (items: Field[], names: string[] = []) => items.filter(({ fieldName }) => names.includes(fieldName));
  const relationshipsNamed = (items: Relationship[], names: string[] = []) =>
    items.filter(({ relationshipName }) => names.includes(relationshipName));
  const defaultValueOf = ({ defaultValue, defaultValueComputed }: Record<string, any> = {}) => ({ defaultValue, defaultValueComputed });
  const hasDefaultValue = (field: Field) => Object.values(defaultValueOf(field)).some(value => value !== undefined);

  const { recreatedRelationships = [], optionsChangedRelationships = [] } = changelog;
  const defaultValueChangedNames = (changelog.changedFields ?? []).filter(
    name =>
      !isDeepStrictEqual(
        defaultValueOf(fields.find(({ fieldName }) => fieldName === name)),
        defaultValueOf(previousEntity.fields.find(({ fieldName }) => fieldName === name)),
      ),
  );
  return {
    previousEntity,
    addedFields: fieldsNamed(fields, changelog.addedFields),
    removedFields: fieldsNamed(previousEntity.fields, changelog.removedFields),
    addedDefaultValueFields: fieldsNamed(fields, defaultValueChangedNames).filter(field => hasDefaultValue(field)),
    removedDefaultValueFields: fieldsNamed(previousEntity.fields, defaultValueChangedNames).filter(field => hasDefaultValue(field)),
    addedRelationships: relationshipsNamed(entity.relationships, [...(changelog.addedRelationships ?? []), ...recreatedRelationships]),
    removedRelationships: relationshipsNamed(previousEntity.relationships, [
      ...(changelog.removedRelationships ?? []),
      ...recreatedRelationships,
    ]),
    optionsChangedRelationships: relationshipsNamed(entity.relationships, optionsChangedRelationships).map(relationship => ({
      relationship,
      previousRelationship: previousEntity.relationships.find(
        ({ relationshipName }) => relationshipName === relationship.relationshipName,
      )!,
    })),
  };
};
