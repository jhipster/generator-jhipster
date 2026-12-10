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
import { before, describe, expect, fn, it } from 'expect-node';
import { readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, sep } from 'node:path';

import { simpleGit } from 'simple-git';

import type EnvironmentBuilder from '../../cli/environment-builder.ts';

import Generator from './index.ts';
import { UPGRADE_BRANCH } from './support/index.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = basename(import.meta.dirname);

/** A builder whose environment runs nothing. */
const fakeCreateEnvBuilder = (async () => ({
  getEnvironment: () => ({ run: () => {} }),
})) as unknown as typeof EnvironmentBuilder.createDefaultBuilder;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);

  it('should throw without config', async () => {
    await expect(helpers.runJHipster(generator)).rejects.toThrow(
      "Could not find a valid JHipster application configuration, check if the '.yo-rc.json' file exists and if the 'generator-jhipster' key exists inside it.",
    );
  });
  it('should throw without baseName', async () => {
    await expect(helpers.runJHipster(generator).withFiles({ '.yo-rc.json': { 'generator-jhipster': { foo: 'bar' } } })).rejects.toThrow(
      'Current directory does not contain a JHipster project.',
    );
  });
  it('should throw with JHipster less than 7.9.3', async () => {
    await expect(
      helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.3' } },
        }),
    ).rejects.toThrow('Upgrade the project to JHipster 7.9.4 before upgrading to the latest version.');
  });
  it('should throw with dirty git', async () => {
    await expect(
      helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .onEnvironment(async ctx => {
          await simpleGit(ctx.cwd).init().add('package.json').commit('project');
        }),
    ).rejects.toThrow('local changes found.');
  });
  it('should throw at upgrade branch', async () => {
    await expect(
      helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .onEnvironment(async ctx => {
          await simpleGit(ctx.cwd).init().add('.').commit('project', ['--no-verify']).checkoutLocalBranch(UPGRADE_BRANCH);
        }),
    ).rejects.toThrow('You are on the upgrade branch, please switch to another branch before upgrading.');
  });
  describe('with createEnvBuilder option', () => {
    let createEnvBuilder: any;

    before(async () => {
      createEnvBuilder = fn().mockReturnValue({ getEnvironment: () => ({ run: () => {} }) });
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withSpawnMock()
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .withOptions({
          programName: 'customProgramName',
          createEnvBuilder,
        });
    });
    it('should call createEnvBuilder', async () => {
      expect(createEnvBuilder).toHaveBeenCalledTimes(1);
    });
  });
  describe('with createEnvBuilder and applyConfig options', () => {
    let createEnvBuilder: any;

    before(async () => {
      createEnvBuilder = fn().mockReturnValue({ getEnvironment: () => ({ run: () => {} }) });
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withSpawnMock()
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .withOptions({
          programName: 'customProgramName',
          applyConfig: true,
          createEnvBuilder,
        });
    });
    it('should call createEnvBuilder twice', async () => {
      expect(createEnvBuilder).toHaveBeenCalledTimes(2);
    });
  });
  describe('with programName option', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withSpawnMock({
          registerNodeMockDefaults: false,
          stub: fn(),
        })
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .withOptions({
          programName: 'customProgramName',
          createEnvBuilder: fakeCreateEnvBuilder,
        });
    });
    it('should execute programName', async () => {
      expect(result.spawnStub).toHaveBeenLastCalledWith(
        'spawn',
        'npx',
        [
          '--no',
          '--',
          'customProgramName',
          '--with-entities',
          '--force',
          '--skip-install',
          '--skip-git',
          '--ignore-errors',
          '--no-insight',
          '--skip-checks',
        ],
        expect.any(Object),
      );
    });
  });

  describe('with programName and executable options', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withSpawnMock({
          registerNodeMockDefaults: false,
          stub: fn(),
        })
        .withFiles({
          'package.json': { devDependencies: { 'generator-jhipster': '7.9.4' } },
        })
        .commitFiles()
        .withOptions({
          programName: 'customProgramName',
          executable: 'customExecutable',
          createEnvBuilder: fakeCreateEnvBuilder,
        });
    });
    it('should execute executable', async () => {
      expect(result.spawnStub).toHaveBeenLastCalledWith(
        'spawn',
        'npx',
        [
          '--no',
          '--',
          'customExecutable',
          '--with-entities',
          '--force',
          '--skip-install',
          '--skip-git',
          '--ignore-errors',
          '--no-insight',
          '--skip-checks',
        ],
        expect.any(Object),
      );
    });
  });

  describe('cleanUp', () => {
    let destinationRoot: string;

    before(async () => {
      await helpers
        .prepareTemporaryDir()
        .withFiles({
          '.gitignore': '.idea/\n.settings/\n/target/\n*.iml\n',
          '.idea/workspace.xml': '<project/>',
          '.idea/codeStyles/codeStyleConfig.xml': '<component/>',
          '.settings/org.eclipse.core.resources.prefs': 'eclipse.preferences.version=1',
          'target/classes/application.yml': 'spring:',
          'app.iml': '<module/>',
          'README.md': '# app',
          'src/main/java/App.java': 'class App {}',
          '.yo-rc.json': { 'generator-jhipster': {} },
        })
        .commitFiles();
      const upgradeGenerator = await helpers.instantiateDummyGenerator(Generator);
      destinationRoot = upgradeGenerator.destinationRoot();
      // cleanUp removes every entry of the destination root that it does not keep, so it runs in a temporary folder only.
      expect(destinationRoot.startsWith(`${realpathSync(tmpdir())}${sep}`)).toBe(true);
      // An ignored folder may hold a tracked file.
      await simpleGit(destinationRoot).init().add(['--force', '.idea/codeStyles/codeStyleConfig.xml']);
      await upgradeGenerator.cleanUp();
    });

    it('should keep the entries git ignores and remove the others', () => {
      expect(readdirSync(destinationRoot).sort()).toEqual(['.git', '.idea', '.settings', '.yo-rc.json', 'app.iml', 'target']);
    });
  });
});
