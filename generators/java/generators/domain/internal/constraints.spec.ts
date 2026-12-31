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

import { describe, expect, it } from 'expect-node';

import { qualifyHiddenConstraints } from './constraints.ts';

describe('generator - java:domain - constraints', () => {
  const validators = '@NotNull\n    @Size(max = 10)\n    @Pattern(regexp = "@Size")\n';

  it('should write with its package a constraint hidden by a class of its name', () => {
    expect(qualifyHiddenConstraints(validators, new Set(['Size']))).toBe(
      '@NotNull\n    @jakarta.validation.constraints.Size(max = 10)\n    @Pattern(regexp = "@Size")\n',
    );
  });

  it('should keep the constraints no class hides', () => {
    expect(qualifyHiddenConstraints(validators, new Set(['Color']))).toBe(validators);
  });
});
