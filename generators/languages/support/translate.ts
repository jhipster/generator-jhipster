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
import type { GetWebappTranslationCallback } from '../../client/translation.ts';

const TRANSLATE_FUNCTION_ARGS = /\(\s*'(?<key>[^']+)'(?:,\s*(?<interpolate>\{(?:(?!\}\))[\s\S])*\}))?\)/gs.source;

export const escapeHtmlTranslationValue = (translation: string) =>
  translation.replaceAll("'", '&apos;').replaceAll('"', '&quot;').replaceAll('@', '&#64;');

/**
 * The literal of the generated code a translation is written in: a string of TypeScript between single (`'`) or double
 * (`"`) quotes, a template literal (`` ` ``), or the value of an html or jsx attribute between double quotes.
 */
export type TranslationLiteral = "'" | '"' | '`' | 'attribute';

const LITERAL_DELIMITERS: Record<TranslationLiteral, string> = { "'": "'", '"': '"', '`': '`', attribute: '"' };

const LITERAL_ESCAPED_CHARACTERS: Record<Exclude<TranslationLiteral, 'attribute'>, RegExp> = {
  // A string ends at a line break too.
  "'": /[\\'\n\r\u2028\u2029]/g,
  '"': /[\\"\n\r\u2028\u2029]/g,
  // The dollar sign that starts an interpolation, braces without it being text.
  '`': /[\\`]|\$(?=\{)/g,
};

const LINE_BREAK_ESCAPES: Record<string, string> = { '\n': 'n', '\r': 'r', '\u2028': 'u2028', '\u2029': 'u2029' };

/**
 * Escapes a translated text for a literal of the generated code: in a string, the backslash, the quote and the line
 * breaks; in a template literal, the backslash, the backtick and the start of an interpolation; in an attribute, where a
 * backslash escapes nothing, the double quote, written as an entity.
 */
export const escapeTranslationLiteral = (text: string, literal: TranslationLiteral): string =>
  literal === 'attribute' ?
    text.replaceAll('"', '&quot;')
  : text.replace(LITERAL_ESCAPED_CHARACTERS[literal], character => `\\${LINE_BREAK_ESCAPES[character] ?? character}`);

const STRING_ESCAPES: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', 0: '\0' };

/**
 * Reads the text of a string written in the code, between its quotes, undoing its escapes: `it\'s` reads `it's`.
 */
export const unescapeStringLiteral = (content: string): string =>
  content.replace(
    /\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|(\r\n|[\s\S]))/g,
    (_escape, codePoint, unicode, hex, character) => {
      const code = codePoint ?? unicode ?? hex;
      if (code !== undefined) {
        return String.fromCodePoint(Number.parseInt(code, 16));
      }
      // A backslash before a line break continues the string on the next line.
      if (/^(?:\r\n|[\n\r\u2028\u2029])$/.test(character)) {
        return '';
      }
      return STRING_ESCAPES[character] ?? character;
    },
  );

/** A value interpolated as text by {@link translateLiteral}, escaped with the translation. */
export type InterpolatedText = { text: string };

export const escapeTsTranslationValue = (translation: string) => escapeTranslationLiteral(translation, "'");

/**
 * Parses an interpolated value written in the code as a number, like `-5` or `0.01`, undefined for any other value: the
 * translation interpolates the number, as the application does at runtime.
 */
export const parseInterpolatedNumber = (value: string): number | undefined => {
  const number = value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
};

// Private use characters, which no translation contains, mark where a value written as code is interpolated.
const CODE_PLACEHOLDER = /\uE000(\d+)\uE001/g;

/**
 * Writes the translation of a key as a literal of the generated code, delimiters included. The text of the translation
 * is escaped for the literal, an interpolated number and an interpolated text are escaped with it, and an interpolated
 * string is code written as it is, like the interpolation of an expression by a template literal.
 */
export const translateLiteral = (
  getWebappTranslation: GetWebappTranslationCallback,
  key: string,
  data: Record<string, InterpolatedText | number | string> | undefined,
  literal: TranslationLiteral,
): string => {
  const codes: string[] = [];
  const placeholders =
    data &&
    Object.fromEntries(
      Object.entries(data).map(([name, value]) => {
        if (typeof value === 'number') return [name, value];
        if (typeof value === 'object') return [name, value.text];
        return [name, `\uE000${codes.push(value) - 1}\uE001`];
      }),
    );
  const text = escapeTranslationLiteral(getWebappTranslation(key, placeholders), literal).replace(
    CODE_PLACEHOLDER,
    (_placeholder, index: string) => codes[Number(index)],
  );
  const delimiter = LITERAL_DELIMITERS[literal];
  return `${delimiter}${text}${delimiter}`;
};

export type TranslationReplaceOptions = {
  keyPattern?: string;
  interpolatePattern?: string;
  /** Wrap the replacement inside wrapTranslation chars */
  wrapTranslation?: string | string[];
  /** Escape specific chars for html */
  escapeHtml?: boolean;
  /** Apply JSON.stringify to the replacement */
  stringify?: boolean;
};

export const replaceTranslationKeysWithText = (
  getWebappTranslation: GetWebappTranslationCallback,
  body: string,
  regexp: string,
  { keyPattern, interpolatePattern, wrapTranslation, escapeHtml, stringify }: TranslationReplaceOptions = {},
) => {
  const matches = [...body.matchAll(new RegExp(regexp, 'g'))].reverse();
  if (typeof wrapTranslation === 'string') {
    wrapTranslation = [wrapTranslation, wrapTranslation];
  }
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

    let data;
    if (interpolate) {
      try {
        data = JSON.parse(interpolate);
      } catch {
        throw new Error(`Translation interpolations values should be a JSON, ${interpolate}`);
      }
    }

    const translation = getWebappTranslation(key, data);

    let replacement = translation;
    if (!replacement) {
      replacement = wrapTranslation ? `${wrapTranslation[0]}${wrapTranslation[1]}` : '';
    } else if (wrapTranslation) {
      replacement = `${wrapTranslation[0]}${translation}${wrapTranslation[1]}`;
    } else if (escapeHtml) {
      // Escape specific chars
      replacement = escapeHtmlTranslationValue(replacement);
    } else if (stringify) {
      replacement = JSON.stringify(replacement);
    }
    body = `${body.slice(0, match.index)}${replacement}${body.slice(match.index + target.length)}`;
  }
  return body;
};

export const createJhiTransformTranslateReplacer =
  (getWebappTranslation: GetWebappTranslationCallback, translateOptions?: TranslationReplaceOptions) => (body: string) =>
    replaceTranslationKeysWithText(getWebappTranslation, body, `__jhiTransformTranslate__${TRANSLATE_FUNCTION_ARGS}`, translateOptions);

export const createJhiTransformTranslateStringifyReplacer = (getWebappTranslation: GetWebappTranslationCallback) => (body: string) =>
  replaceTranslationKeysWithText(getWebappTranslation, body, `__jhiTransformTranslateStringify__${TRANSLATE_FUNCTION_ARGS}`, {
    stringify: true,
  });

export type JHITranslateConverterOptions = {
  filePath: string;
  /** Translation type */
  type: string;
  /** Translation key */
  key: string;
  /** Translation interpolation data */
  interpolate: string;
  /** Parse translation interpolation data */
  parsedInterpolate: Record<string, string> | undefined;
  /** Closing tag before the matched string */
  prefix: string;
  /** Opening tag after the matched string */
  suffix: string;
};

export type JHITranslateConverter = (opts: JHITranslateConverterOptions) => string;

export const replaceTranslateContents = (body: string, filePath: string, regexp: string, converter: JHITranslateConverter) => {
  const matches = [...body.matchAll(new RegExp(regexp, 'g'))].reverse();
  for (const match of matches) {
    const target = match[0];
    const { key, interpolate, type, prefix = '', suffix = '' } = match.groups ?? {};

    if (!type) {
      throw new Error(`Translation type not found for ${target}`);
    }
    if (!key) {
      throw new Error(`Translation key not found for ${target}`);
    }

    let parsedInterpolate: Record<string, string> | undefined;
    if (interpolate) {
      try {
        parsedInterpolate = JSON.parse(interpolate);
      } catch {
        throw new Error(`Translation interpolations values should be a JSON, ${interpolate}`);
      }
    }

    body = `${body.slice(0, match.index)}${converter({ filePath, key, interpolate, parsedInterpolate, type, prefix, suffix })}${body.slice(match.index + target.length)}`;
  }
  return body;
};

export type JHITranslateReplacerOptions = {
  /** Allows a before part to be included in replacement */
  prefixPattern?: string;
  /** Allows an after part to be included in replacement */
  suffixPattern?: string;
};

export const createJhiTranslateReplacer =
  (converter: JHITranslateConverter, { prefixPattern = '', suffixPattern = '' }: JHITranslateReplacerOptions = {}) =>
  (body: string, filePath: string) =>
    replaceTranslateContents(
      body,
      filePath,
      String.raw`${prefixPattern ? `(?<prefix>(${prefixPattern}))?` : ''}__jhiTranslate(?<type>(\w+))__${TRANSLATE_FUNCTION_ARGS}${suffixPattern ? `(?<suffix>(${suffixPattern}))?` : ''}`,
      converter,
    );
