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
import { kebabCase, lowerFirst, pluralize, upperFirst } from '../../lib/utils/string-utils.ts';
import { upperFirstCamelCase } from '../../lib/utils/string.ts';
import type { Relationship as BaseApplicationRelationship } from '../base-application/types.d.ts';
import type { Entity as CommonEntity, Field as CommonField, Relationship as CommonRelationship } from '../common/types.ts';
import type { Entity as LanguagesEntity, Field as LanguagesField, Relationship as LanguagesRelationship } from '../languages/types.d.ts';

import { getTypescriptType } from './support/types-utils.ts';

// DerivedBooleanPropertiesOf<'fieldTsType', FieldTsType> &
type ClientAddedFieldProperties = {
  tsType: string;
  htmlInputType: string;
  hidden?: boolean;
  hideListView?: boolean;
  /** The TypeScript type of the JSON value of the field in the REST API, written by client:rest-domain. */
  restDomainType?: string;
  /** Whether the JSON value of the field in the REST API is null when the database has no value. */
  restDomainNullable?: boolean;
  /**
   * A Boolean the form doesn't require: three radio buttons, not informed (null), no and yes, instead of a checkbox.
   * The built-in fields, like the activated of the user, keep their checkbox, and so does one whose column is not nullable.
   */
  clientFormOptionalBoolean?: boolean;
  /**
   * The option a new record starts on, for a Boolean the form doesn't require: 'true' or 'false' by its default value,
   * given as a boolean or as its text, else 'null', not informed.
   */
  clientFormOptionalBooleanDefault?: 'null' | 'false' | 'true';
  /** The name of the TypeScript type of the enum of the field in the REST API, written by client:rest-domain. */
  restDomainEnumTypeName?: string;
  /**
   * The update form requires a value of the field: a required field but a boolean, which is false unchecked, and an id the
   * application does not generate.
   */
  clientFormRequired: boolean;
  /**
   * The update form validates the value: by the rules the backend validates and the ones of clientFormRequired, among them the
   * default pattern of an id the application does not generate.
   */
  clientFormValidate: boolean;
};

/** Derived once every generator prepared the field: the backend makes readonly the ones it fills, like the ones of an expression. */
type ClientAddedPreparedFieldProperties = {
  /**
   * How the update form keeps a readonly field, but the id, from being changed: 'readonly' for an input of text, a
   * number, a date or a time, 'disabled' for a checkbox, a select or a file, which ignore readonly.
   */
  clientFormReadOnly?: 'readonly' | 'disabled';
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
  clientFormOptionalBoolean: field =>
    field.fieldTypeBoolean &&
    !field.fieldValidationRequired &&
    (field as { nullable?: boolean }).nullable !== false &&
    !field.id &&
    !field.builtIn,
  clientFormOptionalBooleanDefault: field => {
    const { clientFormOptionalBoolean, defaultValue } = field as typeof field & { defaultValue?: unknown };
    if (!clientFormOptionalBoolean) {
      return undefined;
    }
    const value = String(defaultValue);
    return value === 'true' || value === 'false' ? value : 'null';
  },
  clientFormRequired: ({ fieldValidationRequired, fieldTypeBoolean, id, autoGenerate }) =>
    Boolean((fieldValidationRequired && !fieldTypeBoolean) || (id && !autoGenerate)),
  clientFormValidate: ({ fieldValidate, clientFormRequired }) => fieldValidate || clientFormRequired,

  // ...buildMutateDataForProperty('tsType', fieldTsTypes, { prefix: 'fieldTsType' }),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Field>, ClientAddedFieldProperties>;

export const mutatePreparedField = {
  __override__: false,
  clientFormReadOnly: field => {
    const { readonly, id, htmlInputType, clientConstantsAsValues } = field;
    if (!readonly || id) {
      return undefined;
    }
    return clientConstantsAsValues || ['checkbox', 'select', 'hidden'].includes(htmlInputType) ? 'disabled' : 'readonly';
  },
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Field>, ClientAddedPreparedFieldProperties>;

export type Field = CommonField & LanguagesField & ClientAddedFieldProperties & ClientAddedPreparedFieldProperties;

export interface Relationship extends CommonRelationship, LanguagesRelationship {
  propertyTsType?: string;
  /** The TypeScript type of the JSON value of the relationship in the REST API, written by client:rest-domain. */
  restDomainType?: string;
}

type ClientAddedEntityProperties = {
  entityFileName: string;
  entityFolderName: string;
  entityModelFileName: string;

  /** Generate only the model at client side for relationships. */
  entityClientModelOnly?: boolean;
  entityTsName: string;
  entityTsInstance: string;
  entityTsInstancePlural: string;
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
  entityTsInstance: data => (data.entityAngularJSSuffix ? lowerFirst(data.entityTsName) : data.entityInstance),
  entityFileName: data => kebabCase(data.entityNameCapitalized + upperFirst(data.entityAngularJSSuffix)),
  entityFolderName: data => `${normalizePathEnd(data.clientRootFolder)}${data.entityFileName}`,
  entityModelFileName: data => data.entityFolderName,
  entityStateName: data => kebabCase(data.entityTsName),
  entityUrl: data => data.entityStateName,

  entityAngularName: data => data.entityTsName,
  entityAngularNamePlural: data => pluralize(data.entityAngularName, { force: true }),
  entityTsInstancePlural: data => (data.entityAngularJSSuffix ? lowerFirst(data.entityAngularNamePlural) : data.entityInstancePlural),
  entityReactName: data => data.entityTsName,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Entity>, ClientAddedEntityProperties>;

export interface Entity<F extends Field = Field, R extends BaseApplicationRelationship = BaseApplicationRelationship>
  extends CommonEntity<F, R>, LanguagesEntity<F, R>, ClientAddedEntityProperties {}
