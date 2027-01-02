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

import { parseEnumValue, splitEnumValues } from './enum-values.ts';

describe('utils - enum values', () => {
  describe('splitEnumValues', () => {
    it('should split and trim the values', () => {
      expect(splitEnumValues('A, B(b) ,C (c c)')).toEqual(['A', 'B(b)', 'C (c c)']);
    });
    it('should keep the commas and the parentheses of a text', () => {
      expect(splitEnumValues('PAID (Paid, done),LATE (Late (30 days), due),OPEN')).toEqual([
        'PAID (Paid, done)',
        'LATE (Late (30 days), due)',
        'OPEN',
      ]);
    });
    it('should keep a text with several commas and parentheses', () => {
      expect(splitEnumValues('LATE (Late (30 days), due, now),OPEN')).toEqual(['LATE (Late (30 days), due, now)', 'OPEN']);
      expect(splitEnumValues('A (Paid (cash), card (visa)),B')).toEqual(['A (Paid (cash), card (visa))', 'B']);
    });
    it('should keep a text with a parenthesis without its pair', () => {
      expect(splitEnumValues('A (1) first, now),B (sad :()')).toEqual(['A (1) first, now)', 'B (sad :()']);
      expect(splitEnumValues('SAD (sad :(),B')).toEqual(['SAD (sad :()', 'B']);
    });
    it('should keep an empty value', () => {
      expect(splitEnumValues('A,,B')).toEqual(['A', '', 'B']);
    });
  });
  describe('parseEnumValue', () => {
    it('should give the name alone without a text', () => {
      expect(parseEnumValue('A')).toEqual({ name: 'A', value: undefined });
    });
    it('should take an empty text as none', () => {
      expect(parseEnumValue('A ()')).toEqual({ name: 'A', value: undefined });
    });
    it('should refuse a text without its end', () => {
      expect(() => parseEnumValue('A (x')).toThrow('The value A (x of an enum is not valid');
    });
    it('should give the whole text', () => {
      expect(parseEnumValue('LATE (Late (30 days))')).toEqual({ name: 'LATE', value: 'Late (30 days)' });
    });
  });
});
