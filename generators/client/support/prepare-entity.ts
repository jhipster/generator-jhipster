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
import { mutateData } from '../../../lib/utils/object.ts';
import { isContentTypeField } from '../../base-application/internal/content-type-fields.ts';
import { type EntitySamplesBatch, formatEntitySample, generateEntitySamples } from '../../base-application/support/entity-samples.ts';
import type { Entity as ClientEntity, Field as ClientField } from '../types.ts';

import { isClientField } from './filter-entities.ts';
import { stringifyTsEntity } from './template-utils.ts';
import getTypescriptKeyType from './types-utils.ts';

const SEED = 'post-prepare-client';

export function preparePostEntityClientDerivedProperties(entity: ClientEntity) {
  // The blob gives the content type of its sample, its content type field is not drawn.
  let clientFields = entity.fields.filter(field => isClientField(field) && !isContentTypeField(field));
  if (entity.builtInUser) {
    clientFields = clientFields.filter(field => ['id', 'login'].includes(field.fieldName));
  }
  const generateTsSamples = (seed: number, fields: EntitySamplesBatch<ClientField>['fields'], count?: number) =>
    generateEntitySamples(entity, { seed: `${SEED}-${seed}`, batches: [{ fields, count }] })[0].map(sample =>
      formatEntitySample(typeof fields === 'function' ? clientFields : fields, sample, 'ts'),
    );
  const options = { sep: `\n  ` };

  const [partialSample] = generateTsSamples(1, faker =>
    clientFields.filter(field => field.id || field.fieldValidationRequired || (!field.transient && faker.datatype.boolean())),
  );
  entity.tsSampleWithPartialData = stringifyTsEntity(partialSample, options);

  const [requiredSample] = generateTsSamples(
    2,
    clientFields.filter(field => field.id || field.fieldValidationRequired),
  );
  entity.tsSampleWithRequiredData = stringifyTsEntity(requiredSample, options);

  const [fullSample] = generateTsSamples(
    3,
    clientFields.filter(field => !field.transient),
  );
  entity.tsSampleWithFullData = stringifyTsEntity(fullSample, options);

  const transientFields = clientFields.filter(field => field.transient);
  const [transientSample] = generateTsSamples(6, transientFields);
  entity.tsSampleWithTransientData = transientFields.length > 0 ? stringifyTsEntity(transientSample, options) : undefined;

  if (entity.primaryKey) {
    const [newSample] = generateTsSamples(
      4,
      clientFields.filter(field => !field.id && field.fieldValidationRequired),
    );
    // A new entity has no primary key yet, none of its fields.
    entity.tsSampleWithNewData = stringifyTsEntity(
      { ...newSample, ...Object.fromEntries(entity.primaryKey.fields.map(field => [field.fieldName, null])) },
      options,
    );

    mutateData(entity, {
      tsKeyType: getTypescriptKeyType(entity.primaryKey.type),
    });
    // The samples of the key are drawn by field, following their rules, like a pattern, which a form checks.
    const keyFields = entity.primaryKey.fields;
    const [keySamples] = generateEntitySamples(entity, { seed: `${SEED}-5`, batches: [{ fields: keyFields, count: 2 }] });
    const primaryKeySamples = keySamples.map(sample => formatEntitySample(keyFields, sample, 'ts'));
    entity.primaryKey.tsSampleValues = primaryKeySamples.map(sample => Object.values(sample)[0]);
    // The fields of the key of a sample, as the properties of a TypeScript object literal.
    entity.primaryKey.tsSampleProperties = primaryKeySamples.map(sample =>
      keyFields.map(field => `${field.fieldName}: ${sample[field.fieldName]}`).join(', '),
    );
    entity.primaryKey.tsSampleParams = entity.primaryKey.tsSampleProperties.map(properties => `{ ${properties} }`);
    // The identifier of a sample in the client: the fields of its key, each one encoded, joined by slashes, as its url has them.
    entity.primaryKey.tsSampleIdentifiers = keySamples.map(sample =>
      JSON.stringify(keyFields.map(field => encodeURIComponent(String(sample[field.fieldName]))).join('/')),
    );
    entity.tsPrimaryKeySamples = primaryKeySamples.map(sample => stringifyTsEntity(sample));
  }
}
