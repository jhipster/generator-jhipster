/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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
import { access, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

import { simpleGit } from 'simple-git';

import { testBlueprintSupport } from '#test-support';
import { runResult, skipPrettierHelpers as helpers } from '#testing';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  describe('blueprint support', () => testBlueprintSupport(generator));
  describe('with', () => {
    describe('default config', () => {
      before(async () => {
        await helpers.runJHipster(generator);
      });
      it('should write files and match snapshot', () => {
        expect(runResult.getStateSnapshot()).toMatchSnapshot();
      });
    });
  });
  describe('git feature', () => {
    describe('with default option', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false });
      });
      it('should create .git', async () => {
        await expect(access(resolve(runResult.cwd, '.git'))).resolves.toBeUndefined();
      });
      it('should attach the git root to written files', () => {
        const { generator } = runResult;
        expect(runResult.memFs.get(generator.destinationPath('.gitignore')).editorMetadata).toMatchObject({
          gitRoot: generator.destinationPath(),
        });
      });
      it('should ignore the folders of the tools at the root only', async () => {
        const git = runResult.generator.createSimpleGit();
        // The rules a developer has for every repository are left out.
        await git.addConfig('core.excludesFile', resolve(runResult.cwd, 'no-global-excludes'));
        await rm(resolve(runResult.cwd, '.git/info/exclude'), { force: true });
        const folders = ['tmp', 'classes', 'out', 'coverage'];
        const ignored = folders.map(folder => `${folder}/file.txt`);
        const sources = folders.map(folder => `src/main/webapp/app/entities/${folder}/file.txt`);
        await expect(git.checkIgnore([...ignored, ...sources])).resolves.toEqual(ignored);
      });
      it('should create 1 commit', async () => {
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({
          total: 1,
          latest: { message: expect.stringMatching(/^Initial version of/) },
        });
      });
    });
    describe('with exportApplication', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false, exportApplication: true });
      });
      it('should not create .git, the application is exported as an archive', async () => {
        await expect(access(resolve(runResult.cwd, '.git'))).rejects.toThrow();
      });
    });

    describe('with a dry run', () => {
      for (const monorepository of [false, true]) {
        it(`should not create .git, nothing is written, with monorepository ${monorepository}`, async () => {
          await helpers.runJHipster(generator).withOptions({ skipGit: false, dryRun: true }).withJHipsterConfig({ monorepository });
          await expect(access(resolve(runResult.cwd, '.git'))).rejects.toMatchObject({ code: 'ENOENT' });
        });
      }

      it('should not create the folder of the application', async () => {
        const destinationRoot = join(tmpdir(), `jhipster-git-dry-run-${process.pid}`);
        await helpers.runJHipster(generator).withOptions({ skipGit: false, dryRun: true, deferCommit: true, destinationRoot });
        expect(runResult.generator.destinationPath()).toBe(destinationRoot);
        await expect(access(destinationRoot)).rejects.toMatchObject({ code: 'ENOENT' });
      });

      it('should not commit to an existing repository', async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false });
        await writeFile(resolve(runResult.cwd, 'draft.txt'), 'draft');
        await helpers.runJHipsterInApplication(generator).withOptions({ skipGit: false, forceGit: true, dryRun: true });
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({ total: 1 });
        expect((await git.status()).not_added).toContain('draft.txt');
        // The line endings of the files shown follow the attributes of the repository.
        const { generator: gitGenerator } = runResult;
        expect(runResult.memFs.get(gitGenerator.destinationPath('.gitignore')).editorMetadata).toMatchObject({
          gitRoot: await realpath(runResult.cwd),
        });
      });
    });

    describe('with deferCommit, the child of an exported workspace', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false, deferCommit: true });
      });
      it('should not create .git, the parent generator writes the archive', async () => {
        await expect(access(resolve(runResult.cwd, '.git'))).rejects.toThrow();
      });
    });

    describe('inside an existing repository at a parent folder', () => {
      let parentDir: string;

      before(async () => {
        // Created outside the yeoman-test lifecycle: starting the run context would drop a prepared temporary dir.
        parentDir = await mkdtemp(join(tmpdir(), 'jhipster-git-parent-'));
        await simpleGit({ baseDir: parentDir }).init();
        await mkdir(resolve(parentDir, 'child'));
        await helpers.runJHipster(generator, { cwd: resolve(parentDir, 'child'), tmpdir: false }).withOptions({ skipGit: false });
      });
      after(async () => {
        await rm(parentDir, { recursive: true, force: true });
      });
      it('should not create a nested .git', async () => {
        await expect(access(resolve(parentDir, 'child', '.git'))).rejects.toMatchObject({ code: 'ENOENT' });
      });
      it('should attach the parent repository root to written files', async () => {
        const { generator } = runResult;
        expect(runResult.memFs.get(generator.destinationPath('.gitignore')).editorMetadata).toMatchObject({
          gitRoot: await realpath(parentDir),
        });
      });
    });
    describe('with skipGit option', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: true });
      });
      it('should not create .git', async () => {
        await expect(access(resolve(runResult.cwd, '.git'))).rejects.toMatchObject({ code: 'ENOENT' });
      });
      it('should not attach a git root to written files', () => {
        const { generator } = runResult;
        expect(runResult.memFs.get(generator.destinationPath('.gitignore')).editorMetadata).not.toHaveProperty('gitRoot');
      });
    });
    describe('regenerating', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false });
        await helpers.runJHipsterInApplication(generator).withOptions({ skipGit: false, baseName: 'changed' });
      });
      it('should create a single commit', async () => {
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({ total: 1 });
      });
    });
    describe('regenerating the entities with --force-git', () => {
      before(async () => {
        await helpers.runJHipster('app').withOptions({ skipGit: false });
        await helpers.runJHipsterInApplication('entities').withOptions({ skipGit: false, forceGit: true });
      });
      it('should commit to the existing repository', async () => {
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({ total: 2 });
      });
    });
    describe('regenerating the entities without --force-git', () => {
      before(async () => {
        await helpers.runJHipster('app').withOptions({ skipGit: false });
        await helpers.runJHipsterInApplication('entities').withOptions({ skipGit: false });
      });
      it('should not commit', async () => {
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({ total: 1 });
      });
    });
    describe('regenerating the entities outside a repository', () => {
      before(async () => {
        await helpers.runJHipster('app');
        await helpers.runJHipsterInApplication('entities').withOptions({ skipGit: false });
      });
      it('should not create .git', async () => {
        await expect(access(resolve(runResult.cwd, '.git'))).rejects.toMatchObject({ code: 'ENOENT' });
      });
    });
    describe('regenerating with --force-git', () => {
      before(async () => {
        await helpers.runJHipster(generator).withOptions({ skipGit: false });
        await helpers.runJHipsterInApplication(generator).withOptions({ skipGit: false, forceGit: true, baseName: 'changed' });
      });
      it('should create 2 commits', async () => {
        const git = runResult.generator.createSimpleGit();
        await expect(git.log()).resolves.toMatchObject({ total: 2 });
      });
    });
  });
});
