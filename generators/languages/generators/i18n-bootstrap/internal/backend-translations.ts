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
import type { TranslationConditions } from '../support/index.ts';

export type BackendTranslationOptions = {
  applicationName: string;
  generateUserManagement?: boolean;
};

const BACKEND_TRANSLATION_CONDITIONS: Record<string, TranslationConditions<BackendTranslationOptions>> = {
  messages: {
    email: ({ generateUserManagement }) => generateUserManagement,
    // The reasons a creation email is not sent.
    'error.mail': ({ generateUserManagement }) => generateUserManagement,
  },
};

/** The folder of the backend translation files of a language in the templates folders. */
export const backendTranslationFolder = (languageTag: string) => `backend/i18n/${languageTag}`;

/**
 * How the backend translation files are prepared from the files of the language: the name of the application their texts
 * take, and the conditions of their keys, by file.
 */
export const getBackendTranslationPreparation = ({
  applicationName,
}: BackendTranslationOptions): {
  names: Record<string, string>;
  conditions: Record<string, TranslationConditions<BackendTranslationOptions>>;
} => ({
  // The texts write the name their users read as {baseName}.
  names: { baseName: applicationName },
  conditions: BACKEND_TRANSLATION_CONDITIONS,
});
