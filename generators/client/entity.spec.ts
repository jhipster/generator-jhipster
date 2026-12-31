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

describe('the default value of a new record', () => {
  const clientDefaultValue = (fieldType: string, defaultValue: unknown, field: Record<string, unknown> = {}) =>
    entityData.mutateField.clientDefaultValue({ fieldType, defaultValue, ...field } as any);

  it('is none without a default value', () => {
    expect(clientDefaultValue('String', undefined)).toBeUndefined();
    expect(clientDefaultValue('String', null)).toBeUndefined();
    expect(clientDefaultValue('Languages', 'en', { collection: true })).toBeUndefined();
  });

  for (const [fieldType, defaultValue] of [
    ['Integer', 0],
    ['Long', 5],
    ['Float', 1.5],
    ['Double', '2.5'],
    ['BigDecimal', 10],
    ['Boolean', false],
  ] as const) {
    it(`is the value itself of a ${fieldType}`, () => {
      expect(clientDefaultValue(fieldType, defaultValue)).toBe(String(defaultValue));
    });
  }

  for (const [fieldType, defaultValue] of [
    ['String', ''],
    ['TextBlob', 'text'],
    ['UUID', '2b9f1d3e-6c1a-4d7e-9a55-0c9f0a3b7d11'],
    ['LocalDate', '2024-01-31'],
    ['LocalTime', '10:30:00'],
    ['Instant', '2024-01-31T10:30:00Z'],
    ['ZonedDateTime', '2024-01-31T10:30:00Z'],
    ['Duration', 'PT2H'],
    ['Status', 'NEW'],
  ]) {
    it(`is a text of a ${fieldType}`, () => {
      expect(clientDefaultValue(fieldType, defaultValue)).toBe(`'${defaultValue}'`);
    });
  }

  it('is the one a blueprint gives to the clients in fieldTsDefaultValue', () => {
    expect(clientDefaultValue('Status', undefined, { fieldTsDefaultValue: 'NEW' })).toBe("'NEW'");
    expect(clientDefaultValue('Integer', 1, { fieldTsDefaultValue: 2 })).toBe('2');
  });

  describe('computed by the database', () => {
    const computed = (fieldType: string, defaultValueComputed: string) => {
      return entityData.mutateField.clientDefaultValueNow({ fieldType, defaultValueComputed } as any);
    };

    it('is the current moment, by the type of the field', () => {
      expect(computed('Instant', 'now()')).toBe('new Date().toISOString()');
      expect(computed('ZonedDateTime', 'CURRENT_TIMESTAMP')).toBe('new Date().toISOString()');
      expect(computed('LocalDate', 'current_date')).toBe("dayjs().format('YYYY-MM-DD')");
      expect(computed('LocalTime', 'NOW()')).toBe('new Date().toTimeString().slice(0, 8)');
    });

    it('is none for another function or another type', () => {
      expect(computed('Instant', "now() + interval '1 day'")).toBeUndefined();
      expect(computed('UUID', 'gen_random_uuid()')).toBeUndefined();
      expect(computed('Long', 'now()')).toBeUndefined();
    });
  });

  it('starts a new record with the current moment, or else with the default value', () => {
    const { clientInitialValue } = entityData.mutateField;
    expect(clientInitialValue({ clientDefaultValueNow: 'now', clientDefaultValue: "'NEW'" } as any)).toBe('now');
    expect(clientInitialValue({ clientDefaultValue: "'NEW'" } as any)).toBe("'NEW'");
    expect(clientInitialValue({} as any)).toBeUndefined();
  });

  it('escapes the text', () => {
    expect(clientDefaultValue('String', String.raw`it's a \ b`)).toBe(String.raw`'it\'s a \\ b'`);
    expect(clientDefaultValue('String', 'a\nb')).toBe(String.raw`'a\nb'`);
    expect(clientDefaultValue('TextBlob', 'a\r\nb\rc')).toBe(String.raw`'a\r\nb\rc'`);
  });
});

describe('the filter of the entities not assigned yet in a relationship', () => {
  const uniqueOptionsFilter = (relationship: Record<string, unknown>) =>
    entityData.mutatePreparedRelationship.clientUniqueOptionsFilter({
      relationshipOneToOne: true,
      persistableRelationship: true,
      otherRelationship: {},
      otherEntityRelationshipName: 'mainOwner',
      otherEntity: {},
      ...relationship,
    } as any);

  it('is the null one of the other side of a one-to-one', () => {
    expect(uniqueOptionsFilter({})).toEqual({ name: 'filter', value: 'mainowner-is-null' });
  });

  it('is the criteria of the other side when the other entity has filters', () => {
    expect(uniqueOptionsFilter({ otherEntity: { jpaMetamodelFiltering: true } })).toEqual({
      name: 'mainOwnerId.specified',
      value: 'false',
    });
  });

  it('is none for a relationship whose related entity is not taken or cannot be told', () => {
    expect(uniqueOptionsFilter({ relationshipOneToOne: false })).toBeUndefined();
    expect(uniqueOptionsFilter({ persistableRelationship: false })).toBeUndefined();
    expect(uniqueOptionsFilter({ otherRelationship: undefined })).toBeUndefined();
    expect(uniqueOptionsFilter({ otherEntity: { embedded: true } })).toBeUndefined();
    expect(uniqueOptionsFilter({ otherEntity: { builtInUser: true } })).toBeUndefined();
  });
});
