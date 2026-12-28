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

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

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

  describe('with a dollar in the password of the user kept in memory', () => {
    it('should escape it in the environment of docker compose', async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withSharedApplication({ defaultAdminPassword: 'a$b$$c' })
        .withJHipsterConfig({ databaseType: 'no' });
      expect(result.application!.dockerApplicationEnvironment.SPRING_SECURITY_USER_PASSWORD).toBe('a$$b$$$$c');
    });
  });

  describe('with an entity declaring only the authority reading it', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({}, [
          { name: 'Viewed', annotations: { entityReadAuthority: 'ROLE_VIEWER' }, fields: [{ fieldName: 'name', fieldType: 'String' }] },
        ]);
    });

    it('should require the default authority writing it and the declared one alone reading it', () => {
      expect(result.entities!.Viewed).toMatchObject({
        entitySpringPreAuthorize: "hasAnyAuthority('ROLE_USER')",
        entitySpringReadPreAuthorize: "hasAnyAuthority('ROLE_VIEWER')",
        entitySpringMockUserAuthorities: '"ROLE_USER", "ROLE_VIEWER"',
      });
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

  describe('with the values of the tests of an entity', () => {
    const uuid = '23d8dc04-a48b-45d9-a01d-4b728f0ad4aa';
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedSource()
        .withJHipsterConfig({ skipClient: true }, [
          {
            name: 'Badge',
            changelogDate: '20200101000000',
            fields: [
              { fieldName: 'title', fieldType: 'String' },
              { fieldName: 'photo', fieldType: 'byte[]', fieldTypeBlobContent: 'image' },
              { fieldName: 'reference', fieldType: 'UUID', options: { fakerTemplate: uuid } },
              { fieldName: 'lasting', fieldType: 'Duration', options: { fakerTemplate: 'PT5H' } },
              { fieldName: 'slot', fieldType: 'LocalTime', options: { fakerTemplate: '1{{number.int(1)}}:00' } },
              { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '(?>a)b' },
              {
                fieldName: 'level',
                fieldType: 'Integer',
                fieldValidateRules: ['min', 'max'],
                fieldValidateRulesMin: 5,
                fieldValidateRulesMax: 5,
              },
            ],
            relationships: [],
          } as any,
        ]);
    });

    const field = (fieldName: string): Record<string, any> =>
      (result.entities!.Badge as Record<string, any>).fields.find((field: Record<string, any>) => field.fieldName === fieldName);

    it('should give the samples of the domain tests the values of the resource tests', () => {
      for (const name of ['title', 'photoContentType', 'reference', 'level']) {
        const { javaValueSample1, javaValueSample2, sbTestDefaultValue, sbTestUpdatedValue } = field(name);
        expect(sbTestDefaultValue).toBeDefined();
        expect([javaValueSample1, javaValueSample2]).toEqual([sbTestDefaultValue, sbTestUpdatedValue]);
      }
    });

    it('should repeat the value of a field with a single one', () => {
      const valuesOf = (name: string) => [field(name).sbTestDefaultValue, field(name).sbTestUpdatedValue];
      expect(valuesOf('reference')).toEqual(Array(2).fill(`UUID.fromString("${uuid}")`));
      expect(valuesOf('lasting')).toEqual(Array(2).fill('Duration.parse("PT5H")'));
      expect(valuesOf('level')).toEqual(['5', '5']);
    });

    it('should take the two values of a time with no smaller one', () => {
      const { sbTestDefaultValue, sbTestUpdatedValue, sbTestSmallerValue } = field('slot');
      expect([sbTestDefaultValue, sbTestUpdatedValue]).toEqual(['LocalTime.parse("10:00")', 'LocalTime.parse("11:00")']);
      expect(sbTestSmallerValue).toBeUndefined();
    });

    it('should take the samples of the name of a field whose pattern gives no value', () => {
      const { javaValueSample1, sbTestDefaultValue, sbTestUpdatedValue } = field('code');
      expect([javaValueSample1, sbTestDefaultValue, sbTestUpdatedValue]).toEqual(['"code1"', '"code1"', '"code2"']);
    });

    it('should warn of the fields with a single value', () => {
      const warnings: string[] = (result.env.adapter.log as any).warn.mock.calls
        .map((call: any) => String(call.arguments?.[0] ?? call[0]))
        .filter((warning: string) => warning.includes('has a single value'));
      expect(warnings.map(warning => /Badge\.(\w+)/.exec(warning)![1]).toSorted()).toEqual(['lasting', 'level', 'reference']);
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
              {
                fieldName: 'code',
                fieldType: 'String',
                fieldValidateRules: ['maxlength'],
                fieldValidateRulesMaxlength: 20,
                options: { readonly: true },
              },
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

    it('should not reject in the resource test a readonly text, whose value the REST API ignores', () => {
      expect(field('code').sbTestRejectedLength).toBeUndefined();
    });

    it('should not reject in the resource test a text too long to reach the validation', () => {
      expect(field('longest').sbTestRejectedLength).toBe(65536);
      expect(field('tooLong').sbTestRejectedLength).toBeUndefined();
    });
  });

  testBootstrapEntities(generator, { skipClient: true });
});
