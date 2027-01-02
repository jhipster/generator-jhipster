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
import defaults from 'lodash-es/defaults.js';

import { fieldTypesValues } from '../../../lib/jhipster/field-types.ts';
import { fieldTypes, validations } from '../../../lib/jhipster/index.ts';
import { parseEnumValue, splitEnumValues } from '../../../lib/utils/enum-values.ts';
import { type MutateDataParam, mutateData, mutateDefaults, overrideMutateDataProperty } from '../../../lib/utils/index.ts';
import { kebabCase, lowerFirst } from '../../../lib/utils/string-utils.ts';
import type CoreGenerator from '../../base-core/generator.ts';
import { type FakeDataOptions, mutateField } from '../entity.ts';
import type { DatabaseProperty } from '../generators/database-bootstrap/types.d.ts';
import {
  type FieldDomainValue,
  checkFakerTemplate,
  fileBlobFakeData,
  formatFakeData,
  getFieldFakeDataDecimalRange,
  getFieldFakeDataDomain,
  isFakeDataOfFieldType,
  toFakeDataOfFieldType,
} from '../internal/fake-data.ts';
import type { Entity as BaseApplicationEntity, Field as BaseApplicationField } from '../types.ts';

import type { FakerWithRandexp } from './faker.ts';

const { BlobTypes, CommonDBTypes, RelationalOnlyDBTypes } = fieldTypes;
const {
  Validations: { MINLENGTH, MAXLENGTH, PATTERN, REQUIRED, UNIQUE },
} = validations;

const { TEXT } = BlobTypes;
const { BOOLEAN, BIG_DECIMAL, DOUBLE, DURATION, FLOAT, INSTANT, INTEGER, LOCAL_DATE, LONG, STRING, UUID, ZONED_DATE_TIME, LOCAL_TIME } =
  CommonDBTypes;
const { BYTES, BYTE_BUFFER } = RelationalOnlyDBTypes;

/**
 * The default pattern of a String id the caller gives: a segment of a path, not empty, not `.` nor `..`, without `/`, `\`, `%`,
 * `;` nor control characters. Without lookaround and with the backslash as `\x5C`, for the regular expressions of every language.
 */
export const ID_PATH_SEGMENT_PATTERN = String.raw`^(?:\.*[^./\x5C%;\x00-\x1F\x7F-\x9F][^/\x5C%;\x00-\x1F\x7F-\x9F]*|\.{3,})$`;

/**
 * The values of the default pattern drawn for the fake data: the characters a url reserves between letters and digits. The
 * first eight tell the ids apart in a database that compares them without case nor trailing spaces, and keep out the ids of
 * dots only.
 */
const ID_FAKE_DATA_PATTERN = String.raw`^[a-z0-9]{8}[^/\x5C%;\x00-\x1F\x7F-\x9F]{0,4}[a-z0-9]$`;
const ID_FAKE_DATA_LENGTH = 13;

/** The validations of a field without the default pattern of its id, for a field that copies the id of another entity. */
export const withoutDefaultIdPattern = (field: BaseApplicationField): Partial<BaseApplicationField> => {
  if (!field.fieldValidateRulesPatternDefault) return {};
  const fieldValidateRules = field.fieldValidateRules!.filter(rule => rule !== PATTERN);
  const fieldValidate = fieldValidateRules.some(rule => rule !== UNIQUE);
  return {
    fieldValidateRules,
    fieldValidateRulesPattern: undefined,
    fieldValidateRulesPatternDefault: undefined,
    fieldValidationPattern: false,
    fieldValidationPatternControlCharacters: false,
    fieldValidate,
  };
};

/** The validations of a field without the required one, for a field filled after the validation. */
export const withoutRequired = (field: Pick<BaseApplicationField, 'fieldValidateRules'>): Partial<BaseApplicationField> => {
  const fieldValidateRules = field.fieldValidateRules?.filter(rule => rule !== REQUIRED);
  return {
    fieldValidateRules,
    fieldValidationRequired: false,
    fieldValidate: Boolean(fieldValidateRules?.some(rule => rule !== UNIQUE)),
  };
};

/** The validations of a field with the required one. */
export const withRequired = ({
  fieldValidateRules = [],
}: Pick<BaseApplicationField, 'fieldValidateRules'>): Partial<BaseApplicationField> => ({
  fieldValidateRules: fieldValidateRules.includes(REQUIRED) ? fieldValidateRules : [REQUIRED, ...fieldValidateRules],
  fieldValidationRequired: true,
  fieldValidate: true,
});

const FAKE_TEMPLATE_BY_COLUMN_NAME = new Map([
  ['first_name', 'person.firstName'],
  ['last_name', 'person.lastName'],
  ['job_title', 'person.jobTitle'],
  ['telephone', 'phone.number'],
  ['phone', 'phone.number'],
  ['zip_code', 'location.zipCode'],
  ['post_code', 'location.zipCode'],
  ['city', 'location.city'],
  ['street_name', 'location.street'],
  ['street', 'location.street'],
  ['country', 'location.country'],
  ['country_code', 'location.countryCode'],
  ['color', 'color.human'],
  ['account', 'finance.account'],
  ['account_name', 'finance.accountName'],
  ['currency_code', 'finance.currencyCode'],
  ['currency_name', 'finance.currencyName'],
  ['currency_symbol', 'finance.currencySymbol'],
  ['iban', 'finance.iban'],
  ['bic', 'finance.bic'],
  ['email', 'internet.email'],
  ['url', 'internet.url'],
]);

const fakeStringTemplateForFieldName = (columnName: string) => `{{${FAKE_TEMPLATE_BY_COLUMN_NAME.get(columnName) ?? 'word.words'}}}`;

/** The fields whose faker template was told to give a value not of their type, warned once. */
const fieldsWithInvalidFakerTemplate = new WeakSet<BaseApplicationField>();

/** The fields whose pattern was told to give no value within their length, warned once. */
const fieldsWithPatternOutOfLength = new WeakSet<BaseApplicationField>();

/**
 * @returns fake value
 */
/** Draws of a unique value of a domain that cannot be listed, like a pattern. */
const MAX_UNIQUE_ATTEMPTS = 100;

/** The day before the first one of some days, as `YYYY-MM-DD`. */
const getDayBefore = (days: string[]): string => {
  const date = new Date(days.toSorted()[0]);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().split('T')[0];
};

function generateFakeDataForField(
  this: CoreGenerator,
  field: BaseApplicationField,
  faker: FakerWithRandexp,
  changelogDate: Date,
  domainValue?: FieldDomainValue,
  recentDays = 1,
) {
  let originalData: string | number | boolean | Date | undefined;
  let data: string | number | boolean | Date | undefined;
  // A min and a max may be decimals, read where they are used: only the lengths are whole numbers.
  for (const prop of ['fieldValidateRulesMaxlength', 'fieldValidateRulesMinlength'] as const) {
    if (prop in field && typeof field[prop] === 'string') {
      try {
        field[prop] = Number.parseInt(field[prop], 10);
      } catch {
        throw new Error(`Error parsing ${prop} for field ${field.fieldName}`);
      }
    }
  }

  // An id whose length leaves out the ids drawn from the default pattern takes a UUID, cut or completed to its length.
  const idOfOtherLength =
    field.fieldValidateRulesPatternDefault &&
    ((field.fieldValidateRulesMinlength ?? 0) > ID_FAKE_DATA_LENGTH ||
      (field.fieldValidateRulesMaxlength ?? ID_FAKE_DATA_LENGTH) < ID_FAKE_DATA_LENGTH);

  // The text of a faker template is a value of the field when the template gives values of its type, like UUIDs for a UUID
  // field: else the field takes the values of its type.
  const templateCheck = checkFakerTemplate(field);
  if (templateCheck && !templateCheck.ofFieldType && !fieldsWithInvalidFakerTemplate.has(field)) {
    fieldsWithInvalidFakerTemplate.add(field);
    this.log.warn(
      `The faker template ${field.fakerTemplate} of the field ${field.fieldName} gives '${templateCheck.value}', which is not a value of the type ${field.fieldType}: its fake data takes values of that type instead.`,
    );
  }
  const templateData = templateCheck?.ofFieldType ? faker.helpers.fake(field.fakerTemplate!) : undefined;
  // A template of the type may still give a text of another type, like a number out of a pattern.
  const templateDataOfFieldType = templateData !== undefined && isFakeDataOfFieldType(field, templateData);
  if (templateDataOfFieldType) {
    originalData = toFakeDataOfFieldType(field, templateData);
    data = originalData;
  } else if (field.fieldValidateRules?.includes('pattern') && !idOfOtherLength) {
    originalData = field.generateFakeDataFromPattern!();
    if (!originalData) {
      return {};
    }
    data = originalData;
    if (data.length === 0) {
      this.log.warn(`Generated value for pattern ${field.fieldValidateRulesPattern} is not valid.`);
      data = undefined;
    }
  } else if (domainValue !== undefined) {
    data = domainValue;
  } else if (field.fieldIsEnum) {
    if (field.enumValues?.length) {
      const { enumValues } = field;
      data = enumValues[faker.number.int(enumValues.length - 1)].name;
    } else {
      this.log.warn(`Enum ${field.fieldType} is not valid`);
      data = undefined;
    }
  } else if (field.fieldType === DURATION) {
    data = `PT${faker.number.int({ min: 1, max: 59 })}M`;

    // eslint-disable-next-line no-template-curly-in-string
  } else if ([FLOAT, '${floatType}', DOUBLE, BIG_DECIMAL].includes(field.fieldType)) {
    const { decimals, min, max } = getFieldFakeDataDecimalRange(field);
    // Drawn from zero: Faker adds the min to a fraction, which the precision of a large min rounds up, out of the range.
    data = (min + faker.number.int(max - min)) / 10 ** decimals;
  } else if (([INTEGER, LONG] as string[]).includes(field.fieldType)) {
    data = faker.number.int({
      max: field.fieldFakeDataMax,
      min: field.fieldFakeDataMin,
    });
  } else if (([INSTANT, ZONED_DATE_TIME, LOCAL_DATE, LOCAL_TIME] as string[]).includes(field.fieldType)) {
    // Iso: YYYY-MM-DDTHH:mm:ss.sssZ
    const date = faker.date.recent({ days: recentDays, refDate: changelogDate });
    originalData = date.toISOString();
    if (field.fieldType === LOCAL_DATE) {
      data = originalData.split('T')[0];
    } else if (field.fieldType === LOCAL_TIME) {
      // time without seconds by default
      const timeWithoutMilliseconds = originalData.split('T')[1].split('.')[0];
      // default time input fields are set to support HH:mm. Some databases require :00 during loading of fake data to detect the datatype.
      data = `${timeWithoutMilliseconds.slice(0, timeWithoutMilliseconds.lastIndexOf(':'))}:00`;
    } else {
      // A date and time at the minute, as an input of type datetime-local takes it.
      date.setUTCSeconds(0, 0);
      data = date;
    }
  } else if (field.fieldTypeBinary && field.fieldTypeBlobContent !== TEXT) {
    data = fileBlobFakeData(field);
  } else if (field.fieldTypeBinary && field.fieldTypeBlobContent === TEXT) {
    data = '../fake-data/blob/hipster.txt';
  } else if (field.fieldType === STRING && field.id && (field.fieldValidateRulesMaxlength ?? ID_FAKE_DATA_LENGTH) < 2) {
    // A one-character id cut from a UUID has 16 values only, fewer than a batch of samples: the lowercase letters and digits
    // give 36, still told apart by a database that compares them without case.
    data = faker.string.alphanumeric({ length: 1, casing: 'lower' });
  } else if (field.fieldType === STRING) {
    data = field.id ? faker.string.uuid() : faker.helpers.fake(fakeStringTemplateForFieldName((field as DatabaseProperty).columnName!));
  } else if (field.fieldType === UUID) {
    data = faker.string.uuid();
  } else if (field.fieldType === BOOLEAN) {
    data = faker.datatype.boolean();
  } else {
    this.log.warn(`Fake data for field ${field.fieldType} is not supported`);
  }
  if (field.fieldType === BYTES) {
    data = Buffer.from(data as string).toString('base64');
  }

  // Validation rules
  if (data !== undefined && field.fieldValidate && field.fieldValidateRules) {
    const { fieldValidateRulesMinlength = 0, fieldValidateRulesMaxlength } = field;
    // manage String max length
    if (field.fieldValidateRules.includes(MAXLENGTH) && fieldValidateRulesMaxlength !== undefined) {
      if (typeof data === 'string') {
        const maxlength = field.fieldValidateRulesMaxlength;
        data = data.slice(0, maxlength);
      } else {
        this.log.error(`Error at field ${field.fieldName}: maxLength validation rule is only supported for string fields.`);
      }
    }

    // manage String min length
    if (field.fieldValidateRules.includes(MINLENGTH) && fieldValidateRulesMinlength !== undefined) {
      if (typeof data === 'string') {
        data = data.length > fieldValidateRulesMinlength ? data : data + 'X'.repeat(fieldValidateRulesMinlength - data.length);
      } else {
        this.log.error(`Error at field ${field.fieldName}: minLength validation rule is only supported for string fields.`);
      }
    }

    // test if generated data is still compatible with the regexp as we potentially modify it with min/maxLength
    if (field.fieldValidateRules.includes(PATTERN)) {
      if (typeof data === 'string') {
        if (!new RegExp(`^${field.fieldValidateRulesPattern}$`).test(data)) {
          data = undefined;
        }
      } else {
        this.log.error(`Error at field ${field.fieldName}: pattern validation rule is only supported for string fields.`);
      }
    }
  }

  // The value as it is written, to tell if it repeats: a max length or a date without its time can make two values equal.
  const uniqueData = data instanceof Date ? data.toISOString() : data;

  return { data, uniqueData };
}

/** The max length of a string that declares none: the length of the column a relational database stores it in. */
const DEFAULT_STRING_MAX_LENGTH = 255;

/**
 * A string that declares no max length takes the default one, whatever the database: every string a request sends is
 * validated by a length, and a longer value is refused by the validation instead of by a relational database. A transient
 * field is not stored, a column type of its own tells its length, and a value the application writes is not validated: a
 * read-only field, like the id of the built-in user, or a generated one, like the id of an entity that declares none. A
 * field of a MapStruct expression is both, which java:bootstrap and spring-boot:bootstrap only set later. A min length over
 * the default max length leaves no value to accept.
 * Applied before `mutateField`, which derives the validation of the field from its rules, and apart from it: the rule is
 * added to the ones the field declares, while `mutateField` overrides nothing.
 */
const mutateFieldDefaultMaxlength = {
  __override__: false,
  defaultMaxlength: field =>
    field.fieldType === 'String' &&
    !field.transient &&
    !field.readonly &&
    !field.autoGenerate &&
    !(field as { mapstructExpression?: string }).mapstructExpression &&
    (field as { columnType?: string }).columnType === undefined &&
    !(Number(field.fieldValidateRulesMinlength) > DEFAULT_STRING_MAX_LENGTH) &&
    field.fieldValidateRulesMaxlength === undefined &&
    !field.fieldValidateRules?.includes('maxlength'),
  fieldValidateRulesMaxlength: ({ defaultMaxlength }) => (defaultMaxlength === true ? DEFAULT_STRING_MAX_LENGTH : undefined),
  // The rule is added to the ones the field declares.
  fieldValidateRules: overrideMutateDataProperty(({ defaultMaxlength, fieldValidateRules }) =>
    defaultMaxlength === true && !fieldValidateRules?.includes('maxlength') ?
      [...(fieldValidateRules ?? []), 'maxlength']
    : fieldValidateRules,
  ),
} as const satisfies MutateDataParam<BaseApplicationField>;

export function prepareCommonFieldForTemplates(
  entityWithConfig: BaseApplicationEntity,
  field: BaseApplicationField,
  generator: CoreGenerator,
): BaseApplicationField {
  // The id of the built-in user comes from the authentication, not from a request creating it.
  if (
    field.id &&
    !field.autoGenerate &&
    !entityWithConfig.builtInUser &&
    field.fieldType === STRING &&
    !field.fieldValidateRules?.includes(PATTERN)
  ) {
    field.fieldValidateRules = [...(field.fieldValidateRules ?? []), PATTERN];
    field.fieldValidateRulesPattern = ID_PATH_SEGMENT_PATTERN;
    field.fieldValidateRulesPatternDefault = true;
  }
  mutateData(field, mutateFieldDefaultMaxlength, mutateField);

  defaults(field, {
    entity: entityWithConfig,
  });
  const { fieldType } = field;

  if (field.fieldIsEnum) {
    if ((Object.values(fieldTypesValues) as string[]).includes(fieldType)) {
      throw new Error(`Field type '${fieldType}' is a reserved keyword and can't be used as an enum name.`);
    }
    // The enum of the application, prepared once for the fields using it; a field prepared alone has none.
    const { enum: fieldEnum } = field;
    mutateDefaults(field, {
      enumFileName: () => fieldEnum?.enumFileName ?? kebabCase(field.fieldType),
      enumInstance: () => fieldEnum?.enumInstance ?? lowerFirst(field.fieldType),
      enumValues: () => fieldEnum?.enumValues ?? getEnumValuesWithCustomValues(field.fieldValues!),
    });
  }

  field.fieldWithContentType = (fieldType === BYTES || fieldType === BYTE_BUFFER) && field.fieldTypeBlobContent !== TEXT;
  if (field.fieldWithContentType) {
    field.contentTypeFieldName = `${field.fieldName}ContentType`;
  }

  // unique is a constraint of the database, not a validation of the value, and the default pattern of an id is for the
  // clients: the backend checks that the id it is given is a segment of its url.
  field.fieldValidate =
    Array.isArray(field.fieldValidateRules) &&
    field.fieldValidateRules.some(rule => rule !== UNIQUE && !(rule === PATTERN && field.fieldValidateRulesPatternDefault));
  defaults(field, {
    nullable: !(field.fieldValidate && field.fieldValidateRules!.includes(REQUIRED)),
  });
  field.unique = field.fieldValidateRules?.includes(UNIQUE) ?? false;
  if (field.fieldValidate && field.fieldValidateRules!.includes(MAXLENGTH)) {
    field.maxlength = field.fieldValidateRulesMaxlength || 255;
  }

  const faker = entityWithConfig.faker!;
  field.generateFakeDataFromPattern = () => {
    // check if regex is valid. If not, issue warning and we skip fake data generation.
    try {
      new RegExp(field.fieldValidateRulesPattern!);
    } catch {
      generator.log.warn(`${field.fieldName} pattern is not valid: ${field.fieldValidateRulesPattern}. Skipping generating fake data. `);
      return undefined;
    }
    // The value is generated within the minlength and the maxlength, or 255, the length of its column, without one:
    // completing or cutting it would break the pattern.
    const rules = field.fieldValidateRules ?? [];
    const min = rules.includes(MINLENGTH) ? Number.parseInt(String(field.fieldValidateRulesMinlength), 10) || 0 : 0;
    const max = rules.includes(MAXLENGTH) ? Number.parseInt(String(field.fieldValidateRulesMaxlength), 10) || 255 : 255;
    const re = faker.createRandexp(field.fieldValidateRulesPatternDefault ? ID_FAKE_DATA_PATTERN : field.fieldValidateRulesPattern!);
    if (!re) {
      generator.log.warn(`Error creating generator for pattern ${field.fieldValidateRulesPattern}`);
      return undefined;
    }
    // Patterns accepting an empty value (`*`, `?`, ...) may generate one, and a back reference out of the sequence of its
    // group is not measured: retry a few times to get a usable value.
    const outOfLength = (value: string) => value.length === 0 || value.length < min || value.length > max;
    let value = re.gen({ min, max });
    for (let attempt = 0; outOfLength(value) && attempt < 20; attempt++) {
      value = re.gen({ min, max });
    }
    if (value.length > 0 && outOfLength(value) && !fieldsWithPatternOutOfLength.has(field)) {
      fieldsWithPatternOutOfLength.add(field);
      generator.log.warn(
        `The pattern ${field.fieldValidateRulesPattern} of the field ${field.fieldName} gives no value of ${min} to ${max} characters (its minlength, and its maxlength or the 255 characters of its column): its fake data may be dropped or longer than its column.`,
      );
    }
    return value;
  };

  field.uniqueValue = [];

  field.generateFakeData = (
    type = 'csv',
    { uniqueValues = field.uniqueValue!, unique = field.unique || field.id }: FakeDataOptions = {},
  ) => {
    const generate = (domainValue?: FieldDomainValue, recentDays?: number) =>
      generateFakeDataForField.call(generator, field, faker, entityWithConfig.changelogDateForRecent, domainValue, recentDays);
    let generated: Partial<ReturnType<typeof generate>> = generate();
    // manage uniqueness
    if (unique) {
      const domain = getFieldFakeDataDomain(field);
      if (domain) {
        // A value of a small domain repeats often: take the next free one, none is left when the domain is used.
        if (uniqueValues.includes(generated.uniqueData)) {
          const start = domain.indexOf(generated.uniqueData as FieldDomainValue);
          const free = [...domain.slice(start), ...domain.slice(0, start)].find(value => !uniqueValues.includes(value));
          generated = free === undefined ? {} : generate(free);
        }
      } else {
        // Once the draws give no free value, a LocalDate takes the day before the first one used.
        const dayBeforeUsed = field.fieldType === LOCAL_DATE && !checkFakerTemplate(field)?.ofFieldType;
        const lastValue = () => (dayBeforeUsed ? generate(getDayBefore(uniqueValues as string[])) : {});
        for (let attempt = 0; generated.data !== undefined && uniqueValues.includes(generated.uniqueData); attempt++) {
          // A date has few values in the default range: each attempt goes a day further.
          generated = attempt === MAX_UNIQUE_ATTEMPTS ? lastValue() : generate(undefined, attempt + 2);
        }
      }
      if (generated.data === undefined) {
        generator.log.warn(`Error generating a unique value field ${field.fieldName} and type ${field.fieldType}`);
      } else {
        uniqueValues.push(generated.uniqueData);
      }
    }
    if (generated.data === undefined) {
      generator.log.warn(`Error generating fake data for field ${entityWithConfig.name}.${field.fieldName}`);
    }
    return formatFakeData(field, generated.data, type);
  };

  return field;
}

/**
 * From an enum's values (with or without custom values), returns the enum's values without custom values.
 * @param {String} [enumValues] - an enum's values.
 * @return {Array<String>} the formatted enum's values.
 */
export function getEnumValuesWithCustomValues(enumValues: string): { name: string; value: string }[] {
  if (!enumValues || enumValues === '') {
    throw new Error('Enumeration values must be passed to get the formatted values.');
  }
  return splitEnumValues(enumValues).map(enumValue => {
    const { name, value = name } = parseEnumValue(enumValue);
    return { name, value };
  });
}
