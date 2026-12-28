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

import { beforeEach, describe, exnode, expect, it } from 'expect-node';

import EnvironmentBuilder from './environment-builder.ts';
import { createProgram, runJHipster, shouldDisableBlueprints } from './program.ts';

import { createBlueprintFiles, defaultHelpers as helpers } from '#testing';

describe('cli - program', () => {
  beforeEach(async () => {
    await helpers.prepareTemporaryDir();
  });

  describe('shouldDisableBlueprints', () => {
    it('is true when --disable-blueprints is passed', () => {
      expect(shouldDisableBlueprints(['node', 'jhipster', 'app', '--disable-blueprints'])).toBe(true);
    });

    it('is true for a command that opts out of blueprints', () => {
      expect(shouldDisableBlueprints(['node', 'jhipster', 'info'])).toBe(true);
    });

    it('is false for a command that composes with blueprints', () => {
      expect(shouldDisableBlueprints(['node', 'jhipster', 'app'])).toBe(false);
    });
  });

  describe('adding a negative option', () => {
    it('when executing should not set insight', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster']);
      expect(command.opts().insight).toBeUndefined();
    });
    it('when executing with --insight should set insight to true', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster', '--insight']);
      expect(command.opts().insight).toBe(true);
    });
    it('when executing with --no-insight should set insight to true', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster', '--no-insight']);
      expect(command.opts().insight).toBe(false);
    });
  });

  describe('adding an option with default value', () => {
    it('when executing should not set insight', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster']);
      expect(command.opts().skipYoResolve).toBe(false);
    });
    it('when executing with --skip-yo-resolve should set insight to true', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster', '--skip-yo-resolve']);
      expect(command.opts().skipYoResolve).toBe(true);
    });
    it('when executing with --no-skip-yo-resolve should set insight to false', async () => {
      const command = await createProgram().parseAsync(['jhipster', 'jhipster', '--no-skip-yo-resolve']);
      expect(command.opts().skipYoResolve).toBe(false);
    });
  });

  describe('runJHipster', () => {
    /** The options the command gives to its generator; installing a blueprint from npm fails. */
    const optionsOf = async (argv: string[]) => {
      const run = exnode.fn<EnvironmentBuilder['env']['run']>(() => Promise.resolve());
      await runJHipster({
        argv,
        program: createProgram().exitOverride(),
        silent: true,
        createEnvBuilder: async (envOptions, prepareOptions) => {
          const envBuilder = EnvironmentBuilder.create(envOptions);
          Object.assign(envBuilder.getEnvironment(), { run, installLocalGenerators: () => Promise.reject(new Error('install')) });
          return envBuilder.prepare(prepareOptions);
        },
      });
      expect(run).toHaveBeenCalledTimes(1);
      return run.mock.calls[0][1];
    };

    describe('with an installed blueprint', () => {
      beforeEach(async () => {
        await helpers
          .prepareTemporaryDir()
          .withFiles(createBlueprintFiles('generator-jhipster-foo', { generator: ['app'] }))
          .commitFiles();
      });

      for (const blueprintsArgv of [['--blueprints', 'foo'], ['--blueprints=foo']]) {
        it(`should give the blueprint of ${blueprintsArgv.join(' ')} to the generator`, async () => {
          expect(await optionsOf(['node', 'jhipster', 'app', ...blueprintsArgv])).toMatchObject({ blueprints: 'generator-jhipster-foo' });
        });
      }
    });

    it('should not install the blueprints of .yo-rc.json with --disable-blueprints', async () => {
      await helpers
        .prepareTemporaryDir()
        .withFiles({ '.yo-rc.json': { 'generator-jhipster': { blueprints: [{ name: 'generator-jhipster-foo' }] } } })
        .commitFiles();
      expect(await optionsOf(['node', 'jhipster', 'app', '--disable-blueprints'])).toMatchObject({
        blueprints: '',
        disableBlueprints: true,
      });
    });
  });

  describe('running a nested command', () => {
    it('should accept the options of the generators of the command', async () => {
      const run = exnode.fn<EnvironmentBuilder['env']['run']>(() => Promise.resolve());
      await runJHipster({
        argv: ['node', 'jhipster', 'ci-cd:github', '--export-application'],
        program: createProgram().exitOverride(),
        silent: true,
        createEnvBuilder: async (envOptions, prepareOptions) => {
          const envBuilder = EnvironmentBuilder.create(envOptions);
          envBuilder.getEnvironment().run = run;
          return envBuilder.prepare(prepareOptions);
        },
      });
      expect(run).toHaveBeenCalledTimes(1);
      const [[generator, options]] = run.mock.calls;
      expect(generator).toBe('jhipster:ci-cd:github');
      expect(options).toMatchObject({ commandName: 'ci-cd:github', exportApplication: true });
    });
  });
});
