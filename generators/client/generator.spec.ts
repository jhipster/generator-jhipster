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

import { testFrameworkTypes } from '../../lib/jhipster/index.ts';

import Generator from './index.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result, runResult } from '#testing';

const { CYPRESS } = testFrameworkTypes;

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));
  checkEnforcements({ client: true }, generator);

  describe('composing', () => {
    const mockedComposedGenerators = ['jhipster:common', 'jhipster:languages', 'jhipster:cypress', 'jhipster:playwright'];

    describe('with translation disabled', () => {
      const options = { enableTranslation: false };
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withJHipsterConfig(options)
          .withSkipWritingPriorities()
          .withMockedGenerators(mockedComposedGenerators);
      });

      it('should compose with jhipster:common', () => {
        runResult.assertGeneratorComposedOnce('jhipster:common');
      });
      it('should compose with jhipster:languages', () => {
        runResult.assertGeneratorComposedOnce('jhipster:languages');
      });
    });

    describe('with translation enabled', () => {
      const options = { enableTranslation: true };
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withJHipsterConfig(options)
          .withSkipWritingPriorities()
          .withMockedGenerators(mockedComposedGenerators);
      });

      it('should compose with jhipster:common', () => {
        runResult.assertGeneratorComposedOnce('jhipster:common');
      });
      it('should compose with jhipster:languages', () => {
        runResult.assertGeneratorComposedOnce('jhipster:languages');
      });
    });

    describe('without cypress', () => {
      const options = { testFrameworks: [] };
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withJHipsterConfig(options)
          .withSkipWritingPriorities()
          .withMockedGenerators(mockedComposedGenerators);
      });

      it('should compose with jhipster:common', () => {
        runResult.assertGeneratorComposedOnce('jhipster:common');
      });
      it('should compose with jhipster:languages', () => {
        runResult.assertGeneratorComposedOnce('jhipster:languages');
      });
      it('should not compose with jhipster:cypress', () => {
        runResult.assertGeneratorNotComposed('jhipster:cypress');
      });
    });

    describe('with cypress', () => {
      const options = { testFrameworks: [CYPRESS] };
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withJHipsterConfig(options)
          .withSkipWritingPriorities()
          .withMockedGenerators(mockedComposedGenerators);
      });

      it('should compose with jhipster:common', () => {
        runResult.assertGeneratorComposedOnce('jhipster:common');
      });
      it('should compose with jhipster:languages', () => {
        runResult.assertGeneratorComposedOnce('jhipster:languages');
      });
      it('should compose with jhipster:cypress', () => {
        runResult.assertGeneratorComposedOnce('jhipster:cypress');
      });
    });
  });

  describe('migration', () => {
    describe('clientTestFrameworks config', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ clientTestFrameworks: ['cypress'] } as any)
          .commitFiles()
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withSkipWritingPriorities()
          .withMockedJHipsterGenerators();
      });

      it('should merge clientTestFrameworks into testFrameworks', () => {
        runResult.assertJHipsterConfigContent({
          clientTestFrameworks: undefined,
          testFrameworks: ['cypress'],
        });
      });
    });
  });

  describe('with microservices', () => {
    const mockedComposedGenerators = [
      'jhipster:common',
      'jhipster:languages',
      'jhipster:cypress',
      'jhipster:angular',
      'jhipster:react',
      'jhipster:vue',
    ];
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withJHipsterConfig({ applicationType: 'microservice' })
        .withSkipWritingPriorities()
        .withMockedGenerators(mockedComposedGenerators);
    });

    it('should compose with jhipster:common', () => {
      result.assertGeneratorComposedOnce('jhipster:common');
    });
    it('should compose with jhipster:languages', () => {
      result.assertGeneratorNotComposed('jhipster:languages');
    });
    it('should compose with jhipster:cypress', () => {
      result.assertGeneratorNotComposed('jhipster:cypress');
    });
    it('should compose with jhipster:angular', () => {
      result.assertGeneratorNotComposed('jhipster:angular');
    });
    it('should compose with jhipster:react', () => {
      result.assertGeneratorNotComposed('jhipster:react');
    });
    it('should compose with jhipster:vue', () => {
      result.assertGeneratorNotComposed('jhipster:vue');
    });
  });
  describe('with an enum of several entities', () => {
    const writtenEnums: string[] = [];

    before(async () => {
      const myEnum = {
        fieldName: 'myEnum',
        fieldType: 'MyEnum',
        fieldValues: [{ name: 'FRENCH', value: 'a, "b"\\c\n' }, { name: 'ENGLISH' }],
      };
      const hiddenField = { fieldName: 'hidden', fieldType: 'Hidden', fieldValues: 'A,B', skipClient: true };
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipServer: true }, [
          { name: 'Foo', fields: [myEnum, hiddenField] },
          { name: 'Bar', fields: [{ ...myEnum, fieldName: 'otherEnum' }] },
          { name: 'Baz', skipClient: true, fields: [{ fieldName: 'skipped', fieldType: 'Skipped', fieldValues: 'C,D' }] },
        ])
        .onGenerator(generator => {
          const writeFiles = generator.writeFiles.bind(generator);
          generator.writeFiles = (options: any) => {
            for (const { destinationFile } of options.templates ?? []) {
              if (destinationFile.includes('/enumerations/')) writtenEnums.push(destinationFile);
            }
            return writeFiles(options);
          };
        });
    });

    it('should escape a shared custom value as one TypeScript literal', () => {
      result.assertFileContent('src/main/webapp/app/entities/enumerations/my-enum.model.ts', String.raw`FRENCH = "a, \"b\"\\c\n"`);
    });

    it('should write the model of each enum of the client once', () => {
      expect(writtenEnums).toEqual(['src/main/webapp/app/entities/enumerations/my-enum.model.ts']);
      expect(Object.keys(result.getStateSnapshot('**/enumerations/*.model.ts')).filter(file => !file.endsWith('.rest.model.ts'))).toEqual([
        'src/main/webapp/app/entities/enumerations/my-enum.model.ts',
      ]);
    });
  });

  describe('with the entities option', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ skipServer: true }, [
          { name: 'Foo', fields: [{ fieldName: 'size', fieldType: 'Size', fieldValues: 'S,M' }] },
          { name: 'Bar', fields: [{ fieldName: 'color', fieldType: 'Color', fieldValues: 'RED,BLUE' }] },
        ])
        .withOptions({ entities: ['Bar'] });
    });

    it('should write the enum models of the entities of the option', () => {
      expect(Object.keys(result.getStateSnapshot('**/enumerations/*.model.ts')).filter(file => !file.endsWith('.rest.model.ts'))).toEqual([
        'src/main/webapp/app/entities/enumerations/color.model.ts',
      ]);
    });
  });
});
