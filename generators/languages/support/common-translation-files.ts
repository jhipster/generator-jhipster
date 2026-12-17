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

/** The translation files of every client, `<language>/<file>.json`, by the name of their templates. */
export const COMMON_TRANSLATION_FILES = [
  'activate',
  'configuration',
  'error',
  'gateway',
  'global',
  'health',
  'home',
  'login',
  'logs',
  'metrics',
  'password',
  'register',
  'reset',
  'sessions',
  'settings',
  'tracker',
  'user-management',
] as const;

export type CommonTranslationFile = (typeof COMMON_TRANSLATION_FILES)[number];

/**
 * The name a common translation file is written with: prefixed, as the files of the entities and of the enums are in the same
 * folder, named by them. No entity nor enum gives a name with the prefix.
 */
export const getCommonTranslationFile = (file: CommonTranslationFile) => `_${file}`;

/** The name a translation file of the webapp is written with: the one of its template, unless it is a common one. */
export const getWebappTranslationFile = (file: string): string =>
  COMMON_TRANSLATION_FILES.includes(file as CommonTranslationFile) ? getCommonTranslationFile(file as CommonTranslationFile) : file;
