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
import { before, describe, exnode, expect, it } from 'expect-node';
import test from 'node:test';

import {
  checkContentIn,
  convertToPrettierExpressions,
  createBaseNeedle,
  createNeedleCallback,
  getNeedlesPositions,
  insertContentBeforeNeedle,
} from './needles.ts';

import { defaultHelpers as helpers } from '#testing';

describe('needles - support', () => {
  describe('convertToPrettierExpressions', () => {
    it('should add whitespaces pattern to spaces', () => {
      expect(convertToPrettierExpressions('1 2 3')).toBe(String.raw`1[\s\n]*2[\s\n]*3`);
    });
    it('should add whitespaces pattern to before >', () => {
      expect(convertToPrettierExpressions('>')).toBe(String.raw`,?\n?[\s]*>`);
    });
    it('should add whitespaces pattern to after <', () => {
      expect(convertToPrettierExpressions('<')).toBe(String.raw`<\n?[\s]*`);
    });
    it('should add whitespaces pattern to before )', () => {
      expect(convertToPrettierExpressions(String.raw`\)`)).toBe(String.raw`,?\n?[\s]*\)`);
    });
    it('should add whitespaces pattern to after (', () => {
      expect(convertToPrettierExpressions(String.raw`\(`)).toBe(String.raw`\(\n?[\s]*`);
    });
  });
  describe('checkContentIn', () => {
    it('should throw without content', () => {
      // @ts-expect-error
      expect(() => checkContentIn('bar')).toThrow();
    });

    for (const ignoreWhitespaces of [true, false]) {
      it(`should match whole words only with ignoreWhitespaces ${ignoreWhitespaces}`, () => {
        const isIn = (contentToCheck: string, content: string) => checkContentIn(contentToCheck, content, ignoreWhitespaces);
        expect(isIn('FooModule,', '  BarFooModule,')).toBe(false);
        expect(isIn('FooModule', 'FooModules')).toBe(false);
        expect(isIn('$foo', 'a$foo')).toBe(false);
        expect(isIn('FooModule,', 'BarFooModule,\n  FooModule,')).toBe(true);
        expect(isIn('  FooModule', '  FooModule\n')).toBe(true);
        expect(isIn("'foo'", "bar'foo'bar")).toBe(true);
      });
    }

    for (const flags of ['', 'g', 'y']) {
      it(`should give the same answer each time with a regular expression with the flags '${flags}'`, () => {
        const contentToCheck = new RegExp('foo', flags);
        expect([1, 2, 3].map(() => checkContentIn(contentToCheck, 'foo bar'))).toEqual([true, true, true]);
        expect(checkContentIn(contentToCheck, 'bar')).toBe(false);
      });
    }

    it('should throw without contentToCheck', () => {
      // @ts-expect-error
      expect(() => checkContentIn(undefined, 'bar')).toThrow();
    });

    it('should be truthy for identical string', () => {
      expect(checkContentIn('bar', 'bar')).toBeTruthy();
    });

    it('should be truthy for string containing', () => {
      expect(checkContentIn('bar', 'foo bar foo')).toBeTruthy();
    });

    it('should be truthy for whitespace changes', () => {
      expect(checkContentIn('bar', 'foo    bar    foo')).toBeTruthy();
    });

    it('should be truthy for new lines in the content', () => {
      expect(
        checkContentIn(
          'bar foo',
          `foo    bar
  foo`,
        ),
      ).toBeTruthy();
    });

    it('should be truthy for new lines in the content to check', () => {
      expect(
        checkContentIn(
          `bar
 foo`,
          'foo    bar foo',
        ),
      ).toBeTruthy();
    });

    it('should be truthy for function params', () => {
      expect(
        checkContentIn(
          `foo(bar)`,
          `
  foo(
   bar
  )`,
        ),
      ).toBeTruthy();
    });

    it('should be truthy for function params with last param separator', () => {
      expect(
        checkContentIn(
          `foo(bar)`,
          `
  foo(
   bar,
  )`,
        ),
      ).toBeTruthy();
    });

    it('should be truthy for generic params', () => {
      expect(
        checkContentIn(
          `foo<bar>`,
          `
  foo<
   bar,
  >`,
        ),
      ).toBeTruthy();
    });
  });

  describe('insertContentBeforeNeedle', () => {
    it('should throw without content', () => {
      expect(() =>
        // @ts-expect-error
        insertContentBeforeNeedle({
          contentToAdd: 'bar',
          needle: 'bar',
        }),
      ).toThrow();
    });

    it('should throw without needle', () => {
      expect(() =>
        // @ts-expect-error
        insertContentBeforeNeedle({
          content: 'bar',
          contentToAdd: 'bar',
        }),
      ).toThrow();
    });

    it('should throw without contentToAdd', () => {
      expect(() =>
        // @ts-expect-error
        insertContentBeforeNeedle({
          content: 'bar',
          needle: 'bar',
        }),
      ).toThrow();
    });

    ['//', '<!--', '/*', '#', '{/*'].forEach(needlePrefix => {
      describe(`${needlePrefix} prefixed needles`, () => {
        const needle = 'a-needle';
        const contentToAdd = `a bar value
another bar value`;

        it('should insert content and add ident - snapshot', () => {
          const content = insertContentBeforeNeedle({
            content: `
        ${needlePrefix} jhipster-needle-${needle}
`,
            contentToAdd,
            needle,
          });

          expect(content).toMatchInlineSnapshot(`
  "
          a bar value
          another bar value
          ${needlePrefix} jhipster-needle-a-needle
  "
  `);
        });

        it('should insert an array of content and add ident - snapshot', () => {
          const content = insertContentBeforeNeedle({
            content: `
        ${needlePrefix} jhipster-needle-${needle}
`,
            contentToAdd: [contentToAdd, `${contentToAdd}2`],
            needle,
          });

          expect(content).toMatchInlineSnapshot(`
  "
          a bar value
          another bar value
          a bar value
          another bar value2
          ${needlePrefix} jhipster-needle-a-needle
  "
  `);
        });

        it('should insert content with needles at start and end of contents - snapshot', () => {
          const content = insertContentBeforeNeedle({
            content: `${needlePrefix} jhipster-needle-${needle}`,
            contentToAdd,
            needle,
          });

          expect(content).toMatchInlineSnapshot(`
"a bar value
another bar value
${needlePrefix} jhipster-needle-a-needle"
`);
        });

        it('should not insert content with needles with extra letter', () => {
          const content = insertContentBeforeNeedle({
            content: `${needlePrefix} jhipster-needle-${needle}a`,
            contentToAdd,
            needle,
          });

          expect(content).toBeNull();
        });

        it('should not insert content with needles with extra dash', () => {
          const content = insertContentBeforeNeedle({
            content: `${needlePrefix} jhipster-needle-${needle}-`,
            contentToAdd,
            needle,
          });

          expect(content).toBeNull();
        });

        it('should not insert content without a leading space', () => {
          const content = insertContentBeforeNeedle({
            content: `${needlePrefix}jhipster-needle-${needle}-`,
            contentToAdd,
            needle,
          });

          expect(content).toBeNull();
        });

        it('should throw when 2 needles exists', () => {
          expect(() =>
            insertContentBeforeNeedle({
              content: `
        ${needlePrefix} jhipster-needle-${needle}
        ${needlePrefix} jhipster-needle-${needle}
`,
              contentToAdd,
              needle,
            }),
          ).toThrow();
        });
      });
    });
    for (const [needleSuffix, description] of [
      ['', 'empty string'],
      ['\n', 'newline'],
      [' - foo', 'dash'],
      ['\r\n', 'carriage return newline'],
    ]) {
      const needle = 'a-needle';
      const contentToAdd = `a bar value
another bar value`;

      describe(`${description} suffixed needles`, () => {
        it('should not insert content without a leading space', () => {
          const oldContent = `// jhipster-needle-${needle}${needleSuffix}`;
          const content = insertContentBeforeNeedle({
            content: oldContent,
            contentToAdd,
            needle,
          });

          expect(content).toBe(`${contentToAdd}
${oldContent}`);
        });
      });
    }

    it('should replace content between start and end needles', () => {
      const content = insertContentBeforeNeedle({
        content: `// jhipster-needle-a-needle-start
old content
// jhipster-needle-a-needle
`,
        contentToAdd: 'new content',
        needle: 'a-needle',
      });

      expect(content).toBe(`// jhipster-needle-a-needle-start
new content
// jhipster-needle-a-needle
`);
    });
  });

  describe('getNeedlesPositions', () => {
    it('should return empty array for content without needles', () => {
      expect(getNeedlesPositions('just some content')).toEqual([]);
    });

    it('should find a single needle with unix line endings', () => {
      const content = `line 1
// jhipster-needle-test
line 3`;
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(1);
      expect(positions[0]).toMatchObject({ start: 7, end: 31 });
    });

    it('should find a single needle with windows line endings', () => {
      const content = `line 1\r\n// jhipster-needle-test\r\nline 3`;
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(1);
      expect(positions[0]).toMatchObject({ start: 8 });
    });

    it('should find multiple needles in reverse order', () => {
      const content = `// jhipster-needle-first
some content
// jhipster-needle-second
more content
// jhipster-needle-third`;
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(3);
      // positions are unshifted so they come in reverse order
      expect(positions[0].start).toBeGreaterThan(positions[1].start);
      expect(positions[1].start).toBeGreaterThan(positions[2].start);
    });

    it('should skip whitelisted needles', () => {
      const content = `// jhipster-needle-liquibase-add-incremental-changelog
// jhipster-needle-test`;
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(1);
      expect(positions[0].end).toBeGreaterThan(55);
    });

    it('should find needles with different comment prefixes', () => {
      const tests = [
        `<!-- jhipster-needle-html -->
`,
        `// jhipster-needle-js
content`,
        `# jhipster-needle-py
content`,
        `/* jhipster-needle-java */
content
`,
      ];
      tests.forEach(content => {
        const positions = getNeedlesPositions(content);
        expect(positions.length).toBeGreaterThanOrEqual(1);
      });
    });

    it('should find needle at the start of content', () => {
      const content = '// jhipster-needle-test\nsome content';
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(1);
      expect(positions[0].start).toBe(0);
    });

    it('should find needle at the end of content without newline', () => {
      const content = 'some content\n// jhipster-needle-test';
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(1);
      expect(positions[0].start).toBe(13);
    });

    it('should support custom needle pattern', () => {
      const content = `// custom-needle-one
// jhipster-needle-test
// custom-needle-two`;
      const positions = getNeedlesPositions(content, String.raw`custom-needle-(?:[-\w]*)`);
      expect(positions).toHaveLength(2);
    });

    it('should handle needles with additional text after them', () => {
      const content = `// jhipster-needle-test - some description
// jhipster-needle-another - more text`;
      const positions = getNeedlesPositions(content);
      expect(positions).toHaveLength(2);
    });
  });

  describe('createNeedleCallback', () => {
    const needle = 'a-needle';
    const contentToAdd = 'content to add';
    let gen: Awaited<ReturnType<typeof helpers.instantiateDummyBaseCoreGenerator>>;

    before(async () => {
      gen = await helpers.instantiateDummyBaseCoreGenerator();
    });

    it('should throw without needle', () => {
      // @ts-expect-error
      expect(() => createNeedleCallback({ contentToAdd })).toThrow();
    });

    it('should throw without contentToAdd', () => {
      // @ts-expect-error
      expect(() => createNeedleCallback({ needle })).toThrow();
    });

    it('should return a function', () => {
      expect(createNeedleCallback({ contentToAdd, needle })).toBeInstanceOf(Function);
    });

    it('returned function should throw on missing content', () => {
      const needleCallback = createNeedleCallback({ contentToAdd, needle });
      // @ts-expect-error invalid params
      expect(() => needleCallback.call(gen)).toThrow(/content is required/);
    });

    it('returned function should throw on missing needle', () => {
      const needleCallback = createNeedleCallback({ contentToAdd, needle });
      // @ts-expect-error invalid params
      expect(() => needleCallback.call(gen, 'no needle')).toThrow(/Missing required jhipster-needle/);
    });

    it('returned function should not throw on optional missing needle', () => {
      const content = 'no needle';
      const needleCallback = createNeedleCallback({ contentToAdd, needle, optional: true });
      expect(needleCallback.call(gen, content, 'file')).toBe(content);
    });

    it('returned function should add contentToAdd - snapshot', () => {
      const needleCallback = createNeedleCallback({ contentToAdd, needle });
      expect(needleCallback.call(gen, `// jhipster-needle-${needle}`, 'file')).toMatchInlineSnapshot(`
"content to add
// jhipster-needle-a-needle"
`);
    });

    it('returned function should add contentToAdd array - snapshot', () => {
      const needleCallback = createNeedleCallback({ contentToAdd: [contentToAdd, `${contentToAdd}2`], needle });
      expect(needleCallback.call(gen, `// jhipster-needle-${needle}`, 'any-file')).toMatchInlineSnapshot(`
"content to add
content to add2
// jhipster-needle-a-needle"
`);
    });

    it('returned function should add contentToAdd array of objects - snapshot', () => {
      const needleCallback = createNeedleCallback({
        contentToAdd: [
          { content: contentToAdd },
          { content: `${contentToAdd}2` },
          { content: 'existing content' },
          { content: 'test', contentToCheck: 'another existing' },
        ],
        needle,
      });
      expect(
        needleCallback.call(
          gen,
          `existing content
another existing
// jhipster-needle-${needle}`,
          'any-file',
        ),
      ).toMatchInlineSnapshot(`
"existing content
another existing
content to add
content to add2
// jhipster-needle-a-needle"
`);
    });

    for (const names of [
      ['BarFoo', 'Foo'],
      ['Foo', 'BarFoo'],
      ['Foo', 'FooBar'],
    ]) {
      it(`should add ${names.join(' then ')} once each, when added again too`, () => {
        const addModules = (content: string) => {
          for (const name of names) {
            content = createNeedleCallback({ contentToAdd: `${name}Module`, needle }).call(gen, content, 'file')!;
          }
          return content;
        };
        const content = addModules(`// jhipster-needle-${needle}`);
        expect(content).toBe(`${names[0]}Module\n${names[1]}Module\n// jhipster-needle-${needle}`);
        expect(addModules(content)).toBe(content);
      });
    }

    it('should check contentToCheck instead of contentToAdd', () => {
      const content = `use(foo);\n// jhipster-needle-${needle}`;
      const add = (contentToCheck: string) =>
        createNeedleCallback({ contentToAdd: 'foo', contentToCheck, needle }).call(gen, content, 'file');
      expect(add('import foo')).toBe(`use(foo);\nfoo\n// jhipster-needle-${needle}`);
      expect(add('use(foo)')).toBe(content);
    });

    it('should check the contentToCheck of each item instead of its content', () => {
      const content = `use(foo);\n// jhipster-needle-${needle}`;
      expect(
        createNeedleCallback({ contentToAdd: [{ content: 'foo', contentToCheck: 'import foo' }], needle }).call(gen, content, 'file'),
      ).toBe(`use(foo);\nfoo\n// jhipster-needle-${needle}`);
    });

    it('contentToAdd should be called - snapshot', () => {
      const contentToAdd = test.mock.fn((_arg0: string, _arg1: any) => 'result content');
      const needleCallback = createNeedleCallback({ contentToAdd, needle });
      const content = `  // jhipster-needle-${needle}`;
      expect(needleCallback.call(gen, content, 'file')).toMatchInlineSnapshot(`"result content"`);
      expect(contentToAdd.mock.callCount()).toBe(1);
      expect(contentToAdd.mock.calls[0].arguments[0]).toBe(content);
      expect(contentToAdd.mock.calls[0].arguments[1]).toMatchInlineSnapshot(`
{
  "indentPrefix": "  ",
  "needleIndent": 2,
  "needleIndex": 2,
  "needleLineIndex": 0,
}
`);
    });
  });

  describe('createBaseNeedle', () => {
    const needles = { aNeedle: 'content to add' };

    it('should throw without needles parameter', () => {
      // @ts-expect-error
      expect(() => createBaseNeedle()).toThrow(/needles is required/);
    });

    it('should throw with empty needles', () => {
      expect(() => createBaseNeedle({})).toThrow(/At least 1 needle is required/);
    });

    it('should throw with options and empty needles', () => {
      expect(() => createBaseNeedle({ optional: true }, {})).toThrow(/At least 1 needle is required/);
    });

    it('should return a function', () => {
      expect(createBaseNeedle(needles)).toBeInstanceOf(Function);
    });

    it('should throw with filePath without generator', () => {
      const filePath = 'file.foo';
      // @ts-expect-error invalid params
      expect(() => createBaseNeedle({ filePath }, needles)).toThrow(/when passing filePath, the generator is required/);
    });

    it('should execute editFile if generator and filePath is passed', async () => {
      const filePath = 'file.foo';
      const generator = await helpers.instantiateDummyBaseCoreGenerator();
      const spy = exnode.spyOn(generator, 'editFile');
      spy.mockImplementation(() => undefined as any);
      createBaseNeedle.call(generator, { filePath }, needles);
      expect(generator.editFile).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenLastCalledWith(filePath, expect.any(Function));
    });
  });
});
