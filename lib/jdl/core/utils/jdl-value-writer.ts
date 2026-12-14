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

/** The text of a documentation comment, with its terminator escaped so that it cannot end the comment early. */
export const escapeJDLComment = (comment: string): string => comment.replace(/\*\//g, String.raw`*\/`);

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
