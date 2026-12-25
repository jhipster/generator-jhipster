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
});
