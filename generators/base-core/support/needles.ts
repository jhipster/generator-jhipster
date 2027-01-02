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
import assert from 'node:assert';

import type { Conflicter } from '@yeoman/conflicter';
import { createFileTransform } from '@yeoman/conflicter/commit';
import type { MemFsEditorFile } from 'mem-fs-editor';

import { escapeRegExp, kebabCase } from '../../../lib/utils/string-utils.ts';
import type { CascadedEditFileCallback, EditFileCallback } from '../api.ts';
import type CoreGenerator from '../index.ts';

import { joinCallbacks } from './write-files.ts';

export type NeedleCallback = (content: string) => string;

const needlesWhiteList = [
  'liquibase-add-incremental-changelog', // mandatory for incremental changelogs
];

type NeedleContentToAddCallback = {
  /**
   * Position of the needle start.
   */
  needleIndex: number;
  /**
   * Position of the needle line's new line char.
   */
  needleLineIndex: number;
  needleIndent: number;
  indentPrefix: string;
};

type ContentToAdd = { content: string; contentToCheck?: string | RegExp };

export type NeedleInsertion = {
  /**
   * Needle identifier.
   * The `jhipster-needle-` prefix is optional.
   * An empty string can be provided to append content at the end of the file.
   */
  needle: string;
  /**
   * Content to add.
   */
  contentToAdd: string | string[] | ContentToAdd[] | ((content: string, options: NeedleContentToAddCallback) => string);
  /**
   * Content telling that the content to add is already there, instead of the content to add itself.
   */
  contentToCheck?: string | RegExp;
  /**
   * check existing content ignoring white spaces and new lines.
   */
  ignoreWhitespaces?: boolean;
  /**
   * throw error if needle was not found
   */
  optional?: boolean;
  /**
   * Detect and apply indent
   */
  autoIndent?: boolean;
};

type NeedleFileInsertion = Omit<NeedleInsertion, 'needle' | 'contentToAdd'> & {
  /**
   * Path to file.
   * The generator context must be passed.
   */
  filePath?: string;
  /**
   * Common needle prefix
   */
  needlesPrefix?: string;
};

type NeedleContentInsertion = Pick<NeedleInsertion, 'needle' | 'autoIndent'> & {
  content: string;
  contentToAdd: string | string[] | ((content: string, options: NeedleContentToAddCallback) => string);
};

/**
 * Change spaces sequences and characters that prettier breaks line (<>()) to allow any number of spaces or new line prefix
 */
export const convertToPrettierExpressions = (str: string): string =>
  str
    .replace(/(<|\\\()(?! )/g, String.raw`$1\n?[\s]*`)
    .replace(/(?! )(>|\\\))/g, String.raw`,?\n?[\s]*$1`)
    .replace(/\s+/g, String.raw`[\s\n]*`);

const isArrayOfContentToAdd = (value: unknown): value is ContentToAdd[] =>
  Array.isArray(value) && value.every(item => typeof item === 'object' && 'content' in item);

const needleMarkers = `(?:${['//', '<!--', String.raw`\{?/\*`, '#'].join('|')})`;
export const createNeedleRegexp = (needle: string, start = false): RegExp =>
  new RegExp(String.raw`${needleMarkers} ${needle}${start ? '-start' : ''}(?: [^\r\n]*)?$`, 'gm');

type NeedleLinePosition = {
  /**
   * Position of the needle line start.
   */
  start: number;
  /**
   * Position of the needle next line start or end of content.
   */
  end: number;
};

const lineStartBefore = (content: string, index: number): number => {
  const fromIndex = Math.max(index - 1, 0);
  const lfIndex = content.lastIndexOf('\n', fromIndex);
  const crlfIndex = content.lastIndexOf('\r\n', fromIndex);

  if (lfIndex === -1 && crlfIndex === -1) {
    return 0;
  }

  return crlfIndex > lfIndex ? crlfIndex + 2 : lfIndex + 1;
};

const lineStartAfter = (content: string, index: number): number => {
  const lfIndex = content.indexOf('\n', index);
  const crlfIndex = content.indexOf('\r\n', index);

  if (lfIndex === -1 && crlfIndex === -1) {
    throw new Error('Line break not found after needle');
  }

  return crlfIndex !== -1 && crlfIndex < lfIndex ? crlfIndex + 2 : lfIndex + 1;
};

const getMatchedNeedleLinePosition = (content: string, index: number): NeedleLinePosition => {
  const needleLineIndex = lineStartBefore(content, index);
  try {
    const nextLineIndex = lineStartAfter(content, index);
    return { start: needleLineIndex, end: nextLineIndex };
  } catch {
    return { start: needleLineIndex, end: content.length };
  }
};

export const getNeedlesPositions = (content: string, needle = String.raw`jhipster-needle-(?:[-\w]*)`): NeedleLinePosition[] => {
  const regexp = createNeedleRegexp(needle);
  const positions: NeedleLinePosition[] = [];
  let match: RegExpExecArray | null;
  while ((match = regexp.exec(content))) {
    if (needlesWhiteList.some(whiteList => match![0].includes(whiteList))) {
      continue;
    }
    positions.unshift(getMatchedNeedleLinePosition(content, match.index));
  }
  return positions;
};

/**
 * Check if contentToCheck existing in content.
 * A text is matched as whole words, not as a part of another word.
 *
 * @param contentToCheck
 * @param content
 * @param [ignoreWhitespaces=true]
 */
export const checkContentIn = (contentToCheck: string | RegExp, content: string, ignoreWhitespaces = true) => {
  assert(content, 'content is required');
  assert(contentToCheck, 'contentToCheck is required');

  if (typeof contentToCheck !== 'string') {
    // Unlike test(), search() starts at the beginning whatever a former check with a global or sticky expression left.
    return content.search(contentToCheck) !== -1;
  }

  const text = ignoreWhitespaces ? contentToCheck.trim() : contentToCheck;
  const pattern =
    ignoreWhitespaces ?
      convertToPrettierExpressions(escapeRegExp(text))
    : text
        .split('\n')
        .map(line => String.raw`\s*${escapeRegExp(line)}`)
        .join('\n');
  // An end which is a word character is the end of a word: `FooModule,` is not in `BarFooModule,`.
  const start = /^[\w$]/.test(text) ? String.raw`(?<![\w$])` : '';
  const end = /[\w$]$/.test(text) ? String.raw`(?![\w$])` : '';
  return new RegExp(start + pattern + end).test(content);
};

const addNeedlePrefix = (needle: string): string => (needle.includes('jhipster-needle-') ? needle : `jhipster-needle-${needle}`);

const hasNeedleStart = (content: string, needle: string): boolean => {
  const regexpStart = createNeedleRegexp(needle, true);
  const startMatch = regexpStart.exec(content);
  return Boolean(startMatch);
};

/**
 * Write content before needle applying indentation
 *
 * @param args
 * @returns null if needle was not found, new content otherwise
 */
export const insertContentBeforeNeedle = ({ content, contentToAdd, needle, autoIndent = true }: NeedleContentInsertion): string | null => {
  assert(needle, 'needle is required');
  assert(content, 'content is required');
  assert(contentToAdd, 'contentToAdd is required');

  needle = addNeedlePrefix(needle);

  const regexp = createNeedleRegexp(needle);
  let firstMatch = regexp.exec(content);
  if (!firstMatch) {
    return null;
  }

  // Replacements using functions allow replacing multiple needles
  if (typeof contentToAdd !== 'function' && regexp.test(content)) {
    throw new Error(`Multiple needles found for ${needle}`);
  }

  const regexpStart = createNeedleRegexp(needle, true);
  const startMatch = regexpStart.exec(content);
  if (startMatch) {
    // Remove the content between start and end needles.
    content = content.slice(0, lineStartAfter(content, startMatch.index)) + content.slice(lineStartBefore(content, firstMatch.index));
    regexp.lastIndex = 0;
    firstMatch = regexp.exec(content);
    if (!firstMatch) {
      throw new Error(`Needle start found for ${needle} but no end found`);
    }
  }

  const needleIndex = firstMatch.index;

  const needleLineIndex = lineStartBefore(content, needleIndex);
  const beforeContent = content.slice(0, needleLineIndex);
  const afterContent = content.slice(needleLineIndex);
  const needleIndent = needleIndex - needleLineIndex;

  if (typeof contentToAdd === 'function') {
    return contentToAdd(content, {
      needleIndex,
      needleLineIndex,
      needleIndent,
      indentPrefix: ' '.repeat(needleIndent),
    });
  }
  contentToAdd = Array.isArray(contentToAdd) ? contentToAdd : [contentToAdd];
  if (autoIndent) {
    contentToAdd = contentToAdd.flatMap(eachContentToAdd => eachContentToAdd.split('\n'));
  }

  // Normalize needle indent with contentToAdd.
  const firstContent = contentToAdd.find(line => line.trim());
  if (!firstContent) {
    // File is blank.
    return null;
  }
  const contentIndent = firstContent.length - firstContent.trimStart().length;
  if (needleIndent > contentIndent) {
    const indentToApply = ' '.repeat(needleIndent - contentIndent);
    contentToAdd = contentToAdd.map(line => (line ? indentToApply + line : line));
  } else if (needleIndent < contentIndent) {
    let indentToRemove = contentIndent - needleIndent;
    contentToAdd
      .filter(line => line.trimStart())
      .forEach(line => {
        const trimmedLine = line.trimStart();
        const lineIndent = line.length - trimmedLine.length;
        if (lineIndent < indentToRemove) {
          indentToRemove = lineIndent;
        }
      });
    contentToAdd = contentToAdd.map(line => (line.length > indentToRemove ? line.slice(indentToRemove) : ''));
  }

  return `${beforeContent}${contentToAdd.join('\n')}\n${afterContent}`;
};

/**
 * Create a callback to insert the new content into existing content.
 *
 * A `contentToAdd` of string type will remove leading `\n`.
 * Leading `\n` allows a prettier template formatting.
 *
 * @param options
 */
export const createNeedleCallback = <Generator extends CoreGenerator = CoreGenerator>({
  needle,
  contentToAdd,
  contentToCheck,
  optional = false,
  ignoreWhitespaces = true,
  autoIndent,
}: NeedleInsertion): EditFileCallback<Generator> => {
  assert(needle !== undefined, 'needle is required');
  assert(needle || typeof contentToAdd === 'string', 'end of file needle requires string contentToAdd');
  assert(contentToAdd, 'contentToAdd is required');

  return function (content, filePath) {
    if (contentToCheck && checkContentIn(contentToCheck, content, ignoreWhitespaces)) {
      return content;
    }
    const contentHasNeedleStart = hasNeedleStart(content, addNeedlePrefix(needle));
    // The content to add is searched only when nothing else is given to check.
    let checked = Boolean(contentToCheck);
    if (isArrayOfContentToAdd(contentToAdd)) {
      if (!contentHasNeedleStart) {
        contentToAdd = contentToAdd.filter(
          ({ content: itemContent, contentToCheck }) => !checkContentIn(contentToCheck ?? itemContent, content, ignoreWhitespaces),
        );
      }
      if (contentToAdd.length === 0) {
        return content;
      }
      contentToAdd = contentToAdd.map(({ content }) => content);
      checked = true;
    }
    if (typeof contentToAdd !== 'function') {
      if (typeof contentToAdd === 'string' && contentToAdd.startsWith('\n')) {
        contentToAdd = contentToAdd.slice(1);
      }
      contentToAdd = Array.isArray(contentToAdd) ? contentToAdd : [contentToAdd];
      if (!checked && (!needle || !contentHasNeedleStart)) {
        contentToAdd = contentToAdd.filter(eachContent => !checkContentIn(eachContent, content, ignoreWhitespaces));
      }
      if (contentToAdd.length === 0) {
        return content;
      }
    }

    if (needle === '') {
      return `${content}\n${(contentToAdd as string[]).join('\n')}\n`;
    }

    const newContent = insertContentBeforeNeedle({
      needle,
      content,
      contentToAdd,
      autoIndent,
    });
    if (newContent) {
      return newContent;
    }
    const message = `Missing ${optional ? 'optional' : 'required'} jhipster-needle ${needle} not found at '${filePath}'`;
    if (optional && this) {
      this.log.warn(message);
      return content;
    }
    throw new Error(message);
  };
};

/**
 * Inject content before needle or create a needle insertion callback.
 *
 * @param this - generator if provided, editFile will be executed
 */
export function createBaseNeedle(options: Omit<NeedleFileInsertion, 'filePath'>, needles: Record<string, string>): NeedleCallback;
export function createBaseNeedle(needles: Record<string, string>): NeedleCallback;
export function createBaseNeedle<Generator extends CoreGenerator = CoreGenerator>(
  this: Generator,
  options: NeedleFileInsertion,
  needles: Record<string, string>,
): CascadedEditFileCallback<Generator>;
export function createBaseNeedle<Generator extends CoreGenerator = CoreGenerator>(
  this: Generator | void,
  options: NeedleFileInsertion | Record<string, string>,
  needles?: Record<string, string>,
): EditFileCallback<Generator> | CascadedEditFileCallback<Generator> {
  const actualNeedles = (needles ??= options as Record<string, string>);
  const actualOptions: Partial<NeedleFileInsertion> | undefined = needles === undefined ? {} : options;

  assert(actualNeedles, 'needles is required');
  const { needlesPrefix, filePath, ...needleOptions } = actualOptions;
  needleOptions.optional ??= false;
  needleOptions.ignoreWhitespaces ??= true;

  const callbacks = Object.entries(actualNeedles)
    .filter(([_key, contentToAdd]) => contentToAdd)
    .map(([key, contentToAdd]) =>
      createNeedleCallback({ ...needleOptions, needle: `${needlesPrefix ? `${needlesPrefix}-` : ''}${kebabCase(key)}`, contentToAdd }),
    );

  assert(callbacks.length > 0, 'At least 1 needle is required');

  const callback = callbacks.length === 1 ? callbacks[0] : joinCallbacks(...callbacks);

  if (filePath) {
    assert(this?.editFile, 'when passing filePath, the generator is required');

    return this.editFile(filePath, callback);
  }

  return callback;
}

/**
 * Transform that removes needles from file contents.
 * Files not matching the `filter` are passed through untouched.
 */
export const createNeedleTransform = ({
  filter,
  fileTransformOptions,
}: {
  filter?: (file: MemFsEditorFile) => boolean;
  /** The options of the conflicter for the file transforms of the commit, see `Conflicter.getTransformOptions()`. */
  fileTransformOptions?: ReturnType<Conflicter['getTransformOptions']>;
} = {}) =>
  createFileTransform<MemFsEditorFile>(
    'needles',
    file => {
      let contentAsString = file.contents!.toString();
      const positions = getNeedlesPositions(contentAsString);
      if (positions.length > 0) {
        for (const position of positions) {
          contentAsString = contentAsString.slice(0, position.start) + contentAsString.slice(position.end);
        }
        file.contents = Buffer.from(contentAsString);
      }
    },
    { ...fileTransformOptions, filter },
  );
