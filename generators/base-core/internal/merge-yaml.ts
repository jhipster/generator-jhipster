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
import type { MergeFormat } from '@yeoman/format-editor';
import isPlainObject from 'lodash-es/isPlainObject.js';
import { Document, type Node, type ParsedNode, isMap, isScalar, isSeq, parse, parseDocument } from 'yaml';

type TextEdit = { start: number; end: number; text: string; indent: number };

/** What the text edits don't cover, like a flow collection: the content is written again from its document. */
class UnsupportedYamlEditError extends Error {}

const stringifyYaml = (value: unknown): string => new Document(value).toString({ lineWidth: 0 });

const mergeIntoDocument = (document: Document, path: (string | number)[], value: unknown): void => {
  if (value === undefined) return;
  const node = path.length > 0 ? document.getIn(path, true) : document.contents;
  if (isMap(node) && isPlainObject(value)) {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      mergeIntoDocument(document, [...path, key], child);
    }
  } else if (isSeq(node)) {
    // A list gets the items added, like a value merged into it.
    for (const item of Array.isArray(value) ? value : [value]) {
      node.add(document.createNode(item));
    }
  } else if (path.length > 0) {
    document.setIn(path, value);
  } else {
    document.contents = document.createNode(value);
  }
};

/**
 * The edits of the text of a yaml content which merge a value into it. A yaml document written again loses where its
 * comments were, as it keeps them by the node they follow or precede: the comment after a key without a value would go
 * into its block, and the one at the end of the line of a key would go to the next line.
 */
const getMergeEdits = (content: string, value: Record<string | number, unknown>): TextEdit[] => {
  const document = parseDocument(content);
  if (document.errors.length > 0) throw new UnsupportedYamlEditError();
  const edits: TextEdit[] = [];
  const lineEnding = content.includes('\r\n') ? '\r\n' : '\n';
  const columnOf = (offset: number): number => offset - (content.lastIndexOf('\n', offset - 1) + 1);
  // The range of a collection goes on to the comments after its last value, the content ends before them.
  const contentEndOf = (node: ParsedNode): number => {
    if (isMap(node) && !node.flow && node.items.length > 0) {
      const { key, value: last } = node.items.at(-1)!;
      return last ? contentEndOf(last) : key.range[1];
    }
    if (isSeq(node) && !node.flow && node.items.length > 0) return contentEndOf(node.items.at(-1) as ParsedNode);
    return node.range[1];
  };
  // Added after the line the content of the node ends at, a block scalar ending after its last line.
  const addBlock = (node: ParsedNode, added: unknown, indent: number): void => {
    const end = contentEndOf(node);
    const nextLine = content.indexOf('\n', end);
    let start = nextLine === -1 ? content.length : nextLine + 1;
    if (end > 0 && content[end - 1] === '\n') start = end;
    const block = stringifyYaml(added)
      .replaceAll(/^(?=.)/gm, ' '.repeat(indent))
      .replaceAll('\n', lineEnding);
    edits.push({ start, end: start, indent, text: start === content.length && !content.endsWith('\n') ? `${lineEnding}${block}` : block });
  };
  const mergeIntoNode = (node: ParsedNode | null, merged: unknown): void => {
    if (isMap(node) && isPlainObject(merged)) {
      const [firstPair] = node.items;
      if (node.flow || !firstPair) throw new UnsupportedYamlEditError();
      const indent = columnOf(firstPair.key.range[0]);
      const added: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(merged as Record<string, unknown>)) {
        if (child === undefined) continue;
        const pair = node.items.find(item => isScalar(item.key) && String(item.key.value) === key);
        const current = pair?.value;
        if (!pair) {
          added[key] = child;
        } else if ((isMap(current) && isPlainObject(child)) || isSeq(current)) {
          mergeIntoNode(current, child);
        } else if (current && isScalar(current) && !current.anchor && !current.tag && !isPlainObject(child) && !Array.isArray(child)) {
          const text = stringifyYaml(child).trimEnd();
          if (text.includes('\n')) throw new UnsupportedYamlEditError();
          const [start, end] = current.range;
          // A key without a value has none to replace: its value follows the colon.
          edits.push({ start, end, indent, text: content[start - 1] === ':' ? ` ${text}` : text });
        } else {
          throw new UnsupportedYamlEditError();
        }
      }
      if (Object.keys(added).length > 0) addBlock(node, added, indent);
    } else if (isSeq(node)) {
      const [firstItem] = node.items as Node[];
      if (node.flow || !firstItem?.range) throw new UnsupportedYamlEditError();
      // A list gets the items added, like a value merged into it.
      addBlock(node, Array.isArray(merged) ? merged : [merged], columnOf(content.lastIndexOf('-', firstItem.range[0])));
    } else {
      throw new UnsupportedYamlEditError();
    }
  };
  mergeIntoNode(document.contents, value);
  return edits;
};

/**
 * Merges a value into a yaml content: the keys it has are added or replaced, the items of its lists added, and the rest of
 * the content is kept as written, its comments and its style included.
 *
 * The value is merged by edits of the text, which keep every other character. A content they don't cover, like one with a
 * flow collection to merge into, is written again from its document, which keeps its comments but may move them.
 */
export const mergeYamlContent = (content: string, value: Record<string | number, unknown>): string => {
  try {
    // Applied from the end, each one keeps the offsets of the ones before it. At the same offset, the block of the deeper
    // node is applied last, to come first.
    return getMergeEdits(content, value)
      .toSorted((a, b) => b.start - a.start || a.indent - b.indent)
      .reduce((text, edit) => `${text.slice(0, edit.start)}${edit.text}${text.slice(edit.end)}`, content);
  } catch (error) {
    if (!(error instanceof UnsupportedYamlEditError)) throw error;
  }
  const document = parseDocument(content);
  mergeIntoDocument(document, [], value);
  return document.toString({ lineWidth: 0 });
};

/**
 * The merge format of the yaml files, for the format editor of the generators: a value is merged into a file keeping the
 * rest of it as written.
 */
export const yamlMergeFormat: MergeFormat<Record<string | number, unknown>, undefined> = {
  parse: ({ contents }) => parse(contents.toString()) ?? {},
  stringify: value => stringifyYaml(value),
  merge: ({ contents }, value) => mergeYamlContent(contents?.toString() ?? '', value),
};
