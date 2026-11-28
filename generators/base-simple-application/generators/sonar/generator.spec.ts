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
import { basename, resolve } from 'node:path';

import { asPostWritingTask } from '../../../base-application/support/task-type-inference.ts';

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result as runResult } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('with a Java backend', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig();
    });

    it('should write src as the sources and the tests, and its tests', () => {
      runResult.assertFileContent('sonar-project.properties', /^sonar\.sources = src\nsonar\.tests = src\n/m);
      runResult.assertFileContent('sonar-project.properties', /^sonar\.test\.inclusions = src\/test\/\*\*\/\*\.\*\n/m);
    });
  });

  describe('without a Java backend', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig().withSharedApplication({ backendType: 'NodeJS', backendTypeJavaAny: false });
    });

    it('should leave the sources and the tests to the other parts', () => {
      runResult.assertFileContent('sonar-project.properties', /^sonar\.sources =\nsonar\.tests =\n/m);
      runResult.assertFileContent('sonar-project.properties', /^sonar\.test\.inclusions =\n/m);
    });
  });

  describe('source apis', () => {
    describe('ignoreSonarRule', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig()
          .withMockedJHipsterGenerators()
          .withSkipWritingPriorities()
          .withFiles({
            'sonar-project.properties': ' ',
          })
          .withTask(
            'postWriting',
            asPostWritingTask(function ({ source }) {
              source.ignoreSonarRule!({ ruleId: 'ruleId', ruleKey: 'ruleKey', resourceKey: 'resourceKey', comment: 'comment' });
              source.ignoreSonarRule!({ ruleId: 'ruleId2', ruleKey: 'ruleKey2', resourceKey: 'resourceKey2', comment: 'comment 2' });
            }),
          );
      });

      it('should ignore sonar rule - snapshot', () => {
        expect(runResult.getSnapshot('**/sonar-project.properties')).toMatchSnapshot();
      });
    });
    describe('addSonarProperties', () => {
      describe('with empty properties', () => {
        before(async () => {
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig()
            .withMockedJHipsterGenerators()
            .withSkipWritingPriorities()
            .withFiles({
              'sonar-project.properties': ' ',
            })
            .withTask(
              'postWriting',
              asPostWritingTask(function ({ source }) {
                source.addSonarProperties!([{ key: 'sonar.new.property', value: 'newValue', comment: 'New property comment' }]);
              }),
            );
        });

        it('should ignore sonar rule - snapshot', () => {
          expect(runResult.getSnapshot('**/sonar-project.properties')).toMatchSnapshot();
        });
      });
      describe('with existing sonar.issue.ignore.multicriteria key', () => {
        before(async () => {
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig()
            .withMockedJHipsterGenerators()
            .withSkipWritingPriorities()
            .withFiles({
              'sonar-project.properties': '\n\nsonar.issue.ignore.multicriteria = ruleId, ruleId2',
            })
            .withTask(
              'postWriting',
              asPostWritingTask(function ({ source }) {
                source.addSonarProperties!([{ key: 'sonar.new.property', value: 'newValue', comment: 'New property comment' }]);
              }),
            );
        });

        it('should ignore sonar rule - snapshot', () => {
          expect(runResult.getSnapshot('**/sonar-project.properties')).toMatchSnapshot();
        });
      });
    });
  });
});
