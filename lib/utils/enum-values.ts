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

// A name, with its text in parentheses, which may have commas and parentheses: it ends at the one followed by another value.
const ENUM_ENTRY = /(?:^|,)([^,(]*(?:\(.*?\)(?=\s*(?:$|,\s*[^\s,()]*\s*(?:[(,]|$)))|[^,]*))/gs;
const ENUM_VALUE_WITH_TEXT = /^([^(]+?)\s*\((.*)\)$/s;

/** Splits the values at the commas out of parentheses, undefined when a parenthesis has no pair, like in `A (a) b)`. */
const splitOutOfParentheses = (values: string): string[] | undefined => {
  const entries = [''];
  let depth = 0;
  for (const character of values) {
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (depth < 0) return undefined;
    if (character === ',' && depth === 0) {
      entries.push('');
    } else {
      entries[entries.length - 1] += character;
    }
  }
  return depth === 0 ? entries : undefined;
};

/** Splits the values of an enum as declared (`A,B (b)`), each one trimmed. The text of a value may have commas. */
export const splitEnumValues = (values: string): string[] =>
  (splitOutOfParentheses(values) ?? Array.from(values.matchAll(ENUM_ENTRY), ([, entry]) => entry)).map(entry => entry.trim());

/** Splits a value of an enum as declared (`B (b)`) into its name and its text, undefined when it has none or an empty one. */
export const parseEnumValue = (enumValue: string): { name: string; value?: string } => {
  const [, name = enumValue, value] = ENUM_VALUE_WITH_TEXT.exec(enumValue) ?? [];
  if (name.includes('(')) {
    throw new Error(`The value ${enumValue} of an enum is not valid, its text must be between parentheses.`);
  }
  return { name, value: value || undefined };
};
