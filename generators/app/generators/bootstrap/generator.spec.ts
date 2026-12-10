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
import { basename, resolve } from 'node:path';

import { fieldTypes } from '../../../../lib/jhipster/index.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result as runResult } from '#testing';

const {
  CommonDBTypes: { UUID },
} = fieldTypes;

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

const expectedField = () => ({
  generateFakeData: expect.any(Function),

  entity: expect.any(Object),
});

const expectedPrimaryKeyId = () => ({
  field: expect.any(Object),
});

const expectedPrimaryKey = (primaryKey: any) => ({
  ownFields: expect.any(Array),
  fields: expect.any(Array),
  derivedFields: expect.any(Array),
  ids: primaryKey.ids.map(expectedPrimaryKeyId),
});

const expectedEntity = (entity: any) => ({
  faker: expect.any(Object),
  generateFakeData: expect.any(Function),
  resetFakerSeed: expect.any(Function),

  otherEntities: expect.any(Array),
  reactiveEagerRelations: expect.any(Array),
  reactiveRegularEagerRelations: expect.any(Array),

  restProperties: expect.any(Array),
  restDomainFields: expect.any(Array),
  // The fields and the relationships the spring-boot bootstrap filters by.
  entityJavaFilterableProperties: expect.any(Array),
  entityClientFormFields: expect.any(Array),
  entityClientListFields: expect.any(Array),

  fields: entity?.fields?.map(expectedField),
  // The fields of the user by their name, which the fields above print.
  ...(entity?.fieldsByName ? { fieldsByName: expect.any(Object) } : {}),
  relationships: expect.any(Array),
  primaryKey: expectedPrimaryKey(entity.primaryKey),
  reactiveOtherEntities: expect.any(Set),
  reactiveUniqueEntityTypes: expect.any(Set),
});

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  // describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  it('bootstrap migration', async () => {
    await helpers.runJHipster('jhipster:bootstrap-application').prepareEnvironment().withMockedGenerators(['jhipster:app:bootstrap']);
    expect(runResult.getComposedGenerators()).toContain('jhipster:app:bootstrap');
  });

  describe('with skipServer', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedGenerators(['jhipster:server:bootstrap']).withJHipsterConfig({ skipServer: true });
    });

    it('should not compose the server bootstrap', () => {
      runResult.assertGeneratorNotComposed('jhipster:server:bootstrap');
    });
  });

  describe('with the skipServer option of a first run', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedGenerators(['jhipster:server:bootstrap']).withOptions({ skipServer: true });
    });

    it('should not compose the server bootstrap', () => {
      runResult.assertGeneratorNotComposed('jhipster:server:bootstrap');
    });
  });

  describe('with skipServer and entities', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedGenerators(['jhipster:server:bootstrap', 'jhipster:base-application:database-bootstrap'])
        .withJHipsterConfig({ skipServer: true, databaseType: 'mongodb', searchEngine: 'elasticsearch' }, [
          {
            name: 'Author',
            changelogDate: '20200101000000',
            searchEngine: 'elasticsearch',
            fields: [{ fieldName: 'name', fieldType: 'String' }],
            relationships: [{ relationshipName: 'book', otherEntityName: 'book', relationshipType: 'one-to-many' }],
          },
          { name: 'Book', changelogDate: '20200101000100', fields: [{ fieldName: 'title', fieldType: 'String' }] },
        ] as any);
    });

    it('should not compose the database bootstrap', () => {
      runResult.assertGeneratorNotComposed('jhipster:base-application:database-bootstrap');
    });

    it('should add the other side of the relationships', () => {
      expect(runResult.entities!.Book.relationships!.map(({ relationshipName }) => relationshipName)).toEqual(['authorAsBook']);
    });

    it('should prepare the search of the entities', () => {
      expect(runResult.entities!.Author).toMatchObject({ searchEngine: 'elasticsearch', searchEngineAny: true });
    });

    it('should give the entities and the user the default id type', () => {
      expect((runResult.application as any).defaultIdType).toBe('Long');
      expect((runResult.entities!.Author as any).primaryKey.type).toBe('Long');
      expect((runResult.application as any).user.primaryKey.type).toBe('Long');
    });
  });

  describe('with', () => {
    describe('default config', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({}, [
          {
            name: 'EntityA',
            changelogDate: '20220129025419',
            dto: 'mapstruct',
            fields: [
              {
                fieldName: 'id',
                fieldType: UUID,
              },
              {
                fieldName: 'name',
                fieldType: 'String',
              },
              {
                fieldName: 'details',
                fieldType: 'String',
                options: {
                  mapstructExpression: 'java(s.getName())',
                },
              },
            ],
          },
          {
            name: 'User',
            changelogDate: '20220129025420',
            fields: [
              {
                fieldName: 'id',
                fieldType: UUID,
              },
            ],
          },
        ]);
      });

      it('should write files - snapshot', () => {
        expect(runResult.getSnapshot('**/{.jhipster/**, entities.json}')).toMatchInlineSnapshot(`
{
  ".jhipster/EntityA.json": {
    "contents": "{
  "annotations": {
    "changelogDate": "20220129025419"
  },
  "dto": "mapstruct",
  "fields": [
    {
      "fieldName": "id",
      "fieldType": "UUID"
    },
    {
      "fieldName": "name",
      "fieldType": "String"
    },
    {
      "fieldName": "details",
      "fieldType": "String",
      "options": {
        "mapstructExpression": "java(s.getName())"
      }
    }
  ],
  "name": "EntityA",
  "relationships": []
}
",
    "stateCleared": "modified",
  },
  ".jhipster/User.json": {
    "contents": "{
  "annotations": {
    "changelogDate": "20220129025420"
  },
  "fields": [
    {
      "fieldName": "id",
      "fieldType": "UUID"
    }
  ],
  "name": "User",
  "relationships": []
}
",
    "stateCleared": "modified",
  },
}
`);
      });
      it('should prepare entities - snapshot', () => {
        expect(Object.keys(runResult.entities!)).toMatchInlineSnapshot(`
[
  "UserManagement",
  "Authority",
  "EntityA",
  "User",
]
`);
      });
      it('should prepare User - snapshot', () => {
        const entity = runResult.entities!.User;
        expect(entity).toMatchSnapshot(expectedEntity(entity));
      });
      it('should prepare EntityA - snapshot', () => {
        const entity = runResult.entities!.EntityA;
        expect(entity).toMatchSnapshot(expectedEntity(entity));
      });
    });

    describe('skipUserManagement', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig(
          {
            skipUserManagement: true,
          },
          [
            {
              name: 'EntityA',
              changelogDate: '20220129025419',
              fields: [
                {
                  fieldName: 'id',
                  fieldType: UUID,
                },
              ],
              annotations: {
                angularJSSuffix: 'js-suffix',
              },
            },
          ],
        );
      });

      it('should write files - snapshot', () => {
        expect(runResult.getSnapshot('**/{.jhipster/**, entities.json}')).toMatchInlineSnapshot(`
{
  ".jhipster/EntityA.json": {
    "contents": "{
  "annotations": {
    "angularJSSuffix": "js-suffix",
    "changelogDate": "20220129025419"
  },
  "fields": [
    {
      "fieldName": "id",
      "fieldType": "UUID"
    }
  ],
  "name": "EntityA",
  "relationships": []
}
",
    "stateCleared": "modified",
  },
}
`);
      });
      it('should prepare entities - snapshot', () => {
        expect(Object.keys(runResult.entities!)).toMatchInlineSnapshot(`
[
  "EntityA",
]
`);
      });
      it('should prepare EntityA - snapshot', () => {
        const entity = runResult.entities!.EntityA;
        expect(entity).toMatchSnapshot(expectedEntity(entity));
      });
    });
  });

  describe('with an entity that has a readonly field that is required', () => {
    const readonlyRequiredEntity = () => ({
      name: 'EntityA',
      changelogDate: '20220129025419',
      fields: [
        {
          fieldName: 'id',
          fieldType: UUID,
        },
        {
          fieldName: 'name',
          fieldType: 'String',
          options: {
            readonly: true,
          },
          fieldValidateRules: ['required'],
        } as any,
      ],
    });

    it('should reject the entity of a JPA application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [readonlyRequiredEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).rejects.toThrow(/A readonly field can't be required/);
    });

    it('should accept the entity of a MongoDB application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ databaseType: 'mongodb' }, [readonlyRequiredEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });

    it('should accept the entity of a reactive application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ reactive: true }, [readonlyRequiredEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });

    it('should accept the entity of an application without a server', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipServer: true }, [readonlyRequiredEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });
  });

  describe('with an entity that has a readonly field that is unique', () => {
    const readonlyUniqueEntity = () => ({
      name: 'EntityA',
      changelogDate: '20220129025419',
      fields: [
        {
          fieldName: 'id',
          fieldType: UUID,
        },
        {
          fieldName: 'name',
          fieldType: 'String',
          options: {
            readonly: true,
          },
          fieldValidateRules: ['unique'],
        } as any,
      ],
    });

    it('should reject the entity of a JPA application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [readonlyUniqueEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).rejects.toThrow(/A readonly field can't be unique/);
    });

    it('should accept the entity of a MongoDB application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ databaseType: 'mongodb' }, [readonlyUniqueEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });

    it('should accept the entity of a reactive application', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ reactive: true }, [readonlyUniqueEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });

    it('should accept the entity of an application without a server', async () => {
      const run = helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipServer: true }, [readonlyUniqueEntity()])
        .withSkipWritingPriorities()
        .withMockedJHipsterGenerators()
        .withOptions({ skipChecks: false });
      await expect(run).resolves.toBeDefined();
    });
  });
});
