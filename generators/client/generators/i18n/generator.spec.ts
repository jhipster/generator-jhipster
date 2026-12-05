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

import BaseApplicationGenerator from '../../../base-application/index.ts';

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
  describe('with an enum of entities of several client root folders', () => {
    before(async () => {
      const myEnum = { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH,ENGLISH' };
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:languages:i18n-bootstrap'] })
        .withMockedSource()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation: true, nativeLanguage: 'en', languages: ['en'] }, [
          { name: 'Foo', clientRootFolder: 'first', fields: [myEnum] },
          { name: 'Bar', clientRootFolder: 'first', fields: [{ ...myEnum, fieldName: 'otherEnum' }] },
          { name: 'Baz', clientRootFolder: 'second', fields: [myEnum] },
          { name: 'Qux', fields: [myEnum] },
          { name: 'Skipped', skipClient: true, clientRootFolder: 'skipped', fields: [myEnum] },
        ]);
    });

    it('should write the translation of the enum in each client root folder using it', () => {
      expect(Object.keys(result.getStateSnapshot('**/*{myEnum,MyEnum}.json')).sort()).toEqual([
        'src/main/webapp/i18n/en/first-myEnum.json',
        'src/main/webapp/i18n/en/myEnum.json',
        'src/main/webapp/i18n/en/second-myEnum.json',
      ]);
      result.assertJsonFileContent('src/main/webapp/i18n/en/second-myEnum.json', {
        sampleApp: { MyEnum: { null: '', FRENCH: 'FRENCH', ENGLISH: 'ENGLISH' } },
      });
    });
  });

  describe('with the entities option', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:languages:i18n-bootstrap'] })
        .withMockedSource()
        .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'en', languages: ['en'] }, [
          { name: 'Foo', fields: [{ fieldName: 'size', fieldType: 'Size', fieldValues: 'S,M' }] },
          { name: 'Bar', fields: [{ fieldName: 'color', fieldType: 'Color', fieldValues: 'RED,BLUE' }] },
        ])
        .withOptions({ entities: ['Bar'] });
    });

    it('should write the enum translations of the entities of the option', () => {
      result.assertFile('src/main/webapp/i18n/en/color.json');
      result.assertNoFile('src/main/webapp/i18n/en/size.json');
    });
  });
  describe('with an application not translated', () => {
    const translations: Record<string, string> = {};

    /** A generator of the application reading the translations before the files are written. */
    class TranslationReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:client:i18n');
      }

      get [BaseApplicationGenerator.DEFAULT]() {
        return {
          readTranslations: ({ application }: any) => {
            translations.title = application.getWebappTranslation('sampleApp.foo.home.title');
            translations.field = application.getWebappTranslation('sampleApp.foo.myEnum');
            translations.french = application.getWebappTranslation('sampleApp.MyEnum.FRENCH');
            translations.english = application.getWebappTranslation('sampleApp.MyEnum.ENGLISH');
            translations.menu = application.getWebappTranslation('global.menu.entities.foo');
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationReader)
        // The generator of the translations runs, with the bootstraps it depends on only.
        .withJHipsterGenerators()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation: false, skipUserManagement: true }, [
          { name: 'Foo', fields: [{ fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH (fr),ENGLISH' }] },
        ]);
    });

    it('should read the translations of each entity before the files are written', () => {
      expect(translations).toEqual({ title: 'Foos', field: 'My Enum', french: 'fr', english: 'ENGLISH', menu: 'Foo' });
    });
  });

  describe('with a translation of an entity in the project', () => {
    const translations: Record<string, string> = {};

    /** A generator of the application reading the translations once the files are written. */
    class TranslationReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:client:i18n');
      }

      get [BaseApplicationGenerator.POST_WRITING]() {
        return {
          readTranslations: ({ application }: any) => {
            translations.title = application.getWebappTranslation('sampleApp.foo.home.title');
            translations.french = application.getWebappTranslation('sampleApp.MyEnum.FRENCH');
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationReader)
        .withJHipsterGenerators()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation: false, skipUserManagement: true }, [
          { name: 'Foo', fields: [{ fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH (fr),ENGLISH' }] },
        ])
        .withFiles({
          '.blueprint/i18n/en/foo.json': { sampleApp: { foo: { home: { title: 'Les Foos' } } } },
          '.blueprint/i18n/en/myEnum.json': { sampleApp: { MyEnum: { FRENCH: 'Français' } } },
        });
    });

    it('should read the translations of the project', () => {
      expect(translations).toEqual({ title: 'Les Foos', french: 'Français' });
    });
  });
});
