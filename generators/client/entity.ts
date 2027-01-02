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

import { CommonDBTypes } from '../../lib/jhipster/field-types.ts';
import type { MutateDataParam, MutateDataPropertiesWithRequiredProperties } from '../../lib/utils/object.ts';
import { normalizePathEnd } from '../../lib/utils/path.ts';
import { kebabCase, pluralize, upperFirst } from '../../lib/utils/string-utils.ts';
import { upperFirstCamelCase } from '../../lib/utils/string.ts';
import type {
  Entity as BaseApplicationEntity,
  Relationship as BaseApplicationRelationship,
  RelationshipWithEntity,
} from '../base-application/types.d.ts';
import { getJsonType } from '../common/internal/json-type.ts';
import type { Entity as CommonEntity, Field as CommonField, Relationship as CommonRelationship } from '../common/types.ts';
import type { Entity as LanguagesEntity, Field as LanguagesField, Relationship as LanguagesRelationship } from '../languages/types.d.ts';

import { getTypescriptType } from './support/types-utils.ts';

// DerivedBooleanPropertiesOf<'fieldTsType', FieldTsType> &
type ClientAddedFieldProperties = {
  tsType: string;
  htmlInputType: string;
  /** The web clients leave the field out of the list, the details and the form. The REST API has it. */
  clientHidden?: boolean;
  /** @deprecated use clientHidden */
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
  /**
   * The TypeScript value of the default value of the field, as the JSON of the REST API has it: a new record starts with it.
   * The dates, the times, the durations and the enums are texts.
   */
  clientDefaultValue?: string;
  /** The TypeScript value of the moment the record is created, for a default value the database computes like `now()`. */
  clientDefaultValueNow?: string;
  /** The TypeScript value a new record starts with: `clientDefaultValueNow`, or else `clientDefaultValue`. */
  clientInitialValue?: string;
  /** The name of the TypeScript type of the enum of the field in the REST API, written by client:rest-domain. */
  restDomainEnumTypeName?: string;
  /**
   * The update form requires a value of the field: a required field but a boolean, which is false unchecked, and a readonly one,
   * which the form does not change, and an id the application does not generate.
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

const toSingleQuotedText = (text: string): string =>
  `'${text
    .replaceAll('\\', String.raw`\\`)
    .replaceAll("'", String.raw`\'`)
    .replaceAll('\r', String.raw`\r`)
    .replaceAll('\n', String.raw`\n`)}'`;

/** The functions of the databases giving the current moment. */
const currentMomentFunction =
  /^(?:now|current_timestamp|current_date|current_time|localtimestamp|localtime|sysdate|systimestamp|getdate|sysdatetime)(?:\(\d*\))?$/i;

/** The current moment as the JSON of the REST API has it, by field type. */
const currentMoments: Record<string, string> = {
  [CommonDBTypes.INSTANT]: 'new Date().toISOString()',
  [CommonDBTypes.ZONED_DATE_TIME]: 'new Date().toISOString()',
  [CommonDBTypes.LOCAL_DATE]: "dayjs().format('YYYY-MM-DD')",
  [CommonDBTypes.LOCAL_TIME]: 'new Date().toTimeString().slice(0, 8)',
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
  clientDefaultValueNow: field => {
    const { defaultValueComputed, collection } = field as typeof field & { defaultValueComputed?: unknown };
    return !collection && currentMomentFunction.test(String(defaultValueComputed)) ? currentMoments[field.fieldType] : undefined;
  },
  clientDefaultValue: field => {
    // A blueprint may give the value of the clients in fieldTsDefaultValue, the former name of this property.
    const { collection, defaultValue, fieldTsDefaultValue } = field as typeof field & {
      defaultValue?: unknown;
      fieldTsDefaultValue?: unknown;
    };
    const value = fieldTsDefaultValue ?? defaultValue;
    if (value === undefined || value === null || collection) {
      return undefined;
    }
    return ['text', 'uuid'].includes(getJsonType(field.fieldType)) ? toSingleQuotedText(String(value)) : String(value);
  },
  clientInitialValue: ({ clientDefaultValueNow, clientDefaultValue }) => clientDefaultValueNow ?? clientDefaultValue,
  clientFormRequired: ({ fieldValidationRequired, fieldTypeBoolean, id, autoGenerate, readonly }) =>
    Boolean((fieldValidationRequired && !fieldTypeBoolean && !readonly) || (id && !autoGenerate)),
  clientFormValidate: ({ fieldValidate, clientFormRequired, readonly, id }) =>
    (fieldValidate && (!readonly || Boolean(id))) || clientFormRequired,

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

type ClientAddedPreparedRelationshipProperties = {
  /**
   * The parameter of the REST API listing the entities not assigned yet in a bidirectional one-to-one relationship, the ones
   * its form chooses from: another one already has its record, which a unique constraint refuses to share.
   */
  clientUniqueOptionsFilter?: { name: string; value: string };
};

export const mutatePreparedRelationship = {
  __override__: false,
  clientUniqueOptionsFilter: relationship => {
    const { relationshipOneToOne, persistableRelationship, otherRelationship, otherEntityRelationshipName, otherEntity } =
      relationship as RelationshipWithEntity<Relationship, BaseApplicationEntity>;
    // The list of the users has no filter.
    if (!relationshipOneToOne || !persistableRelationship || !otherRelationship || otherEntity.embedded || otherEntity.builtInUser) {
      return undefined;
    }
    return otherEntity.jpaMetamodelFiltering ?
        { name: `${otherEntityRelationshipName}Id.specified`, value: 'false' }
      : { name: 'filter', value: `${otherEntityRelationshipName!.toLowerCase()}-is-null` };
  },
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Relationship>, ClientAddedPreparedRelationshipProperties>;

export interface Relationship extends CommonRelationship, LanguagesRelationship, ClientAddedPreparedRelationshipProperties {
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
  /** The fields the backend does not store, which the full data leaves out; undefined without them. */
  tsSampleWithTransientData?: string;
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
  entityStateName: data => kebabCase(data.entityTsName),
  entityUrl: data => data.entityStateName,

  entityAngularName: data => data.entityTsName,
  entityAngularNamePlural: data => pluralize(data.entityAngularName, { force: true }),
  entityReactName: data => data.entityTsName,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Entity>, ClientAddedEntityProperties>;

export interface Entity<F extends Field = Field, R extends BaseApplicationRelationship = BaseApplicationRelationship>
  extends CommonEntity<F, R>, LanguagesEntity<F, R>, ClientAddedEntityProperties {}
