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

import { loadApplicationEnums } from './application-enums.ts';

const enumField = (fieldName: string, fieldValues = 'FRENCH,ENGLISH', extra: Record<string, any> = {}) => ({
  fieldName,
  fieldType: 'Language',
  fieldValues,
  ...extra,
});

describe('generator - base-application - support - loadApplicationEnums', () => {
  it('loads one enum for the fields of the same enum, each field getting it', () => {
    const foo = { name: 'Foo', fields: [enumField('language'), { fieldName: 'name', fieldType: 'String' }] };
    const bar = { name: 'Bar', fields: [enumField('spoken')] };
    const enums = loadApplicationEnums([foo, bar]);
    expect(enums).toHaveLength(1);
    const [language] = enums;
    expect(language).toMatchObject({ name: 'Language', values: 'FRENCH,ENGLISH' });
    expect(language.references.map(({ entity, field }) => `${entity.name}.${field.fieldName}`)).toEqual(['Foo.language', 'Bar.spoken']);
    expect((foo.fields[0] as any).enum).toBe(language);
    expect((bar.fields[0] as any).enum).toBe(language);
    expect((foo.fields[1] as any).enum).toBeUndefined();
  });

  it('loads the enums in the order of the entities and of the fields', () => {
    const entities = [
      { name: 'Foo', fields: [{ fieldName: 'size', fieldType: 'Size', fieldValues: 'S,M' }, enumField('language')] },
      { name: 'Bar', fields: [{ fieldName: 'color', fieldType: 'Color', fieldValues: 'RED' }] },
    ];
    expect(loadApplicationEnums(entities as any).map(({ name }) => name)).toEqual(['Size', 'Language', 'Color']);
  });

  it('accepts the same values written with other spaces', () => {
    const enums = loadApplicationEnums([
      { name: 'Foo', fields: [enumField('language', 'FRENCH,ENGLISH (english)')] },
      { name: 'Bar', fields: [enumField('spoken', 'FRENCH, ENGLISH(english)')] },
    ]);
    expect(enums).toHaveLength(1);
  });

  it('refuses an enum whose fields declare other values', () => {
    expect(() =>
      loadApplicationEnums([
        { name: 'Foo', fields: [enumField('language')] },
        { name: 'Bar', fields: [enumField('spoken', 'FRENCH,SPANISH')] },
      ] as any),
    ).toThrow('The enum Language of Bar.spoken declares other values or documentation than the one of Foo.language.');
  });

  it('identifies the malformed declaration when comparing shared enums', () => {
    expect(() =>
      loadApplicationEnums([
        { name: 'Foo', fields: [enumField('language')] },
        { name: 'Bar', fields: [enumField('spoken', 'FRENCH,FRENCH')] },
      ]),
    ).toThrow('Bar.spoken: Duplicate enum value name "FRENCH"');
  });

  it('refuses an enum whose fields declare another documentation', () => {
    expect(() =>
      loadApplicationEnums([
        { name: 'Foo', fields: [enumField('language', undefined, { fieldTypeDocumentation: 'The languages' })] },
        { name: 'Bar', fields: [enumField('spoken')] },
      ] as any),
    ).toThrow('The enum Language of Bar.spoken declares other values or documentation than the one of Foo.language.');
  });

  it('refuses an enum whose fields declare another documentation of a value', () => {
    expect(() =>
      loadApplicationEnums([
        { name: 'Foo', fields: [enumField('language', undefined, { fieldValuesJavadocs: { FRENCH: 'French' } })] },
        { name: 'Bar', fields: [enumField('spoken', undefined, { fieldValuesJavadocs: { FRENCH: 'France' } })] },
      ] as any),
    ).toThrow('The enum Language of Bar.spoken declares other values or documentation than the one of Foo.language.');
  });
});
