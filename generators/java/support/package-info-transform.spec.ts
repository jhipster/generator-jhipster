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
import { join, relative, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { MemFsEditorFile } from 'mem-fs-editor';

import packageInfoTransform, { matchMainJavaFiles } from './package-info-transform.ts';

const javaRoot = join(sep, 'non-existing', 'app', 'src', 'main', 'java');
const javaFile = (path: string) => ({ path: join(javaRoot, path), contents: Buffer.from('') }) as unknown as MemFsEditorFile;

describe('generator - java - package-info transform', () => {
  describe('packageInfoTransform', () => {
    it('should write the package-info.java of each package after one that has it', async () => {
      const files = [
        javaFile('com/example/first/package-info.java'),
        javaFile('com/example/first/First.java'),
        javaFile('com/example/second/Second.java'),
      ];
      const output: string[] = [];
      await pipeline(Readable.from(files), packageInfoTransform({ javaRoots: [javaRoot] }), async source => {
        for await (const file of source) {
          output.push(relative(javaRoot, (file as MemFsEditorFile).path).replaceAll(sep, '/'));
        }
      });
      expect(output.toSorted()).toEqual([
        'com/example/first/First.java',
        'com/example/first/package-info.java',
        'com/example/second/Second.java',
        'com/example/second/package-info.java',
      ]);
    });
  });

  describe('matchMainJavaFiles', () => {
    const mainJavaFiles = matchMainJavaFiles('src/main/java/');

    for (const folder of ['/home/user/work/app', '/home/user/.work/app']) {
      it(`should match the main java files of an application in ${folder}`, () => {
        expect(mainJavaFiles.match(`${folder}/src/main/java/com/example/Foo.java`)).toBe(true);
      });

      it(`should not match the test java files of an application in ${folder}`, () => {
        expect(mainJavaFiles.match(`${folder}/src/test/java/com/example/FooTest.java`)).toBe(false);
      });
    }
  });
});
