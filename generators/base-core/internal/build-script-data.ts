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

import { readFileSync } from 'node:fs';

/** The kind of a build script, a file that runs when the project is built: each one refuses the characters that close its literals. */
export type BuildScriptType = 'gradle' | 'pom' | 'shell' | 'dockerfile' | 'ci';

export type BuildScriptOption = BuildScriptType | { type: BuildScriptType; allow?: string[] };

const SHELL_UNSAFE_CHARACTERS = /["'`\\;|&$<>()\r\n]/;

/** The characters that let a value close a literal, an element or a command of each kind of build script. */
export const BUILD_SCRIPT_UNSAFE_CHARACTERS: Record<BuildScriptType, RegExp> = {
  gradle: /["'\\$\r\n]/,
  pom: /[<>\r\n]/,
  shell: SHELL_UNSAFE_CHARACTERS,
  dockerfile: SHELL_UNSAFE_CHARACTERS,
  ci: /["'`\\;|&$<>(){}\r\n]/,
};

/** The kind of the files a generated project runs when it is built, by their path. */
export const guessBuildScriptType = (file: string): BuildScriptType | undefined => {
  const path = file.replaceAll('\\', '/');
  if (/(?:^|\/)pom\.xml$/.test(path)) return 'pom';
  if (/\.gradle$/.test(path) || /(?:^|\/)buildSrc\//.test(path)) return 'gradle';
  if (/\.sh$/.test(path)) return 'shell';
  if (/(?:^|\/)(?:[^/]*\.)?Dockerfile[^/]*$/.test(path)) return 'dockerfile';
  if (
    /(?:^|\/)(?:Jenkinsfile|\.gitlab-ci\.yml|azure-pipelines\.yml)$/.test(path) ||
    /(?:^|\/)(?:\.github\/workflows|\.circleci)\//.test(path)
  ) {
    return 'ci';
  }
  return undefined;
};

export type BuildScriptViolation = {
  /** The file being rendered. */
  file: string;
  type: BuildScriptType;
  /** The path of the value in the template data, like `gradleDevelocityHost`. */
  path: string;
  value: string;
};

const EJS_TAG_PATTERN = /<%[-=_]?([\s\S]*?)[-_]?%>/g;
const IDENTIFIER_PATTERN = /(?<![.\w$])[A-Za-z_$][\w$]*/g;
const templateIdentifiers = new Map<string, Set<string>>();

/** The identifiers the EJS tags of a template name, read from its source: the properties of the data it can render. */
export const getTemplateIdentifiers = (templateFile: string): Set<string> => {
  let identifiers = templateIdentifiers.get(templateFile);
  if (!identifiers) {
    identifiers = new Set();
    for (const [, code] of readFileSync(templateFile, 'utf8').matchAll(EJS_TAG_PATTERN)) {
      for (const [identifier] of code.matchAll(IDENTIFIER_PATTERN)) {
        identifiers.add(identifier);
      }
    }
    templateIdentifiers.set(templateFile, identifiers);
  }
  return identifiers;
};

type BuildScriptDataOptions = {
  /** The source of the template, its EJS tags name the properties to check. */
  templateFile: string;
  /** The file being rendered, told in the violation. */
  file: string;
  buildScript: BuildScriptOption;
  /** Values that are not checked, like the version placeholders of the tests. */
  allowValue?: RegExp;
  /** Called for each value with the characters; throws by default. */
  onViolation?: (violation: BuildScriptViolation) => void;
};

export const buildScriptViolationMessage = ({ file, type, path, value }: BuildScriptViolation): string =>
  `The value of ${path} rendered into the ${type} build script ${file} contains characters a build script could run: ${JSON.stringify(value)}`;

const throwViolation = (violation: BuildScriptViolation): never => {
  throw new Error(buildScriptViolationMessage(violation));
};

/**
 * Checks the data of a build script template, so a value of the configuration cannot close a literal of the build script and
 * append code to it: a string with the characters its kind refuses fails the rendering.
 *
 * Only the properties the EJS tags of the template name are checked: the data holds every property of the application, most
 * of them never rendered into a build script. A string is checked at once; an object or an array is returned wrapped, and
 * the strings the template reads from it are checked when read, so a loop over the applications of a deployment checks the
 * properties it writes, not every property of each application. A value reached another way, like through an included
 * template, is not checked.
 */
export const createBuildScriptData = <T extends object>(
  data: T,
  { templateFile, file, buildScript, allowValue, onViolation = throwViolation }: BuildScriptDataOptions,
): T => {
  const { type, allow = [] } = typeof buildScript === 'string' ? { type: buildScript } : buildScript;
  const unsafe = BUILD_SCRIPT_UNSAFE_CHARACTERS[type];
  const check = (value: string, path: string) => {
    if (unsafe.test(value) && !allow.includes(path) && !allowValue?.test(value)) {
      onViolation({ file, type, path, value });
    }
  };
  const proxies = new WeakMap<object, object>();
  const wrap = (target: object, path: string): object => {
    let proxy = proxies.get(target);
    if (!proxy) {
      proxy = new Proxy(target, {
        get(object, property, receiver) {
          const value = Reflect.get(object, property, receiver);
          if (typeof property === 'symbol' || value === null || (typeof value !== 'string' && typeof value !== 'object')) {
            return value;
          }
          const valuePath = `${path}.${property}`;
          if (typeof value === 'string') {
            check(value, valuePath);
            return value;
          }
          // A proxy must return the value itself of a read-only property that cannot be configured.
          const descriptor = Reflect.getOwnPropertyDescriptor(object, property);
          if (descriptor && !descriptor.configurable && !descriptor.writable) {
            return value;
          }
          return wrap(value, valuePath);
        },
      });
      proxies.set(target, proxy);
    }
    return proxy;
  };

  const wrapped = new Map<string, object>();
  for (const identifier of getTemplateIdentifiers(templateFile)) {
    const value = (data as Record<string, unknown>)[identifier];
    if (typeof value === 'string') {
      check(value, identifier);
    } else if (value !== null && typeof value === 'object') {
      wrapped.set(identifier, wrap(value, identifier));
    }
  }
  if (wrapped.size === 0) {
    return data;
  }
  return new Proxy(data, {
    get(object, property, receiver) {
      return (typeof property === 'string' && wrapped.get(property)) || Reflect.get(object, property, receiver);
    },
  });
};
