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
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('with defaults options', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig();
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should generate a valid checkstyle config', () => {
      result.assertNoFileContent('checkstyle.xml', 'TreeWalker');
      result.assertNoFileContent('checkstyle.xml', 'MissingJavadocMethod');
      result.assertNoFileContent('checkstyle.xml', 'allowMissingPropertyJavadoc');
      result.assertFileContent('checkstyle.xml', '<module name="Checker">');
      result.assertFileContent('checkstyle.xml', 'io.spring.nohttp.checkstyle.check.NoHttpCheck');
    });

    it('should compose with generators - snapshot', () => {
      expect(result.getComposedGenerators()).toMatchInlineSnapshot(`
[
  "jhipster:base-simple-application:sonar",
  "jhipster:java-simple-application:maven",
]
`);
    });
  });

  describe('with gradle build tool', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({ buildTool: 'gradle' });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should generate a valid checkstyle config', () => {
      result.assertNoFileContent('checkstyle.xml', 'TreeWalker');
      result.assertNoFileContent('checkstyle.xml', 'MissingJavadocMethod');
      result.assertNoFileContent('checkstyle.xml', 'allowMissingPropertyJavadoc');
      result.assertFileContent('checkstyle.xml', '<module name="Checker">');
      result.assertFileContent('checkstyle.xml', 'io.spring.nohttp.checkstyle.check.NoHttpCheck');
    });

    it('should generate a valid spotless target', () => {
      const gradleFile = 'buildSrc/src/main/groovy/jhipster.code-quality-conventions.gradle';
      result.assertFileContent(gradleFile, "target 'src/*/java/**/*.java'");
      result.assertNoFileContent(gradleFile, /target\s*=/);
    });

    it('should compose with generators - snapshot', () => {
      expect(result.getComposedGenerators()).toMatchInlineSnapshot(`
[
  "jhipster:base-simple-application:sonar",
  "jhipster:java-simple-application:gradle",
]
`);
    });
  });

  describe('coverage check of the maven build', () => {
    for (const fullCoverage of [true, false]) {
      it(`should ${fullCoverage ? '' : 'not '}be added with fullCoverage ${fullCoverage}`, async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators({ except: ['jhipster:java-simple-application:build-tool'] })
          .withMockedSource()
          .withJHipsterConfig({ buildTool: 'maven', fullCoverage } as any);

        const jacoco = (result.sourceCallsArg.addMavenDefinition as any[])
          .flatMap(({ pluginManagement }) => pluginManagement ?? [])
          .find(({ artifactId }) => artifactId === 'jacoco-maven-plugin');
        const goals = [...jacoco.additionalContent.matchAll(/<goal>(.*)<\/goal>/g)].map(([, goal]) => goal);
        expect(goals.includes('check')).toBe(fullCoverage);
        expect(goals.includes('merge')).toBe(fullCoverage);
        // Both agents replace the coverage of an earlier build.
        expect(jacoco.additionalContent.match(/<append>false<\/append>/g) ?? []).toHaveLength(fullCoverage ? 2 : 0);
      });
    }
  });
});
