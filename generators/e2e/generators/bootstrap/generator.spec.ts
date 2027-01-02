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
import { basename, resolve } from 'node:path';

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  describe('with a client workspace', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap'] })
        .withJHipsterConfig({ clientFramework: 'angular', clientRootDir: 'client/' });
    });

    it('should prepare the e2e properties', () => {
      expect(result.application).toMatchObject({
        e2eNgBuilder: true,
        e2eDevServerHost: 'localhost',
        e2eWaitTimeout: 180000,
        clientNpmRun: 'npm run -w client/',
        clientNgCommand: 'npm exec -w client/ -- ng',
      });
    });
  });

  describe('with fields the REST API does not have', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap'] })
        .withJHipsterConfig({ clientFramework: 'angular' }, [
          {
            name: 'Company',
            changelogDate: '20220129025419',
            fields: [
              { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required'] },
              { fieldName: 'secret', fieldType: 'String', options: { restHidden: true } },
              { fieldName: 'photo', fieldType: 'ImageBlob', options: { restHidden: true } },
            ],
          } as any,
        ]);
    });

    it('should neither send nor fill them', () => {
      const { e2eTestEntity, e2eFakeData, e2eCreateTestFields } = result.entities!.Company as Record<string, any>;
      expect(Object.keys(e2eTestEntity)).toEqual(['name']);
      expect(Object.keys(e2eFakeData)).toEqual(['name']);
      expect(e2eCreateTestFields.map(({ fieldName }: any) => fieldName)).toEqual(['name']);
    });
  });

  describe('with entities of different authorities', () => {
    const entity = (name: string, config: Record<string, unknown> = {}) => ({ name, changelogDate: '20220129025419', ...config });
    const relationshipTo = (otherEntityName: string, otherEntityField = 'id', required = true) => ({
      relationshipName: 'other',
      otherEntityName,
      otherEntityField,
      relationshipType: 'many-to-one',
      relationshipSide: 'left',
      ...(required ? { relationshipValidateRules: 'required' } : {}),
    });

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap'] })
        .withJHipsterConfig({ clientFramework: 'angular' }, [
          entity('Open'),
          entity('AdminPage', { adminEntity: true }),
          entity('AdminPageOfUsers', { adminEntity: true, entityAuthority: 'ROLE_USER' }),
          entity('AdminWrite', { entityAuthority: 'ROLE_ADMIN', entityReadAuthority: 'ROLE_USER' }),
          entity('AdminRead', { entityReadAuthority: 'ROLE_ADMIN' }),
          entity('AdminOrCustom', { entityAuthority: 'ROLE_CUSTOM,ROLE_ADMIN' }),
          entity('AdminOrUser', { entityAuthority: 'ROLE_ADMIN,ROLE_USER' }),
          entity('UserWrite', { entityAuthority: 'ROLE_USER', entityReadAuthority: 'ROLE_ADMIN' }),
          entity('RequiresAdminWrite', { relationships: [relationshipTo('adminWrite')] }),
          entity('RelatedToAdminWrite', { relationships: [relationshipTo('adminWrite', 'id', false)] }),
          entity('RequiresOpen', { relationships: [relationshipTo('open')] }),
          entity('RequiresUser', { relationships: [relationshipTo('user', 'login')] }),
        ]);
    });

    it('should log in as the admin user only where the other user has no access', () => {
      const adminLogins = Object.fromEntries(
        Object.values(result.entities!)
          .filter(({ builtIn }: any) => !builtIn)
          .map(({ name, e2eAdminLogin }: any) => [name, e2eAdminLogin]),
      );
      expect(adminLogins).toEqual({
        Open: false,
        AdminPage: true,
        AdminPageOfUsers: true,
        AdminWrite: true,
        AdminRead: true,
        AdminOrCustom: true,
        AdminOrUser: false,
        UserWrite: false,
        RequiresAdminWrite: true,
        RelatedToAdminWrite: false,
        RequiresOpen: false,
        RequiresUser: false,
      });
    });
  });

  describe('with fake data in the database', () => {
    const prepareEntities = async (
      databaseFakeData: Record<string, unknown>[] | undefined,
      config: Record<string, unknown> = {},
      applicationConfig: Record<string, unknown> = {},
    ) => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap'] })
        .withSharedApplication(applicationConfig)
        .withJHipsterConfig({ clientFramework: 'angular' }, [
          {
            name: 'Company',
            changelogDate: '20220129025419',
            fields: [
              { fieldName: 'taxId', fieldType: 'String', fieldValidateRules: ['required', 'unique'] },
              { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required'] },
            ],
            databaseFakeData,
            ...config,
          } as any,
        ]);
      const { e2eTestEntitySample, e2eTestEntity, e2eFakeData, e2eFieldsFakeData, e2eSkipCreateTest } = result.entities!.Company as Record<
        string,
        any
      >;
      return { e2eTestEntitySample, e2eTestEntity, e2eFakeData, e2eFieldsFakeData, e2eSkipCreateTest };
    };
    const samplesOf = ({ e2eTestEntitySample, e2eTestEntity, e2eFakeData, e2eFieldsFakeData }: Record<string, any>) => [
      e2eTestEntitySample,
      e2eTestEntity,
      e2eFakeData,
      e2eFieldsFakeData,
    ];

    it('should not test with the values it has of a unique field', async () => {
      const samples = samplesOf(await prepareEntities(undefined));
      const used = samples.map(({ taxId }) => taxId);
      const updated = samplesOf(await prepareEntities(used.map(taxId => ({ taxId }))));
      for (const { taxId } of updated) {
        expect(taxId).toBeTruthy();
        expect(used).not.toContain(taxId);
      }
      expect(updated[3]).toBe(updated[2]);
    });

    it('should keep the values it does not have, and the ones of a field that is not unique', async () => {
      const samples = samplesOf(await prepareEntities(undefined));
      expect(samplesOf(await prepareEntities(samples.map(({ name }) => ({ taxId: 'another', name }))))).toEqual(samples);
    });

    it('should not create an entity without a value left', async () => {
      const fields = [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }];
      const { e2eSkipCreateTest, e2eFieldsFakeData } = await prepareEntities([{ active: true }, { active: false }], { fields });
      expect(e2eSkipCreateTest).toBe(true);
      // The skipped test is still written.
      expect(e2eFieldsFakeData).toEqual({});
    });

    it('should create an entity with the values of the rows that are not loaded', async () => {
      const fields = [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }];
      const rows = [{ active: true }, { active: false }];
      for (const [config, applicationConfig] of [
        [{ skipFakeData: true }, {}],
        [{}, { skipFakeData: true }],
      ]) {
        const { e2eTestEntity } = await prepareEntities(rows, { fields, ...config }, applicationConfig);
        expect(e2eTestEntity).toBeDefined();
      }
      expect((await prepareEntities(rows, { fields })).e2eTestEntity).toBeUndefined();
    });

    it('should not create an entity whose form repeats the default value of a unique field without a value left', async () => {
      const skips = async (field: Record<string, unknown>, values: unknown[]) => {
        const fields = [{ fieldName: 'status', fieldValidateRules: ['unique'], ...field }];
        return (
          await prepareEntities(
            values.map(status => ({ status })),
            { fields },
          )
        ).e2eSkipCreateTest;
      };
      const status = { fieldType: 'Status', fieldValues: 'OPEN,CLOSED' };
      expect(await skips({ ...status, options: { defaultValue: 'OPEN' } }, ['OPEN', 'CLOSED'])).toBe(true);
      expect(await skips(status, ['OPEN', 'CLOSED'])).toBe(false);
      // The database requires the value the form does not.
      expect(await skips({ ...status, options: { nullable: false } }, ['OPEN', 'CLOSED'])).toBe(true);
      expect(await skips({ fieldType: 'Boolean', options: { defaultValue: true } }, [true, false])).toBe(true);
      expect(await skips({ fieldType: 'Boolean' }, [true, false])).toBe(false);
    });

    it('should not create an entity requiring one without a value left', async () => {
      const required = (otherEntityName: string) => ({
        relationshipName: 'other',
        otherEntityName,
        relationshipType: 'many-to-one',
        relationshipSide: 'left',
        relationshipValidateRules: 'required',
      });
      const entity = (name: string, config: Record<string, unknown>) => ({ name, changelogDate: '20220129025419', fields: [], ...config });
      const fields = [{ fieldName: 'active', fieldType: 'Boolean', fieldValidateRules: ['required', 'unique'] }];
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap'] })
        .withJHipsterConfig({ clientFramework: 'angular' }, [
          entity('ANeedsFull', { relationships: [required('full')] }),
          entity('Full', { fields, databaseFakeData: [{ active: true }, { active: false }] }),
          entity('Free', {}),
          entity('NeedsFull', { relationships: [required('full')] }),
          entity('NeedsFree', { relationships: [required('free')] }),
        ] as any[]);
      const skips = (name: string) => (result.entities![name] as any).e2eSkipCreateTest;
      expect([skips('ANeedsFull'), skips('NeedsFull'), skips('NeedsFree')]).toEqual([true, true, false]);
    });
  });

  describe('with an id', () => {
    const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
    const idField = (config: Record<string, unknown>) => ({ fieldName: 'id', options: { id: true, autoGenerate: false }, ...config });
    const entity = (name: string, id: Record<string, unknown>) => ({
      name,
      changelogDate: '20220129025419',
      fields: [
        id,
        { fieldName: 'what', fieldType: 'String', fieldValidateRules: ['required'] },
        { fieldName: 'notes', fieldType: 'String' },
      ],
    });

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({
          except: ['jhipster:client:bootstrap', 'jhipster:common:bootstrap', 'jhipster:base-application:database-bootstrap'],
        })
        .withJHipsterConfig({ clientFramework: 'angular' }, [
          entity('UuidId', idField({ fieldType: 'UUID' })),
          entity(
            'TextId',
            idField({ fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^[A-Z]{3}[0-9]{2}$' }),
          ),
          entity(
            'NumberId',
            idField({ fieldType: 'Long', fieldValidateRules: ['min', 'max'], fieldValidateRulesMin: 5, fieldValidateRulesMax: 9 }),
          ),
          entity('GeneratedId', idField({ fieldType: 'UUID', options: { id: true, autoGenerate: true } })),
        ] as any[]);
    });

    const samplesOf = (name: string) => {
      const { e2eTestEntitySample, e2eTestEntity, e2eFieldsFakeData } = result.entities![name] as Record<string, any>;
      return { e2eTestEntitySample, e2eTestEntity, e2eFieldsFakeData };
    };

    for (const [name, isValid] of [
      ['UuidId', (id: unknown) => uuidPattern.test(id as string)],
      ['TextId', (id: unknown) => /^[A-Z]{3}[0-9]{2}$/.test(id as string)],
      ['NumberId', (id: unknown) => Number.isInteger(id) && (id as number) >= 5 && (id as number) <= 9],
    ] as const) {
      it(`should create a ${name} with a valid id, not the one its creation test fills`, () => {
        const { e2eTestEntitySample, e2eTestEntity, e2eFieldsFakeData } = samplesOf(name);
        expect(Object.keys(e2eTestEntitySample)).toEqual(['id', 'what']);
        expect(isValid(e2eTestEntitySample.id)).toBe(true);
        expect(isValid(e2eTestEntity.id)).toBe(true);
        expect(new Set([e2eTestEntitySample.id, e2eTestEntity.id, e2eFieldsFakeData.id].map(String)).size).toBe(3);
      });
    }

    it('should not send a generated id', () => {
      const { e2eTestEntitySample, e2eTestEntity } = samplesOf('GeneratedId');
      expect(Object.keys(e2eTestEntitySample)).toEqual(['what']);
      expect(Object.keys(e2eTestEntity)).toEqual(['what', 'notes']);
    });
  });
});
