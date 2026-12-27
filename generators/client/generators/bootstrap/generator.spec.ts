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

  describe('reserved client entity names', () => {
    const runBootstrap = (config: Record<string, unknown>, entities: { name: string; skipClient?: boolean; angularJSSuffix?: string }[]) =>
      helpers.runJHipster(generator).withJHipsterConfig(config, entities).withMockedGenerators(['jhipster:bootstrap-application']);

    it('should suffix Angular reserved entity names while preserving safe, skipClient, and explicit-suffix names', async () => {
      await runBootstrap({ clientFramework: 'angular' }, [
        { name: 'Router' },
        { name: 'Alert' },
        { name: 'Modal' },
        { name: 'Dayjs' },
        { name: 'DataUtils' },
        { name: 'BankAccount' },
        { name: 'Filter', skipClient: true },
        { name: 'Link', angularJSSuffix: 'custom' },
      ]);

      expect(runResult.entities?.Router).toMatchObject({
        angularJSSuffix: 'jhi',
        entityAngularJSSuffix: '-jhi',
        entityTsName: 'RouterJhi',
        entityTsInstance: 'routerJhi',
        entityFileName: 'router-jhi',
        entityInstance: 'router',
      });
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'AlertJhi',
        entityTsInstance: 'alertJhi',
        entityFileName: 'alert-jhi',
        entityInstance: 'alert',
      });
      expect(runResult.entities?.Modal).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'ModalJhi',
        entityTsInstance: 'modalJhi',
      });
      expect(runResult.entities?.Dayjs).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'DayjsJhi',
        entityTsInstance: 'dayjsJhi',
      });
      expect(runResult.entities?.DataUtils).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'DataUtilsJhi',
        entityTsInstance: 'dataUtilsJhi',
      });
      expect(runResult.entities?.BankAccount).toMatchObject({
        entityTsName: 'BankAccount',
        entityTsInstance: 'bankAccount',
      });
      expect(runResult.entities?.BankAccount?.angularJSSuffix).toBeUndefined();
      expect(runResult.entities?.Filter).toMatchObject({
        skipClient: true,
      });
      expect(runResult.entities?.Filter?.angularJSSuffix).toBeUndefined();
      expect(runResult.entities?.Link).toMatchObject({
        angularJSSuffix: 'custom',
        entityTsName: 'LinkCustom',
        entityTsInstance: 'linkCustom',
      });
    });

    it('should suffix React reserved entity names only for React conflicts', async () => {
      await runBootstrap({ clientFramework: 'react' }, [
        { name: 'Route' },
        { name: 'Settings' },
        { name: 'Authentication' },
        { name: 'Router' },
      ]);

      expect(runResult.entities?.Route).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'RouteJhi',
        entityTsInstance: 'routeJhi',
        entityInstance: 'route',
      });
      expect(runResult.entities?.Settings).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'SettingsJhi',
        entityTsInstance: 'settingsJhi',
        entityInstance: 'settings',
      });
      expect(runResult.entities?.Authentication).toMatchObject({
        angularJSSuffix: 'jhi',
        entityTsName: 'AuthenticationJhi',
        entityTsInstance: 'authenticationJhi',
      });
      expect(runResult.entities?.Router).toMatchObject({
        entityTsName: 'Router',
        entityTsInstance: 'router',
      });
      expect(runResult.entities?.Router?.angularJSSuffix).toBeUndefined();
    });

    it('should suffix Vue reserved entity names for route, script-setup, and DOM global conflicts', async () => {
      await runBootstrap({ clientFramework: 'vue' }, [
        { name: 'Home' },
        { name: 'Login' },
        { name: 'Alert' },
        { name: 'Entity' },
        { name: 'Input' },
      ]);

      for (const name of ['Home', 'Login', 'Alert', 'Entity', 'Input']) {
        expect(runResult.entities?.[name]).toMatchObject({
          angularJSSuffix: 'jhi',
          entityTsName: `${name}Jhi`,
        });
      }
    });

    it('should use custom jhiPrefix when safe, fall back to entity on collision or invalid prefix, and skip clientFramework no', async () => {
      await runBootstrap({ clientFramework: 'angular', jhiPrefix: 'acme' }, [{ name: 'Alert' }]);
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'acme',
        entityTsName: 'AlertAcme',
        entityTsInstance: 'alertAcme',
      });

      await runBootstrap({ clientFramework: 'angular', jhiPrefix: 'utils' }, [{ name: 'Data' }]);
      expect(runResult.entities?.Data).toMatchObject({
        angularJSSuffix: 'entity',
        entityTsName: 'DataEntity',
        entityTsInstance: 'dataEntity',
      });

      await runBootstrap({ clientFramework: 'angular', jhiPrefix: '---' }, [{ name: 'Alert' }]);
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'entity',
        entityTsName: 'AlertEntity',
        entityTsInstance: 'alertEntity',
      });

      await runBootstrap({ clientFramework: 'angular' }, [{ name: 'Alert' }, { name: 'AlertJhi' }]);
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'entity',
        entityTsName: 'AlertEntity',
        entityTsInstance: 'alertEntity',
      });
      expect(runResult.entities?.AlertJhi).toMatchObject({
        entityTsName: 'AlertJhi',
      });

      await runBootstrap({ clientFramework: 'angular' }, [{ name: 'Alert' }, { name: 'AlertJhi' }, { name: 'AlertEntity' }]);
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'client',
        entityTsName: 'AlertClient',
        entityTsInstance: 'alertClient',
      });

      await runBootstrap({ clientFramework: 'angular', jhiPrefix: 'foo-bar' }, [
        { name: 'Alert' },
        { name: 'AlertFoo', angularJSSuffix: 'bar' },
      ]);
      expect(runResult.entities?.Alert).toMatchObject({
        angularJSSuffix: 'entity',
        entityTsName: 'AlertEntity',
        entityTsInstance: 'alertEntity',
      });

      await runBootstrap({ clientFramework: 'no' }, [{ name: 'Router' }]);
      expect(runResult.entities?.Router?.angularJSSuffix).toBeUndefined();
    });
  });

  testBootstrapEntities(generator);
});
