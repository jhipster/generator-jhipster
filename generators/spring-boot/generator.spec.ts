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

import { before, describe, expect, it } from 'expect-node';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createSecureContext } from 'node:tls';

import { createReproducibleBase64Secret, createReproducibleSecret } from '../../lib/utils/secret.ts';
import { PRIORITY_NAMES } from '../base-application/priorities.ts';
import { asPostWritingTask } from '../base-application/support/task-type-inference.ts';
import { SERVER_MAIN_SRC_DIR, SERVER_TEST_SRC_DIR } from '../generator-constants.ts';
import { createKeyStore } from '../java/support/key-store-node-crypto.ts';
import { filterBasicServerGenerators } from '../server/__test-support/index.ts';

import Generator from './generator.ts';
import type { Entity as SpringBootEntity } from './types.d.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { createTestHelpers, typedResult } from '#testing';

const generator = basename(import.meta.dirname);

const helpers = createTestHelpers<Generator>({
  importMeta: import.meta,
});
const runResult = typedResult<Generator>();

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));
  checkEnforcements({}, generator);

  describe('with gradle and the libraries of JHipster built locally', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipClient: true, buildTool: 'gradle' })
        .withOptions({ jhipsterDependenciesVersion: '0.0.0-CICD' });
    });

    it('should resolve the libraries of JHipster from the local maven repository alone', () => {
      runResult.assertFileContent(
        'build.gradle',
        /exclusiveContent \{\s+forRepository \{\s+mavenLocal\(\)\s+\}\s+filter \{\s+includeGroup "tech\.jhipster"\s+\}\s+\}/,
      );
    });
  });

  describe('with gradle and the published libraries of JHipster', () => {
    before(async () => {
      // A published version given, as JHIPSTER_DEPENDENCIES_VERSION in the shell would give the option its value.
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipClient: true, buildTool: 'gradle' })
        .withOptions({ jhipsterDependenciesVersion: '9.4.0' });
    });

    it('should leave the local maven repository commented out', () => {
      runResult.assertFileContent('build.gradle', '// mavenLocal()');
      runResult.assertNoFileContent('build.gradle', 'exclusiveContent');
    });
  });

  for (const { databaseType, jhipsterVersion, jhipsterMigrations, expected } of [
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.0', expected: { jobs: 'jobses' } },
    { databaseType: 'couchbase', jhipsterVersion: '9.5.0', expected: { jobs: 'jobses', classes: 'classeses' } },
    { databaseType: 'sql', jhipsterVersion: '9.5.0', expected: {} },
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.1', expected: {} },
    // Up to 9.0.0 the plural of a name already in the plural was the name itself.
    { databaseType: 'mongodb', jhipsterVersion: '8.11.0', expected: {} },
    { databaseType: 'mongodb', jhipsterVersion: '9.0.0-beta.3', expected: {} },
    { databaseType: 'mongodb', jhipsterVersion: '9.0.0', expected: { jobs: 'jobses' } },
    // Checkouts from before the change of the plural names, and with it.
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.0+unreleased', expected: { jobs: 'jobses' } },
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.0+unreleased', jhipsterMigrations: ['plural-names'], expected: {} },
  ] as {
    databaseType: 'mongodb' | 'couchbase' | 'sql';
    jhipsterVersion: string;
    jhipsterMigrations?: string[];
    expected: Record<string, string>;
  }[]) {
    describe(`with collections of a ${databaseType} application written by ${jhipsterVersion}${jhipsterMigrations ? ` with ${jhipsterMigrations}` : ''}`, () => {
      const relationship = { otherEntityName: 'member', otherEntityRelationshipName: 'order', relationshipSide: 'left' };
      const jobs = { ...relationship, relationshipName: 'jobs', relationshipType: 'many-to-many' };
      const generated = [
        jobs,
        { ...relationship, relationshipName: 'tag', otherEntityRelationshipName: 'taggedOrder', relationshipType: 'many-to-many' },
        { ...relationship, relationshipName: 'classes', otherEntityRelationshipName: 'classOrder', relationshipType: 'one-to-many' },
        { ...relationship, relationshipName: 'settings', otherEntityRelationshipName: 'settingOrder', relationshipType: 'many-to-one' },
      ];
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipUserManagement: true, skipClient: true, databaseType }, [
            {
              name: 'Order',
              annotations: { changelogDate: '20200101000100' },
              fields: [],
              // parents is added in this run, like by a jdl import: it is not in the entity file on the disk.
              relationships: [...generated, { ...jobs, relationshipName: 'parents', otherEntityRelationshipName: 'parentOrder' }],
            } as any,
            {
              name: 'Member',
              annotations: { changelogDate: '20200101000200' },
              fields: [],
              relationships: [
                ['order', 'jobs', 'many-to-many'],
                ['taggedOrder', 'tag', 'many-to-many'],
                ['classOrder', 'classes', 'many-to-one'],
                ['settingOrder', 'settings', 'one-to-many'],
                ['parentOrder', 'parents', 'many-to-many'],
              ].map(([relationshipName, otherEntityRelationshipName, relationshipType]) => ({
                relationshipName,
                otherEntityName: 'order',
                otherEntityRelationshipName,
                relationshipType,
                relationshipSide: 'right',
              })),
            } as any,
          ])
          .doInDir(cwd => {
            writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion, jhipsterMigrations } }));
            mkdirSync(join(cwd, '.jhipster'), { recursive: true });
            writeFileSync(join(cwd, '.jhipster/Order.json'), JSON.stringify({ name: 'Order', relationships: generated }));
            writeFileSync(join(cwd, '.jhipster/Member.json'), JSON.stringify({ name: 'Member', relationships: [] }));
          })
          .withSkipWritingPriorities();
      });

      it('should save the fields of the documents it stored with another plural name', () => {
        const { relationships } = runResult.fs.readJSON(join(runResult.cwd, '.jhipster/Order.json')) as { relationships: any[] };
        const saved = relationships.filter(({ options }) => options).map(({ relationshipName, options }) => [relationshipName, options]);
        expect(saved).toEqual(Object.entries(expected).map(([name, columnName]) => [name, { columnName }]));
      });
    });
  }

  describe('with a field and a relationship annotated @NotSortable', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        { name: 'Author', changelogDate: '20220129025419', fields: [{ fieldName: 'name', fieldType: 'String' }] },
        {
          name: 'Book',
          changelogDate: '20220129025420',
          fields: [
            { fieldName: 'title', fieldType: 'String' },
            { fieldName: 'secret', fieldType: 'String', options: { notSortable: true } },
          ],
          relationships: [
            {
              relationshipName: 'author',
              otherEntityName: 'author',
              relationshipType: 'many-to-one',
              relationshipSide: 'left',
              options: { notSortable: true },
            },
          ],
        },
      ]);
    });

    it('should mark them @NotSortable in the entity', () => {
      const book = `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/domain/Book.java`;
      runResult.assertFileContent(book, /@NotSortable\s+(?:@[\w.]+(?:\([^)]*\))?\s+)*private String secret;/);
      runResult.assertFileContent(book, /@NotSortable\s+(?:@[\w.]+(?:\([^)]*\))?\s+)*private Author author;/);
      runResult.assertNoFileContent(book, /@NotSortable\s+(?:@[\w.]+(?:\([^)]*\))?\s+)*private String title;/);
    });

    it('should leave an entity without them unchanged', () => {
      runResult.assertNoFileContent(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/domain/Author.java`, 'NotSortable');
    });

    it('should not sort by a composite primary key, which no entity has', () => {
      runResult.assertNoFileContent(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/web/rest/SortValidator.java`, 'EmbeddedId');
    });
  });

  describe('with readonly fields', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Book',
          changelogDate: '20220129025420',
          fields: [
            { fieldName: 'title', fieldType: 'String' },
            { fieldName: 'isbn', fieldType: 'String', options: { readonly: true } },
            { fieldName: 'cover', fieldType: 'ImageBlob', options: { readonly: true } },
            { fieldName: 'note', fieldType: 'String', options: { readonly: true, transient: true } },
          ],
        },
      ]);
    });

    it('should keep the readonly fields and the content type of a readonly blob out of the writes of the REST API', () => {
      const restAccessReadOnly = Object.fromEntries(
        runResult.entities!.Book.fields!.map(field => [field.fieldName, (field as { restAccessReadOnly?: boolean }).restAccessReadOnly]),
      );
      expect(restAccessReadOnly).toEqual({ id: false, title: false, isbn: true, cover: true, coverContentType: true, note: false });
    });
  });

  describe('with blobs of a limited size', () => {
    before(async () => {
      const limits = {
        fieldType: 'Blob',
        fieldValidateRules: ['minbytes', 'maxbytes'] as ('minbytes' | 'maxbytes')[],
        fieldValidateRulesMinbytes: 5,
        fieldValidateRulesMaxbytes: 10,
      };
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Book',
          changelogDate: '20220129025420',
          fields: [
            { fieldName: 'cover', ...limits },
            { fieldName: 'stamp', ...limits, options: { readonly: true } },
          ],
        },
      ]);
    });

    it('should expect the REST API to reject the sizes out of the limits, but for a readonly blob, which it ignores', () => {
      const rejectedSizes = Object.fromEntries(
        runResult
          .entities!.Book.fields!.filter(field => ['cover', 'stamp'].includes(field.fieldName))
          .map(field => [field.fieldName, (field as { sbTestRejectedBlobSizes?: number[] }).sbTestRejectedBlobSizes]),
      );
      expect(rejectedSizes).toEqual({ cover: [4, 11], stamp: [] });
    });
  });

  describe('with a required readonly field', () => {
    const runWithRequiredReadonly = (options: Record<string, unknown> = {}, entity: Record<string, unknown> = {}) =>
      helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Book',
          changelogDate: '20220129025420',
          ...entity,
          fields: [{ fieldName: 'isbn', fieldType: 'String', fieldValidateRules: ['required'], options: { readonly: true, ...options } }],
        },
      ]);

    it('should reject it, as the REST API does not create it', async () => {
      await expect(runWithRequiredReadonly()).rejects.toThrow(
        "The create can't fill the readonly field isbn of Book, so it can't be required without a @DefaultValue the create can fill",
      );
    });

    it('should reject one whose default value only the database computes', async () => {
      await expect(runWithRequiredReadonly({ defaultValueComputed: 'now()' })).rejects.toThrow(
        'without a @DefaultValue the create can fill',
      );
    });

    it('should reject a transient one, as the form does not fill it', async () => {
      await expect(runWithRequiredReadonly({ transient: true, defaultValue: 'new' })).rejects.toThrow(
        /The create can't fill the readonly field isbn of Book, so it can't be required$/,
      );
    });

    it('should accept one the create fills with its default value', async () => {
      await runWithRequiredReadonly({ defaultValue: 'a "new" one' });
      expect(runResult.entities!.Book.fields!.find(field => field.fieldName === 'isbn')).toMatchObject({
        restAccessReadOnly: true,
        javaDefaultValue: String.raw`"a \"new\" one"`,
        javaDefaultValueImports: [],
      });
    });

    it('should reject one of a MapStruct expression, which the bootstrap makes readonly', async () => {
      await expect(
        runWithRequiredReadonly({ readonly: undefined, mapstructExpression: 'java(null)' }, { dto: 'mapstruct', service: 'serviceClass' }),
      ).rejects.toThrow("The create can't fill the readonly field isbn of Book, so it can't be required");
    });

    for (const [title, entity] of [
      ['a read only entity', { readOnly: true }],
      ['an entity without a REST layer', { entityRestLayer: false }],
    ] as const) {
      it(`should accept it in ${title}, which has no create`, async () => {
        await runWithRequiredReadonly({}, entity);
        const isbn = runResult.entities!.Book.fields!.find(field => field.fieldName === 'isbn') as { restAccessReadOnly?: boolean };
        expect(isbn.restAccessReadOnly).toBe(true);
      });
    }
  });

  describe('with @RestHidden fields', () => {
    const runWithRestHidden = (
      field: Record<string, unknown> = {},
      entity: Record<string, unknown> = {},
      config: Record<string, unknown> = {},
    ) =>
      helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, ...config }, [
        {
          name: 'Book',
          changelogDate: '20220129025420',
          ...entity,
          fields: [
            { fieldName: 'title', fieldType: 'String' },
            { fieldName: 'secret', fieldType: 'String', ...field, options: { restHidden: true, readonly: true } },
            { fieldName: 'cover', fieldType: 'ImageBlob', options: { restHidden: true } },
          ],
        } as any,
      ]);

    it('should neither filter, sort, write nor give them in the DTO', async () => {
      await runWithRestHidden(
        { fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 10 },
        { dto: 'mapstruct', service: 'serviceClass', jpaMetamodelFiltering: true },
      );
      const book = runResult.entities!.Book as any;
      const hiddenFields = book.fields.filter((field: any) => ['secret', 'cover', 'coverContentType'].includes(field.fieldName));
      expect(
        hiddenFields.map(({ filterableField, notSortable, restAccessReadOnly, sbTestRejectedLength }: any) => ({
          filterableField,
          notSortable,
          restAccessReadOnly,
          sbTestRejectedLength,
        })),
      ).toEqual(
        Array.from({ length: 3 }, () => ({
          filterableField: false,
          notSortable: true,
          restAccessReadOnly: false,
          sbTestRejectedLength: undefined,
        })),
      );
      expect(book.restProperties.map(({ propertyName }: any) => propertyName)).toEqual(['id', 'title']);
      expect(book.entityJavaFilterableProperties.map(({ propertyName }: any) => propertyName)).toEqual(['id', 'title']);
    });

    it('should reject a required one, which the create leaves empty', async () => {
      await expect(runWithRestHidden({ fieldValidateRules: ['required'] })).rejects.toThrow(
        "The create can't fill the @RestHidden field secret of Book, so it can't be required",
      );
    });

    it('should accept a required one the create fills with its default value', async () => {
      await runWithRestHidden({ fieldType: 'BigDecimal', fieldValidateRules: ['required'], defaultValue: '1.5' });
      expect(runResult.entities!.Book.fields!.find(field => field.fieldName === 'secret')).toMatchObject({
        javaDefaultValue: 'new BigDecimal("1.5")',
        javaDefaultValueImports: ['java.math.BigDecimal'],
      });
    });

    it('should accept a required one in a read only entity, which has no create', async () => {
      await runWithRestHidden({ fieldValidateRules: ['required'] }, { readOnly: true });
      expect(runResult.entities!.Book.fields!.find(field => field.fieldName === 'secret')).toMatchObject({ restHidden: true });
    });

    it('should reject one of an embedded entity, whose value an update would erase', async () => {
      await expect(runWithRestHidden({}, { embedded: true }, { databaseType: 'mongodb' })).rejects.toThrow(
        "The field secret of the embedded entity Book can't be @RestHidden",
      );
    });

    it('should reject one of an entity searched by Couchbase', async () => {
      await expect(
        runWithRestHidden({}, { searchEngine: 'couchbase' }, { databaseType: 'couchbase', searchEngine: 'couchbase' }),
      ).rejects.toThrow("The field secret of Book can't be @RestHidden: the search of Couchbase finds the entity by its value");
    });
  });

  describe('with a field of a pattern of two values', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Flag',
          changelogDate: '20220129025419',
          fields: [{ fieldName: 'code', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^[01]$' }],
        },
      ]);
    });

    it('should test the resource with the two values of the pattern', () => {
      const resourceIT = `${SERVER_TEST_SRC_DIR}com/mycompany/myapp/web/rest/FlagResourceIT.java`;
      runResult.assertFileContent(resourceIT, /DEFAULT_CODE = "[01]";/);
      runResult.assertFileContent(resourceIT, /UPDATED_CODE = "[01]";/);
      const content = runResult.getSnapshot()[resourceIT].contents as string;
      expect(content.match(/DEFAULT_CODE = "(\d)"/)![1]).not.toBe(content.match(/UPDATED_CODE = "(\d)"/)![1]);
    });
  });

  describe('with decimal fields of a faker template', () => {
    const resourceIT = `${SERVER_TEST_SRC_DIR}com/mycompany/myapp/web/rest/DoseResourceIT.java`;
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Dose',
          changelogDate: '20220129025419',
          fields: [
            {
              fieldName: 'amount',
              fieldType: 'Double',
              options: { fakerTemplate: '{{number.float({"min":0.0001,"max":0.001,"fractionDigits":6})}}' },
            },
            {
              fieldName: 'fee',
              fieldType: 'BigDecimal',
              options: { fakerTemplate: '{{number.float({"min":0.5,"max":0.99,"fractionDigits":3})}}' },
            },
          ],
        },
      ]);
    });

    it('should keep the decimals of a Double and the two of the column of a BigDecimal', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_AMOUNT = 0.000679D;');
      runResult.assertFileContent(resourceIT, 'UPDATED_AMOUNT = 0.000831D;');
      runResult.assertFileContent(resourceIT, 'DEFAULT_FEE = new BigDecimal("0.75");');
      runResult.assertFileContent(resourceIT, 'UPDATED_FEE = new BigDecimal("0.76");');
    });
  });

  describe('with a Double of a range of thousandths of a large number', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Measure',
          changelogDate: '20220129025419',
          fields: [
            {
              fieldName: 'weight',
              fieldType: 'Double',
              fieldValidateRules: ['min', 'max'],
              fieldValidateRulesMin: 1000000000000.001,
              fieldValidateRulesMax: 1000000000000.009,
            },
          ],
        },
      ]);
    });

    it('should test the resource with values of the range', () => {
      const weight = runResult.entities!.Measure.fields!.find(field => field.fieldName === 'weight') as {
        sbTestDefaultValue?: string;
        sbTestUpdatedValue?: string;
      };
      const values = [weight.sbTestDefaultValue, weight.sbTestUpdatedValue];
      for (const value of values) {
        expect(value).toMatch(/^1000000000000\.00[1-9]D$/);
      }
      expect(new Set(values).size).toBe(2);
    });
  });

  describe('with numbers of a single value', () => {
    before(async () => {
      const single = (fieldName: string, fieldType: string, value: number) => ({
        fieldName,
        fieldType,
        fieldValidateRules: ['min', 'max'] as ('min' | 'max')[],
        fieldValidateRulesMin: value,
        fieldValidateRulesMax: value,
      });
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Measure',
          changelogDate: '20220129025419',
          fields: [
            single('count', 'Long', 1000000000000006),
            single('weight', 'Double', 5000000000000.06),
            single('ratio', 'Double', 0.07),
          ],
        },
      ]);
    });

    it('should test the filters with a smaller value below the one of the field', () => {
      const smallerValues = Object.fromEntries(
        runResult
          .entities!.Measure.fields!.filter(field => !field.id)
          .map(field => [field.fieldName, (field as { sbTestSmallerValue?: string }).sbTestSmallerValue]),
      );
      expect(smallerValues).toEqual({ count: '1000000000000005L', weight: '5000000000000.05D', ratio: '0.06D' });
    });
  });

  describe('with text and number fields', () => {
    const resourceIT = `${SERVER_TEST_SRC_DIR}com/mycompany/myapp/web/rest/MeasureResourceIT.java`;
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Measure',
          changelogDate: '20220129025419',
          service: 'serviceClass',
          jpaMetamodelFiltering: true,
          fields: [
            { fieldName: 'label', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 8 },
            {
              fieldName: 'count',
              fieldType: 'Integer',
              fieldValidateRules: ['min', 'max'],
              fieldValidateRulesMin: 10,
              fieldValidateRulesMax: 20,
            },
            { fieldName: 'total', fieldType: 'Long' },
            { fieldName: 'ratio', fieldType: 'Float' },
            { fieldName: 'weight', fieldType: 'Double' },
            { fieldName: 'price', fieldType: 'BigDecimal' },
            {
              fieldName: 'level',
              fieldType: 'Integer',
              fieldValidateRules: ['min', 'max'],
              fieldValidateRulesMin: 5,
              fieldValidateRulesMax: 5,
            },
            { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^a{1,2}$' },
            { fieldName: 'reference', fieldType: 'UUID' },
            { fieldName: 'active', fieldType: 'Boolean' },
            { fieldName: 'unit', fieldType: 'Unit', fieldValues: 'GRAM,KILO,TON' },
            { fieldName: 'kind', fieldType: 'Kind', fieldValues: 'ONLY' },
            { fieldName: 'day', fieldType: 'LocalDate' },
            { fieldName: 'moment', fieldType: 'Instant' },
            { fieldName: 'zoned', fieldType: 'ZonedDateTime' },
            { fieldName: 'hour', fieldType: 'LocalTime' },
            { fieldName: 'lasting', fieldType: 'Duration' },
          ],
        },
      ]);
    });

    it('should test the resource with two values of each field from the entity samples', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_LABEL = "conseque";');
      runResult.assertFileContent(resourceIT, 'UPDATED_LABEL = "glaring ";');
      runResult.assertFileContent(resourceIT, 'DEFAULT_TOTAL = 12735L;');
      runResult.assertFileContent(resourceIT, 'UPDATED_TOTAL = 13727L;');
      runResult.assertFileContent(resourceIT, 'DEFAULT_WEIGHT = 17519.57D;');
      runResult.assertFileContent(resourceIT, 'UPDATED_WEIGHT = 20333.16D;');
    });

    it('should keep the values of a number field within its limits, the smaller one, the default one, then the updated one', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_COUNT = 18;');
      runResult.assertFileContent(resourceIT, 'UPDATED_COUNT = 20;');
      runResult.assertFileContent(resourceIT, 'SMALLER_COUNT = 15;');
    });

    it('should write a big decimal from its decimal text', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_PRICE = new BigDecimal("21452.59");');
      runResult.assertFileContent(resourceIT, 'UPDATED_PRICE = new BigDecimal("25746.85");');
      runResult.assertFileContent(resourceIT, 'SMALLER_PRICE = new BigDecimal("16714.89");');
    });

    it('should repeat the single valid value of a number field, its smaller value below it', () => {
      runResult.assertFileContent(resourceIT, 'SMALLER_LEVEL = 4;');
      runResult.assertFileContent(resourceIT, 'DEFAULT_LEVEL = 5;');
      runResult.assertFileContent(resourceIT, 'UPDATED_LEVEL = 5;');
    });

    it('should filter a number field of a single valid value only by the filters that leave its entity out below it', () => {
      runResult.assertNoFileContent(resourceIT, '"level.equals"');
      runResult.assertNoFileContent(resourceIT, '"level.greaterThanOrEqual"');
      runResult.assertNoFileContent(resourceIT, '"level.lessThan"');
      runResult.assertFileContent(resourceIT, '.add(Arguments.of("level.lessThanOrEqual", values(DEFAULT_LEVEL), values(SMALLER_LEVEL)))');
      runResult.assertFileContent(resourceIT, '.add(Arguments.of("level.greaterThan", values(SMALLER_LEVEL), values(DEFAULT_LEVEL)))');
    });

    it('should test a pattern without two texts the filters tell apart with its samples', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_CODE = "a";');
      runResult.assertFileContent(resourceIT, 'UPDATED_CODE = "aa";');
    });

    it('should test a UUID with two fixed values from the entity samples', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_REFERENCE = UUID.fromString("19463147-0da6-40aa-b757-a798c177658c");');
      runResult.assertFileContent(resourceIT, 'UPDATED_REFERENCE = UUID.fromString("d32b999f-e17a-4181-a1a9-2c6fb171a155");');
    });

    it('should test a boolean and an enum with two values from the entity samples', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_ACTIVE = false;');
      runResult.assertFileContent(resourceIT, 'UPDATED_ACTIVE = true;');
      runResult.assertFileContent(resourceIT, 'DEFAULT_UNIT = Unit.KILO;');
      runResult.assertFileContent(resourceIT, 'UPDATED_UNIT = Unit.GRAM;');
    });

    it('should test an enum of a single value with its repeated samples', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_KIND = Kind.ONLY;');
      runResult.assertFileContent(resourceIT, 'UPDATED_KIND = Kind.ONLY;');
    });

    it('should filter an enum of a single value only by being specified', () => {
      runResult.assertNoFileContent(resourceIT, '"kind.equals"');
      runResult.assertNoFileContent(resourceIT, '"kind.in"');
      runResult.assertFileContent(resourceIT, '.add(Arguments.of("kind.specified", values(true), values(false)))');
      runResult.assertFileContent(resourceIT, '.add(Arguments.of("unit.equals", values(DEFAULT_UNIT), values(UPDATED_UNIT)))');
    });

    it('should test the dates, times and durations with two values from the entity samples, the default one the earlier', () => {
      runResult.assertFileContent(resourceIT, 'DEFAULT_DAY = LocalDate.parse("2022-01-28");');
      runResult.assertFileContent(resourceIT, 'UPDATED_DAY = LocalDate.parse("2022-01-29");');
      runResult.assertFileContent(resourceIT, 'DEFAULT_MOMENT = Instant.parse("2022-01-28T20:37:00.000Z");');
      runResult.assertFileContent(resourceIT, 'UPDATED_MOMENT = Instant.parse("2022-01-29T01:45:00.000Z");');
      runResult.assertFileContent(
        resourceIT,
        'DEFAULT_ZONED = ZonedDateTime.ofInstant(Instant.parse("2022-01-29T01:21:00.000Z"), ZoneOffset.UTC);',
      );
      runResult.assertFileContent(
        resourceIT,
        'UPDATED_ZONED = ZonedDateTime.ofInstant(Instant.parse("2022-01-29T02:41:00.000Z"), ZoneOffset.UTC);',
      );
      runResult.assertFileContent(resourceIT, 'DEFAULT_HOUR = LocalTime.parse("23:18:00");');
      runResult.assertFileContent(resourceIT, 'UPDATED_HOUR = LocalTime.parse("23:39:00");');
      runResult.assertFileContent(resourceIT, 'DEFAULT_LASTING = Duration.parse("PT18M");');
      runResult.assertFileContent(resourceIT, 'UPDATED_LASTING = Duration.parse("PT34M");');
    });

    it('should test the range filters of a date and a duration with a third value, before the default one', () => {
      runResult.assertFileContent(resourceIT, 'SMALLER_DAY = LocalDate.parse("2022-01-27");');
      runResult.assertFileContent(
        resourceIT,
        'SMALLER_ZONED = ZonedDateTime.ofInstant(Instant.parse("2022-01-28T20:55:00.000Z"), ZoneOffset.UTC);',
      );
      runResult.assertFileContent(resourceIT, 'SMALLER_LASTING = Duration.parse("PT17M");');
      runResult.assertFileContent(resourceIT, '.add(Arguments.of("day.greaterThanOrEqual", values(DEFAULT_DAY), values(UPDATED_DAY)))');
    });

    it('should compare a number field above its default value with its updated value', () => {
      runResult.assertFileContent(
        resourceIT,
        '.add(Arguments.of("count.greaterThanOrEqual", values(DEFAULT_COUNT), values(UPDATED_COUNT)))',
      );
    });
  });

  describe('with graalvm support and an existing cache provider', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ graalvmSupport: true, cacheProvider: 'ehcache' })
        .withMockedJHipsterGenerators()
        .withSkipWritingPriorities();
    });

    it('should compose with the cache generator', () => {
      expect(runResult.composedMockedGenerators).toContain('jhipster:spring-boot:cache');
    });
  });

  describe('user email validation', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true });
    });

    it('should require the email in the admin user DTO', () => {
      runResult.assertFileContent('src/main/java/com/mycompany/myapp/service/dto/AdminUserDTO.java', /@NotNull\r?\n\s+@Email/);
    });
  });

  describe('addTestSpringFactory', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withMockedJHipsterGenerators()
        .withSkipWritingPriorities()
        .withTask(
          'postWriting',
          asPostWritingTask(function ({ source }) {
            source.addTestSpringFactory!({ key: 'key', value: 'first.value' });
            source.addTestSpringFactory!({ key: 'key', value: 'second.value' });
            // Existing value should not be added again
            source.addTestSpringFactory!({ key: 'key', value: 'second.value' });
          }),
        );
    });

    it('should add a test spring factory - snapshot', () => {
      expect(runResult.getSnapshot('**/spring.factories')).toMatchSnapshot();
    });
  });
  describe('KeyStore', () => {
    const keyStoreFile = 'src/main/resources/config/tls/keystore-samples.p12';

    describe('without an existing KeyStore', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }).withOptions({ fakeKeytool: false });
      });

      it('should write a PKCS#12 KeyStore that loads with the password', () => {
        const pfx = runResult.fs.read(join(runResult.cwd, keyStoreFile), { raw: true });
        expect(() => createSecureContext({ pfx, passphrase: 'password' })).not.toThrow();
        expect(() => createSecureContext({ pfx, passphrase: 'wrong' })).toThrow('mac verify failure');
      });

      it('should write it once', () => {
        expect(runResult.memFs.get(join(runResult.cwd, keyStoreFile)).editorMetadata).toMatchObject({ writeOnce: true });
      });
    });

    describe('with reproducibleSecrets', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true })
          .withOptions({ fakeKeytool: false, reproducibleSecrets: true });
      });

      it('should derive the KeyStore from the creation timestamp', () => {
        const { packageName, creationTimestamp } = runResult.application!;
        const pfx = runResult.fs.read(join(runResult.cwd, keyStoreFile), { raw: true });
        expect(pfx.equals(createKeyStore({ packageName: packageName!, creationTimestamp }))).toBe(true);
      });
    });

    describe('with an existing KeyStore', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true })
          // On the disk, as in a project: an identical write to a file already modified in memory keeps its metadata.
          .withFiles({ [keyStoreFile]: 'existing' })
          .commitFiles()
          .withOptions({ fakeKeytool: false });
      });

      it('should leave it unchanged', () => {
        runResult.assertFileContent(keyStoreFile, /^existing$/);
      });

      it('should write it back as a write once file', () => {
        expect(runResult.memFs.get(join(runResult.cwd, keyStoreFile)).editorMetadata).toMatchObject({ writeOnce: true });
      });
    });

    describe('with the KeyStore of a project generated before 9.5.1', () => {
      const oldKeyStoreFile = 'src/main/resources/config/tls/keystore.p12';

      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, jhipsterVersion: '9.5.0' })
          .withFiles({ [oldKeyStoreFile]: 'existing' })
          .commitFiles()
          .withOptions({ fakeKeytool: false });
      });

      it('should move it to the new name', () => {
        runResult.assertFileContent(keyStoreFile, /^existing$/);
        runResult.assertNoFile(oldKeyStoreFile);
      });
    });
  });

  describe('with jwt', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ authenticationType: 'jwt' })
        .withMockedSource({ except: ['addTestSpringFactory'] })
        .withMockedJHipsterGenerators({ filter: filterBasicServerGenerators });
    });

    it('should match generated files snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should use the supported prometheus registry dependency', () => {
      const javaDefinitions = runResult.sourceCallsArg.addJavaDefinitions.flat();
      const dependencies = javaDefinitions.flatMap(definition => {
        if (definition && typeof definition === 'object' && 'dependencies' in definition && Array.isArray(definition.dependencies)) {
          return definition.dependencies;
        }
        return [];
      });

      expect(dependencies).toEqual(
        expect.arrayContaining([expect.objectContaining({ groupId: 'io.micrometer', artifactId: 'micrometer-registry-prometheus' })]),
      );
      expect(dependencies).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ groupId: 'io.micrometer', artifactId: 'micrometer-registry-prometheus-simpleclient' }),
        ]),
      );
    });

    it('should match application snapshot', () => {
      expect(runResult.application).toMatchSnapshot({
        user: expect.any(Object),
        authority: expect.any(Object),
        userManagement: expect.any(Object),
        jhipsterPackageJson: expect.any(Object),
        jwtSecretKey: expect.any(String),
        springBootDependencies: expect.any(Object),
        dockerComposeFiles: expect.any(Object),
        addLanguageCallbacks: expect.any(Array),
        initialUsers: expect.any(Array),
        supportedLanguages: expect.any(Array),
      });
    });
  });

  describe('with reproducibleSecrets', () => {
    for (const [authenticationType, key, createKey] of [
      ['jwt', 'jwtSecretKey', (seed: number) => createReproducibleBase64Secret(seed, 'jwtSecretKey', 64)],
      ['session', 'rememberMeKey', (seed: number) => createReproducibleSecret(seed, 'rememberMeKey')],
    ] as const) {
      describe(`with ${authenticationType} authentication`, () => {
        before(async () => {
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig({ authenticationType })
            .withOptions({ reproducibleSecrets: true })
            .withMockedSource({ except: ['addTestSpringFactory'] })
            .withMockedJHipsterGenerators({ filter: filterBasicServerGenerators });
        });

        it(`derives the ${key} from the creation timestamp`, () => {
          const { creationTimestamp } = runResult.application!;
          expect(runResult.application![key]).toBe(createKey(creationTimestamp));
        });
      });
    }
  });

  describe('with oauth2', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ authenticationType: 'oauth2' })
        .withMockedSource({ except: ['addTestSpringFactory'] })
        .withMockedJHipsterGenerators({ filter: filterBasicServerGenerators });
    });

    it('should match generated files snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should match application snapshot', () => {
      expect(runResult.application).toMatchSnapshot({
        jhipsterPackageJson: expect.any(Object),
        springBootDependencies: expect.any(Object),
        dockerComposeFiles: expect.any(Object),
        addLanguageCallbacks: expect.any(Array),
        initialUsers: expect.any(Array),
        supportedLanguages: expect.any(Array),
      });
    });
  });

  describe('with a mapstruct expression containing escaped quotes (#24910)', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'StreamRights',
          changelogDate: '20160926101213',
          dto: 'mapstruct',
          fields: [
            { fieldName: 'name', fieldType: 'String' },
            {
              fieldName: 'details',
              fieldType: 'String',
              // The expression is written as a java string literal, like the JDL `@MapstructExpression("java(\\" | \\")")`.
              options: { mapstructExpression: 'java(s.getId() + \\" | \\" + s.getName())' },
            },
            // Bare quotes and doubly escaped quotes (a `jhipster info` copy) are escaped once.
            { fieldName: 'bare', fieldType: 'String', options: { mapstructExpression: 'java(s.getId() + " | " + s.getName())' } },
            {
              fieldName: 'doubled',
              fieldType: 'String',
              options: { mapstructExpression: 'java(s.getId() + \\\\" | \\\\" + s.getName())' },
            },
            // A backslash, as a JDL gives it, and as the entity file of a JDL imported before the JDL unescaped its strings.
            { fieldName: 'split', fieldType: 'String', options: { mapstructExpression: 'java(s.getName().split("\\\\.")[0])' } },
            {
              fieldName: 'splitEscaped',
              fieldType: 'String',
              options: { mapstructExpression: 'java(s.getName().split(\\"\\\\\\\\.\\")[0])' },
            },
          ],
        },
      ]);
    });

    it('should escape every quote and backslash of the expressions exactly once', () => {
      const mapper = `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/mapper/StreamRightsMapper.java`;
      runResult.assertFileContent(mapper, 'target = "details", expression = "java(s.getId() + \\" | \\" + s.getName())"');
      runResult.assertFileContent(mapper, 'target = "bare", expression = "java(s.getId() + \\" | \\" + s.getName())"');
      runResult.assertFileContent(mapper, 'target = "doubled", expression = "java(s.getId() + \\" | \\" + s.getName())"');
      runResult.assertFileContent(mapper, 'target = "split", expression = "java(s.getName().split(\\"\\\\\\\\.\\")[0])"');
      runResult.assertFileContent(mapper, 'target = "splitEscaped", expression = "java(s.getName().split(\\"\\\\\\\\.\\")[0])"');
    });
  });

  describe('with String ids of several validations', () => {
    const idOf = (name: string, field: Record<string, any>) => ({
      name,
      changelogDate: '20160926101210',
      fields: [{ fieldName: 'code', fieldType: 'String', options: { id: true }, ...field }],
    });
    const testIdOf = (name: string) => {
      const [{ sbTestIdGenerator, sbTestIdValues }] = (runResult.entities![name] as SpringBootEntity).primaryKey!.fields;
      return { sbTestIdGenerator, values: sbTestIdValues?.map(value => JSON.parse(value) as string) };
    };

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        idOf('Free', { fieldValidateRules: ['required'] }),
        idOf('Wide', { fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: '36' }),
        idOf('ShortId', {
          fieldValidateRules: ['minlength', 'maxlength'],
          fieldValidateRulesMinlength: '2',
          fieldValidateRulesMaxlength: '3',
        }),
        idOf('LongId', {
          fieldValidateRules: ['minlength', 'maxlength'],
          fieldValidateRulesMinlength: '40',
          fieldValidateRulesMaxlength: '60',
        }),
        idOf('Dotted', { fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`^[A-Z]{2}\.[0-9]{3}$` }),
        idOf('Spaced', { fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^[A-Z]{2} [0-9]{3}$' }),
        idOf('Plate', { fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^[A-Z]{3}[0-9]{4}$' }),
      ]);
    });

    it('should give a UUID to the ones accepting it', () => {
      for (const name of ['Free', 'Wide']) {
        expect(testIdOf(name)).toEqual({ sbTestIdGenerator: 'UUID.randomUUID().toString()', values: undefined });
      }
    });

    it('should give the other ones different values their validations accept', () => {
      for (const [name, accepted] of [
        ['ShortId', /^[\w-]{2,3}$/],
        ['LongId', /^[\w-]{40,60}$/],
        ['Dotted', /^[A-Z]{2}\.[0-9]{3}$/],
        ['Spaced', /^[A-Z]{2} [0-9]{3}$/],
        ['Plate', /^[A-Z]{3}[0-9]{4}$/],
      ] as const) {
        const { sbTestIdGenerator, values = [] } = testIdOf(name);
        expect(sbTestIdGenerator).toBe('nextCode()');
        expect(values.length).toBeGreaterThan(5);
        expect(new Set(values).size).toBe(values.length);
        expect(values.filter(value => !accepted.test(value))).toEqual([]);
      }
    });
  });

  describe('with relationships to an entity with a derived primary key', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        { name: 'Owner', changelogDate: '20160926101214', dto: 'mapstruct', fields: [{ fieldName: 'name', fieldType: 'String' }] },
        {
          name: 'Profile',
          changelogDate: '20160926101215',
          dto: 'mapstruct',
          fields: [{ fieldName: 'bio', fieldType: 'String' }],
          relationships: [{ relationshipName: 'owner', otherEntityName: 'Owner', relationshipType: 'one-to-one', options: { id: true } }],
        },
        {
          name: 'Post',
          changelogDate: '20160926101216',
          dto: 'mapstruct',
          fields: [{ fieldName: 'title', fieldType: 'String' }],
          relationships: [
            { relationshipName: 'author', otherEntityName: 'Profile', relationshipType: 'many-to-one' },
            { relationshipName: 'reviewer', otherEntityName: 'Profile', relationshipType: 'many-to-many' },
          ],
        },
      ]);
    });

    it('should map the derived primary key of the related entity once', () => {
      // Each relationship gets its own copy of a derived primary key field.
      const mapper = runResult.fs.read(`${runResult.cwd}/${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/mapper/PostMapper.java`);
      expect(mapper.match(/ProfileDTO toDtoProfileId\(/g)).toHaveLength(1);
      expect(mapper.match(/Set<ProfileDTO> toDtoProfileIdSet\(/g)).toHaveLength(1);
    });
  });

  describe('with required relationships', () => {
    const relationshipTo = (otherEntityName: string, relationshipType: string, rules: Record<string, string> = {}) => ({
      otherEntityName,
      relationshipName: otherEntityName,
      relationshipType,
      relationshipSide: 'left',
      ...rules,
    });
    const required = { relationshipValidateRules: 'required' };

    for (const { databaseType, annotations } of [
      { databaseType: 'mongodb', annotations: { book: '@NotNull', tag: '@NotEmpty', shelf: undefined, cover: undefined } },
      { databaseType: 'sql', annotations: { book: undefined, tag: undefined, shelf: undefined, cover: undefined } },
    ]) {
      it(`should prepare their validation with ${databaseType}`, async () => {
        await helpers.runJHipster(generator).withJHipsterConfig(
          { skipClient: true, databaseType } as any,
          [
            {
              name: 'Loan',
              relationships: [
                relationshipTo('book', 'many-to-one', required),
                relationshipTo('tag', 'many-to-many', required),
                relationshipTo('shelf', 'many-to-one'),
                relationshipTo('cover', 'one-to-one', required),
              ],
            },
            { name: 'Book' },
            { name: 'Tag' },
            { name: 'Shelf' },
            { name: 'Cover', embedded: databaseType === 'mongodb', fields: [{ fieldName: 'color', fieldType: 'String' }] },
          ] as any,
        );

        const { relationships } = runResult.entities!.Loan as SpringBootEntity;
        expect(Object.fromEntries(relationships.map(rel => [rel.relationshipName, rel.relationshipValidationAnnotation]))).toEqual(
          annotations,
        );
      });
    }
  });

  describe('with a required primary key copied by other entities', () => {
    before(async () => {
      const copyOf = (otherEntityName: string) => [
        { relationshipName: 'source', otherEntityName, relationshipType: 'one-to-one', options: { id: true } },
      ];
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Vehicle',
          changelogDate: '20160926101217',
          fields: [
            {
              fieldName: 'plate',
              fieldType: 'String',
              options: { id: true },
              fieldValidateRules: ['required', 'maxlength'],
              fieldValidateRulesMaxlength: '40',
            },
          ],
        },
        { name: 'VehicleDetail', changelogDate: '20160926101218', relationships: copyOf('Vehicle') },
        { name: 'VehicleNote', changelogDate: '20160926101219', relationships: copyOf('VehicleDetail') },
      ] as any);
    });

    const validatorsOf = (name: string) =>
      (runResult.entities![name] as SpringBootEntity).fields
        .filter(field => field.id)
        .map(field => field.javaFieldValidatorsPartial!.trim().split(/\n\s*/));

    it('should require it only where the caller gives it', () => {
      expect(validatorsOf('Vehicle')).toEqual([['@NotNull', '@Size(max = 40)']]);
      expect(validatorsOf('VehicleDetail')).toEqual([['@Size(max = 40)']]);
      expect(validatorsOf('VehicleNote')).toEqual([['@Size(max = 40)']]);
    });
  });

  describe('with eager load relationship and no pagination', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        { name: 'Parent', changelogDate: '20160926101210', fields: [{ fieldName: 'name', fieldType: 'String' }] },
        {
          name: 'ServicedChild',
          changelogDate: '20160926101212',
          service: 'serviceImpl',
          fields: [{ fieldName: 'name', fieldType: 'String' }],
          relationships: [
            { relationshipName: 'parent', otherEntityName: 'Parent', relationshipType: 'many-to-one', otherEntityField: 'name' },
          ],
        },
        {
          name: 'Child',
          changelogDate: '20160926101211',
          fields: [{ fieldName: 'name', fieldType: 'String' }],
          relationships: [
            { relationshipName: 'parent', otherEntityName: 'Parent', relationshipType: 'many-to-one', otherEntityField: 'name' },
          ],
        },
      ]);
    });

    it('should eagerly load the relationships from the repository', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/web/rest/ChildResource.java`,
        `        if (eagerload) {
            return childRepository.findAllWithEagerRelationships();
        } else {
            return childRepository.findAll();
        }`,
      );
    });

    it('should eagerly load the relationships from the service', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/web/rest/ServicedChildResource.java`,
        `        if (eagerload) {
            return servicedChildService.findAllWithEagerRelationships();
        } else {
            return servicedChildService.findAll();
        }`,
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/ServicedChildService.java`,
        'List<ServicedChild> findAllWithEagerRelationships();',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/impl/ServicedChildServiceImpl.java`,
        `    public List<ServicedChild> findAllWithEagerRelationships() {
        return servicedChildRepository.findAllWithEagerRelationships();
    }`,
      );
    });
  });

  for (const reactive of [false, true]) {
    describe(`with ${reactive ? 'reactive ' : ''}entities in different packages`, () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, reactive }, [
          {
            name: 'Parent',
            entityPackage: 'parent',
            changelogDate: '20160926101210',
            fields: [{ fieldName: 'name', fieldType: 'String' }],
          },
          {
            name: 'Child',
            entityPackage: 'child',
            changelogDate: '20160926101211',
            jpaMetamodelFiltering: true,
            fields: [{ fieldName: 'name', fieldType: 'String' }],
            relationships: [
              {
                relationshipName: 'parent',
                otherEntityName: 'Parent',
                relationshipType: 'many-to-one',
                relationshipValidateRules: 'required',
              },
              { relationshipName: 'user', otherEntityName: 'User', relationshipType: 'many-to-one' },
            ],
          },
        ]);
      });

      it('should import the related entities from their own packages in the integration test', () => {
        const childResourceIT = 'src/test/java/com/mycompany/myapp/child/web/rest/ChildResourceIT.java';
        runResult.assertFileContent(childResourceIT, 'import com.mycompany.myapp.parent.domain.Parent;');
        runResult.assertFileContent(childResourceIT, 'import com.mycompany.myapp.parent.web.rest.ParentResourceIT;');
        runResult.assertFileContent(childResourceIT, 'import com.mycompany.myapp.domain.User;');
        runResult.assertFileContent(childResourceIT, 'import com.mycompany.myapp.web.rest.UserResourceIT;');
        runResult.assertNoFileContent(childResourceIT, 'import com.mycompany.myapp.child.domain.Parent;');
        runResult.assertNoFileContent(childResourceIT, 'import com.mycompany.myapp.child.domain.User;');
        if (reactive) {
          runResult.assertFileContent(childResourceIT, 'import com.mycompany.myapp.parent.repository.ParentRepository;');
          runResult.assertNoFileContent(childResourceIT, 'import com.mycompany.myapp.child.repository.ParentRepository;');
        }
      });

      it('should make the integration tests referenced from another package public', () => {
        runResult.assertFileContent(
          'src/test/java/com/mycompany/myapp/parent/web/rest/ParentResourceIT.java',
          'public class ParentResourceIT',
        );
        runResult.assertFileContent('src/test/java/com/mycompany/myapp/web/rest/UserResourceIT.java', 'public class UserResourceIT');
        runResult.assertNoFileContent(
          'src/test/java/com/mycompany/myapp/child/web/rest/ChildResourceIT.java',
          'public class ChildResourceIT',
        );
      });
    });
  }

  for (const reactive of [false, true]) {
    describe(`with ${reactive ? 'reactive ' : ''}filtering and a relationship to the same entity`, () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, reactive }, [
          {
            name: 'Node',
            changelogDate: '20160926101210',
            jpaMetamodelFiltering: true,
            fields: [{ fieldName: 'name', fieldType: 'String' }],
            relationships: [{ relationshipName: 'parent', otherEntityName: 'Node', relationshipType: 'many-to-one' }],
          },
        ]);
      });

      it('should import the entity only once in the integration test', () => {
        const nodeResourceIT = 'src/test/java/com/mycompany/myapp/web/rest/NodeResourceIT.java';
        runResult.assertFileContent(nodeResourceIT, 'import com.mycompany.myapp.domain.Node;');
        runResult.assertNoFileContent(
          nodeResourceIT,
          /import com\.mycompany\.myapp\.domain\.Node;[\s\S]*import com\.mycompany\.myapp\.domain\.Node;/,
        );
      });
    });
  }

  for (const reactive of [false, true]) {
    describe(`with ${reactive ? 'reactive ' : ''}filtering and non-adjacent fields sharing a custom filter`, () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedSource({ except: ['addTestSpringFactory'] })
          .withMockedJHipsterGenerators({ filter: filterBasicServerGenerators })
          .withJHipsterConfig({ skipClient: true, reactive }, [
            {
              name: 'Shop',
              changelogDate: '20160926101210',
              jpaMetamodelFiltering: true,
              fields: [
                { fieldName: 'status', fieldType: 'ShopStatus', fieldValues: 'OPEN,CLOSED' },
                { fieldName: 'opensAt', fieldType: 'LocalTime' },
                { fieldName: 'kind', fieldType: 'ShopKind', fieldValues: 'RETAIL,ONLINE' },
                { fieldName: 'previousStatus', fieldType: 'ShopStatus', fieldValues: 'OPEN,CLOSED' },
                { fieldName: 'closesAt', fieldType: 'LocalTime' },
              ],
            },
          ]);
      });

      it('should prepare one custom filter per type', () => {
        const types = (runResult.entities!.Shop as SpringBootEntity).entityJavaCustomFilters.map(({ type }) => type);
        expect(types).toEqual([...new Set(types)]);
      });
    });
  }

  describe('source api', () => {
    describe('editJavaFile with springBeans', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true })
          .withTask(
            'postWriting',
            asPostWritingTask(function ({ source }) {
              source.addApplicationPropertiesClass!({
                propertyType: 'SomeNestedProperties',
                classStructure: { enabled: ['Boolean', 'true'], tag: 'String' },
              });
            }),
          );
      });

      it('should match file content snapshot', () => {
        expect(runResult.getSnapshot('**/ApplicationProperties.java')).toMatchSnapshot();
      });
    });

    describe('addApplicationYamlDocument', () => {
      const content = `spring:\n  application:\n    name: myApp`;

      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true })
          .withTask(
            PRIORITY_NAMES.POST_WRITING,
            asPostWritingTask(function ({ source }) {
              source.addApplicationYamlDocument!(content);
            }),
          );
      });

      it('should inject content', () => {
        runResult.assertFileContent('src/main/resources/config/application.yml', `---\n${content}`);
      });
    });
  });

  describe('prompts', () => {
    describe('oauth2 and sql database should ask for syncUserWithIdp', () => {
      before(async () => {
        await helpers.runJHipster().withAnswers({ authenticationType: 'oauth2', databaseType: 'sql' }).withSkipWritingPriorities();
      });

      it('should match order', () => {
        expect(runResult.askedQuestions.map(({ name }) => name)).toContain('syncUserWithIdp');
      });
    });

    describe('oauth2 and no database should not ask for syncUserWithIdp', () => {
      before(async () => {
        await helpers.runJHipster().withAnswers({ authenticationType: 'oauth2', databaseType: 'no' }).withSkipWritingPriorities();
      });

      it('should match order', () => {
        expect(runResult.askedQuestions.map(({ name }) => name)).not.toContain('syncUserWithIdp');
      });
    });
  });

  describe('with a composite primary key', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'OrderLine',
          changelogDate: '20160926101210',
          fields: [
            { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
            { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            { fieldName: 'productCode', fieldType: 'String' },
          ],
        },
      ]);
    });

    it('should match generated files snapshot', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should sort by the columns of the composite primary key', () => {
      runResult.assertFileContent(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/web/rest/SortValidator.java`, 'EmbeddedId');
    });
  });

  describe('with relationships to entities some of their readers cannot read', () => {
    type Options = { entityAuthority?: string; entityReadAuthority?: string; dto?: string };
    const generate = async (
      { dto, ...annotations }: Options,
      { relationshipType = 'many-to-one', otherEntityField = 'name' }: { relationshipType?: string; otherEntityField?: string } = {},
    ) => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
        {
          name: 'Visit',
          changelogDate: '20160926101210',
          annotations,
          dto,
          fields: [{ fieldName: 'note', fieldType: 'String' }],
          relationships: [
            {
              relationshipName: 'patient',
              otherEntityName: 'Patient',
              otherEntityField,
              relationshipType,
              otherEntityRelationshipName: 'visit',
              relationshipSide: 'left',
            },
          ],
        },
        {
          name: 'Patient',
          changelogDate: '20160926101211',
          annotations: { entityAuthority: 'ROLE_ADMIN' },
          dto,
          fields: [
            { fieldName: 'name', fieldType: 'String' },
            { fieldName: 'history', fieldType: 'String' },
          ],
        },
      ] as any);
      const warnings: string[] = (runResult.env.adapter.log as any).warn.mock.calls
        .map(({ arguments: [message] }: { arguments: [string] }) => message)
        .filter((message: string) => message.includes('@EntityReadAuthority'));
      const visit = runResult.entities?.Visit as SpringBootEntity;
      const patient = visit.relationships.find(({ relationshipName }) => relationshipName === 'patient');
      return { warnings, returnedProperties: patient?.relatedEntityJsonProperties };
    };
    const readByUsers = { entityAuthority: 'ROLE_ADMIN', entityReadAuthority: 'ROLE_USER' };

    it('should only return what the relationship shows to the reading authorities the entity declares', async () => {
      expect(await generate(readByUsers)).toEqual({
        returnedProperties: ['id', 'name'],
        warnings: [
          'Entity Visit returns only the id and the name of its patient relationship to ROLE_USER, who cannot read the entity Patient. To let them read it, add them to the @EntityReadAuthority of Patient; not to return it, restrict who reads Visit or remove the relationship.',
        ],
      });
    });

    it('should only return the id of a relationship showing no other field', async () => {
      expect(await generate(readByUsers, { otherEntityField: 'id' })).toEqual({
        returnedProperties: ['id'],
        warnings: [expect.stringContaining('returns only the id of its patient relationship')],
      });
    });

    it('should do it for a many-to-many relationship', async () => {
      expect(await generate(readByUsers, { relationshipType: 'many-to-many' })).toEqual({
        returnedProperties: ['id', 'name'],
        warnings: [expect.stringContaining('returns only the id and the name of its patient relationship')],
      });
    });

    it('should not warn of a collection the other entity saves', async () => {
      expect(await generate(readByUsers, { relationshipType: 'one-to-many' })).toEqual({
        returnedProperties: ['id', 'name'],
        warnings: [],
      });
    });

    it('should only warn when the entity declares no reading authority', async () => {
      expect(await generate({})).toEqual({
        returnedProperties: undefined,
        warnings: [expect.stringContaining('returns all of its patient relationship to ROLE_USER')],
      });
    });

    it('should tell what a dto returns', async () => {
      expect(await generate({ dto: 'mapstruct' })).toEqual({
        returnedProperties: undefined,
        warnings: [expect.stringContaining('returns only the id and the name of its patient relationship to ROLE_USER')],
      });
    });

    it('should not change the relationships every reader can read', async () => {
      expect(await generate({ entityAuthority: 'ROLE_ADMIN' })).toEqual({ returnedProperties: undefined, warnings: [] });
    });
  });

  describe('with a gateway and a microservice entity with a composite primary key', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ applicationType: 'gateway', reactive: true, skipClient: true }, [
        {
          name: 'OrderLine',
          changelogDate: '20160926101210',
          microserviceName: 'sales',
          fields: [
            { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
            { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
          ],
        },
      ]);
    });

    it('should not generate the server of the entity', () => {
      runResult.assertNoFile('src/main/java/com/mycompany/myapp/domain/OrderLineId.java');
    });

    it('should not sort by the composite primary key of the entity', () => {
      runResult.assertNoFileContent(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/web/rest/SortValidator.java`, 'EmbeddedId');
    });
  });

  describe('with an unsupported composite primary key', () => {
    it('should reject a MapStruct dto', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            dto: 'mapstruct',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported with MapStruct DTOs yet (entity OrderLine).');
    });

    it('should reject an unsupported id field type', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'BigDecimal', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow(
        'Composite primary key field type(s) "BigDecimal" (lineNumber) of entity OrderLine are not supported yet. Supported types are: String, Integer, Long, UUID.',
      );
    });

    it('should reject a relationship to an entity with a composite primary key', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
          {
            name: 'Shipment',
            changelogDate: '20160926101211',
            relationships: [{ relationshipName: 'orderLine', otherEntityName: 'OrderLine', relationshipType: 'many-to-one' }],
          },
        ]),
      ).rejects.toThrow('Relationships to entities with a composite primary key are not supported yet (Shipment -> OrderLine).');
    });

    it('should reject a database other than sql', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, databaseType: 'mongodb' }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported with the "mongodb" database yet (entity OrderLine).');
    });

    it('should reject JPA metamodel filtering', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            service: 'serviceClass',
            jpaMetamodelFiltering: true,
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported with JPA metamodel filtering yet (entity OrderLine).');
    });

    it('should reject a search engine', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, searchEngine: 'elasticsearch' }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported with a search engine yet (entity OrderLine).');
    });

    it('should reject an @Id relationship', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          { name: 'Order', changelogDate: '20160926101209' },
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
            relationships: [{ relationshipName: 'order', otherEntityName: 'Order', relationshipType: 'one-to-one', options: { id: true } }],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported with @Id relationships yet (entity OrderLine).');
    });

    it('should reject a relationship between microservice entities to one with a composite primary key in a gateway', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ applicationType: 'gateway', reactive: true, skipClient: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            microserviceName: 'sales',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
          {
            name: 'Shipment',
            changelogDate: '20160926101211',
            microserviceName: 'sales',
            relationships: [{ relationshipName: 'orderLine', otherEntityName: 'OrderLine', relationshipType: 'many-to-one' }],
          },
        ]),
      ).rejects.toThrow('Relationships to entities with a composite primary key are not supported yet (Shipment -> OrderLine).');
    });

    it('should reject a reactive application', async () => {
      await expect(
        helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, reactive: true }, [
          {
            name: 'OrderLine',
            changelogDate: '20160926101210',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
              { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
            ],
          },
        ]),
      ).rejects.toThrow('Composite primary keys are not supported by reactive applications yet (entity OrderLine).');
    });
  });

  describe('with filtering entities', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedSource({ except: ['addTestSpringFactory'] })
        .withMockedJHipsterGenerators({ filter: filterBasicServerGenerators })
        .withJHipsterConfig({ skipClient: true }, [
          { name: 'Foo', changelogDate: '20160926101210', jpaMetamodelFiltering: true, fields: [] },
          { name: 'Bar', changelogDate: '20160926101211', dto: 'mapstruct', fields: [] },
        ]);
    });

    it('should give an entity filtering without service a service class, without writing it to its config', () => {
      runResult.assertFile(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/FooService.java`);
      runResult.assertFile(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/FooQueryService.java`);
      runResult.assertNoJsonFileContent('.jhipster/Foo.json', { service: 'serviceClass' });
    });

    it('should not give an entity with a dto a service', () => {
      runResult.assertNoFile(`${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/service/BarService.java`);
    });
  });

  for (const [buildTool, command] of [
    ['maven', './mvnw -Pprod clean verify sonar:sonar'],
    ['gradle', './gradlew -Pprod clean check jacocoTestReport sonar'],
  ] as const) {
    describe(`README with ${buildTool}`, () => {
      before(async () => {
        await helpers.runJHipster('app').withJHipsterConfig({ buildTool, skipClient: true });
      });

      it('should run the Sonar analysis with a token', () => {
        runResult.assertFileContent('README.md', 'export SONAR_TOKEN=<your-token>');
        runResult.assertFileContent('README.md', `${command}\n`);
        runResult.assertNoFileContent('README.md', 'sonar.password');
      });
    });
  }

  for (const serviceDiscoveryType of ['no', 'consul'] as const) {
    describe(`gradle with ${serviceDiscoveryType} service discovery`, () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ buildTool: 'gradle', serviceDiscoveryType, skipClient: true });
      });

      it('should replace the placeholders in every configuration file - snapshot', () => {
        expect(runResult.getSnapshot('**/gradle/profile_*.gradle')).toMatchSnapshot();
      });
    });
  }
});
