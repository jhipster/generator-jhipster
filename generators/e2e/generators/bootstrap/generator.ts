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

/** The rows the database has: the fake data is prepared without being loaded with skipFakeData. */
const getDatabaseRows = (application: E2eApplication, entity: E2eEntity): EntitySample[] | undefined => {
  type WithFakeData = { skipFakeData?: boolean; databaseFakeData?: EntitySample[] };
  const { skipFakeData, databaseFakeData } = entity as WithFakeData;
  return skipFakeData || (application as WithFakeData).skipFakeData ? undefined : databaseFakeData;
};

/** Whether the form gives a value to a field the test does not fill: the default value, or false for an unchecked checkbox. */
const isFilledByTheForm = ({
  clientDefaultValue,
  fieldTypeBoolean,
  clientFormOptionalBoolean,
  clientFormOptionalBooleanDefault,
}: E2eEntity['fields'][number]): boolean => {
  if (clientFormOptionalBoolean) return clientFormOptionalBooleanDefault !== 'null';
  return fieldTypeBoolean || clientDefaultValue !== undefined;
};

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
      prepareTestEntities({ application, entity }) {
        // The tests create the entity by the REST API, which does not have the @RestHidden fields.
        const fields = entity.fields.filter(field => !field.restHidden);
        // The JSON samples give each blob the content type of its file, without its content type field.
        const jsonFields = fields.filter(field => !field.autoGenerate && !isContentTypeField(field));
        const [[testEntitySample], [testEntity], [fakeData]]: (EntitySample | undefined)[][] = generateEntitySamples(entity, {
          seed: 'e2e',
          // The server refuses a unique value a row of its database has.
          usedSamples: getDatabaseRows(application, entity),
          batches: [
            // An id that is not generated is required to create the entity, even without the required validation.
            { fields: jsonFields.filter(field => field.id || !(field as { nullable?: boolean }).nullable) },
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
          e2eCreateTestFields: ({ fields }) =>
            fields.filter(field => (!field.id || !field.autoGenerate) && !field.clientHidden && !field.skipClient && !field.readonly),
          e2eSkipCreateTest: ({ requiredRelationships, e2eRequiredOtherEntities, e2eFakeData, e2eCreateTestFields }) =>
            // Cannot create a required relationship with itself.
            requiredRelationships!.some(rel => rel.otherEntity.builtInUser) ||
            // Required relationships that contain another required relationship are complex to handle.
            e2eRequiredOtherEntities!.some(otherEntity => otherEntity.relationships.some(rel => rel.relationshipRequired)) ||
            // Same as above.
            e2eRequiredOtherEntities!.some(otherEntity => otherEntity.primaryKey?.derived) ||
            // Cannot generate the required data to test.
            !e2eFakeData ||
            // The form repeats a value of a unique field without a value left.
            e2eCreateTestFields!.some(field => field.unique && e2eFakeData[field.fieldName] === undefined && isFilledByTheForm(field)),
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      skipTestsWithoutRequiredEntities({ entities }) {
        for (const entity of entities) {
          // The tests create the required entities first, known once every entity is prepared.
          entity.e2eSkipCreateTest ||= Boolean(entity.e2eRequiredOtherEntities?.some(other => !(other as E2eEntity).e2eTestEntity));
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }
}
