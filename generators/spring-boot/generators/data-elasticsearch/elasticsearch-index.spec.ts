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
import { join } from 'node:path';

import { defaultHelpers as helpers, result, runResult } from '#testing';

const FOO = 'src/main/java/com/mycompany/myapp/domain/Foo.java';
const BAR = 'src/main/java/com/mycompany/myapp/domain/Bar.java';

/**
 * The index and the mapping field names are part of the Elasticsearch schema, which has to stay stable for the
 * life of an application. `elasticsearchIndexName` and `elasticsearchFieldName` let an entity or relationship keep
 * pointing at an existing index/field when the name it is otherwise derived from changes.
 */
describe('generator - elasticsearch - index and field names', () => {
  before(async () => {
    await helpers.runJHipster('spring-boot').withJHipsterConfig({ searchEngine: 'elasticsearch' }, [
      {
        name: 'Foo',
        fields: [{ fieldName: 'name', fieldType: 'String' }],
        relationships: [
          {
            relationshipName: 'bar',
            otherEntityName: 'Bar',
            relationshipType: 'many-to-many',
            relationshipSide: 'left',
            otherEntityRelationshipName: 'foo',
            elasticsearchFieldName: 'legacy_bar_field',
          },
          {
            relationshipName: 'baz',
            otherEntityName: 'Bar',
            relationshipType: 'many-to-many',
            relationshipSide: 'left',
            otherEntityRelationshipName: 'fooB',
          },
        ],
      },
      {
        name: 'Bar',
        elasticsearchIndexName: 'legacy_bar_index',
        fields: [{ fieldName: 'label', fieldType: 'String' }],
        relationships: [
          {
            relationshipName: 'foo',
            otherEntityName: 'Foo',
            relationshipType: 'many-to-many',
            relationshipSide: 'right',
            otherEntityRelationshipName: 'bar',
          },
          {
            relationshipName: 'fooB',
            otherEntityName: 'Foo',
            relationshipType: 'many-to-many',
            relationshipSide: 'right',
            otherEntityRelationshipName: 'baz',
          },
        ],
      },
    ] as any);
  });

  it('should index an entity under its lower cased name by default', () => {
    runResult.assertFileContent(FOO, 'indexName = "foo"');
  });

  it('should index an entity under the configured name', () => {
    runResult.assertFileContent(BAR, 'indexName = "legacy_bar_index"');
  });

  it('should index a relationship under the configured name', () => {
    runResult.assertFileContent(FOO, 'Field(name = "legacy_bar_field")');
  });

  it('should not annotate a relationship indexed under its own name', () => {
    runResult.assertNoFileContent(FOO, 'Field(name = "baz")');
  });
});

/**
 * Both properties are reachable from JDL as annotations, which land in the entity's `annotations` and in the
 * relationship's `options` and are then assigned onto the entity and the relationship.
 */
describe('generator - elasticsearch - index names declared as jdl annotations', () => {
  before(async () => {
    await helpers
      .runJHipster('jdl')
      .withJHipsterConfig()
      .withOptions({
        jsonOnly: true,
        inline: `
@elasticsearchIndexName("legacy_bar_index")
entity Bar { label String }
entity Foo { name String }
relationship ManyToMany {
  Foo{bar} to @elasticsearchFieldName("legacy_bar_field") Bar{foo}
}
`,
      })
      .withMockedJHipsterGenerators();
  });

  it('should carry the entity annotation into the entity configuration', () => {
    result.assertJsonFileContent('.jhipster/Bar.json', { annotations: { elasticsearchIndexName: 'legacy_bar_index' } });
  });

  it('should carry the relationship annotation into the annotated side', () => {
    // Written on the `Bar` side, it configures the relationship held by `Foo`: the converter applies the
    // options of one side to the relationship of the opposite entity.
    result.assertJsonFileContent('.jhipster/Foo.json', {
      relationships: [{ relationshipName: 'bar', options: { elasticsearchFieldName: 'legacy_bar_field' } }],
    });
  });
});

describe('generator - elasticsearch - legacy pluralized relationship names (#33986)', () => {
  for (const { databaseType, reactive, jhipsterVersion, jhipsterMigrations, entitySearchEngine, expected } of [
    { databaseType: 'sql', reactive: false, jhipsterVersion: '8.11.0', expected: {} },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '9.0.0', expected: { jobs: 'jobses' } },
    {
      databaseType: 'sql',
      reactive: true,
      jhipsterVersion: '9.5.0',
      expected: { jobs: 'jobses', classes: 'classeses', items: 'itemses' },
    },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '10.0.0-beta.0', entitySearchEngine: 'no', expected: {} },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '10.0.0-beta.0', entitySearchEngine: false, expected: {} },
    {
      databaseType: 'sql',
      reactive: false,
      jhipsterVersion: '10.0.0-beta.0+unreleased',
      jhipsterMigrations: ['plural-names'],
      expected: {},
    },
    { databaseType: 'sql', reactive: false, jhipsterVersion: '10.0.0-beta.1', expected: {} },
    { databaseType: 'mongodb', reactive: false, jhipsterVersion: '9.5.0', expected: { jobs: 'jobses' } },
  ] as {
    databaseType: 'sql' | 'mongodb';
    reactive: boolean;
    jhipsterVersion: string;
    jhipsterMigrations?: string[];
    entitySearchEngine?: string | boolean;
    expected: Record<string, string>;
  }[]) {
    describe(`with collections of a ${databaseType} reactive=${reactive} application written by ${jhipsterVersion}${entitySearchEngine !== undefined ? ` searchEngine=${entitySearchEngine}` : ''}${jhipsterMigrations ? ` with ${jhipsterMigrations}` : ''}`, () => {
      const jobs = {
        relationshipName: 'jobs',
        otherEntityName: 'member',
        otherEntityRelationshipName: 'order',
        relationshipType: 'many-to-many',
        relationshipSide: 'left',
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
        {
          relationshipName: 'items',
          otherEntityName: 'member',
          otherEntityRelationshipName: 'jobs',
          relationshipType: 'many-to-many',
          relationshipSide: 'right',
        },
      ];
      before(async () => {
        await helpers
          .runJHipster('spring-boot')
          .withJHipsterConfig({ skipUserManagement: true, databaseType, reactive, searchEngine: 'elasticsearch' }, [
            {
              name: 'Order',
              annotations: { changelogDate: '20200101000100' },
              ...(entitySearchEngine !== undefined ? { searchEngine: entitySearchEngine } : {}),
              fields: [],
              relationships: [
                ...generated,
                {
                  relationshipName: 'custom',
                  otherEntityName: 'member',
                  otherEntityRelationshipName: 'customOrder',
                  relationshipType: 'many-to-many',
                  relationshipSide: 'left',
                  options: { elasticsearchFieldName: 'explicit_custom' },
                },
                // parents is added in this run (e.g. by a JDL import): it is not in the entity file on disk.
                { ...jobs, relationshipName: 'parents', otherEntityRelationshipName: 'parentOrder' },
              ],
            },
            {
              name: 'Member',
              annotations: { changelogDate: '20200101000200' },
              fields: [],
              relationships: [
                ['order', 'jobs', 'many-to-many', 'right'],
                ['classOrder', 'classes', 'many-to-one', 'right'],
                ['taggedOrder', 'tag', 'many-to-many', 'right'],
                ['settingOrder', 'settings', 'one-to-many', 'right'],
                ['jobs', 'items', 'many-to-many', 'left'],
                ['customOrder', 'custom', 'many-to-many', 'right'],
                ['parentOrder', 'parents', 'many-to-many', 'right'],
              ].map(([relationshipName, otherEntityRelationshipName, relationshipType, relationshipSide]) => ({
                relationshipName,
                otherEntityName: 'order',
                otherEntityRelationshipName,
                relationshipType,
                relationshipSide,
              })),
            },
          ] as any)
          .doInDir(cwd => {
            writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion, jhipsterMigrations } }));
            mkdirSync(join(cwd, '.jhipster'), { recursive: true });
            writeFileSync(
              join(cwd, '.jhipster/Order.json'),
              JSON.stringify({
                name: 'Order',
                ...(entitySearchEngine !== undefined ? { searchEngine: entitySearchEngine } : {}),
                relationships: [
                  ...generated,
                  {
                    relationshipName: 'custom',
                    otherEntityName: 'member',
                    otherEntityRelationshipName: 'customOrder',
                    relationshipType: 'many-to-many',
                    relationshipSide: 'left',
                    options: { elasticsearchFieldName: 'explicit_custom' },
                  },
                ],
              }),
            );
            writeFileSync(join(cwd, '.jhipster/Member.json'), JSON.stringify({ name: 'Member', relationships: [] }));
          })
          .withSkipWritingPriorities();
      });

      it('should save legacy Elasticsearch field names only for affected versions and indexed collections', () => {
        const { relationships } = runResult.fs.readJSON(join(runResult.cwd, '.jhipster/Order.json')) as { relationships: any[] };
        const saved = relationships
          .filter(({ relationshipName, options }) => relationshipName !== 'custom' && options?.elasticsearchFieldName)
          .map(({ relationshipName, options }) => [relationshipName, options.elasticsearchFieldName]);
        expect(saved).toEqual(Object.entries(expected));
        const custom = relationships.find(({ relationshipName }) => relationshipName === 'custom');
        expect(custom.options.elasticsearchFieldName).toBe('explicit_custom');
      });
    });
  }

  for (const { jhipsterVersion, expectLegacyAnnotation } of [
    { jhipsterVersion: '8.11.0', expectLegacyAnnotation: false },
    { jhipsterVersion: '9.5.0', expectLegacyAnnotation: true },
  ]) {
    describe(`generated Order.java for application written by ${jhipsterVersion}`, () => {
      before(async () => {
        const orderRelationships = [
          {
            relationshipName: 'jobs',
            otherEntityName: 'Member',
            otherEntityRelationshipName: 'order',
            relationshipType: 'many-to-many',
            relationshipSide: 'left',
          },
        ];
        const memberRelationships = [
          {
            relationshipName: 'order',
            otherEntityName: 'Order',
            otherEntityRelationshipName: 'jobs',
            relationshipType: 'many-to-many',
            relationshipSide: 'right',
          },
        ];
        await helpers
          .runJHipster('spring-boot')
          .withJHipsterConfig({ searchEngine: 'elasticsearch', skipUserManagement: true }, [
            {
              name: 'Order',
              annotations: { changelogDate: '20200101000100' },
              fields: [{ fieldName: 'title', fieldType: 'String' }],
              relationships: orderRelationships,
            },
            {
              name: 'Member',
              annotations: { changelogDate: '20200101000200' },
              fields: [{ fieldName: 'name', fieldType: 'String' }],
              relationships: memberRelationships,
            },
          ] as any)
          .doInDir(cwd => {
            writeFileSync(join(cwd, '.yo-rc.json'), JSON.stringify({ 'generator-jhipster': { jhipsterVersion } }));
            mkdirSync(join(cwd, '.jhipster'), { recursive: true });
            writeFileSync(join(cwd, '.jhipster/Order.json'), JSON.stringify({ name: 'Order', relationships: orderRelationships }));
            writeFileSync(join(cwd, '.jhipster/Member.json'), JSON.stringify({ name: 'Member', relationships: memberRelationships }));
          });
      });

      it(
        expectLegacyAnnotation ?
          'should annotate the plural Java field with the legacy Elasticsearch field name'
        : 'should not annotate the plural Java field with a double-plural Elasticsearch field name',
        () => {
          runResult.assertFileContent('src/main/java/com/mycompany/myapp/domain/Order.java', 'private Set<Member> jobs = new HashSet<>();');
          if (expectLegacyAnnotation) {
            runResult.assertFileContent(
              'src/main/java/com/mycompany/myapp/domain/Order.java',
              '@org.springframework.data.elasticsearch.annotations.Field(name = "jobses")',
            );
          } else {
            runResult.assertNoFileContent(
              'src/main/java/com/mycompany/myapp/domain/Order.java',
              '@org.springframework.data.elasticsearch.annotations.Field(name = "jobses")',
            );
          }
        },
      );
    });
  }
});
