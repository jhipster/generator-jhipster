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

import type { GetWebappTranslationCallback } from '../../client/translation.ts';
import {
  type InterpolatedText,
  type TranslationLiteral,
  parseInterpolatedNumber,
  translateLiteral,
  unescapeStringLiteral,
} from '../../languages/support/index.ts';

const TRANSLATE_IMPORT_1 = /import { ?[Tt]ranslate(?:, ?[Tt]ranslate)? ?} from '(?:react-jhipster|app\/shared\/language\/translate)';?/
  .source; // Translate imports
const TRANSLATE_IMPORT_2 = / *[Tt]ranslate,|, ?[Tt]ranslate/.source; // Translate import
const TRANSLATE_IMPORT = [TRANSLATE_IMPORT_1, TRANSLATE_IMPORT_2].join('|');

// A closing brace inside a string, like in a pattern, does not close the interpolation.
const TRANSLATE_FUNCTION = /translate\(\s*'(?<key>[^']+)'(?:,\s*(?<interpolate>\{(?:[^}'"]|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")*\}))?\s*\)/g
  .source;

// The text of a translation in a TypeScript file, like the message a reducer keeps, shown as text and not as html.
const TRANSLATE_TEXT = /__jhiTransformTranslate__\(\s*'(?<key>[^']+)'\s*\)/g.source;

const CONTENT_TYPE_ATTRIBUTE = String.raw`contentKey=(?:"(?<key>[^\"]+)"|\{[^\}]+\})\s*`;
const INTERPOLATE_ATTRIBUTE = String.raw`interpolate=\{(?<interpolate>\{[^\}]+\})\}\s*`;
const COMPONENT_ATTRIBUTE = String.raw`component="(?<component>[^\"]+)"\s*`;
const TRANSLATE_TAG = String.raw`<Translate\s*(?:(?:${COMPONENT_ATTRIBUTE}|${INTERPOLATE_ATTRIBUTE}|${CONTENT_TYPE_ATTRIBUTE})+)>(?<translation>[\s\S]*?)<\/Translate>`;

type Options = {
  keyPattern?: string;
  interpolatePattern?: string;
  /** The literal the translation is written as. */
  literal?: Extract<TranslationLiteral, '"' | 'attribute'>;
  escapeHtml?: boolean;
};

const replaceTranslationKeysWithText = (
  getWebappTranslation: GetWebappTranslationCallback,
  body: string,
  regexp: string,
  { keyPattern, interpolatePattern, literal, escapeHtml }: Options = {},
) => {
  const matches = body.matchAll(new RegExp(regexp, 'g'));
  for (const match of matches) {
    const target = match[0];

    let key = match.groups?.key;
    if (!key && keyPattern) {
      const keyMatch = new RegExp(keyPattern).exec(target);
      key = keyMatch?.groups?.key;
    }
    if (!key) {
      throw new Error(`Translation key not found for ${target}`);
    }

    let interpolate = match.groups?.interpolate;
    if (!interpolate && interpolatePattern) {
      const interpolateMatch = new RegExp(interpolatePattern).exec(target);
      interpolate = interpolateMatch?.groups?.interpolate;
    }

    let data: Record<string, InterpolatedText | number | string> | undefined;
    if (interpolate) {
      const interpolateMatches = interpolate.matchAll(/(?<field>[^{\s:,}]+)(?::\s*(?<value>'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[^,}]+))?/g);
      data = {};
      for (const interpolateMatch of interpolateMatches) {
        const field = interpolateMatch?.groups?.field;
        // A shorthand property interpolates the variable of its name.
        let value: InterpolatedText | number | string = (interpolateMatch?.groups?.value ?? field!).trim();
        const number = parseInterpolatedNumber(value);
        if (number !== undefined) {
          value = number;
        } else if (/^'.*'$/.test(value) || /^".*"$/.test(value)) {
          // The text of a string is escaped with the translation, for the literal it is written in.
          const text = unescapeStringLiteral(value.slice(1, -1));
          value = literal ? { text } : text;
        } else {
          // wrap expression
          value = `{${value}}`;
        }
        data[field!] = value;
      }
    }

    let replacement: string;
    if (literal) {
      replacement = translateLiteral(getWebappTranslation, key, data, literal);
    } else {
      replacement = getWebappTranslation(key, data);
      if (escapeHtml) {
        // Escape specific chars
        replacement = replacement.replace(/'/g, '&apos;').replace(/"/g, '&quot;');
      }
    }
    // A function keeps the replacement patterns, like `$&`, of a translation as text.
    body = body.replace(target, () => replacement);
  }
  return body;
};

/**
 * Replace and cleanup translations.
 */
export const createTranslationReplacer = (getWebappTranslation: GetWebappTranslationCallback) =>
  function replaceReactTranslations(body: string, filePath: string) {
    if (filePath.endsWith('.ts')) {
      // The tags of a translation are for the html it is shown as with translations enabled.
      const getTranslationText: GetWebappTranslationCallback = (key, data) =>
        getWebappTranslation(key, data)
          .replaceAll(/<[^>]+>/g, '')
          .trim();
      body = replaceTranslationKeysWithText(getTranslationText, body, TRANSLATE_TEXT, { literal: '"' });
    }
    if (filePath.endsWith('.tsx')) {
      body = body.replace(new RegExp(TRANSLATE_IMPORT, 'g'), '');
      // A translation in braces is the value of a jsx attribute, the other ones are strings of TypeScript.
      body = replaceTranslationKeysWithText(getWebappTranslation, body, String.raw`\{\s*${TRANSLATE_FUNCTION}\s*\}`, {
        literal: 'attribute',
      });
      body = replaceTranslationKeysWithText(getWebappTranslation, body, TRANSLATE_FUNCTION, { literal: '"' });
      body = replaceTranslationKeysWithText(getWebappTranslation, body, TRANSLATE_TAG, {
        keyPattern: CONTENT_TYPE_ATTRIBUTE,
        interpolatePattern: INTERPOLATE_ATTRIBUTE,
        escapeHtml: true,
      });
    }
    return body;
  };

const minimatch = new Minimatch('**/*.{ts,tsx}', { dot: true });
export const isTranslatedReactFile = (file: MemFsEditorFile) => minimatch.match(file.path);

const translateReactFilesTransform = (getWebappTranslation: GetWebappTranslationCallback) => {
  const translate = createTranslationReplacer(getWebappTranslation);
  return passthrough(file => {
    file.contents = Buffer.from(translate(file.contents.toString(), file.path));
  });
};

export default translateReactFilesTransform;
