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
 * Marks a documentation comment escaped by `escapeJDLComment`. It is not part of the comment text: `unescapeJDLComment`
 * removes it. A comment that does not start with it is kept as it is, as an existing JDL comment.
 */
export const JDL_COMMENT_ESCAPE_MARKER = '\uE000';

/**
 * The text of a documentation comment. A comment with a terminator is escaped and marked: a backslash as `\\` and a
 * terminator as `*\/`, so that the terminator cannot end the comment early. Other comments are kept as they are, so an
 * existing JDL comment keeps its literal backslashes. `unescapeJDLComment` restores the escaped text.
 */
export const escapeJDLComment = (comment: string): string => {
  if (!comment.includes('*/') && !comment.startsWith(JDL_COMMENT_ESCAPE_MARKER)) {
    return comment;
  }
  return JDL_COMMENT_ESCAPE_MARKER + comment.replaceAll('\\', String.raw`\\`).replaceAll('*/', String.raw`*\/`);
};

/** Restores a comment escaped by `escapeJDLComment`, and leaves any other comment as it is. */
export const unescapeJDLComment = (comment: string): string => {
  if (!comment.startsWith(JDL_COMMENT_ESCAPE_MARKER)) {
    return comment;
  }
  const escaped = comment.slice(JDL_COMMENT_ESCAPE_MARKER.length);
  let result = '';
  for (let index = 0; index < escaped.length; index++) {
    if (escaped[index] === '\\' && escaped[index + 1] === '\\') {
      result += '\\';
      index++;
    } else if (escaped[index] === '*' && escaped[index + 1] === '\\' && escaped[index + 2] === '/') {
      result += '*/';
      index += 2;
    } else {
      result += escaped[index];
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
