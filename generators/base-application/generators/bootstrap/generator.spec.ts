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

import type { Entity as SpringBootEntity } from '../../../spring-boot/types.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  // describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  it('bootstrap migration', async () => {
    await helpers
      .runJHipster('jhipster:bootstrap-application-base')
      .prepareEnvironment()
      .withMockedGenerators(['jhipster:base-application:bootstrap']);
    expect(result.getComposedGenerators()).toContain('jhipster:base-application:bootstrap');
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

  describe('with relationships named in the plural', () => {
    before(async () => {
      const relationship = { otherEntityName: 'job', relationshipType: 'many-to-many', relationshipSide: 'left' };
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Employee', fields: [], relationships: [{ ...relationship, relationshipName: 'jobs' }] } as any,
          { name: 'Job', fields: [], relationships: [{ ...relationship, relationshipName: 'jobs' }] } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should prepare the singular name of an item', () => {
      expect(result.entities!.Employee.relationships![0]).toMatchObject({ propertyNameSingular: 'job' });
    });

    it('should keep the name of the relationship when its singular is the entity itself', () => {
      expect(result.entities!.Job.relationships![0]).toMatchObject({ propertyNameSingular: 'jobs' });
    });
  });

  describe('with an entity written by an older version', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', annotations: { changelogDate: '20200101000100' }, incrementalChangelog: true, fields: [] } as any,
        ])
        // The older version of the application is read from the .yo-rc.json file of the disk.
        .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '9.5.0' } } })
        .commitFiles()
        .withSkipWritingPriorities();
    });

    it('should store the incrementalChangelog flag as the incrementalChangelogDate', () => {
      result.assertJsonFileContent('.jhipster/Foo.json', { annotations: { incrementalChangelogDate: '20200101000100' } });
      result.assertNoFileContent('.jhipster/Foo.json', '"changelogDate"');
      result.assertNoFileContent('.jhipster/Foo.json', '"incrementalChangelog"');
    });
  });

  describe('with relationships written by an older version', () => {
    const publisher = {
      relationshipName: 'publisher',
      otherEntityName: 'member',
      relationshipType: 'one-to-one',
      relationshipSide: 'left',
    };
    const owner = { relationshipName: 'owner', otherEntityName: 'member', relationshipType: 'many-to-one', relationshipSide: 'left' };
    const recipient = {
      relationshipName: 'recipient',
      otherEntityName: 'member',
      relationshipType: 'one-to-one',
      relationshipSide: 'left',
    };
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          // recipient is added in this run, like by a jdl import: it is not in the entity file on the disk.
          {
            name: 'Order',
            annotations: { changelogDate: '20200101000100' },
            fields: [],
            relationships: [publisher, owner, recipient],
          } as any,
          { name: 'Member', annotations: { changelogDate: '20200101000200' }, fields: [] } as any,
        ])
        .doInDir(cwd => {
          writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion: '9.5.0' } }));
          mkdirSync(join(cwd, '.jhipster'), { recursive: true });
          writeFileSync(join(cwd, '.jhipster/Order.json'), JSON.stringify({ name: 'Order', relationships: [publisher, owner] }));
        })
        .withSkipWritingPriorities();
    });

    it('should save the back reference name the older version derived for the relationships it generated', () => {
      const { relationships } = result.fs.readJSON(join(result.cwd, '.jhipster/Order.json')) as { relationships: any[] };
      expect(relationships.map(({ relationshipName, options }) => ({ relationshipName, options }))).toEqual([
        { relationshipName: 'publisher', options: { backReferenceName: 'order' } },
        { relationshipName: 'owner', options: undefined },
        { relationshipName: 'recipient', options: undefined },
      ]);
    });
  });

  for (const { databaseType, jhipsterVersion, jhipsterMigrations, expected } of [
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.0', expected: { jobs: 'jobses' } },
    { databaseType: 'couchbase', jhipsterVersion: '9.5.0', expected: { jobs: 'jobses', classes: 'classeses' } },
    { databaseType: 'sql', jhipsterVersion: '9.5.0', expected: {} },
    { databaseType: 'mongodb', jhipsterVersion: '10.0.0-beta.1', expected: {} },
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

  for (const { databaseType, reactive, jhipsterVersion, entitySearchEngine, expected } of [
    { databaseType: 'sql', reactive: false, jhipsterVersion: '8.11.0', entitySearchEngine: undefined, expected: { jobs: 'jobses' } },
    {
      databaseType: 'sql',
      reactive: true,
      jhipsterVersion: '9.5.0',
      entitySearchEngine: undefined,
      expected: { jobs: 'jobses', classes: 'classeses', items: 'itemses' },
    },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '10.0.0-beta.0', entitySearchEngine: 'no', expected: {} },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '10.0.0-beta.1', entitySearchEngine: undefined, expected: {} },
    { databaseType: 'mongodb', reactive: false, jhipsterVersion: '9.5.0', entitySearchEngine: undefined, expected: { jobs: 'jobses' } },
  ] as const) {
    describe(`with Elasticsearch collections of a ${databaseType} reactive=${reactive} application written by ${jhipsterVersion}`, () => {
      const jobs = {
        relationshipName: 'jobs',
        otherEntityName: 'member',
        otherEntityRelationshipName: 'order',
        relationshipType: 'many-to-many',
        relationshipSide: 'left',
      };
      const rightSideOrder = {
        relationshipName: 'items',
        otherEntityName: 'member',
        otherEntityRelationshipName: 'jobs',
        relationshipType: 'many-to-many',
        relationshipSide: 'right',
      };
      const generated = [
        jobs,
        {
          relationshipName: 'classes',
          otherEntityName: 'member',
          otherEntityRelationshipName: 'classOrder',
          relationshipType: 'one-to-many',
          relationshipSide: 'left',
        },
        {
          relationshipName: 'tag',
          otherEntityName: 'member',
          otherEntityRelationshipName: 'taggedOrder',
          relationshipType: 'many-to-many',
          relationshipSide: 'left',
        },
        {
          relationshipName: 'settings',
          otherEntityName: 'member',
          otherEntityRelationshipName: 'settingOrder',
          relationshipType: 'many-to-one',
          relationshipSide: 'left',
        },
        rightSideOrder,
      ];
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipUserManagement: true, databaseType, reactive, searchEngine: 'elasticsearch' }, [
            {
              name: 'Order',
              annotations: { changelogDate: '20200101000100' },
              ...(entitySearchEngine ? { searchEngine: entitySearchEngine } : {}),
              fields: [],
              relationships: [
                ...generated,
                {
                  relationshipName: 'custom',
                  otherEntityName: 'member',
                  otherEntityRelationshipName: 'customOrder',
                  relationshipType: 'many-to-many',
                  relationshipSide: 'left',
                  options: { elasticsearchFieldName: 'custom_es_name' },
                },
                {
                  relationshipName: 'parents',
                  otherEntityName: 'member',
                  otherEntityRelationshipName: 'parentOrder',
                  relationshipType: 'many-to-many',
                  relationshipSide: 'left',
                },
              ],
            } as any,
            {
              name: 'Member',
              annotations: { changelogDate: '20200101000200' },
              fields: [],
              relationships: [],
            } as any,
          ])
          .doInDir(cwd => {
            writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion } }));
            mkdirSync(join(cwd, '.jhipster'), { recursive: true });
            writeFileSync(
              join(cwd, '.jhipster/Order.json'),
              JSON.stringify({
                name: 'Order',
                ...(entitySearchEngine ? { searchEngine: entitySearchEngine } : {}),
                relationships: [
                  ...generated,
                  {
                    relationshipName: 'custom',
                    otherEntityName: 'member',
                    otherEntityRelationshipName: 'customOrder',
                    relationshipType: 'many-to-many',
                    relationshipSide: 'left',
                    options: { elasticsearchFieldName: 'custom_es_name' },
                  },
                ],
              }),
            );
          })
          .withSkipWritingPriorities();
      });

      it('should preserve legacy Elasticsearch field names without overwriting explicit options', () => {
        const { relationships } = result.fs.readJSON(join(result.cwd, '.jhipster/Order.json')) as { relationships: any[] };
        const saved = Object.fromEntries(
          relationships
            .filter(({ options }) => options?.elasticsearchFieldName)
            .map(({ relationshipName, options }) => [relationshipName, options.elasticsearchFieldName]),
        );
        expect(saved).toEqual({ ...expected, custom: 'custom_es_name' });
      });
    });
  }

  describe('with relationships of an application a development build generated with derived names', () => {
    const publisher = {
      relationshipName: 'publisher',
      otherEntityName: 'member',
      relationshipType: 'one-to-one',
      relationshipSide: 'left',
    };
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Order', annotations: { changelogDate: '20200101000100' }, fields: [], relationships: [publisher] } as any,
          { name: 'Member', annotations: { changelogDate: '20200101000200' }, fields: [] } as any,
        ])
        .doInDir(cwd => {
          // A build of main writes a snapshot of the next version.
          writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion: '9.5.1-snapshot' } }));
          mkdirSync(join(cwd, '.jhipster'), { recursive: true });
          writeFileSync(join(cwd, '.jhipster/Order.json'), JSON.stringify({ name: 'Order', relationships: [publisher] }));
        })
        .withSkipWritingPriorities();
    });

    it('should save no back reference name', () => {
      result.assertNoFileContent('.jhipster/Order.json', 'backReferenceName');
    });
  });

  describe('with relationships of a new application', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          {
            name: 'Order',
            annotations: { changelogDate: '20200101000100' },
            fields: [],
            relationships: [
              { relationshipName: 'publisher', otherEntityName: 'member', relationshipType: 'one-to-one', relationshipSide: 'left' },
              { relationshipName: 'owner', otherEntityName: 'member', relationshipType: 'many-to-one', relationshipSide: 'left' },
            ],
          } as any,
          { name: 'Member', annotations: { changelogDate: '20200101000200' }, fields: [] } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should save no back reference name', () => {
      result.assertNoFileContent('.jhipster/Order.json', 'backReferenceName');
    });
  });

  describe('with an entity with blob fields stored as byte[]', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          {
            name: 'Foo',
            fields: [
              { fieldName: 'attachment', fieldType: 'byte[]', fieldTypeBlobContent: 'any' },
              { fieldName: 'picture', fieldType: 'byte[]', fieldTypeBlobContent: 'image' },
              { fieldName: 'description', fieldType: 'byte[]', fieldTypeBlobContent: 'text' },
            ],
          } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should store every blob field with its blob type', () => {
      result.assertJsonFileContent('.jhipster/Foo.json', {
        fields: [
          { fieldName: 'attachment', fieldType: 'AnyBlob' },
          { fieldName: 'picture', fieldType: 'ImageBlob' },
          { fieldName: 'description', fieldType: 'TextBlob' },
        ],
      });
      result.assertNoFileContent('.jhipster/Foo.json', 'fieldTypeBlobContent');
    });
  });

  describe('with an entity with a Blob field', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', fields: [{ fieldName: 'attachment', fieldType: 'Blob' }] } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should prepare it as a blob of any content', () => {
      const field = (result.entities!.Foo as any).fields.find((field: any) => field.fieldName === 'attachment');
      expect(field).toMatchObject({
        fieldTypeBlobContent: 'any',
        blobContentTypeAny: true,
        blobContentTypeImage: false,
        blobContentTypeText: false,
      });
    });
  });

  for (const backendType of ['spring-boot', 'java']) {
    describe(`with the ${backendType} backend type`, () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ backendType }).withSkipWritingPriorities();
      });

      it('should keep the backend type and prepare it as Spring Boot', () => {
        const { backendType: preparedBackendType, backendTypeSpringBoot, backendTypeJavaAny } = result.application!;
        expect({ backendType: preparedBackendType, backendTypeSpringBoot, backendTypeJavaAny }).toEqual({
          backendType,
          backendTypeSpringBoot: true,
          backendTypeJavaAny: true,
        });
      });

      it('should prepare the domain, persistence and REST layers of the Authority entity', () => {
        const { entityDomainLayer, entityPersistenceLayer, entityRestLayer } = result.entities!.Authority as SpringBootEntity;
        expect({ entityDomainLayer, entityPersistenceLayer, entityRestLayer }).toEqual({
          entityDomainLayer: true,
          entityPersistenceLayer: true,
          entityRestLayer: true,
        });
      });
    });
  }

  it('should generate an application of the spring-boot backend type', async () => {
    await helpers.runJHipster('app').withJHipsterConfig({ skipClient: true, backendType: 'spring-boot' });
  });

  describe('security hardening', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          {
            name: 'Foo',
            // eslint-disable-next-line no-template-curly-in-string
            annotations: { entityProperty: '${foo}' },
            fields: [
              {
                fieldName: 'myField',
                fieldType: 'String',
                // eslint-disable-next-line no-template-curly-in-string
                fieldValidateRulesPattern: '${injected}',
                // eslint-disable-next-line no-template-curly-in-string
                options: { fieldProperty: '${foot}' },
              },
            ],
          },
        ])
        .withSkipWritingPriorities();
    });

    it('should be applied to entity config', () => {
      expect(result.entities?.Foo).toMatchObject({
        entityProperty: '',
        fields: expect.arrayContaining([expect.objectContaining({ fieldProperty: '', fieldValidateRulesPattern: '' })]),
      });
    });
  });
});
