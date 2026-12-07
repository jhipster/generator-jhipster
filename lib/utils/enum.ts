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

export type EnumValue = { name: string; value?: string };

/** Legacy raw comma-separated entries, or structured entries for arbitrary custom values. */
export type EnumValues = string | EnumValue[];

type ParseEnumValuesOptions = {
  /** Built-in client constants also use language tags such as pt-br. */
  clientConstants?: boolean;
};

/** The names of existing entity JSON are not required to be uppercase, and may start with an underscore. */
export const ENUM_VALUE_NAME_PATTERN = /^[A-Za-z_]\w*$/;
const clientConstantNamePattern = /^[A-Za-z_][\w-]*$/;

/**
 * Read entity JSON enum values without treating legacy quotes or backslashes as escapes.
 * An absent custom value is different from an explicitly empty custom value.
 */
export function parseEnumValues(fieldValues: unknown, { clientConstants = false }: ParseEnumValuesOptions = {}): EnumValue[] {
  const invalidEntry = (entry: unknown): never => {
    throw new Error(`Invalid enum entry in entity JSON: ${JSON.stringify(entry)}.`);
  };
  const namePattern = clientConstants ? clientConstantNamePattern : ENUM_VALUE_NAME_PATTERN;
  const isValidName = (name: unknown): name is string => typeof name === 'string' && name.match(namePattern)?.[0] === name;
  let values: unknown[];
  if (typeof fieldValues === 'string') {
    const legacyEntries = fieldValues.split(',').map(entry => entry.trim());
    // A trailing comma was accepted by earlier versions.
    if (legacyEntries.length > 1 && legacyEntries.at(-1) === '') {
      legacyEntries.pop();
    }
    values = legacyEntries.map(trimmed => {
      const match = /^([\w-]+)(?:[ \t]*\(([^,)\r\n\u2028\u2029]*)\))?$/.exec(trimmed);
      if (match && isValidName(match[1])) {
        return match[2] === undefined ? { name: match[1] } : { name: match[1], value: match[2] };
      }
      return parseLegacyEntry(trimmed) ?? invalidEntry(trimmed);
    });
  } else if (Array.isArray(fieldValues)) {
    values = fieldValues;
  } else {
    return invalidEntry(fieldValues);
  }

  if (values.length === 0) {
    return invalidEntry(fieldValues);
  }
  const names = new Set<string>();
  return values.map(entry => {
    if (
      !entry ||
      typeof entry !== 'object' ||
      Array.isArray(entry) ||
      !('name' in entry) ||
      typeof entry.name !== 'string' ||
      !(typeof fieldValues === 'string' || isValidName(entry.name)) ||
      ('value' in entry && typeof entry.value !== 'string') ||
      Object.keys(entry).some(key => key !== 'name' && key !== 'value')
    ) {
      return invalidEntry(entry);
    }
    if (names.has(entry.name)) {
      throw new Error(`Duplicate enum value name ${JSON.stringify(entry.name)}.`);
    }
    names.add(entry.name);
    return 'value' in entry && typeof entry.value === 'string' ? { name: entry.name, value: entry.value } : { name: entry.name };
  });
}

const warnedLegacyEntries = new Set<string>();

/**
 * Earlier versions read any `NAME` or `NAME (value)` entry, the value being the text up to the last closing parenthesis.
 * Keep generating from them, without the characters that delimit entries or end the name, and ask to switch to structured entries.
 */
function parseLegacyEntry(entry: string): EnumValue | undefined {
  const match = /^([^\s,()"{}]+)(?:[ \t]*\(([^\r\n\u2028\u2029]*)\))?$/.exec(entry);
  if (!match) {
    return undefined;
  }
  const parsed = match[2] === undefined ? { name: match[1] } : { name: match[1], value: match[2] };
  if (!warnedLegacyEntries.has(entry)) {
    warnedLegacyEntries.add(entry);
    const suggestion = JSON.stringify([parsed]);
    process.emitWarning(
      `The enum entry ${JSON.stringify(entry)} of the entity JSON is read leniently. Use structured entries instead: ${suggestion}.`,
      { code: 'JHIPSTER_LEGACY_ENUM_ENTRY' },
    );
  }
  return parsed;
}

/** Keep existing entity JSON strings where they can represent the values without ambiguity. */
export function serializeEnumValues(values: EnumValue[]): EnumValues {
  if (values.length === 0) {
    return '';
  }
  const entries = parseEnumValues(values);
  if (entries.some(({ value }) => value !== undefined && (value === '' || /[",()\r\n\u2028\u2029]/.test(value)))) {
    return entries;
  }
  return entries.map(({ name, value }) => `${name}${value === undefined ? '' : ` (${value})`}`).join(',');
}
