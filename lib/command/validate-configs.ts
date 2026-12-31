/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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
import type { JHipsterConfig, JHipsterConfigs } from './types.ts';

type TypeCheck = { description: string; isValid: (value: unknown) => boolean };

/**
 * The checks by the type of an option, the constructor itself: a function converting the value of the command line, whatever its name,
 * tells nothing of the stored one. A number or a boolean may be stored as a string, as older versions did.
 */
const typeChecks = new Map<unknown, TypeCheck>([
  [
    Number,
    {
      description: 'a number',
      isValid: value => typeof value === 'number' || (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value)),
    },
  ],
  [Boolean, { description: 'a boolean', isValid: value => typeof value === 'boolean' || value === 'true' || value === 'false' }],
  // Older versions stored `false` for the options without a choice.
  [String, { description: 'a string', isValid: value => typeof value !== 'object' }],
  [Array, { description: 'a list', isValid: value => Array.isArray(value) }],
]);

/** The types of the jdl definitions, for the options without another type. */
const jdlTypes: Record<string, unknown> = { boolean: Boolean, integer: Number, list: Array, quotedList: Array, string: String };

const getTypeCheck = ({ cli, internal, jdl }: JHipsterConfig): TypeCheck | undefined =>
  typeChecks.get(internal?.type ?? cli?.type ?? jdlTypes[jdl?.type ?? '']);

/** Checks the format of a value, or of every value of a list, an empty one being a value not set. `search` keeps no state in the pattern. */
export const matchesPattern = (pattern: RegExp, value: unknown): boolean =>
  [value].flat().every(item => typeof item !== 'string' || item === '' || item.search(pattern) !== -1);

/**
 * Checks the values stored in the scope have the type and the pattern their options declare: a value of another type, like a port with a
 * text, would generate broken files. The values not set, and the ones without an option, are not checked.
 */
export const validateConfigs = (configs: JHipsterConfigs, scope: JHipsterConfig['scope'], values: Record<string, unknown>): void => {
  for (const [name, value] of Object.entries(values)) {
    const config = Object.hasOwn(configs, name) ? configs[name] : undefined;
    if (config?.scope !== scope || value === undefined || value === null) continue;

    const check = getTypeCheck(config);
    if (check && !check.isValid(value)) {
      throw new Error(`The ${name} ${JSON.stringify(value)} is not valid, it must be ${check.description}.`);
    }
    if (config.pattern && !matchesPattern(config.pattern, value)) {
      throw new Error(`The ${name} ${JSON.stringify(value)} is not valid, it must match ${config.pattern}.`);
    }
  }
};
