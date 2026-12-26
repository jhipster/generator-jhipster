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

import { formatFakeData } from './fake-data.ts';

describe('generator - base-application - internal - fake-data', () => {
  describe('formatFakeData of a String in a CSV', () => {
    const csv = (value: string, field: Record<string, unknown> = {}) =>
      formatFakeData({ fieldType: 'String', ...field } as any, value, 'csv');

    it('quotes an id the reader would change', () => {
      expect(csv('"a', { id: true })).toBe('"""a"');
      expect(csv('a""b', { id: true })).toBe('"a""""b"');
      expect(csv('a;b', { id: true })).toBe('"a;b"');
      expect(csv('a\nb', { id: true })).toBe('"a\nb"');
      expect(csv('#a', { id: true })).toBe('"#a"');
      expect(csv(' a', { id: true })).toBe('" a"');
      expect(csv('a ', { id: true })).toBe('"a "');
    });

    it('quotes a text with a separator, a quote or a line break', () => {
      expect(csv('Lake Isabelleboro; CH')).toBe('"Lake Isabelleboro; CH"');
      expect(csv('a"b')).toBe('"a""b"');
      expect(csv('a\nb')).toBe('"a\nb"');
      expect(csv('a\rb')).toBe('"a\rb"');
    });

    it('leaves another text as it is', () => {
      expect(csv('a b#c', { id: true })).toBe('a b#c');
      expect(csv('practical ')).toBe('practical ');
    });

    it('quotes every text of a pattern', () => {
      expect(csv('a', { fieldValidateRules: ['pattern'] })).toBe('"a"');
    });
  });
});
