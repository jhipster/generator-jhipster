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
import BaseApplicationGenerator from '../../../base-application/index.ts';
import { SERVER_MAIN_RES_DIR, SERVER_TEST_RES_DIR } from '../../../generator-constants.ts';
import type { Application as I18nApplication } from '../../../languages/generators/i18n-bootstrap/types.d.ts';
import type { Application as ServerApplication, Entity as ServerEntity } from '../../types.ts';

import { getMessagesPropertiesLines } from './internal/messages-properties.ts';

/**
 * Writes the messages of the server, the e-mails of the accounts among them, to the `serverI18nDir` of the application:
 * `messages.properties`, in English, and a file by language with the translation enabled. They are the `messages` backend
 * translation files the languages bootstrap loads, with the keys the generators merge. The test copies go to
 * `serverI18nTestDir` when the application has one.
 *
 * The file of each language is named by the locale suffix of Java (`messages_pt_BR.properties`), or by the language tag
 * (`messages_pt-br.properties`) with the `serverI18nFileNaming` of the application set to `languageTag`.
 *
 * The languages are the `languagesToGenerate` of the application, the native one only unless the languages generator is
 * composed: a backend without a client composes it when the translation is enabled, like spring-boot does.
 */
export default class ServerI18NGenerator extends BaseApplicationGenerator<ServerEntity, ServerApplication & I18nApplication> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('languages');
    await this.dependsOnBootstrap('server');
    // The messages are the backend translation files it loads.
    await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writeMessages({ application }) {
        const { serverI18nDir, serverI18nTestDir, serverI18nFileNaming, enableTranslation, skipUserManagement } = application;
        if (!serverI18nDir) return;
        const { languagesToGenerateDefinition = [application.nativeLanguageDefinition] } = application;
        const languages =
          enableTranslation ? languagesToGenerateDefinition.filter(language => language?.javaLocaleMessageSourceSuffix) : [];
        const languageFile = ({ javaLocaleMessageSourceSuffix, languageTag }: (typeof languages)[number]) =>
          `messages_${serverI18nFileNaming === 'languageTag' ? languageTag : javaLocaleMessageSourceSuffix}.properties`;
        const messages = [
          { languageTag: 'en', destination: 'messages.properties' },
          ...languages.map(language => ({ languageTag: language.languageTag, destination: languageFile(language) })),
        ];
        for (const { languageTag, destination } of messages) {
          const translation = application.getBackendTranslationFile(languageTag, 'messages');
          if (!translation) {
            throw new Error(`The backend messages of the language ${languageTag} are not loaded.`);
          }
          // A file by language, each with its messages.
          await this.writeFiles({
            blocks: [
              { path: SERVER_MAIN_RES_DIR, renameTo: () => `${serverI18nDir}${destination}`, templates: ['i18n/messages.properties'] },
            ],
            context: { ...application, messagesLines: getMessagesPropertiesLines(translation) },
          });
        }
        // The test copies have templates of their own, named by the locale suffix of Java.
        if (!serverI18nTestDir) return;
        const testFile = (suffix: string, destination = `messages_${suffix}.properties`) => ({
          path: SERVER_TEST_RES_DIR,
          renameTo: () => `${serverI18nTestDir}${destination}`,
          templates: [`i18n/messages_${suffix}.properties`],
        });
        const testFiles = [testFile('en')];
        if (!skipUserManagement) {
          testFiles.push(...languages.map(language => testFile(language.javaLocaleMessageSourceSuffix!, languageFile(language))));
          if (!enableTranslation && application.nativeLanguageDefinition.languageTag !== 'en') {
            // The users of the tests have the native language. Without its file, Java looks for the messages in the
            // language of the machine, and finds the english ones of the tests only in an english machine.
            testFiles.push(testFile('en', languageFile(application.nativeLanguageDefinition)));
          }
        }
        await this.writeFiles({
          blocks: testFiles,
          context: application,
        });
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }
}
