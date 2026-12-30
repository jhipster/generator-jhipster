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
import { matchesPattern, validateConfigs } from './validate-configs.ts';

const configs = {
  port: { cli: { type: Number }, scope: 'storage' },
  flag: { cli: { type: Boolean }, scope: 'storage' },
  name: { cli: { type: String }, scope: 'storage' },
  items: { cli: { type: Array }, scope: 'storage' },
  jdlItems: { jdl: { type: 'list', tokenType: 'NAME' }, scope: 'storage' },
  stored: { cli: { type: String }, internal: { type: Array }, scope: 'storage' },
  prefix: { cli: { type: String }, pattern: /^[a-z]+$/, scope: 'storage' },
  prefixes: { cli: { type: Array }, pattern: /^[a-z]+$/, scope: 'storage' },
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
    prefix: ['app', '', false],
    prefixes: [[], ['a', 'b']],
    unknown: [{ any: 'value' }],
  };
  const invalid: Record<string, [string, unknown[]]> = {
    port: ['a number', ['', '8080;id', '8080\n', ' 8080', '0x10', '1e3', 'port', true, ['8080'], {}]],
    flag: ['a boolean', ['true;id', 'yes', '', 1, ['true']]],
    name: ['a string', [['a'], {}]],
    items: ['a list', ['a', {}, true]],
    jdlItems: ['a list', ['a']],
    stored: ['a list', ['a']],
    prefix: ['a string', [['app']]],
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

  for (const [name, value] of [
    ['prefix', 'a;b'],
    ['prefix', 'app\n'],
    ['prefixes', ['a', 'b;c']],
  ] as const) {
    it(`should refuse the ${name} ${JSON.stringify(value)} not matching the pattern`, () => {
      expect(() => validateConfigs(configs, 'storage', { [name]: value })).toThrow(
        `The ${name} ${JSON.stringify(value)} is not valid, it must match /^[a-z]+$/.`,
      );
    });
  }

  const names: Record<string, { accepted: string[]; refused: string[] }> = {
    baseName: { accepted: ['app', 'my-app', 'MyApp_2', 'my.app'], refused: ['my app', "app'", '../app'] },
    packageName: {
      accepted: ['com.mycompany.myapp', 'JhipsterSampleApplication'],
      refused: ['com.my-company', 'com..app', 'com.app;', '1com'],
    },
    packageFolder: { accepted: ['com/mycompany/myapp', 'com/mycompany/'], refused: ['../com', 'com//app', '/com'] },
    jhiPrefix: { accepted: ['jhi', 'my-prefix'], refused: ["x'", 'my prefix', '1x'] },
    entitySuffix: { accepted: ['', 'Entity', 'My_Entity', '_Entity', '2'], refused: ['Entity {', 'En-tity'] },
    dtoSuffix: { accepted: ['DTO', '_DTO'], refused: ['DTO {', 'D.TO'] },
    clientRootDir: { accepted: ['client/', 'src/main/webapp', '../client/', './'], refused: ['my client/', '/client', "client'"] },
    restDomainPrefix: { accepted: ['', 'Rest'], refused: ['Rest<', 'my-rest'] },
  };
  for (const [name, { accepted, refused }] of Object.entries(names)) {
    it(`should check the format of the ${name}`, () => {
      for (const value of accepted) {
        expect(() => validateConfigs(lookupCommandsConfigs(), 'storage', { [name]: value })).not.toThrow();
      }
      for (const value of refused) {
        expect(() => validateConfigs(lookupCommandsConfigs(), 'storage', { [name]: value })).toThrow(
          `The ${name} ${JSON.stringify(value)} is not valid, it must match`,
        );
      }
    });
  }

  it('should keep no state in a pattern with a global or a sticky flag', () => {
    for (const pattern of [/^[a-z]+$/g, /^[a-z]+$/y]) {
      expect([matchesPattern(pattern, ['app', 'app']), matchesPattern(pattern, 'app'), matchesPattern(pattern, 'App')]).toEqual([
        true,
        true,
        false,
      ]);
    }
  });

  it('should not check the values of another scope', () => {
    expect(() => validateConfigs(configs, 'blueprint', { port: 'x' })).not.toThrow();
  });
});
