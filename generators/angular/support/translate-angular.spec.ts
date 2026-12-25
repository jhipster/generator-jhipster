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
import { inspect } from 'node:util';

import type { GetWebappTranslationCallback } from '../../client/translation.ts';

import { createTranslationReplacer, isTranslatedAngularFile } from './translate-angular.ts';

describe('generator - angular - transform', () => {
  describe('replaceAngularTranslations', () => {
    let replaceAngularTranslations: ReturnType<typeof createTranslationReplacer>;
    let enabledAngularTranslations: ReturnType<typeof createTranslationReplacer>;

    beforeEach(() => {
      let value = 0;
      const testImpl: GetWebappTranslationCallback = (key, data) =>
        key === 'blank' ? '' : `translated-value-${key}-${data ? `${inspect(data)}-` : ''}${value++}`;
      replaceAngularTranslations = createTranslationReplacer(exnode.fn<GetWebappTranslationCallback>().mockImplementation(testImpl), {
        jhiPrefix: 'jhi',
        enableTranslation: false,
      });
      enabledAngularTranslations = createTranslationReplacer(exnode.fn<GetWebappTranslationCallback>().mockImplementation(testImpl), {
        jhiPrefix: 'jhi',
        enableTranslation: true,
      });
    });

    describe('with translation disabled', () => {
      describe('.html files', () => {
        const extension = '.html';

        it('should translate __jhiTransformTranslate__ function - snapshot', () => {
          const body = `
<h1>__jhiTransformTranslate__('activate.title1')</h1>
<h1>__jhiTransformTranslate__('activate.title2')</h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1>translated-value-activate.title1-1</h1>
<h1>translated-value-activate.title2-0</h1>
"
`);
        });

        it('should remove jhiTranslate attribute - snapshot', () => {
          const body = `
<h1 jhiTranslate="activate.title1">activate.title1</h1>
<h1 jhiTranslate="activate.title2">activate.title2</h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1>activate.title1</h1>
<h1>activate.title2</h1>
"
`);
        });

        it('should remove [translateValues] attribute - snapshot', () => {
          const body = `
<h1 [translateValues]="{ max: 50 }">translate-values1</h1>
<h1 [translateValues]="{ max: 50 }">translate-values2</h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1>translate-values1</h1>
<h1>translate-values2</h1>
"
`);
        });

        it('should remove nested [translateValues] attribute - snapshot', () => {
          const body = `
<h1 [translateValues]="{ max: 50 }"><span [translateValues]="{ max: 50 }">translate-values1</span></h1>
<h1 [translateValues]="{ max: 50 }"><span [translateValues]="{ max: 50 }">translate-values2</span></h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1><span>translate-values1</span></h1>
<h1><span>translate-values2</span></h1>
"
`);
        });

        it('should remove [translateValues] attribute with any character - snapshot', () => {
          const body = `
<h1 [translateValues]="{  %79kma#@ }">translate-values1</h1>
<h1 [translateValues]="{  %79kma#@ }">translate-values2</h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1>translate-values1</h1>
<h1>translate-values2</h1>
"
`);
        });

        it('should remove nested [translateValues] attributes - snapshot', () => {
          const body = `
<h1 [translateValues]="{ max: 50 }"><span [translateValues]="{ max: 50 }">translate-values1</span></h1>
<h1 [translateValues]="{ max: 20 }"><span [translateValues]="{ max: 20 }">translate-values2</span></h1>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<h1><span>translate-values1</span></h1>
<h1><span>translate-values2</span></h1>
"
`);
        });

        it('should replace placeholder attribute value with translated value - snapshot', () => {
          const body = `
<input placeholder="{{ 'global.form.currentpassword.placeholder1' | translate }}"/>
<input placeholder="{{ 'global.form.currentpassword.placeholder2' | translate }}"/>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<input placeholder="translated-value-global.form.currentpassword.placeholder1-0"/>
<input placeholder="translated-value-global.form.currentpassword.placeholder2-1"/>
"
`);
        });

        it('should replace title attribute value with translated value - snapshot', () => {
          const body = `
<input title="{{ 'global.form.currentpassword.title1' | translate }}"/>
<input title="{{ 'global.form.currentpassword.title2' | translate }}"/>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<input title="translated-value-global.form.currentpassword.title1-0"/>
<input title="translated-value-global.form.currentpassword.title2-1"/>
"
`);
        });

        it('should replace __jhiTranslatePipe__ with translated value - snapshot', () => {
          const body = `
<input title="__jhiTranslatePipe__('global.form.currentpassword.title1')"/>
<input title="__jhiTranslatePipe__('global.form.currentpassword.title2')"/>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<input title="translated-value-global.form.currentpassword.title1-1"/>
<input title="translated-value-global.form.currentpassword.title2-0"/>
"
`);
        });

        it('should replace __jhiTranslatePipe__ with translation pipe - snapshot', () => {
          const body = `
<input title="__jhiTranslatePipe__('global.form.currentpassword.title1')"/>
<input title="__jhiTranslatePipe__('global.form.currentpassword.title2')"/>
`;
          expect(enabledAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<input title="{{ 'global.form.currentpassword.title1' | translate }}"/>
<input title="{{ 'global.form.currentpassword.title2' | translate }}"/>
"
`);
        });

        it('should replace __jhiTranslateTag__ with translated value - snapshot', () => {
          const body = `
<tag>__jhiTranslateTag__('global.form.currentpassword.title1', { "username": "account()!.login" })</tag>
<tag>
__jhiTranslateTag__('global.form.currentpassword.title2')
</tag>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<tag>translated-value-global.form.currentpassword.title1-{ username: &apos;{{ account()!.login }}&apos; }-1</tag>
<tag>
translated-value-global.form.currentpassword.title2-0
</tag>
"
`);
        });

        it('should replace __jhiTranslateTag__ with empty translated value - snapshot', () => {
          const body = `<tag>__jhiTranslateTag__('blank', { "username": "account()!.login" })</tag>`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`"<tag></tag>"`);
        });

        it('should replace __jhiTranslateTag__ with translation attribute and value - snapshot', () => {
          const body = `
<tag>__jhiTranslateTag__('global.form.currentpassword.title1', { "username": "account()!.login" })</tag>
<tag>
__jhiTranslateTag__('global.form.currentpassword.title2')
</tag>
`;
          expect(enabledAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<tag jhiTranslate="global.form.currentpassword.title1" [translateValues]="{ username: account()!.login }">translated-value-global.form.currentpassword.title1-{ username: &apos;{{ account()!.login }}&apos; }-1</tag>
<tag jhiTranslate="global.form.currentpassword.title2">
translated-value-global.form.currentpassword.title2-0
</tag>
"
`);
        });

        it('should replace __jhiTranslateTagPipe__ with translated value - snapshot', () => {
          const body = `
<tag>__jhiTranslateTagPipe__('global.form.currentpassword.title1', { "username": "translation.key" })</tag>
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<tag>translated-value-global.form.currentpassword.title1-{ username: &apos;translated-value-translation.key-0&apos; }-1</tag>
"
`);
        });

        it('should replace __jhiTranslateTagPipe__ with translation attribute and value - snapshot', () => {
          const body = `
<tag>__jhiTranslateTagPipe__('global.form.currentpassword.title1', { "username": "translation.key" })</tag>
`;
          expect(enabledAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
<tag jhiTranslate="global.form.currentpassword.title1" [translateValues]="{ username: ('translation.key' | translate) }">translated-value-global.form.currentpassword.title1-{ username: &apos;translated-value-translation.key-0&apos; }-1</tag>
"
`);
        });
      });

      describe('.route.ts files', () => {
        const extension = '.route.ts';

        it('should translate title fields with translation values - snapshot', () => {
          const body = `
title: 'activate.title1',
title: 'activate.title2',
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
title: 'translated-value-activate.title1-0',
title: 'translated-value-activate.title2-1',
"
`);
        });
      });

      describe('.routes.ts files', () => {
        const extension = '.routes.ts';

        it('should translate title fields with translation values - snapshot', () => {
          const body = `
title: 'activate.title1',
title: 'activate.title2',
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
title: 'translated-value-activate.title1-0',
title: 'translated-value-activate.title2-1',
"
`);
        });
      });

      describe('a translation with a backslash and quotes', () => {
        it('should escape them for the quotes of the title', () => {
          const replaceTranslations = createTranslationReplacer(() => String.raw`C:\l'"été`, {
            jhiPrefix: 'jhi',
            enableTranslation: false,
          });
          expect(replaceTranslations(`title: 'error.title',\ntitle: "error.title",`, '.routes.ts')).toBe(
            String.raw`title: 'C:\\l\'"été',
title: "C:\\l'\"été",`,
          );
        });
      });

      describe('an enum with the characters of the html and of the expressions in its texts', () => {
        it('should write them by their codes', () => {
          const getTexts = (() => ({ A: '{1} & <b>"x"</b>', B: 'plain' })) as unknown as GetWebappTranslationCallback;
          const replaceTranslations = createTranslationReplacer(getTexts, { jhiPrefix: 'jhi', enableTranslation: false });
          expect(replaceTranslations(`<b>__jhiTranslatePipeEnum__('app.Size', { "value": "size" })</b>`, '.html')).toBe(
            String.raw`<b>{{ {"A":"\u007b1\u007d \u0026 \u003cb\u003e\"x\"\u003c/b\u003e","B":"plain"}[size] }}</b>`,
          );
        });
      });

      describe('.module.ts files', () => {
        const extension = '.module.ts';

        it('should translate title fields with translation values - snapshot', () => {
          const body = `
title: 'activate.title1',
title: 'activate.title2',
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
title: 'translated-value-activate.title1-0',
title: 'translated-value-activate.title2-1',
"
`);
        });
      });

      describe('.error.route.ts files', () => {
        const extension = '.error.route.ts';

        it('should translate errorMessage fields with translation values - snapshot', () => {
          const body = `
errorMessage: 'activate.title1',
errorMessage: 'activate.title2',
`;
          expect(replaceAngularTranslations(body, extension)).toMatchInlineSnapshot(`
"
errorMessage: 'translated-value-activate.title1-0',
errorMessage: 'translated-value-activate.title2-1',
"
`);
        });
      });
    });
  });

  describe('isTranslatedAngularFile', () => {
    for (const folder of ['/home/user/work/app', '/home/user/.work/app']) {
      it(`should match the files of an application in ${folder}`, () => {
        expect(isTranslatedAngularFile({ path: `${folder}/src/main/webapp/app/app.html` } as any)).toBe(true);
      });

      it(`should not match the other files of an application in ${folder}`, () => {
        expect(isTranslatedAngularFile({ path: `${folder}/src/main/webapp/app/app.scss` } as any)).toBe(false);
      });
    }
  });
});
