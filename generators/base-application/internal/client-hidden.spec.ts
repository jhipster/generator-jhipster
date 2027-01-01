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

import { aliasHiddenField, renameHiddenFields } from './client-hidden.ts';

describe('generator - base-application - client hidden', () => {
  describe('renameHiddenFields', () => {
    it('gives the former property its new name, and tells the fields', () => {
      const fields: any[] = [{ fieldName: 'a', hidden: true }, { fieldName: 'b', clientHidden: true }, { fieldName: 'c' }];

      expect(renameHiddenFields({ fields }).map(field => field.fieldName)).toEqual(['a']);
      expect(fields).toEqual([{ fieldName: 'a', clientHidden: true }, { fieldName: 'b', clientHidden: true }, { fieldName: 'c' }]);
    });

    it('keeps the value declared with the new name', () => {
      const fields: any[] = [{ clientHidden: false, hidden: true }];

      expect(renameHiddenFields({ fields })).toHaveLength(1);
      expect(fields).toEqual([{ clientHidden: false }]);
    });

    it('gives it in the options not loaded yet too', () => {
      const fields: any[] = [
        { fieldName: 'a', options: { hidden: false } },
        { fieldName: 'b', options: { clientHidden: true, hidden: false } },
      ];

      expect(renameHiddenFields({ fields })).toHaveLength(2);
      expect(fields.map(({ options }) => options)).toEqual([{ clientHidden: false }, { clientHidden: true }]);
    });

    it('keeps the new name of the field over the former one of its options, which wins over the former one of the field', () => {
      const fields: any[] = [
        { clientHidden: false, options: { hidden: true } },
        { hidden: true, options: { hidden: false } },
      ];

      expect(renameHiddenFields({ fields })).toHaveLength(2);
      expect(fields.map(({ options, ...field }) => ({ ...field, ...options }))).toEqual([{ clientHidden: false }, { clientHidden: false }]);
    });

    it('accepts an entity without fields', () => {
      expect(renameHiddenFields({})).toEqual([]);
    });
  });

  describe('aliasHiddenField', () => {
    it('reads the new property by the former name, also in a copy of the field', () => {
      const field: any = { clientHidden: true };
      aliasHiddenField(field);

      expect(field.hidden).toBe(true);
      expect({ ...field }).toEqual({ clientHidden: true, hidden: true });
    });

    it('takes the value a blueprint sets by the former name, before or after the preparation', () => {
      const before: any = { hidden: true };
      aliasHiddenField(before);
      const after: any = {};
      aliasHiddenField(after);
      after.hidden = true;

      expect(before.clientHidden).toBe(true);
      expect(after.clientHidden).toBe(true);
    });

    it('adds no property to a field that is not hidden', () => {
      const field: any = { fieldName: 'a' };
      aliasHiddenField(field);

      expect(Object.keys(field)).toEqual(['fieldName']);
      expect(field.hidden).toBeUndefined();
    });
  });
});
