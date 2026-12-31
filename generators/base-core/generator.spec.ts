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

import { before, beforeEach, describe, exnode, expect, it } from 'expect-node';
import { join } from 'node:path';

import { createJHipsterLogger, finalizeMutations, mutateData } from '../../lib/utils/index.ts';

import Base from './index.ts';
import { QUEUES } from './priorities.ts';
import { editPropertiesFileCallback } from './support/properties-file.ts';

import { defaultHelpers as helpers, runResult } from '#testing';

const BaseGenerator: any = Base.prototype;

BaseGenerator.log = (msg: any) => {
  // eslint-disable-next-line no-console
  console.log(msg);
};

BaseGenerator.logger = createJHipsterLogger();

describe('generator - base-core', () => {
  describe('passing arguments', () => {
    let Dummy: any;
    beforeEach(async () => {
      await helpers.prepareTemporaryDir();
      Dummy = helpers.createDummyGenerator(Base);
    });

    it('no argument', async () => {
      const base = new Dummy([], { env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        jdlFiles: {
          type: String,
        },
      });
      expect(base.jdlFiles).toBeUndefined();
    });
    it('empty positional arguments', async () => {
      const base = new Dummy([], { positionalArguments: [], env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        jdlFiles: {
          type: String,
        },
      });
      expect(base.jdlFiles).toBeUndefined();
    });
    it('undefined argument', async () => {
      const base = new Dummy([undefined], { env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        jdlFiles: {
          type: String,
        },
      });
      expect(base.jdlFiles).toBeUndefined();
    });
    it('undefined value in positional arguments', async () => {
      const base = new Dummy([], { positionalArguments: [undefined], env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        jdlFiles: {
          type: String,
        },
      });
      expect(base.jdlFiles).toBeUndefined();
    });
    it('string arguments', async () => {
      const base = new Dummy(['foo'], { env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        jdlFiles: {
          type: String,
        },
      });
      expect(base.jdlFiles).toBe('foo');
    });
    it('vararg arguments', async () => {
      const base = new Dummy(['bar', 'foo'], { env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        first: {
          type: String,
        },
        jdlFiles: {
          type: Array,
        },
      });
      expect(base.first).toBe('bar');
      expect(base.jdlFiles).toHaveLength(1);
      expect(base.jdlFiles[0]).toMatch('foo');
    });
    it('vararg arguments using positionalArguments', async () => {
      const base = new Dummy([], { positionalArguments: ['bar', ['foo']], env: await helpers.createTestEnv() });
      base._parseJHipsterArguments({
        first: {
          type: String,
        },
        jdlFiles: {
          type: Array,
        },
      });
      expect(base.first).toBe('bar');
      expect(base.jdlFiles).toHaveLength(1);
      expect(base.jdlFiles[0]).toBe('foo');
    });
  });
  describe('writeFiles template data', () => {
    const RelativeDirGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING]() {
        await this.writeFiles({
          blocks: [{ templates: ['relative.txt'] }],
          context: { from: 'a', to: 'a/b' },
          rootTemplatesPath: this.destinationPath('templates'),
        });
      },
    });

    before(async () => {
      await helpers
        .run('dummy')
        .withGenerators([[RelativeDirGenerator, { namespace: 'dummy' }]])
        .withFiles({ 'templates/relative.txt.ejs': '<%- relativeDir(from, to) %>' })
        .commitFiles();
    });

    it('should give relativeDir to the templates', () => {
      expect(runResult.memFs.get(runResult.generator.destinationPath('relative.txt')).contents?.toString()).toBe('b/');
    });
  });

  describe('writeFiles to a folder containing .ejs', () => {
    const EjsFolderGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING]() {
        await this.writeFiles({
          blocks: [{ to: 'my.ejs-app', templates: ['file.txt'] }],
          rootTemplatesPath: this.destinationPath('templates'),
        });
      },
    });

    before(async () => {
      await helpers
        .run('dummy')
        .withGenerators([[EjsFolderGenerator, { namespace: 'dummy' }]])
        .withFiles({ 'templates/file.txt.ejs': 'content' })
        .commitFiles();
    });

    it('should keep .ejs of the folder in the destination', () => {
      expect(runResult.memFs.get(runResult.generator.destinationPath('my.ejs-app/file.txt')).contents?.toString()).toBe('content');
      expect(runResult.memFs.existsInMemory(runResult.generator.destinationPath('my-app/file.txt'))).toBe(false);
    });
  });

  describe('rendering a build script', () => {
    const runBuildScriptGenerator = (writing: (this: any) => any, features?: object, destinationRoot = '.') =>
      helpers
        .run('dummy')
        .withGenerators([
          [
            class extends Base {
              constructor(args: any, options: any) {
                super(args, { ...options, destinationRoot: join(process.cwd(), destinationRoot) }, features);
              }

              async [Base.WRITING]() {
                await writing.call(this);
              }
            },
            { namespace: 'dummy' },
          ],
        ])
        .withFiles({
          'templates/run.sh.ejs': 'echo "<%- name %>"',
          'templates/notes.txt.ejs': '<%- name %>',
          'templates/list.sh.ejs': 'echo "<%- apps.map(app => app.name).join() %>"',
        })
        .commitFiles();
    const written = (file: string) => runResult.memFs.get(runResult.generator.destinationPath(file)).contents?.toString();

    describe('with writeFiles', () => {
      const context = { name: 'a"; id; "', apps: [{ name: 'b$(id)' }] };
      const writeFiles = (template: object) =>
        async function (this: any) {
          await this.writeFiles({ blocks: [{ templates: [template] }], context, rootTemplatesPath: this.destinationPath('templates') });
        };

      it('should remove the unsafe characters of the strings, by the destination', async () => {
        await runBuildScriptGenerator(writeFiles({ file: 'run.sh' }));
        expect(written('run.sh')).toBe('echo "a id "');
      });

      it('should not filter a file that is not a build script', async () => {
        await runBuildScriptGenerator(writeFiles({ file: 'notes.txt' }));
        expect(written('notes.txt')).toBe('a"; id; "');
      });

      it('should filter a file with the filter it names', async () => {
        await runBuildScriptGenerator(writeFiles({ file: 'notes.txt', buildScript: 'notes' }), {
          buildScriptFilters: { notes: { sanitize: (value: string) => value.toUpperCase() } },
        });
        expect(written('notes.txt')).toBe('A"; ID; "');
      });

      it('should refuse a filter that is not registered', async () => {
        await expect(runBuildScriptGenerator(writeFiles({ file: 'notes.txt', buildScript: 'notes' }))).rejects.toThrow(
          'The build script filter notes of notes.txt is not registered',
        );
      });

      it('should not filter a build script opted out', async () => {
        await runBuildScriptGenerator(writeFiles({ file: 'run.sh', buildScript: false }));
        expect(written('run.sh')).toBe('echo "a"; id; ""');
      });

      it('should remove the objects from the data', async () => {
        await expect(runBuildScriptGenerator(writeFiles({ file: 'list.sh' }))).rejects.toThrow('apps is not defined');
      });

      it('should keep the objects of the registered filter of the destination, filtering their strings', async () => {
        await runBuildScriptGenerator(writeFiles({ file: 'list.sh' }), {
          buildScriptFilters: { shell: { files: (file: string) => file.endsWith('.sh'), objects: ['apps'] } },
        });
        expect(written('list.sh')).toBe('echo "bid"');
      });
    });

    describe('with a destination root other than the current folder', () => {
      for (const [title, files] of [
        ['templates', { templates: ['list.sh'] }],
        ['blocks', { blocks: [{ templates: ['list.sh'] }] }],
      ] as const) {
        it(`should give the path from the destination root to the filters with ${title}`, async () => {
          await runBuildScriptGenerator(
            async function (this: any) {
              await this.writeFiles({
                ...files,
                context: { apps: [{ name: 'b$(id)' }] },
                rootTemplatesPath: join(process.cwd(), 'templates'),
              });
            },
            { buildScriptFilters: { shell: { files: (file: string) => file === 'list.sh', objects: ['apps'] } } },
            'app',
          );
          expect(runResult.memFs.get(join(runResult.cwd, 'app/list.sh')).contents?.toString()).toBe('echo "bid"');
        });
      }
    });

    describe('with writeFile', () => {
      const writeFile = (options?: object) =>
        function (this: any) {
          this.writeFile(this.destinationPath('templates/run.sh.ejs'), 'run.sh', { name: 'a"; id; "' }, options);
        };

      it('should remove the unsafe characters of the strings, by the destination', async () => {
        await runBuildScriptGenerator(writeFile());
        expect(written('run.sh')).toBe('echo "a id "');
      });

      it('should not filter a build script opted out', async () => {
        await runBuildScriptGenerator(writeFile({ buildScript: false }));
        expect(written('run.sh')).toBe('echo "a"; id; ""');
      });

      describe('outside the destination root', () => {
        const runOutside = (options?: object) =>
          runBuildScriptGenerator(
            function (this: any) {
              this.writeFile(join(process.cwd(), 'templates/run.sh.ejs'), '../run.sh', { name: 'a"; id; "' }, options);
            },
            { buildScriptFilters: { shell: { files: (file: string) => file.endsWith('.sh'), sanitize: () => 'filtered' } } },
            'app',
          );
        const writtenOutside = () => runResult.memFs.get(join(runResult.cwd, 'run.sh')).contents?.toString();

        it('should filter a build script with the filters of the destination root', async () => {
          await runOutside({ allowOutsideRoot: true });
          expect(writtenOutside()).toBe('echo "filtered"');
        });

        it('should filter a build script with the filter it names', async () => {
          await runOutside({ allowOutsideRoot: true, buildScript: 'shell' });
          expect(writtenOutside()).toBe('echo "filtered"');
        });

        it('should not filter a build script opted out', async () => {
          await runOutside({ allowOutsideRoot: true, buildScript: false });
          expect(writtenOutside()).toBe('echo "a"; id; ""');
        });

        it('should refuse it without the option', async () => {
          await expect(runOutside()).rejects.toThrow('outside the destination root');
        });
      });
    });
  });

  describe('writeFiles time taken', () => {
    const debug = exnode.fn();
    const TimedGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING]() {
        Object.assign(this.log, { debug });
        // 200 ms crossing a second.
        const now = exnode.spyOn(performance, 'now').mockReturnValueOnce(10_900).mockReturnValueOnce(11_100);
        try {
          await this.writeFiles({
            blocks: [{ templates: ['timed.txt'] }],
            rootTemplatesPath: this.destinationPath('templates'),
          });
        } finally {
          now.mockRestore();
        }
      },
    });

    before(async () => {
      debug.mockReset();
      await helpers
        .run('dummy')
        .withGenerators([[TimedGenerator, { namespace: 'dummy' }]])
        .withFiles({ 'templates/timed.txt.ejs': 'content' })
        .commitFiles();
    });

    it('should log the time taken to write the files', () => {
      expect(debug).toHaveBeenCalledWith('Time taken to write files: 200ms');
    });
  });

  describe('globDestinationFiles', () => {
    let files: string[];
    const GlobGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING](this: Base) {
        this.deleteDestination('i18n/deleted.json');
        files = this.globDestinationFiles('i18n/*.json');
      },
    });

    before(async () => {
      await helpers
        .run('dummy')
        .withGenerators([[GlobGenerator, { namespace: 'dummy' }]])
        .withFiles({ 'i18n/disk.json': {}, 'i18n/deleted.json': {}, 'i18n/other.txt': '' })
        .commitFiles()
        .withFiles({ 'i18n/memory.json': {} });
    });

    it('should list the matching files of the disk and of the memory, without the ones deleted in memory', () => {
      expect(files).toEqual(['i18n/disk.json', 'i18n/memory.json']);
    });
  });

  describe('templates context', () => {
    const ThisGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING]() {
        await this.writeFiles({
          blocks: [{ templates: ['this.txt'] }],
          context: {},
          rootTemplatesPath: this.destinationPath('templates'),
        });
      },
    });
    const runWithNamespace = (namespace: string) =>
      helpers
        .run(namespace)
        .withGenerators([[ThisGenerator, { namespace }]])
        .withOptions({ reproducibleTests: true })
        .withFiles({ 'templates/this.txt.ejs': '<%- this.options.namespace %>' })
        .commitFiles();

    // The EJS format renders a template with its data only.
    it('should not give the generator to the templates of a JHipster generator', async () => {
      await expect(runWithNamespace('jhipster:dummy')).rejects.toThrow("Cannot read properties of undefined (reading 'namespace')");
    });

    it('should not give the generator to the templates of a blueprint', async () => {
      await expect(runWithNamespace('jhipster-foo:dummy')).rejects.toThrow("Cannot read properties of undefined (reading 'namespace')");
    });
  });

  describe('merging a value into a yaml file', () => {
    const content = 'app: # the application\n  name:\n\n# The ports\nports:\n  - 8080\n';
    const merged = 'app: # the application\n  name:\n  title: JHipster\n\n# The ports\nports:\n  - 8080\n  - 8081\n';
    const value = { app: { title: 'JHipster' }, ports: [8081] };
    const runMerging = (file: string, merge: (generator: Base, filePath: string) => void) =>
      helpers
        .run('jhipster:dummy')
        .withGenerators([
          [
            helpers.createDummyGenerator(Base, {
              [Base.WRITING]() {
                merge(this as unknown as Base, file);
              },
            }),
            { namespace: 'jhipster:dummy' },
          ],
        ])
        .withOptions({ reproducibleTests: true })
        .withFiles({ [file]: content })
        .commitFiles();

    it('should keep the rest of the file as written with mergeDestinationYaml', async () => {
      const result = await runMerging('app.yml', (generator, file) => generator.mergeDestinationYaml(file, value));
      expect(result.fs.read(`${result.cwd}/app.yml`)).toBe(merged);
    });

    for (const file of ['app.yml', 'app.yaml']) {
      it(`should keep the rest of ${file} as written with the merge of the editor`, async () => {
        const result = await runMerging(file, (generator, filePath) =>
          (generator.fs as unknown as { merge: (path: string, merged: unknown) => void }).merge(generator.destinationPath(filePath), value),
        );
        expect(result.fs.read(`${result.cwd}/${file}`)).toBe(merged);
      });
    }
  });

  describe('writeFiles with override false', () => {
    const OverrideGenerator = helpers.createDummyGenerator(Base, {
      async [Base.WRITING]() {
        await this.writeFiles({
          blocks: [{ templates: [{ file: 'once.txt', override: false }] }],
          rootTemplatesPath: this.destinationPath('templates'),
        });
      },
    });

    describe('with an existing file', () => {
      before(async () => {
        await helpers
          .run('dummy')
          .withGenerators([[OverrideGenerator, { namespace: 'dummy' }]])
          .withFiles({ 'templates/once.txt.ejs': 'from the template', 'once.txt': 'kept' })
          .commitFiles();
      });

      it('should keep the file, marked as written', () => {
        const file = runResult.memFs.get(runResult.generator.destinationPath('once.txt'));
        expect(file.contents?.toString()).toBe('kept');
        // Committed by the run: the state it had is kept as stateCleared.
        expect(file.stateCleared).toBe('modified');
        expect(file.editorMetadata).toMatchObject({ writeOnce: true });
      });
    });

    describe('without an existing file', () => {
      before(async () => {
        await helpers
          .run('dummy')
          .withGenerators([[OverrideGenerator, { namespace: 'dummy' }]])
          .withFiles({ 'templates/once.txt.ejs': 'from the template' })
          .commitFiles();
      });

      it('should write the file from its template, flagged as write once', () => {
        runResult.assertFileContent('once.txt', 'from the template');
        expect(runResult.memFs.get(runResult.generator.destinationPath('once.txt')).editorMetadata).toMatchObject({ writeOnce: true });
      });
    });
  });

  describe('generators of the same package', () => {
    const app = 'jhipster-foo:app';
    const other = 'jhipster-foo:other';

    it('should compose with a generator of the package of the composing one', async () => {
      const composed: string[] = [];
      await helpers.run(app).withGenerators([
        [
          helpers.createDummyGenerator(Base, {
            async [Base.COMPOSING]() {
              await this.composeWithJHipster(':other');
            },
          }),
          { namespace: app },
        ],
        [
          helpers.createDummyGenerator(Base, {
            [Base.WRITING]() {
              composed.push((this as unknown as Base).options.namespace);
            },
          }),
          { namespace: other },
        ],
      ]);
      expect(composed).toEqual([other]);
    });

    /** A generator of the package importing the commands given. */
    const importing = (imports: string[]) =>
      class extends Base {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, skipLoadCommand: false });
          this.generatorCommand = { configs: {}, import: imports as any };
        }

        // The context the commands are loaded into, which a jhipster generator has.
        override get context() {
          return {};
        }

        // A generator runs the tasks of its own prototype.
        [Base.WRITING]() {}
      };

    it('should load an imported command of the package of the importing one', async () => {
      await helpers.run(app).withGenerators([
        [importing([':other']), { namespace: app }],
        [helpers.createDummyGenerator(Base), { namespace: other }],
      ]);
    });

    it('should fail for an imported command that is not registered', async () => {
      await expect(helpers.run(app).withGenerators([[importing([':missing']), { namespace: app }]])).rejects.toThrow(
        'The generator jhipster-foo:missing imported by jhipster-foo:app is not registered',
      );
    });
  });

  describe('values of the options of the command', () => {
    const run = (config: Record<string, unknown>, blueprintConfig: Record<string, unknown> = {}) => {
      class CommandGenerator extends Base {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, skipLoadCommand: false });
          this.generatorCommand = {
            configs: {
              fooPort: { cli: { type: Number }, scope: 'storage' },
              fooFlag: { cli: { type: Boolean }, scope: 'blueprint' },
            },
          };
          this.blueprintStorage = this.createStorage('.yo-rc.json', 'jhipster-foo');
        }

        override get context() {
          return {};
        }

        [Base.WRITING]() {}
      }
      return helpers
        .run('jhipster-foo:app')
        .withYoRcConfig('generator-jhipster', config)
        .withYoRcConfig('jhipster-foo', blueprintConfig)
        .withGenerators([[CommandGenerator, { namespace: 'jhipster-foo:app' }]]);
    };

    it('should accept the types of the options', async () => {
      await expect(run({ fooPort: 8080 }, { fooFlag: true })).resolves.toBeDefined();
    });

    it('should refuse a stored value of another type', async () => {
      await expect(run({ fooPort: 'x' })).rejects.toThrow('The fooPort "x" is not valid, it must be a number.');
    });

    it('should refuse a value of another type of the blueprint configuration', async () => {
      await expect(run({}, { fooFlag: 'x' })).rejects.toThrow('The fooFlag "x" is not valid, it must be a boolean.');
    });
  });

  describe('prompts of the command', () => {
    it('should validate the answer of an input with the pattern of the config', async () => {
      let questions: any[] = [];
      const validate = () => 'own validation';
      class PromptingGenerator extends Base {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, skipLoadCommand: false });
          this.generatorCommand = {
            configs: {
              prefix: { pattern: /^[a-z]+$/, prompt: { type: 'input', message: 'prefix' }, scope: 'storage' },
              validated: { pattern: /^[a-z]+$/, prompt: { type: 'input', message: 'validated', validate }, scope: 'storage' },
              free: { prompt: { type: 'input', message: 'free' }, scope: 'storage' },
            },
          };
        }

        override get context() {
          return {};
        }

        override shouldAskForPrompts() {
          return true;
        }

        override async prompt(received: any): Promise<any> {
          questions = received;
          return {};
        }

        [Base.WRITING]() {}
      }
      await helpers.run('jhipster-foo:app').withGenerators([[PromptingGenerator, { namespace: 'jhipster-foo:app' }]]);

      const [prefix, validated, free] = questions;
      expect(prefix.validate('app')).toBe(true);
      expect(prefix.validate('')).toBe(true);
      expect(prefix.validate('a;b')).toBe('The value is not valid, it must match /^[a-z]+$/.');
      expect(validated.validate).toBe(validate);
      expect(free.validate).toBeUndefined();
    });
  });

  describe('enableDelayedMutations', () => {
    it('tells a dropped delayed mutation in the debug log', async () => {
      const logged: { messages: string[]; debug: string[] } = { messages: [], debug: [] };
      await helpers.run('dummy').withGenerators([
        [
          helpers.createDummyGenerator(Base, {
            [Base.POST_WRITING]() {
              const log = Object.assign((message: string) => logged.messages.push(message), {
                debug: (message: string) => logged.debug.push(message),
              });
              Object.defineProperty(this, 'log', { value: log });
              const data: { prop?: string; prop2?: string } = {};
              this.enableDelayedMutations(data, { autoDelay: true });
              mutateData(data, { prop2: ctx => (ctx.prop ? 'delayed' : 'not-delayed') });
              mutateData(data, { prop2: 'first' });
              mutateData(data, { prop: 'bar' });
              finalizeMutations(data);
            },
          }),
          { namespace: 'dummy' },
        ],
      ]);
      expect(logged).toEqual({
        messages: [],
        debug: ['The delayed default of prop2 was dropped: it waited for prop, and another mutation set prop2 ("first") first.'],
      });
    });

    it('mutates at once the data declared to finalize at a queue whose finalization ran', async () => {
      const results: { prop2?: string; prop3?: string } = {};
      const data: { prop?: string; prop2?: string; prop3?: string; missing?: string } = {};
      await helpers.run('dummy').withGenerators([
        [
          helpers.createDummyGenerator(Base, {
            [Base.INITIALIZING]() {
              this.enableDelayedMutations(data, { autoDelay: true, finalizeAt: QUEUES.DEFAULT_QUEUE });
              this.queueMutationsFinalization(QUEUES.DEFAULT_QUEUE);
              mutateData(data, { prop2: ctx => ctx.prop });
            },
            [Base.CONFIGURING]() {
              mutateData(data, { prop: 'bar' });
            },
            [Base.WRITING]() {
              results.prop2 = data.prop2;
              this.enableDelayedMutations(data, { autoDelay: true, finalizeAt: QUEUES.DEFAULT_QUEUE });
              mutateData(data, { prop3: ctx => ctx.missing ?? 'at once' });
              results.prop3 = data.prop3;
            },
          }),
          { namespace: 'dummy' },
        ],
      ]);
      expect(results).toEqual({ prop2: 'bar', prop3: 'at once' });
    });
  });

  describe('editFile of a missing file', () => {
    /** The messages and the debug messages editing a missing file logs, with the options and the ignore needles error. */
    const editMissingFile = async (options: Record<string, unknown>, ignoreNeedlesError = false) => {
      const logged: { messages: string[]; debug: string[] } = { messages: [], debug: [] };
      await helpers.run('dummy').withGenerators([
        [
          helpers.createDummyGenerator(Base, {
            [Base.POST_WRITING]() {
              const log = Object.assign((message: string) => logged.messages.push(message), {
                debug: (message: string) => logged.debug.push(message),
              });
              Object.defineProperty(this, 'log', { value: log });
              (this as any).ignoreNeedlesError = ignoreNeedlesError;
              this.editFile('missing.txt', options, (content: string) => content);
            },
          }),
          { namespace: 'dummy' },
        ],
      ]);
      return logged;
    };

    it('tells nothing but a debug message with ignoreNonExisting', async () => {
      const logged = await editMissingFile({ ignoreNonExisting: true });
      expect(logged.messages).toEqual([]);
      expect(logged.debug).toEqual([expect.stringMatching(/Unable to find .*missing\.txt, not edited\./)]);
    });

    it('warns with the reason given as ignoreNonExisting', async () => {
      const logged = await editMissingFile({ ignoreNonExisting: 'Nothing added' });
      expect(logged.messages).toEqual([expect.stringMatching(/Unable to find .*missing\.txt\..*Nothing added\./s)]);
    });

    it('warns with the ignore needles error', async () => {
      const logged = await editMissingFile({ ignoreNonExisting: true }, true);
      expect(logged.messages).toEqual([expect.stringMatching(/Unable to find .*missing\.txt\./s)]);
    });
  });

  describe('editPropertiesFile', () => {
    it('supports callbacks', async () => {
      await helpers.run('dummy').withGenerators([
        [
          helpers.createDummyGenerator(Base, {
            [Base.POST_WRITING]() {
              this.editFile(
                'dummy.properties',
                { create: true },
                editPropertiesFileCallback(() => [['key', 'value']]),
              );
            },
          }),
          { namespace: 'dummy' },
        ],
      ]);
      runResult.assertFileContent('dummy.properties', 'key = value');
    });
    for (const sortFile of [true, false]) {
      describe(`passing sortFile option as ${sortFile}`, () => {
        describe('when properties file does not exist', () => {
          it('should throw by default', async () => {
            await expect(
              helpers.run('dummy').withGenerators([
                [
                  helpers.createDummyGenerator(Base, {
                    [Base.POST_WRITING]() {
                      this.editFile(
                        'dummy.properties',
                        editPropertiesFileCallback([{ key: 'new.property', value: 'newValue' }], { sortFile }),
                      );
                    },
                  }),
                  { namespace: 'dummy' },
                ],
              ]),
            ).rejects.toThrow(/Unable to find(.*)dummy.properties./);
          });
          it('should optionally create the file', async () => {
            await helpers.run('dummy').withGenerators([
              [
                helpers.createDummyGenerator(Base, {
                  [Base.POST_WRITING]() {
                    this.editFile(
                      'dummy.properties',
                      { create: true },
                      editPropertiesFileCallback([{ key: 'new.property', value: 'newValue' }], { sortFile }),
                    );
                  },
                }),
                { namespace: 'dummy' },
              ],
            ]);
            runResult.assertFileContent('dummy.properties', 'new.property = newValue');
          });
        });
        describe('when properties file exists', () => {
          before(async () => {
            await helpers
              .run('dummy')
              .withFiles({
                'dummy.properties': `append.existing = existingValue
# comment will be kept for no sortFile
override.existing = existingValue`,
              })
              .withGenerators([
                [
                  helpers.createDummyGenerator(Base, {
                    [Base.POST_WRITING]() {
                      this.editFile(
                        'dummy.properties',
                        editPropertiesFileCallback([{ key: 'new.property', value: 'newValue' }], { sortFile }),
                      );
                      this.editFile(
                        'dummy.properties',
                        editPropertiesFileCallback([{ key: 'override.existing', value: 'overriddenValue' }], { sortFile }),
                      );
                      this.editFile(
                        'dummy.properties',
                        editPropertiesFileCallback(
                          [{ key: 'append.existing', value: oldValue => `${oldValue ? `${oldValue}, ` : ''}appendedValueUsingFunction` }],
                          { sortFile },
                        ),
                      );
                      this.editFile(
                        'dummy.properties',
                        editPropertiesFileCallback(
                          [
                            { key: 'append.separator', value: 'firstSeparator', valueSep: ', ', comment: 'comment added' },
                            { key: 'append.separator', value: 'firstSeparator', valueSep: ', ', comment: 'comment ignored' },
                            { key: 'append.separator', value: 'secondSeparator', valueSep: ', ', comment: 'comment ignored' },
                          ],
                          { sortFile },
                        ),
                      );
                    },
                  }),
                  { namespace: 'dummy' },
                ],
              ]);
          });

          it('should add new property', async () => {
            runResult.assertFileContent('dummy.properties', 'new.property = newValue');
          });
          it('should override an existing property', async () => {
            runResult.assertFileContent('dummy.properties', 'override.existing = overriddenValue');
          });
          it('should append to an existing property', async () => {
            runResult.assertFileContent('dummy.properties', 'append.existing = existingValue, appendedValue');
          });
          it('should match snapshot', async () => {
            expect(runResult.getSnapshot('**/dummy.properties')).toMatchSnapshot();
          });
        });
      });
    }
  });
});
