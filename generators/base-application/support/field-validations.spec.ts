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

import { checkFieldValidations } from './field-validations.ts';

const entityWith = (field: Record<string, unknown>) =>
  [{ name: 'Foo', fields: [{ fieldName: 'bar', fieldType: 'String', ...field }] }] as any;

describe('generator - base-application - support - field-validations', () => {
  describe('checkFieldValidations', () => {
    for (const [minRule, maxRule, minProperty, maxProperty] of [
      ['min', 'max', 'fieldValidateRulesMin', 'fieldValidateRulesMax'],
      ['minlength', 'maxlength', 'fieldValidateRulesMinlength', 'fieldValidateRulesMaxlength'],
      ['minbytes', 'maxbytes', 'fieldValidateRulesMinbytes', 'fieldValidateRulesMaxbytes'],
    ]) {
      it(`should refuse a ${minRule} greater than its ${maxRule}`, () => {
        const entities = entityWith({ fieldValidateRules: [minRule, maxRule], [minProperty]: '10', [maxProperty]: 9.5 });
        expect(checkFieldValidations(entities)).toEqual({
          warning: [],
          error: [`The ${minRule} (10) of the field 'bar' of the entity 'Foo' is greater than its ${maxRule} (9.5): no value is valid.`],
        });
      });

      it(`should accept a ${minRule} equal to its ${maxRule}`, () => {
        const entities = entityWith({ fieldValidateRules: [minRule, maxRule], [minProperty]: 2, [maxProperty]: 2 });
        expect(checkFieldValidations(entities)).toEqual({ warning: [], error: [] });
      });

      it(`should not compare a ${minRule} with a ${maxRule} that is not a rule of the field`, () => {
        const entities = entityWith({ fieldValidateRules: [minRule], [minProperty]: 10, [maxProperty]: 5 });
        expect(checkFieldValidations(entities)).toEqual({ warning: [], error: [] });
      });
    }

    it('should refuse a pattern that does not compile', () => {
      const result = checkFieldValidations(entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '[a-z+' }));
      expect(result.warning).toEqual([]);
      expect(result.error).toEqual([
        expect.stringMatching(
          /^The pattern of the field 'bar' of the entity 'Foo' does not compile as a JavaScript regular expression: .+/,
        ),
      ]);
    });

    it('should tell a pattern that does not compile as a warning when no client compiles it', () => {
      const result = checkFieldValidations(entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: 'a*+' }), {
        patternCompiledByClient: false,
      });
      expect(result.error).toEqual([]);
      expect(result.warning).toEqual([
        expect.stringMatching(
          /^The pattern of the field 'bar' of the entity 'Foo' does not compile as a JavaScript regular expression: .+/,
        ),
      ]);
    });

    it('should tell a pattern that does not compile as a warning when the client skips the field', () => {
      const result = checkFieldValidations(
        entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: 'a*+', skipClient: true }),
      );
      expect(result.error).toEqual([]);
      expect(result.warning).toHaveLength(1);
    });

    it('should tell a pattern that does not compile as a warning when the client skips the entity', () => {
      const [entity] = entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: 'a*+' });
      const result = checkFieldValidations([{ ...entity, skipClient: true }]);
      expect(result.error).toEqual([]);
      expect(result.warning).toHaveLength(1);
    });

    it('should refuse the reversed bounds of a field the client skips', () => {
      const entities = entityWith({
        fieldValidateRules: ['min', 'max'],
        fieldValidateRulesMin: 2,
        fieldValidateRulesMax: 1,
        skipClient: true,
      });
      expect(checkFieldValidations(entities).error).toHaveLength(1);
    });

    describe('with a client taking a doubled backslash as a single one', () => {
      const options = { clientUnescapesBackslashes: true };

      it('should tell a pattern that compiles only in the form of the client as a warning', () => {
        const entities = entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`\\(` });
        expect(checkFieldValidations(entities).error).toHaveLength(1);
        const result = checkFieldValidations(entities, options);
        expect(result.error).toEqual([]);
        expect(result.warning).toHaveLength(1);
      });

      it('should refuse a pattern that does not compile in the form of the client', () => {
        const entities = entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`\\(x)` });
        expect(checkFieldValidations(entities)).toEqual({ warning: [], error: [] });
        const result = checkFieldValidations(entities, options);
        expect(result.warning).toEqual([]);
        expect(result.error).toHaveLength(1);
      });

      it('should not unescape the pattern of an application without client', () => {
        const entities = entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`\\(x)` });
        expect(checkFieldValidations(entities, { ...options, patternCompiledByClient: false })).toEqual({ warning: [], error: [] });
      });
    });

    it('should accept a pattern that compiles', () => {
      const entities = entityWith({ fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^[a-z]+$' });
      expect(checkFieldValidations(entities)).toEqual({ warning: [], error: [] });
    });

    it('should not compile a pattern that is not a rule of the field', () => {
      const entities = entityWith({ fieldValidateRules: [], fieldValidateRulesPattern: '[a-z+' });
      expect(checkFieldValidations(entities)).toEqual({ warning: [], error: [] });
    });

    it('should accept an entity without fields and a field without rules', () => {
      expect(checkFieldValidations([{ name: 'Foo' } as any, ...entityWith({})])).toEqual({ warning: [], error: [] });
    });
  });
});
