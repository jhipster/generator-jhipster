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

import { addGradlePropertyCallback } from './needles.ts';

const needle = '# jhipster-needle-gradle-property';

describe('generator - gradle - internal - addGradlePropertyCallback', () => {
  const add = (content: string, property: { property: string; value?: string }) =>
    (addGradlePropertyCallback(property) as (content: string) => string)(content);

  it('should add a property whose dots another one has as another character', () => {
    expect(add(`foo-bar=true\n${needle}`, { property: 'foo.bar', value: 'true' })).toBe(`foo-bar=true\nfoo.bar=true\n${needle}`);
  });

  it('should not add a property that has a value, at the first line too', () => {
    for (const content of [`foo.bar=false\n${needle}`, `other=1\nfoo.bar=false\n${needle}`]) {
      expect(add(content, { property: 'foo.bar', value: 'true' })).toBe(content);
    }
  });

  it('should not add a property without a value that is there, whatever follows it', () => {
    for (const content of [`foo.bar=true\n${needle}`, `foo.bar\n${needle}`, `foo.bar\r\n${needle}`, `${needle}\nfoo.bar`]) {
      expect(add(content, { property: 'foo.bar' })).toBe(content);
    }
    expect(add(`foo.bars\n${needle}`, { property: 'foo.bar' })).toBe(`foo.bars\nfoo.bar\n${needle}`);
  });
});
