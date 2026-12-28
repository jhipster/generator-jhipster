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
import { Faker, base, en } from '@faker-js/faker';

import { fieldTypes } from '../../../lib/jhipster/index.ts';
import { stringHashCode } from '../../../lib/utils/string.ts';
import type { Field as BaseApplicationField } from '../types.ts';

import { isContentTypeField } from './content-type-fields.ts';
import { getFieldNumberLimits } from './number-limits.ts';

const {
  BlobTypes: { TEXT },
  CommonDBTypes: { BIG_DECIMAL, BOOLEAN, DOUBLE, DURATION, FLOAT, INSTANT, INTEGER, LOCAL_DATE, LOCAL_TIME, LONG, UUID, ZONED_DATE_TIME },
  RelationalOnlyDBTypes: { BYTES },
} = fieldTypes;

const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
// The integers and the numbers of JSON (RFC 8259, section 6), the format of the samples.
const INTEGER_PATTERN = /^-?(?:0|[1-9]\d*)$/;
const NUMBER_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?$/;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const DURATION_PATTERN = /^-?P(?=-?\d|T-?\d)(?:-?\d+D)?(?:T(?=-?\d)(?:-?\d+H)?(?:-?\d+M)?(?:-?\d+(?:\.\d{1,9})?S)?)?$/;

/** Whether a date exists: a Date reads February 30 as a day of March. */
const isExistingDate = (value: string): boolean => {
  const day = value.slice(0, 10);
  const date = new Date(day);
  return !Number.isNaN(new Date(value).getTime()) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

/** Whether a number is within the min and the max of its field, else within the limits of its type. */
const isWithinNumberLimits = (field: BaseApplicationField, value: number): boolean => {
  const limits = getFieldNumberLimits(field);
  return Number.isFinite(value) && (!limits || (value >= limits.min && value <= limits.max));
};

/**
 * Whether a text a faker template gives is a value of the type of the field: the one of a UUID, a number, a boolean, an enum
 * or a date and time field is checked, any text is a value of the other types.
 */
export function isFakeDataOfFieldType(field: BaseApplicationField, value: string): boolean {
  if (field.fieldIsEnum) {
    return field.enumValues?.some(({ name }) => name === value) ?? false;
  }
  switch (field.fieldType) {
    case UUID:
      return UUID_PATTERN.test(value);
    case INTEGER:
    case LONG:
      return INTEGER_PATTERN.test(value) && isWithinNumberLimits(field, Number(value));
    case FLOAT:
    case DOUBLE:
    case BIG_DECIMAL:
      return NUMBER_PATTERN.test(value) && isWithinNumberLimits(field, Number(value));
    case BOOLEAN:
      return value === 'true' || value === 'false';
    case LOCAL_DATE:
      return LOCAL_DATE_PATTERN.test(value) && isExistingDate(value);
    case LOCAL_TIME:
      return LOCAL_TIME_PATTERN.test(value);
    case INSTANT:
    case ZONED_DATE_TIME:
      return DATE_TIME_PATTERN.test(value) && isExistingDate(value);
    case DURATION:
      return DURATION_PATTERN.test(value);
    default:
      return true;
  }
}

/** The value of a field from a text of its type: a boolean, a number or a date and time, else the text. */
export function toFakeDataOfFieldType(field: BaseApplicationField, value: string): FakeDataValue {
  if (field.fieldIsEnum) {
    return value;
  }
  switch (field.fieldType) {
    case BOOLEAN:
      return value === 'true';
    case INSTANT:
    case ZONED_DATE_TIME:
      return new Date(value);
    case INTEGER:
    case LONG:
    case FLOAT:
    case DOUBLE:
    case BIG_DECIMAL:
      return Number(value);
    default:
      return value;
  }
}

/** The faker of the check of the templates, apart from the fakers of the entities, whose draws it does not change. */
const templateCheckFaker = new Faker({ locale: [en, base] });
const templateChecks = new WeakMap<BaseApplicationField, { ofFieldType: boolean; value: string }>();

/**
 * Whether the faker template of a field gives values of its type, checked once for the field by a draw of its own: a field
 * whose template does not takes the fake data of its type, and its domain.
 */
export function checkFakerTemplate(field: BaseApplicationField): { ofFieldType: boolean; value: string } | undefined {
  if (!field.fakerTemplate) {
    return undefined;
  }
  let check = templateChecks.get(field);
  if (!check) {
    templateCheckFaker.seed(stringHashCode(`${field.fieldName}-${field.fakerTemplate}`));
    const value = templateCheckFaker.helpers.fake(field.fakerTemplate);
    check = { ofFieldType: isFakeDataOfFieldType(field, value), value };
    templateChecks.set(field, check);
  }
  return check;
}

/** A fake data value serializable to JSON: a date and time is a Date, a blob of bytes its base64 text. */
export type FakeDataValue = string | number | boolean | Date;

/**
 * A format the fake data is written for: a value of a Liquibase CSV, TypeScript code, the input of a Cypress test, or a
 * value serializable to JSON.
 */
export type FakeDataFormat = 'csv' | 'cypress' | 'json-serializable' | 'ts';

/** The file of the Liquibase fake data of a blob of a file, its fake data: the CSV gives Liquibase the path to load. */
export const FAKE_DATA_BLOB_FILE = '../fake-data/blob/hipster.png';

/**
 * The fake data of a blob of a file: the path of the file of the Liquibase fake data, cut to its maxbytes and completed
 * to its minbytes. A client measures the text as base64, 3 bytes by 4 characters, and the server by its bytes: no text
 * fits both when 4/3 of its minbytes is over its maxbytes, an error.
 */
export const fileBlobFakeData = (field: BaseApplicationField): string => {
  const minBytes = field.fieldValidationMinBytes ? Number(field.fieldValidateRulesMinbytes) : 0;
  const maxBytes = field.fieldValidationMaxBytes ? Number(field.fieldValidateRulesMaxbytes) : Infinity;
  const minLength = Math.ceil((minBytes * 4) / 3);
  if (minLength > maxBytes) {
    throw new Error(
      `No fake data of the field ${field.fieldName} fits its minbytes ${minBytes} and maxbytes ${maxBytes}: a client measures ${minBytes} bytes in ${minLength} characters, over the maxbytes the server measures.`,
    );
  }
  return FAKE_DATA_BLOB_FILE.slice(0, maxBytes).padEnd(minLength, 'X');
};

const NANOSECONDS = { D: 86_400_000_000_000, H: 3_600_000_000_000, M: 60_000_000_000, S: 1_000_000_000 };

/** The nanoseconds of an ISO 8601 duration of days, hours, minutes and seconds, as Hibernate keeps a duration in a bigint column. */
export const durationNanoseconds = (duration: string): number =>
  [...duration.matchAll(/(-?\d+(?:\.\d+)?)([DHMS])/g)].reduce(
    (nanoseconds, [, amount, unit]) => nanoseconds + Number(amount) * NANOSECONDS[unit as keyof typeof NANOSECONDS],
    0,
  ) * (duration.startsWith('-') ? -1 : 1);

/**
 * A fake data value of a field, serializable to JSON, converted for a format without changing it: a date and time is
 * written as YYYY-MM-DDTHH:mm (YYYY-MM-DDTHH:mm:ss in a CSV), as it is drawn at the minute, a blob of bytes is the file
 * its base64 text tells, a duration in a CSV its nanoseconds. A blob whose text is not a file any longer, cut to its
 * maxbytes, is its base64 text in a CSV: Liquibase loads a base64 value as the content of the blob, not as a file.
 */
export const formatFakeData = (field: BaseApplicationField, value: FakeDataValue | undefined, format: FakeDataFormat): any => {
  if (value === undefined || format === 'json-serializable') {
    return value;
  }
  let data = value;
  if (data instanceof Date) {
    data = data.toISOString().slice(0, format === 'csv' ? 19 : 16);
  } else if (field.fieldType === BYTES) {
    data = Buffer.from(data as string, 'base64').toString();
  } else if (format === 'csv' && field.fieldType === DURATION) {
    data = durationNanoseconds(data as string);
  }
  if (format === 'cypress') {
    return data;
  }
  if (format === 'csv' && field.fieldType === BYTES && field.fieldTypeBlobContent !== TEXT && data !== FAKE_DATA_BLOB_FILE) {
    return value;
  }
  if (format === 'csv') {
    // A text of a pattern can have the separator: it is quoted, a quote written twice as RFC 4180 tells. So is an id the
    // reader would change: an entity that takes its id from the one of a relationship has no pattern of its own.
    const quoted =
      field.fieldValidateRules?.includes('pattern') || (field.id && typeof data === 'string' && /^[\s#]|[";\r\n]|\s$/.test(data));
    return quoted ? `"${String(data).replaceAll('"', '""')}"` : data;
  }
  // eslint-disable-next-line no-template-curly-in-string
  if (![BOOLEAN, INTEGER, LONG, FLOAT, '${floatType}', DOUBLE, BIG_DECIMAL].includes(field.fieldType)) {
    data = `'${String(data)
      .replaceAll('\\', '\\\\')
      .replaceAll("'", String.raw`\'`)}'`;
  }
  return data;
};

/** The largest range of integers listed as a domain. */
const MAX_DOMAIN_RANGE = 1000;

export type FieldDomainValue = string | number | boolean;

/** The most decimals the fake data of a Float or a Double takes. */
const MAX_FAKE_DATA_DECIMALS = 6;

/** A decimal scaled to an integer: 0.07 * 100 is 7.000000000000001, rounded first. */
const scaleDecimal = (value: number, decimals: number) => Number((value * 10 ** decimals).toFixed(MAX_FAKE_DATA_DECIMALS));

/** The integers that, divided by 10 ** decimals, are the values of the range, its bounds checked after the rounding. */
const getScaledRange = (field: BaseApplicationField, decimals: number): { min: number; max: number } => {
  const divisor = 10 ** decimals;
  const min = Math.ceil(scaleDecimal(field.fieldFakeDataMin!, decimals));
  const max = Math.floor(scaleDecimal(field.fieldFakeDataMax!, decimals));
  return {
    min: min / divisor < field.fieldFakeDataMin! ? min + 1 : min,
    max: max / divisor > field.fieldFakeDataMax! ? max - 1 : max,
  };
};

/**
 * The range of integers the fake data of a decimal field is drawn from, and the decimals they are divided by: two, the ones
 * of the column of a BigDecimal, and for a Float or a Double whose range has no hundredth, like 0.001 to 0.009, the fewest
 * giving a value in its range.
 */
export function getFieldFakeDataDecimalRange(field: BaseApplicationField): { decimals: number; min: number; max: number } {
  let decimals = 2;
  let range = getScaledRange(field, decimals);
  while (field.fieldType !== BIG_DECIMAL && range.min > range.max && decimals < MAX_FAKE_DATA_DECIMALS) {
    decimals++;
    range = getScaledRange(field, decimals);
  }
  return { decimals, ...range };
}

/**
 * The values a field can take when they can be listed: an enum, a boolean, or numbers with a small range, the decimals
 * with the decimals of their fake data. A field with a template or a pattern has its values given by them.
 */
export function getFieldFakeDataDomain(field: BaseApplicationField): FieldDomainValue[] | undefined {
  if (checkFakerTemplate(field)?.ofFieldType || field.fieldValidateRules?.includes('pattern')) {
    return undefined;
  }
  if (field.fieldIsEnum) {
    return field.enumValues?.map(({ name }) => name);
  }
  if (field.fieldType === BOOLEAN) {
    return [false, true];
  }
  if (([INTEGER, LONG] as string[]).includes(field.fieldType)) {
    const min = Math.trunc(field.fieldFakeDataMin!);
    const max = Math.trunc(field.fieldFakeDataMax!);
    if (max - min <= MAX_DOMAIN_RANGE) {
      return Array.from({ length: max - min + 1 }, (_, index) => min + index);
    }
  }
  // eslint-disable-next-line no-template-curly-in-string
  if (([FLOAT, '${floatType}', DOUBLE, BIG_DECIMAL] as string[]).includes(field.fieldType)) {
    // The values in the range with the decimals the fake data draws.
    const { decimals, min, max } = getFieldFakeDataDecimalRange(field);
    if (max - min <= MAX_DOMAIN_RANGE) {
      return Array.from({ length: max - min + 1 }, (_, index) => (min + index) / 10 ** decimals);
    }
  }
  return undefined;
}

type GenerateValue<F extends BaseApplicationField> = (field: F) => any;

/** A sample written as TypeScript code: the values are expressions. */
export const generateTsSample = <F extends BaseApplicationField>(fields: F[], generateValue: GenerateValue<F>): Record<string, any> =>
  Object.fromEntries(
    // The blob gives the content type of its sample, its content type field is left out.
    fields
      .filter(field => !isContentTypeField(field))
      .flatMap(field => {
        const { fieldWithContentType, contentTypeFieldName, fieldTypeTimed, fieldTypeLocalDate, collection } = field;
        let fakeData = generateValue(field);
        if (collection) {
          fakeData = fakeData === undefined ? '[]' : `[${fakeData}]`;
        }
        if (fieldWithContentType) {
          return [
            [field.propertyName, fakeData],
            [contentTypeFieldName, "'unknown'"],
          ];
        }
        if (fieldTypeTimed || fieldTypeLocalDate) {
          return [[field.propertyName, `dayjs(${fakeData})`]];
        }
        return [[field.propertyName, fakeData]];
      }),
  );

/** A sample with values that can be serialized to JSON. */
export const generateJsonSample = <F extends BaseApplicationField>(fields: F[], generateValue: GenerateValue<F>): Record<string, any> =>
  Object.fromEntries(
    // The blob gives the content type of its sample, its content type field is left out.
    fields
      .filter(field => !isContentTypeField(field))
      .flatMap(field => {
        const { fieldWithContentType, contentTypeFieldName, collection } = field;
        let fakeData = generateValue(field);
        if (collection) {
          fakeData = fakeData === undefined ? [] : [fakeData];
        }
        if (fieldWithContentType) {
          return [
            [field.propertyName, fakeData],
            [contentTypeFieldName, 'unknown'],
          ];
        }
        return [[field.propertyName, fakeData]];
      }),
  );
