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
import { basename, dirname, resolve } from 'node:path';

import Generator from './generator.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(dirname(import.meta.dirname), '../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);

  describe('with defaults options', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withJHipsterConfig();
    });

    it('should write no file of its own - snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should derive the table prefix of JHipster from the prefix', () => {
      expect(result.application!.jhiTablePrefix).toBe('jhi');
    });

    it('should give the port of the production database, postgresql', () => {
      expect(result.application!.prodDatabasePort).toBe(5432);
    });
  });

  describe('with a relational database of another vendor', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withJHipsterConfig({ prodDatabaseType: 'mysql' });
    });

    it('should give the port of the vendor', () => {
      expect(result.application!.prodDatabasePort).toBe(3306);
    });
  });

  describe('with a database that is not relational', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withJHipsterConfig({ databaseType: 'mongodb' });
    });

    it('should give the port of its type', () => {
      expect(result.application!.prodDatabasePort).toBe(27017);
    });
  });

  describe('with entities, without a backend generator', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ databaseType: 'sql' }, [
          { name: 'Customer', changelogDate: '20200101000000', fields: [], relationships: [] },
          {
            name: 'CustomerOrder',
            changelogDate: '20200101000100',
            fields: [{ fieldName: 'orderCode', fieldType: 'String' }],
            relationships: [
              { relationshipName: 'customers', otherEntityName: 'customer', relationshipType: 'many-to-many', relationshipSide: 'left' },
            ],
          },
        ]);
    });

    it('should prepare the table, the columns and the join table of an entity', () => {
      const entity = result.entities!.CustomerOrder as Record<string, any>;
      expect(entity.entityTableName).toBe('customer_order');
      expect(entity.fields.find((field: Record<string, any>) => field.fieldName === 'orderCode').columnName).toBe('order_code');
      expect(entity.relationships[0].joinTable.name).toBe('rel_customer_order__customers');
    });

    it('should validate a string without a max length by the default one', () => {
      const entity = result.entities!.CustomerOrder as Record<string, any>;
      expect(entity.fields.find((field: Record<string, any>) => field.fieldName === 'orderCode')).toMatchObject({
        fieldValidate: true,
        fieldValidateRules: ['maxlength'],
        fieldValidateRulesMaxlength: 255,
        fieldValidationMaxLength: true,
        maxlength: 255,
        defaultMaxlength: true,
      });
    });
  });

  describe('with an @Id relationship', () => {
    const run = (databaseType: 'mongodb' | 'sql', idEntity: 'Person' | 'Profile', types = ['one-to-one', 'one-to-one']) => {
      const entityWith = (name: string, otherEntityName: string, relationshipSide: string, relationshipType: string, date: string) => ({
        name,
        changelogDate: date,
        fields: [],
        relationships: [
          {
            relationshipName: otherEntityName,
            otherEntityName,
            otherEntityRelationshipName: name.toLowerCase(),
            relationshipType,
            relationshipSide,
            ...(name === idEntity ? { options: { id: true } } : {}),
          },
        ],
      });
      return helpers
        .runJHipster(generator)
        .withJHipsterConfig({ databaseType }, [
          entityWith('Profile', 'person', 'left', types[0], '20200101000100'),
          entityWith('Person', 'profile', 'right', types[1], '20200101000200'),
        ] as any[]);
    };

    it('should take the id of the other entity in the owner side', async () => {
      await run('sql', 'Profile');
      expect((result.entities as any).Profile.primaryKey).toMatchObject({ derived: true, relationships: [{ relationshipName: 'person' }] });
    });

    it('should refuse it in the other side, telling the right form', async () => {
      await expect(run('sql', 'Person')).rejects.toThrow(
        'The relationship profile of the entity Person is annotated @Id, and Profile is its owner side: Person has no column to take its id from, and could not be saved. For Profile to share the id of Person, write { Profile{person} to @Id Person }.',
      );
    });

    it('should refuse it in a collection', async () => {
      await expect(run('sql', 'Person', ['many-to-one', 'one-to-many'])).rejects.toThrow('Take @Id out of the relationship.');
    });

    it('should refuse it in a many-to-one, telling the right form', async () => {
      await expect(run('sql', 'Profile', ['many-to-one', 'one-to-many'])).rejects.toThrow(
        'The relationship person of the entity Profile is annotated @Id, and is not a one-to-one: with the id of Person, only one Profile can exist for each Person. Take @Id out of the relationship, or declare it as a OneToOne: { Profile{person} to @Id Person }.',
      );
    });

    it('should refuse it in a many-to-many', async () => {
      await expect(run('sql', 'Profile', ['many-to-many', 'many-to-many'])).rejects.toThrow(
        'only one Profile can exist for each Person. Take @Id out of the relationship.',
      );
    });

    it('should keep a many-to-one with a database that is not relational', async () => {
      await run('mongodb', 'Profile', ['many-to-one', 'one-to-many']);
      expect((result.entities as any).Profile.primaryKey.derived).toBe(true);
    });

    it('should keep it with a database that is not relational', async () => {
      await run('mongodb', 'Person');
      expect((result.entities as any).Person.primaryKey.derived).toBe(true);
    });
  });

  describe('with entities that are not of a relational database', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ databaseType: 'sql' }, [
          {
            name: 'Document',
            changelogDate: '20200101000000',
            databaseType: 'mongodb',
            fields: [{ fieldName: 'title', fieldType: 'String' }],
            relationships: [],
          } as any,
        ]);
    });

    it('should validate a string without a max length by the default one too', () => {
      const [title] = (result.entities!.Document as Record<string, any>).fields.filter(
        (field: Record<string, any>) => field.fieldName === 'title',
      );
      expect(title).toMatchObject({
        fieldValidate: true,
        fieldValidateRules: ['maxlength'],
        fieldValidateRulesMaxlength: 255,
        fieldValidationMaxLength: true,
        maxlength: 255,
        defaultMaxlength: true,
      });
    });
  });

  describe('with the blobs of an entity', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ databaseType: 'sql' }, [
          {
            name: 'Document',
            changelogDate: '20200101000000',
            fields: [
              { fieldName: 'binary', fieldType: 'AnyBlob', fieldValidateRules: ['required'] },
              { fieldName: 'scan', fieldType: 'ImageBlob', options: { fieldNameAsDatabaseColumn: 'scanned' } },
              { fieldName: 'preview', fieldType: 'ImageBlob', options: { transient: true } },
            ],
            relationships: [],
          } as any,
        ]);
    });

    const field = (fieldName: string): Record<string, any> =>
      (result.entities!.Document as Record<string, any>).fields.find((field: Record<string, any>) => field.fieldName === fieldName);

    it('should name the column of a content type after the column of its blob', () => {
      expect(field('binary').columnName).toBe('jhi_binary');
      expect(field('binaryContentType')).toMatchObject({ columnName: 'jhi_binary_content_type', columnRequired: true });
      expect(field('scanContentType').columnName).toBe('scanned_content_type');
    });

    it('should keep the content type of a transient blob transient, stored in no column', () => {
      expect(field('previewContentType')).toMatchObject({ transient: true });
      expect(field('previewContentType').columnRequired).toBeUndefined();
    });

    it('should validate a content type by the default max length, required with its blob', () => {
      expect(field('binaryContentType')).toMatchObject({
        fieldValidateRules: ['required', 'maxlength'],
        fieldValidationRequired: true,
        fieldValidationMaxLength: true,
        maxlength: 255,
      });
      expect(field('scanContentType')).toMatchObject({ fieldValidateRules: ['maxlength'], maxlength: 255 });
      expect(field('scanContentType').fieldValidationRequired).toBe(false);
    });

    it('should leave the content type of a transient blob without a max length', () => {
      expect(field('previewContentType').fieldValidateRules).toBeUndefined();
      expect(field('previewContentType').fieldValidationMaxLength).toBe(false);
    });
  });

  describe('with a prefix of its own', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withJHipsterConfig({ jhiPrefix: 'myPrefix' });
    });

    it('should derive the table prefix from it, in snake case', () => {
      expect(result.application!.jhiTablePrefix).toBe('my_prefix');
    });
  });
});
