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
import { getEntityDerivedPropertyMutations } from '../../lib/command/mutations.ts';
import type { ExportEntityDerivedPropertiesFromCommand } from '../../lib/command/types.ts';
import { CommonDBTypes, RelationalOnlyDBTypes } from '../../lib/jhipster/field-types.ts';
import { type MutateDataParam, type MutateDataPropertiesWithRequiredProperties, finalizeDefault } from '../../lib/utils/object.ts';
import type {
  Entity as BaseApplicationEntity,
  Field as BaseApplicationField,
  JsonType,
  JsonTypeProperties,
  Relationship as BaseApplicationRelationship,
} from '../base-application/types.ts';
import type { Entity as LanguagesEntity } from '../languages/types.ts';

import command from './command.ts';
import { getJsonType, jsonTypeDerivedProperties } from './internal/json-type.ts';

const { BIG_DECIMAL, DOUBLE, FLOAT, INSTANT, INTEGER, LOCAL_DATE, LONG, STRING, UUID, ZONED_DATE_TIME, TEXT_BLOB } = CommonDBTypes;
const { BYTES, BYTE_BUFFER } = RelationalOnlyDBTypes;

type CommonAddedFieldProperties = JsonTypeProperties & {
  /** @deprecated replace with technology-specific implementation */
  fieldTypeTemporal: boolean;
  /** @deprecated replace with technology-specific implementation */
  fieldTypeCharSequence: boolean;
  /** @deprecated replace with technology-specific implementation */
  fieldTypeNumeric: boolean;
  /** Whether the lists of the entity offer to sort by the field: a stored field that is neither a collection, a binary but a TextBlob, @NotSortable nor a UUID. */
  fieldSupportsSortBy?: boolean;
  /** The JSON values a request body takes for the field, the same for every backend. */
  jsonType: JsonType;
};

export type Field = BaseApplicationField & CommonAddedFieldProperties;

export const mutateField = {
  __override__: false,
  fieldTypeNumeric: ({ fieldType }) =>
    fieldType === INTEGER || fieldType === LONG || fieldType === FLOAT || fieldType === DOUBLE || fieldType === BIG_DECIMAL,
  fieldTypeBinary: ({ fieldType }) => fieldType === BYTES || fieldType === BYTE_BUFFER,
  fieldTypeTimed: ({ fieldType }) => fieldType === ZONED_DATE_TIME || fieldType === INSTANT,
  fieldTypeCharSequence: ({ fieldType }) => fieldType === STRING || fieldType === UUID || fieldType === TEXT_BLOB,
  fieldTypeTemporal: ({ fieldType }) => fieldType === ZONED_DATE_TIME || fieldType === INSTANT || fieldType === LOCAL_DATE,
  jsonType: ({ fieldType }) => getJsonType(fieldType),
  ...jsonTypeDerivedProperties,
  // Only a field the REST API reads and writes, but a collection, a binary (but a TextBlob), a @NotSortable or a UUID field. The
  // default sort of the lists by the primary key does not depend on it. A backend sets it first for the fields it cannot sort by.
  // Computed once the entity is prepared, with the restAccess a backend sets for a field it computes.
  fieldSupportsSortBy: finalizeDefault(
    (data: Field) =>
      data.restAccess === 'readWrite' &&
      !data.collection &&
      !(data.fieldTypeBinary && data.fieldTypeBlobContent !== 'text') &&
      !(data as { notSortable?: boolean }).notSortable &&
      data.fieldType !== UUID,
  ),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Field>, CommonAddedFieldProperties>;

export type { BaseApplicationRelationship as Relationship };

type CommonAddedEntityProperties = {
  entityApiUrl: string;
  entityApi: string;
  /** The REST API gives the entity through a DTO, whichever the backend maps it with. */
  dtoAny: boolean;
  /** The backend loads the eager relationships of the entity through its own APIs, which the clients ask for. */
  implementsEagerLoadApis: boolean;
  /** The entity has a search, from its search engine, which the backend resolves first. */
  searchEngineAny: boolean;
  searchEngineNo: boolean;
};

type CommonCommandEntity = ExportEntityDerivedPropertiesFromCommand<typeof command>;

export const mutateEntity = {
  __override__: false,
  entityApi: ({ microserviceName }) => (microserviceName ? `services/${microserviceName.toLowerCase()}/` : ''),
  entityApiUrl: data => data.entityNamePluralizedAndSpinalCased,
  dtoAny: ({ dto }) => Boolean(dto) && dto !== 'no',
  // A backend sets it first.
  implementsEagerLoadApis: finalizeDefault(() => false),
  // The search engine of the entity, from its configuration or its JDL: a backend resolves it first, the supported ones too.
  searchEngine: finalizeDefault(() => 'no'),
  searchEngineAny: finalizeDefault(({ searchEngine }: Entity) => searchEngine !== 'no'),
  searchEngineNo: finalizeDefault(({ searchEngineAny }: Entity) => !searchEngineAny),
  ...getEntityDerivedPropertyMutations(command.entity),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Entity>, CommonAddedEntityProperties>;

export interface Entity<F extends Field = Field, R extends BaseApplicationRelationship = BaseApplicationRelationship>
  extends LanguagesEntity<F, R>, BaseApplicationEntity<F, R>, CommonAddedEntityProperties, CommonCommandEntity {
  restProperties?: (F | R)[];

  uniqueEnums?: F[];
}
