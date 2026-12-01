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
import BaseApplicationGenerator from '../../../base-application/index.ts';
import { SERVER_MAIN_RES_DIR, SERVER_TEST_RES_DIR } from '../../../generator-constants.ts';
import type { Application as I18nApplication } from '../../../languages/generators/i18n-bootstrap/types.d.ts';
import type { Application as ServerApplication, Entity as ServerEntity } from '../../types.ts';

import { ERROR_TRANSLATION_FILES, errorMessagesProperties } from './internal/error-messages.ts';

/**
 * Writes the messages of the server, the e-mails of the accounts among them, to the `serverI18nDir` of the application:
 * `messages.properties`, and a file by language with the translation enabled. The test copies go to `serverI18nTestDir`
 * when the application has one.
 *
 * The file of each language is named by the locale suffix of Java (`messages_pt_BR.properties`), or by the language tag
 * (`messages_pt-br.properties`) with the `serverI18nFileNaming` of the application set to `languageTag`.
 *
 * The languages are the `languagesToGenerate` of the application, the native one only unless the languages generator is
 * composed: a backend without a client composes it when the translation is enabled, like spring-boot does.
 */
export default class ServerI18NGenerator extends BaseApplicationGenerator<ServerEntity, ServerApplication & Partial<I18nApplication>> {
  /** The messages files written, by path, with the language of their error messages. */
  #errorMessagesFiles = new Map<string, string>();

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('languages');
    await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
    await this.dependsOnBootstrap('server');
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writeMessages({ application }) {
        const { serverI18nDir, serverI18nTestDir, serverI18nFileNaming, enableTranslation, skipUserManagement } = application;
        if (!serverI18nDir) return;
        const { languagesToGenerateDefinition = [application.nativeLanguageDefinition] } = application;
        const languages =
          enableTranslation ? languagesToGenerateDefinition.filter(language => language?.javaLocaleMessageSourceSuffix) : [];
        // The test copies have templates of their own.
        const file = (suffix: string, { test = false, destination = `messages_${suffix}.properties` } = {}) => ({
          path: test ? SERVER_TEST_RES_DIR : SERVER_MAIN_RES_DIR,
          renameTo: () => `${test ? serverI18nTestDir : serverI18nDir}${destination}`,
          templates: [`i18n/messages_${suffix}.properties`],
        });
        // The templates are named by the locale suffix of Java, the files too unless they are named by the language tag.
        const languageFile = ({ javaLocaleMessageSourceSuffix, languageTag }: (typeof languages)[number], test = false) =>
          file(javaLocaleMessageSourceSuffix!, {
            test,
            destination: `messages_${serverI18nFileNaming === 'languageTag' ? languageTag : javaLocaleMessageSourceSuffix}.properties`,
          });
        const blocks = [
          { languageTag: 'en', block: file('en', { destination: 'messages.properties' }) },
          ...languages.map(language => ({ languageTag: language.languageTag, block: languageFile(language) })),
          ...(serverI18nTestDir ?
            [
              { languageTag: 'en', block: file('en', { test: true }) },
              ...(skipUserManagement ?
                []
              : languages.map(language => ({ languageTag: language.languageTag, block: languageFile(language, true) }))),
            ]
          : []),
        ];
        await this.writeFiles({ blocks: blocks.map(({ block }) => block), context: application });

        // With English among the languages, its test file is written twice: it gets its error messages once.
        this.#errorMessagesFiles = new Map(blocks.map(({ languageTag, block }) => [block.renameTo(), languageTag]));
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addErrorMessages({ application }) {
        // The server translates the message key of a problem with the translations of the client, its error keys.
        const { getWebappTranslationFile } = application;
        if (!getWebappTranslationFile) return;
        for (const [path, languageTag] of this.#errorMessagesFiles) {
          const errorMessages = errorMessagesProperties(ERROR_TRANSLATION_FILES.map(name => getWebappTranslationFile(languageTag, name)));
          if (!errorMessages) continue;
          this.editFile(path, content => `${content.trimEnd()}\n\n${errorMessages}\n`);
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }
}
