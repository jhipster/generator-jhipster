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
import { describe, expect, it } from 'expect-node';

import { lookupCommandsConfigs } from './lookup-commands-configs.ts';
import type { JHipsterConfigs } from './types.ts';
import { validateConfigs } from './validate-configs.ts';

const configs = {
  port: { cli: { type: Number }, scope: 'storage' },
  flag: { cli: { type: Boolean }, scope: 'storage' },
  name: { cli: { type: String }, scope: 'storage' },
  items: { cli: { type: Array }, scope: 'storage' },
  jdlItems: { jdl: { type: 'list', tokenType: 'NAME' }, scope: 'storage' },
  stored: { cli: { type: String }, internal: { type: Array }, scope: 'storage' },
  converted: { cli: { type: (value: string) => value.split(',') }, scope: 'storage' },
  named: { cli: { type: { Array: (value: string) => value }.Array }, scope: 'storage' },
} as unknown as JHipsterConfigs;

describe('command - validate-configs', () => {
  const valid: Record<string, unknown[]> = {
    port: [8080, '8080', -1, '1.5', null, undefined],
    flag: [true, false, 'true', 'false'],
    name: ['app', '', 'a;b', false],
    items: [[], ['a']],
    jdlItems: [['a']],
    stored: [['a']],
    converted: ['a', ['a'], 1],
    named: ['a'],
    unknown: [{ any: 'value' }],
  };
  const invalid: Record<string, [string, unknown[]]> = {
    port: ['a number', ['', '8080;id', '8080\n', ' 8080', '0x10', '1e3', 'port', true, ['8080'], {}]],
    flag: ['a boolean', ['true;id', 'yes', '', 1, ['true']]],
    name: ['a string', [['a'], {}]],
    items: ['a list', ['a', {}, true]],
    jdlItems: ['a list', ['a']],
    stored: ['a list', ['a']],
  };

  for (const [name, values] of Object.entries(valid)) {
    for (const value of values) {
      it(`should accept the ${name} ${JSON.stringify(value)}`, () => {
        expect(() => validateConfigs(configs, 'storage', { [name]: value })).not.toThrow();
      });
    }
  }

  for (const [name, [description, values]] of Object.entries(invalid)) {
    for (const value of values) {
      it(`should refuse the ${name} ${JSON.stringify(value)}`, () => {
        expect(() => validateConfigs(configs, 'storage', { [name]: value })).toThrow(
          `The ${name} ${JSON.stringify(value)} is not valid, it must be ${description}.`,
        );
      });
    }
  }

  it('should check the ports of the applications', () => {
    for (const name of ['serverPort', 'gatewayServerPort', 'devServerPort', 'devServerPortProxy']) {
      expect(() => validateConfigs(lookupCommandsConfigs(), 'storage', { [name]: '8080, x' })).toThrow(
        `The ${name} "8080, x" is not valid`,
      );
    }
  });

  it('should not check the values of another scope', () => {
    expect(() => validateConfigs(configs, 'blueprint', { port: 'x' })).not.toThrow();
  });
});
