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

import BaseApplicationGenerator from '../../../base-application/generator.ts';
import { getEnumReferencesToWrite } from '../../../base-application/support/application-enums.ts';
import type { Source as CommonSource } from '../../../common/types.d.ts';
import { CLIENT_MAIN_SRC_DIR } from '../../../generator-constants.ts';
import {
  getEntityMenuTranslationValue,
  getEntityTranslationContext,
} from '../../../languages/generators/i18n-bootstrap/internal/entity-translations.ts';
import { getEnumClientRootFolders, getEnumTranslation } from '../../../languages/generators/i18n-bootstrap/internal/enum-translations.ts';
import { PROJECT_TRANSLATIONS_FOLDER } from '../../../languages/support/constants.ts';
import { ClientApplicationGenerator } from '../../generator.ts';

/** The translation files of the client, `<language>/<file>.json`, by the features of the application. */
const getClientTranslationFiles = (application: {
  generateUserRegistration?: boolean;
  withAdminUi?: boolean;
  generateUserTracker?: boolean;
  applicationTypeGateway?: boolean;
}): string[] => [
  'error',
  'login',
  'password',
  'register',
  'sessions',
  'settings',
  'global',
  'home',
  'reset',
  ...(application.generateUserRegistration ? ['activate'] : []),
  ...(application.withAdminUi ? ['configuration', 'logs', 'metrics', 'health'] : []),
  ...(application.generateUserTracker ? ['tracker'] : []),
  ...(application.applicationTypeGateway ? ['gateway'] : []),
];

export default class I18NGenerator extends ClientApplicationGenerator {
  declare readonly customObjectNames: readonly ['enums'];

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('languages');
    await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
    await this.dependsOnBootstrap('client');
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      migrateLanguages({ control }) {
        if (control.isJhipsterVersionLessThan('7.10.0')) {
          this.migrateLanguages({ in: 'id' });
        }
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get composing() {
    return this.asComposingTaskGroup({
      async bootstrap() {
        // Make sure generators languages callbacks are correctly initialized.
        const { clientFramework = 'no' } = this.jhipsterConfigWithDefaults;
        if (clientFramework !== 'no') {
          try {
            await this.dependsOnBootstrap(clientFramework);
          } catch {
            this.log.warn(`${clientFramework} bootstrap generator not found. Client languages may not be updated.`);
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      prepareForTemplates({ application, source }) {
        source.addEntityTranslationKey = keys => {
          // Each translation file is merged once, with all of its keys.
          const entitiesByLanguage: Record<string, Record<string, string>> = {};
          for (const { translationKey, translationValue, language } of [keys].flat()) {
            (entitiesByLanguage[language] ??= {})[translationKey] = translationValue;
          }
          for (const [language, entities] of Object.entries(entitiesByLanguage)) {
            application.mergeTranslation({
              languageTag: language,
              destinationFile: `${application.clientI18nDir}${language}/global.json`,
              translation: { global: { menu: { entities } } },
            });
          }
        };
      },
    });
  }

  get [ClientApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  // Public API method used by the getter and also by Blueprints
  get writing() {
    return this.asWritingTaskGroup({
      async writeClientTranslations({ application }) {
        await Promise.all(
          application.translationLanguages.map(({ languageTag }) =>
            this.writeFiles({
              templates: [
                {
                  condition: (data: any) => data.enableTranslation && (data.clientFrameworkVue || data.clientFrameworkReact),
                  sourceFile: `${CLIENT_MAIN_SRC_DIR}/i18n/index.js`,
                  destinationFile: data => `${data.clientI18nDir}${data.lang}/${data.lang}.js`,
                },
              ],
              context: {
                ...application,
                lang: languageTag,
              },
            }),
          ),
        );
        await this.writeFiles({
          templates: [
            {
              condition: (data: any) => data.enableTranslation && (data.clientFrameworkVue || data.clientFrameworkReact),
              sourceFile: 'build-plugins/i18n.ts',
              destinationFile: data => `${data.clientRootDir}build-plugins/i18n.ts`,
            },
          ],
          context: application,
        });
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      async writeGlobalTranslations({ application }) {
        // The entity commands keep the translation files the application has.
        if ((application.commandName === 'entity' || application.commandName === 'entities') && application.enableTranslation) return;
        // writing/postWriting priorities are skipped by entity command, we need to write global translations here
        application.writeTranslationFiles({
          files: getClientTranslationFiles(application),
          destinationFile: (languageTag, file) => `${application.clientI18nDir}${languageTag}/${file}.json`,
        });
        // The output templates of the translation files of the project, rendered for the client only: the generators read the
        // `.json` files beside them, merged into the translations.
        if (application.enableTranslation) {
          for (const { languageTag } of application.translationLanguages) {
            const folder = `${PROJECT_TRANSLATIONS_FOLDER}/${languageTag}/`;
            for (const path of this.globDestinationFiles(`${folder}*.json.ejs`)) {
              const file = path.slice(folder.length, -'.json.ejs'.length);
              this.fs.copyTpl(this.destinationPath(path), this.destinationPath(`${application.clientI18nDir}${languageTag}/${file}.json`), {
                ...application,
                lang: languageTag,
              });
            }
          }
        }
      },
      async writeEntityFiles({ application, entities }) {
        // The fields the clients skip have no translation.
        const entitiesToWriteTranslationFor = (application.filterEntitiesAndPropertiesForClient?.(entities) ?? entities).filter(
          entity => !entity.skipClient && !entity.builtInUser,
        );
        if (application.userManagement?.skipClient) {
          entitiesToWriteTranslationFor.push(application.userManagement);
        }

        // The translation of each entity, without the fields the clients skip, is built when it is written.
        const { clientI18nDir } = application;
        const destinationFile = (languageTag: string, file: string) => `${clientI18nDir}${languageTag}/${file}.json`;
        // No file is written without translation, so none is replaced.
        const clientFiles = application.enableTranslation ? getClientTranslationFiles(application) : [];
        for (const entity of entitiesToWriteTranslationFor.filter(entity => !entity.builtInUserManagement)) {
          // Loading the translation of an entity replaces the loaded file of its name.
          if (clientFiles.includes(entity.entityTranslationKey)) {
            throw new Error(
              `The translation file ${entity.entityTranslationKey}.json of the entity ${entity.name} would replace the translation file of the client of the same name: rename the entity or give it a client root folder, which prefixes the file.`,
            );
          }
          for (const { languageTag } of application.translationLanguages) {
            application.loadTranslation({
              languageTag,
              file: entity.entityTranslationKey,
              translation: application.getEntityTranslation(languageTag, getEntityTranslationContext(application, entity, languageTag)),
            });
          }
        }
        application.writeTranslationFiles({
          files: entitiesToWriteTranslationFor.map(entity =>
            entity.builtInUserManagement ? 'user-management' : entity.entityTranslationKey,
          ),
          destinationFile,
        });
      },
    });
  }

  get [BaseApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      sonar({ application, source }) {
        if (!application.enableTranslation) return;
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S2068-i18n',
          ruleKey: 'secrets:S2068',
          resourceKey: `${application.clientI18nDir}**/*.json`,
          comment: 'Rule secrets:S2068 is ignored, the translations hold the label of the password, not a password',
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return this.asPostWritingEntitiesTaskGroup({
      addEntities({ application, entities, source }) {
        const translationKeys = entities
          .filter(entity => !entity.skipClient && !entity.builtInUser && entity.entityTranslationKeyMenuPath.startsWith('global'))
          .flatMap(entity =>
            application.translationLanguages.map(({ languageTag }) => ({
              language: languageTag,
              translationKey: entity.entityTranslationKeyMenu,
              translationValue: getEntityMenuTranslationValue(entity),
            })),
          );
        if (translationKeys.length > 0) {
          source.addEntityTranslationKey?.(translationKeys);
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }

  migrateLanguages(languagesToMigrate: Record<string, string>) {
    const { languages, nativeLanguage } = this.jhipsterConfig;
    if (languagesToMigrate[nativeLanguage!]) {
      this.jhipsterConfig.nativeLanguage = languagesToMigrate[nativeLanguage!];
    }
    if (languages?.some(lang => languagesToMigrate[lang as string])) {
      this.jhipsterConfig.languages = languages.map(lang => languagesToMigrate[lang as string] ?? lang);
    }
  }

  get writingObjects() {
    return this.asWritingObjectsTaskGroup({
      writeEnumTranslations({ application, enums }) {
        // The translations loaded once the enums are prepared, of the entities the clients keep.
        const { i18nKeyRoot, clientI18nDir } = application;
        const { entities: entitiesToWrite } = this.options;
        const files = enums.flatMap(applicationEnum =>
          [
            ...getEnumClientRootFolders(
              getEnumReferencesToWrite(applicationEnum, entitiesToWrite).filter(({ entity }) => !entity.skipClient),
            ),
          ].map(entityClientRootFolder => getEnumTranslation(applicationEnum, entityClientRootFolder, i18nKeyRoot).file),
        );
        // No file is written without translation, so none is replaced.
        const clientFiles = application.enableTranslation ? getClientTranslationFiles(application) : [];
        const replacing = files.find(file => clientFiles.includes(file));
        if (replacing) {
          throw new Error(
            `The translation file ${replacing}.json of an enum would replace the translation file of the client of the same name: rename the enum or give its entities a client root folder, which prefixes the file.`,
          );
        }
        application.writeTranslationFiles({
          files,
          destinationFile: (languageTag, file) => `${clientI18nDir}${languageTag}/${file}.json`,
        });
      },
    });
  }

  get [BaseApplicationGenerator.WRITING_OBJECTS]() {
    return this.writingObjects;
  }
}
