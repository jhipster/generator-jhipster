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
import { beforeEach, describe, exnode, expect, it } from 'expect-node';

import type { GetWebappTranslationCallback } from '../../client/translation.ts';

import {
  createJhiTransformTranslateReplacer,
  createJhiTransformTranslateStringifyReplacer,
  createJhiTranslateReplacer,
  escapeTranslationLiteral,
  escapeTsTranslationValue,
  parseInterpolatedNumber,
  translateLiteral,
  unescapeStringLiteral,
} from './translate.ts';

describe('generator - languages - translate', () => {
  let getWebappTranslation: ReturnType<ReturnType<typeof exnode.fn>['mockImplementation']>;

  beforeEach(() => {
    let value = 0;
    getWebappTranslation = exnode.fn().mockImplementation((key, interpolation = '') => {
      if (interpolation) {
        interpolation = `-${JSON.stringify(interpolation)}`;
      }
      return `${key}${interpolation}-translated-"-'-value-${value++}`;
    });
  });

  describe('escapeTsTranslationValue', () => {
    it('should escape the backslash and the single quote', () => {
      expect(escapeTsTranslationValue(String.raw`C:\l'été`)).toBe(String.raw`C:\\l\'été`);
    });
  });

  describe('escapeTranslationLiteral', () => {
    const text = String.raw`C:\l'été "x" &Egrave;`;

    it('should escape the backslash and the quote of a string', () => {
      expect([escapeTranslationLiteral(text, "'"), escapeTranslationLiteral(text, '"')]).toEqual([
        String.raw`C:\\l\'été "x" &Egrave;`,
        String.raw`C:\\l'été \"x\" &Egrave;`,
      ]);
    });

    it('should escape the backslash, the backtick and the interpolation of a template literal', () => {
      expect(escapeTranslationLiteral(`C:\\ qo\`shildi \${id} $5 {x}`, '`')).toBe(`C:\\\\ qo\\\`shildi \\\${id} $5 {x}`);
    });

    it('should write the double quote of an attribute as an entity and the other characters as they are', () => {
      expect(escapeTranslationLiteral(text, 'attribute')).toBe(String.raw`C:\l'été &quot;x&quot; &Egrave;`);
    });
  });

  describe('parseInterpolatedNumber', () => {
    it('should parse a number', () => {
      expect(['0.01', '-5', '20', '1e3'].map(value => parseInterpolatedNumber(value))).toEqual([0.01, -5, 20, 1000]);
    });

    it('should not parse another value', () => {
      expect(['', ' ', 'id', "'5'", 'Infinity'].map(value => parseInterpolatedNumber(value))).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      ]);
    });
  });

  describe('translateLiteral', () => {
    const getTranslation: GetWebappTranslationCallback = (key, data) => `${key}'s "${typeof data?.value}" ${data?.value}`;

    it('should write the translation between the delimiters of the literal, its text escaped', () => {
      expect(
        (["'", '"', '`', 'attribute'] as const).map(literal => translateLiteral(getTranslation, 'it', { value: -1.5 }, literal)),
      ).toEqual([
        String.raw`'it\'s "number" -1.5'`,
        String.raw`"it's \"number\" -1.5"`,
        '`it\'s "number" -1.5`',
        '"it\'s &quot;number&quot; -1.5"',
      ]);
    });

    it('should interpolate a string as code written as it is', () => {
      expect(translateLiteral(getTranslation, 'it', { value: `\${id}` }, '`')).toBe(`\`it's "string" \${id}\``);
    });

    it('should write a translation without interpolation', () => {
      expect(translateLiteral(getTranslation, 'it', undefined, "'")).toBe(String.raw`'it\'s "undefined" undefined'`);
    });

    it('should escape an interpolated text with the translation', () => {
      const data = { value: { text: 'a\'"\\' } };
      expect((["'", '"', '`', 'attribute'] as const).map(literal => translateLiteral(getTranslation, 'it', data, literal))).toEqual([
        String.raw`'it\'s "string" a\'"\\'`,
        String.raw`"it's \"string\" a'\"\\"`,
        '`it\'s "string" a\'"\\\\`',
        String.raw`"it's &quot;string&quot; a'&quot;\"`,
      ]);
    });
  });

  describe('unescapeStringLiteral', () => {
    it('should undo the escapes of a string', () => {
      expect(unescapeStringLiteral(String.raw`it\'s \"x\" C:\\d \n\t \x41\u0042\u{1F600} \q`)).toBe(`it's "x" C:\\d \n\t AB\u{1F600} q`);
    });

    it('should drop the backslash of a line continuation', () => {
      expect(unescapeStringLiteral('a\\\nb')).toBe('ab');
    });
  });

  describe('escapeTranslationLiteral with a line break', () => {
    it('should escape it in a string and keep it in a template literal', () => {
      expect((["'", '"', '`'] as const).map(literal => escapeTranslationLiteral('a\nb\r', literal))).toEqual([
        String.raw`a\nb\r`,
        String.raw`a\nb\r`,
        'a\nb\r',
      ]);
    });
  });

  describe('jhiTransformTranslate', () => {
    let jhiTransformTranslate: ReturnType<typeof createJhiTransformTranslateReplacer>;

    beforeEach(() => {
      jhiTransformTranslate = createJhiTransformTranslateReplacer(getWebappTranslation);
    });

    it('should replace __jhiTransformTranslate__ function - snapshot', () => {
      const body = `
__jhiTransformTranslate__('global')
`;
      expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
global-translated-"-'-value-0
"
`);
    });

    it('should replace __jhiTransformTranslate__ function with interpolation - snapshot', () => {
      const body = `
__jhiTransformTranslate__('global', { "min":20, "max": 50, "pattern": "^[a-zA-Z0-9]*$",
"anotherPattern": "^[a-zA-Z0-9]*$",
"dynamic": "exec()"
})
`;
      expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
global-{"min":20,"max":50,"pattern":"^[a-zA-Z0-9]*$","anotherPattern":"^[a-zA-Z0-9]*$","dynamic":"exec()"}-translated-"-'-value-0
"
`);
    });
  });

  describe('jhiTransformTranslate with escapeHtml', () => {
    let jhiTransformTranslate: ReturnType<typeof createJhiTransformTranslateReplacer>;

    beforeEach(() => {
      jhiTransformTranslate = createJhiTransformTranslateReplacer(getWebappTranslation, { escapeHtml: true });
    });

    describe('with translation disabled', () => {
      describe('.tsx files', () => {
        it('should replace __jhiTransformTranslate__ function - snapshot', () => {
          const body = `
__jhiTransformTranslate__('global')
`;
          expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
global-translated-&quot;-&apos;-value-0
"
`);
        });

        it('should replace __jhiTransformTranslate__ function with interpolation - snapshot', () => {
          const body = `
__jhiTransformTranslate__('global', { "min": 20, "max": 50, "pattern": "^[a-zA-Z0-9]*$",
  "anotherPattern": "^[a-zA-Z0-9]*$",
  "dynamic": "exec()"
})
`;
          expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
global-{&quot;min&quot;:20,&quot;max&quot;:50,&quot;pattern&quot;:&quot;^[a-zA-Z0-9]*$&quot;,&quot;anotherPattern&quot;:&quot;^[a-zA-Z0-9]*$&quot;,&quot;dynamic&quot;:&quot;exec()&quot;}-translated-&quot;-&apos;-value-0
"
`);
        });
      });
    });
  });

  describe('jhiTransformTranslate with wrapTranslation', () => {
    let jhiTransformTranslate: ReturnType<typeof createJhiTransformTranslateReplacer>;

    beforeEach(() => {
      jhiTransformTranslate = createJhiTransformTranslateReplacer(getWebappTranslation, { wrapTranslation: '"' });
    });

    describe('with translation disabled', () => {
      describe('.tsx files', () => {
        it('should replace __jhiTransformTranslate__ function - snapshot', () => {
          const body = `
__jhiTransformTranslate__('global')
`;
          expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
"global-translated-"-'-value-0"
"
`);
        });

        it('should replace __jhiTransformTranslate__ function with interpolation - snapshot', () => {
          const body = `
__jhiTransformTranslate__('global', { "min":20, "max": 50, "pattern": "^[a-zA-Z0-9]*$",
  "anotherPattern": "^[a-zA-Z0-9]*$",
  "dynamic": "exec()"
})
__jhiTransformTranslate__('logs.nbloggers', { "total": "{{ loggers.length }}" })

`;
          expect(jhiTransformTranslate(body)).toMatchInlineSnapshot(`
"
"global-{"min":20,"max":50,"pattern":"^[a-zA-Z0-9]*$","anotherPattern":"^[a-zA-Z0-9]*$","dynamic":"exec()"}-translated-"-'-value-1"
"logs.nbloggers-{"total":"{{ loggers.length }}"}-translated-"-'-value-0"

"
`);
        });
      });
    });
  });

  describe('jhiTransformTranslateStringify', () => {
    let jhiTransformTranslateStringify: ReturnType<typeof createJhiTransformTranslateStringifyReplacer>;

    beforeEach(() => {
      jhiTransformTranslateStringify = createJhiTransformTranslateStringifyReplacer(getWebappTranslation);
    });

    it('should replace __jhiTransformTranslateStringify__ function - snapshot', () => {
      const body = `
__jhiTransformTranslateStringify__('global')
`;
      expect(jhiTransformTranslateStringify(body)).toMatchInlineSnapshot(`
"
"global-translated-\\"-'-value-0"
"
`);
    });
  });

  describe('jhiTranslate', () => {
    let jhiTranslateReplacer: ReturnType<typeof createJhiTranslateReplacer>;

    beforeEach(() => {
      jhiTranslateReplacer = createJhiTranslateReplacer(opts => JSON.stringify(opts), {
        prefixPattern: String.raw`>\s*`,
        suffixPattern: String.raw`\s*<`,
      });
    });

    it('should replace __jhiTranslateFoo__ function - snapshot', () => {
      const body = `
__jhiTranslateFoo__('global')
>__jhiTranslateFoo__('global')<
>
__jhiTranslateFoo__('local', { "min":20, "max": 50, "pattern": "^[a-zA-Z0-9]*$",
"anotherPattern": "^[a-zA-Z0-9]*$",
"dynamic": "exec()"
})
<
`;
      // @ts-expect-error FIXME
      expect(jhiTranslateReplacer(body)).toMatchInlineSnapshot(`
"
{"key":"global","type":"Foo","prefix":"","suffix":""}
{"key":"global","type":"Foo","prefix":">","suffix":"<"}
{"key":"local","interpolate":"{ \\"min\\":20, \\"max\\": 50, \\"pattern\\": \\"^[a-zA-Z0-9]*$\\",\\n\\"anotherPattern\\": \\"^[a-zA-Z0-9]*$\\",\\n\\"dynamic\\": \\"exec()\\"\\n}","parsedInterpolate":{"min":20,"max":50,"pattern":"^[a-zA-Z0-9]*$","anotherPattern":"^[a-zA-Z0-9]*$","dynamic":"exec()"},"type":"Foo","prefix":">\\n","suffix":"\\n<"}
"
`);
    });
  });
});
