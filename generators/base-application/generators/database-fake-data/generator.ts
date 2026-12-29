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
import min from 'lodash-es/min.js';

import { fieldTypes } from '../../../../lib/jhipster/index.ts';
import type { DerivedField } from '../../entity.ts';
import BaseApplicationGenerator from '../../index.ts';
import { type EntitySample, generateEntitySamples } from '../../support/entity-samples.ts';
import type { Application as BaseApplicationApplication } from '../../types.d.ts';

import type { DatabaseFakeDataEntity, DatabaseFakeDataRelationship } from './types.d.ts';

const { LONG: TYPE_LONG, INTEGER: TYPE_INTEGER } = fieldTypes.CommonDBTypes;

/** The fake data rows generated for each entity. */
export const DEFAULT_FAKE_DATA_ROWS = 30;

/** The admin and the user, for an application prepared without the `common:bootstrap` generator. */
const DEFAULT_INITIAL_USERS = ['admin', 'user'];

type Field = DatabaseFakeDataEntity['fields'][number];

/** The relationship keeps a reference to one row of the other entity in the entity. */
const isReferenceRelationship = (relationship: DatabaseFakeDataRelationship) =>
  Boolean(relationship.persistableRelationship) && !relationship.collection;

/** The rows of the entity need a row in the join table the relationship owns. */
const isRequiredJoinRelationship = (relationship: DatabaseFakeDataRelationship) =>
  Boolean(relationship.persistableRelationship && relationship.relationshipManyToMany && relationship.relationshipRequired);

/** A row of the other entity is referenced by one row of the entity at most. */
const isUniqueRelationship = (relationship: DatabaseFakeDataRelationship) =>
  Boolean(relationship.id) || Boolean(relationship.ownerSide && relationship.relationshipOneToOne);

const isNumericId = (field: Field) => Boolean(field.id) && ([TYPE_INTEGER, TYPE_LONG] as string[]).includes(field.fieldType);

const isDerived = (field: Field): field is DerivedField<DatabaseFakeDataEntity, Field> => 'derived' in field && Boolean(field.derived);

/**
 * Prepares the fake data of the entities of an application, the rows each generator writing a backend loads into its
 * database: Liquibase and the blueprints of other backends read the same rows, each writing them in its own format.
 */
export default class DatabaseFakeDataGenerator extends BaseApplicationGenerator<
  DatabaseFakeDataEntity,
  BaseApplicationApplication<DatabaseFakeDataEntity>
> {
  #numberOfRows = DEFAULT_FAKE_DATA_ROWS;
  #rowsDrawn = false;

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }
    await this.dependsOnBootstrap('base-application');
    // The rows read the database properties of the fields and the relationships, like columnRequired.
    await this.dependsOnJHipster('jhipster:base-application:database-bootstrap');
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.asPostPreparingEachEntityTaskGroup({
      prepareBuiltInUserFakeData({ application, entity }) {
        if (!entity.builtInUser || !entity.primaryKey) return;
        // The initial users the application creates, when it manages them.
        const { initialUsers = DEFAULT_INITIAL_USERS } = application as { initialUsers?: readonly unknown[] };
        const idField = entity.primaryKey.fields[0];
        // The ids continue the faker of the entity, without a seed of their own: the users are data of every
        // environment, so their ids must not change.
        entity.databaseFakeData =
          application.generateUserManagement ?
            initialUsers.map((_, row) => ({
              [idField.fieldName]: isNumericId(idField) ? row + 1 : idField.generateFakeData!('json-serializable'),
            }))
          : [];
        entity.databaseFakeDataCount = entity.databaseFakeData.length;
      },
      prepareFakeData({ application, entity }) {
        if (entity.builtIn || entity.skipServer) return;
        this.#rowsDrawn = true;

        const fields = entity.fields.filter(field => !field.transient);
        // The id fields are generated first, so the values of the other fields do not change their ones.
        const orderedFields = [...fields.filter(field => field.id), ...fields.filter(field => !field.id)];
        const sampleFields = orderedFields.filter(field => !isDerived(field) && !isNumericId(field));
        const [samples] = generateEntitySamples(entity, {
          seed: `${application.baseName}-${entity.entityClass}-fake-data`,
          batches: [{ fields: sampleFields, count: this.numberOfRows }],
        });

        entity.databaseFakeData = samples.map((sample, rowNumber) => {
          // The values in the order of the fields.
          const row: EntitySample = {};
          for (const field of orderedFields) {
            if (isDerived(field)) {
              // The value of the same row of its entity, which may be prepared after this one.
              Object.defineProperty(row, field.fieldName, {
                get: () => field.derivedEntity.databaseFakeData?.[rowNumber]?.[field.fieldName],
                enumerable: true,
                configurable: true,
              });
            } else {
              row[field.fieldName] = isNumericId(field) ? rowNumber + 1 : sample[field.fieldName];
            }
          }
          return row;
        });

        let counting = false;
        Object.defineProperty(entity, 'databaseFakeDataCount', {
          // Each row of a required unique relationship references a row of its own of the other entity.
          get: () => {
            // No fake data fills its table. The built-in user has no changelog of its own either, but its rows are loaded.
            if (entity.skipDbChangelog || (entity as { skipFakeData?: boolean }).skipFakeData) return 0;
            if (counting) {
              // A cycle of required unique relationships: the entity limits none of them.
              return undefined;
            }
            counting = true;
            try {
              const requiredRelationships = entity.relationships.filter(
                relationship => isReferenceRelationship(relationship) && (relationship.columnRequired || relationship.id),
              );
              // Read once each: the count of the other entity reads the ones it requires.
              const requiredCounts = requiredRelationships.map(relationship => ({
                unique: isUniqueRelationship(relationship),
                count: relationship.otherEntity.databaseFakeData ? relationship.otherEntity.databaseFakeDataCount : 0,
              }));
              // A required reference needs a row to reference: without rows in the other entity there are none in this one.
              if (requiredCounts.some(({ count }) => count === 0)) return 0;
              return min([entity.databaseFakeData!.length, ...requiredCounts.filter(({ unique }) => unique).map(({ count }) => count)]);
            } finally {
              counting = false;
            }
          },
          enumerable: true,
          configurable: true,
        });
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.asDefaultTaskGroup({
      prepareFakeDataRelationshipRows({ application, entities }) {
        // Drawn once every entity has its rows, each relationship from a seed of its own.
        for (const entity of entities.filter(entity => !entity.builtIn && entity.databaseFakeData)) {
          for (const relationship of entity.relationships.filter(
            relationship => isReferenceRelationship(relationship) || isRequiredJoinRelationship(relationship),
          )) {
            const otherCount = relationship.otherEntity.databaseFakeDataCount ?? 0;
            const unique = isUniqueRelationship(relationship);
            entity.resetFakerSeed!(`${application.baseName}-${entity.entityClass}-${relationship.relationshipName}-fake-data`);
            const rows = Array.from({ length: entity.databaseFakeDataCount! }, (_, row) =>
              otherCount > 0 && row >= otherCount && !unique ? entity.faker!.number.int({ min: 0, max: otherCount - 1 }) : row,
            );
            if (relationship.collection) {
              relationship.databaseFakeDataJoinRows = rows;
            } else {
              relationship.databaseFakeDataRows = rows;
            }
          }
        }
      },
    });
  }

  /** The fake data rows to generate for each entity, set before the rows are drawn at the post preparing each entity priority. */
  get numberOfRows(): number {
    return this.#numberOfRows;
  }

  set numberOfRows(numberOfRows: number) {
    if (this.#rowsDrawn && numberOfRows !== this.#numberOfRows) {
      this.log.warn(
        `The number of fake data rows was set to ${numberOfRows} after the rows were drawn, so it changes none of them: set it before the post preparing each entity priority.`,
      );
    }
    this.#numberOfRows = numberOfRows;
  }
}
