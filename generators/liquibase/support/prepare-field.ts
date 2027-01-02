/* eslint-disable no-template-curly-in-string */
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

import type { ValueOf } from 'type-fest';

import { fieldTypesValues } from '../../../lib/jhipster/field-types.ts';
import { databaseTypes, fieldTypes } from '../../../lib/jhipster/index.ts';
import { mutateDefaults } from '../../../lib/utils/index.ts';
import { escape } from '../../../lib/utils/string-utils.ts';
import { prepareFieldForDatabase } from '../../base-application/generators/database-bootstrap/support/index.ts';
import { FAKE_DATA_BLOB_FILE, FAKE_DATA_TEXT_FILE } from '../../base-application/internal/fake-data.ts';
import type { Application as LiquibaseApplication, Entity as LiquibaseEntity, Field as LiquibaseField } from '../types.d.ts';

import formatAsLiquibaseRemarks from './formatting.ts';

const { MSSQL, MYSQL, MARIADB } = databaseTypes;
const { CommonDBTypes, BlobTypes } = fieldTypes;

const { ZONED_DATE_TIME, INSTANT } = CommonDBTypes;
const { TEXT } = BlobTypes;

const liquibaseFieldTypeByFieldType = {
  [fieldTypesValues.INTEGER]: 'integer',
  [fieldTypesValues.LONG]: 'bigint',
  [fieldTypesValues.FLOAT]: '${floatType}',
  [fieldTypesValues.DOUBLE]: 'double',
  [fieldTypesValues.BIG_DECIMAL]: 'decimal(21,2)',
  [fieldTypesValues.LOCAL_DATE]: 'date',
  [fieldTypesValues.ZONED_DATE_TIME]: '${datetimeType}',
  [fieldTypesValues.INSTANT]: '${datetimeType}',
  [fieldTypesValues.DURATION]: 'bigint',
  [fieldTypesValues.TIME]: '${timeType}',
  [fieldTypesValues.UUID]: '${uuidType}',
  [fieldTypesValues.BYTES]: '${blobType}',
  [fieldTypesValues.STRING]: 'varchar',
  [fieldTypesValues.BOOLEAN]: 'boolean',
  [fieldTypesValues.BYTE_BUFFER]: '${blobType}',
  [fieldTypesValues.BLOB]: '${blobType}',
  [fieldTypesValues.ANY_BLOB]: '${blobType}',
  [fieldTypesValues.IMAGE_BLOB]: '${blobType}',
  [fieldTypesValues.TEXT_BLOB]: '${clobType}',
} as const satisfies Record<ValueOf<typeof fieldTypesValues>, string>;

export type LiquibaseColumnType = ValueOf<typeof liquibaseFieldTypeByFieldType>;

function parseLiquibaseColumnType(field: LiquibaseField): LiquibaseColumnType {
  const liquibaseColumnType = liquibaseFieldTypeByFieldType[field.fieldType as keyof typeof liquibaseFieldTypeByFieldType];
  if (liquibaseColumnType === 'varchar' || field.fieldIsEnum) {
    return `varchar(${field.fieldValidateRulesMaxlength || 255})` as 'varchar';
  }

  if (liquibaseColumnType === '${blobType}' && field.fieldTypeBlobContent === TEXT) {
    return liquibaseFieldTypeByFieldType[fieldTypesValues.TEXT_BLOB];
  }

  return liquibaseColumnType;
}

export const liquibaseLoadColumnTypeByFieldType = {
  integer: 'numeric',
  bigint: 'numeric',
  double: 'numeric',
  'decimal(21,2)': 'numeric',
  '${floatType}': 'numeric',
  date: 'date',
  '${datetimeType}': 'date',
  '${timeType}': 'time',
  boolean: 'boolean',
  '${blobType}': 'blob',
  '${clobType}': 'clob',
  varchar: 'string',
  '${uuidType}': '${uuidType}',
} as const satisfies Record<LiquibaseColumnType, string>;

export type LiquibaseLoadColumnType = ValueOf<typeof liquibaseLoadColumnTypeByFieldType>;

function parseLiquibaseLoadColumnType(application: LiquibaseApplication<LiquibaseEntity>, field: LiquibaseField): LiquibaseLoadColumnType {
  const columnType = field.columnType!;

  if (field.fieldIsEnum) {
    return liquibaseLoadColumnTypeByFieldType.varchar;
  }

  const { prodDatabaseType } = application;
  if (columnType === '${uuidType}' && (prodDatabaseType === MYSQL || prodDatabaseType === MARIADB)) {
    return liquibaseLoadColumnTypeByFieldType.varchar;
  }

  return liquibaseLoadColumnTypeByFieldType[columnType] ?? liquibaseLoadColumnTypeByFieldType.varchar;
}

export default function prepareField(application: LiquibaseApplication<LiquibaseEntity>, field: LiquibaseField): LiquibaseField {
  // The fields of a previous entity never go through the priorities, so the database prepares them here too.
  prepareFieldForDatabase({ field });
  mutateDefaults(field, {
    columnType: data => parseLiquibaseColumnType(data),
    loadColumnType: data => parseLiquibaseLoadColumnType(application, data),
    liquibaseDefaultValueAttributeValue: ({ defaultValue, defaultValueComputed }) => defaultValueComputed ?? defaultValue?.toString(),
    liquibaseDefaultValueAttributeName: ({ loadColumnType, defaultValueComputed, liquibaseDefaultValueAttributeValue }) => {
      if (liquibaseDefaultValueAttributeValue === undefined) return undefined;
      if (defaultValueComputed) return 'defaultValueComputed';
      if (loadColumnType === 'numeric') return 'defaultValueNumeric';
      if (field.fieldTypeBoolean) return 'defaultValueBoolean';
      return 'defaultValue';
    },
    liquibaseDefaultValueAttribute: ({ liquibaseDefaultValueAttributeName, liquibaseDefaultValueAttributeValue }) =>
      liquibaseDefaultValueAttributeValue === undefined ? '' : (
        `${liquibaseDefaultValueAttributeName}="${escape(liquibaseDefaultValueAttributeValue)}"`
      ),
    // SQL Server leaves the existing rows without the default value of a column added to them, the other databases give it.
    liquibaseExistingRowsValueAttribute: ({ liquibaseDefaultValueAttribute }) =>
      application.prodDatabaseType === MSSQL && liquibaseDefaultValueAttribute ?
        liquibaseDefaultValueAttribute.replace(/^defaultValue/, 'value')
      : '',
    liquibaseColumnAttributes: ({ liquibaseDefaultValueAttribute, documentation }) =>
      `${liquibaseDefaultValueAttribute ? ` ${liquibaseDefaultValueAttribute}` : ''}${formatAsLiquibaseRemarks(documentation!, true)}`,
    liquibaseFakeDataFileAttribute: ({ loadColumnType }) => {
      if (loadColumnType === 'blob') return `valueBlobFile="${FAKE_DATA_BLOB_FILE}"`;
      if (loadColumnType === 'clob') return `valueClobFile="${FAKE_DATA_TEXT_FILE}"`;
      return '';
    },
    shouldDropDefaultValue: data =>
      !data.liquibaseDefaultValueAttributeValue && (data.fieldType === ZONED_DATE_TIME || data.fieldType === INSTANT),
    liquibaseGenerateFakeData: true,
  });

  return field;
}
