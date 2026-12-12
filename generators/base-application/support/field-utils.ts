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
import { fieldTypes } from '../../../lib/jhipster/index.ts';

const { CommonDBTypes, RelationalOnlyDBTypes } = fieldTypes;
const { BYTES, BYTE_BUFFER } = RelationalOnlyDBTypes;
const {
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
  IMAGE_BLOB,
  ANY_BLOB,
  TEXT_BLOB,
  BLOB,
} = CommonDBTypes;

export function fieldIsEnum(fieldType: string): boolean {
  return !(
    [
      STRING,
      INTEGER,
      LONG,
      FLOAT,
      DOUBLE,
      BIG_DECIMAL,
      LOCAL_DATE,
      INSTANT,
      ZONED_DATE_TIME,
      LOCAL_TIME,
      DURATION,
      UUID,
      BOOLEAN,
      BYTES,
      BYTE_BUFFER,
      ANY_BLOB,
      BLOB,
      IMAGE_BLOB,
      TEXT_BLOB,
    ] as string[]
  ).includes(fieldType);
}

/**
 * Whether the API only reads a field, as the entity files declare it in the field options too: the options are not
 * loaded into the field yet when the entity is bootstrapped.
 */
export const isReadonlyField = (field: { readonly?: boolean; options?: Record<string, boolean | string | number> }): boolean =>
  Boolean(field.readonly || field.options?.readonly);
