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

import { isGitConfigFilePath, isPrettierConfigFilePath } from './prettier-support.ts';

describe('generator - bootstrap - prettier support', () => {
  for (const folder of ['/home/user/work/app', '/home/user/.work/app']) {
    describe(`with an application in ${folder}`, () => {
      for (const file of ['.prettierrc', '.prettierrc.json', '.prettierignore', 'client/.prettierrc']) {
        it(`should tell ${file} is a prettier config file`, () => {
          expect(isPrettierConfigFilePath(`${folder}/${file}`)).toBe(true);
        });
      }

      for (const file of ['.gitignore', '.gitattributes', 'client/.gitignore']) {
        it(`should tell ${file} is a git config file`, () => {
          expect(isGitConfigFilePath(`${folder}/${file}`)).toBe(true);
        });
      }

      it('should tell package.json is neither', () => {
        expect(isPrettierConfigFilePath(`${folder}/package.json`)).toBe(false);
        expect(isGitConfigFilePath(`${folder}/package.json`)).toBe(false);
      });
    });
  }
});
