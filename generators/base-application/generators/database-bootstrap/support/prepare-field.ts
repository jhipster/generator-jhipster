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
import { reservedKeywords } from '../../../../../lib/jhipster/index.ts';
import { mutateDefaults, overrideMutateDataProperty } from '../../../../../lib/utils/index.ts';
import { snakeCase } from '../../../../../lib/utils/string-utils.ts';
import { isContentTypeField } from '../../../internal/content-type-fields.ts';
import type { DatabaseEntity, DatabaseField } from '../types.d.ts';

import { getUXConstraintName } from './naming.ts';

const { isReservedTableName } = reservedKeywords;

/**
 * The column of a field: its name in snake case, prefixed by the table prefix of JHipster when it is a reserved keyword
 * of the database, and the name of its unique constraint. A name the field already has is kept, the column follows it.
 * The column of the content type of a blob is named after the column of its blob, whatever the name of the blob.
 */
export function prepareFieldColumnForDatabase({
  application,
  entity,
  field,
  log,
}: {
  application: { jhiTablePrefix?: string; databaseType?: string; prodDatabaseType?: string; skipCheckLengthOfIdentifier?: boolean };
  entity: DatabaseEntity;
  field: DatabaseField;
  log: { warn: (message: string) => void };
}) {
  const blob = isContentTypeField(field) ? entity.fields?.find(other => other.fieldName === field.contentTypeOf) : undefined;
  if (field.fieldNameAsDatabaseColumn === undefined && blob) {
    if (blob.columnName === undefined) {
      prepareFieldColumnForDatabase({ application, entity, field: blob, log });
    }
    field.fieldNameAsDatabaseColumn = `${blob.columnName}_content_type`;
  }
  if (field.fieldNameAsDatabaseColumn === undefined) {
    const fieldNameUnderscored = snakeCase(field.fieldName);
    if (isReservedTableName(fieldNameUnderscored, application.prodDatabaseType ?? application.databaseType!)) {
      if (application.jhiTablePrefix) {
        field.fieldNameAsDatabaseColumn = `${application.jhiTablePrefix}_${fieldNameUnderscored}`;
      } else {
        log.warn(
          `The field name '${fieldNameUnderscored}' is regarded as a reserved keyword, but you have defined an empty jhiPrefix. This might lead to a non-working application.`,
        );
        field.fieldNameAsDatabaseColumn = fieldNameUnderscored;
      }
    } else {
      field.fieldNameAsDatabaseColumn = fieldNameUnderscored;
    }
  }

  field.columnName = field.fieldNameAsDatabaseColumn;
  if (field.unique) {
    field.uniqueConstraintName = getUXConstraintName(entity.entityTableName, field.columnName, {
      prodDatabaseType: application.prodDatabaseType,
      skipCheckLengthOfIdentifier: application.skipCheckLengthOfIdentifier,
    }).value;
  }
}

/**
 * The max length of a string that declares none, whatever the database: the length of the column a relational database
 * stores it in.
 */
export const DEFAULT_STRING_MAX_LENGTH = 255;

/**
 * The strings of an entity without a max length take the default one, so every string a request sends is validated by
 * a length, and a longer value is refused by the validation of the field instead of by a relational database. A
 * transient field is not stored, a column type of its own tells its length, and a value the application generates is
 * not validated: an audit field, a read-only field like the id of the built-in user, or the id of an entity that
 * declares none.
 */
export function prepareEntityDefaultMaxlength({
  entity,
}: {
  entity: { fields?: (DatabaseField & { columnType?: string; readonly?: boolean })[]; relationships?: { id?: boolean }[] };
}) {
  const declaresId = entity.fields?.some(field => field.id) || entity.relationships?.some(relationship => relationship.id);
  for (const field of entity.fields ?? []) {
    const generated = field.readonly || (field.autoGenerate ?? (!declaresId && field.fieldName === 'id'));
    if (field.fieldType !== 'String' || field.transient || generated || field.columnType !== undefined) continue;
    if (field.fieldValidateRules?.includes('maxlength') || field.fieldValidateRulesMaxlength !== undefined) continue;
    mutateDefaults(field, {
      // The rule is added to the ones the field declares.
      fieldValidateRules: overrideMutateDataProperty(({ fieldValidateRules }) => [...(fieldValidateRules ?? []), 'maxlength']),
      fieldValidateRulesMaxlength: DEFAULT_STRING_MAX_LENGTH,
      defaultMaxlength: true,
    });
  }
}

/**
 * Whether the column of a field may be null, and whether it is required. Every generator writing a backend reads them,
 * so they are prepared once here rather than by the generator of the changelog alone.
 */
export function prepareFieldForDatabase({ field }: { field: DatabaseField }) {
  mutateDefaults(field, {
    // Set before nullable, which reads it.
    columnRequired: data => data.nullable === false || (data.fieldValidate && data.fieldValidateRules?.includes('required')),
    nullable: data => !data.columnRequired,
  });
}
