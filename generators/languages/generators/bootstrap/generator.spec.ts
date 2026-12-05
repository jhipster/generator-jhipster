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
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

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

  describe('without the name of a client application', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withJHipsterConfig({ baseName: 'sample' }, [{ name: 'Foo' }]);
    });

    it('should root the translations at the name the base name gives to a client application', () => {
      expect(result.application!.appTranslationRoot).toBe('sampleApp');
      expect(result.entities!.Foo).toMatchObject({ i18nKeyPrefix: 'sampleApp.foo' });
    });
  });

  describe('with the name of a client application a generator gives while preparing', () => {
    const read: Record<string, string> = {};

    /** A generator naming the client application while preparing, once the languages are prepared. */
    class ClientNaming extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      get [BaseApplicationGenerator.PREPARING]() {
        return {
          nameClientApplication: ({ application }: any) => {
            application.frontendAppName = 'otherApp';
          },
        };
      }
    }

    /** A generator of the application reading the root of its translations. */
    class TranslationRootReader extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false });
      }

      async beforeQueue() {
        await this.dependsOnJHipster('jhipster:languages:bootstrap');
        // Composed after the bootstrap of the languages: it prepares the application after it.
        await this.composeWith('test:client-naming');
      }

      get [BaseApplicationGenerator.DEFAULT]() {
        return {
          readTranslationRoot: ({ application, entities }: any) => {
            read.appTranslationRoot = application.appTranslationRoot;
            read.i18nKeyPrefix = entities.find((entity: any) => entity.name === 'Foo').i18nKeyPrefix;
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(TranslationRootReader)
        .withJHipsterGenerators()
        .withGenerators([[ClientNaming, { namespace: 'test:client-naming' }]])
        .withJHipsterConfig({ baseName: 'sample', skipUserManagement: true }, [{ name: 'Foo' }]);
    });

    it('should root the translations at the name of the client application', () => {
      expect(read).toEqual({ appTranslationRoot: 'otherApp', i18nKeyPrefix: 'otherApp.foo' });
    });
  });
});
