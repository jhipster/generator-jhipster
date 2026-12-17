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
import type { GetWebappTranslationCallback } from '../../../client/translation.d.ts';
import type { Language } from '../../support/languages.ts';

import type { TranslationConditions } from './support/translation-file.ts';

/** The translation files of each language, loaded from the folder of the language in the templates folders. */
export type TranslationFiles = {
  /** The templates folders of the generator, of its blueprints first. */
  templatesFolders: string[];
  /** The folder of the files of a language in the templates folders: a template `<file>.json.ejs` is rendered, a JSON file read. */
  folder: (languageTag: string) => string;
  /** The name a file is loaded with, which writeTranslationFiles takes: the one of the file by default. */
  loadedName?: (file: string) => string;
  /** The names the texts take, written `{name}`. */
  names?: Record<string, string>;
  /** The conditions of the keys of each file, by its name and their path, given the context. */
  conditions?: Record<string, TranslationConditions<any>>;
  /** The context of the conditions and of a template. */
  context?: Record<string, any>;
};

export type Application = {
  /** The translations of the native language, English as their fallback, read from the translation files. */
  translations: Record<string, any>;
  /** The translation of a key, with the values of its placeholders. */
  getWebappTranslation?: GetWebappTranslationCallback;
  /**
   * Loads a translation of a language a generator gives, like the translation of an entity, loaded once the entity is
   * prepared: read for the native language and English, its fallback, and, given the name of its file, written by
   * writeTranslationFiles.
   */
  loadTranslation: (arg: { languageTag: string; file?: string; translation: Record<string, any> }) => void;
  /**
   * Merges a translation into a translation file of a language, like the entities of a menu: merged into the file when the
   * application is translated, and read for the native language and English, its fallback.
   */
  mergeTranslation: (arg: { languageTag: string; destinationFile: string; translation: Record<string, any> }) => void;
  /** The languages translated: the languages of the application when it is translated, else its native language and English. */
  translationLanguages: Language[];
  /**
   * Loads the translation files of each of the translated languages, all of them, into the translations of the native
   * language and English, its fallback; the ones the application writes are written by writeTranslationFiles.
   */
  loadTranslationFiles: (files: TranslationFiles) => void;
  /**
   * The translation file of an entity in a language: a template entity/i18n/entity_<language>.json.ejs, like one a blueprint
   * gives, rendered with the entity, else built from the texts of the language, entity/i18n/<language>.json.
   */
  getEntityTranslation: (languageTag: string, entity: Record<string, any>) => Record<string, any>;
  /** The languages of the backend translations: the translated languages, and English, the messages of the default locale. */
  backendTranslationLanguages: Language[];
  /**
   * Merges a backend translation into a backend translation file of a language, `messages` by default, like the messages a
   * generator adds to the backend: merged once the files are loaded, into the languages of the backend translations only.
   */
  mergeBackendTranslation: (arg: { languageTag: string; file?: string; translation: Record<string, any> }) => void;
  /** A backend translation file of a language, loaded from `backend/i18n/<language>/<file>.json`, when the backend has one. */
  getBackendTranslationFile: (languageTag: string, file: string) => Record<string, any> | undefined;
  /** Writes loaded translation files of each of the translated languages, when the application is translated. */
  writeTranslationFiles: (arg: { files: string[]; destinationFile: (languageTag: string, file: string) => string }) => void;
};
