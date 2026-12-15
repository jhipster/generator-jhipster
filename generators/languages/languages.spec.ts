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

import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import { supportedLanguages } from './support/index.ts';

import { defaultHelpers as helpers, dryRunHelpers, result as runResult } from '#testing';

const generator = basename(import.meta.dirname);

const createClientProject = (options?: Parameters<ReturnType<typeof dryRunHelpers.runJHipster>['withOptions']>[0]) =>
  dryRunHelpers
    .runJHipster('app')
    .withMockedGenerators(['jhipster:server'])
    .withJHipsterConfig()
    .withOptions({
      ...options,
    });

const containsLanguageFiles = (languageValue: string) => {
  it(`creates expected files for ${languageValue}`, () => {
    runResult.assertFile([
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/activate.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/configuration.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/error.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/login.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/logs.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/home.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/metrics.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/password.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/register.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/sessions.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/settings.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/reset.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/user-management.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/health.json`,
      // `${SERVER_MAIN_RES_DIR}i18n/messages_${languageValue.replace(/-/g, '_').replace(/_[a-z]+$/g, lang => lang.toUpperCase())}.properties`,
    ]);
    runResult.assertNoFile([`${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/gateway.json`]);
  });
  it('contains 3 needles in global.json', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`,
      '"jhipster-needle-menu-add-element": "JHipster will add additional menu entries here (do not translate!)"',
    );
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`,
      '"jhipster-needle-menu-add-entry": "JHipster will add additional entities here (do not translate!)"',
    );
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`,
      '"jhipster-needle-menu-add-admin-element": "JHipster will add additional menu entries here (do not translate!)"',
    );
  });
};

const noLanguageFiles = (languageValue: string) => {
  it(`should not create files for ${languageValue}`, () => {
    runResult.assertNoFile([
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/activate.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/configuration.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/error.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/login.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/logs.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/home.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/metrics.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/password.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/register.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/sessions.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/settings.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/reset.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/user-management.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`,
      `${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/health.json`,
      // `${SERVER_MAIN_RES_DIR}i18n/messages_${languageValue.replace(/-/g, '_').replace(/_[a-z]+$/g, lang => lang.toUpperCase())}.properties`,
    ]);
    runResult.assertNoFile([`${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/gateway.json`]);
  });
  it('should not create global.json', () => {
    runResult.assertNoFile(`${CLIENT_MAIN_SRC_DIR}i18n/${languageValue}/global.json`);
  });
};

const containsLanguageInVueStore = (languageValue: string) => {
  it(`add language ${languageValue} into translation-store.ts`, () => {
    const langKey = languageValue.includes('-') ? `'${languageValue}'` : languageValue;
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/languages.ts`, `${langKey}: { name:`);
  });
};

describe('generator - languages', () => {
  describe('with languages and no enableTranslation in the configuration', () => {
    before(async () => {
      await dryRunHelpers
        .runJHipster('app')
        .withMockedGenerators(['jhipster:server'])
        .withJHipsterConfig({ nativeLanguage: 'en', languages: ['en', 'pt-br'] });
    });
    containsLanguageFiles('en');
    containsLanguageFiles('pt-br');
  });
  describe('Creates default i18n files', () => {
    supportedLanguages.forEach(language => {
      describe(`with prompts for ${language.name}`, () => {
        before(() =>
          helpers
            .runJHipster(generator)
            .withOptions({ ignoreNeedlesError: true })
            .withAnswers({
              enableTranslation: true,
              nativeLanguage: language.languageTag,
              languages: [language.languageTag],
            }),
        );
        containsLanguageFiles(language.languageTag);
      });
      describe(`with options for ${language.name}`, () => {
        before(() =>
          helpers
            .runJHipster(generator)
            .withArguments([language.languageTag])
            .withJHipsterConfig({ enableTranslation: true, nativeLanguage: language.languageTag })
            .withOptions({ ignoreNeedlesError: true }),
        );
        containsLanguageFiles(language.languageTag);
      });
    });
  });
  describe('should not create i18n files', () => {
    describe('for already generated native language', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'], baseName: 'jhipster' })
          .withOptions({ commandName: 'languages', ignoreNeedlesError: true }),
      );
      noLanguageFiles('fr');
    });
    describe('for already generated languages', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['en', 'fr'] })
          .withOptions({ commandName: 'languages', ignoreNeedlesError: true }),
      );
      noLanguageFiles('fr');
      noLanguageFiles('en');
    });
  });
  describe('should create default i18n files for the native language', () => {
    describe('using prompts', () => {
      before(() =>
        helpers.runJHipster(generator).withOptions({ ignoreNeedlesError: true }).withAnswers({
          enableTranslation: true,
          nativeLanguage: 'fr',
          languages: [],
        }),
      );
      containsLanguageFiles('fr');
    });
    describe('using arguments', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withLocalConfig({ enableTranslation: true })
          .withOptions({ ignoreNeedlesError: true })
          .withOptions({ nativeLanguage: 'fr', baseName: 'jhipster' }),
      );
      containsLanguageFiles('fr');
    });
    describe('when regenerating', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withLocalConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
          .withOptions({ ignoreNeedlesError: true })
          .withOptions({ regenerateLanguages: true, baseName: 'jhipster' }),
      );
      containsLanguageFiles('fr');
    });
  });
  describe('should create default i18n files for the native language and an additional language', () => {
    describe('by default', () => {
      before(() => helpers.runJHipster(generator).withJHipsterConfig().withOptions({ ignoreNeedlesError: true }));
      containsLanguageFiles('en');
    });
    describe('using prompts', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withOptions({ ignoreNeedlesError: true })
          .withAnswers({
            enableTranslation: true,
            nativeLanguage: 'fr',
            languages: ['en'],
          }),
      );
      it('creates expected configuration values', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            languages: ['fr', 'en'],
            nativeLanguage: 'fr',
            enableTranslation: true,
          },
        });
      });
      containsLanguageFiles('fr');
      containsLanguageFiles('en');
    });
    describe('using arguments', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withLocalConfig({ enableTranslation: true })
          .withArguments(['en'])
          .withOptions({ ignoreNeedlesError: true })
          .withOptions({ nativeLanguage: 'fr', baseName: 'jhipster' }),
      );
      containsLanguageFiles('fr');
      containsLanguageFiles('en');
    });
    describe('when regenerating', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['en', 'fr'] })
          .withOptions({ ignoreNeedlesError: true })
          .withOptions({ regenerateLanguages: true, baseName: 'jhipster' }),
      );
      it('creates expected configuration values', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            languages: ['fr', 'en'],
            nativeLanguage: 'fr',
            enableTranslation: true,
          },
        });
      });
      containsLanguageFiles('fr');
      containsLanguageFiles('en');
    });
  });
  describe('Creates default i18n files for more than one language', () => {
    describe('with prompts', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withOptions({ ignoreNeedlesError: true })
          .withAnswers({
            enableTranslation: true,
            nativeLanguage: 'fr',
            languages: ['fr', 'de'],
          }),
      );
      containsLanguageFiles('fr');
      containsLanguageFiles('de');
    });
    describe('with options', () => {
      before(() =>
        helpers
          .runJHipster(generator)
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'en' })
          .withOptions({ ignoreNeedlesError: true })
          .withArguments(['fr', 'de'])
          .withOptions({ baseName: 'jhipster' }),
      );
      it('creates expected configuration values', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            languages: ['en', 'fr', 'de'],
            nativeLanguage: 'en',
            enableTranslation: true,
          },
        });
      });
      containsLanguageFiles('fr');
      containsLanguageFiles('de');
    });
  });

  describe('Creates default i18n files for Vue applications', () => {
    describe('using prompts', () => {
      before(async () => {
        await createClientProject().withJHipsterConfig({
          clientFramework: 'vue',
          enableTranslation: true,
          nativeLanguage: 'en',
        });
        await helpers
          .runJHipsterInApplication('jhipster:languages')
          .withAnswers({
            languages: ['fr', 'de'],
          })
          .withOptions({
            commandName: 'languages',
          });
      });
      it('creates expected configuration values', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            languages: ['en', 'fr', 'de'],
            nativeLanguage: 'en',
            enableTranslation: true,
          },
        });
      });
      describe('for native language translation', () => {
        containsLanguageFiles('en');
        containsLanguageInVueStore('en');
      });
      describe('for additional languages translations', () => {
        containsLanguageFiles('fr');
        containsLanguageInVueStore('fr');
        containsLanguageFiles('de');
        containsLanguageInVueStore('de');
      });
    });

    describe('using arguments', () => {
      before(async () => {
        await createClientProject().withJHipsterConfig({
          clientFramework: 'vue',
          enableTranslation: true,
          nativeLanguage: 'en',
        });
        await helpers
          .runJHipsterInApplication('jhipster:languages')
          .withArguments(['fr', 'de'])
          .withOptions({
            baseName: 'jhipster',
          })
          .withOptions({
            commandName: 'languages',
          });
      });
      it('creates expected configuration values', () => {
        runResult.assertJsonFileContent('.yo-rc.json', {
          'generator-jhipster': {
            languages: ['en', 'fr', 'de'],
            nativeLanguage: 'en',
            enableTranslation: true,
          },
        });
      });
      describe('for native language translation', () => {
        containsLanguageFiles('en');
        containsLanguageInVueStore('en');
      });
      describe('for additional languages translations', () => {
        containsLanguageFiles('fr');
        containsLanguageInVueStore('fr');
        containsLanguageFiles('de');
        containsLanguageInVueStore('de');
      });
    });
  });
  describe('when adding a language to the client of an application', () => {
    for (const [clientFramework, languagesFile] of [
      ['angular', 'app/shared/language/find-language-from-key.pipe.ts'],
      ['react', 'app/config/translation.ts'],
      ['vue', 'app/config/languages.ts'],
    ] as const) {
      describe(`with ${clientFramework}`, () => {
        before(async () => {
          await createClientProject().withJHipsterConfig({
            clientFramework,
            enableTranslation: true,
            nativeLanguage: 'en',
            languages: ['en'],
          });
          await helpers.runJHipsterInApplication('jhipster:languages').withArguments(['de']).withOptions({ commandName: 'languages' });
        });

        it('should list the language in the client once', () => {
          const content = runResult.fs.read(`${runResult.env.cwd}/${CLIENT_MAIN_SRC_DIR}${languagesFile}`);
          expect(content.match(/\bde: \{ name:/g)).toHaveLength(1);
        });
      });
    }
  });

  describe('when adding a language to a project that already has some', () => {
    before(async () => {
      await createClientProject().withJHipsterConfig({
        clientFramework: 'vue',
        enableTranslation: true,
        nativeLanguage: 'en',
        languages: ['en', 'fr'],
      });
      await helpers
        .runJHipsterInApplication('jhipster:languages')
        // Only `de` is selected, `fr` is not: selecting languages only ever adds, it never removes a configured one.
        .withAnswers({ languages: ['de'] })
        .withOptions({ commandName: 'languages' });
    });

    it('should keep the already configured languages and add the new one', () => {
      runResult.assertJsonFileContent('.yo-rc.json', {
        'generator-jhipster': { languages: ['en', 'fr', 'de'] },
      });
    });
  });
});
