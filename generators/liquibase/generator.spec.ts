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
import { basename, join } from 'node:path';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result, runResult } from '#testing';

const generator = basename(import.meta.dirname);

const getLiquibaseMavenPlugin = (): string => {
  const pom = runResult.fs.read(`${runResult.cwd}/pom.xml`);
  const plugin = /<plugin>\s*<groupId>org\.liquibase<\/groupId>\s*<artifactId>liquibase-maven-plugin<\/artifactId>[\s\S]*?<\/plugin>/.exec(
    pom,
  )?.[0];
  if (!plugin) throw new Error('liquibase-maven-plugin not found in pom.xml');
  return plugin;
};

const getGradleLiquibaseMainActivity = (): string => {
  const gradle = runResult.fs.read(`${runResult.cwd}/gradle/liquibase.gradle`);
  const activity = /^ {4}main \{[\s\S]*?^ {4}\}/m.exec(gradle)?.[0];
  if (!activity) throw new Error('main activity not found in gradle/liquibase.gradle');
  return activity;
};

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('with a required field that has a default value', () => {
    const runWithRequiredField = (options: Record<string, unknown> = {}) =>
      helpers
        .runJHipster(generator)
        .withOptions({ skipChecks: false, skipEnvironmentChecks: true })
        .withJHipsterConfig({ skipClient: true, buildTool: 'gradle' }, [
          {
            name: 'Book',
            changelogDate: '20200101000100',
            fields: [{ fieldName: 'status', fieldType: 'String', fieldValidateRules: ['required'], defaultValue: 'new', options }],
          } as any,
        ]);

    it('should reject it, as a request gives the value', async () => {
      await expect(runWithRequiredField()).rejects.toThrow('The field status in entity Book has both columnRequired and a defaultValue');
    });

    for (const option of ['readonly', 'restHidden']) {
      it(`should accept a ${option} one, which the create fills with it`, async () => {
        await runWithRequiredField({ [option]: true });
        expect(result.entities!.Book.fields!.find(field => field.fieldName === 'status')).toMatchObject({
          columnRequired: true,
          liquibaseDefaultValueAttributeValue: 'new',
        });
      });
    }
  });

  describe('with fake data', () => {
    const fakeDataEntities: any[] = [
      {
        name: 'Country',
        changelogDate: '20200101000100',
        // Two values of a required unique field: two rows.
        fields: [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }],
        relationships: [],
      },
      {
        name: 'City',
        changelogDate: '20200101000200',
        fields: [{ fieldName: 'name', fieldType: 'String' }],
        relationships: [
          {
            relationshipName: 'country',
            otherEntityName: 'country',
            relationshipType: 'many-to-one',
            relationshipSide: 'left',
            relationshipValidateRules: 'required',
          },
        ],
      },
    ];
    const cityCountry = () =>
      (result.entities!.City as any).relationships.find((relationship: any) => relationship.relationshipName === 'country');

    describe('by default', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, fakeDataEntities);
      });

      it('references the id of the row of the other entity drawn for each row', () => {
        const { databaseFakeDataRows, liquibaseFakeDataReferences } = cityCountry();
        expect(liquibaseFakeDataReferences).toHaveLength(30);
        expect(liquibaseFakeDataReferences).toEqual(databaseFakeDataRows.map((row: number) => row + 1));
      });
    });

    describe('with a required many-to-many relationship', () => {
      const cityWithCountries = {
        ...fakeDataEntities[1],
        relationships: [
          {
            relationshipName: 'countries',
            otherEntityName: 'country',
            relationshipType: 'many-to-many',
            relationshipSide: 'left',
            relationshipValidateRules: 'required',
          },
        ],
      };
      const joinRows = () => (result.entities!.City as any).relationships[0].liquibaseFakeDataJoinRows;
      const joinTableFile = 'src/main/resources/config/liquibase/fake-data/rel_city__countries.csv';

      describe('by default', () => {
        before(async () => {
          await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [fakeDataEntities[0], cityWithCountries]);
        });

        it('joins the id of each row to the id of a row of the other entity', () => {
          const { databaseFakeDataJoinRows } = (result.entities!.City as any).relationships[0];
          expect(joinRows()).toHaveLength(30);
          expect(joinRows()).toEqual(databaseFakeDataJoinRows.map((otherRow: number, row: number) => [row + 1, otherRow + 1]));
        });

        it('writes the rows of the join table', () => {
          result.assertFile(joinTableFile);
        });

        it('loads them after the tables of both entities, whichever is created first', () => {
          const { changelogDate } = result.entities!.City as any;
          const changelogFile = (name: string) => `src/main/resources/config/liquibase/changelog/${changelogDate}_${name}_City.xml`;
          result.assertNoFileContent(changelogFile('added_entity'), 'rel_city__countries.csv');
          result.assertFileContent(changelogFile('added_entity_constraints'), 'rel_city__countries.csv');
        });
      });

      describe('with an id whose text a CSV quotes', () => {
        before(async () => {
          const id = {
            fieldName: 'code',
            fieldType: 'String',
            options: { id: true },
            fieldValidateRules: ['pattern'],
            fieldValidateRulesPattern: "^[A-Z]{3}'<[0-9]{2}$",
          };
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig({ skipClient: true }, [{ ...fakeDataEntities[0], fields: [id] }, cityWithCountries]);
        });

        it('looks for the ids as the table has them', () => {
          const [cityIds, countryIds] = (result.entities!.City as any).relationships[0].liquibaseFakeDataJoinedIds;
          expect(cityIds).toEqual(Array.from({ length: 30 }, (_, row) => `${row + 1}`));
          expect(countryIds).toHaveLength(new Set(joinRows().map(([, id]: any) => id)).size);
          expect(countryIds[0]).toMatch(/^'[A-Z]{3}&apos;&apos;&lt;\d{2}'$/);
          expect(joinRows()[0][1]).toMatch(/^"[A-Z]{3}'<\d{2}"$/);
        });
      });

      describe('with the other entity without changelog', () => {
        before(async () => {
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig({ skipClient: true }, [{ ...fakeDataEntities[0], skipDbChangelog: true }, cityWithCountries]);
        });

        it('joins no rows, the table of the other entity having no fake data', () => {
          expect(joinRows()).toBeUndefined();
          result.assertNoFile(joinTableFile);
        });
      });
    });

    describe('with numberOfRows set', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true }, fakeDataEntities)
          .onGenerator(generator => {
            (generator as Generator).numberOfRows = 5;
          });
      });

      it('generates that number of rows', () => {
        expect((result.entities!.City as any).databaseFakeData).toHaveLength(5);
      });
    });

    describe('with the other entity without changelog', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true }, [{ ...fakeDataEntities[0], skipDbChangelog: true }, fakeDataEntities[1]]);
      });

      it('loads no row requiring it, its table having no fake data', () => {
        expect((result.entities!.City as any).databaseFakeDataCount).toBe(0);
        expect(cityCountry().liquibaseFakeDataReferences).toEqual([]);
      });
    });

    describe('with a chain of entities requiring the built-in user', () => {
      const relationship = (otherEntityName: string, relationshipType: string) => ({
        relationshipName: otherEntityName,
        otherEntityName,
        relationshipType,
        relationshipSide: 'left',
        relationshipValidateRules: 'required',
      });
      const chain: any[] = [
        {
          name: 'Attorney',
          changelogDate: '20200101000100',
          fields: [],
          relationships: [relationship('user', 'one-to-one'), relationship('area', 'many-to-many')],
        },
        { name: 'Area', changelogDate: '20200101000200', fields: [], relationships: [] },
        { name: 'Hearing', changelogDate: '20200101000300', fields: [], relationships: [relationship('attorney', 'many-to-one')] },
        { name: 'Team', changelogDate: '20200101000400', fields: [], relationships: [relationship('user', 'many-to-many')] },
      ];
      const references = (name: string) => (result.entities![name] as any).relationships[0].liquibaseFakeDataReferences;
      const joinRows = (name: string, index: number) => (result.entities![name] as any).relationships[index].liquibaseFakeDataJoinRows;

      for (const pkType of ['Long', 'UUID', 'String']) {
        it(`references the ids of the users loaded, with ${pkType} ids`, async () => {
          await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, pkType } as any, chain);
          const userIds = (result.entities!.User as any).liquibaseFakeData.map(({ id }: any) => id);
          const attorneyIds = (result.entities!.Attorney as any).liquibaseFakeData.slice(0, 2).map(({ id }: any) => id);
          expect(userIds).toHaveLength(2);
          expect(references('Attorney')).toEqual(userIds);
          expect(joinRows('Attorney', 1).map(([id]: any) => id)).toEqual(attorneyIds);
          expect(references('Hearing')).toHaveLength(30);
          expect(new Set(references('Hearing'))).toEqual(new Set(attorneyIds));
          expect(new Set(joinRows('Team', 0).map(([, id]: any) => id))).toEqual(new Set(userIds));
        });
      }

      it('loads none without the users of the application', async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, authenticationType: 'oauth2', syncUserWithIdp: true } as any, chain);
        expect(references('Attorney')).toEqual([]);
        expect(joinRows('Attorney', 1)).toEqual([]);
        expect(references('Hearing')).toEqual([]);
        expect(joinRows('Team', 0)).toBeUndefined();
      });
    });

    describe('with an id taken from the String id of a relationship', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true }, [
          {
            name: 'Parent',
            changelogDate: '20200101000300',
            fields: [{ fieldName: 'code', fieldType: 'String', options: { id: true } }],
          },
          {
            name: 'Child',
            changelogDate: '20200101000400',
            fields: [],
            relationships: [
              {
                relationshipName: 'parent',
                otherEntityName: 'parent',
                relationshipType: 'one-to-one',
                relationshipSide: 'left',
                options: { id: true },
              },
            ],
          },
        ] as any);
      });

      it('validates the id of the relationship only in the entity the caller gives it to', () => {
        const [parentId] = (result.entities!.Parent as any).primaryKey.fields;
        const [childId] = (result.entities!.Child as any).primaryKey.fields;
        expect(parentId).toMatchObject({ fieldValidationPattern: true, fieldValidateRulesPatternDefault: true });
        expect(childId).toMatchObject({ derived: true, fieldValidationPattern: false, fieldValidateRules: ['maxlength'] });
        expect(childId.fieldValidateRulesPatternDefault).toBeUndefined();
      });
    });

    describe('at the post preparing each entity priority', () => {
      let userFakeData: unknown;

      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true }, fakeDataEntities)
          .onGenerator(generator => {
            // The task groups of a blueprint of liquibase run after the ones of liquibase.
            const { postPreparingEachEntity } = generator as Generator;
            Object.defineProperty(generator, 'postPreparingEachEntity', {
              value: {
                ...postPreparingEachEntity,
                readUserFakeData({ entity }: { entity: any }) {
                  if (entity.builtInUser) {
                    userFakeData = entity.liquibaseFakeData;
                  }
                },
              },
            });
          });
      });

      it('has the rows of the built-in user', () => {
        expect(userFakeData).toEqual([{ id: 1 }, { id: 2 }]);
      });
    });
  });

  describe('with names of constraints longer than the database allows', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [
        { name: 'OtherEntityWithAVeryLongNameIndeed', changelogDate: '20200101000000', fields: [], relationships: [] },
        {
          name: 'EntityWithAVeryLongNameIndeed',
          changelogDate: '20200101000100',
          fields: [],
          relationships: [
            {
              relationshipName: 'otherEntityWithAVeryLongNameIndeed',
              otherEntityName: 'otherEntityWithAVeryLongNameIndeed',
              relationshipType: 'many-to-one',
            },
          ],
        },
      ] as any);
    });

    it('should shorten the name of the foreign key to the 63 characters of PostgreSQL', () => {
      const changelog =
        'src/main/resources/config/liquibase/changelog/20200101000100_added_entity_constraints_EntityWithAVeryLongNameIndeed.xml';
      runResult.assertFileContent(changelog, /constraintName="fk_[^"]+"/);
      runResult.assertNoFileContent(changelog, /constraintName="[^"]{64,}"/);
    });
  });

  describe('with names of identifiers longer than the database allows', () => {
    const author = 'LibraryAuthorWithLongNameForTheTest';
    const book = 'LibraryBookWithLongNameForTheTest';
    const backReference = 'libraryAuthorWithLongNameForTheTestAsBooksWrittenWithLongNameForTheTest';
    const entities = [
      {
        name: author,
        changelogDate: '20200101000000',
        fields: [{ fieldName: 'isbnCodeWithLongNameForTheTest', fieldType: 'String', fieldValidateRules: ['unique'] }],
        // A one-to-many without the other side: the book gets a back reference named after it.
        relationships: [{ relationshipName: 'booksWrittenWithLongNameForTheTest', otherEntityName: book, relationshipType: 'one-to-many' }],
      },
      {
        name: book,
        changelogDate: '20200101000100',
        fields: [],
        relationships: [
          { relationshipName: 'writerWithLongNameForTheTest', otherEntityName: author, relationshipType: 'many-to-one' },
          {
            relationshipName: 'coverWithLongNameForTheTest',
            otherEntityName: author,
            relationshipType: 'one-to-one',
            relationshipSide: 'left',
          },
          {
            relationshipName: 'tagsWithLongNameForTheTest',
            otherEntityName: author,
            relationshipType: 'many-to-many',
            relationshipSide: 'left',
          },
        ],
      },
    ];
    const identifiers = () => {
      const entities = result.entities as Record<string, any>;
      const relationship = (relationshipName: string) =>
        entities[book].relationships.find((relationship: Record<string, any>) => relationship.relationshipName === relationshipName);
      return {
        uniqueField: entities[author].fields.find((field: Record<string, any>) => field.unique).uniqueConstraintName,
        manyToOneForeignKey: relationship('writerWithLongNameForTheTest').liquibaseForeignKeyName,
        oneToOneUnique: relationship('coverWithLongNameForTheTest').liquibaseUniqueConstraintNames,
        joinTable: relationship('tagsWithLongNameForTheTest').joinTable.name,
        joinTableForeignKey: relationship('tagsWithLongNameForTheTest').joinTable.constraintName,
        joinTableOtherForeignKey: relationship('tagsWithLongNameForTheTest').joinTable.otherConstraintName,
        backReferenceColumn: relationship(backReference).columnName,
        backReferenceForeignKey: relationship(backReference).liquibaseForeignKeyName,
      };
    };

    describe('by default', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, entities as any);
      });

      it('should shorten them to the 63 characters of PostgreSQL', () => {
        expect(identifiers()).toEqual({
          uniqueField: 'ux_library_author_with_long_name__isbn_code_with_long_name_f_22',
          manyToOneForeignKey: 'fk_library_book_with_long_name___writer_with_long_name_fo_53_id',
          oneToOneUnique: { id: 'ux_library_book_with_long_name_f__cover_with_long_name_for_t_1f' },
          joinTable: 'rel_library_book_with_long_name_f__tags_with_long_name_for_t_34',
          joinTableForeignKey: 'fk_rel_library_book_with_long_n__library_book_with_long_n_31_id',
          joinTableOtherForeignKey: 'fk_rel_library_book_with_long_n__tags_with_long_name_for__fa_id',
          backReferenceColumn: 'library_author_with_long_n_as_books_written_with_long_nam_50',
          backReferenceForeignKey: 'fk_library_book_with_long_name___library_author_with_long_05_id',
        });
      });
    });

    describe('with skipCheckLengthOfIdentifier', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql', skipCheckLengthOfIdentifier: true }, entities as any);
      });

      it('should keep them whole', () => {
        const joinTable = 'rel_library_book_with_long_name_for_the_test__tags_with_long_name_for_the_test';
        expect(identifiers()).toEqual({
          uniqueField: 'ux_library_author_with_long_name_for_the_test__isbn_code_with_long_name_for_the_test',
          manyToOneForeignKey: 'fk_library_book_with_long_name_for_the_test__writer_with_long_name_for_the_test_id',
          oneToOneUnique: { id: 'ux_library_book_with_long_name_for_the_test__cover_with_long_name_for_the_test_id' },
          joinTable,
          joinTableForeignKey: `fk_${joinTable}__library_book_with_long_name_for_the_test_id`,
          joinTableOtherForeignKey: `fk_${joinTable}__tags_with_long_name_for_the_test_id`,
          backReferenceColumn: 'library_author_with_long_name_for_the_test_as_books_written_with_long_name_for_the_test',
          backReferenceForeignKey:
            'fk_library_book_with_long_name_for_the_test__library_author_with_long_name_for_the_test_as_books_written_with_long_name_for_the_test_id',
        });
      });
    });
  });

  describe('with TextBlob fields on PostgreSQL', () => {
    const postEntity = {
      name: 'Post',
      changelogDate: '20200101000000',
      fields: [
        { fieldName: 'title', fieldType: 'String' },
        { fieldName: 'content', fieldType: 'TextBlob' },
        { fieldName: 'summary', fieldType: 'TextBlob' },
        { fieldName: 'image', fieldType: 'ImageBlob' },
      ],
      relationships: [],
    };
    const changelog = (date: string) => `src/main/resources/config/liquibase/changelog/${date}_migrated_text_blob_large_objects_Post.xml`;
    const masterXml = 'src/main/resources/config/liquibase/master.xml';

    describe('when upgrading an application generated by 9.4.0', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [postEntity])
          .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '9.4.0' } } })
          .commitFiles();
      });

      it('should plan the migration of the large objects in the entity', () => {
        const { annotations } = JSON.parse(runResult.fs.read(`${runResult.cwd}/.jhipster/Post.json`));
        expect(annotations.textBlobLargeObjectsChangelogDate).toMatch(/^\d{14}$/);
        expect(annotations.textBlobLargeObjectsColumns).toBe('content,summary');
      });

      it('should write a PostgreSQL changeset for each TextBlob column', () => {
        const { annotations } = JSON.parse(runResult.fs.read(`${runResult.cwd}/.jhipster/Post.json`));
        const file = changelog(annotations.textBlobLargeObjectsChangelogDate);
        runResult.assertFileContent(
          file,
          `<changeSet id="${annotations.textBlobLargeObjectsChangelogDate}-content" author="jhipster" dbms="postgresql">`,
        );
        runResult.assertFileContent(
          file,
          `<changeSet id="${annotations.textBlobLargeObjectsChangelogDate}-summary" author="jhipster" dbms="postgresql">`,
        );
        runResult.assertFileContent(file, "SET content = convert_from(lo_get(content::bigint::oid), 'UTF8')");
        // Two rows can point to the same large object: it's unlinked once.
        runResult.assertFileContent(file, 'SELECT array_agg(DISTINCT m.oid) INTO large_objects');
        runResult.assertFileContent(file, '<columnExists tableName="post" columnName="content"/>');
        runResult.assertNoFileContent(file, 'image');
      });

      it('should add the changelog to the incremental section of master.xml', () => {
        const { annotations } = JSON.parse(runResult.fs.read(`${runResult.cwd}/.jhipster/Post.json`));
        runResult.assertFileContent(
          masterXml,
          new RegExp(
            `jhipster-needle-liquibase-add-constraints-changelog[\\s\\S]*${annotations.textBlobLargeObjectsChangelogDate}_migrated_text_blob_large_objects_Post\\.xml`,
          ),
        );
      });
    });

    it('should keep the emails of the initial users of an application of an older version', async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipClient: true })
        .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '9.5.0' } } })
        .commitFiles();
      expect(runResult.application!.initialUsers.map(({ email }) => email)).toEqual(['admin@localhost', 'user@localhost']);
    });

    for (const [jhipsterMigrations, migrated] of [
      [['plural-names'], true],
      [['plural-names', 'text-blob-large-objects'], false],
    ] as const) {
      it(`should ${migrated ? '' : 'not '}plan the migration of an application generated by a checkout with ${jhipsterMigrations}`, async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [postEntity])
          .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '10.0.0-beta.0+unreleased', jhipsterMigrations } } })
          .commitFiles();
        const { annotations } = runResult.fs.readJSON(join(runResult.cwd, '.jhipster/Post.json')) as any;
        expect(Boolean(annotations?.textBlobLargeObjectsChangelogDate)).toBe(migrated);
      });
    }

    describe('when regenerating an application that planned the migration', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [
            { ...postEntity, annotations: { textBlobLargeObjectsChangelogDate: '20261201000000' } },
          ])
          .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '10.0.0-beta.1' } } })
          .commitFiles();
      });

      it('should keep writing the changelog and adding it to master.xml', () => {
        runResult.assertFile(changelog('20261201000000'));
        runResult.assertFileContent(masterXml, '20261201000000_migrated_text_blob_large_objects_Post.xml');
      });
    });

    describe('when a TextBlob field was renamed after the migration was planned', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [
            {
              ...postEntity,
              fields: postEntity.fields.map(field => (field.fieldName === 'content' ? { ...field, fieldName: 'body' } : field)),
              annotations: { textBlobLargeObjectsChangelogDate: '20261201000000', textBlobLargeObjectsColumns: 'content,summary' },
            },
          ])
          .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '10.0.0-beta.1' } } })
          .commitFiles();
      });

      it('should keep the columns of the run that planned the migration', () => {
        const file = changelog('20261201000000');
        runResult.assertFileContent(file, '<changeSet id="20261201000000-content" author="jhipster" dbms="postgresql">');
        runResult.assertFileContent(file, '<columnExists tableName="post" columnName="content"/>');
        runResult.assertNoFileContent(file, 'body');
      });
    });

    describe('when generating a new application', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({ skipClient: true, prodDatabaseType: 'postgresql' }, [postEntity]);
      });

      it('should not plan the migration', () => {
        runResult.assertNoFileContent(masterXml, 'migrated_text_blob_large_objects');
        runResult.assertNoFileContent('.jhipster/Post.json', 'textBlobLargeObjectsChangelogDate');
      });
    });

    describe('when upgrading an application generated by 9.4.0 with MySQL', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipClient: true, prodDatabaseType: 'mysql' }, [postEntity])
          .withFiles({ '.yo-rc.json': { 'generator-jhipster': { jhipsterVersion: '9.4.0' } } })
          .commitFiles();
      });

      it('should not plan the migration', () => {
        runResult.assertNoFileContent(masterXml, 'migrated_text_blob_large_objects');
        runResult.assertNoFileContent('.jhipster/Post.json', 'textBlobLargeObjectsChangelogDate');
      });
    });
  });

  describe('with maven', () => {
    before(async () => {
      await helpers.runJHipster('app').withJHipsterConfig({ buildTool: 'maven', skipClient: true });
    });

    it('should match the liquibase-maven-plugin snapshot', () => {
      expect(getLiquibaseMavenPlugin()).toMatchSnapshot();
    });
    it('should add the hibernate extension with hibernate pinned to the application version', () => {
      const plugin = getLiquibaseMavenPlugin();
      expect(plugin).toContain('<artifactId>liquibase-hibernate7</artifactId>');
      expect(plugin).toMatch(/<artifactId>hibernate-core<\/artifactId>\s*<version>\$\{hibernate.version\}<\/version>/);
      expect(plugin).toMatch(/<artifactId>hibernate-envers<\/artifactId>\s*<version>\$\{hibernate.version\}<\/version>/);
    });
  });

  describe('with maven and a reactive application', () => {
    before(async () => {
      await helpers.runJHipster('app').withJHipsterConfig({ buildTool: 'maven', skipClient: true, reactive: true });
    });

    it('should match the liquibase-maven-plugin snapshot', () => {
      expect(getLiquibaseMavenPlugin()).toMatchSnapshot();
    });
    it('should not add the hibernate extension, which needs JPA entities', () => {
      const plugin = getLiquibaseMavenPlugin();
      expect(plugin).not.toContain('liquibase-hibernate');
      expect(plugin).not.toContain('hibernate-core');
      expect(plugin).not.toContain('hibernate-envers');
    });
  });

  describe('with gradle', () => {
    before(async () => {
      await helpers.runJHipster('app').withJHipsterConfig({ buildTool: 'gradle', skipClient: true });
    });

    it('should match the gradle liquibase file snapshot', () => {
      expect(runResult.getSnapshot('**/gradle/liquibase.gradle')).toMatchSnapshot();
    });
    it('should find the changelogs and the entities for the gradle tasks', () => {
      runResult.assertFileContent('gradle/liquibase.gradle', 'searchPath ".,src/main/resources/"');
      runResult.assertFileContent('gradle/liquibase.gradle', 'liquibaseRuntime sourceSets.main.output');
      runResult.assertFileContent('gradle/liquibase.gradle', 'liquibaseRuntime "org.liquibase.ext:liquibase-hibernate7:');
    });
    it('should not set contexts in the main activity, since generate-changelog writes them to the changesets', () => {
      expect(getGradleLiquibaseMainActivity()).not.toContain('contexts');
    });
    it('should exclude the test-only table from the diff', () => {
      runResult.assertFileContent('gradle/liquibase.gradle', 'excludeObjects "(?i)jhi_date_time_wrapper"');
    });
  });

  describe('with gradle and neo4j', () => {
    before(async () => {
      await helpers
        .runJHipster('app')
        .withJHipsterConfig({ buildTool: 'gradle', skipClient: true, databaseType: 'neo4j', databaseMigration: 'liquibase' });
    });

    it('should match the gradle liquibase file snapshot', () => {
      expect(runResult.getSnapshot('**/gradle/liquibase.gradle')).toMatchSnapshot();
    });
    it('should not exclude objects from the diff', () => {
      runResult.assertNoFileContent('gradle/liquibase.gradle', 'excludeObjects');
    });
  });

  describe('with gradle and cassandra', () => {
    before(async () => {
      await helpers
        .runJHipster('app')
        .withJHipsterConfig({ buildTool: 'gradle', skipClient: true, databaseType: 'cassandra', databaseMigration: 'liquibase' });
    });

    it('should match the gradle liquibase file snapshot', () => {
      expect(runResult.getSnapshot('**/gradle/liquibase.gradle')).toMatchSnapshot();
    });
    it('should not exclude objects from the diff', () => {
      runResult.assertNoFileContent('gradle/liquibase.gradle', 'excludeObjects');
    });
  });

  describe('with gradle and a reactive application', () => {
    before(async () => {
      await helpers.runJHipster('app').withJHipsterConfig({ buildTool: 'gradle', skipClient: true, reactive: true });
    });

    it('should match the gradle liquibase file snapshot', () => {
      expect(runResult.getSnapshot('**/gradle/liquibase.gradle')).toMatchSnapshot();
    });
    it('should not add the hibernate reference, which needs JPA entities', () => {
      runResult.assertFileContent('gradle/liquibase.gradle', 'searchPath ".,src/main/resources/"');
      runResult.assertNoFileContent('gradle/liquibase.gradle', 'sourceSets.main.output');
      runResult.assertNoFileContent('gradle/liquibase.gradle', 'liquibase-hibernate');
    });
  });
});
