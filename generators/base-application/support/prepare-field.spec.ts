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
import {
  ID_PATH_SEGMENT_PATTERN,
  getEnumValuesWithCustomValues,
  prepareCommonFieldForTemplates,
  withoutDefaultIdPattern,
} from './prepare-field.ts';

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
      // Not a String, which is validated by its default max length.
      let field: any = { fieldName: 'name', fieldType: 'Integer', fieldValidateRules: ['unique'] };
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

  describe('the default pattern of a String id', () => {
    const prepare = (field: any) => prepareCommonFieldForTemplates(defaultEntity, field, defaultGenerator as any) as any;

    it('is given to a String id the caller gives, the backend validating its default max length only', () => {
      const field = prepare({ fieldName: 'code', fieldType: 'String', id: true, autoGenerate: false });
      expect(field).toMatchObject({
        fieldValidate: true,
        fieldValidationPattern: true,
        fieldValidateRules: ['pattern', 'maxlength'],
        fieldValidateRulesPattern: ID_PATH_SEGMENT_PATTERN,
        fieldValidateRulesPatternDefault: true,
      });
    });

    it('leaves an id with another rule validated by the backend', () => {
      const field = prepare({
        fieldName: 'code',
        fieldType: 'String',
        id: true,
        autoGenerate: false,
        fieldValidateRules: ['maxlength'],
        fieldValidateRulesMaxlength: 10,
      });
      expect(field).toMatchObject({
        fieldValidate: true,
        fieldValidateRules: ['maxlength', 'pattern'],
        fieldValidateRulesPatternDefault: true,
      });
    });

    it('has control characters, refused by the no-control-regex rule of the clients', () => {
      expect(prepare({ fieldName: 'code', fieldType: 'String', id: true, autoGenerate: false })).toMatchObject({
        fieldValidationPatternControlCharacters: true,
      });
    });

    it('accepts a segment of a path only', () => {
      const pattern = new RegExp(ID_PATH_SEGMENT_PATTERN);
      expect(['abc', 'ROLE_ADMIN', 'a.b', '.a', '...', 'a b', 'é'].filter(value => !pattern.test(value))).toEqual([]);
      expect(['', '.', '..', 'a/b', 'a\\b', 'a%b', 'a;b', 'a\nb', '\u007F', '\u0085'].filter(value => pattern.test(value))).toEqual([]);
    });

    it('keeps a declared pattern', () => {
      const field = prepare({
        fieldName: 'code',
        fieldType: 'String',
        id: true,
        autoGenerate: false,
        fieldValidateRules: ['pattern'],
        fieldValidateRulesPattern: '^[a-z]+$',
      });
      expect(field).toMatchObject({ fieldValidateRulesPattern: '^[a-z]+$' });
      expect(field.fieldValidateRulesPatternDefault).toBeUndefined();
    });

    it('is not given to the id of the built-in user, which comes from the authentication', () => {
      const field = { fieldName: 'id', fieldType: 'String', id: true, autoGenerate: false } as any;
      prepareCommonFieldForTemplates({ ...defaultEntity, builtInUser: true }, field, defaultGenerator as any);
      expect(field.fieldValidateRules).toEqual(['maxlength']);
      expect(field.fieldValidationPattern).toBe(false);
    });

    it('is left out of a field that copies the id', () => {
      const field = prepare({ fieldName: 'code', fieldType: 'String', id: true, autoGenerate: false, fieldValidateRules: ['required'] });
      expect({ ...field, ...withoutDefaultIdPattern(field) }).toMatchObject({
        fieldValidate: true,
        fieldValidationPattern: false,
        fieldValidateRules: ['required', 'maxlength'],
        fieldValidateRulesPattern: undefined,
        fieldValidateRulesPatternDefault: undefined,
      });
    });

    it('leaves a field that copies an id of no other rule validated for its default max length only', () => {
      const field = prepare({ fieldName: 'code', fieldType: 'String', id: true, autoGenerate: false });
      expect({ ...field, ...withoutDefaultIdPattern(field) }).toMatchObject({
        fieldValidate: true,
        fieldValidationPattern: false,
        fieldValidateRules: ['maxlength'],
      });
    });

    it('is not given to a generated id nor to another field', () => {
      for (const field of [
        prepare({ fieldName: 'id', fieldType: 'String', id: true, autoGenerate: true }),
        prepare({ fieldName: 'name', fieldType: 'String' }),
      ]) {
        expect(field.fieldValidateRulesPattern).toBeUndefined();
      }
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

  describe('the default max length of a string', () => {
    const prepare = (field: Record<string, any>): Record<string, any> =>
      prepareCommonFieldForTemplates(defaultEntity, { ...field } as any, defaultGenerator as any);

    it('should give a string without a max length the default one, its other rules kept', () => {
      expect(prepare({ fieldName: 'title', fieldType: 'String' })).toMatchObject({
        fieldValidate: true,
        fieldValidateRules: ['maxlength'],
        fieldValidateRulesMaxlength: 255,
        fieldValidationMaxLength: true,
        maxlength: 255,
        defaultMaxlength: true,
      });
      expect(
        prepare({ fieldName: 'code', fieldType: 'String', fieldValidateRules: ['required', 'minlength'], fieldValidateRulesMinlength: 3 }),
      ).toMatchObject({
        fieldValidateRules: ['required', 'minlength', 'maxlength'],
        fieldValidateRulesMinlength: 3,
        fieldValidateRulesMaxlength: 255,
        defaultMaxlength: true,
      });
    });

    it('should keep the max length a string declares', () => {
      expect(
        prepare({ fieldName: 'title', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 50 }),
      ).toMatchObject({ fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 50, maxlength: 50, defaultMaxlength: false });

      const withoutRule = prepare({ fieldName: 'code', fieldType: 'String', fieldValidateRulesMaxlength: 100 });
      expect(withoutRule).toMatchObject({ fieldValidateRulesMaxlength: 100, fieldValidate: false, defaultMaxlength: false });
      expect(withoutRule.fieldValidateRules).toBeUndefined();
    });

    for (const field of [
      { fieldName: 'pages', fieldType: 'Integer' },
      { fieldName: 'summary', fieldType: 'byte[]', fieldTypeBlobContent: 'text' },
      { fieldName: 'label', fieldType: 'String', transient: true },
      { fieldName: 'notes', fieldType: 'String', columnType: 'varchar(1000)' },
      { fieldName: 'createdBy', fieldType: 'String', autoGenerate: true },
      { fieldName: 'reference', fieldType: 'String', readonly: true },
      { fieldName: 'details', fieldType: 'String', mapstructExpression: 'java(s.getName())' },
    ]) {
      it(`should leave ${field.fieldName} without a max length`, () => {
        const prepared = prepare(field);
        expect(prepared).toMatchObject({ fieldValidate: false, fieldValidationMaxLength: false, defaultMaxlength: false });
        expect(prepared.fieldValidateRules).toBeUndefined();
        expect(prepared.fieldValidateRulesMaxlength).toBeUndefined();
        expect(prepared.maxlength).toBeUndefined();
      });
    }

    it('should leave a string of a min length over the default max length without one', () => {
      const prepareMinlength = (fieldValidateRulesMinlength: number) =>
        prepare({ fieldName: 'essay', fieldType: 'String', fieldValidateRules: ['minlength'], fieldValidateRulesMinlength });
      expect(prepareMinlength(256)).toMatchObject({ fieldValidateRules: ['minlength'], defaultMaxlength: false });
      expect(prepareMinlength(255)).toMatchObject({ fieldValidateRules: ['minlength', 'maxlength'], fieldValidateRulesMaxlength: 255 });
    });

    it('should give the default max length to an id the request sends', () => {
      expect(prepare({ fieldName: 'code', fieldType: 'String', id: true }).fieldValidateRulesMaxlength).toBe(255);
      expect(prepare({ fieldName: 'id', fieldType: 'String', id: true, autoGenerate: false }).fieldValidateRulesMaxlength).toBe(255);
    });

    it('should set it once, when the field is prepared again', () => {
      const prepared = prepare(prepare({ fieldName: 'title', fieldType: 'String' }));
      expect(prepared.fieldValidateRules).toEqual(['maxlength']);
      expect(prepared.defaultMaxlength).toBe(true);
    });
  });

  describe('getEnumValuesWithCustomValues', () => {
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
    describe('when a custom enum value has commas and parentheses', () => {
      it('should keep them in the value', () => {
        expect(getEnumValuesWithCustomValues('PAID (Paid, done),LATE (Late (30 days), due),OPEN')).toEqual([
          { name: 'PAID', value: 'Paid, done' },
          { name: 'LATE', value: 'Late (30 days), due' },
          { name: 'OPEN', value: 'OPEN' },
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
