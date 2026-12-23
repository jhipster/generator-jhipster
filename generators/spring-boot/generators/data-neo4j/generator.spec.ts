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

import { databaseTypes } from '../../../../lib/jhipster/index.ts';
import { SERVER_MAIN_RES_DIR } from '../../../generator-constants.ts';
import { filterBasicServerGenerators, shouldComposeWithLiquibase } from '../../../server/__test-support/index.ts';
import Generator from '../../../server/index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { buildSamplesFromMatrix, buildServerMatrix, defaultHelpers as helpers, entitiesSimple as entities, runResult } from '#testing';

const GENERATOR_SERVER = 'server';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

const { NEO4J: databaseType } = databaseTypes;
const commonConfig = { databaseType, baseName: 'jhipster', nativeLanguage: 'en', languages: ['fr', 'en'] };

const testSamples = buildSamplesFromMatrix(buildServerMatrix(), { commonConfig });

describe(`generator - ${databaseType}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  it('samples matrix should match snapshot', () => {
    expect(testSamples).toMatchSnapshot();
  });

  Object.entries(testSamples).forEach(([name, sampleConfig]) => {
    const { authenticationType } = sampleConfig;

    describe(name, () => {
      if (
        sampleConfig.websocket &&
        (sampleConfig.reactive || sampleConfig.applicationType === 'microservice' || sampleConfig.applicationType === 'gateway')
      ) {
        it('should throw an error', async () => {
          await expect(helpers.runJHipster(GENERATOR_SERVER).withJHipsterConfig(sampleConfig)).rejects.toThrow();
        });

        return;
      }

      before(async () => {
        await helpers
          .runJHipster('server')
          .withJHipsterConfig(sampleConfig, entities)
          .withMockedSource({ except: ['addTestSpringFactory'] })
          .withMockedJHipsterGenerators({
            except: ['jhipster:spring-boot:data-neo4j'],
            filter: filterBasicServerGenerators,
          });
      });

      it('should match generated files snapshot', () => {
        expect(runResult.getStateSnapshot()).toMatchSnapshot();
      });
      it('contains correct authenticationType', () => {
        runResult.assertFileContent('.yo-rc.json', new RegExp(`"authenticationType": "${authenticationType}"`));
      });
      it('contains correct databaseType', () => {
        runResult.assertFileContent('.yo-rc.json', new RegExp(`"databaseType": "${databaseType}"`));
      });
      shouldComposeWithLiquibase(false, () => runResult);
    });
  });

  it('should remove the default users that are not initial users anymore', async () => {
    const folder = `${SERVER_MAIN_RES_DIR}config/neo4j/migrations/`;
    await helpers
      .runJHipster(generator)
      .withMockedSource()
      .withJHipsterConfig({ databaseType })
      .withFiles({ [`${folder}user__admin.json`]: '{}', [`${folder}user__user.json`]: '{}' })
      .commitFiles()
      .withSharedApplication({
        initialUsers: [
          { login: 'user', password: 'user', firstName: 'User', lastName: 'User', email: 'user@example.com', roles: ['USER'] },
          { login: 'jane', password: 'admin', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', roles: ['ADMIN'] },
        ],
      } as any);
    runResult.assertNoFile(`${folder}user__admin.json`);
    runResult.assertFile([`${folder}user__user.json`, `${folder}user__jane.json`]);
  });
});
