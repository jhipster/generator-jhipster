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
import { basename, join } from 'node:path';

import { snakeCase, upperFirst } from '../../lib/utils/string-utils.ts';
import BaseApplicationGenerator from '../base-application/index.ts';

import { allGeneratorsConfig, subGeneratorPrompts } from './constants.ts';
import type Generator from './index.ts';

import { testBlueprintSupport } from '#test-support';
import { createTestHelpers, typedResult } from '#testing';

const generator = basename(import.meta.dirname);
const helpers = createTestHelpers<Generator>({
  importMeta: import.meta,
});
const result = typedResult<Generator>();

const mockedGenerators = ['jhipster:init'];

const expectedPriorities = [
  'initializing',
  'prompting',
  'configuring',
  'composing',
  'composingComponent',
  'loading',
  'composingBootstrap',
  'preparing',
  'postPreparing',
  'configuringEachEntity',
  'loadingEntities',
  'postLoadingEntities',
  'preparingEachEntity',
  'preparingEachEntityField',
  'preparingEachEntityRelationship',
  'postPreparingEachEntity',
  'default',
  'writing',
  'writingEntities',
  'postWriting',
  'postWritingEntities',
  'install',
  'postInstall',
  'end',
];

describe(`generator - ${generator}`, () => {
  it('should support features parameter', async () => {
    expect(await helpers.forwardsFeaturesParameter()).toBe(true);
  });
  describe('help', () => {
    it('should print expected information - snapshot', async () => {
      expect(await helpers.getCommandHelpOutput()).toMatchSnapshot();
    });
  });
  describe('blueprint support', () => testBlueprintSupport(helpers.commandName!));

  describe('migration', () => {
    describe('javascriptBlueprint option', () => {
      describe('blueprints prior to v9.0.1', () => {
        before(async () => {
          await helpers.runJHipster().withJHipsterConfig({ jhipsterVersion: '9.0.0' }).commitFiles().withMockedGenerators(mockedGenerators);
        });

        it('should set javascriptBlueprint to true', () => {
          result.assertJHipsterConfigContent({
            javascriptBlueprint: true,
          });
        });
      });

      describe('blueprints after v9.0.1', () => {
        before(async () => {
          await helpers.runJHipster().withJHipsterConfig({ jhipsterVersion: '9.0.1' }).commitFiles().withMockedGenerators(mockedGenerators);
        });

        it('should not set', () => {
          result.assertJHipsterConfigContent({
            javascriptBlueprint: undefined,
          });
        });
      });
    });
  });

  describe('priorities', () => {
    it('should offer the priorities that have a task group helper and a priority constant', () => {
      const prioritiesPrompt = subGeneratorPrompts({ subGenerator: 'client', additionalSubGenerator: false }).find(
        prompt => prompt.name === 'priorities',
      )!;
      expect(prioritiesPrompt.choices).toEqual(expectedPriorities);
      for (const priority of prioritiesPrompt.choices) {
        expect(typeof (BaseApplicationGenerator.prototype as any)[`as${upperFirst(priority)}TaskGroup`]).toBe('function');
        expect(typeof (BaseApplicationGenerator as any)[snakeCase(priority).toUpperCase()]).toBe('string');
      }
    });
    it('should default to the offered priorities with all generators', () => {
      expect(allGeneratorsConfig().generators.client.priorities).toEqual(expectedPriorities);
    });
  });

  describe('with', () => {
    describe('default config', () => {
      before(async () => {
        await helpers.runJHipster().withJHipsterConfig().withMockedGenerators(mockedGenerators);
      });
      it('should compose with init generator', () => {
        result.assertGeneratorComposedOnce('jhipster:init');
      });
      it('should write files and match snapshot', () => {
        expect(result.getStateSnapshot()).toMatchSnapshot();
      });
      it('should match application snapshot', () => {
        const { application } = result;
        expect(application).toMatchSnapshot({
          jhipsterPackageJson: expect.any(Object),
        });
      });
    });
    describe('all option', () => {
      before(async () => {
        await helpers.runJHipster().withOptions({ allGenerators: true }).withMockedGenerators(mockedGenerators);
      });
      it('should compose with init generator', () => {
        result.assertGeneratorComposedOnce('jhipster:init');
      });
      it('should match snapshot', () => {
        expect(result.getStateSnapshot()).toMatchSnapshot();
      });
      it('should match application snapshot', () => {
        const { application } = result;
        expect(application).toMatchSnapshot({
          jhipsterPackageJson: expect.any(Object),
          generators: expect.any(Object),
          subGenerators: expect.any(Array),
        });
      });
    });
    describe('all-priorities option', () => {
      before(async () => {
        await helpers
          .runJHipster()
          .withOptions({ subGenerators: ['client'], additionalSubGenerators: 'custom', allPriorities: true })
          .withMockedGenerators(mockedGenerators);
      });
      it('should store the priorities that have a task group helper', () => {
        const yoRc = result.fs.readJSON(join(result.cwd, '.yo-rc.json')) as {
          'generator-jhipster': { generators: Record<string, { priorities: string[] }> };
        };
        expect(yoRc['generator-jhipster'].generators.client.priorities).toEqual(expectedPriorities);
        expect(yoRc['generator-jhipster'].generators.custom.priorities).toEqual(expectedPriorities);
      });
    });
    describe('local-blueprint option', () => {
      before(async () => {
        await helpers.runJHipster().withOptions({ localBlueprint: true }).withMockedGenerators(mockedGenerators);
      });
      it('should not compose with init generator', () => {
        result.assertGeneratorNotComposed('jhipster:init');
      });
      it('should match snapshot', () => {
        expect(result.getStateSnapshot()).toMatchInlineSnapshot(`
{
  ".yo-rc.json": {
    "stateCleared": "modified",
  },
}
`);
      });
      it('should match application snapshot', () => {
        const { application } = result;
        expect(application).toMatchSnapshot({
          jhipsterPackageJson: expect.any(Object),
        });
      });
    });
    describe('local-blueprint option and app generator', () => {
      before(async () => {
        await helpers
          .runJHipster()
          .withOptions({ localBlueprint: true, subGenerators: ['app'], allPriorities: true })
          .withMockedGenerators(mockedGenerators);
      });
      it('should not compose with init generator', () => {
        result.assertGeneratorNotComposed('jhipster:init');
      });
      it('should write java files with gradle build tool and match snapshot', () => {
        expect(result.getStateSnapshot()).toMatchInlineSnapshot(`
{
  ".blueprint/app/command.ts": {
    "stateCleared": "modified",
  },
  ".blueprint/app/generator.ts": {
    "stateCleared": "modified",
  },
  ".blueprint/app/index.ts": {
    "stateCleared": "modified",
  },
  ".blueprint/app/templates/template-file-app.ejs": {
    "stateCleared": "modified",
  },
  ".yo-rc.json": {
    "stateCleared": "modified",
  },
}
`);
      });
      it('should match application snapshot', () => {
        const { application } = result;
        expect(application).toMatchSnapshot({
          jhipsterPackageJson: expect.any(Object),
        });
      });
    });
  });
});
