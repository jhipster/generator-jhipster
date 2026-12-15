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

import * as entityData from './entity.ts';

import { mutateMockedCompleteData, mutateMockedData, prepareMutationTest } from '#testing';

describe('mutation object test', () => {
  for (const [name, data] of Object.entries(prepareMutationTest(entityData))) {
    it(`expects ${name} to match snapshot`, () => {
      expect(mutateMockedData(...data)).toMatchSnapshot();
    });
    it(`expects ${name} not to override existing properties`, () => {
      expect(Object.keys(mutateMockedCompleteData(...data))).toHaveLength(0);
    });
  }
});

describe('a Boolean the form does not require', () => {
  const optional = (field: Record<string, unknown>) =>
    entityData.mutateField.clientFormOptionalBoolean({ fieldTypeBoolean: true, fieldValidationRequired: false, ...field } as any);

  it('can be not informed', () => {
    expect(optional({})).toBe(true);
    expect(optional({ nullable: true })).toBe(true);
  });

  it('is always informed when its column is not nullable', () => {
    expect(optional({ nullable: false })).toBe(false);
  });
});

describe('the option a Boolean the form does not require starts on', () => {
  const defaultOption = (field: Record<string, unknown>) =>
    entityData.mutateField.clientFormOptionalBooleanDefault({ clientFormOptionalBoolean: true, ...field } as any);

  it('is not informed without a default value', () => {
    expect(defaultOption({})).toBe('null');
    expect(defaultOption({ defaultValue: null })).toBe('null');
  });

  it('is the default value, given as a boolean or as its text', () => {
    expect(defaultOption({ defaultValue: true })).toBe('true');
    expect(defaultOption({ defaultValue: 'true' })).toBe('true');
    expect(defaultOption({ defaultValue: false })).toBe('false');
    expect(defaultOption({ defaultValue: 'false' })).toBe('false');
  });

  it('is none for a Boolean the form requires', () => {
    expect(defaultOption({ clientFormOptionalBoolean: false, defaultValue: true })).toBeUndefined();
  });
});
