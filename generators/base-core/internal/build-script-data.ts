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

import { types } from 'node:util';

/**
 * A filter of the data of the build scripts, the files that run when the project is built: their templates get the strings
 * of the data without the characters that close a literal, an element or a command, and only the objects the filter keeps.
 */
export type BuildScriptFilter = {
  /** The files of the filter, by their path relative to the project. */
  files: RegExp;
  /** The characters removed from every string, a global pattern. */
  unsafeCharacters: RegExp;
  /** The objects and the arrays of the data the templates read: the others are removed. Their strings are filtered when read. */
  objects?: string[];
};

/** The filters by their name: a filter registered with the name of another replaces what it sets, and adds its objects. */
export type BuildScriptFilters = Map<string, Partial<BuildScriptFilter>>;

export const SHELL_UNSAFE_CHARACTERS = /["'`\\;|&$<>()\r\n]/g;

/** The filter of the build scripts no registered filter takes: the strictest one, without objects. */
export const fallbackBuildScriptFilter: BuildScriptFilter = {
  files:
    /(?:^|\/)(?:pom\.xml|Jenkinsfile|\.gitlab-ci\.yml|azure-pipelines\.yml|(?:[^/]*\.)?Dockerfile[^/]*)$|\.(?:gradle|sh)$|(?:^|\/)(?:buildSrc|\.github\/workflows|\.circleci)\//,
  unsafeCharacters: /["'`\\;|&$<>(){}\r\n]/g,
};

export const registerBuildScriptFilters = (filters: BuildScriptFilters, added: Record<string, Partial<BuildScriptFilter>>): void => {
  for (const [name, filter] of Object.entries(added)) {
    const existing = filters.get(name);
    filters.set(name, { ...existing, ...filter, objects: [...new Set([...(existing?.objects ?? []), ...(filter.objects ?? [])])] });
  }
};

/**
 * The filter of a file: the one named, else the first registered one with its path, else the fallback one for the path of a
 * build script. A registered filter without `files` or `unsafeCharacters` takes the ones of the fallback.
 */
export const findBuildScriptFilter = (filters: BuildScriptFilters, file: string, name?: string): BuildScriptFilter | undefined => {
  const path = file.replaceAll('\\', '/');
  const filter = name === undefined ? [...filters.values()].find(({ files }) => files?.test(path)) : filters.get(name);
  if (name !== undefined && !filter) {
    throw new Error(`The build script filter ${name} of ${file} is not registered`);
  }
  if (filter) {
    return { ...fallbackBuildScriptFilter, ...filter };
  }
  return fallbackBuildScriptFilter.files.test(path) ? fallbackBuildScriptFilter : undefined;
};

/** A proxy must return the value itself of a read-only property that cannot be configured: it could not be filtered. */
const readOnlyObjects = (target: object): boolean =>
  Object.values(Object.getOwnPropertyDescriptors(target)).some(
    ({ configurable, writable, value }) =>
      !configurable && !writable && (typeof value === 'string' || (value !== null && typeof value === 'object')),
  );

/** A copy with the properties of a frozen object, to wrap in its place. */
const writableCopy = (target: object): object =>
  Array.isArray(target) ?
    Array.from(target)
  : Object.create(
      Object.getPrototypeOf(target),
      Object.fromEntries(
        Object.entries(Object.getOwnPropertyDescriptors(target)).map(([key, descriptor]) => [
          key,
          { ...descriptor, configurable: true, ...('value' in descriptor ? { writable: true } : {}) },
        ]),
      ),
    );

type BuildScriptDataOptions = {
  filter: BuildScriptFilter;
  /** Strings kept as they are, like the version placeholders of the tests. */
  allowValue?: RegExp;
};

/**
 * The data of a build script template, so a value of the configuration cannot close a literal of the build script and append
 * code to it: every string loses the characters the filter refuses, and the objects the filter does not keep are removed, a
 * template reading one of them fails. The strings of the kept objects are filtered when read. The other values, like the
 * booleans, the numbers and the functions, are kept.
 */
export const createBuildScriptData = <T extends object>(data: T, { filter, allowValue }: BuildScriptDataOptions): T => {
  const { unsafeCharacters, objects = [] } = filter;
  const proxies = new WeakMap<object, object>();
  const wrap = (target: object): object => {
    const filtered = (value: unknown): unknown => {
      if (typeof value === 'string') {
        return allowValue?.test(value) ? value : value.replaceAll(unsafeCharacters, '');
      }
      return value !== null && typeof value === 'object' ? wrap(value) : value;
    };
    let proxy = proxies.get(target);
    if (!proxy) {
      // The methods and the getters of these read their internal data from the object itself, never from a proxy of it.
      const builtin =
        types.isMap(target) ||
        types.isSet(target) ||
        types.isDate(target) ||
        types.isRegExp(target) ||
        types.isMapIterator(target) ||
        types.isSetIterator(target);
      proxy = new Proxy(readOnlyObjects(target) ? writableCopy(target) : target, {
        get(object, property, receiver) {
          if (builtin) {
            const value = Reflect.get(target, property);
            return typeof value === 'function' ? (...args: unknown[]) => filtered(value.apply(target, args)) : filtered(value);
          }
          const value = Reflect.get(object, property, receiver);
          return typeof property === 'symbol' ? value : filtered(value);
        },
      });
      proxies.set(target, proxy);
    }
    return proxy;
  };

  const filteredData: Record<string, unknown> = {};
  // Every enumerable property, the inherited ones included, as EJS copies its data.
  // eslint-disable-next-line no-restricted-syntax
  for (const key in data) {
    const value = (data as Record<string, unknown>)[key];
    if (typeof value === 'string') {
      filteredData[key] = allowValue?.test(value) ? value : value.replaceAll(unsafeCharacters, '');
    } else if (value === null || typeof value !== 'object') {
      filteredData[key] = value;
    } else if (objects.includes(key)) {
      filteredData[key] = wrap(value);
    }
  }
  return filteredData as T;
};
