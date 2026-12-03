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
import type { FieldType } from '../../../lib/jhipster/field-types.ts';
import { mutateData } from '../../../lib/utils/object.ts';
import { isContentTypeField } from '../../base-application/internal/content-type-fields.ts';
import { type EntitySamplesBatch, formatEntitySample, generateEntitySamples } from '../../base-application/support/entity-samples.ts';
import type { Entity as ClientEntity, Field as ClientField } from '../types.ts';

import { isClientField } from './filter-entities.ts';
import { generateTestEntityId, stringifyTsEntity } from './template-utils.ts';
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

  if (entity.primaryKey) {
    const [newSample] = generateTsSamples(
      4,
      clientFields.filter(field => !field.id && field.fieldValidationRequired),
    );
    // A new entity has no primary key yet, none of the parts of a composite one.
    entity.tsSampleWithNewData = stringifyTsEntity(
      entity.primaryKey.composite ?
        { ...newSample, ...Object.fromEntries(entity.primaryKey.fields.map(field => [field.fieldName, null])) }
      : { ...newSample, [entity.primaryKey.name]: null },
      options,
    );

    mutateData(entity, {
      tsKeyType: getTypescriptKeyType(entity.primaryKey.type),
    });
    const primaryKeySamples = generateTsSamples(5, entity.primaryKey.fields, 2);
    // The key of an entity with a composite primary key in the client is the text of its parts, as its url has them.
    // The samples of a single id are drawn, following its rules, like a pattern, which a form checks.
    entity.primaryKey.tsSampleValues =
      entity.primaryKey.composite ?
        ([0, 1] as const).map(
          index =>
            `'${entity.primaryKey!.fields.map(field => generateTestEntityId(field.fieldType as FieldType, index, false)).join('/')}'`,
        )
      : primaryKeySamples.map(sample => Object.values(sample)[0]);
    // The parts of the key of a sample, one by field of the key.
    const sampleParts = ([0, 1] as const).map(index =>
      entity.primaryKey!.composite ?
        entity.primaryKey!.fields.map(field => generateTestEntityId(field.fieldType as FieldType, index))
      : [entity.primaryKey!.tsSampleValues![index]],
    );
    // The parameters of the route of a sample, one per part of the key.
    entity.primaryKey.tsSampleParams = sampleParts.map(
      parts => `{ ${entity.primaryKey!.fields.map((field, index) => `${field.fieldName}: ${parts[index]}`).join(', ')} }`,
    );
    // The parts of the key of a sample, as the arguments of find and delete.
    entity.primaryKey.tsSampleArgs = sampleParts.map(parts => parts.join(', '));
    entity.tsPrimaryKeySamples = primaryKeySamples.map(sample => stringifyTsEntity(sample));
  }
}
