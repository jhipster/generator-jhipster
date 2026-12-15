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
  describe('with an entity or an enum named like a translation file of the client', () => {
    const run = (entities: { name: string; [key: string]: any }[], enableTranslation = true) =>
      helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:languages:i18n-bootstrap'] })
        .withMockedSource()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation, nativeLanguage: 'en', languages: ['en'] }, entities);

    it('should refuse the entity, whose translation file would replace the file of the client', async () => {
      await expect(run([{ name: 'Home' }])).rejects.toThrow(
        'The translation file home.json of the entity Home would replace the translation file of the client of the same name: rename the entity or give it a client root folder, which prefixes the file.',
      );
    });

    it('should refuse the enum, whose translation file would replace the file of the client', async () => {
      await expect(run([{ name: 'Foo', fields: [{ fieldName: 'kind', fieldType: 'Global', fieldValues: 'A,B' }] }])).rejects.toThrow(
        'The translation file global.json of an enum would replace the translation file of the client of the same name: rename the enum or give its entities a client root folder, which prefixes the file.',
      );
    });

    it('should accept both in an application not translated, which writes no translation file', async () => {
      await run([{ name: 'Home' }, { name: 'Foo', fields: [{ fieldName: 'kind', fieldType: 'Global', fieldValues: 'A,B' }] }], false);
      result.assertNoFile(['src/main/webapp/i18n/en/home.json', 'src/main/webapp/i18n/en/global.json']);
    });

    it('should accept an entity of a client root folder, whose translation file has another name', async () => {
      await run([{ name: 'Home', clientRootFolder: 'shop' }]);
      result.assertFile('src/main/webapp/i18n/en/shopHome.json');
    });

    it('should accept an enum of entities of a client root folder, whose translation file has another name', async () => {
      await run([{ name: 'Foo', clientRootFolder: 'shop', fields: [{ fieldName: 'kind', fieldType: 'Global', fieldValues: 'A,B' }] }]);
      result.assertFile('src/main/webapp/i18n/en/shop-global.json');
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

  describe('with a translated application', () => {
    /** A generator of the application, the translations written by the generator of the translations. */
    class TranslatedApplication extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:client:i18n');
      }
    }

    before(async () => {
      await helpers
        .run(TranslatedApplication)
        .withJHipsterGenerators()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] }, [
          {
            name: 'Foo',
            fields: [
              { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH (fr),ENGLISH' },
              { fieldName: 'hidden', fieldType: 'String', options: { skipClient: true } },
            ],
          },
        ])
        .withFiles({
          '.blueprint/i18n/fr/foo.json': { sampleApp: { foo: { home: { title: 'Les Foos' } } } },
          // A key of an enum the project changes in a file of another name.
          '.blueprint/i18n/fr/labels.json': { sampleApp: { MyEnum: { ENGLISH: 'Anglais' } } },
        });
    });

    it('should write the translation file of each entity, with the translation of the project', () => {
      result.assertJsonFileContent('src/main/webapp/i18n/fr/foo.json', {
        sampleApp: { foo: { home: { title: 'Les Foos', createLabel: 'Créer un nouveau Foo' }, myEnum: 'My Enum' } },
      });
    });

    it('should write the translation file of each entity without the fields the clients skip', () => {
      const { contents } = result.getSnapshot()['src/main/webapp/i18n/fr/foo.json'];
      expect(JSON.parse(String(contents)).sampleApp.foo).not.toHaveProperty('hidden');
    });

    it('should write the translation file of each enum, with the keys of the project', () => {
      result.assertJsonFileContent('src/main/webapp/i18n/fr/myEnum.json', {
        sampleApp: { MyEnum: { null: '', FRENCH: 'fr', ENGLISH: 'Anglais' } },
      });
    });
  });

  for (const enableTranslation of [true, false]) {
    describe(`with an enum field added to the user management and enableTranslation ${enableTranslation}`, () => {
      const translations: Record<string, string> = {};

      /** A generator of the application reading the translations once the files of the entities are written. */
      class TranslatedApplication extends BaseApplicationGenerator {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, queueCommandTasks: false });
        }

        async beforeQueue() {
          await this.dependsOnJHipster('jhipster:client:i18n');
        }

        get [BaseApplicationGenerator.POST_WRITING_ENTITIES]() {
          return {
            readTranslations: ({ application }: any) => {
              translations.enumValue = application.getWebappTranslation('sampleApp.Kind.A');
              translations.title = application.getWebappTranslation('userManagement.home.title');
              translations.entityTitle = application.getWebappTranslation('sampleApp.userManagement.home.title');
            },
          };
        }
      }

      before(async () => {
        await helpers
          .run(TranslatedApplication)
          .withJHipsterGenerators()
          .withJHipsterConfig({ baseName: 'sample', enableTranslation, nativeLanguage: 'en', languages: ['en'] })
          .withFiles({ '.jhipster/UserManagement.json': { fields: [{ fieldName: 'kind', fieldType: 'Kind', fieldValues: 'A,B' }] } });
      });

      it('should read the translation of the enum, and the one of the user management of the webapp only', () => {
        expect(translations).toEqual({
          enumValue: 'A',
          title: 'Users',
          entityTitle: 'Translation missing for sampleApp.userManagement.home.title',
        });
      });

      if (enableTranslation) {
        it('should write the translation file of the enum', () => {
          result.assertJsonFileContent('src/main/webapp/i18n/en/admin-kind.json', { sampleApp: { Kind: { null: '', A: 'A', B: 'B' } } });
        });
      } else {
        it('should write no translation file', () => {
          result.assertNoFile('src/main/webapp/i18n/en/admin-kind.json');
        });
      }
    });
  }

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
