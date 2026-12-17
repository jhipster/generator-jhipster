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
import { after, before, describe, expect, it } from 'expect-node';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

import BaseApplicationGenerator from '../../../base-application/index.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(dirname(import.meta.dirname), '../'))}:${basename(import.meta.dirname)}`;

const translation = { home: { title: 'Welcome' } };
const writeHome = (application: any) =>
  application.writeTranslationFiles({
    files: ['home'],
    destinationFile: (languageTag: string, file: string) => `i18n/${languageTag}/${file}.json`,
  });

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  describe('with the translation enabled', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr', 'en'], skipUserManagement: true })
        .withTask('postPreparing', function ({ application }: any) {
          application.loadTranslation({ languageTag: 'fr', file: 'home', translation });
          // Read only, without its file.
          application.loadTranslation({ languageTag: 'fr', translation: { menu: { title: 'Menu' } } });
        })
        .withTask('writing', function ({ application }: any) {
          writeHome(application);
        });
    });

    it('should write the translation file - snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should read the translation', () => {
      expect(result.application!.translations).toEqual({ ...translation, menu: { title: 'Menu' } });
    });

    it('should write the loaded file', () => {
      result.assertJsonFileContent('i18n/fr/home.json', translation);
    });
  });

  describe('with the translation disabled', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr', skipUserManagement: true })
        .withTask('postPreparing', function ({ application }: any) {
          application.loadTranslation({ languageTag: 'fr', file: 'home', translation });
          application.loadTranslation({ languageTag: 'en', file: 'home', translation: { home: { title: 'Hi', subtitle: 'Home' } } });
          application.loadTranslation({ languageTag: 'de', file: 'home', translation: { home: { other: 'Andere' } } });
        })
        .withTask('writing', function ({ application }: any) {
          writeHome(application);
        });
    });

    it('should write no file - snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should read the native language, English as its fallback, without a file', () => {
      expect(result.application!.translations).toEqual({ home: { title: 'Welcome', subtitle: 'Home' } });
      expect(result.application!.getWebappTranslation!('home.title')).toBe('Welcome');
    });
  });

  describe('loadTranslationFiles', () => {
    const templatesFolder = mkdtempSync(join(tmpdir(), 'i18n-bootstrap-'));
    after(() => rmSync(templatesFolder, { recursive: true }));

    const loadAndWrite = async function ({ application }: any) {
      application.loadTranslationFiles({
        templatesFolders: [templatesFolder],
        folder: (languageTag: string) => languageTag,
        names: { app: 'Shop' },
        conditions: { home: { 'home.gateway': ({ gateway }: { gateway?: boolean }) => gateway } },
        context: { appName: 'Shop' },
      });
      application.writeTranslationFiles({
        files: ['home', 'menu'],
        destinationFile: (languageTag: string, file: string) => `i18n/${languageTag}/${file}.json`,
      });
    };

    before(() => {
      mkdirSync(join(templatesFolder, 'fr'), { recursive: true });
      mkdirSync(join(templatesFolder, 'en'), { recursive: true });
      writeFileSync(join(templatesFolder, 'en/other.json'), JSON.stringify({ other: { title: 'Other', subtitle: 'Fallback' } }));
      writeFileSync(join(templatesFolder, 'fr/home.json'), JSON.stringify({ home: { title: 'Bienvenue {app}', gateway: 'Passerelle' } }));
      writeFileSync(join(templatesFolder, 'fr/menu.json.ejs'), '{ "menu": { "title": "Menu <%= appName %>" } }');
      writeFileSync(join(templatesFolder, 'fr/other.json'), JSON.stringify({ other: { title: 'Autre' } }));
    });

    describe('with the translation enabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'], skipUserManagement: true })
          .withTask('writing', loadAndWrite);
      });

      it('should translate the languages of the application', () => {
        expect(result.application!.translationLanguages.map(({ languageTag }: { languageTag: string }) => languageTag)).toEqual(['fr']);
      });

      it('should write the files asked - snapshot', () => {
        expect(result.getStateSnapshot()).toMatchSnapshot();
      });

      it('should load every file of the language, with its names and without the keys whose conditions do not hold', () => {
        expect(result.application!.translations).toEqual({
          home: { title: 'Bienvenue Shop' },
          menu: { title: 'Menu Shop' },
          other: { title: 'Autre' },
        });
      });
    });

    describe('with the translation disabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr' })
          .withTask('writing', loadAndWrite);
      });

      it('should write no file', () => {
        result.assertNoFile('i18n/fr/home.json');
      });

      it('should load every file of the language', () => {
        expect(result.application!.getWebappTranslation!('other.title')).toBe('Autre');
        expect(result.application!.getWebappTranslation!('menu.title')).toBe('Menu Shop');
        expect(result.application!.getWebappTranslation!('other.subtitle')).toBe('Fallback');
      });
    });
  });

  describe('backend translations', () => {
    // The backend gives the folder of its messages, the java bootstrap is not composed here.
    const runWithBackend = (config: Record<string, any>, serverI18nDir?: string) => {
      let application: any;
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ baseName: 'shop', ...config })
          .withTask('loading', function ({ application }: any) {
            if (serverI18nDir) application.serverI18nDir = serverI18nDir;
          })
          .withTask('preparing', function ({ application }: any) {
            // Merged before the files are loaded.
            application.mergeBackendTranslation({ languageTag: 'fr', translation: { error: { reason: 'Courriel non envoyé' } } });
          })
          .withTask('writing', function ({ application: writingApplication }: any) {
            application = writingApplication;
          });
      });
      return () => application;
    };

    describe('with the translation enabled', () => {
      const application = runWithBackend({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] }, 'src/main/resources/i18n/');

      it('should load the languages of the application and English, the messages of the default locale', () => {
        expect(application().backendTranslationLanguages.map(({ languageTag }: any) => languageTag)).toEqual(['fr', 'en']);
        expect(application().getBackendTranslationFile('en', 'messages').error.title).toBe('Your request cannot be processed');
      });

      it('should load the messages with the name of the application and the emails of the accounts', () => {
        expect(application().getBackendTranslationFile('en', 'messages').email.activation.title).toBe('shop account activation');
      });

      it('should load the reasons a creation email is not sent', () => {
        expect(application().getBackendTranslationFile('en', 'messages').error.mail).toEqual({
          authunsupported: 'The mail server and the application have no authentication method in common.',
          sendfailed: 'The email could not be sent.',
        });
        expect(application().getBackendTranslationFile('fr', 'messages').error.mail.sendfailed).toBe("Le courriel n'a pas pu être envoyé.");
      });

      it('should merge a translation given before the files are loaded', () => {
        expect(application().getBackendTranslationFile('fr', 'messages').error).toMatchObject({
          title: 'Votre demande ne peut être traitée',
          reason: 'Courriel non envoyé',
        });
      });

      it('should merge a translation given once the files are loaded', () => {
        application().mergeBackendTranslation({ languageTag: 'en', translation: { error: { reason: 'Email not sent' } } });
        expect(application().getBackendTranslationFile('en', 'messages').error.reason).toBe('Email not sent');
        expect(application().getBackendTranslationFile('fr', 'messages').error.reason).toBe('Courriel non envoyé');
      });

      it('should keep the backend and the client translations apart, an equal key of one changing nothing of the other', () => {
        application().loadTranslation({ languageTag: 'fr', file: 'error', translation: { error: { title: 'Page d’erreur !' } } });
        expect(application().getBackendTranslationFile('fr', 'messages').error.title).toBe('Votre demande ne peut être traitée');

        application().mergeBackendTranslation({ languageTag: 'fr', translation: { error: { title: 'Requête refusée' } } });
        expect(application().getWebappTranslation('error.title')).toBe('Page d’erreur !');
        expect(application().getBackendTranslationFile('fr', 'messages').error.title).toBe('Requête refusée');
      });
    });

    describe('without the user management', () => {
      const application = runWithBackend({ skipUserManagement: true }, 'src/main/resources/i18n/');

      it('should load the messages without the emails of the accounts nor the reasons they are not sent', () => {
        const messages = application().getBackendTranslationFile('en', 'messages');
        expect(messages.error.title).toBe('Your request cannot be processed');
        expect(messages.email).toBeUndefined();
        expect(messages.error.mail).toBeUndefined();
      });
    });

    describe('without a backend', () => {
      const application = runWithBackend({});

      it('should load no backend messages', () => {
        expect(application().getBackendTranslationFile('en', 'messages')).toBeUndefined();
      });
    });
  });

  describe('translationLanguages without the translation', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr' });
    });

    it('should be the native language and English', () => {
      expect(result.application!.translationLanguages.map(({ languageTag }: { languageTag: string }) => languageTag)).toEqual(['fr', 'en']);
    });
  });

  describe('getEntityTranslation', () => {
    let translation: Record<string, any>;
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig()
        .withTask('writing', function ({ application }: any) {
          translation = application.getEntityTranslation('pt-br', {
            frontendAppName: 'jhipsterApp',
            entityTranslationKey: 'order',
            entityNameHumanized: 'Order',
            entityNamePluralHumanized: 'Orders',
            entityI18nVariant: 'female',
            fields: [],
            relationships: [],
          });
        });
    });

    it('should build the translation from the texts of the language', () => {
      expect(translation.jhipsterApp.order.home).toMatchObject({ title: 'Orders', createLabel: 'Criar nova Order' });
    });
  });

  describe('with the translation files of the project', () => {
    const projectFiles = {
      '.blueprint/i18n/fr/_global.json': { global: { title: 'Mon application' }, custom: { hello: 'Bonjour' } },
      '.blueprint/i18n/fr/health-indicators.json': { health: { indicator: { inventory: 'Inventaire' } } },
      '.blueprint/i18n/fr/health-groups.json': { health: { groups: { liveness: 'Vivacité' } } },
      // A translation file read only, for the generators.
      '.blueprint/i18n/fr/labels.json': { labels: { save: 'Enregistrer' } },
      // The translation of an entity, of the file of its name.
      '.blueprint/i18n/fr/order.json': { shopApp: { order: { home: { title: 'Mes commandes' } } } },
    };
    const loadHealthIndicators = function ({ application }: any) {
      // A generator loads, once prepared, a file of the name of a translation file of the project.
      application.loadTranslation({
        languageTag: 'fr',
        file: 'health-indicators',
        translation: { health: { indicator: { inventory: 'Inventory', shipping: 'Expédition' } } },
      });
      // A generator loads a key the project changes to another file.
      application.loadTranslation({ languageTag: 'fr', file: 'labels-of-a-generator', translation: { labels: { save: 'Save' } } });
    };
    const writeGlobal = function ({ application }: any) {
      // A generator adds a key the project changes to another file.
      application.mergeTranslation({
        languageTag: 'fr',
        destinationFile: 'src/main/webapp/i18n/fr/menu.json',
        translation: { custom: { hello: 'Salut' } },
      });
      const destinationFile = (languageTag: string, file: string) => `src/main/webapp/i18n/${languageTag}/${file}.json`;
      application.writeTranslationFiles({ files: ['_global', 'health-indicators', 'labels-of-a-generator'], destinationFile });
    };

    describe('with the translation enabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
          .withSharedApplication({ clientI18nDir: 'src/main/webapp/i18n/' })
          .withFiles(projectFiles)
          .withTask('postPreparing', loadHealthIndicators)
          .withTask('writing', writeGlobal);
      });

      it('should merge the keys of the project into the webapp file of the same name', () => {
        result.assertJsonFileContent('src/main/webapp/i18n/fr/_global.json', {
          global: { title: 'Mon application', menu: { home: 'Accueil' } },
          custom: { hello: 'Bonjour' },
        });
        expect(result.application!.getWebappTranslation!('global.title')).toBe('Mon application');
      });

      it('should merge a translation file of the project into the file of the same name a generator adds', () => {
        result.assertJsonFileContent('src/main/webapp/i18n/fr/health-indicators.json', {
          health: { indicator: { inventory: 'Inventaire', shipping: 'Expédition' } },
        });
        expect(result.application!.getWebappTranslation!('health.indicator.inventory')).toBe('Inventaire');
      });

      it('should read a translation file of the project without output template, and write no file of it', () => {
        result.assertNoFile('src/main/webapp/i18n/fr/labels.json');
        expect(result.application!.getWebappTranslation!('labels.save')).toBe('Enregistrer');
      });

      it('should read a translation file of the project of another name, and write no file of it', () => {
        result.assertNoFile('src/main/webapp/i18n/fr/health-groups.json');
        // The custom health keys are read along the ones of the webapp.
        expect(result.application!.getWebappTranslation!('health.groups.liveness')).toBe('Vivacité');
        expect(result.application!.getWebappTranslation!('health.indicator.binders')).toBeDefined();
      });

      it('should give the keys of the project to a translation a generator adds to another file', () => {
        result.assertJsonFileContent('src/main/webapp/i18n/fr/menu.json', { custom: { hello: 'Bonjour' } });
      });

      it('should give the keys of the project to a translation a generator loads once prepared, of another file', () => {
        result.assertJsonFileContent('src/main/webapp/i18n/fr/labels-of-a-generator.json', { labels: { save: 'Enregistrer' } });
      });

      it('should merge the translation file of the project of the name of an entity into its translation', () => {
        expect(
          result.application!.getEntityTranslation('fr', {
            entityTranslationKey: 'order',
            frontendAppName: 'shopApp',
            entityInstance: 'order',
            entityAngularName: 'Order',
            entityClassHumanized: 'Order',
            entityClassPluralHumanized: 'Orders',
            fields: [],
            relationships: [],
          }),
        ).toMatchObject({ shopApp: { order: { home: { title: 'Mes commandes' } } } });
      });
    });

    describe('with the translation disabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr' })
          .withSharedApplication({ clientI18nDir: 'src/main/webapp/i18n/' })
          .withFiles(projectFiles)
          .withTask('postPreparing', loadHealthIndicators)
          .withTask('writing', writeGlobal);
      });

      it('should write no translation file', () => {
        result.assertNoFile('src/main/webapp/i18n/fr/health-groups.json');
        result.assertNoFile(['src/main/webapp/i18n/fr/global.json', 'src/main/webapp/i18n/fr/_global.json']);
      });

      it('should read the texts of the project', () => {
        expect(result.application!.getWebappTranslation!('global.title')).toBe('Mon application');
        expect(result.application!.getWebappTranslation!('health.indicator.inventory')).toBe('Inventaire');
      });
    });
  });

  describe('with the entities command of a translated application', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
        .withSharedApplication({ clientI18nDir: 'src/main/webapp/i18n/' })
        .withOptions({ commandName: 'entities' })
        .withFiles({ 'src/main/webapp/i18n/fr/order.json': { shopApp: { order: { home: { title: 'Commandes' } } } } });
    });

    it('should read the translation files the application has, in memory too', () => {
      expect(result.application!.getWebappTranslation!('shopApp.order.home.title')).toBe('Commandes');
    });
  });

  describe('with the entities command of a translated application and the translation files of the project', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
        .withSharedApplication({ clientI18nDir: 'src/main/webapp/i18n/' })
        .withOptions({ commandName: 'entities' })
        .withFiles({
          'src/main/webapp/i18n/fr/global.json': { global: { title: 'Ancien titre' } },
          '.blueprint/i18n/fr/global.json': { global: { title: 'Mon application' } },
        });
    });

    it('should take the keys of the project over the files the application has', () => {
      expect(result.application!.getWebappTranslation!('global.title')).toBe('Mon application');
    });
  });

  describe('mergeTranslation', () => {
    const mergeMenu = function ({ application }: any) {
      application.mergeTranslation({
        languageTag: 'fr',
        destinationFile: 'i18n/fr/global.json',
        translation: { global: { menu: { entities: { order: 'Commande' } } } },
      });
    };

    describe('with the translation enabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: true, nativeLanguage: 'fr', languages: ['fr'] })
          .withFiles({ 'i18n/fr/global.json': { global: { title: 'Titre' } } })
          .withTask('writing', mergeMenu);
      });

      it('should merge the translation into the file - snapshot', () => {
        expect(result.getStateSnapshot()).toMatchSnapshot();
      });

      it('should read the translation', () => {
        expect(result.application!.getWebappTranslation!('global.menu.entities.order')).toBe('Commande');
      });
    });

    describe('with the translation disabled', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withJHipsterConfig({ enableTranslation: false, nativeLanguage: 'fr' })
          .withTask('writing', mergeMenu);
      });

      it('should write no file', () => {
        result.assertNoFile('i18n/fr/global.json');
      });

      it('should read the translation', () => {
        expect(result.application!.getWebappTranslation!('global.menu.entities.order')).toBe('Commande');
      });
    });
  });

  describe('loading the translations of the entities, with an application not translated', () => {
    const translations: Record<string, string> = {};

    /** A generator of the application reading the translations before the files are written. */
    class TranslationReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
      }

      get [BaseApplicationGenerator.DEFAULT]() {
        return {
          readTranslations: ({ application }: any) => {
            translations.title = application.getWebappTranslation('sampleApp.foo.home.title');
            translations.field = application.getWebappTranslation('sampleApp.foo.myEnum');
            translations.french = application.getWebappTranslation('sampleApp.MyEnum.FRENCH');
            translations.english = application.getWebappTranslation('sampleApp.MyEnum.ENGLISH');
            translations.menu = application.getWebappTranslation('global.menu.entities.foo');
            translations.skippedField = application.getWebappTranslation('sampleApp.foo.hidden');
            translations.skippedEntity = application.getWebappTranslation('sampleApp.bar.home.title');
            translations.skippedEnum = application.getWebappTranslation('sampleApp.Status.ON');
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationReader)
        // The bootstrap of the translations runs, with the bootstraps it depends on only.
        .withJHipsterGenerators()
        .withJHipsterConfig({ baseName: 'sample', enableTranslation: false, skipUserManagement: true }, [
          {
            name: 'Foo',
            fields: [
              { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH (fr),ENGLISH' },
              { fieldName: 'hidden', fieldType: 'String', options: { skipClient: true } },
            ],
          },
          { name: 'Bar', skipClient: true, fields: [{ fieldName: 'status', fieldType: 'Status', fieldValues: 'ON (on)' }] },
        ]);
    });

    it('should read the translations of each entity before the files are written, the ones the clients skip too', () => {
      expect(translations).toEqual({
        title: 'Foos',
        field: 'My Enum',
        french: 'fr',
        english: 'ENGLISH',
        menu: 'Foo',
        skippedField: 'Hidden',
        skippedEntity: 'Bars',
        skippedEnum: 'on',
      });
    });
  });

  describe('loading the translations of the entities, with a translation of an entity in the project', () => {
    const translations: Record<string, string> = {};

    /** A generator of the application reading the translations once the files are written. */
    class TranslationReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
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

  describe('loading the translations of the entities, with the entities command of a translated application', () => {
    const translations: Record<string, string> = {};

    /** A generator of the application reading the translations while the files are written. */
    class TranslationReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
      }

      get [BaseApplicationGenerator.WRITING]() {
        return {
          readTranslations: ({ application }: any) => {
            translations.title = application.getWebappTranslation('sampleApp.foo.home.title');
            translations.french = application.getWebappTranslation('sampleApp.MyEnum.FRENCH');
            translations.menu = application.getWebappTranslation('global.menu.entities.foo');
            translations.global = application.getWebappTranslation('global.title');
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationReader)
        .withJHipsterGenerators()
        .withJHipsterConfig(
          { baseName: 'sample', enableTranslation: true, nativeLanguage: 'en', languages: ['en'], skipUserManagement: true },
          [{ name: 'Foo', fields: [{ fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH (fr),ENGLISH' }] }],
        )
        .withSharedApplication({ clientI18nDir: 'src/main/webapp/i18n/' })
        .withOptions({ commandName: 'entities' })
        .withFiles({
          'src/main/webapp/i18n/en/foo.json': { sampleApp: { foo: { home: { title: 'Old Foos' } } } },
          'src/main/webapp/i18n/en/myEnum.json': { sampleApp: { MyEnum: { FRENCH: 'Old French' } } },
          'src/main/webapp/i18n/en/global.json': { global: { title: 'My title', menu: { entities: { foo: 'Old Foo' } } } },
        });
    });

    it('should read the translations of the entities over the files the application has, and the other keys of the files', () => {
      expect(translations).toEqual({ title: 'Foos', french: 'fr', menu: 'Foo', global: 'My title' });
    });
  });

  describe('loading the translations of the entities, with an application translated in several languages', () => {
    const entityTranslationLanguages: string[] = [];

    /** A generator of the application recording the languages of the translations of the entities built. */
    class TranslationRecorder extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:languages:i18n-bootstrap');
      }

      get [BaseApplicationGenerator.POST_PREPARING]() {
        return {
          recordEntityTranslations: ({ application }: any) => {
            const { getEntityTranslation } = application;
            application.getEntityTranslation = (languageTag: string, entity: any) => {
              entityTranslationLanguages.push(languageTag);
              return getEntityTranslation(languageTag, entity);
            };
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationRecorder)
        .withJHipsterGenerators()
        .withJHipsterConfig(
          { baseName: 'sample', enableTranslation: true, nativeLanguage: 'fr', languages: ['fr', 'de', 'en'], skipUserManagement: true },
          [{ name: 'Foo' }],
        )
        .withSharedApplication({ languagesToGenerate: ['fr', 'de', 'en'] });
    });

    it('should build the translation of each entity for the native language and English only, the ones read without a file', () => {
      expect(entityTranslationLanguages).toEqual(['fr', 'en']);
    });
  });
});
