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

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/**
 * Quote a value as a JDL string literal: the parser unescapes `\"` and `\\` only, other characters are kept as they are.
 * A lone surrogate can't be written in a JDL file, which is UTF-8.
 */
export const quoteJDLString = (value: string): string => {
  if (LONE_SURROGATE.test(value)) {
    throw new Error(`The value ${JSON.stringify(value)} contains a lone surrogate, which a JDL file can't hold.`);
  }
  return `"${value.replace(/["\\]/g, String.raw`\$&`)}"`;
};

/** The text of a documentation comment, with its terminator escaped so that it can't end the comment early. */
export const escapeJDLComment = (comment: string): string => comment.replaceAll('*/', String.raw`*\/`);
