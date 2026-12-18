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

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result as runResult, skipPrettierHelpers } from '#testing';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe.skip('blueprint support', () => testBlueprintSupport(generator));

  describe('with default configuration', () => {
    before(async () => {
      const res = await skipPrettierHelpers.runJHipster('app').withJHipsterConfig({});
      res.memFs = undefined as any;
      await runResult
        .createJHipster('entity')
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['Foo'])
        .withMockedSource();
    });

    it('should match source calls snapshot', () => {
      expect(runResult.sourceCallsArg).toMatchSnapshot();
    });

    it('should match files snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should correctly translate pages', () => {
      runResult.assertNoFileContent('src/main/webapp/app/entities/foo/list/foo.html', 'Translation missing for');
    });
  });

  describe('with additional languages', () => {
    before(async () => {
      await helpers
        .runJHipster('entity')
        .withJHipsterConfig({ nativeLanguage: 'en', languages: ['en', 'fr'] })
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['Foo'])
        .withMockedSource();
    });

    it('should write the translations of every language', () => {
      runResult.assertFile(['src/main/webapp/i18n/en/foo.json', 'src/main/webapp/i18n/fr/foo.json']);
    });
  });

  describe('with enableTranslation disabled', () => {
    before(async () => {
      await helpers
        .runJHipster('entity')
        .withJHipsterConfig({ enableTranslation: false })
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['Foo'])
        .withMockedSource();
    });

    it('should match source calls snapshot', () => {
      expect(runResult.sourceCallsArg).toMatchSnapshot();
    });

    it('should match files snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should correctly translate pages', () => {
      runResult.assertNoFileContent('src/main/webapp/app/entities/foo/list/foo.html', 'Translation missing for');
    });
  });

  describe('with the name of the built-in User entity', () => {
    it('should throw', async () => {
      // The error is caught: on a run that resolves, `rejects` fails while printing the run result, whose faker instance throws.
      const error = await helpers
        .runJHipster('entity')
        .withJHipsterConfig({})
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['User'])
        .withMockedSource()
        .then(
          () => undefined,
          (error: unknown) => error,
        );
      expect((error as Error | undefined)?.message).toBe('Is not possible to override built in User');
    });
  });

  describe('with a client-framework reserved entity name', () => {
    before(async () => {
      await helpers
        .runJHipster('entity')
        .withJHipsterConfig({})
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['Router'])
        .withMockedSource();
    });

    it('should keep unsuffixed Java class name and auto-suffix client files', () => {
      runResult.assertFile([
        'src/main/java/com/mycompany/myapp/domain/Router.java',
        'src/main/webapp/app/entities/router-jhi/list/router-jhi.ts',
        'src/main/webapp/app/entities/router-jhi/router-jhi.model.ts',
      ]);
    });
  });

  describe('with a TypeScript reserved entity name', () => {
    it('should reject when client generation is enabled', async () => {
      const error = await helpers
        .runJHipster('entity')
        .withJHipsterConfig({})
        .withJHipsterContextOptions()
        .withAnswers({ fieldAdd: false, relationshipAdd: false, service: 'no', dto: 'no', pagination: 'no' })
        .withArguments(['Export'])
        .withMockedSource()
        .then(
          () => undefined,
          (err: unknown) => err,
        );
      expect((error as Error | undefined)?.message).toContain('reserved');
    });
  });
});
