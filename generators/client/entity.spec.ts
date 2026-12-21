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

describe('how the form keeps a readonly field from being changed', () => {
  const formReadOnly = (field: Record<string, unknown>) =>
    entityData.mutatePreparedField.clientFormReadOnly({ readonly: true, htmlInputType: 'text', ...field } as any);

  it('is none for a field that is not readonly, or for the id', () => {
    expect(formReadOnly({ readonly: false })).toBeUndefined();
    expect(formReadOnly({ id: true })).toBeUndefined();
  });

  it('is readonly for an input of text, a number, a date or a time', () => {
    for (const htmlInputType of ['text', 'number', 'date', 'datetime-local', 'time']) {
      expect(formReadOnly({ htmlInputType })).toBe('readonly');
    }
  });

  it('is disabled for a checkbox, a select or a file, which ignore readonly', () => {
    for (const htmlInputType of ['checkbox', 'select', 'hidden']) {
      expect(formReadOnly({ htmlInputType })).toBe('disabled');
    }
    expect(formReadOnly({ clientConstantsAsValues: true })).toBe('disabled');
  });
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
