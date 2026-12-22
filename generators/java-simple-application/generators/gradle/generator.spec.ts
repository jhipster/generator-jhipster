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
import { join } from 'node:path';

import { CONTEXT_DATA_SOURCE_KEY } from '../../../base-simple-application/support/index.ts';
import { GENERATOR_JHIPSTER } from '../../../generator-constants.ts';

import type { Source as GradleSource } from './types.ts';

import { getGeneratorNamespace, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, runResult } from '#testing';

const generator = getGeneratorNamespace(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  describe('blueprint support', () => testBlueprintSupport(generator));
  describe('with valid configuration', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({
        baseName: 'existing',
        packageName: 'tech.jhipster',
      });
    });
    it('should generate only gradle files - snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });
    it('should set buildTool config', () => {
      runResult.assertJsonFileContent('.yo-rc.json', { [GENERATOR_JHIPSTER]: { buildTool: 'gradle' } });
    });
  });
  describe('with empty configuration', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig();
    });
    it('should generate only gradle files - snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });
    it('should set buildTool config', () => {
      runResult.assertJsonFileContent('.yo-rc.json', { [GENERATOR_JHIPSTER]: { buildTool: 'gradle' } });
    });
  });

  describe('with custom gradleVersion', () => {
    const gradleVersion = 'fooVersion';
    before(async () => {
      await helpers.runJHipster(generator).withSharedApplication({ gradleVersion }).withJHipsterConfig();
    });
    it('should set gradleVersion at gradle-wrapper.properties', () => {
      runResult.assertFileContent('gradle/wrapper/gradle-wrapper.properties', `-${gradleVersion}-`);
    });
  });

  describe('with a gradleVersion that ends the url of the distribution', () => {
    before(async () => {
      const gradleVersion = '9.0-bin.zip\ndistributionUrl=https\\://localhost/gradle-9.0';
      await helpers.runJHipster(generator).withSharedApplication({ gradleVersion }).withJHipsterConfig();
    });
    it('should keep a single distribution at gradle-wrapper.properties', () => {
      const lines = runResult.fs.read(`${runResult.cwd}/gradle/wrapper/gradle-wrapper.properties`).split('\n');
      expect(lines.filter(line => line.startsWith('distributionUrl='))).toHaveLength(1);
    });
  });

  describe('with Gradle applications in workspaces', () => {
    before(async () => {
      await helpers
        .runJHipster('workspaces')
        .withJHipsterConfig({ baseName: 'workspaces' })
        .withWorkspaceApplicationAtFolder('app1', { baseName: 'app1', buildTool: 'gradle', skipClient: true })
        .withWorkspaceApplicationAtFolder('app2', { baseName: 'app2', buildTool: 'gradle', skipClient: true })
        .withGenerateWorkspaceApplications();
    });
    it('should persist the build.gradle dependencies of every application', () => {
      const pendingDependencies = ['app1', 'app2'].map(
        folder =>
          (runResult.env.getContextMap(join(runResult.cwd, folder)).get(CONTEXT_DATA_SOURCE_KEY) as GradleSource)._gradleDependencies,
      );
      expect(pendingDependencies).toEqual([[], []]);
    });
  });
});
