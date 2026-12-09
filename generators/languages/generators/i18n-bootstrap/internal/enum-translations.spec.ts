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

import type { Enum } from '../../../../base-application/types.d.ts';

import { getEnumClientRootFolders, getEnumTranslation } from './enum-translations.ts';

describe('generator - languages:i18n-bootstrap - internal - getEnumClientRootFolders', () => {
  it('should give once the client root folder of each entity using the enum whose values are translated, the ones the clients skip included', () => {
    const reference = (entity: Record<string, any>, field: Record<string, any> = {}) => ({ entity, field });
    expect(
      getEnumClientRootFolders([
        reference({ clientRootFolder: 'blog' }),
        reference({ clientRootFolder: 'blog' }),
        reference({ clientRootFolder: '' }),
        reference({ clientRootFolder: 'skipped', skipClient: true }),
        reference({ clientRootFolder: 'user', builtInUser: true }),
        reference({ clientRootFolder: 'constants' }, { clientConstantsAsValues: true }),
      ] as any),
    ).toEqual(new Set(['blog', '', 'skipped']));
  });
});

describe('generator - languages:i18n-bootstrap - internal - getEnumTranslation', () => {
  const applicationEnum = {
    enumName: 'Language',
    enumInstance: 'language',
    enumValues: [
      { name: 'FRENCH', value: 'fr' },
      { name: 'ENGLISH', value: 'ENGLISH' },
    ],
  } as unknown as Enum;

  it('should give the translation of the enum, its file prefixed with the client root folder', () => {
    expect(getEnumTranslation(applicationEnum, 'blog', 'sampleApp')).toEqual({
      file: 'blog-language',
      translation: { sampleApp: { Language: { null: '', FRENCH: 'fr', ENGLISH: 'ENGLISH' } } },
    });
  });

  it('should give the file of the enum without a client root folder', () => {
    expect(getEnumTranslation(applicationEnum, '', 'sampleApp').file).toBe('language');
  });
});
