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
import { describe, expect, it } from 'expect-node';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { getBackendTranslationPreparation } from './backend-translations.ts';

const folder = join(import.meta.dirname, '../templates/backend/i18n');

const getKeys = (translation: Record<string, any>, prefix = ''): string[] =>
  Object.entries(translation).flatMap(([key, value]) =>
    typeof value === 'object' ? getKeys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

const readKeys = (languageTag: string) => getKeys(JSON.parse(readFileSync(join(folder, languageTag, 'messages.json'), 'utf8'))).sort();

describe('the backend translation files', () => {
  const english = readKeys('en');

  for (const languageTag of readdirSync(folder)) {
    it(`should have the keys of English in ${languageTag}`, () => {
      expect(readKeys(languageTag)).toEqual(english);
    });
  }
});

describe('the name of the application in the backend translations', () => {
  it('should be the one its users read', () => {
    expect(getBackendTranslationPreparation({ applicationName: "Clínica d'Ávila & Filhos" }).names).toEqual({
      baseName: "Clínica d'Ávila & Filhos",
    });
  });
});
