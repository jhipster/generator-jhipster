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

import { getJHipsterStore } from '../resolver/lookups.ts';

import { resolveCommand } from './resolve-command.ts';

describe('resolveCommand', () => {
  const getGeneratorMeta = (namespace: string) => getJHipsterStore().getMeta(namespace);

  it('gives the generator of the command and the configs of the generators contributing options', () => {
    const resolved = resolveCommand({ command: 'jdl' }, { getGeneratorMeta });
    expect(resolved?.dependencies.map(({ namespace }) => namespace)).toEqual(expect.arrayContaining(['jdl', 'app']));
    expect(resolved?.configs).toHaveProperty('baseName');
  });

  it('gives the generator of a nested command and the generators contributing options', () => {
    const resolved = resolveCommand({ command: 'ci-cd:github' }, { getGeneratorMeta });
    expect(resolved?.meta.namespace).toBe('jhipster:ci-cd:github');
    expect(resolved?.dependencies.map(({ namespace }) => namespace)).toEqual([
      'bootstrap',
      'jhipster:ci-cd:github',
      'jhipster:ci-cd',
      'jhipster:ci-cd:common',
    ]);
    expect(resolveCommand({ command: 'kubernetes:helm' }, { getGeneratorMeta })?.dependencies.map(({ namespace }) => namespace)).toEqual([
      'bootstrap',
      'jhipster:kubernetes:helm',
    ]);
  });

  it('gives undefined for a generator that is not registered', () => {
    expect(resolveCommand({ command: 'foo', blueprint: 'generator-jhipster-bar' }, { getGeneratorMeta })).toBeUndefined();
  });
});
