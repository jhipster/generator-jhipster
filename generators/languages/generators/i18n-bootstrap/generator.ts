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

import ejs from 'ejs';
import merge from 'lodash-es/merge.js';

import { mutateDefaults } from '../../../../lib/utils/index.ts';
import BaseApplicationGenerator from '../../../base-application/index.ts';
import { ENUMS_CUSTOM_OBJECT } from '../../../base-application/support/application-enums.ts';
import { CLIENT_MAIN_SRC_DIR } from '../../../generator-constants.ts';
import { getWebappTranslationFile } from '../../support/common-translation-files.ts';
import { PROJECT_TRANSLATIONS_FOLDER } from '../../support/constants.ts';
import { findLanguageForTag } from '../../support/languages.ts';
import TranslationData from '../../translation-data.ts';
import type { Application as LanguagesApplication, Entity as LanguagesEntity, Source as LanguagesSource } from '../../types.ts';

import { backendTranslationFolder, getBackendTranslationPreparation } from './internal/backend-translations.ts';
import {
  type EntityTranslationTexts,
  buildEntityTranslation,
  getEntityMenuTranslationValue,
  getEntityTranslationContext,
} from './internal/entity-translations.ts';
import { getEnumClientRootFolders, getEnumTranslation } from './internal/enum-translations.ts';
import { getWebappTranslationPreparation } from './internal/webapp-translations.ts';
import { findTranslationSource, findTranslationSources, prepareTranslation } from './support/translation-file.ts';
import type { Application as I18nApplication, TranslationFiles } from './types.d.ts';

const FALLBACK_LANGUAGE = 'en';

/**
 * Prepares the translations of the application, whichever generator writes them: `translationLanguages` are the languages
 * translated, `loadTranslationFiles` loads all the files of each of them, `loadTranslation` loads a translation a generator gives,
 * like the translation of an entity, `writeTranslationFiles` writes the loaded files the application uses when it is translated, and
 * `getWebappTranslation` gives the translation of a key: the native language and English, its fallback, are read without a file.
 * Once each entity is prepared, the translations of the entity and of its menu entry are loaded, and once the enums are
 * prepared, the translation of each enum, rooted at `i18nKeyRoot`, for every entity and field: the generator writing
 * them keeps the ones it uses. The entity commands read the translation files the application has, and the translations
 * the generators load take over them.
 * The translation files of the project, `.blueprint/i18n/<language>/<file>.json`, read while preparing, are merged into the
 * translations, before any generator reads them, of the server and of the client: into the loaded file of the same name, like
 * `_global.json` for a common one of the client, the translation of an entity of the same name, and the keys of a
 * translation a generator loads or merges. Their `<file>.json.ejs` output templates are the client's, which renders them.
 * The backend translation files, `backend/i18n/<language>/<file>.json`, like the messages of the server, are loaded for the
 * translated languages and English, the messages of the default locale, when the application has a backend:
 * `mergeBackendTranslation` merges the keys a generator adds into them, and `getBackendTranslationFile` gives each one to
 * the backend writing it.
 * The backend and the client translations are two trees with different owners, kept apart: a key of one, like
 * `error.title`, can have another meaning in the other, and a translation merged into one never changes the other. The
 * backend keys are the ones its code reads, the keys of the messages of the server.
 */
export default class I18nBootstrapGenerator extends BaseApplicationGenerator<
  LanguagesEntity,
  LanguagesApplication<LanguagesEntity> & I18nApplication & { clientI18nDir?: string },
  any,
  any,
  LanguagesSource
> {
  declare readonly customObjectNames: readonly ['enums'];

  translationData!: TranslationData;
  /** The translation files loaded, by language and by the name of the file. */
  loadedTranslations: Record<string, Record<string, Record<string, any>>> = {};
  /** The translation files of the project, by language and by the name of the file. */
  projectTranslations: Record<string, Record<string, Record<string, any>>> = {};
  /** The translations the generators loaded, newer than the translation files the entity commands read. */
  generatorTranslations: { languageTag: string; translation: Record<string, any> }[] = [];
  /** The backend translation files loaded, by language and by the name of the file. */
  loadedBackendTranslations: Record<string, Record<string, Record<string, any>>> = {};
  /** The backend translations merged before the backend translation files are loaded, merged once they are. */
  pendingBackendTranslations: Parameters<I18nApplication['mergeBackendTranslation']>[0][] = [];
  backendTranslationsLoaded = false;

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('languages');
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      prepareTranslations({ application }) {
        mutateDefaults(application, { translations: () => ({}) });
        this.translationData = new TranslationData({ generator: this, translations: application.translations });
        mutateDefaults(application, {
          // The native language and English, its fallback, are read when the application is not translated.
          translationLanguages: ({ enableTranslation, languagesToGenerateDefinition, nativeLanguage, supportedLanguages }) =>
            enableTranslation && languagesToGenerateDefinition ? languagesToGenerateDefinition : (
              [...new Set([nativeLanguage, FALLBACK_LANGUAGE])].map(languageTag => findLanguageForTag(languageTag, supportedLanguages)!)
            ),
          // The backend writes its English messages whatever the languages, the ones of its default locale.
          backendTranslationLanguages: ({ translationLanguages, supportedLanguages }) =>
            translationLanguages.some(language => language.languageTag === FALLBACK_LANGUAGE) ? translationLanguages : (
              [...translationLanguages, findLanguageForTag(FALLBACK_LANGUAGE, supportedLanguages)!]
            ),
          mergeBackendTranslation: () => (arg: Parameters<I18nApplication['mergeBackendTranslation']>[0]) =>
            this.mergeBackendTranslation(arg),
          getBackendTranslationFile: () => (languageTag: string, file: string) => this.loadedBackendTranslations[languageTag]?.[file],
          getEntityTranslation: () => (languageTag: string, entity: Record<string, any>) => this.getEntityTranslation(languageTag, entity),
          loadTranslationFiles: () => (files: TranslationFiles) => this.loadTranslationFiles(application, files),
          writeTranslationFiles: () => (arg: Parameters<I18nApplication['writeTranslationFiles']>[0]) =>
            this.writeTranslationFiles(application, arg),
          getWebappTranslation: () => (key: string, data?: Record<string, any>) => this.translationData.getClientTranslation(key, data),
          loadTranslation:
            () =>
            ({ languageTag, file, translation }: Parameters<I18nApplication['loadTranslation']>[0]) => {
              translation = this.withProjectKeys(languageTag, translation);
              if (file) {
                (this.loadedTranslations[languageTag] ??= {})[file] = translation;
              }
              this.generatorTranslations.push({ languageTag, translation });
              this.mergeLoadedTranslation(application, languageTag, translation);
            },
          mergeTranslation:
            () =>
            ({ languageTag, destinationFile, translation }: Parameters<I18nApplication['mergeTranslation']>[0]) => {
              translation = this.withProjectKeys(languageTag, translation);
              this.mergeLoadedTranslation(application, languageTag, translation);
              if (application.enableTranslation) {
                this.mergeDestinationJson(destinationFile, translation);
              }
            },
        });
      },
      readProjectTranslations() {
        // Read while preparing: the translations a generator loads once an entity is prepared take the keys of the project.
        const folder = `${PROJECT_TRANSLATIONS_FOLDER}/`;
        for (const path of this.globDestinationFiles(`${folder}*/*.json`)) {
          const [languageTag, fileName] = path.slice(folder.length).split('/');
          (this.projectTranslations[languageTag] ??= {})[fileName.slice(0, -'.json'.length)] = this.readDestinationJSON(path) as Record<
            string,
            any
          >;
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      loadEntityTranslations({ application, entity }) {
        // Read once the entity is prepared, before any file is written: the files of an application not translated read them.
        // Every field of every entity is read, whichever generator uses it: the client writes the fields it keeps.
        if (entity.builtInUser || entity.builtInUserManagement) return;
        // The translations of its enums are read once the enums are prepared.
        const { nativeLanguage } = application;
        for (const { languageTag } of application.translationLanguages) {
          // Loaded without a file, a translation is read for the native language and English, its fallback, only.
          if (languageTag !== nativeLanguage && languageTag !== FALLBACK_LANGUAGE) continue;
          application.loadTranslation({
            languageTag,
            translation: application.getEntityTranslation(languageTag, getEntityTranslationContext(application, entity, languageTag)),
          });
          if (entity.entityTranslationKeyMenuPath.startsWith('global')) {
            // Read only: merged into the global file by the needle of the menu, once the entities are written.
            application.loadTranslation({
              languageTag,
              translation: { global: { menu: { entities: { [entity.entityTranslationKeyMenu]: getEntityMenuTranslationValue(entity) } } } },
            });
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      loadWebappTranslations({ application }) {
        // Every translation file of the webapp is loaded, the files the client writes are chosen when writing.
        if (!application.clientI18nDir) return;
        application.loadTranslationFiles({
          templatesFolders: this.jhipsterTemplatesFolders,
          folder: languageTag => `${CLIENT_MAIN_SRC_DIR}i18n/${languageTag}`,
          loadedName: getWebappTranslationFile,
          ...getWebappTranslationPreparation(application),
          context: application,
        });
      },
      loadBackendTranslations({ application }) {
        // Every backend translation file is loaded, the backend writes the ones it uses.
        if (!(application as { serverI18nDir?: string }).serverI18nDir) return;
        for (const { languageTag } of application.backendTranslationLanguages) {
          this.loadedBackendTranslations[languageTag] = this.readTranslationFiles(languageTag, {
            templatesFolders: this.jhipsterTemplatesFolders,
            folder: backendTranslationFolder,
            ...getBackendTranslationPreparation(application),
            context: application,
          });
        }
        this.backendTranslationsLoaded = true;
        for (const translation of this.pendingBackendTranslations.splice(0)) {
          this.mergeBackendTranslation(translation);
        }
      },
      loadExistingTranslations({ application }) {
        // The entity commands write the translations of their entities only: the files the application has are read.
        const { clientI18nDir, commandName, enableTranslation, nativeLanguage } = application as any;
        if (!clientI18nDir || !enableTranslation || (commandName !== 'entity' && commandName !== 'entities')) return;
        for (const languageTag of new Set([nativeLanguage, FALLBACK_LANGUAGE])) {
          for (const file of this.globDestinationFiles(`${clientI18nDir}${languageTag}/*.json`)) {
            this.mergeLoadedTranslation(application, languageTag, this.readDestinationJSON(file) as Record<string, any>);
          }
        }
        // The translations the generators loaded, like the ones of the entities, are newer than the files: they take over.
        for (const { languageTag, translation } of this.generatorTranslations) {
          this.mergeLoadedTranslation(application, languageTag, translation);
        }
      },
      loadProjectTranslations({ application }) {
        // Read after the translations of the application, the existing files of the entity commands included, which they change.
        for (const { languageTag } of application.translationLanguages) {
          const loaded = (this.loadedTranslations[languageTag] ??= {});
          for (const [file, translation] of Object.entries(this.projectTranslations[languageTag] ?? {})) {
            if (loaded[file]) {
              loaded[file] = merge({}, loaded[file], translation);
            }
            this.mergeLoadedTranslation(application, languageTag, translation);
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get postPreparingEnums() {
    return this.asCustomObjectTaskGroup(ENUMS_CUSTOM_OBJECT, {
      loadEnumTranslations({ application, enums }) {
        // Read once the enums are prepared, before any file is written: the files of an application not translated read them.
        // Read for every entity using them, whichever generator uses it: the client writes the files of the entities it keeps.
        const { i18nKeyRoot } = application;
        for (const applicationEnum of enums) {
          for (const entityClientRootFolder of getEnumClientRootFolders(applicationEnum.references)) {
            const { file, translation } = getEnumTranslation(applicationEnum, entityClientRootFolder, i18nKeyRoot);
            for (const { languageTag } of application.translationLanguages) {
              application.loadTranslation({ languageTag, file, translation });
            }
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.objectPriority(ENUMS_CUSTOM_OBJECT, 'postPreparing')]() {
    return this.postPreparingEnums;
  }

  /**
   * A translation a generator adds, with the values the translation files of the project give to its keys: the project
   * changes the keys a generator adds, wherever it writes them.
   */
  withProjectKeys(languageTag: string, translation: Record<string, any>): Record<string, any> {
    const project = Object.values(this.projectTranslations[languageTag] ?? {});
    if (project.length === 0) return translation;
    const projectKeys = (value: Record<string, any>, projectValues: Record<string, any>[]): Record<string, any> =>
      Object.fromEntries(
        Object.entries(value).map(([key, keyValue]) => {
          const values = projectValues.filter(projectValue => projectValue && key in projectValue).map(projectValue => projectValue[key]);
          if (keyValue && typeof keyValue === 'object') {
            return [
              key,
              projectKeys(
                keyValue,
                values.filter(projectValue => projectValue && typeof projectValue === 'object'),
              ),
            ];
          }
          return [key, values.length > 0 ? values.at(-1) : keyValue];
        }),
      );
    return projectKeys(translation, project);
  }

  /** Merges a translation of a language into the translations of the native language, English as its fallback. */
  mergeLoadedTranslation(application: { nativeLanguage: string }, languageTag: string, translation: Record<string, any>): void {
    if (languageTag === application.nativeLanguage || languageTag === FALLBACK_LANGUAGE) {
      this.translationData.mergeTranslation(translation, languageTag !== application.nativeLanguage);
    }
  }

  /**
   * The translation file of an entity in a language, from the template or the texts of the language, the translation file of
   * the project of its name merged.
   */
  getEntityTranslation(languageTag: string, entity: Record<string, any>): Record<string, any> {
    const translation = this.#entityTranslation(languageTag, entity);
    const project = this.projectTranslations[languageTag]?.[entity.entityTranslationKey];
    return project ? merge({}, translation, project) : translation;
  }

  /** The translation file of an entity in a language, from the template or the texts of the language. */
  #entityTranslation(languageTag: string, entity: Record<string, any>): Record<string, any> {
    const template = findTranslationSource(this.jhipsterTemplatesFolders, `entity/i18n/entity_${languageTag}.json`);
    if (template?.template) {
      return JSON.parse(ejs.render(this.fs.read(template.path), { ...entity, lang: languageTag }, { filename: template.path }));
    }
    const texts = findTranslationSource(this.jhipsterTemplatesFolders, `entity/i18n/${languageTag}.json`);
    if (!texts || texts.template) {
      throw new Error(`The entity translations of the language ${languageTag} are missing: no entity/i18n/${languageTag}.json file.`);
    }
    return buildEntityTranslation(entity as any, this.fs.readJSON(texts.path) as unknown as EntityTranslationTexts);
  }

  /** Loads the translation files of each of the translated languages, all of them. */
  loadTranslationFiles(
    application: I18nApplication & { nativeLanguage: string },
    { templatesFolders, folder, loadedName = file => file, names, conditions = {}, context = {} }: TranslationFiles,
  ): void {
    for (const { languageTag } of application.translationLanguages) {
      const files = this.readTranslationFiles(languageTag, { templatesFolders, folder, names, conditions, context });
      const loaded = (this.loadedTranslations[languageTag] ??= {});
      for (const [file, translation] of Object.entries(files)) {
        loaded[loadedName(file)] = translation;
        this.mergeLoadedTranslation(application, languageTag, translation);
      }
    }
  }

  /** The translation files of a language, by the name of the file, prepared. */
  readTranslationFiles(
    languageTag: string,
    { templatesFolders, folder, names, conditions = {}, context = {} }: TranslationFiles,
  ): Record<string, Record<string, any>> {
    const sources = findTranslationSources(templatesFolders, folder(languageTag));
    if (Object.keys(sources).length === 0) {
      throw new Error(`The translations of the language ${languageTag} are missing: no ${folder(languageTag)} folder.`);
    }
    return Object.fromEntries(
      Object.entries(sources).map(([file, { path, template }]) => {
        const content = this.fs.read(path);
        const translation = JSON.parse(template ? ejs.render(content, { ...context, lang: languageTag }, { filename: path }) : content);
        return [file, prepareTranslation(translation, { names, conditions: conditions[file], options: context })];
      }),
    );
  }

  /** Merges a backend translation into a backend translation file of a language, once the files are loaded. */
  mergeBackendTranslation({
    languageTag,
    file = 'messages',
    translation,
  }: Parameters<I18nApplication['mergeBackendTranslation']>[0]): void {
    if (!this.backendTranslationsLoaded) {
      this.pendingBackendTranslations.push({ languageTag, file, translation });
      return;
    }
    const loaded = this.loadedBackendTranslations[languageTag];
    if (loaded) {
      loaded[file] = merge({}, loaded[file], translation);
    }
  }

  /** Writes loaded translation files of each of the translated languages, when the application is translated. */
  writeTranslationFiles(
    application: I18nApplication & { enableTranslation: boolean },
    { files, destinationFile }: Parameters<I18nApplication['writeTranslationFiles']>[0],
  ): void {
    if (!application.enableTranslation) return;
    for (const { languageTag } of application.translationLanguages) {
      for (const file of files) {
        const translation = this.loadedTranslations[languageTag]?.[file];
        if (!translation) {
          throw new Error(`The translation ${file} of the language ${languageTag} is not loaded.`);
        }
        this.writeDestination(destinationFile(languageTag, file), `${JSON.stringify(translation, null, 2)}\n`);
      }
    }
  }
}
