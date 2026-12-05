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

import type { Entity as ClientEntity } from '../../../../client/types.d.ts';

import { getEntityEnumTranslations, getEntityMenuTranslationValue, getEntityTranslationContext } from './client-entity-translations.ts';

const entity = (entity: Record<string, any>) => entity as unknown as ClientEntity;

describe('generator - languages:i18n-bootstrap - internal - getEntityTranslationContext', () => {
  const application = { baseName: 'sample', clientSrcDir: 'src/', clientI18nDir: 'i18n/', i18nKeyRoot: 'sampleApp' };

  it('should give the texts of the entity in the language, rooted at the root of the translation keys, without the content type field of a blob', () => {
    const context = getEntityTranslationContext(
      application,
      entity({
        entityName: 'Foo',
        fields: [{ fieldName: 'photo' }, { fieldName: 'photoContentType', contentTypeOf: 'photo' }],
      }),
      'fr',
    );
    expect(context).toMatchObject({
      baseName: 'sample',
      clientSrcDir: 'src/',
      clientI18nDir: 'i18n/',
      frontendAppName: 'sampleApp',
      entityName: 'Foo',
      lang: 'fr',
    });
    expect(context.fields).toEqual([{ fieldName: 'photo' }]);
  });
});

describe('generator - languages:i18n-bootstrap - internal - getEntityEnumTranslations', () => {
  it('should give the translation of each enum the client translates, in the client root folder of the entity', () => {
    expect(
      getEntityEnumTranslations(
        entity({
          clientRootFolder: 'blog',
          fields: [
            { fieldName: 'name', fieldType: 'String' },
            { fieldName: 'language', fieldIsEnum: true, fieldType: 'Language', fieldValues: 'FRENCH (fr),ENGLISH' },
            { fieldName: 'status', fieldIsEnum: true, fieldType: 'Status', fieldValues: 'ON,OFF', clientConstantsAsValues: true },
          ],
        }),
        'sampleApp',
      ),
    ).toEqual([{ file: 'blog-language', translation: { sampleApp: { Language: { null: '', FRENCH: 'fr', ENGLISH: 'ENGLISH' } } } }]);
  });
});

describe('generator - languages:i18n-bootstrap - internal - getEntityMenuTranslationValue', () => {
  it('should give the humanized name of the entity', () => {
    expect(getEntityMenuTranslationValue(entity({ entityNameHumanized: 'Line of an order', entityNameCapitalized: 'OrderLine' }))).toBe(
      'Line of an order',
    );
  });

  it('should give the capitalized name of the entity in words without its humanized name', () => {
    expect(getEntityMenuTranslationValue(entity({ entityNameCapitalized: 'OrderLine' }))).toBe('Order Line');
  });
});
