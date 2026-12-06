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

import type { MutateDataParam, MutateDataPropertiesWithRequiredProperties } from '../../lib/utils/object.ts';
import { normalizePathEnd } from '../../lib/utils/path.ts';
import { kebabCase, pluralize, upperFirst } from '../../lib/utils/string-utils.ts';
import { upperFirstCamelCase } from '../../lib/utils/string.ts';
import type { Relationship as BaseApplicationRelationship } from '../base-application/types.d.ts';
import type { Entity as CommonEntity, Field as CommonField, Relationship as CommonRelationship } from '../common/types.ts';
import type { Entity as LanguagesEntity, Field as LanguagesField, Relationship as LanguagesRelationship } from '../languages/types.d.ts';

import { getTypescriptType } from './support/types-utils.ts';

/**
 * A filter of the header of the list of an entity, sent to the backend as a criteria of its jpaMetamodelFiltering.
 */
export type ClientHeaderFilter = {
  /** The name of the criteria, like `name.contains` or `ownerId.equals`. */
  name: string;
  /** The property the filter is named after in the page, the field or the id of the relationship, like `name` or `ownerId`. */
  property: string;
  /** The input of the header: a text, a number, or a select of the options. */
  inputType: 'text' | 'number' | 'select';
  /** The options of a select: true and false, or the values of an enum and their translation key. */
  options?: { value: string; translationKey?: string }[];
  /** A value of the filter, for the tests of the generated application. */
  sampleValue: string;
};

// DerivedBooleanPropertiesOf<'fieldTsType', FieldTsType> &
type ClientAddedFieldProperties = {
  /** The filter of the field in the header of the list, for an entity with jpaMetamodelFiltering and pagination. */
  clientHeaderFilter?: ClientHeaderFilter;
  tsType: string;
  htmlInputType: string;
  hidden?: boolean;
  hideListView?: boolean;
  /** The TypeScript type of the JSON value of the field in the REST API, written by client:rest-domain. */
  restDomainType?: string;
  /** Whether the JSON value of the field in the REST API is null when the database has no value. */
  restDomainNullable?: boolean;
  /** The name of the TypeScript type of the enum of the field in the REST API, written by client:rest-domain. */
  restDomainEnumTypeName?: string;
};

const htmlInputTypeForTsType: Record<string, string> = {
  number: 'number',
  boolean: 'checkbox',
  'dayjs.Dayjs': 'datetime-local',
};

export const mutateField = {
  __override__: false,
  tsType: ({ fieldType, fieldIsEnum }) => (fieldIsEnum ? fieldType : getTypescriptType(fieldType)),
  htmlInputType: ({ fieldIsEnum, fieldTypeLocalTime, tsType, fieldTypeBinary, blobContentTypeText }) => {
    if (fieldIsEnum) {
      return 'select';
    }
    if (fieldTypeLocalTime) {
      return 'time';
    }
    if (fieldTypeBinary && !blobContentTypeText) {
      return 'hidden';
    }
    return htmlInputTypeForTsType[tsType] ?? 'text';
  },

  // ...buildMutateDataForProperty('tsType', fieldTsTypes, { prefix: 'fieldTsType' }),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Field>, ClientAddedFieldProperties>;

export type Field = CommonField & LanguagesField & ClientAddedFieldProperties;

export interface Relationship extends CommonRelationship, LanguagesRelationship {
  propertyTsType?: string;
  /** The filter of the relationship in the header of the list, by the id of the other entity. */
  clientHeaderFilter?: ClientHeaderFilter;
  /** The TypeScript type of the JSON value of the relationship in the REST API, written by client:rest-domain. */
  restDomainType?: string;
}

type ClientAddedEntityProperties = {
  entityFileName: string;
  entityFolderName: string;
  entityModelFileName: string;
  entityPluralFileName: string;
  entityServiceFileName: string;

  /** Generate only the model at client side for relationships. */
  entityClientModelOnly?: boolean;
  entityTsName: string;
  entityAngularName: string;
  entityAngularNamePlural: string;
  entityReactName: string;
  entityStateName: string;
  entityUrl: string;
  entityPage?: string;

  tsKeyType?: string;
  /** The fields of the entity model, with their TypeScript types. */
  entityClientFields?: string[];
  /** The types the entity model imports, by name. */
  entityClientImports?: Map<string, string>;
  /** The default values of the fields of the entity model. */
  entityClientFieldDefaultValues?: Record<string, string>;
  /** The enums the entity model imports, by name. */
  entityModelEnumImports?: Map<string, string>;
  /** The enums the entity update form imports, by name. */
  entityClientEnumImports?: Map<string, string>;
  /** The fields of the update form, the primary key the user gives or of the user management included, without the hidden fields and the ones the clients skip. */
  entityClientFormFields?: Field[];
  /** The fields of the list, without the primary key, the hidden fields, the ones hidden from the list and the ones the clients skip. */
  entityClientListFields?: Field[];
  /** Whether the header of the list filters the entity: a field or a relationship of the list has a header filter. */
  entityClientHeaderFilters?: boolean;
  /** The filters of the header of the list, of the fields then of the relationships. */
  entityClientHeaderFilterList?: ClientHeaderFilter[];
  tsSampleWithPartialData?: string;
  tsSampleWithRequiredData?: string;
  tsSampleWithFullData?: string;
  tsSampleWithNewData?: string;
  tsPrimaryKeySamples?: string[];

  entityAngularJSSuffix: string;
  /** The first field of each enum type the client imports, the enums the entity forms list the values of. */
  enumTypeFields?: Field[];
  /** The name of the TypeScript type of the entity in the REST API, written by client:rest-domain: the restDomainPrefix and its name. */
  restDomainTypeName?: string;
  /** The fields of the entity in the REST API, the content type of each blob included, written by client:rest-domain. */
  restDomainFields?: Field[];
  /** The properties a new entity sends otherwise in the REST API, written by client:rest-domain. */
  restDomainNewProperties?: { name: string; type: string }[];
};

export const mutateEntity = {
  __override__: false,
  entityAngularJSSuffix: data => {
    const entityAngularJSSuffix = data.entityAngularJSSuffix ?? data.angularJSSuffix ?? '';
    return entityAngularJSSuffix.startsWith('-') || !entityAngularJSSuffix ? entityAngularJSSuffix : `-${entityAngularJSSuffix}`;
  },
  entityTsName: data => upperFirst(data.entityNameCapitalized) + upperFirstCamelCase(data.entityAngularJSSuffix),
  entityFileName: data => kebabCase(data.entityNameCapitalized + upperFirst(data.entityAngularJSSuffix)),
  entityFolderName: data => `${normalizePathEnd(data.clientRootFolder)}${data.entityFileName}`,
  entityModelFileName: data => data.entityFolderName,
  entityPluralFileName: data => `${data.entityNamePluralizedAndSpinalCased}${data.entityAngularJSSuffix}`,
  entityServiceFileName: data => data.entityFileName,
  entityStateName: data => kebabCase(data.entityTsName),
  entityUrl: data => data.entityStateName,

  entityAngularName: data => data.entityTsName,
  entityAngularNamePlural: data => pluralize(data.entityAngularName, { force: true }),
  entityReactName: data => data.entityTsName,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Entity>, ClientAddedEntityProperties>;

export interface Entity<F extends Field = Field, R extends BaseApplicationRelationship = BaseApplicationRelationship>
  extends CommonEntity<F, R>, LanguagesEntity<F, R>, ClientAddedEntityProperties {}
