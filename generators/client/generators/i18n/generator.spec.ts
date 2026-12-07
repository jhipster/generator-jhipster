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

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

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

  describe('with the output templates of the translation files of the project', () => {
    const projectFiles = {
      '.blueprint/i18n/fr/health-groups.json': { health: { groups: { liveness: 'Vivacité' } } },
      '.blueprint/i18n/fr/health-groups.json.ejs': '{ "health": { "groups": { "liveness": "Vivacité <%= lang %>" } } }\n',
    };

    describe('with the translation enabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators({ except: ['jhipster:languages:i18n-bootstrap'] })
          .withMockedSource()
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
          .withFiles({ 'src/main/webapp/i18n/fr/health-groups.json': { health: { groups: { readiness: 'Disponibilité' } } } })
          .commitFiles()
          .withFiles(projectFiles);
      });

      it('should render them into the files of the client, over the ones of an earlier generation', () => {
        result.assertJsonFileContent('src/main/webapp/i18n/fr/health-groups.json', { health: { groups: { liveness: 'Vivacité fr' } } });
        result.assertNoJsonFileContent('src/main/webapp/i18n/fr/health-groups.json', {
          health: { groups: { readiness: 'Disponibilité' } },
        });
      });
    });

    describe('with the translation disabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators({ except: ['jhipster:languages:i18n-bootstrap'] })
          .withMockedSource()
          .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr' })
          .withFiles(projectFiles);
      });

      it('should render none of them', () => {
        result.assertNoFile('src/main/webapp/i18n/fr/health-groups.json');
      });
    });
  });

  for (const generateUserTracker of [true, false]) {
    describe(`with a Spring websocket and generateUserTracker ${generateUserTracker}`, () => {
      before(async () => {
        await helpers
          .runJHipster('angular')
          .withSharedApplication({ communicationSpringWebsocket: true, generateUserTracker })
          .withJHipsterConfig({ skipServer: true, websocket: 'spring-websocket' });
      });

      it(`should ${generateUserTracker ? '' : 'not '}write the translations of the user tracker`, () => {
        result.assertFile('src/main/webapp/i18n/en/global.json');
        if (generateUserTracker) {
          result.assertFile('src/main/webapp/i18n/en/tracker.json');
        } else {
          result.assertNoFile('src/main/webapp/i18n/en/tracker.json');
        }
      });
    });
  }
});
