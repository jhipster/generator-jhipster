/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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
import { mutateDefaults } from '../../../../lib/utils/index.ts';
import BaseApplicationGenerator from '../../../base-application/index.ts';
import { isContentTypeField } from '../../../base-application/internal/content-type-fields.ts';
import {
  type EntitySample,
  formatEntitySample,
  generateEntitySamples,
  getEntityAuthorities,
} from '../../../base-application/support/index.ts';
import { mutateApplication } from '../../application.ts';
import type { Application as E2eApplication, Entity as E2eEntity } from '../../types.ts';

/** The entities the tests create, with the format of their values. */
const testEntityFormats = { e2eTestEntitySample: 'json-serializable', e2eTestEntity: 'json-serializable', e2eFakeData: 'cypress' } as const;

/** The properties of the application the e2e test frameworks share. */
export default class E2eBootstrapGenerator extends BaseApplicationGenerator<E2eEntity, E2eApplication> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('client');
    }
  }

  get loading() {
    return this.asLoadingTaskGroup({
      loadApplicationDefaults({ applicationDefaults }) {
        applicationDefaults(mutateApplication);
      },
    });
  }

  get [BaseApplicationGenerator.LOADING]() {
    return this.loading;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      prepareTestEntities({ entity }) {
        const { fields } = entity;
        // The JSON samples give each blob the content type of its file, without its content type field.
        const jsonFields = fields.filter(field => !field.autoGenerate && !isContentTypeField(field));
        const [[testEntitySample], [testEntity], [fakeData]]: (EntitySample | undefined)[][] = generateEntitySamples(entity, {
          seed: 'e2e',
          batches: [
            // The parts of a composite primary key are required to create the entity.
            {
              fields: jsonFields.filter(field => !(field as { nullable?: boolean }).nullable || (entity.primaryKey?.composite && field.id)),
            },
            { fields: jsonFields },
            { fields: fields.filter(field => !field.id || !field.autoGenerate) },
          ],
        });
        const e2eFakeData = fakeData && formatEntitySample(fields, fakeData, 'cypress');
        mutateDefaults(entity, {
          e2eTestEntitySample: testEntitySample && formatEntitySample(fields, testEntitySample, 'json-serializable'),
          e2eTestEntity: testEntity && formatEntitySample(fields, testEntity, 'json-serializable'),
          e2eFakeData,
          // The test is written without the data too, skipped.
          e2eFieldsFakeData: e2eFakeData ?? {},
        });
      },
      prepareTestPlan({ entity }) {
        // The relationships of the entity by other entity, prepared by the base application.
        const { differentRelationships = {} } = entity as E2eEntity & {
          differentRelationships?: Record<string, E2eEntity['relationships']>;
        };
        mutateDefaults(entity, {
          e2eRequiredOtherEntities: ({ requiredRelationships }) => [...new Set(requiredRelationships!.map(rel => rel.otherEntity))],
          e2eOtherEntities: () => [
            ...new Set(
              Object.values(differentRelationships)
                .filter(rels => rels.length > 0)
                .map(rels => rels[0].otherEntity),
            ),
          ],
          e2eAdminLogin: ({ e2eRequiredOtherEntities }) =>
            // The tests create the required other entities with the same user. The user which is not the admin has only ROLE_USER.
            [entity, ...e2eRequiredOtherEntities!].some(otherEntity => {
              const { authorities, readAuthorities } = getEntityAuthorities(otherEntity);
              return (
                otherEntity.adminEntity ||
                [authorities, readAuthorities].some(required => required.includes('ROLE_ADMIN') && !required.includes('ROLE_USER'))
              );
            }),
          e2eSkipCreateTest: ({ requiredRelationships, e2eRequiredOtherEntities, e2eFakeData }) =>
            // Cannot create a required relationship with itself.
            requiredRelationships!.some(rel => rel.otherEntity.builtInUser) ||
            // Required relationships that contain another required relationship are complex to handle.
            e2eRequiredOtherEntities!.some(otherEntity => otherEntity.relationships.some(rel => rel.relationshipRequired)) ||
            // Same as above.
            e2eRequiredOtherEntities!.some(otherEntity => otherEntity.primaryKey?.derived) ||
            // Cannot generate the required data to test.
            !e2eFakeData,
          e2eCreateTestFields: ({ fields }) =>
            fields.filter(field => (!field.id || !field.autoGenerate) && !field.clientHidden && !field.readonly),
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      // The fake data of every entity is prepared: the server refuses an entity with a unique value of one of its rows.
      avoidFakeDataValues({ entities }) {
        for (const entity of entities) {
          const { databaseFakeData = [] } = entity as typeof entity & { databaseFakeData?: EntitySample[] };
          this.#replaceUsedValues(entity, databaseFakeData);
        }
        for (const entity of entities) {
          const { e2eFakeData, e2eTestEntitySample, e2eRequiredOtherEntities = [] } = entity;
          if (!e2eFakeData || !e2eTestEntitySample || e2eRequiredOtherEntities.some(other => !(other as E2eEntity).e2eTestEntity)) {
            // A required unique field of the entity, or of one the tests create first, has no value left.
            entity.e2eSkipCreateTest = true;
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  /** Draws again the unique fields whose value a row has. A test entity without a value left for a required one is undefined. */
  #replaceUsedValues(entity: E2eEntity, rows: EntitySample[]): void {
    const names = Object.keys(testEntityFormats) as (keyof typeof testEntityFormats)[];
    const isUsed = (field: E2eEntity['fields'][number]) =>
      names.some(name => {
        const value = entity[name]?.[field.fieldName];
        const format = (row: EntitySample) => formatEntitySample([field], row, testEntityFormats[name])[field.fieldName];
        return value !== undefined && rows.some(row => String(format(row)) === String(value));
      });
    const usedFields = entity.fields
      .filter(field => field.unique || (field.id && !field.autoGenerate && !entity.primaryKey?.composite))
      .filter(field => isUsed(field));
    if (usedFields.length === 0) return;

    const samples = generateEntitySamples(entity, {
      seed: 'e2e-unique',
      usedValues: new Map(usedFields.map(field => [field, rows.map(row => row[field.fieldName])])),
      batches: names.map(() => ({ fields: usedFields })),
    });
    for (const [index, name] of names.entries()) {
      const testEntity = entity[name];
      const [sample] = samples[index];
      const values = sample && formatEntitySample(usedFields, sample, testEntityFormats[name]);
      const updated =
        testEntity &&
        values &&
        Object.fromEntries(Object.entries(testEntity).map(([key, value]) => [key, key in values ? values[key] : value]));
      if (name === 'e2eFakeData' && updated && entity.e2eFieldsFakeData === testEntity) {
        entity.e2eFieldsFakeData = updated;
      }
      entity[name] = updated;
    }
  }
}
