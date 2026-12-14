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

import { type EnumValues, parseEnumValues, serializeEnumValues } from '../../../lib/utils/enum.ts';

const ENTRY_SHAPE = 'Each enum entry must be an object like { "name": "NAME", "value": "custom value" }';

const checkName = (name: string) => {
  if (name === '') {
    throw new Error('Enum value cannot be empty (did you accidentally type "," twice in a row?)');
  }
  if (/^\d/.test(name)) {
    throw new Error(`Enum value "${name}" cannot start with a number`);
  }
  if (!/^[A-Za-z_]\w*$/.test(name)) {
    throw new Error('Enum values cannot contain special characters (allowed characters: A-Z, a-z, 0-9 and _)');
  }
};

/** Accept legacy entries or a JSON array at the prompt; uppercase names, never custom values. */
export function parseEnumValuesInput(input: EnumValues): EnumValues {
  let values: unknown = input;
  let names: unknown[];
  if (typeof input === 'string' && input.trimStart().startsWith('[')) {
    try {
      values = JSON.parse(input);
    } catch {
      throw new Error(`The enum values start with "[" but are not a valid JSON array. ${ENTRY_SHAPE}`);
    }
  }
  if (typeof values === 'string') {
    names = values.split(',').map(entry => /^[^(]*/.exec(entry)![0].trim());
  } else if (Array.isArray(values)) {
    if (values.length === 0) {
      throw new Error('You must specify values for your enumeration');
    }
    names = values.map(entry => (entry && typeof entry === 'object' && 'name' in entry ? entry.name : undefined));
    if (names.some(name => typeof name !== 'string')) {
      throw new Error(ENTRY_SHAPE);
    }
  } else {
    throw new Error(ENTRY_SHAPE);
  }
  names.forEach(name => checkName(name as string));
  const uppercased = names.map(name => (name as string).toUpperCase());
  if (new Set(uppercased).size !== uppercased.length) {
    const typed = typeof input === 'string' ? input : JSON.stringify(input);
    throw new Error(`Enum values cannot contain duplicates (typed values: ${typed})`);
  }

  let entries;
  try {
    entries = parseEnumValues(values);
  } catch (error) {
    throw new Error(typeof values === 'string' ? (error as Error).message : ENTRY_SHAPE, { cause: error });
  }
  return serializeEnumValues(entries.map(entry => ({ ...entry, name: entry.name.toUpperCase() })));
}
