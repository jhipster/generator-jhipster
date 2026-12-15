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

import { before, describe, expect, it } from 'expect-node';

import { JDL_COMMENT_ESCAPE_MARKER } from '../utils/jdl-value-writer.ts';

import JDLEnumValue from './jdl-enum-value.ts';

describe('jdl - JDLEnumValue', () => {
  describe('new', () => {
    describe('when not passing an enum value name', () => {
      it('should fail', () => {
        // @ts-expect-error
        expect(() => new JDLEnumValue()).toThrow(/^The enum value name has to be passed to create an enum\.$/);
      });
    });
  });
  describe('toString', () => {
    describe('without a specified enum value', () => {
      let enumValue: JDLEnumValue;

      before(() => {
        enumValue = new JDLEnumValue('FRENCH');
      });

      it('should omit it', () => {
        expect(enumValue.toString()).toBe('FRENCH');
      });
    });
    describe('with a specified enum value', () => {
      let enumValue: JDLEnumValue;

      before(() => {
        enumValue = new JDLEnumValue('FRENCH', 'frenchy');
      });

      it('should include it', () => {
        expect(enumValue.toString()).toBe('FRENCH (frenchy)');
      });
    });
    describe('with a value that is not a name', () => {
      it('should write it as a string, its quotes and backslashes escaped', () => {
        expect(new JDLEnumValue('A', String.raw`say "hi" \ there`).toString()).toBe(String.raw`A ("say \"hi\" \\ there")`);
      });
    });
    describe('with a documentation comment', () => {
      it('should write it before the value', () => {
        expect(new JDLEnumValue('FRENCH', 'frenchy', 'The language.').toString()).toBe('/** The language. */ FRENCH (frenchy)');
      });
      it('should escape the comment terminator and mark the comment', () => {
        expect(new JDLEnumValue('A', undefined, String.raw`ends */ here`).toString()).toBe(
          String.raw`/** ${JDL_COMMENT_ESCAPE_MARKER}ends *\/ here */ A`,
        );
      });
      it('should keep a literal escaped terminator', () => {
        expect(new JDLEnumValue('A', undefined, String.raw`ends *\/ here`).toString()).toBe(String.raw`/** ends *\/ here */ A`);
      });
      it('should keep backslashes outside an escaped comment', () => {
        expect(new JDLEnumValue('A', undefined, String.raw`C:\path`).toString()).toBe(String.raw`/** C:\path */ A`);
      });
      it('should escape backslashes in a comment with a terminator', () => {
        expect(new JDLEnumValue('A', undefined, String.raw`Use \\server\share and end */ now`).toString()).toBe(
          String.raw`/** ${JDL_COMMENT_ESCAPE_MARKER}Use \\\\server\\share and end *\/ now */ A`,
        );
      });
    });
  });
});
