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
import { before, describe, it } from 'expect-node';
import { basename } from 'node:path';

import Generator from './index.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result as runResult } from '#testing';

const GENERATOR_LANGUAGES = 'languages';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));
  checkEnforcements({ client: true }, generator);
  describe('languages migration', () => {
    describe('indonesian language', () => {
      before(() =>
        helpers
          .runJHipster(GENERATOR_LANGUAGES)
          .withSkipWritingPriorities()
          .withJHipsterConfig({
            jhipsterVersion: '7.9.3',
            enableTranslation: true,
            nativeLanguage: 'in',
            languages: ['in'],
            baseName: 'jhipster',
          })
          .commitFiles(),
      );
      it('should migrate in language to id', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            nativeLanguage: 'id',
            languages: ['id'],
          },
        });
      });
    });
  });
  for (const clientFramework of ['angular', 'react', 'vue'] as const) {
    describe(`with skipClient and ${clientFramework}`, () => {
      describe('composing', () => {
        before(() =>
          helpers
            .runJHipster('app')
            .withMockedGenerators(['jhipster:client:bootstrap', `jhipster:${clientFramework}:bootstrap`])
            .withJHipsterConfig({ skipClient: true, clientFramework, enableTranslation: true }),
        );
        it('should not compose the generators of the client', () => {
          runResult.assertGeneratorNotComposed('jhipster:client:bootstrap');
          runResult.assertGeneratorNotComposed(`jhipster:${clientFramework}:bootstrap`);
        });
      });
      before(() => helpers.runJHipster('app').withJHipsterConfig({ skipClient: true, clientFramework, enableTranslation: true }));
      it('should not update the languages of the client', () => {
        runResult.assertNoFile('src/main/webapp/i18n/en/_global.json');
        runResult.assertNoFile('src/main/webapp/app/shared/language/find-language-from-key.pipe.ts');
      });
    });
  }
});
