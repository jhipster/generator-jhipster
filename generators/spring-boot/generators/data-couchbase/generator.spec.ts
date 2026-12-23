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
import { basename, join, resolve } from 'node:path';

import { databaseTypes } from '../../../../lib/jhipster/index.ts';
import { SERVER_MAIN_RES_DIR } from '../../../generator-constants.ts';
import { filterBasicServerGenerators, shouldComposeWithLiquibase } from '../../../server/__test-support/index.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import {
  buildSamplesFromMatrix,
  buildServerMatrix,
  defaultHelpers as helpers,
  entitiesSimple as entities,
  extendMatrix,
  runResult,
} from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

// compose with server generator, many conditionals at server generator
const generatorFile = join(import.meta.dirname, '../server/index.js');

const { COUCHBASE: databaseType } = databaseTypes;
const commonConfig = { databaseType, baseName: 'jhipster', nativeLanguage: 'en', languages: ['fr', 'en'] };

const couchbaseSamples = extendMatrix(buildServerMatrix(), {
  searchEngine: ['no', 'couchbase'],
});

const testSamples = buildSamplesFromMatrix(couchbaseSamples, { commonConfig });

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
          await expect(helpers.runJHipster(generatorFile).withJHipsterConfig(sampleConfig)).rejects.toThrow();
        });

        return;
      }

      before(async () => {
        await helpers
          .runJHipster('server')
          .withJHipsterConfig(sampleConfig, entities)
          .withMockedSource({ except: ['addTestSpringFactory'] })
          .withMockedJHipsterGenerators({
            except: ['jhipster:spring-boot:data-couchbase'],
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
    const folder = `${SERVER_MAIN_RES_DIR}config/couchmove/changelog/V0.1__initial_setup/user/`;
    await helpers
      .runJHipster(generator)
      .withMockedSource()
      .withJHipsterConfig({ databaseType })
      .withFiles({ [`${folder}admin.json`]: '{}', [`${folder}user.json`]: '{}' })
      .commitFiles()
      .withSharedApplication({
        initialUsers: [
          { login: 'user', password: 'user', firstName: 'User', lastName: 'User', email: 'user@example.com', roles: ['USER'] },
          { login: 'jane', password: 'admin', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', roles: ['ADMIN'] },
        ],
      } as any);
    runResult.assertNoFile(`${folder}admin.json`);
    runResult.assertFile([`${folder}user.json`, `${folder}jane.json`]);
  });
});
