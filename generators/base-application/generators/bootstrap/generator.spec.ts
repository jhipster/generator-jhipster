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

  describe('with an @Id relationship and a field named as the id it gives', () => {
    const run = (fields: any[]) =>
      helpers.runJHipster(generator).withJHipsterConfig({}, [
        { name: 'Person', changelogDate: '20200101000100', fields: [], relationships: [] },
        {
          name: 'Profile',
          changelogDate: '20200101000200',
          fields,
          relationships: [
            {
              relationshipName: 'owner',
              otherEntityName: 'person',
              relationshipType: 'one-to-one',
              relationshipSide: 'left',
              id: true,
            },
          ],
        },
      ] as any[]);

    it('should tell the entity, the field and the relationship', async () => {
      await expect(run([{ fieldName: 'id', fieldType: 'Long' }])).rejects.toThrow(
        'The entity Profile has two ids named id: its field id, and the one of Person, which the @Id relationship owner gives it. Take the field id out of Profile to share the id of Person, or take @Id out of the relationship owner for Profile to have an id of its own.',
      );
    });

    it('should accept another field', async () => {
      await run([{ fieldName: 'bio', fieldType: 'String' }]);
      expect((result.entities as any).Profile.fields.map(({ fieldName }: any) => fieldName)).toEqual(['id', 'bio']);
    });
  });

  describe('with fields hidden from the clients', () => {
    const foo: any = {
      name: 'Foo',
      changelogDate: '20200101000100',
      fields: [
        { fieldName: 'annotated', fieldType: 'String', options: { hidden: true } },
        { fieldName: 'declared', fieldType: 'String', hidden: true },
        { fieldName: 'renamed', fieldType: 'String', options: { clientHidden: true } },
        { fieldName: 'shown', fieldType: 'String' },
        { fieldName: 'picture', fieldType: 'ImageBlob' },
      ],
    };
    let warn: ReturnType<typeof exnode.spyOn>;

    let hiddenFields: string[];

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [foo])
        .onGenerator(generator => {
          warn = exnode.spyOn(generator.log, 'warn');
          // A task a blueprint has before the ones of the generator.
          const tasks = (generator as any).preparingEachEntity;
          const readHiddenFields = ({ entity }: any) => {
            if (entity.name === 'Foo') {
              hiddenFields = entity.fields.filter((field: any) => field.hidden).map(({ fieldName }: any) => fieldName);
            }
          };
          Object.defineProperty(generator, 'preparingEachEntity', { value: { readHiddenFields, ...tasks } });
        });
    });

    it('should take the former name as the new one, and keep it as its alias', () => {
      const fields = (result.entities!.Foo.fields as any[]).filter(field => !field.id);
      expect(fields.map(({ fieldName, clientHidden, hidden }) => [fieldName, clientHidden, hidden])).toEqual([
        ['annotated', true, true],
        ['declared', true, true],
        ['renamed', true, true],
        ['shown', undefined, undefined],
        ['picture', undefined, undefined],
        ['pictureContentType', true, true],
      ]);
    });

    it('should tell the fields to rename, the ones of the project only', () => {
      const messages = warn.mock.calls
        .map((args: unknown[]) => String(args[0]))
        .filter((message: string) => message.includes('@ClientHidden'));
      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('The field annotation @Hidden is renamed to @ClientHidden, rename it in: Foo.annotated, Foo.declared.');
      expect(messages[0]).toContain('the API still gives its value');
      expect(messages[0]).toContain('use @RestHidden instead');
    });

    it('should give the former name to the blueprints preparing the entity, also of the content type of a blob', () => {
      expect(hiddenFields).toEqual(['annotated', 'declared', 'renamed', 'pictureContentType']);
    });

    it('should not rename them in the entity file', () => {
      result.assertJsonFileContent('.jhipster/Foo.json', { fields: foo.fields });
    });
  });

  describe('with a customized UserManagement', () => {
    let warn: ReturnType<typeof exnode.spyOn>;

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [
          {
            name: 'UserManagement',
            fields: [
              { fieldName: 'imageUrl', hidden: false },
              { fieldName: 'createdBy', options: { hidden: false } },
              { fieldName: 'phone', fieldType: 'String', options: { hidden: true } },
            ],
          } as any,
        ])
        .onGenerator(generator => {
          warn = exnode.spyOn(generator.log, 'warn');
        });
    });

    it('should take the former name of the fields over the default of the generator', () => {
      const fields = result.entities!.UserManagement.fields as any[];
      const isHidden = (name: string) => fields.find(({ fieldName }) => fieldName === name).clientHidden;
      expect(['imageUrl', 'createdBy', 'phone', 'id'].map(isHidden)).toEqual([false, false, true, true]);
    });

    it('should tell the fields the project has to rename', () => {
      const message = warn.mock.calls.map((args: unknown[]) => String(args[0])).find((text: string) => text.includes('@ClientHidden'));
      expect(message).toContain('rename it in: UserManagement.imageUrl, UserManagement.createdBy, UserManagement.phone.');
    });
  });

  describe('with fields the REST API does not have', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Foo',
          changelogDate: '20200101000100',
          fields: [
            { fieldName: 'secret', fieldType: 'String', options: { restHidden: true } },
            { fieldName: 'photo', fieldType: 'ImageBlob', options: { restHidden: true } },
            { fieldName: 'shown', fieldType: 'ImageBlob' },
          ],
        } as any,
      ]);
    });

    it('should leave them out of the clients, a blob with its content type', () => {
      const fields = (result.entities!.Foo.fields as any[]).filter(field => !field.id);
      expect(fields.map(({ fieldName, restHidden, skipClient }) => [fieldName, restHidden, skipClient])).toEqual([
        ['secret', true, true],
        ['photo', true, true],
        ['photoContentType', true, true],
        ['shown', undefined, undefined],
        ['shownContentType', undefined, undefined],
      ]);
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

  describe('with an entity of an older version, run alone like by the workspaces generators', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [{ name: 'Foo', changelogDate: '20200101000100', fields: [] } as any])
        .withSkipWritingPriorities();
    });

    it('should read its changelog date', () => {
      expect(result.entities!.Foo.changelogDate).toBe('20200101000100');
    });

    it('should not write the changelog date in the annotations, the migration generator moves it', () => {
      const { annotations } = result.fs.readJSON(join(result.cwd, '.jhipster/Foo.json')) as { annotations?: Record<string, string> };
      expect(annotations?.changelogDate).toBeUndefined();
    });
  });

  describe('with a field whose validations no value can satisfy', () => {
    const runWithField = (field: Record<string, unknown>, config: Record<string, unknown> = {}) =>
      helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true, ...config }, [
          { name: 'Foo', fields: [{ fieldName: 'bar', fieldType: 'String', ...field }] } as any,
        ])
        // The specs skip the checks by default.
        .withOptions({ skipChecks: false })
        .withSkipWritingPriorities();
    const reversed = { fieldValidateRules: ['minlength', 'maxlength'], fieldValidateRulesMinlength: 2, fieldValidateRulesMaxlength: 1 };
    const malformed = { fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '[a-z+' };

    it('should refuse a minimum greater than its maximum', async () => {
      await expect(runWithField(reversed)).rejects.toThrow(
        "The minlength (2) of the field 'bar' of the entity 'Foo' is greater than its maxlength (1): no value is valid.",
      );
    });

    it('should refuse a pattern that does not compile', async () => {
      await expect(runWithField(malformed)).rejects.toThrow(
        "The pattern of the field 'bar' of the entity 'Foo' does not compile as a JavaScript regular expression",
      );
    });

    it('should accept a pattern that does not compile when the application has no client', async () => {
      await expect(runWithField(malformed, { skipClient: true })).resolves.toBeDefined();
      await expect(runWithField(malformed, { clientFramework: 'no' })).resolves.toBeDefined();
    });

    it('should accept a pattern that compiles in the form the angular and vue clients take', async () => {
      const doubled = { fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`\\(` };
      await expect(runWithField(doubled, { clientFramework: 'angular' })).resolves.toBeDefined();
      await expect(runWithField(doubled, { clientFramework: 'vue' })).resolves.toBeDefined();
      await expect(runWithField(doubled, { clientFramework: 'react' })).rejects.toThrow('does not compile');
    });

    it('should accept them when the consistency checks are skipped', async () => {
      await expect(runWithField(reversed).withOptions({ skipConsistencyChecks: true })).resolves.toBeDefined();
    });
  });

  describe('with an entity of an older version with a changelog date and an incremental one', () => {
    it('should refuse the entity, as it does once the migration generator moved its date', async () => {
      await expect(
        helpers
          .runJHipster(generator)
          .withJHipsterConfig({ skipUserManagement: true }, [
            {
              name: 'Foo',
              changelogDate: '20200101000100',
              annotations: { incrementalChangelogDate: '20200101000200' },
              fields: [],
            } as any,
          ])
          .withSkipWritingPriorities(),
      ).rejects.toThrow('Entity Foo cannot have both changelogDate and incrementalChangelogDate.');
    });
  });

  describe('with an entity of a new application', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', annotations: { changelogDate: '20200101000100' }, fields: [] } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should declare no authority, ROLE_USER being the default', () => {
      result.assertNoFileContent('.jhipster/Foo.json', 'entityAuthority');
    });

    it('should prepare the writing authority as the default', () => {
      expect(result.entities!.Foo).toMatchObject({ entityAuthority: 'ROLE_USER', entityAuthorityFromDefault: true });
    });
  });

  describe('with entities declaring their authorities', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', annotations: { changelogDate: '20200101000100', entityReadAuthority: 'ROLE_VIEWER' }, fields: [] } as any,
          { name: 'Bar', annotations: { changelogDate: '20200101000200', entityAuthority: 'ROLE_USER' }, fields: [] } as any,
          {
            name: 'Baz',
            adminEntity: true,
            annotations: { changelogDate: '20200101000300', entityReadAuthority: 'ROLE_VIEWER' },
            fields: [],
          } as any,
        ])
        .withSkipWritingPriorities();
    });

    it('should prepare the default writing authority of an entity declaring only the reading one', () => {
      expect(result.entities!.Foo).toMatchObject({
        entityAuthority: 'ROLE_USER',
        entityAuthorityFromDefault: true,
        entityReadAuthority: 'ROLE_VIEWER',
      });
    });

    it('should keep the ROLE_ADMIN default of an entity of the administration reading it', () => {
      expect(result.entities!.Baz).toMatchObject({ entityAuthority: 'ROLE_ADMIN', entityAuthorityFromDefault: false });
    });

    it('should prepare a declared writing authority equal to the default as declared', () => {
      expect(result.entities!.Bar).toMatchObject({ entityAuthority: 'ROLE_USER', entityAuthorityFromDefault: false });
    });
  });

  describe('with an entity declaring an authority with a quote or a backslash', () => {
    for (const [option, authority] of [
      ['entityAuthority', "ROLE_O'BRIEN"],
      ['entityAuthority', 'ROLE_"QUOTED"'],
      ['entityReadAuthority', String.raw`ROLE_USER,ROLE_BACK\SLASH`],
    ]) {
      it(`should refuse the ${option} ${authority}`, async () => {
        await expect(
          helpers.runJHipster(generator).withJHipsterConfig({}, [{ name: 'Foo', annotations: { [option]: authority }, fields: [] } as any]),
        ).rejects.toThrow(`The ${option} of the entity Foo cannot contain quotes or backslashes: ${authority}`);
      });
    }
  });

  describe('with an entity with a default label', () => {
    const relationshipTo = (relationshipName: string, otherEntityField?: string) => ({
      relationshipName,
      relationshipType: 'many-to-one',
      relationshipSide: 'left',
      otherEntityName: 'client',
      otherEntityField,
    });
    const client = (defaultLabel?: string) => ({
      name: 'Client',
      annotations: { changelogDate: '20220129025419', defaultLabel },
      fields: ['name', 'code'].map(fieldName => ({ fieldName, fieldType: 'String' })),
    });
    const order = {
      name: 'Order',
      changelogDate: '20220129025420',
      fields: [],
      relationships: [relationshipTo('client'), relationshipTo('payer', 'code'), relationshipTo('agent', 'id')],
    };
    const shownFields = async (defaultLabel?: string) => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [client(defaultLabel), order] as any[]);
      return (result.entities!.Order.relationships as any[]).map(({ relationshipName, otherEntityField, relatedField }) => [
        relationshipName,
        otherEntityField,
        relatedField.fieldName,
      ]);
    };

    it('should show it in the relationships that tell no field', async () => {
      expect(await shownFields('name')).toEqual([
        ['client', 'name', 'name'],
        ['payer', 'code', 'code'],
        ['agent', 'id', 'id'],
      ]);
    });

    it('should show the id without one', async () => {
      expect((await shownFields())[0]).toEqual(['client', 'id', 'id']);
    });

    it('should take the generated id, and a field written with an upper case', async () => {
      expect((await shownFields('id'))[0]).toEqual(['client', 'id', 'id']);
      expect((await shownFields('Name'))[0]).toEqual(['client', 'name', 'name']);
    });

    it('should take the id of an entity that takes it from another one, and refuse a field it does not have', async () => {
      const profileLabels = async (defaultLabel: string) => {
        const profile = {
          name: 'Profile',
          annotations: { changelogDate: '20220129025421', defaultLabel },
          fields: [],
          relationships: [{ ...relationshipTo('client'), relationshipType: 'one-to-one', options: { id: true } }],
        };
        const owner = {
          name: 'Owner',
          changelogDate: '20220129025422',
          fields: [],
          relationships: [{ ...relationshipTo('profile'), otherEntityName: 'profile' }],
        };
        await helpers.runJHipster(generator).withJHipsterConfig({}, [client(), profile, owner] as any[]);
        const [{ otherEntityField, relatedField }] = result.entities!.Owner.relationships as any[];
        return [otherEntityField, relatedField.fieldName];
      };
      expect(await profileLabels('id')).toEqual(['id', 'id']);
      await expect(profileLabels('title')).rejects.toThrow('could not find the related field title');
    });

    it('should refuse one that is not a field of the entity', async () => {
      await expect(shownFields('title')).rejects.toThrow('The @DefaultLabel of the entity Client is not one of its fields: title');
    });
  });

  describe('with relationships written by an older version, run alone like by the workspaces generators', () => {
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

    it('should save no back reference name, the migration generator saves them', () => {
      result.assertNoFileContent('.jhipster/Order.json', 'backReferenceName');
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
