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

import { testBootstrapEntities } from '../../../../test/support/bootstrap-tests.ts';
import type { Entity as ClientEntity } from '../../types.d.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, runResult } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true, sbsBlueprintOnly: true }));

  it('bootstrap migration', async () => {
    await helpers
      .runJHipster('jhipster:bootstrap-application-client')
      .prepareEnvironment()
      .withMockedGenerators(['jhipster:client:bootstrap']);
    expect(runResult.getComposedGenerators()).toContain('jhipster:client:bootstrap');
  });

  describe('the samples of the primary key', () => {
    const pattern = '^[a-z0-9]+(-[a-z0-9]+)*$';

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Screen',
          fields: [
            {
              fieldName: 'slug',
              fieldType: 'String',
              options: { id: true },
              fieldValidateRules: ['pattern', 'maxlength'],
              fieldValidateRulesPattern: pattern,
              fieldValidateRulesMaxlength: 100,
            },
          ],
        },
        { name: 'Code', fields: [{ fieldName: 'code', fieldType: 'String', options: { id: true } }] },
      ]);
    });

    it('should draw the samples of an id, which follow its rules', () => {
      const samples = (runResult.entities!.Screen as ClientEntity).primaryKey!.tsSampleValues!.map((sample: string | number) =>
        JSON.parse(String(sample).replaceAll("'", '"')),
      );
      expect(samples).toHaveLength(2);
      expect(samples[0]).not.toEqual(samples[1]);
      for (const sample of samples) {
        expect(sample).toMatch(new RegExp(pattern));
        expect(sample.length).toBeLessThanOrEqual(100);
      }
    });

    it('should draw the samples of an id without validations', () => {
      const [first, second] = (runResult.entities!.Code as ClientEntity).primaryKey!.tsSampleValues!;
      expect(first).not.toEqual(second);
      expect([first, second]).not.toEqual(["'ABC'", "'CBA'"]);
    });
  });

  describe('the fields the update form requires', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Code',
          fields: [
            { fieldName: 'code', fieldType: 'String', options: { id: true } },
            { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required'] },
            { fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required'] },
            { fieldName: 'notes', fieldType: 'String' },
            { fieldName: 'size', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 10 },
          ],
        },
        { name: 'Generated', fields: [{ fieldName: 'name', fieldType: 'String' }] },
      ]);
    });

    const fieldsOf = (entityName: string, property: 'clientFormRequired' | 'clientFormValidate') =>
      Object.fromEntries((runResult.entities![entityName] as ClientEntity).fields.map(field => [field.fieldName, field[property]]));

    it('should require an id the application does not generate and a required field but a boolean', () => {
      expect(fieldsOf('Code', 'clientFormRequired')).toEqual({ code: true, name: true, active: false, notes: false, size: false });
    });

    it('should not require an id the application generates', () => {
      expect(fieldsOf('Generated', 'clientFormRequired')).toEqual({ id: false, name: false });
    });

    it('should validate a field the backend validates and a field the form requires, an id with its default pattern included', () => {
      // A String without a max length gets the default one, which the backend validates.
      expect(fieldsOf('Code', 'clientFormValidate')).toEqual({ code: true, name: true, active: true, notes: true, size: true });
      expect(fieldsOf('Generated', 'clientFormValidate')).toEqual({ id: false, name: true });
    });
  });

  describe('filterEntitiesAndPropertiesForClient', () => {
    // A field the clients skip, which the entity files declare.
    const hiddenField = { fieldName: 'hidden', fieldType: 'String', skipClient: true };

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [{ name: 'Foo', fields: [{ fieldName: 'shown', fieldType: 'String' }, hiddenField] }]);
    });

    it('should leave out the fields the clients skip', () => {
      const { application, entities } = runResult;
      const [foo] = application!.filterEntitiesAndPropertiesForClient!([entities!.Foo as ClientEntity]);
      expect(foo.fields.map(field => field.fieldName)).toEqual(['id', 'shown']);
    });
    it('should keep the fields of the entity', () => {
      expect(runResult.entities!.Foo.fields!.map(field => field.fieldName)).toEqual(['id', 'shown', 'hidden']);
    });

    describe('with an enum field the clients skip', () => {
      const secretField = { fieldName: 'secret', fieldType: 'Hidden', fieldValues: 'ALPHA,BETA', skipClient: true };

      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({}, [
            { name: 'Foo', fields: [{ fieldName: 'color', fieldType: 'Color', fieldValues: 'RED,GREEN' }, secretField] },
          ]);
      });

      it('should list the values of the enums of the other fields only', () => {
        expect((runResult.entities!.Foo as ClientEntity).enumTypeFields!.map(field => field.fieldName)).toEqual(['color']);
      });
    });

    describe('with fields the clients skip that are the only ones of their type', () => {
      const anyFieldProperties = (entity: ClientEntity) =>
        Object.fromEntries(Object.entries(entity).filter(([key, value]) => key.startsWith('anyField') && value));

      const skippedFields = [
        { fieldName: 'moment', fieldType: 'Instant', skipClient: true },
        { fieldName: 'day', fieldType: 'LocalDate', skipClient: true },
        { fieldName: 'span', fieldType: 'Duration', skipClient: true },
        { fieldName: 'picture', fieldType: 'ImageBlob', skipClient: true },
        { fieldName: 'noted', fieldType: 'String', documentation: 'A note', skipClient: true },
      ];

      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig({}, [
          { name: 'Foo', fields: [{ fieldName: 'shown', fieldType: 'String' }, ...skippedFields] },
          {
            name: 'Bar',
            fields: [
              { fieldName: 'picture', fieldType: 'ImageBlob' },
              { fieldName: 'day', fieldType: 'LocalDate' },
            ],
          },
        ]);
      });

      it('should derive the anyField properties from the fields that are left', () => {
        const { application, entities } = runResult;
        const [foo] = application!.filterEntitiesAndPropertiesForClient!([entities!.Foo as ClientEntity]);
        expect(anyFieldProperties(foo)).toEqual({});
      });
      it('should keep the anyField properties of the entity', () => {
        expect(anyFieldProperties(runResult.entities!.Foo as ClientEntity)).toEqual({
          anyFieldHasDocumentation: true,
          anyFieldHasFileBasedContentType: true,
          anyFieldHasImageContentType: true,
          anyFieldIsBlobDerived: true,
          anyFieldIsDateDerived: true,
          anyFieldIsDuration: true,
          anyFieldIsInstant: true,
          anyFieldIsLocalDate: true,
          anyFieldIsTimeDerived: true,
        });
      });
      it('should keep the content type field of a blob as a hidden field, and the anyField properties', () => {
        const { application, entities } = runResult;
        const [bar] = application!.filterEntitiesAndPropertiesForClient!([entities!.Bar as ClientEntity]);
        expect(bar.fields.map(field => [field.fieldName, Boolean(field.hidden)])).toEqual([
          ['id', false],
          ['picture', false],
          ['pictureContentType', true],
          ['day', false],
        ]);
        expect(anyFieldProperties(bar)).toEqual(anyFieldProperties(entities!.Bar as ClientEntity));
        expect(bar.anyFieldHasImageContentType).toBe(true);
      });
    });
  });

  describe('withAdminUi', () => {
    const run = (config: Record<string, unknown>) => helpers.runJHipster(generator).withJHipsterConfig(config);

    it('should default to true with a Spring Boot backend', async () => {
      await run({});
      expect(runResult.application?.withAdminUi).toBe(true);
    });

    it('should default to false with another backend', async () => {
      await run({ backendType: 'Other' });
      expect(runResult.application?.withAdminUi).toBe(false);
    });

    it('should keep the value set for another backend', async () => {
      await run({ backendType: 'Other', withAdminUi: true });
      expect(runResult.application?.withAdminUi).toBe(true);
    });

    it('should default to false in a microservice', async () => {
      await run({ applicationType: 'microservice' });
      expect(runResult.application?.withAdminUi).toBe(false);
    });
  });

  describe('prettierFolders', () => {
    const prettierFoldersFor = async (config: Record<string, unknown>, application: Record<string, unknown> = {}) => {
      await helpers.runJHipster(generator).withSharedApplication(application).withJHipsterConfig(config);
      return runResult.application!.prettierFolders;
    };

    it('should format the sources of the client', async () => {
      expect(await prettierFoldersFor({ clientFramework: 'angular' })).toContain('src/main/webapp/**/');
      expect(await prettierFoldersFor({ clientFramework: 'angular', clientRootDir: 'client/' })).toContain('client/src/**/');
    });

    it('should not format them without a client', async () => {
      expect(await prettierFoldersFor({ clientFramework: 'no' })).not.toContain('src/main/webapp/**/');
    });

    it('should not add the sources a folder already formats', async () => {
      expect(await prettierFoldersFor({ clientFramework: 'angular' }, { prettierFolders: ['', 'src/**/'] })).toEqual(['', 'src/**/']);
    });
  });

  describe('with', () => {
    describe('default config', () => {
      before(async () => {
        await helpers.runJHipster(generator).withJHipsterConfig();
      });

      it('should succeed - snapshot', () => {
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
{
  ".yo-rc.json": {
    "contents": "{
  "generator-jhipster": {
    "baseName": "jhipster",
    "creationTimestamp": 1577836800000,
    "entities": []
  }
}
",
    "stateCleared": "modified",
  },
}
`);
      });
    });
  });

  testBootstrapEntities(generator);

  describe('with enum names colliding with an import of the form', () => {
    for (const [clientFramework, enumName, expected] of [
      ['react', 'Row', 'RowEnum'],
      ['react', 'Tooltip', 'TooltipEnum'],
      ['react', 'Date', 'DateEnum'],
      ['vue', 'Row', 'Row'],
    ]) {
      it(`should import ${enumName} as ${expected} in the ${clientFramework} client`, async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators({ except: ['jhipster:angular:bootstrap', 'jhipster:react:bootstrap', 'jhipster:vue:bootstrap'] })
          .withMockedSource()
          .withJHipsterConfig({ clientFramework } as any, [
            {
              name: 'Seat',
              changelogDate: '20200101000000',
              fields: [{ fieldName: 'kind', fieldType: enumName, fieldValues: 'ONE,TWO' }],
            } as any,
          ]);
        const { fieldType, enumClientName } = (runResult.entities!.Seat as any).fields.find(({ fieldName }: any) => fieldName === 'kind');
        expect({ fieldType, enumClientName }).toEqual({ fieldType: enumName, enumClientName: expected });
      });
    }
  });

  it('should not import an enum by the name of another enum of the entity', async () => {
    const enumField = (fieldName: string, fieldType: string) => ({ fieldName, fieldType, fieldValues: 'ONE,TWO' });
    await helpers
      .runJHipster(generator)
      .withMockedJHipsterGenerators({ except: ['jhipster:react:bootstrap'] })
      .withMockedSource()
      .withJHipsterConfig({ clientFramework: 'react' } as any, [
        { name: 'Seat', changelogDate: '20200101000000', fields: [enumField('kind', 'Date'), enumField('other', 'DateEnum')] } as any,
      ]);
    const names = (runResult.entities!.Seat as any).fields.map(({ enumClientName }: any) => enumClientName).filter(Boolean);
    expect(names).toEqual(['DateEnumEnum', 'DateEnum']);
  });

  describe('the field the list is searched by', () => {
    const field = (fieldName: string, config: object = {}) => ({ fieldName, fieldType: 'String', ...config });
    const fields = [
      field('code', { options: { id: true } }),
      field('amount', { fieldType: 'Integer' }),
      field('status', { fieldType: 'Status', fieldValues: 'OPEN,CLOSED' }),
      field('description', { fieldType: 'TextBlob' }),
      field('internal', { options: { hidden: true } }),
      field('computed', { transient: true }),
      field('name'),
      field('title', { fieldValidateRules: ['required'] }),
    ];
    const filter = { jpaMetamodelFiltering: true, service: 'serviceClass' };

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig(
        { clientFramework: 'react', searchEngine: 'elasticsearch' } as any,
        [
          { name: 'Filtered', ...filter, searchEngine: 'no', fields },
          { name: 'NotFiltered', searchEngine: 'no', fields },
          { name: 'Searched', ...filter, searchEngine: 'elasticsearch', fields },
          { name: 'WithoutText', ...filter, searchEngine: 'no', fields: fields.slice(0, -2) },
        ] as any[],
      );
    });

    for (const [entityName, expected] of [
      ['Filtered', 'name'],
      ['NotFiltered', undefined],
      ['Searched', undefined],
      ['WithoutText', undefined],
    ] as const) {
      it(`should be ${expected ?? 'none'} in ${entityName}`, () => {
        expect((runResult.entities![entityName] as ClientEntity).clientListSearchField?.fieldName).toBe(expected);
      });
    }
  });
});
