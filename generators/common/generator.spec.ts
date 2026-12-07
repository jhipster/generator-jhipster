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
import { before, describe, expect, it } from 'expect-node';
import { basename } from 'node:path';

import Generator from './index.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { basicHelpers, defaultHelpers as helpers, runResult } from '#testing';

const generator = basename(import.meta.dirname);

const mockedGenerators = ['jhipster:git'];

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));
  checkEnforcements({ client: true }, generator);

  describe('with', () => {
    describe('--auth option', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withOptions({ auth: 'oauth2', skipServer: true })
          .withJHipsterConfig()
          .withMockedGenerators(mockedGenerators)
          .withSkipWritingPriorities();
      });

      it('should store authenticationType', () => {
        runResult.assertJHipsterConfigContent({
          authenticationType: 'oauth2',
          skipServer: true,
        });
      });
    });

    describe('default config', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig().withMockedGenerators(mockedGenerators);
      });

      it('should succeed - snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });

      it('should add generator-jhipster to package.json', () => {
        runResult.assertFileContent('package.json', 'generator-jhipster');
      });
    });
    describe('Custom prettier', () => {
      before(async () => {
        await basicHelpers
          .runJHipster(generator)
          .withJHipsterConfig({
            prettierTabWidth: 10,
          })
          .withMockedGenerators(mockedGenerators);
      });

      it('writes custom .prettierrc', () => {
        runResult.assertFileContent('.prettierrc', /tabWidth: 10/);
      });

      it('uses custom prettier formatting to js file', () => {
        runResult.assertFileContent('.lintstagedrc.cjs', / {10}'{/);
      });
    });
  });
});
