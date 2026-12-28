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
import { fieldTypes, validations } from '../../../lib/jhipster/index.ts';
import type { FakeDataOptions } from '../entity.ts';
import type { DatabaseProperty } from '../generators/database-bootstrap/types.d.ts';
import {
  type FakeDataFormat,
  type FakeDataValue,
  type FieldDomainValue,
  checkFakerTemplate,
  fileBlobFakeData,
  formatFakeData,
  generateJsonSample,
  generateTsSample,
  getFieldFakeDataDecimalRange,
  getFieldFakeDataDomain,
  isFakeDataOfFieldType,
  toFakeDataOfFieldType,
} from '../internal/fake-data.ts';
import type { Entity as BaseApplicationEntity, Field as BaseApplicationField } from '../types.ts';

import type { FakerWithRandexp } from './faker.ts';

const {
  BlobTypes: { TEXT },
  CommonDBTypes: {
    BOOLEAN,
    BIG_DECIMAL,
    DOUBLE,
    DURATION,
    FLOAT,
    INSTANT,
    INTEGER,
    LOCAL_DATE,
    LONG,
    STRING,
    UUID,
    ZONED_DATE_TIME,
    LOCAL_TIME,
  },
  RelationalOnlyDBTypes: { BYTES },
} = fieldTypes;
const {
  Validations: { MINLENGTH, MAXLENGTH, PATTERN },
} = validations;

export type EntitySampleFormat = FakeDataFormat;

/** A sample of an entity: the value of each field by its name, serializable to JSON. */
export type EntitySample = Record<string, FakeDataValue | undefined>;

export type EntitySamplesBatch<F extends BaseApplicationField = BaseApplicationField> = {
  /** The fields of the samples, a function when choosing them draws from the seed. */
  fields: F[] | ((faker: FakerWithRandexp) => F[]);
  /** The samples to generate, fewer are returned when a required unique field has no value left. */
  count?: number;
  /** The values of each field do not repeat among the samples, as the ones of a unique field. */
  distinct?: boolean;
};

type EntityToSample = Pick<BaseApplicationEntity, 'changelogDateForRecent' | 'fakeDataLog' | 'faker' | 'name' | 'resetFakerSeed'>;

/**
 * The values of the default pattern drawn for the fake data: the characters a url reserves between letters and digits. The
 * first eight tell the ids apart in a database that compares them without case nor trailing spaces, and keep out the ids of
 * dots only.
 */
const ID_FAKE_DATA_PATTERN = String.raw`^[a-z0-9]{8}[^/\x5C%;\x00-\x1F\x7F-\x9F]{0,4}[a-z0-9]$`;
const ID_FAKE_DATA_LENGTH = 13;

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

/** Draws of a unique value of a domain that cannot be listed, like a pattern. */
const MAX_UNIQUE_ATTEMPTS = 100;

function generatePatternData({ faker, fakeDataLog }: EntityToSample, field: BaseApplicationField): string | undefined {
  const log = fakeDataLog!;
  // check if regex is valid. If not, issue warning and we skip fake data generation.
  try {
    new RegExp(field.fieldValidateRulesPattern!);
  } catch {
    log.warn(`${field.fieldName} pattern is not valid: ${field.fieldValidateRulesPattern}. Skipping generating fake data. `);
    return undefined;
  }
  // The value is generated within the minlength and the maxlength, or 255, the length of its column, without one:
  // completing or cutting it would break the pattern.
  const rules = field.fieldValidateRules ?? [];
  const min = rules.includes(MINLENGTH) ? Number.parseInt(String(field.fieldValidateRulesMinlength), 10) || 0 : 0;
  const max = rules.includes(MAXLENGTH) ? Number.parseInt(String(field.fieldValidateRulesMaxlength), 10) || 255 : 255;
  const re = faker!.createRandexp(field.fieldValidateRulesPatternDefault ? ID_FAKE_DATA_PATTERN : field.fieldValidateRulesPattern!);
  if (!re) {
    log.warn(`Error creating generator for pattern ${field.fieldValidateRulesPattern}`);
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
    log.warn(
      `The pattern ${field.fieldValidateRulesPattern} of the field ${field.fieldName} gives no value of ${min} to ${max} characters (its minlength, and its maxlength or the 255 characters of its column): its fake data may be dropped or longer than its column.`,
    );
  }
  return value;
}

function generateFieldData(entity: EntityToSample, field: BaseApplicationField, domainValue?: FieldDomainValue, recentDays = 1) {
  const { changelogDateForRecent } = entity;
  const faker = entity.faker!;
  const log = entity.fakeDataLog!;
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
    log.warn(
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
    originalData = generatePatternData(entity, field);
    if (!originalData) {
      return {};
    }
    data = originalData;
    if (data.length === 0) {
      log.warn(`Generated value for pattern ${field.fieldValidateRulesPattern} is not valid.`);
      data = undefined;
    }
  } else if (domainValue !== undefined) {
    data = domainValue;
  } else if (field.fieldIsEnum) {
    if (field.enumValues?.length) {
      const { enumValues } = field;
      data = enumValues[faker.number.int(enumValues.length - 1)].name;
    } else {
      log.warn(`Enum ${field.fieldType} is not valid`);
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
    const date = faker.date.recent({ days: recentDays, refDate: changelogDateForRecent });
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
    log.warn(`Fake data for field ${field.fieldType} is not supported`);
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
        log.error(`Error at field ${field.fieldName}: maxLength validation rule is only supported for string fields.`);
      }
    }

    // manage String min length
    if (field.fieldValidateRules.includes(MINLENGTH) && fieldValidateRulesMinlength !== undefined) {
      if (typeof data === 'string') {
        data = data.length > fieldValidateRulesMinlength ? data : data + 'X'.repeat(fieldValidateRulesMinlength - data.length);
      } else {
        log.error(`Error at field ${field.fieldName}: minLength validation rule is only supported for string fields.`);
      }
    }

    // test if generated data is still compatible with the regexp as we potentially modify it with min/maxLength
    if (field.fieldValidateRules.includes(PATTERN)) {
      if (typeof data === 'string') {
        if (!new RegExp(`^${field.fieldValidateRulesPattern}$`).test(data)) {
          data = undefined;
        }
      } else {
        log.error(`Error at field ${field.fieldName}: pattern validation rule is only supported for string fields.`);
      }
    }
  }

  // The value as it is written, to tell if it repeats: a max length or a date without its time can make two values equal.
  const uniqueData = data instanceof Date ? data.toISOString() : data;

  return { data, uniqueData };
}

function generateFieldValue(
  entity: EntityToSample,
  field: BaseApplicationField,
  { uniqueValues, unique }: { uniqueValues: unknown[]; unique: boolean },
): FakeDataValue | undefined {
  const log = entity.fakeDataLog!;
  const generate = (domainValue?: FieldDomainValue, recentDays?: number) => generateFieldData(entity, field, domainValue, recentDays);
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
      for (let attempt = 0; generated.data !== undefined && uniqueValues.includes(generated.uniqueData); attempt++) {
        // A date has few values in the default range: each attempt goes a day further.
        generated = attempt === MAX_UNIQUE_ATTEMPTS ? {} : generate(undefined, attempt + 2);
      }
    }
    if (generated.data === undefined) {
      log.warn(`Error generating a unique value field ${field.fieldName} and type ${field.fieldType}`);
    } else {
      uniqueValues.push(generated.uniqueData);
    }
  }
  if (generated.data === undefined) {
    log.warn(`Error generating fake data for field ${entity.name}.${field.fieldName}`);
  }
  return generated.data;
}

/** The functions of a field drawing its fake data, kept for the blueprints calling them. */
export function addFakeDataToField(entity: EntityToSample, field: BaseApplicationField): void {
  field.uniqueValue = [];
  field.generateFakeDataFromPattern = () => generatePatternData(entity, field);
  field.generateFakeData = (
    type = 'csv',
    { uniqueValues = field.uniqueValue!, unique = Boolean(field.unique || field.id) }: FakeDataOptions = {},
  ) => formatFakeData(field, generateFieldValue(entity, field, { uniqueValues, unique }), type);
}

/**
 * Generate samples of an entity, reproducible by the seed, each consumer giving its own: without one, the draws continue
 * the faker of the entity.
 * The values are serializable to JSON, each consumer converting them as it needs, like formatEntitySample does.
 * The batches draw one after the other from the seed, and the values of a unique field do not repeat among them.
 * A field that has no value left is undefined, and ends the batch if it is required.
 * The values of a small domain go through the domain when a batch has several samples.
 *
 * @example
 * const [[sample]] = generateEntitySamples(entity, { seed: 'my-seed', batches: [{ fields: entity.fields }] });
 */
export function generateEntitySamples<F extends BaseApplicationField>(
  entity: EntityToSample,
  { seed, batches }: { seed?: string; batches: EntitySamplesBatch<F>[] },
): EntitySample[][] {
  if (seed !== undefined) {
    entity.resetFakerSeed!(seed);
  }
  const usedValues = new Map<F, unknown[]>();
  const getUsedValues = (field: F) => {
    if (!usedValues.has(field)) {
      usedValues.set(field, []);
    }
    return usedValues.get(field)!;
  };

  return batches.map(({ fields: batchFields, count = 1, distinct = false }) => {
    const fields = typeof batchFields === 'function' ? batchFields(entity.faker!) : batchFields;
    const samples: EntitySample[] = [];
    for (let index = 0; index < count; index++) {
      let exhausted = false;
      const generateValue = (field: F) => {
        const uniqueField = distinct || Boolean(field.unique || field.id);
        const domain = count > 1 && !uniqueField ? getFieldFakeDataDomain(field) : undefined;
        const uniqueValues = getUsedValues(field);
        if (domain && uniqueValues.length >= domain.length) {
          uniqueValues.length = 0;
        }
        const value = generateFieldValue(entity, field, { uniqueValues, unique: uniqueField || domain !== undefined });
        if (value === undefined && uniqueField && (field.id || field.fieldValidationRequired)) {
          exhausted = true;
        }
        return value;
      };

      const sample: EntitySample = Object.fromEntries(fields.map(field => [field.fieldName, generateValue(field)]));
      if (exhausted) {
        break;
      }
      samples.push(sample);
    }
    return samples;
  });
}

/**
 * A sample of an entity written for a format, by the fields it has among the ones given: the values of a Liquibase CSV,
 * TypeScript code, the input of a Cypress test, or values serializable to JSON. The TypeScript and JSON samples give each blob the content type of its
 * file, the content type fields are left out.
 *
 * @example
 * const [[sample]] = generateEntitySamples(entity, { seed: 'my-seed', batches: [{ fields: entity.fields }] });
 * const tsSample = formatEntitySample(entity.fields, sample, 'ts');
 */
export function formatEntitySample<F extends BaseApplicationField>(
  fields: F[],
  sample: EntitySample,
  format: EntitySampleFormat,
): Record<string, any> {
  const sampleFields = fields.filter(field => field.fieldName in sample);
  const formatValue = (field: F) => formatFakeData(field, sample[field.fieldName], format);
  if (format === 'ts') {
    return generateTsSample(sampleFields, formatValue);
  }
  if (format === 'json-serializable') {
    return generateJsonSample(sampleFields, formatValue);
  }
  return Object.fromEntries(sampleFields.map(field => [field.fieldName, formatValue(field)]));
}
