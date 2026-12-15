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

import { upperFirst } from '../../../utils/string-utils.ts';

/** A string as a JDL string: in quotes, a quote and a backslash escaped, as the parser unescapes them. */
export const quoteJDLString = (value: string): string => `"${value.replace(/["\\]/g, String.raw`\$&`)}"`;

/**
 * The text of a documentation comment, with backslashes and comment terminators escaped: a backslash as `\\` and a
 * terminator as `*\/`, so that the terminator cannot end the comment early. `unescapeJDLComment` restores both.
 */
export const escapeJDLComment = (comment: string): string => comment.replaceAll('\\', String.raw`\\`).replaceAll('*/', String.raw`*\/`);

/** Restores a comment escaped by `escapeJDLComment`. */
export const unescapeJDLComment = (comment: string): string => {
  let result = '';
  for (let index = 0; index < comment.length; index++) {
    if (comment[index] === '\\' && comment[index + 1] === '\\') {
      result += '\\';
      index++;
    } else if (comment[index] === '*' && comment[index + 1] === '\\' && comment[index + 2] === '/') {
      result += '*/';
      index += 2;
    } else {
      result += comment[index];
    }
  }
  return result;
};

/**
 * The annotations of an option, as the parser reads them back: `@Name` for `true` or no value, `@Name(value)` with a
 * string in quotes, and one annotation for each item of a list, an annotation repeated being read as a list.
 */
export const formatJDLAnnotations = (name: string, value: unknown): string[] =>
  [value].flat().map(item => {
    const annotation = `@${upperFirst(name)}`;
    if (item === true || item === null || item === undefined) return annotation;
    return `${annotation}(${typeof item === 'string' ? quoteJDLString(item) : String(item)})`;
  });
