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
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { MemFsEditorFile } from 'mem-fs-editor';

import createSortConfigFilesTransform from './sort-config-files-transform.ts';

describe('generator - bootstrap - sort config files transform', () => {
  const sortedContents = async (path: string) => {
    // The transform takes the modified files only.
    const file = { path, contents: Buffer.from('{"b":1,"a":2}'), state: 'modified' } as MemFsEditorFile;
    await pipeline(Readable.from([file]), createSortConfigFilesTransform(), async (source: AsyncIterable<MemFsEditorFile>) => {
      for await (const _file of source) {
        // Consumes the files.
      }
    });
    return file.contents!.toString();
  };

  for (const folder of ['/home/user/work/app', '/home/user/.work/app']) {
    for (const file of ['.yo-rc.json', '.jhipster/Foo.json']) {
      it(`should sort ${file} of an application in ${folder}`, async () => {
        expect(await sortedContents(`${folder}/${file}`)).toBe('{\n  "a": 2,\n  "b": 1\n}\n');
      });
    }

    it(`should keep package.json of an application in ${folder}`, async () => {
      expect(await sortedContents(`${folder}/package.json`)).toBe('{"b":1,"a":2}');
    });
  }
});
