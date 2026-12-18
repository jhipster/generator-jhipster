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
import { passthrough } from '@yeoman/transform';
import type { MemFsEditorFile } from 'mem-fs-editor';
import { Minimatch } from 'minimatch';

import type CoreGenerator from '../../base-core/index.ts';
import type { GetWebappTranslationCallback } from '../../client/translation.ts';
import {
  type InterpolatedText,
  escapeTranslationLiteral,
  parseInterpolatedNumber,
  translateLiteral,
  unescapeStringLiteral,
} from '../../languages/support/index.ts';

function replaceTranslationAttributes({
  content,
  getWebappTranslation,
}: {
  content: string;
  getWebappTranslation: GetWebappTranslationCallback;
}) {
  return content.replaceAll(/:(?<tag>placeholder|title|label)="(?<translate>t\$\([^"]+\))"/g, (_complete, ...args) => {
    const groups: Record<string, string> = args.pop();
    if (groups.translate.includes('+')) {
      return '';
    }
    const translated = replaceTranslations({ content: groups.translate, type: 'vue', getWebappTranslation });
    return `${groups.tag}="${escapeTranslationLiteral(translated, 'attribute')}"`;
  });
}

export function removeDeclarations({ content }: { content: string }) {
  return content
    .replaceAll(/\nimport {\s*useI18n\s*} from 'vue-i18n';/g, '')
    .replaceAll(/\n\s*t\$,/g, '')
    .replaceAll(/\n\s*t\$:\s*useI18n\(\).t,/g, '');
}

export function replaceVueTranslations(
  this: CoreGenerator | void,
  {
    body,
    enableTranslation,
    getWebappTranslation,
  }: {
    body: string;
    enableTranslation: boolean;
    getWebappTranslation: GetWebappTranslationCallback;
  },
) {
  body = body
    // A translation alone in its interpolation, on one line or on several as prettier breaks a long one.
    .replaceAll(/{{\s*(?<translate>t\$\([^)]*\))\s*}}/g, (complete, ...args) => {
      const groups: Record<string, string> = args.pop();
      if (!enableTranslation && groups.translate) {
        if (groups.translate.includes('+')) {
          this?.log.info(`Ignoring dynamic translation ${groups.translate}`);
        } else {
          const translated = replaceTranslations({
            type: 'vue',
            content: groups.translate,
            getWebappTranslation,
          });
          if (translated !== groups.translate) {
            return translated;
          }
          throw new Error(`${translated}, ${groups.translate}`);
        }
      } else if (groups.translate) {
        // Normalize white spaces, the line breaks of an interpolation on several lines kept.
        return complete.includes('\n') ? complete : `{{ ${groups.translate} }}`;
      }
      return complete;
    })
    .replaceAll(
      /(?<tagWithAttributes>(?<beforeTranslateTag><(?<tagName>a|b-(?:badge|link|button|alert)|button|div|h[1-9]|input|label|p|router-link|small|span|t[hd])[^>]*) v-(?:text|html)="(?<translate>t\$\([^)]*\))"(?<afterTranslateTag>(?:(?!\/?>)[^/>])*>))(?<tagContent>(?:(?!<\/\k<tagName>(?:>|\s|\n)).|\n)*)/g,
      (_complete, ...args) => {
        const groups: Record<string, string> = args.pop();
        if (new RegExp(String.raw`<${groups.tagName}[\s>]`, 'g').test(groups.tagContent)) {
          throw new Error(`Nested tags identical to the translated tag are not supported: ${groups.tagWithAttributes}${groups.tagContent}`);
        }
        if (enableTranslation) {
          return groups.tagWithAttributes;
        }
        if (groups.translate) {
          if (groups.translate.includes('+')) {
            this?.log.info(`Ignoring dynamic translation ${groups.translate}`);
          } else {
            const translated = replaceTranslations({
              type: 'vue',
              content: groups.translate,
              getWebappTranslation,
            });
            if (translated !== groups.translate) {
              return `${groups.beforeTranslateTag}${groups.afterTranslateTag}${translated}`;
            }
            throw new Error(`${translated}, ${groups.translate}`);
          }
        }
        return `${groups.beforeTranslateTag}${groups.afterTranslateTag}${groups.tagContent}`;
      },
    );
  if (enableTranslation) {
    return body;
  }
  // The script of a component written with script setup is translated like a .ts file.
  body = body.replaceAll(/(?<open><script\b[^>]*>)(?<script>[\s\S]*?)(?<close><\/script>)/g, (_complete, ...args) => {
    const groups: Record<string, string> = args.pop();
    const script = removeDeclarations({ content: replaceTranslations({ type: 'ts', content: groups.script, getWebappTranslation }) });
    return `${groups.open}${script}${groups.close}`;
  });
  return replaceTranslationAttributes({ content: body, getWebappTranslation });
}

export function replaceTranslations({
  content,
  type,
  getWebappTranslation,
}: {
  content: string;
  type: 'vue' | 'ts';
  getWebappTranslation: GetWebappTranslationCallback;
}) {
  const regex =
    type === 'ts' ?
      /(?:this.)?(t\$|i18n.t)\((?<key>[^),]*)(?:,\s*{(?<data>[^)]*)})?\)\.toString\(\)/g
    : /t\$\((?<key>[^),]*)(?:,\s*{(?<data>[^)]*)})?\)/g;
  return content.replaceAll(regex, (_complete, ...args) => {
    const groups: Record<string, string> = args.pop();
    const key = groups.key.slice(1, -1).replaceAll(String.raw`\'`, "'");
    let data: Record<string, InterpolatedText | number | string> | undefined;
    let templateLiteral = false;
    if (groups.data) {
      const interpolateMatches = groups.data.matchAll(/(?<field>[^{\s:,}]+)(?:\s*:\s*(?<value>[^,}]+))?/g);
      data = {};
      for (const interpolateMatch of interpolateMatches) {
        let { field } = interpolateMatch.groups ?? {};
        if (/^'.*'$/.test(field) || /^".*"$/.test(field)) {
          // unwrap field
          field = field.slice(1, -1);
        }
        const code = (interpolateMatch.groups?.value ?? field).trim();
        let value: InterpolatedText | number | string;
        const number = parseInterpolatedNumber(code);
        if (number !== undefined) {
          value = number;
        } else if (/^'.*'$/.test(code) || /^".*"$/.test(code)) {
          // The text of a string is escaped with the translation, for the literal it is written in.
          const text = unescapeStringLiteral(code.slice(1, -1));
          value = type === 'vue' ? text : { text };
        } else {
          // wrap expression
          if (type === 'vue') {
            value = `{{ ${code} }}`;
          } else {
            value = `\${${code}}`;
          }
          templateLiteral = true;
        }
        data[field] = value;
      }
    }
    if (type === 'vue') {
      return getWebappTranslation(key, data);
    }
    // The expressions interpolated are code, written as they are.
    return translateLiteral(getWebappTranslation, key, data, templateLiteral ? '`' : "'");
  });
}

const minimatch = new Minimatch('**/*.{vue,ts}', { dot: true });
export const isTranslatedVueFile = (file: MemFsEditorFile) => minimatch.match(file.path);

function translateVueFilesTransform(
  this: CoreGenerator | void,
  {
    enableTranslation,
    getWebappTranslation,
  }: {
    enableTranslation: boolean;
    getWebappTranslation: GetWebappTranslationCallback;
  },
) {
  return passthrough(file => {
    let newContent;
    if (file.path.endsWith('.vue')) {
      newContent = replaceVueTranslations.call(this, { body: file.contents.toString(), enableTranslation, getWebappTranslation });
    } else if (!enableTranslation && file.path.endsWith('.ts')) {
      newContent = replaceTranslations({ type: 'ts', content: file.contents.toString(), getWebappTranslation });
      newContent = removeDeclarations({ content: newContent });
    }
    if (newContent) {
      if (!enableTranslation && /(?<![A-Za-z0-9])t\$/.test(newContent)) {
        throw new Error(`Could not translate ${file.path}:
${newContent}`);
      }
      file.contents = Buffer.from(newContent);
    }
  });
}

export default translateVueFilesTransform;
