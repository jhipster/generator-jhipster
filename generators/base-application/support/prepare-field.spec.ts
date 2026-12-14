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

import { beforeEach, describe, expect, it } from 'expect-node';

import { getConfigWithDefaults } from '../../../lib/jhipster/default-application-options.ts';
import BaseGenerator from '../../base/index.ts';
import { formatDateForChangelog } from '../../base/support/index.ts';

import prepareEntityForTemplates from './prepare-entity.ts';
import { getEnumValuesWithCustomValues, prepareCommonFieldForTemplates } from './prepare-field.ts';

const defaultConfig = getConfigWithDefaults();

describe('generator - base-application - support - prepareField', () => {
  const defaultGenerator = { jhipsterConfig: defaultConfig };
  Object.setPrototypeOf(defaultGenerator, BaseGenerator.prototype);

  const defaultEntity = prepareEntityForTemplates(
    { changelogDate: formatDateForChangelog(new Date()), name: 'Entity' } as any,
    defaultGenerator as BaseGenerator,
  );

  describe('prepareFieldForTemplates', () => {
    describe('when called', () => {
      let field: any = { fieldName: 'name', fieldType: 'String' };
      beforeEach(() => {
        field = prepareCommonFieldForTemplates(defaultEntity, field, defaultGenerator as any);
      });
      it('should prepare path correctly', () => {
        expect(field.path).toEqual(['name']);
      });
    });
    describe('when the field is only unique', () => {
      let field: any = { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['unique'] };
      beforeEach(() => {
        field = prepareCommonFieldForTemplates(defaultEntity, field, defaultGenerator as any);
      });
      it('should be unique without validation', () => {
        expect(field).toMatchObject({ unique: true, fieldValidate: false });
      });
    });
    describe('when the field is unique and required', () => {
      let field: any = { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required', 'unique'] };
      beforeEach(() => {
        field = prepareCommonFieldForTemplates(defaultEntity, field, defaultGenerator as any);
      });
      it('should be unique with validation', () => {
        expect(field).toMatchObject({ unique: true, fieldValidate: true });
      });
    });
  });

  describe('fieldValidationPatternControlCharacters', () => {
    const controlCharacters = (fieldValidateRulesPattern: string) =>
      (
        prepareCommonFieldForTemplates(
          defaultEntity,
          { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern } as any,
          defaultGenerator as any,
        ) as any
      ).fieldValidationPatternControlCharacters;

    it('is true for a control character, raw or escaped as the no-control-regex rule of eslint reads it', () => {
      expect([String.raw`[\x1F]`, String.raw`[\u0000]`, String.raw`\u{1}`, 'a\tb'].map(controlCharacters)).toEqual([
        true,
        true,
        true,
        true,
      ]);
    });

    it('is false for a pattern without one', () => {
      expect(['^[a-z]+$', String.raw`^[^\x20]+$`, String.raw`^[\x7F-\x9F]$`, String.raw`\n\t`].map(controlCharacters)).toEqual([
        false,
        false,
        false,
        false,
      ]);
    });
  });

  describe('getEnumValuesWithCustomValues', () => {
    it('should consume structured values without losing empty values or delimiter characters', () => {
      const entries = [{ name: 'SPECIAL', value: 'Ü, "a)\\\nb(' }, { name: 'EMPTY', value: '' }, { name: 'OTHER' }];
      expect(getEnumValuesWithCustomValues(entries)).toEqual([entries[0], entries[1], { name: 'OTHER', value: 'OTHER' }]);
    });
    it('should preserve literal legacy quotes and backslashes', () => {
      expect(getEnumValuesWithCustomValues(String.raw`VALUE ("a\nb")`)).toEqual([{ name: 'VALUE', value: String.raw`"a\nb"` }]);
    });
    it('should support built-in client language constants', () => {
      expect(getEnumValuesWithCustomValues('en,pt-br', { clientConstants: true })).toEqual([
        { name: 'en', value: 'en' },
        { name: 'pt-br', value: 'pt-br' },
      ]);
    });
    it('should reject invalid names', () => {
      expect(() => getEnumValuesWithCustomValues([{ name: 'VALUE,INJECTED' }])).toThrow('Invalid enum entry');
    });
    describe('when not passing anything', () => {
      it('should fail', () => {
        // @ts-expect-error testing invalid arguments
        expect(() => getEnumValuesWithCustomValues()).toThrow(/^Enumeration values must be passed to get the formatted values\.$/);
      });
    });
    describe('when passing an empty string', () => {
      it('should fail', () => {
        expect(() => getEnumValuesWithCustomValues('')).toThrow(/^Enumeration values must be passed to get the formatted values\.$/);
      });
    });
    describe('when passing a string without custom enum values', () => {
      it('should return a formatted list', () => {
        expect(getEnumValuesWithCustomValues('FRANCE, ENGLAND, ICELAND')).toEqual([
          { name: 'FRANCE', value: 'FRANCE' },
          { name: 'ENGLAND', value: 'ENGLAND' },
          { name: 'ICELAND', value: 'ICELAND' },
        ]);
      });
    });
    describe('when passing a string with some custom enum values', () => {
      it('should return a formatted list', () => {
        expect(getEnumValuesWithCustomValues('FRANCE(france), ENGLAND, ICELAND (viking_country)')).toEqual([
          { name: 'FRANCE', value: 'france' },
          { name: 'ENGLAND', value: 'ENGLAND' },
          { name: 'ICELAND', value: 'viking_country' },
        ]);
      });
    });
    describe('when passing a string custom enum values for each value', () => {
      it('should return a formatted list', () => {
        expect(getEnumValuesWithCustomValues('FRANCE(france), ENGLAND(england), ICELAND (iceland)')).toEqual([
          { name: 'FRANCE', value: 'france' },
          { name: 'ENGLAND', value: 'england' },
          { name: 'ICELAND', value: 'iceland' },
        ]);
      });
    });
  });
});
