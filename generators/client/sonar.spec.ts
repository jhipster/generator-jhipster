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

import { before, describe, it } from 'expect-node';

import { basicHelpers as helpers, result as runResult } from '#testing';

// sonar-project.properties is a configuration of the generator, which the tests of the generated application do not read.
// A client without a backend composes Sonar, a backend composing it otherwise.
describe('client sonar properties', () => {
  describe('without a backend, with the client in its own folder', () => {
    before(() => helpers.runJHipster('angular').withJHipsterConfig({ skipServer: true, clientRootDir: 'client/' }));

    it('adds the client sources to the sources and the tests', () => {
      runResult.assertFileContent('sonar-project.properties', /^sonar\.sources = client\/src$/m);
      runResult.assertFileContent('sonar-project.properties', /^sonar\.tests = client\/src$/m);
    });
  });

  describe('without a backend, with the client under src', () => {
    before(() => helpers.runJHipster('angular').withJHipsterConfig({ skipServer: true }));

    it('adds src as the sources and the tests', () => {
      runResult.assertFileContent('sonar-project.properties', /^sonar\.sources = src$/m);
      runResult.assertFileContent('sonar-project.properties', /^sonar\.tests = src$/m);
      runResult.assertFileContent('sonar-project.properties', /^sonar\.test\.inclusions = src\/main\/webapp\/app\/\*\*\/\*\.spec\.ts$/m);
    });

    it('adds the npm scanner', () => {
      runResult.assertJsonFileContent('package.json', { scripts: { 'sonar:scanner': 'sonar-scanner-npm' } });
    });
  });

  describe('without a backend, with Cypress', () => {
    before(() => helpers.runJHipster('angular').withJHipsterConfig({ skipServer: true, testFrameworks: ['cypress'] }));

    it('adds the folder of Cypress to the tests', () => {
      runResult.assertFileContent(
        'sonar-project.properties',
        /^sonar\.test\.inclusions = src\/main\/webapp\/app\/\*\*\/\*\.spec\.ts, src\/test\/javascript\/cypress\/\*\*\/\*\.\*$/m,
      );
    });
  });

  describe('without a backend, with Playwright', () => {
    before(() => helpers.runJHipster('angular').withJHipsterConfig({ skipServer: true, testFrameworks: ['playwright'] }));

    it('adds the folder of Playwright to the tests', () => {
      runResult.assertFileContent(
        'sonar-project.properties',
        /^sonar\.test\.inclusions = src\/main\/webapp\/app\/\*\*\/\*\.spec\.ts, src\/test\/javascript\/playwright\/\*\*\/\*\.\*$/m,
      );
    });
  });

  describe('with a backend', () => {
    before(() => helpers.runJHipster('angular').withJHipsterConfig({}));

    it('leaves Sonar to the backend', () => {
      runResult.assertNoFile('sonar-project.properties');
    });
  });
});
