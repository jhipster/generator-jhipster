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
import { before, describe, expect, it } from 'expect-node';
import { basename, resolve } from 'node:path';

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  describe('with defaults options', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withMockedSource().withSharedApplication({}).withJHipsterConfig();
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.composedMockedGenerators).toMatchInlineSnapshot(`[]`);
    });
  });

  describe('the name of the application its users read', () => {
    const prepare = async (config: Record<string, unknown>) => {
      await helpers.runJHipster('jhipster:base-application:bootstrap').withJHipsterConfig({ baseName: 'myClinic', ...config });
      const { applicationName, applicationNameHtml, humanizedBaseName, projectDescription } = result.application as any;
      return { applicationName, applicationNameHtml, humanizedBaseName, projectDescription };
    };

    it('should be the humanized base name by default', async () => {
      expect(await prepare({})).toEqual({
        applicationName: 'My Clinic',
        applicationNameHtml: 'My Clinic',
        humanizedBaseName: 'My Clinic',
        projectDescription: 'Description for My Clinic',
      });
    });

    it('should be the humanized base name when it is empty', async () => {
      expect(await prepare({ applicationName: '' })).toMatchObject({ applicationName: 'My Clinic', applicationNameHtml: 'My Clinic' });
    });

    it('should be the configured one', async () => {
      expect(await prepare({ applicationName: "Clínica d'Ávila & Filhos" })).toEqual({
        applicationName: "Clínica d'Ávila & Filhos",
        applicationNameHtml: "Clínica d'Ávila &amp; Filhos",
        humanizedBaseName: 'My Clinic',
        projectDescription: "Description for Clínica d'Ávila & Filhos",
      });
    });
  });
});
