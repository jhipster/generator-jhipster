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
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

import { testBootstrapEntities } from '../../../../test/support/bootstrap-tests.ts';

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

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
          .withJHipsterConfig({ skipUserManagement: true, databaseType }, [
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
          })
          .withSkipWritingPriorities();
      });

      it('should save the fields of the documents it stored with another plural name', () => {
        const { relationships } = result.fs.readJSON(join(result.cwd, '.jhipster/Order.json')) as { relationships: any[] };
        const saved = relationships.filter(({ options }) => options).map(({ relationshipName, options }) => [relationshipName, options]);
        expect(saved).toEqual(Object.entries(expected).map(([name, columnName]) => [name, { columnName }]));
      });
    });
  }

  describe('with a relational database it does not support', () => {
    it('should fail', async () => {
      await expect(
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withJHipsterConfig({ prodDatabaseType: 'sqlite', devDatabaseType: 'sqlite' } as any),
      ).rejects.toThrow('Database sqlite is not supported by Spring Boot');
    });
  });

  describe('with defaults options', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withMockedSource().withSharedApplication({}).withJHipsterConfig();
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.composedMockedGenerators).toMatchInlineSnapshot(`[]`);
    });
  });

  describe('with the texts of an entity', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedSource()
        .withJHipsterConfig({ skipClient: true }, [
          {
            name: 'Book',
            changelogDate: '20200101000000',
            fields: [
              { fieldName: 'title', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 50 },
              { fieldName: 'label', fieldType: 'String' },
              { fieldName: 'longest', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 65535 },
              { fieldName: 'tooLong', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 65536 },
              { fieldName: 'pages', fieldType: 'Integer' },
            ],
            relationships: [],
          } as any,
        ]);
    });

    const field = (fieldName: string): Record<string, any> =>
      (result.entities!.Book as Record<string, any>).fields.find((field: Record<string, any>) => field.fieldName === fieldName);

    it('should reject in the resource test a text one character over its max length', () => {
      expect(field('title').sbTestRejectedLength).toBe(51);
      expect(field('label').sbTestRejectedLength).toBe(256);
      expect(field('pages').sbTestRejectedLength).toBeUndefined();
    });

    it('should not reject in the resource test a text too long to reach the validation', () => {
      expect(field('longest').sbTestRejectedLength).toBe(65536);
      expect(field('tooLong').sbTestRejectedLength).toBeUndefined();
    });
  });

  testBootstrapEntities(generator, { skipClient: true });
});
