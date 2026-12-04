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

/** The translation files of the webapp whose `error` keys are the messages of the errors of the server. */
export const ERROR_TRANSLATION_FILES = ['error', 'global'];

/** The comment of the error messages in a messages file, the start of the section the generator writes. */
export const ERROR_MESSAGES_COMMENT = '# Error messages, the translations of the message keys of the problems';

const flattenTranslation = (translation: Record<string, any>, prefix: string): [string, string][] =>
  Object.entries(translation).flatMap(([key, value]): [string, string][] => {
    const path = `${prefix}.${key}`;
    if (value && typeof value === 'object') return flattenTranslation(value, path);
    return typeof value === 'string' ? [[path, value]] : [];
  });

/** A value of a properties file: its backslashes, line breaks and tabs escaped, a leading space kept. */
const escapePropertyValue = (value: string): string =>
  value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', String.raw`\n`)
    .replaceAll('\r', String.raw`\r`)
    .replaceAll('\t', String.raw`\t`)
    .replace(/^ /, '\\ ');

/**
 * The `error` keys of the translation files of the webapp, as the lines of a messages file of the server: the server answers
 * a problem with the translation of its message key, the keys the client translates.
 */
export const errorMessagesProperties = (translations: (Record<string, any> | undefined)[]): string => {
  const messages = new Map<string, string>();
  for (const translation of translations) {
    if (!translation?.error || typeof translation.error !== 'object') continue;
    for (const [key, value] of flattenTranslation(translation.error, 'error')) {
      messages.set(key, value);
    }
  }
  if (messages.size === 0) return '';
  return [ERROR_MESSAGES_COMMENT, ...[...messages].map(([key, value]) => `${key}=${escapePropertyValue(value)}`)].join('\n');
};
