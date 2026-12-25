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

import type { DerivedBooleanPropertiesOf, DerivedProperty } from '../../lib/command/types.ts';
import { BlobTypes, type FieldType, fieldTypesValues } from '../../lib/jhipster/field-types.ts';
import { type ValidationType, validationTypes } from '../../lib/jhipster/index.ts';
import type { Entity as BaseEntity } from '../../lib/jhipster/types/entity.ts';
import type { Field as BaseField } from '../../lib/jhipster/types/field.ts';
import type { Relationship as BaseRelationship } from '../../lib/jhipster/types/relationship.ts';
import { buildMutateDataForProperty } from '../../lib/utils/derived-property.ts';
import type { MutateDataParam, MutateDataPropertiesWithRequiredProperties } from '../../lib/utils/object.ts';
import { camelCase, kebabCase, lowerFirst, pluralize, snakeCase, startCase, upperFirst } from '../../lib/utils/string-utils.ts';
import { formatDocAsApiDescription } from '../java/support/doc.ts';

import type { Enum } from './enums.ts';
import { restNumberLimit, ruleNumber } from './internal/number-limits.ts';
import { itemNameOf, pluralOf } from './internal/property-names.ts';
import { isFieldEnumType } from './internal/types/field-types.ts';
import type { FakerWithRandexp } from './support/faker.ts';

type Property = {
  /** The name given to a field or to a relationship with one entity, and the plural name of a relationship with a collection. */
  propertyName: string;
  /**
   * Names a variable with an item of the property, like the one of a loop or the one added to a collection: `tag` for `tags`.
   * It is not a property of the generated code: a reserved word has an underscore at the end, `class_` for `classes`.
   */
  propertyNameSingular: string;
  /** The plural of the name, always different from its singular: `jobs` for `job` and for `jobs`, `newses` for `news`. */
  propertyNamePlural: string;

  propertyNameCapitalized?: string;
  propertyApiDescription?: string;

  /** Left out of the API of the clients: a client has the property neither in its model nor in its screens. */
  skipClient?: boolean;
  skipServer?: boolean;
};

const mutateProperty = {
  propertyNameCapitalized: ({ propertyName }) => upperFirst(propertyName),
} as const satisfies MutateDataParam<Property>;

type BaseApplicationAddedFieldProperties = DerivedBooleanPropertiesOf<'fieldType', FieldType> &
  DerivedBooleanPropertiesOf<'fieldValidation', ValidationType> & {
    path?: string[];

    fieldNameCapitalized: string;
    fieldNameHumanized: string;
    fieldNameUnderscored: string;
    propertyTranslationKey?: string;

    fieldApiDescription: string | undefined;

    /** The enum of the field, prepared once for the fields using it. */
    enum?: Enum;
    enumFileName?: string;
    enumValues?: { name: string; value: string }[];

    // Validation
    /** The backend validates the value: not by `unique`, a constraint of the database, nor by the default pattern of an id. */
    fieldValidate?: boolean;
    unique?: boolean;
    maxlength?: number;

    /**
     * Faker template passed to `faker.helpers.fake()`.
     * @see https://fakerjs.dev/api/helpers.html#fake
     */
    fakerTemplate?: string;

    // Temporary fields for Faker
    uniqueValue?: any[];

    generateFakeDataFromPattern?: () => string | undefined;
    /** The pattern was not declared: it is the default one of an id the caller gives, which the clients validate. */
    fieldValidateRulesPatternDefault?: boolean;
    /** The pattern has a control character, which the `no-control-regex` rule of eslint refuses in a regular expression. */
    fieldValidationPatternControlCharacters?: boolean;

    generateFakeData?: (type?: 'csv' | 'cypress' | 'json-serializable' | 'ts', options?: FakeDataOptions) => any;

    transient?: boolean;
    id?: boolean;
    autoGenerate?: boolean;
    readonly?: boolean;
    /**
     * The REST API does not have the field (the `@RestHidden` annotation of the JDL): it gives it in no response, ignores a value sent,
     * and neither filters nor sorts by it. Only the code of the application writes it. The clients do not have it either.
     */
    restHidden?: boolean;
    /** The max length of the field is the default one: the field declares none. */
    defaultMaxlength?: boolean;
    /** The field holds a list of values (rendered as a multiple select / badges on clients). */
    collection?: boolean;
    /** Enum-like field whose values come from client constants instead of a generated enum and its translations. */
    clientConstantsAsValues?: boolean;
    sequenceGeneratorName?: string;

    // Blob
    fieldWithContentType?: boolean;
    contentTypeFieldName?: string;

    fieldTypeTimed?: boolean;

    blobContentTypeText?: boolean;
    blobContentTypeImage?: boolean;
    blobContentTypeAny?: boolean;

    fieldTypeBytes?: boolean;
    /** The field holds an integral number: an Integer or a Long. */
    fieldTypeIntegral?: boolean;
    /** The smallest value of the fake data of a number field: its min, else 0 without a max, else the smallest of its type. */
    fieldFakeDataMin?: number;
    /** The largest value of the fake data of a number field: its max, else 32767 without a min, else the largest of its type. */
    fieldFakeDataMax?: number;
    // Derived properties
    fieldTypeBinary?: boolean;

    /** @deprecated */
    fieldValidationMinLength: boolean;
    /** @deprecated */
    fieldValidationMaxLength: boolean;
    /** @deprecated */
    fieldValidationMinBytes: boolean;
    /** @deprecated */
    fieldValidationMaxBytes: boolean;

    relatedByOtherEntity?: boolean;

    enumInstance?: string;
    builtIn?: boolean;

    derivedPath?: string[];
  };

export type Field = Property &
  Omit<BaseField, 'fieldType'> &
  BaseApplicationAddedFieldProperties &
  (
    | {
        fieldType: string;
        fieldIsEnum: true;
      }
    | {
        fieldType: FieldType;
        fieldIsEnum: false;
      }
  );

/** How a field generates a value that must not repeat. */
export type FakeDataOptions = {
  /** The values already used, the generated one is added: `field.uniqueValue` by default. */
  uniqueValues?: unknown[];
  /** The value must not repeat, even if the field is not unique. */
  unique?: boolean;
};

/** The range of the fake data of a number field without a min nor a max. */
const FAKE_DATA_MIN = 0;
const FAKE_DATA_MAX = 32767;
/** The escape of a control character in a pattern, `\x00` to `\x1F` or `\u0000` to `\u001F`, as the `no-control-regex` rule of eslint reads it. */
const CONTROL_CHARACTER_ESCAPE = /\\(?:x[01][\da-f]|u00[01][\da-f]|u\{0*1?[\da-f]\})/i;

export const mutateField = {
  __override__: false,
  fieldIsEnum: data => isFieldEnumType(data),
  ...buildMutateDataForProperty('fieldType', Object.values(fieldTypesValues), { anyData: true }),
  fieldTypeBytes: ({ fieldTypeByte }) => fieldTypeByte,
  fieldTypeIntegral: ({ fieldTypeInteger, fieldTypeLong }) => fieldTypeInteger || fieldTypeLong,
  // A number field without a min nor a max takes a small range; with one of them, the other is the limit of its type.
  fieldFakeDataMin: field => {
    const limit = restNumberLimit(field);
    if (limit === undefined) return undefined;
    const min = ruleNumber(field.fieldValidateRulesMin);
    if (min !== undefined) return min;
    return field.fieldValidateRulesMax === undefined ? FAKE_DATA_MIN : -limit;
  },
  fieldFakeDataMax: field => {
    const limit = restNumberLimit(field);
    if (limit === undefined) return undefined;
    const max = ruleNumber(field.fieldValidateRulesMax);
    if (max !== undefined) return max;
    return field.fieldValidateRulesMin === undefined ? FAKE_DATA_MAX : limit;
  },
  ...buildMutateDataForProperty('fieldTypeBlobContent', Object.values(BlobTypes), { prefix: 'blobContentType' }),

  path: ({ fieldName }) => [fieldName],
  propertyName: ({ fieldName }) => fieldName,
  propertyNameSingular: ({ fieldName }) => itemNameOf(fieldName),
  propertyNamePlural: ({ fieldName }) => pluralOf(fieldName),
  ...mutateProperty,
  fieldApiDescription: ({ documentation }) => (documentation ? formatDocAsApiDescription(documentation) : undefined),
  propertyApiDescription: ({ fieldApiDescription }) => fieldApiDescription,

  fieldNameCapitalized: ({ fieldName }) => upperFirst(fieldName),
  fieldNameUnderscored: ({ fieldName }) => snakeCase(fieldName),
  fieldNameHumanized: ({ fieldName }) => startCase(fieldName),

  ...buildMutateDataForProperty('fieldValidateRules', Object.values(validationTypes), {
    prefix: 'fieldValidation',
    array: true,
    valCheck: (data, value) => data.fieldValidateRules?.includes(value) ?? false,
  }),
  fieldValidationMaxLength: ({ fieldValidationMaxlength }) => fieldValidationMaxlength,
  fieldValidationMinLength: ({ fieldValidationMinlength }) => fieldValidationMinlength,
  fieldValidationMinBytes: ({ fieldValidationMinbytes }) => fieldValidationMinbytes,
  fieldValidationMaxBytes: ({ fieldValidationMaxbytes }) => fieldValidationMaxbytes,
  fieldValidationPatternControlCharacters: ({ fieldValidationPattern, fieldValidateRulesPattern }) =>
    fieldValidationPattern &&
    fieldValidateRulesPattern !== undefined &&
    (CONTROL_CHARACTER_ESCAPE.test(fieldValidateRulesPattern) || [...fieldValidateRulesPattern].some(char => char.codePointAt(0)! < 0x20)),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Field>, BaseApplicationAddedFieldProperties>;

export type DerivedField<E extends Entity = Entity, F extends Field = Entity['fields'][number]> = F & {
  derived: true;
  derivedEntity: E;
};

type BaseApplicationAddedRelationshipProperties = DerivedBooleanPropertiesOf<
  'relationship',
  'LeftSide' | 'RightSide' | 'ManyToOne' | 'OneToMany' | 'OneToOne' | 'ManyToMany'
> &
  Property & {
    relationshipNameCapitalized: string;
    collection: boolean;

    /**
     * A persistable relationship means that the relationship will be updated in the database.
     */
    persistableRelationship?: boolean;

    id?: boolean;
    /** @deprecated */
    ownerSide?: boolean;
    relationshipEagerLoad?: boolean;
    relationshipRequired?: boolean;

    relationshipFieldName: string;
    relationshipFieldNamePlural: string;
    relationshipNamePlural: string;
    relationshipNameHumanized: string;

    relationshipIgnoreBackReference?: boolean;
    /** A back reference named after its entity and the relationship it is the other side of, not by the user. */
    backReferenceNameDerived?: boolean;
    /** The relationship is serialized as the other entity primary key (or a list of them) instead of the entity object. */
    relationshipSerializePrimaryKeyOnly?: boolean;

    relationshipValidate?: boolean;
    /** Normalized {@link BaseRelationship.relationshipValidateRules}. */
    relationshipValidateRules?: string[];
  };

/**
 * Represents a relationship with an otherRelationship.
 * Interface is used to allow `this` type in the otherRelationship.
 */
export interface Relationship extends BaseApplicationAddedRelationshipProperties, Omit<BaseRelationship, 'relationshipValidateRules'> {
  otherRelationship: this;
}

export const mutateRelationship = {
  __override__: false,
  ...buildMutateDataForProperty('relationshipSide', ['left', 'right'], { prefix: 'relationship', suffix: 'Side' }),
  ...buildMutateDataForProperty('relationshipType', ['one-to-one', 'one-to-many', 'many-to-one', 'many-to-many'], {
    prefix: 'relationship',
  }),
  collection: ({ relationshipType }) => relationshipType === 'one-to-many' || relationshipType === 'many-to-many',

  relationshipFieldName: ({ relationshipName }) => lowerFirst(relationshipName),
  propertyNameSingular: ({ relationshipFieldName }) => itemNameOf(relationshipFieldName),
  propertyNamePlural: ({ relationshipFieldName }) => pluralOf(relationshipFieldName),
  relationshipFieldNamePlural: ({ propertyNamePlural }) => propertyNamePlural,
  relationshipNamePlural: ({ relationshipName }) => pluralOf(relationshipName),
  relationshipNameCapitalized: ({ relationshipName }) => upperFirst(relationshipName),
  relationshipNameHumanized: ({ relationshipName }) => startCase(relationshipName),

  propertyName: ({ collection, relationshipFieldName, propertyNamePlural }) => (collection ? propertyNamePlural : relationshipFieldName),

  ...mutateProperty,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Relationship>, BaseApplicationAddedRelationshipProperties>;

/**
 * Represents a relationship with an otherEntity, where the relationship is extended with the other entity.
 * Utility type to workaround https://github.com/Microsoft/TypeScript/issues/24364.
 */
export type RelationshipWithEntity<R, E extends BaseEntity, F extends BaseField = Field> = R & {
  otherEntity: E;
  relatedField: Exclude<E['fields'], undefined>[number];
  otherEntityUser: boolean;

  derivedPrimaryKey?: {
    derivedFields: (F & {
      derived: boolean;
    })[];
  };
};

export const mutateRelationshipWithEntity = {
  __override__: false,
  otherEntityField: data => data.otherEntity?.defaultLabel ?? data.otherEntity?.primaryKey?.name,
  // let ownerSide true when type is 'many-to-one' for convenience.
  // means that this side should control the reference.
  ownerSide: data => data.otherEntity.embedded || data.relationshipManyToOne || (data.relationshipLeftSide && !data.relationshipOneToMany),
  persistableRelationship: ({ ownerSide }) => ownerSide!,
  otherEntityUser: ({ otherEntityName }) => otherEntityName.toLowerCase() === 'user',
} satisfies MutateDataParam<RelationshipWithEntity<Relationship, Entity>>;

/**
 * The JSON values a request body takes for a field type: a number, a number or its text (Long and BigDecimal, which a
 * double cannot always hold, as RFC 7493 tells), a boolean, a UUID text or any other text. A value of another JSON type is refused.
 */
export type JsonType = 'number' | 'number-or-text' | 'boolean' | 'uuid' | 'text';

/** A flag for each JSON type, `jsonTypeNumberOrText`. */
export type JsonTypeProperties = { [K in JsonType as DerivedProperty<'jsonType', K>]: boolean };

export type PrimaryKey<F extends Field = Field> = {
  name: string;
  nameCapitalized: string;
  /**
   * Name of the Consumer (Setter) method to use to set the property.
   */
  propertyConsumerName?: string;
  /**
   * Name of the Supplier (Getter) method to use to initialize the property.
   */
  propertySupplierName?: string;
  fields: F[];
  relationships: RelationshipWithEntity<Relationship, Entity, F>[];

  type: FieldType;
  composite: boolean;
  derived: boolean;
  javaValueGenerator?: string;
  javaBuildSpecification?: string;

  /** The value of the first field of the primary key of each sample value, the key itself when it has a single field. */
  tsSampleValues?: (string | number)[];
  /** The properties of the primary key of the first two sample values, as a TypeScript object literal like `{ orderId: 123, lineCode: 'ABC' }`. */
  tsSampleParams?: string[];
  /** The properties of the primary key of the first two sample values, as the properties of a TypeScript object literal like `orderId: 123, lineCode: 'ABC'`. */
  tsSampleProperties?: string[];
  /** The identifier of the first two sample values in the client, as a TypeScript string literal like `'123/ABC'`. */
  tsSampleIdentifiers?: string[];
  javaSampleValues?: string[];

  hasUUID?: boolean;
  hasLong?: boolean;
  hasInteger?: boolean;
  typeUUID?: boolean;
  typeString?: boolean;
  typeLong?: boolean;
  typeInteger?: boolean;
  /** @deprecated replace with technology-specific implementation */
  typeNumeric?: boolean;
  /** The JSON values a request body takes for the id, of the entity and of a relationship to it, set by the common generator; none for a composite id. */
  jsonType?: JsonType;
} & Partial<JsonTypeProperties> & {
    derivedFields?: (F & {
      derived: boolean;
    })[];
    ownFields?: F[];

    tsType?: string;
    autoGenerate?: boolean;
    /** @deprecated */
    ids: any[];
  };

type BaseApplicationAddedEntityProperties = {
  clientRootFolder: string;
  /**
   * The name of the entity in the alerts of its REST resource, which the client translates as
   * `<frontendAppName>.<entityAlertName>.created`: the same for every backend.
   */
  entityAlertName: string;
  /**
   * The authorities writing the entity, separated by commas: ROLE_USER when it declares none (ROLE_ADMIN for an entity of
   * the administration), none when it declares an empty one, an authenticated user being enough.
   */
  entityAuthority?: string;
  /**
   * The entity declares no writing authority, `entityAuthority` being ROLE_USER, its default: ROLE_USER does not read an
   * entity that declares the authorities reading it. Not for an entity of the administration, whose ROLE_ADMIN default
   * reads it.
   */
  entityAuthorityFromDefault?: boolean;
  /** The authorities reading the entity besides the writing ones, separated by commas: none when it declares an empty one. */
  entityReadAuthority?: string;
  /**
   * The field the relationships with the entity show when they tell none, by the annotation `@DefaultLabel(name)`. They show its id
   * without one.
   */
  defaultLabel?: string;

  builtIn?: boolean;
  /** The server properties of the entity are fixed by its templates: the fields and relationships added to it are ignored at the backend. */
  fixedServerProperties?: boolean;
  /** The entity has no database changelog. */
  skipDbChangelog?: boolean;
  builtInUser?: boolean;
  builtInUserManagement?: boolean;
  builtInAuthority?: boolean;
  adminEntity?: boolean;
  hasCyclicRequiredRelationship?: boolean;

  entityNameCapitalized: string;
  /** The name of the entity class, as the generators of every backend and client name it. */
  entityClass: string;
  entityNameKebabCase: string;
  entityNamePlural: string;
  entityNamePluralizedAndSpinalCased: string;
  entityInstancePlural: string;
  entityInstance: string;

  entityNameHumanized: string;
  entityNamePluralHumanized: string;

  resetFakerSeed?(suffix?: string): void;
  generateFakeData?: (type?: 'csv' | 'cypress' | 'json-serializable' | 'ts') => any;
  faker?: FakerWithRandexp;

  anyFieldIsBigDecimal?: boolean;
  /**
   * Any file is of type Bytes or ByteBuffer
   */
  anyFieldIsBlobDerived?: boolean;
  /**
   * Any field is of type ZonedDateTime, Instant or LocalDate
   */
  anyFieldIsDateDerived?: boolean;
  anyFieldIsDuration?: boolean;
  anyFieldIsInstant?: boolean;
  anyFieldIsLocalDate?: boolean;
  anyFieldIsLocalTime?: boolean;
  /**
   * Any field is of type ZonedDateTime or Instant
   */
  anyFieldIsTimeDerived?: boolean;
  anyFieldIsUUID?: boolean;
  anyFieldIsZonedDateTime?: boolean;

  anyFieldHasDocumentation?: boolean;
  anyFieldHasImageContentType?: boolean;
  anyFieldHasTextContentType?: boolean;
  /**
   * Any field has image or any contentType
   */
  anyFieldHasFileBasedContentType?: boolean;

  /** The relationships required to create the entity: required, or part of its id. */
  requiredRelationships?: RelationshipWithEntity<Relationship, Entity>[];
  /**
   * Any relationship is required or id
   */
  anyRelationshipIsRequired?: boolean;
  hasRelationshipWithBuiltInUser?: boolean;

  /** Properties from application required for entities published through gateways */
  useMicroserviceJson?: boolean;
  microserviceAppName?: string;
  applicationType?: string;
  microfrontend?: boolean;
  skipUiGrouping?: boolean;
};

/**
 * Represents an entity with its relationships, where the relationships are extended with the other entity.
 * Interface is used to allow `this` type in the relationships.
 */
export interface Entity<F extends Field = Field, R extends Relationship = Relationship>
  extends BaseApplicationAddedEntityProperties, Omit<Required<BaseEntity<F>>, 'relationships'> {
  relationships: RelationshipWithEntity<R, this, F>[];
  otherRelationships: R[];

  primaryKey?: PrimaryKey<F>;

  changelogDateForRecent: Date;
}

export const mutateEntity = {
  __override__: false,
  clientRootFolder: '',
  entityNameCapitalized: ({ name }) => upperFirst(name),
  entityClass: ({ entityNameCapitalized }) => upperFirst(entityNameCapitalized),
  entityNameKebabCase: ({ name }) => kebabCase(name),
  entityNamePlural: ({ name }) => pluralize(name, { force: true }),
  entityNamePluralizedAndSpinalCased: ({ name }) => kebabCase(pluralize(name, { force: false })),
  entityInstance: ({ name }) => lowerFirst(name),
  entityInstancePlural: ({ entityNamePlural }) => lowerFirst(entityNamePlural),
  entityAuthorityFromDefault: ({ entityAuthority, adminEntity }) => entityAuthority === undefined && !adminEntity,
  entityAuthority: ({ adminEntity }) => (adminEntity ? 'ROLE_ADMIN' : 'ROLE_USER'),
  entityAlertName: ({ clientRootFolder, skipUiGrouping, entityClass, entityInstance }) =>
    clientRootFolder && !skipUiGrouping ? camelCase(`${clientRootFolder}${entityClass}`) : entityInstance,

  entityNameHumanized: ({ entityNameCapitalized }) => startCase(entityNameCapitalized),
  entityNamePluralHumanized: ({ entityNameHumanized }) => pluralize(entityNameHumanized, { force: false }),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Entity>, BaseApplicationAddedEntityProperties>;
