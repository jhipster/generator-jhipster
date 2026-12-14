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
import { before, describe, expect, it } from 'expect-node';
import type { Mock } from 'node:test';

import BaseApplicationGenerator from '../../index.ts';

import { defaultHelpers as helpers, result } from '#testing';

const { objectPriority } = BaseApplicationGenerator;

describe('generator - base-application - bootstrap - enums', () => {
  const events: string[] = [];
  let loadedEnums: any[];
  let fields: Record<string, any>;
  let writtenEnums: any[];

  /** A generator of the application customizing the enums, as a blueprint does. */
  class EnumsGenerator extends BaseApplicationGenerator {
    constructor(args: any, options: any, features: any) {
      super(args, options, { ...features, queueCommandTasks: false });
    }

    async beforeQueue() {
      await this.dependsOnBootstrap('base-application');
    }

    get [BaseApplicationGenerator.POST_LOADING_ENTITIES]() {
      return { postLoadingEntities: () => events.push('postLoadingEntities') };
    }

    get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
      return {
        preparingEachEntity: ({ entity }: any) => {
          events.push('preparingEachEntity');
          // A blueprint gives a field its own enum property, before the field is prepared.
          const size = entity.fields.find(({ fieldName }: any) => fieldName === 'size');
          if (size) size.enumInstance = 'shirtSize';
        },
      };
    }

    get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
      return {
        preparingEachEntityField: ({ entityName, field }: any) => {
          fields[`${entityName}.${field.fieldName}`] = field;
        },
      };
    }

    get [BaseApplicationGenerator.WRITING_OBJECTS]() {
      return {
        writingObjects: ({ enums }: any) => {
          writtenEnums = enums;
        },
      };
    }

    get [objectPriority('enums', 'loading')]() {
      return {
        loadingEnums: ({ enums }: any) => {
          events.push('loadingEnums');
          loadedEnums = enums;
        },
      };
    }

    get [objectPriority('enums', 'preparing')]() {
      return {
        preparingEnums: ({ enums }: any) => {
          events.push('preparingEnums');
          // A blueprint changes an enum once, its fields reading it.
          enums.find(({ name }: any) => name === 'Language').enumFileName = 'custom-language';
        },
      };
    }

    get [objectPriority('enums', 'postPreparing')]() {
      return { postPreparingEnums: () => events.push('postPreparingEnums') };
    }
  }

  before(async () => {
    fields = {};
    await helpers
      .run(EnumsGenerator)
      .withJHipsterGenerators({ useDefaultMocks: true })
      .withJHipsterConfig({ skipUserManagement: true }, [
        { name: 'Foo', fields: [{ fieldName: 'language', fieldType: 'Language', fieldValues: 'FRENCH,ENGLISH (english)' }] },
        {
          name: 'Bar',
          fields: [
            { fieldName: 'spoken', fieldType: 'Language', fieldValues: 'FRENCH,ENGLISH (english)' },
            {
              fieldName: 'size',
              fieldType: 'Size',
              fieldValues: 'S,M',
              fieldTypeDocumentation: 'The size of a shirt',
              fieldValuesJavadocs: { S: 'Small' },
            },
          ],
        },
      ]);
  });

  it('runs the priorities of the enums once the entities are loaded, before they are prepared', () => {
    // The entities are prepared one by one.
    expect(events).toEqual([
      'postLoadingEntities',
      'loadingEnums',
      'preparingEnums',
      'postPreparingEnums',
      'preparingEachEntity',
      'preparingEachEntity',
    ]);
  });

  it('loads each enum once, from the fields using it', () => {
    expect(loadedEnums.map(({ name }) => name)).toEqual(['Language', 'Size']);
    const [language] = loadedEnums;
    expect(language.references.map(({ entity, field }: any) => `${entity.name}.${field.fieldName}`)).toEqual([
      'Foo.language',
      'Bar.spoken',
    ]);
  });

  it('prepares each enum once', () => {
    const size = loadedEnums.find(({ name }) => name === 'Size');
    expect(size).toMatchObject({
      enumFileName: 'size',
      enumInstance: 'size',
      enumValues: [
        { name: 'S', value: 'S' },
        { name: 'M', value: 'M' },
      ],
    });
  });

  it('prepares the enum info of each enum once, as getEnumInfo gives the one of a field', () => {
    const [language, size] = loadedEnums;
    expect(size).toEqual(
      expect.objectContaining({
        enumName: 'Size',
        enumJavadoc: '/**\n * The size of a shirt\n */',
        enums: ['S', 'M'],
        withoutCustomValues: true,
        withSomeCustomValues: false,
        withCustomValues: false,
        enumValues: [
          { name: 'S', value: 'S', comment: '    /**\n     * Small\n     */' },
          { name: 'M', value: 'M', comment: undefined },
        ],
      }),
    );
    expect(language).toEqual(
      expect.objectContaining({
        enumName: 'Language',
        enumJavadoc: undefined,
        enums: ['FRENCH', 'ENGLISH (english)'],
        withoutCustomValues: false,
        withSomeCustomValues: true,
        withCustomValues: false,
      }),
    );
  });

  it('keeps the enum properties a blueprint gives a field', () => {
    expect(fields['Bar.size'].enumInstance).toBe('shirtSize');
    expect(fields['Bar.size'].enumFileName).toBe('size');
  });

  it('gives the fields their prepared enum', () => {
    const [language] = loadedEnums;
    expect(fields['Foo.language'].enum).toBe(language);
    expect(fields['Bar.spoken'].enum).toBe(language);
    expect(fields['Foo.language'].enumValues).toEqual([
      { name: 'FRENCH', value: 'FRENCH' },
      { name: 'ENGLISH', value: 'english' },
    ]);
    expect(fields['Bar.spoken'].enumInstance).toBe('language');
  });

  it('gives the fields the enum a blueprint changes', () => {
    expect(fields['Foo.language'].enumFileName).toBe('custom-language');
    expect(fields['Bar.spoken'].enumFileName).toBe('custom-language');
    expect(fields['Bar.size'].enumFileName).toBe('size');
  });

  it('gives the enums to the writing objects priority', () => {
    expect(writtenEnums).toBe(loadedEnums);
  });

  it('warns once per legacy enum and only recommends readable structured entries', async () => {
    const fields = [
      { fieldName: 'language', fieldType: 'Language', fieldValues: '1A,É' },
      { fieldName: 'label', fieldType: 'Label', fieldValues: 'KEY (a (b)),OTHER' },
      { fieldName: 'status', fieldType: 'Status', fieldValues: 'active,_hidden,READY' },
      { fieldName: 'currency', fieldType: 'Currency', fieldValues: String.raw`EURO (\u20AC),QUOTE (")` },
      { fieldName: 'symbol', fieldType: 'SymbolType', fieldValues: [{ name: 'SLASH', value: '\\' }] },
    ];
    await helpers
      .run(EnumsGenerator)
      .withJHipsterGenerators({ useDefaultMocks: true })
      .withJHipsterConfig({ skipUserManagement: true }, [
        { name: 'Foo', fields },
        { name: 'Bar', fields },
      ]);
    const log = result.env.adapter.log as typeof result.env.adapter.log & { warn: Mock<(message: string) => void> };
    const warnings = log.warn.mock.calls.map(({ arguments: [message] }) => message);
    expect(warnings.filter(message => message.startsWith('Legacy enum') || message.startsWith('Enum '))).toEqual([
      expect.stringContaining('rename 1A, É before migrating'),
      expect.stringContaining('Use structured fieldValues: [{"name":"KEY","value":"a (b)"},{"name":"OTHER"}]'),
      expect.stringContaining('rename active, _hidden before JDL export'),
      expect.stringContaining(
        String.raw`Generated Java and TypeScript now preserve quotes and backslashes literally: [{"name":"EURO","value":"\\u20AC"},{"name":"QUOTE","value":"\""}]`,
      ),
    ]);
  });

  it('identifies the field with an invalid enum when preparing a single declaration', async () => {
    await expect(
      helpers
        .run(EnumsGenerator)
        .withJHipsterGenerators({ useDefaultMocks: true })
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', fields: [{ fieldName: 'language', fieldType: 'Language', fieldValues: 'COMMA_SPACE (, )' }] },
        ]),
    ).rejects.toThrow('Foo.language: Invalid enum entry');
  });
});
