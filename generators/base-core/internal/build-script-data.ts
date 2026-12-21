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

import { type BuildScriptFilter, mergeBuildScriptFilters } from '../support/build-script-filters.ts';

/** The filters by their name: a filter registered with the name of another replaces what it sets, and adds its objects. */
export type BuildScriptFilters = Map<string, Partial<BuildScriptFilter>>;

const FALLBACK_FILES =
  /(?:^|\/)(?:pom\.xml|Jenkinsfile|\.gitlab-ci\.yml|azure-pipelines\.yml|(?:[^/]*\.)?Dockerfile[^/]*)$|\.(?:gradle|sh)$|(?:^|\/)(?:buildSrc|\.github\/workflows|\.circleci)\//;

/** The filter of the build scripts no registered filter takes: the strictest one, without objects. */
export const fallbackBuildScriptFilter: BuildScriptFilter = {
  files: file => FALLBACK_FILES.test(file),
  sanitize: value => value.replaceAll(/["'`\\;|&$<>(){}\r\n]/g, ''),
};

export const registerBuildScriptFilters = (filters: BuildScriptFilters, added: Record<string, Partial<BuildScriptFilter>>): void => {
  for (const [name, filter] of Object.entries(added)) {
    filters.set(name, mergeBuildScriptFilters({ [name]: filters.get(name) ?? {} }, { [name]: filter })[name]);
  }
};

/**
 * The filter of a file: the one named, else the first registered one with its path, else the fallback one for the path of a
 * build script. A registered filter without `files` or `sanitize` takes the ones of the fallback.
 */
export const findBuildScriptFilter = (filters: BuildScriptFilters, file: string, name?: string): BuildScriptFilter | undefined => {
  const path = file.replaceAll('\\', '/');
  const filter = name === undefined ? [...filters.values()].find(({ files }) => files?.(path)) : filters.get(name);
  if (name !== undefined && !filter) {
    throw new Error(`The build script filter ${name} of ${file} is not registered`);
  }
  if (filter) {
    return { ...fallbackBuildScriptFilter, ...filter };
  }
  return fallbackBuildScriptFilter.files(path) ? fallbackBuildScriptFilter : undefined;
};

type BuildScriptDataOptions = {
  filter: BuildScriptFilter;
  /** Strings kept as they are, like the version placeholders of the tests. */
  allowValue?: RegExp;
};

/**
 * The data of a build script template, so a value of the configuration cannot close a literal of the build script and append
 * code to it: every string is sanitized by the filter, and the objects the filter does not keep are removed, a template
 * reading one of them fails. The other values, like the booleans, the numbers and the functions, are kept.
 */
export const createBuildScriptData = <T extends object>(data: T, { filter, allowValue }: BuildScriptDataOptions): T => {
  const { objects = [], lazyObjects = [] } = filter;
  const sanitize = (value: string): string => (allowValue?.test(value) ? value : filter.sanitize(value));
  const copy = (value: unknown): unknown => {
    if (typeof value === 'string') return sanitize(value);
    if (Array.isArray(value)) return value.map(copy);
    if (value !== null && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
    }
    return value;
  };
  const proxies = new WeakMap<object, object>();
  const wrap = (target: object): object => {
    let proxy = proxies.get(target);
    if (!proxy) {
      proxy = new Proxy(target, {
        get(object, property, receiver) {
          const value = Reflect.get(object, property, receiver);
          if (typeof value === 'string') return sanitize(value);
          return value !== null && typeof value === 'object' ? wrap(value) : value;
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
    if (value === null || typeof value !== 'object') {
      filteredData[key] = copy(value);
    } else if (lazyObjects.includes(key)) {
      filteredData[key] = wrap(value);
    } else if (objects.includes(key)) {
      filteredData[key] = copy(value);
    }
  }
  return filteredData as T;
};
