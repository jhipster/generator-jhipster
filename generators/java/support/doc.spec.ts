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

import { formatDocAsApiDescription, formatDocAsJavaDoc } from './doc.ts';

describe('generator - server - support - doc', () => {
  describe('formatDocAsJavaDoc', () => {
    describe('when passing a negative or nil increment', () => {
      it('returns the comment with no increment', () => {
        expect(formatDocAsJavaDoc('whatever', -42)).toBe('/**\n * whatever\n */');
        expect(formatDocAsJavaDoc('whatever', 0)).toBe('/**\n * whatever\n */');
      });
    });
    describe('when passing a positive increment', () => {
      it('returns the comment with the increment', () => {
        expect(formatDocAsJavaDoc('whatever', 1)).toBe(' /**\n  * whatever\n  */');
      });
    });
    describe('when passing a nil comment', () => {
      it('inserts an empty comment instead of failing', () => {
        // @ts-expect-error
        expect(formatDocAsJavaDoc(null, 1)).toBe(' /**\n  * \n  */');
      });
    });
    describe('when passing a comment containing double quotes', () => {
      it('escapes the quotes', () => {
        expect(formatDocAsJavaDoc('Comment="KO"', 1)).toBe(' /**\n  * Comment=\\"KO\\"\n  */');
      });
    });
    describe('when passing a comment containing a unicode escape', () => {
      it('escapes its backslash only', () => {
        expect(formatDocAsJavaDoc(String.raw`Like ACME\user or \d{4}`)).toBe(String.raw`/**
 * Like ACME&#92;user or \d{4}
 */`);
      });
    });
    describe('when passing a comment with newlines', () => {
      it('formats the comment correctly with line breaks', () => {
        const comment = String.raw`This is the first line.\nAnd this is the second.`;
        expect(formatDocAsJavaDoc(comment, 1)).toBe(' /**\n  * This is the first line.\n  * And this is the second.\n  */');
      });
    });
  });

  describe('formatDocAsApiDescription', () => {
    describe('when formatting a nil text', () => {
      it('returns it', () => {
        expect(formatDocAsApiDescription()).toBeUndefined();
      });
    });
    describe('when formatting an empty text', () => {
      it('returns it', () => {
        expect(formatDocAsApiDescription('')).toEqual('');
      });
    });
    describe('when formatting normal texts', () => {
      describe('when having empty lines', () => {
        it('discards them', () => {
          expect(formatDocAsApiDescription('First line\n \nSecond line\n\nThird line')).toEqual('First line Second line Third line');
        });
      });
      describe('when having HTML tags', () => {
        it('keeps them', () => {
          expect(formatDocAsApiDescription('Not boldy\n<b>boldy</b>')).toEqual('Not boldy<b>boldy</b>');
        });
      });
      describe('when having a plain text', () => {
        it('puts a space before each line', () => {
          expect(formatDocAsApiDescription('JHipster is\na great generator')).toEqual('JHipster is a great generator');
        });
      });
      describe('when having quotes', () => {
        it('formats the text to make the string valid', () => {
          expect(formatDocAsApiDescription('JHipster is "the" best')).toEqual(String.raw`JHipster is \"the\" best`);
        });
      });
      describe('when having backslashes', () => {
        it('escapes them to make the string valid', () => {
          expect(formatDocAsApiDescription(String.raw`Like \d{4} or ACME\user`)).toEqual(String.raw`Like \\d{4} or ACME\\user`);
          expect(formatDocAsApiDescription(String.raw`The \"short\" code`)).toEqual(String.raw`The \\\"short\\\" code`);
        });
        it('keeps the line breaks', () => {
          expect(formatDocAsApiDescription(String.raw`First line\nSecond line`)).toEqual(String.raw`First line\nSecond line`);
        });
      });
    });
  });
});
