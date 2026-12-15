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
import { basename } from 'node:path';

import { CLIENT_MAIN_SRC_DIR, SERVER_MAIN_RES_DIR, SERVER_MAIN_SRC_DIR } from '../generator-constants.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result as runResult } from '#testing';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  // The entities command composes the app generator with the writing and postWriting priorities skipped,
  // so the translation files are written by client:i18n at writingEntities instead. Pinned here because
  // that flow reaches `jhipster entity` and `jhipster jdl` with entities only.
  describe('with translations enabled', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework: 'angular', enableTranslation: true, nativeLanguage: 'en', languages: ['en', 'fr'] }, [
          { name: 'Foo', changelogDate: '20160926101210' },
        ])
        .withArguments(['Foo'])
        .withOptions({ regenerate: true, force: true, ignoreNeedlesError: true });
    });

    it('should write the translation files - snapshot', () => {
      expect(
        Object.keys(runResult.getStateSnapshot())
          .filter(file => file.includes('i18n'))
          .sort(),
      ).toMatchInlineSnapshot(`
[
  "src/main/webapp/i18n/en/_global.json",
  "src/main/webapp/i18n/en/foo.json",
  "src/main/webapp/i18n/fr/_global.json",
  "src/main/webapp/i18n/fr/foo.json",
]
`);
    });

    it('should write the entity translations of every language', () => {
      runResult.assertJsonFileContent(`${CLIENT_MAIN_SRC_DIR}i18n/en/foo.json`, { jhipsterApp: { foo: { detail: { title: 'Foo' } } } });
      runResult.assertJsonFileContent(`${CLIENT_MAIN_SRC_DIR}i18n/fr/foo.json`, { jhipsterApp: { foo: { detail: { title: 'Foo' } } } });
    });

    // The entity menu entry is added by the needle, the rest of global.json belongs to the writing
    // priority the entities command skips.
    it('should add the entity to the menu of the global translations - snapshot', () => {
      expect(runResult.getSnapshot(`**/i18n/*/_global.json`)).toMatchInlineSnapshot(`
{
  "src/main/webapp/i18n/en/_global.json": {
    "contents": "{
  "global": {
    "menu": {
      "entities": {
        "foo": "Foo"
      }
    }
  }
}",
    "stateCleared": "modified",
  },
  "src/main/webapp/i18n/fr/_global.json": {
    "contents": "{
  "global": {
    "menu": {
      "entities": {
        "foo": "Foo"
      }
    }
  }
}",
    "stateCleared": "modified",
  },
}
`);
    });
  });

  describe('regenerating', () => {
    const entities = [
      {
        name: 'Foo',
        changelogDate: '20160926101210',
      },
      {
        name: 'Bar',
        changelogDate: '20160926101211',
      },
      {
        name: 'Skip',
        changelogDate: '20160926101212',
      },
    ];

    const fooFiles = [
      `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20160926101210_added_entity_Foo.xml`,
      `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/domain/Foo.java`,
      `${CLIENT_MAIN_SRC_DIR}app/entities/foo/foo.model.ts`,
    ];

    const barFiles = [
      `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20160926101211_added_entity_Bar.xml`,
      `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/domain/Bar.java`,
      `${CLIENT_MAIN_SRC_DIR}app/entities/bar/bar.model.ts`,
    ];

    const skipFiles = [
      `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20160926101212_added_entity_Skip.xml`,
      `${SERVER_MAIN_SRC_DIR}com/mycompany/myapp/domain/Skip.java`,
      `${CLIENT_MAIN_SRC_DIR}app/entities/skip/skip.model.ts`,
    ];

    describe('some entities', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({}, entities)
          .withArguments(['Foo', 'Bar'])
          .withOptions({
            regenerate: true,
            force: true,
            ignoreNeedlesError: true,
          })
          .withMockedSource();
      });

      it('should match snapshot', () => {
        expect(runResult.getStateSnapshot()).toMatchSnapshot();
      });

      it('should match source calls snapshot', () => {
        expect(runResult.sourceCallsArg).toMatchSnapshot();
      });

      it('should create files for entity Foo', () => {
        runResult.assertFile(fooFiles);
      });

      it('should create files for the entity Bar', () => {
        runResult.assertFile(barFiles);
      });

      it('should not create files for the entity Skip', () => {
        runResult.assertNoFile(skipFiles);
      });
    });

    describe('all entities', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({}, entities)
          .withOptions({
            regenerate: true,
            force: true,
            ignoreNeedlesError: true,
          })
          .withMockedSource();
      });

      it('should match snapshot', () => {
        expect(runResult.getStateSnapshot()).toMatchSnapshot();
      });

      it('should match source calls snapshot', () => {
        expect(runResult.sourceCallsArg).toMatchSnapshot();
      });

      it('should create files for entity Foo', () => {
        runResult.assertFile(fooFiles);
      });

      it('should create files for the entity Bar', () => {
        runResult.assertFile(barFiles);
      });

      it('should create files for the entity Skip', () => {
        runResult.assertFile(skipFiles);
      });
    });
  });
});
