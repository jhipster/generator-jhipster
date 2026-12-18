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
import { describe, expect, it } from 'expect-node';

import convertTranslationsSupport, { convertVueTranslations } from './convert-translation.ts';

describe('generator - vue - convertVueTranslations', () => {
  it('should convert the interpolations and escape the special characters', () => {
    expect(convertVueTranslations('{ "follow": "follow @jhipster {{ name }} | $ 1" }')).toBe(
      `{ "follow": "follow {'@'}jhipster { name } {'|'} {'$'} 1" }`,
    );
  });

  it('should leave a converted translation as it is', () => {
    const converted = convertVueTranslations('{ "follow": "follow @jhipster {{ name }} | $ 1" }');

    expect(convertVueTranslations(converted)).toBe(converted);
  });
});

describe('generator - vue - convertTranslationsSupport', () => {
  const { isTranslationFile } = convertTranslationsSupport({ clientI18nDir: 'src/main/webapp/i18n/' });

  for (const folder of ['/home/user/work/app', '/home/user/.work/app']) {
    it(`should match the translation files of an application in ${folder}`, () => {
      expect(isTranslationFile({ path: `${folder}/src/main/webapp/i18n/en/home.json` })).toBe(true);
    });

    it(`should not match the other files of an application in ${folder}`, () => {
      expect(isTranslationFile({ path: `${folder}/src/main/webapp/app/home.json` })).toBe(false);
    });
  }
});
