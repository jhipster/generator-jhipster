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

import { mergeYamlContent, yamlMergeFormat } from './merge-yaml.ts';

describe('generator - base-core - internal - mergeYamlContent', () => {
  const content = `# A comment of the file
name: jhipster
services:
  app:
    image: jhipster
    environment:
      - A=b
    # A comment of the healthcheck
    healthcheck:
      test: ['CMD-SHELL', 'a command that is longer than eighty characters, which must not be folded by the merge']
`;

  it('should add the keys and keep the rest as written - snapshot', () => {
    expect(
      mergeYamlContent(content, {
        services: {
          app: { depends_on: { db: { condition: 'service_healthy' } }, environment: ['C=d'] },
          db: { extends: { file: './db.yml', service: 'db' } },
        },
      }),
    ).toMatchInlineSnapshot(`
"# A comment of the file
name: jhipster
services:
  app:
    image: jhipster
    environment:
      - A=b
      - C=d
    # A comment of the healthcheck
    healthcheck:
      test: ['CMD-SHELL', 'a command that is longer than eighty characters, which must not be folded by the merge']
    depends_on:
      db:
        condition: service_healthy
  db:
    extends:
      file: ./db.yml
      service: db
"
`);
  });

  it('should return the content as written when nothing is merged', () => {
    expect(mergeYamlContent(content, {})).toBe(content);
  });

  it('should replace a value', () => {
    expect(mergeYamlContent('name: jhipster\n', { name: 'other' })).toBe('name: other\n');
  });

  it('should replace a value keeping the comment of its line', () => {
    expect(mergeYamlContent('name: jhipster # the name\nport: 8080\n', { name: 'true', port: 8081 })).toBe(
      'name: "true" # the name\nport: 8081\n',
    );
  });

  it('should give a value to a key without one', () => {
    expect(mergeYamlContent('app:\n  name:\n  port: 8080\n', { app: { name: 'jhipster' } })).toBe('app:\n  name: jhipster\n  port: 8080\n');
  });

  it('should keep the comment of the next block out of a block ending with a key without a value', () => {
    const emptyLastKey = 'jhipster:\n  api-docs:\n    license:\n    license-url:\n\n# The info endpoint\ninfo:\n  ribbon: dev\n';
    expect(mergeYamlContent(emptyLastKey, { jhipster: { 'api-docs': { title: 'API' } }, cloud: { enabled: false } })).toBe(
      'jhipster:\n  api-docs:\n    license:\n    license-url:\n    title: API\n\n# The info endpoint\ninfo:\n  ribbon: dev\ncloud:\n  enabled: false\n',
    );
  });

  it('should keep the comment at the end of the line of a key with children', () => {
    expect(mergeYamlContent('app:\n  mail: # the mail properties\n    from: a@localhost\n', { app: { mail: { to: 'b@localhost' } } })).toBe(
      'app:\n  mail: # the mail properties\n    from: a@localhost\n    to: b@localhost\n',
    );
  });

  it('should add a key before the comments ending the content', () => {
    expect(mergeYamlContent('a: 1\n\n# The properties of the application\n', { b: 2 })).toBe(
      'a: 1\nb: 2\n\n# The properties of the application\n',
    );
  });

  it('should add the keys of nested blocks ending at the same line, the deeper one first', () => {
    expect(mergeYamlContent('a:\n  b:\n    c: 1\nd: 2\n', { a: { b: { e: 3 }, f: 4 } })).toBe(
      'a:\n  b:\n    c: 1\n    e: 3\n  f: 4\nd: 2\n',
    );
  });

  it('should add a key after a block scalar', () => {
    expect(mergeYamlContent('a:\n  b: |\n    text\n    more\nd: 2\n', { a: { c: 1 } })).toBe(
      'a:\n  b: |\n    text\n    more\n  c: 1\nd: 2\n',
    );
  });

  it('should add an item to a list with the indentation of its items', () => {
    expect(mergeYamlContent('a:\n- x\nb:\n  - name: y\n    port: 1\n  # after\nc: 1\n', { a: ['z'], b: [{ name: 'w' }] })).toBe(
      'a:\n- x\n- z\nb:\n  - name: y\n    port: 1\n  - name: w\n  # after\nc: 1\n',
    );
  });

  it('should add a key to a content without a final new line', () => {
    expect(mergeYamlContent('a:\n  b: 1', { a: { c: 2 } })).toBe('a:\n  b: 1\n  c: 2\n');
  });

  it('should add a key with the line ending of the content', () => {
    expect(mergeYamlContent('a:\r\n  b: 1\r\nc: 2\r\n', { a: { d: 3 } })).toBe('a:\r\n  b: 1\r\n  d: 3\r\nc: 2\r\n');
  });

  it('should write the content again to merge into a flow collection', () => {
    expect(mergeYamlContent('a: { b: 1 }\nc: [1]\n', { a: { d: 2 }, c: [2] })).toBe('a: { b: 1, d: 2 }\nc: [ 1, 2 ]\n');
  });

  it('should replace a value of several lines', () => {
    expect(mergeYamlContent('a: |\n  text\n  more\nb: # the b\n  c: 1\n', { a: 'x' })).toBe('a: |-\n  x\nb:\n  # the b\n  c: 1\n');
  });

  it('should keep the comment of a value of several lines', () => {
    expect(mergeYamlContent('a: | # the a\n  text\n', { a: 'x' })).toBe('a: |- # the a\n  x\n');
  });

  it('should give a value to a key without one before the comment of its line', () => {
    expect(mergeYamlContent("a:\n  name: # the name\n  ports: ['1']\n", { a: { name: 'x' } })).toBe(
      "a:\n  name: x # the name\n  ports: ['1']\n",
    );
  });

  it('should not change a list when an empty one is merged into it', () => {
    expect(mergeYamlContent("a: # the a\n  - 'x'\nb: 1\n", { a: [] })).toBe("a: # the a\n  - 'x'\nb: 1\n");
  });

  it('should add an item to a list of items starting with a dash', () => {
    expect(mergeYamlContent('a: # the a\n  - -1\nb:\n  - - x\n', { a: [2], b: [['y']] })).toBe(
      'a: # the a\n  - -1\n  - 2\nb:\n  - - x\n  - - y\n',
    );
  });

  for (const [title, content, value, expected] of [
    ['a last key without a value nor a new line', 'a:\n  b:', { a: { b: 1, c: 2 } }, 'a:\n  b: 1\n  c: 2\n'],
    ['a byte order mark', '\uFEFFa: 1\n', { b: 2 }, 'a: 1\nb: 2\n'],
    ['a byte order mark and nested keys', '\uFEFFa:\n  b: 1\n', { c: 3 }, 'a:\n  b: 1\nc: 3\n'],
    ['an explicit key', '? a\n: 1\nb: 2\n', { c: 3 }, 'a: 1\nb: 2\nc: 3\n'],
    ['a dash in the comment of an item', 'a:\n  - # well-known\n    n: 1\n', { a: [{ n: 2 }] }, 'a:\n  # well-known\n  - n: 1\n  - n: 2\n'],
  ] as const) {
    it(`should write the content again when the edits do not give the data of the merge, with ${title}`, () => {
      expect(mergeYamlContent(content, value)).toBe(expected);
    });
  }

  it('should replace the value of a numeric key', () => {
    expect(mergeYamlContent('ports:\n  8080: a # the port\n', { ports: { 8080: 'b' } })).toBe('ports:\n  8080: b # the port\n');
  });

  it('should merge into a content with more aliases than the parser resolves', () => {
    const aliases = `a: &a\n  x: 1\nb:\n${'  - *a\n'.repeat(100)}`;
    expect(mergeYamlContent(aliases, { c: 1 })).toBe(`${aliases}c: 1\n`);
  });

  it('should merge into an empty content', () => {
    expect(mergeYamlContent('', { services: { app: { image: 'jhipster' } } })).toBe('services:\n  app:\n    image: jhipster\n');
  });

  describe('yamlMergeFormat', () => {
    it('should parse a file', () => {
      expect(yamlMergeFormat.parse!({ path: 'app.yml', contents: Buffer.from('a:\n  b: 1\n') })).toEqual({ a: { b: 1 } });
    });

    it('should parse an empty file as an empty value', () => {
      expect(yamlMergeFormat.parse!({ path: 'app.yml', contents: Buffer.from('') })).toEqual({});
    });

    it('should stringify a value', () => {
      expect(yamlMergeFormat.stringify!({ a: { b: 1 } })).toBe('a:\n  b: 1\n');
    });

    it('should merge a value into a file keeping it as written', () => {
      expect(yamlMergeFormat.merge!({ path: 'app.yml', contents: Buffer.from('a: # the a\n  b: 1\n') }, { a: { c: 2 } })).toBe(
        'a: # the a\n  b: 1\n  c: 2\n',
      );
    });

    it('should create a file from the value merged', () => {
      expect(yamlMergeFormat.merge!({ path: 'app.yml', contents: undefined }, { a: { c: 2 } })).toBe('a:\n  c: 2\n');
    });
  });
});
