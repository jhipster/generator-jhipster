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

import { testBootstrapEntities } from '../../../../test/support/bootstrap-tests.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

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

  describe('with initial users', () => {
    const jane = {
      login: 'jane',
      password: 'admin',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@localhost',
      activated: true,
      langKey: 'en',
      roles: ['ADMIN'],
    };

    it('should prepare the default ones', async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withMockedSource().withJHipsterConfig();
      expect(result.application!.initialUsers.map(({ login, passwordHash }) => ({ login, passwordHash }))).toEqual([
        { login: 'admin', passwordHash: '$2a$10$gSAhZrxMllrbgj/kkK9UceBPpChGWJA7SYIb1Mqo.n5aNLq1/oRrC' },
        { login: 'user', passwordHash: '$2a$10$VEjxo0jq2YG9Rbk2HmX9S.k1uZBGYUHdUcid3g/vfiEl7lwWgOH/K' },
      ]);
    });

    it('should keep the emails at localhost stored in the application', async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig({ localhostUserEmails: true } as any);
      expect(result.application!.initialUsers.map(({ email }) => email)).toEqual(['admin@localhost', 'user@localhost']);
    });

    it('should follow the default credentials changed at the preparing priority', async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig()
        .withTask('preparing', ({ application }: any) => {
          application.defaultAdminUsername = 'root';
        });
      expect(result.application!.initialUsers[0].login).toBe('root');
      expect(result.application!.defaultAdminUsername).toBe('root');
    });

    it('should follow the initial users changed at the preparing priority', async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig()
        .withTask('preparing', ({ application }: any) => {
          application.initialUsers = [jane];
        });
      expect(result.application).toMatchObject({
        initialUsers: [{ login: 'jane' }],
        defaultAdminUsername: 'jane',
        defaultAdminPassword: 'admin',
        defaultUserUsername: 'jane',
      });
    });

    describe('with a single user kept in memory', () => {
      const runInMemory = () =>
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withJHipsterConfig({ skipUserManagement: true })
          .withSharedApplication({ generateInMemoryUserCredentials: true });
      const adminCredentials = {
        defaultAdminUsername: 'admin',
        defaultAdminPassword: 'admin',
        defaultAdminRoles: ['ADMIN', 'USER'],
        defaultUserUsername: 'admin',
        defaultUserPassword: 'admin',
        defaultUserRoles: ['ADMIN', 'USER'],
      };

      it('should prepare the admin only', async () => {
        await runInMemory();
        expect(result.application!.initialUsers.map(({ login }) => login)).toEqual(['admin']);
        expect(result.application).toMatchObject(adminCredentials);
      });

      it('should use the credentials of the admin with other initial users', async () => {
        await runInMemory().withTask('preparing', ({ application }: any) => {
          application.initialUsers = [
            { ...jane, password: 'user', roles: ['USER'] },
            { ...jane, login: 'root', email: 'root@localhost' },
          ];
        });
        expect(result.application).toMatchObject({
          defaultAdminUsername: 'root',
          defaultAdminPassword: 'admin',
          defaultAdminRoles: ['ADMIN'],
          defaultUserUsername: 'root',
          defaultUserPassword: 'admin',
          defaultUserRoles: ['ADMIN'],
        });
      });
    });

    it('should refuse invalid ones', async () => {
      await expect(
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withJHipsterConfig()
          .withTask('preparing', ({ application }: any) => {
            application.initialUsers = [jane, jane];
          }),
      ).rejects.toThrow("The login 'jane' is the one of more than one initial user.");
    });

    for (const [fieldName, maxlength] of [
      ['login', 50],
      ['firstName', 50],
      ['lastName', 50],
      ['email', 191],
      ['langKey', 10],
    ] as const) {
      const runWithLength = (length: number, config = {}) =>
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withJHipsterConfig(config)
          .withTask('preparing', ({ application }: any) => {
            application.initialUsers = [{ ...jane, [fieldName]: 'a'.repeat(length) }];
          });

      it(`should refuse a ${fieldName} longer than its field`, async () => {
        await runWithLength(maxlength);
        await expect(runWithLength(maxlength + 1)).rejects.toThrow(
          new RegExp(`The ${fieldName} of the initial user '\\w+' must have at most ${maxlength} characters.`),
        );
      });
    }
  });

  describe('with entities', () => {
    // A transient and a @NotSortable field, as the JDL annotations give them.
    const orderNote = { fieldName: 'orderNote', fieldType: 'String', transient: true };
    const orderSecret = { fieldName: 'orderSecret', fieldType: 'String', notSortable: true };

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({}, [
          { name: 'Reference', changelogDate: '20200101000000', fields: [{ fieldName: 'id', fieldType: 'UUID' }] },
          {
            name: 'CustomerOrder',
            changelogDate: '20200101000100',
            fields: [
              { fieldName: 'orderCode', fieldType: 'String' },
              { fieldName: 'orderReference', fieldType: 'UUID' },
              { fieldName: 'orderText', fieldType: 'TextBlob' },
              { fieldName: 'orderFile', fieldType: 'Blob' },
              orderNote,
              orderSecret,
            ],
          },
        ]);
    });

    it('should not offer to sort the lists by a UUID primary key', () => {
      const entity = result.entities!.Reference as Record<string, any>;
      expect(entity.fields.find((field: Record<string, any>) => field.id).fieldSupportsSortBy).toBe(false);
    });

    it('should sort the lists by the stored fields that can be sorted', () => {
      const entity = result.entities!.CustomerOrder as Record<string, any>;
      const fieldSupportsSortBy = (fieldName: string) =>
        entity.fields.find((field: Record<string, any>) => field.fieldName === fieldName).fieldSupportsSortBy;
      expect(fieldSupportsSortBy('orderCode')).toBe(true);
      expect(fieldSupportsSortBy('orderReference')).toBe(false);
      expect(fieldSupportsSortBy('orderText')).toBe(true);
      expect(fieldSupportsSortBy('orderFile')).toBe(false);
      expect(fieldSupportsSortBy('orderNote')).toBe(false);
      expect(fieldSupportsSortBy('orderSecret')).toBe(false);
    });
  });

  describe('with the field types of a request body', () => {
    const fieldTypes = ['Long', 'BigDecimal', 'Integer', 'Float', 'Double', 'Boolean', 'UUID', 'String', 'Instant', 'TextBlob', 'Level'];

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({}, [
          { name: 'LongId', changelogDate: '20200101000000' },
          { name: 'IntegerId', changelogDate: '20200101000100', fields: [{ fieldName: 'id', fieldType: 'Integer' }] },
          { name: 'UuidId', changelogDate: '20200101000200', fields: [{ fieldName: 'id', fieldType: 'UUID' }] },
          { name: 'StringId', changelogDate: '20200101000300', fields: [{ fieldName: 'id', fieldType: 'String' }] },
          {
            name: 'CompositeId',
            changelogDate: '20200101000500',
            fields: [
              { fieldName: 'orderId', fieldType: 'Long', id: true },
              { fieldName: 'line', fieldType: 'Integer', id: true },
            ],
          },
          {
            name: 'MapsIdUuid',
            changelogDate: '20200101000600',
            relationships: [
              {
                relationshipName: 'uuidId',
                otherEntityName: 'uuidId',
                relationshipType: 'one-to-one',
                relationshipSide: 'left',
                options: { id: true },
              },
            ],
          },
          {
            name: 'Typed',
            changelogDate: '20200101000400',
            fields: fieldTypes.map(fieldType =>
              fieldType === 'Level' ?
                { fieldName: 'fieldLevel', fieldType, fieldValues: 'LOW,HIGH' }
              : { fieldName: `field${fieldType}`, fieldType },
            ),
          },
        ]);
    });

    it('should give each field the JSON values it takes', () => {
      const entity = result.entities!.Typed as Record<string, any>;
      expect(
        Object.fromEntries(
          entity.fields
            .filter((field: Record<string, any>) => !field.id)
            .map((field: Record<string, any>) => [field.fieldName.slice('field'.length), field.jsonType]),
        ),
      ).toEqual({
        Long: 'number-or-text',
        BigDecimal: 'number-or-text',
        Integer: 'number',
        Float: 'number',
        Double: 'number',
        Boolean: 'boolean',
        UUID: 'uuid',
        String: 'text',
        Instant: 'text',
        TextBlob: 'text',
        Level: 'text',
      });
    });

    it('should give each primary key the JSON values of its id', () => {
      const jsonType = (name: string) => (result.entities![name] as Record<string, any>).primaryKey.jsonType;
      expect(jsonType('LongId')).toBe('number-or-text');
      expect(jsonType('IntegerId')).toBe('number');
      expect(jsonType('UuidId')).toBe('uuid');
      expect(jsonType('StringId')).toBe('text');
    });

    it('should give no JSON type to a composite primary key, whose JSON is an object', () => {
      const { primaryKey } = result.entities!.CompositeId as Record<string, any>;
      expect(primaryKey.composite).toBe(true);
      expect(primaryKey.jsonType).toBeUndefined();
    });

    it('should give a derived primary key the JSON type of the key it is derived from', () => {
      const { primaryKey } = result.entities!.MapsIdUuid as Record<string, any>;
      expect(primaryKey.derived).toBe(true);
      expect(primaryKey.jsonType).toBe('uuid');
    });

    it('should derive a flag for each JSON type of a field and of a primary key', () => {
      const jsonTypeFlags = (data: Record<string, any>) =>
        Object.fromEntries(Object.entries(data).filter(([key]) => key.startsWith('jsonType') && key !== 'jsonType'));
      const entity = result.entities!.Typed as Record<string, any>;
      expect(jsonTypeFlags(entity.fields.find((field: Record<string, any>) => field.fieldName === 'fieldLong'))).toEqual({
        jsonTypeNumber: false,
        jsonTypeNumberOrText: true,
        jsonTypeBoolean: false,
        jsonTypeUuid: false,
        jsonTypeText: false,
      });
      expect(jsonTypeFlags((result.entities!.UuidId as Record<string, any>).primaryKey)).toEqual({
        jsonTypeNumber: false,
        jsonTypeNumberOrText: false,
        jsonTypeBoolean: false,
        jsonTypeUuid: true,
        jsonTypeText: false,
      });
    });
  });

  describe('with a microservice entity related to an entity without microserviceName', () => {
    // The entity sub-generator stores the microserviceName, an entity of a JDL may have none.
    const entities = (microserviceName: string) => [
      { name: 'Reference', changelogDate: '20200101000000' },
      {
        name: 'CustomerOrder',
        changelogDate: '20200101000100',
        microserviceName,
        relationships: [{ relationshipName: 'reference', otherEntityName: 'reference', relationshipType: 'many-to-one' as const }],
      },
    ];

    describe('of the same microservice', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withSharedApplication({})
          .withJHipsterConfig({ baseName: 'orders', applicationType: 'microservice' }, entities('orders'));
      });

      it('should give the microserviceName of the application to the entity without one', () => {
        expect((result.entities!.Reference as Record<string, any>).microserviceName).toBe('orders');
        expect((result.entities!.CustomerOrder as Record<string, any>).microserviceName).toBe('orders');
      });
    });

    describe('of another microservice', () => {
      it('should reject the relationship', async () => {
        await expect(
          helpers
            .runJHipster(generator)
            .withMockedJHipsterGenerators()
            .withMockedSource()
            .withSharedApplication({})
            .withJHipsterConfig({ baseName: 'orders', applicationType: 'microservice' }, entities('invoices')),
        ).rejects.toThrow(
          "Microservice entities cannot have relationships with entities from other microservice: 'CustomerOrder.reference'",
        );
      });
    });
  });

  describe('with entities at the same address of the API', () => {
    const runWithEntities = (config: Record<string, unknown>, ...names: string[]) =>
      helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig(
          config,
          names.map((name, index) => ({ name, changelogDate: `2020010100000${index}` })),
        );

    it('should refuse a singular and its plural', async () => {
      await expect(runWithEntities({}, 'Person', 'People')).rejects.toThrow("have the same API address '/api/people'");
    });

    it('should refuse the address of the built-in users', async () => {
      await expect(runWithEntities({}, 'Users')).rejects.toThrow("have the same API address '/api/users'");
    });

    it('should accept Users without the built-in users', async () => {
      await runWithEntities({ skipUserManagement: true }, 'Users');
      expect((result.entities!.Users as Record<string, any>).entityApiUrl).toBe('users');
    });
  });

  testBootstrapEntities(generator);
});
