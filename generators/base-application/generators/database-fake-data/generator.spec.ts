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
import { before, describe, exnode, expect, it } from 'expect-node';
import { basename, resolve } from 'node:path';

import { generateEntitySamples } from '../../support/entity-samples.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

const entities: any[] = [
  {
    name: 'Country',
    changelogDate: '20200101000100',
    // Two values of a required unique field: two rows.
    fields: [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }],
    relationships: [],
  },
  {
    name: 'Capital',
    changelogDate: '20200101000200',
    fields: [
      { fieldName: 'name', fieldType: 'String' },
      { fieldName: 'note', fieldType: 'String', transient: true },
    ],
    relationships: [
      {
        relationshipName: 'country',
        otherEntityName: 'country',
        relationshipType: 'one-to-one',
        relationshipSide: 'left',
        relationshipValidateRules: 'required',
      },
    ],
  },
  {
    name: 'City',
    changelogDate: '20200101000300',
    fields: [{ fieldName: 'name', fieldType: 'String' }],
    relationships: [
      {
        relationshipName: 'country',
        otherEntityName: 'country',
        relationshipType: 'many-to-one',
        relationshipSide: 'left',
        relationshipValidateRules: 'required',
      },
      { relationshipName: 'cities', otherEntityName: 'city', relationshipType: 'one-to-many', relationshipSide: 'left' },
      { relationshipName: 'twinCountry', otherEntityName: 'country', relationshipType: 'one-to-one', relationshipSide: 'left' },
    ],
  },
];

const entity = (name: string) => result.entities![name] as Record<string, any>;
const relationship = (entityName: string, relationshipName: string) =>
  entity(entityName).relationships.find((relationship: any) => relationship.relationshipName === relationshipName);

const fields = [{ fieldName: 'name', fieldType: 'String' }];
/** A required relationship to another entity, named after it. */
const requiredReference = (otherEntityName: string, options = {}) => ({
  relationshipName: otherEntityName,
  otherEntityName,
  relationshipType: 'many-to-one',
  relationshipSide: 'left',
  relationshipValidateRules: 'required',
  ...options,
});

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);

  describe('with entities', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, entities);
    });

    it('generates the rows from the seed of each entity, the numeric id the number of the row', () => {
      const city = entity('City');
      const nameField = city.fields.find((field: any) => field.fieldName === 'name');
      const [samples] = generateEntitySamples(city as any, {
        seed: 'jhipster-City-fake-data',
        batches: [{ fields: [nameField], count: 30 }],
      });
      expect(city.databaseFakeData).toEqual(samples.map((sample, row) => ({ id: row + 1, ...sample })));
    });

    it('leaves the transient fields out of the rows', () => {
      expect(Object.keys(entity('Capital').databaseFakeData[0])).toEqual(['id', 'name']);
    });

    it('generates the rows a required unique field has values for', () => {
      expect(entity('Country').databaseFakeData).toHaveLength(2);
      expect(entity('Country').databaseFakeDataCount).toBe(2);
    });

    it('loads the rows a required unique relationship has rows to reference', () => {
      expect(entity('Capital').databaseFakeData).toHaveLength(30);
      expect(entity('Capital').databaseFakeDataCount).toBe(2);
    });

    it('references the same row of a unique relationship', () => {
      expect(relationship('Capital', 'country').databaseFakeDataRows).toEqual([0, 1]);
    });

    it('references the same row of a unique relationship past the rows of the other entity', () => {
      expect(relationship('City', 'twinCountry').databaseFakeDataRows).toEqual(Array.from({ length: 30 }, (_, row) => row));
    });

    it('references the same row, or a random one past the rows of the other entity', () => {
      const rows: number[] = relationship('City', 'country').databaseFakeDataRows;
      expect(rows).toHaveLength(30);
      expect(rows.slice(0, 2)).toEqual([0, 1]);
      expect(rows.every(row => row === 0 || row === 1)).toBe(true);
      expect(new Set(rows.slice(2)).size).toBe(2);
    });

    it('draws no rows for a collection', () => {
      expect(relationship('City', 'cities').databaseFakeDataRows).toBeUndefined();
    });

    it('gives the built-in user the rows of the users the application creates', () => {
      expect(entity('User').databaseFakeData).toEqual([{ id: 1 }, { id: 2 }]);
    });
  });

  describe('with initial users', () => {
    for (const logins of [[], ['admin'], ['admin', 'user', 'jane']]) {
      it(`gives the built-in user ${logins.length} rows`, async () => {
        await helpers
          .runJHipster(generator)
          .withSharedApplication({ initialUsers: logins.map(login => ({ login })) } as any)
          .withJHipsterConfig({}, entities);
        expect(entity('User').databaseFakeData).toEqual(logins.map((_login, row) => ({ id: row + 1 })));
        expect(entity('User').databaseFakeDataCount).toBe(logins.length);
      });
    }
  });

  describe('with a required reference to an entity without rows', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withSharedApplication({ initialUsers: [] } as any)
        .withJHipsterConfig({}, [
          { name: 'Part', changelogDate: '20200101000100', fields, relationships: [requiredReference('member')] },
          { name: 'Member', changelogDate: '20200101000200', fields, relationships: [requiredReference('user')] },
          {
            name: 'Note',
            changelogDate: '20200101000300',
            fields,
            relationships: [requiredReference('member', { relationshipValidateRules: undefined })],
          },
          { name: 'Node', changelogDate: '20200101000400', fields, relationships: [requiredReference('node')] },
        ] as any[]);
    });

    it('loads none, nor in the entities requiring it', () => {
      expect(entity('Member').databaseFakeDataCount).toBe(0);
      expect(entity('Part').databaseFakeDataCount).toBe(0);
      expect(relationship('Part', 'member').databaseFakeDataRows).toEqual([]);
    });

    it('loads the rows of an optional reference, and of a reference to the entity itself', () => {
      expect(entity('Note').databaseFakeDataCount).toBe(30);
      expect(entity('Node').databaseFakeDataCount).toBe(30);
    });
  });

  describe('with a chain of required references', () => {
    const counts = async (attorney: Record<string, unknown> = {}, userRelationship = 'one-to-one', config = {}) => {
      await helpers.runJHipster(generator).withJHipsterConfig(config, [
        {
          name: 'Attorney',
          changelogDate: '20200101000100',
          fields,
          relationships: [requiredReference('user', { relationshipType: userRelationship })],
          ...attorney,
        },
        { name: 'Hearing', changelogDate: '20200101000200', fields, relationships: [requiredReference('attorney')] },
        { name: 'Minute', changelogDate: '20200101000300', fields, relationships: [requiredReference('hearing')] },
      ] as any[]);
      return ['Attorney', 'Hearing', 'Minute'].map(name => entity(name).databaseFakeDataCount);
    };

    it('counts the rows of the built-in user, loaded without a changelog of its own', async () => {
      expect(await counts()).toEqual([2, 30, 30]);
      expect(await counts({}, 'many-to-one')).toEqual([30, 30, 30]);
    });

    it('counts none without the users of the application', async () => {
      expect(await counts({}, 'one-to-one', { authenticationType: 'oauth2', syncUserWithIdp: true })).toEqual([0, 0, 0]);
    });

    for (const option of ['skipDbChangelog', 'skipFakeData']) {
      it(`counts none of an entity with ${option}, nor of the ones requiring it`, async () => {
        expect(await counts({ [option]: true, relationships: [] })).toEqual([0, 0, 0]);
      });
    }
  });

  describe('with UUID ids', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ pkType: 'UUID' }, entities);
    });

    it('keeps the ids of the users the application creates, data of every environment', () => {
      expect(entity('User').databaseFakeData).toEqual([
        { id: '4717f667-3762-449b-9db7-14a94e6bcc76' },
        { id: '7a96a786-3dce-4b4c-827a-bb8a8ec5a536' },
      ]);
    });
  });

  describe('with numberOfRows', () => {
    let fakeDataGenerator: Generator;
    let warn: ReturnType<typeof exnode.spyOn>;

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, entities)
        .onGenerator(generator => {
          fakeDataGenerator = generator as Generator;
          fakeDataGenerator.numberOfRows = 5;
          warn = exnode.spyOn(generator.log, 'warn');
        });
    });

    it('generates that number of rows, set before they are drawn without a warning', () => {
      expect(entity('City').databaseFakeData).toHaveLength(5);
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('number of fake data rows'));
    });

    it('warns when set after the rows are drawn', () => {
      fakeDataGenerator.numberOfRows = 10;
      expect(warn).toHaveBeenCalledWith(
        'The number of fake data rows was set to 10 after the rows were drawn, so it changes none of them: set it before the post preparing each entity priority.',
      );
    });
  });

  describe('with many-to-many relationships', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Skill',
          changelogDate: '20200101000100',
          // Two values of a required unique field: two rows.
          fields: [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }],
          relationships: [
            {
              relationshipName: 'process',
              otherEntityName: 'process',
              otherEntityRelationshipName: 'skill',
              relationshipType: 'many-to-many',
              relationshipSide: 'right',
              relationshipValidateRules: 'required',
            },
          ],
        },
        {
          name: 'Process',
          changelogDate: '20200101000200',
          fields: [{ fieldName: 'name', fieldType: 'String' }],
          relationships: [
            {
              relationshipName: 'skill',
              otherEntityName: 'skill',
              otherEntityRelationshipName: 'process',
              relationshipType: 'many-to-many',
              relationshipSide: 'left',
              relationshipValidateRules: 'required',
            },
            { relationshipName: 'optionalSkill', otherEntityName: 'skill', relationshipType: 'many-to-many', relationshipSide: 'left' },
          ],
        },
      ] as any[]);
    });

    it('joins each row to a row of the other entity of a required one', () => {
      const { databaseFakeDataJoinRows, databaseFakeDataRows } = relationship('Process', 'skill');
      expect(databaseFakeDataRows).toBeUndefined();
      expect(databaseFakeDataJoinRows).toHaveLength(30);
      expect(databaseFakeDataJoinRows.slice(0, 2)).toEqual([0, 1]);
      expect(new Set(databaseFakeDataJoinRows)).toEqual(new Set([0, 1]));
    });

    it('joins no rows of an optional one, nor from the side without the join table', () => {
      expect(relationship('Process', 'optionalSkill').databaseFakeDataJoinRows).toBeUndefined();
      expect(relationship('Skill', 'process').databaseFakeDataJoinRows).toBeUndefined();
    });
  });

  describe('with a cycle of required unique relationships', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Husband',
          changelogDate: '20200101000100',
          fields: [{ fieldName: 'name', fieldType: 'String' }],
          relationships: [
            {
              relationshipName: 'wife',
              otherEntityName: 'wife',
              relationshipType: 'one-to-one',
              relationshipSide: 'left',
              relationshipValidateRules: 'required',
            },
          ],
        },
        {
          name: 'Wife',
          changelogDate: '20200101000200',
          // Two values of a required unique field: two rows.
          fields: [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }],
          relationships: [
            {
              relationshipName: 'husband',
              otherEntityName: 'husband',
              relationshipType: 'one-to-one',
              relationshipSide: 'left',
              relationshipValidateRules: 'required',
            },
          ],
        },
      ] as any[]);
    });

    it('limits the rows by the other entities of the cycle', () => {
      expect(entity('Husband').databaseFakeDataCount).toBe(2);
      expect(entity('Wife').databaseFakeDataCount).toBe(2);
    });
  });

  describe('with default values', () => {
    const withoutDefaultValues = [
      { fieldName: 'name', fieldType: 'String' },
      { fieldName: 'price', fieldType: 'Integer' },
      { fieldName: 'opened', fieldType: 'Instant' },
      { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['unique'] },
      { fieldName: 'createdAt', fieldType: 'Instant' },
      { fieldName: 'stock', fieldType: 'Integer' },
    ];
    const defaultValues: Record<string, object> = {
      price: { defaultValue: '1' },
      opened: { defaultValue: '2026-01-01T00:00:00Z' },
      code: { defaultValue: 'NEW' },
      createdAt: { defaultValueComputed: 'now()' },
    };
    const rowsOf = async (fields: object[]): Promise<Record<string, any>[]> => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [{ name: 'Order', changelogDate: '20200101000100', fields, relationships: [] }] as any[]);
      return entity('Order').databaseFakeData;
    };
    let drawnRows: Record<string, any>[];
    let rows: Record<string, any>[];

    before(async () => {
      drawnRows = await rowsOf(withoutDefaultValues);
      rows = await rowsOf(withoutDefaultValues.map(field => ({ ...field, ...defaultValues[field.fieldName] })));
    });

    for (const [fieldName, defaultValue] of [
      ['price', 1],
      ['opened', new Date('2026-01-01T00:00:00Z')],
    ] as const) {
      it(`gives some rows the default value of ${fieldName}, the others the drawn one`, () => {
        const isDefaultValue = (row: Record<string, any>) => String(row[fieldName]) === String(defaultValue);
        const rowsWithDefaultValue = rows.filter(isDefaultValue);
        expect(rowsWithDefaultValue.length).toBeGreaterThan(5);
        expect(rowsWithDefaultValue.length).toBeLessThan(25);
        expect(rowsWithDefaultValue[0][fieldName]).toEqual(defaultValue);
        for (const [index, row] of rows.entries()) {
          if (!isDefaultValue(row)) expect(row[fieldName]).toEqual(drawnRows[index][fieldName]);
        }
      });
    }

    it('gives different rows the default value of each field', () => {
      const rowsWithDefaultValue = (fieldName: string) => rows.map((row, index) => row[fieldName] !== drawnRows[index][fieldName]);
      expect(rowsWithDefaultValue('price')).not.toEqual(rows.map((row, index) => String(row.opened) !== String(drawnRows[index].opened)));
    });

    it('keeps the drawn values of a unique field, of a computed default value and of the other fields', () => {
      for (const fieldName of ['id', 'name', 'code', 'createdAt', 'stock']) {
        expect(rows.map(row => row[fieldName])).toEqual(drawnRows.map(row => row[fieldName]));
      }
    });
  });

  describe('with a field added to an entity', () => {
    const rowsWith = async (...added: Record<string, unknown>[]) => {
      const fields = [{ fieldName: 'name', fieldType: 'String' }, ...added];
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ pkType: 'UUID' }, [{ name: 'Item', changelogDate: '20200101000100', fields, relationships: [] }] as any[]);
      return entity('Item').databaseFakeData as Record<string, any>[];
    };

    it('keeps the ids of the rows', async () => {
      const rows = await rowsWith();
      const rowsWithField = await rowsWith({ fieldName: 'code', fieldType: 'String' });
      expect(rows[1].id).not.toBe(rows[0].id);
      expect(rowsWithField.map(({ id }) => id)).toEqual(rows.map(({ id }) => id));
      expect(rowsWithField[1].code).toBeDefined();
    });
  });

  describe('with a derived id', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        { name: 'Person', changelogDate: '20200101000100', fields: [{ fieldName: 'name', fieldType: 'String' }], relationships: [] },
        {
          name: 'Profile',
          changelogDate: '20200101000200',
          fields: [{ fieldName: 'bio', fieldType: 'String' }],
          relationships: [
            {
              relationshipName: 'person',
              otherEntityName: 'person',
              relationshipType: 'one-to-one',
              relationshipSide: 'left',
              id: true,
            },
          ],
        },
      ] as any[]);
    });

    it('takes the id of the same row of its entity', () => {
      const profile = entity('Profile');
      const person = entity('Person');
      const idFieldName = profile.primaryKey.fields[0].fieldName;
      expect(profile.databaseFakeData.map((row: any) => row[idFieldName])).toEqual(
        person.databaseFakeData.map((row: any) => row[person.primaryKey.fields[0].fieldName]),
      );
    });
  });
});
