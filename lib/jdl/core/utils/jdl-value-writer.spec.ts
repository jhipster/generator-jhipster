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

import { formatJDLAnnotations, quoteJDLString } from './jdl-value-writer.ts';

describe('jdl - JDLValueWriter', () => {
  describe('quoteJDLString', () => {
    it('should quote a string, escaping its quotes and backslashes', () => {
      expect(quoteJDLString(String.raw`a "b" \d`)).toBe(String.raw`"a \"b\" \\d"`);
    });
  });
  describe('formatJDLAnnotations', () => {
    it('should write an annotation without value for true, null and undefined', () => {
      expect([true, null, undefined].flatMap(value => formatJDLAnnotations('id', value))).toEqual(['@Id', '@Id', '@Id']);
    });
    it('should write a string in quotes, a number and false as they are', () => {
      expect(formatJDLAnnotations('onDelete', 'SET NULL')).toEqual(['@OnDelete("SET NULL")']);
      expect(formatJDLAnnotations('level', 2.5)).toEqual(['@Level(2.5)']);
      expect(formatJDLAnnotations('flag', false)).toEqual(['@Flag(false)']);
    });
    it('should write an annotation for each item of a list', () => {
      expect(formatJDLAnnotations('key', ['a', 2])).toEqual(['@Key("a")', '@Key(2)']);
    });
  });
});
