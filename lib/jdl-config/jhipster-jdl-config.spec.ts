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

import { lookupCommandsConfigs } from '../command/lookup-commands-configs.ts';
import { parseJDL } from '../jdl/core/parsing/index.ts';
import { createImporterFromContent } from '../jdl/jdl-importer.ts';

import { createJDLRuntime } from './jdl-runtime.ts';
import { buildJDLApplicationConfig, getDefaultJDLApplicationConfig, getDefaultJDLDeploymentConfig } from './jhipster-jdl-config.ts';

describe('jdl definitions', () => {
  // Every jdl option a generator declares belongs to one of the two trees: the application definitions are the options
  // reached from `app`, the deployment ones the options reached from `deployment`. An option declared by a generator
  // neither reaches is a mistake in a command's `import`s rather than in the definitions.
  it('should split every jdl option declared by a generator between the application and the deployment definitions', () => {
    const declared = Object.keys(lookupCommandsConfigs({ filter: config => Boolean(config.jdl) })).sort();
    const application = Object.keys(getDefaultJDLApplicationConfig().optionsTypes);
    const deployment = Object.keys(getDefaultJDLDeploymentConfig().optionsTypes);
    expect([...new Set([...application, ...deployment])].sort()).toEqual(declared);
  });

  it('should let a keyword be declared by both trees, each with its own definition', () => {
    // serviceDiscoveryType is declared by spring-boot and by deployment: the two grammars are lexed in modes of their
    // own, so it is a token of each, and neither tree needs to know what the other declares.
    const shared = Object.keys(getDefaultJDLApplicationConfig().optionsTypes).filter(
      name => name in getDefaultJDLDeploymentConfig().optionsTypes,
    );
    expect(shared).toEqual(['serviceDiscoveryType']);
  });

  it.skip('should match snapshot', () => {
    expect(getDefaultJDLApplicationConfig()).toMatchSnapshot();
  });

  describe('applicationType', () => {
    it('should accept an application type of a blueprint', () => {
      const state = createImporterFromContent('application { config { baseName mobile, applicationType expo } }').import();
      expect(state.exportedApplicationsWithEntities.mobile.config.applicationType).toBe('expo');
    });

    it('should check the application type with its pattern', () => {
      expect(() => createImporterFromContent('application { config { baseName mobile, applicationType Expo } }')).toThrow(
        /applicationType property name must match/,
      );
    });
  });

  describe('the pattern of an option', () => {
    const pattern = /^[a-z]+(\.[a-z]+)*$/;
    const definitions = buildJDLApplicationConfig({
      name: { pattern, jdl: { type: 'string', tokenType: 'NAME' }, scope: 'storage' },
      qualified: { pattern, jdl: { type: 'string', tokenType: 'qualifiedName' }, scope: 'storage' },
      text: { pattern, jdl: { type: 'string', tokenType: 'STRING' }, scope: 'storage' },
      quoted: { pattern: /^a"b$/g, jdl: { type: 'string', tokenType: 'STRING' }, scope: 'storage' },
      items: { pattern, jdl: { type: 'list', tokenType: 'list' }, scope: 'storage' },
      texts: { pattern, jdl: { type: 'quotedList', tokenType: 'quotedList' }, scope: 'storage' },
      deploymentType: { jdl: { type: 'string', tokenType: 'NAME' }, scope: 'storage' },
      written: { pattern, jdl: { type: 'string', tokenType: 'NAME', tokenValuePattern: /^[A-Z]+$/ }, scope: 'storage' },
    });
    const runtime = createJDLRuntime({ application: definitions, deployment: definitions });
    // The grammar of a deployment has no list of strings.
    const getMessages = (value: string) =>
      [
        `application { config { ${value} } }`,
        ...(value.startsWith('texts') ? [] : [`deployment { deploymentType kubernetes, ${value} }`]),
      ].map(content => parseJDL(content, runtime).diagnostics.map(({ message }) => message.split('\n')[0]));

    for (const value of [
      'name app',
      'qualified com.my.app',
      'text "my.app"',
      'text ""',
      String.raw`quoted "a\"b"`,
      'items [a, b]',
      'texts ["a.b", "c"]',
      'written APP',
    ]) {
      it(`should accept ${value}`, () => {
        expect(getMessages(value).flat()).toEqual([]);
      });
    }

    for (const [value, option, refused] of [
      ['name App', 'name', 'App'],
      ['qualified com.App', 'qualified', 'com.App'],
      ['text "my app"', 'text', 'my app'],
      ['items [a, B]', 'items', 'B'],
      ['texts ["a", "b;"]', 'texts', 'b;'],
      ['written app', 'written', 'app'],
    ]) {
      it(`should refuse ${value}`, () => {
        for (const messages of getMessages(value)) {
          expect(messages).toHaveLength(1);
          expect(messages[0]).toContain(`The ${option} property name must match: `);
          expect(messages[0]).toContain(`got ${refused}.`);
        }
      });
    }
  });

  it('should check the names of an application by the pattern the configuration has', () => {
    const { validatorConfig } = getDefaultJDLApplicationConfig();
    const configs = lookupCommandsConfigs();
    for (const name of ['baseName', 'packageName', 'jhiPrefix', 'entitySuffix', 'dtoSuffix', 'restDomainPrefix']) {
      expect(validatorConfig[name].pattern).toBeUndefined();
      expect(validatorConfig[name].valuePattern).toBe(configs[name].pattern);
    }
  });
});
