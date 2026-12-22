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

/**
 * A filter of the data of the build scripts, the files that run when the project is built: their templates get the strings
 * of the data sanitized, so a value cannot close a literal, an element or a command, and only the objects the filter keeps.
 */
export type BuildScriptFilter = {
  /** Whether a file is of the filter, by its path relative to the destination root, with `/` as separator. */
  files: (file: string) => boolean;
  /** The string a template gets for a string of the data, like without the characters that close a literal. */
  sanitize: (value: string) => string;
  /**
   * The objects and the arrays of the data the templates read, copied with their strings sanitized: the others are removed.
   * For plain data, without circular references.
   */
  objects?: string[];
  /**
   * The objects and the arrays of objects of the data that are data too, like the applications of a deployment: each one is
   * filtered as the data, by this filter.
   */
  dataObjects?: string[];
};

/** Removes the characters that close a literal, an argument or a command of a shell script, the spaces included. */
export const sanitizeShellValue = (value: string): string => value.replaceAll(/["'`\\;|&$<>()\s]/g, '');

const mergeNames = (existing: string[] = [], added: string[] = []): string[] => [...new Set([...existing, ...added])];

/**
 * Merges filters by their name, for the `buildScriptFilters` feature: a filter with the name of a previous one replaces what
 * it sets, and adds its objects. A generator gives its filters first and the ones of its features last.
 */
export const mergeBuildScriptFilters = (
  ...filters: (Record<string, Partial<BuildScriptFilter>> | undefined)[]
): Record<string, Partial<BuildScriptFilter>> => {
  const merged: Record<string, Partial<BuildScriptFilter>> = {};
  for (const [name, filter] of filters.flatMap(each => Object.entries(each ?? {}))) {
    const existing = merged[name];
    merged[name] = {
      ...existing,
      ...filter,
      objects: mergeNames(existing?.objects, filter.objects),
      dataObjects: mergeNames(existing?.dataObjects, filter.dataObjects),
    };
  }
  return merged;
};
