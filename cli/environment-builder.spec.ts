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

import { after, afterEach, before, beforeEach, describe, exnode, expect, it } from 'expect-node';
import assert from 'node:assert';
import fs from 'node:fs';

import EnvironmentBuilder from './environment-builder.ts';

import { createBlueprintFiles, defaultHelpers as helpers } from '#testing';

const cliBlueprintFiles = {
  'cli/commands.js': `export default {
  foo: {
    blueprint: 'generator-jhipster-cli',
    description: 'Create a new foo.',
    options: [
      {
        option: '--foo',
        description: 'foo description',
      },
    ],
  },
};
`,
  'cli/sharedOptions.js': `export default {
  fooBar: 'barValue',
};
`,
  'generators/foo/index.js': `export const createGenerator = async env => {
  const BaseGenerator = await env.requireGenerator('jhipster:base');
  return class extends BaseGenerator {
    get [BaseGenerator.INITIALIZING]() {
      /* eslint-disable no-console */
      console.log('Running foo');
      if (this.options.fooBar) {
        /* eslint-disable no-console */
        console.log('Running bar');
        console.log(this.options.fooBar);
      }
    }
  };
};
`,
  'generators/foo/command.js': `export default {
  configs: {
    fooBar: {
      cli: {
        description: 'Sample option',
        type: Boolean,
      },
      scope: 'none',
    },
  },
};
`,
};

const cliSharedBlueprintFiles = {
  'cli/commands.js': `export default {
  bar: {
    blueprint: 'generator-jhipster-cli-shared',
    description: 'Create a new bar.',
  },
};
`,
  'cli/sharedOptions.js': `export default {
  fooBar: 'fooValue',
  single: true,
};
`,
  'generators/bar/index.js': `export const createGenerator = async env => {
  const BaseGenerator = await env.requireGenerator('jhipster:base');
  return class extends BaseGenerator {
    get [BaseGenerator.INITIALIZING]() {}
  };
};
`,
  'generators/bar/command.js': `export default {
  configs: {
    foo: {
      cli: {
        description: 'foo description',
        type: Boolean,
      },
      scope: 'none',
    },
  },
};
`,
};

describe('cli - EnvironmentBuilder', () => {
  describe('create', () => {
    let envBuilder: any;
    before(async () => {
      await helpers.prepareTemporaryDir();
      envBuilder = EnvironmentBuilder.create();
    });
    it('should return an EnvironmentBuilder', () => {
      expect(envBuilder).toBeDefined();
      expect(envBuilder.getEnvironment()).toBeDefined();
      expect(envBuilder.getEnvironment().adapter).toBeDefined();
      expect(envBuilder.getEnvironment().sharedOptions).toBeDefined();
    });
    it('should expose the store of the environment', () => {
      const store = envBuilder.getStore();
      store.add({ namespace: 'store-test:app' }, class {});
      expect(envBuilder.getEnvironment().getGeneratorMeta('store-test:app')).toBeDefined();
    });
    it('should create a store for each environment', () => {
      const options = {};
      expect(EnvironmentBuilder.create(options).getStore()).not.toBe(EnvironmentBuilder.create(options).getStore());
    });
  });

  describe('createDefaultBuilder', () => {
    let createSpy: ReturnType<typeof exnode.spyOn>;
    let _lookupJHipsterSpy: ReturnType<typeof exnode.spyOn>;
    let _loadBlueprintsSpy: ReturnType<typeof exnode.spyOn>;
    let _lookupBlueprintsSpy: ReturnType<typeof exnode.spyOn>;

    beforeEach(async () => {
      await helpers.prepareTemporaryDir();
      createSpy = exnode.spyOn(EnvironmentBuilder, 'create');
      _lookupJHipsterSpy = exnode.spyOn(EnvironmentBuilder.prototype, '_lookupJHipster');
      _loadBlueprintsSpy = exnode.spyOn(EnvironmentBuilder.prototype, '_loadBlueprints');
      _lookupBlueprintsSpy = exnode.spyOn(EnvironmentBuilder.prototype, '_lookupBlueprints');
      // Use localOnly to lookup at local node_modules only to improve lookup speed.
      await EnvironmentBuilder.createDefaultBuilder();
    });
    afterEach(() => {
      createSpy.mockRestore();
      _lookupJHipsterSpy.mockRestore();
      _loadBlueprintsSpy.mockRestore();
      _lookupBlueprintsSpy.mockRestore();
    });
    it('should call create, _lookupJHipster, _loadBlueprints and _lookupBlueprints', () => {
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(_lookupJHipsterSpy).toHaveBeenCalledTimes(1);
      expect(_loadBlueprintsSpy).toHaveBeenCalledTimes(1);
      expect(_lookupBlueprintsSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('_loadBlueprints', () => {
    let envBuilder: EnvironmentBuilder;
    beforeEach(() => {
      // @ts-expect-error
      envBuilder = EnvironmentBuilder.create([])._loadBlueprints();
    });
    describe('when there is no .yo-rc.json', () => {
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        assert(!fs.existsSync('.yo-rc.json'));
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns an empty object', () => {
        expect(blueprintsWithVersion).toEqual({});
      });
    });

    describe('when blueprints were passed by command', () => {
      let oldArgv: string[];
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;
        process.argv = ['--blueprints', 'vuejs,dotnet'];
        assert(!fs.existsSync('.yo-rc.json'));
      });
      after(() => {
        process.argv = oldArgv;
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns blueprints with no version', () => {
        expect(blueprintsWithVersion).toEqual({
          'generator-jhipster-vuejs': undefined,
          'generator-jhipster-dotnet': undefined,
        });
      });
    });

    describe('when blueprints were passed by command with an equals sign', () => {
      let oldArgv: string[];
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;
        process.argv = ['--blueprints=vuejs,dotnet', '--global-blueprints=kotlin@1.0.0'];
        assert(!fs.existsSync('.yo-rc.json'));
      });
      after(() => {
        process.argv = oldArgv;
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns the blueprints of both options', () => {
        expect(blueprintsWithVersion).toEqual({
          'generator-jhipster-vuejs': undefined,
          'generator-jhipster-dotnet': undefined,
          'generator-jhipster-kotlin': '1.0.0',
        });
      });
    });

    describe('when the blueprints option is the last argument, without a value', () => {
      let oldArgv: string[];

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;
        process.argv = ['node', 'jhipster', 'app', '--blueprints'];
        assert(!fs.existsSync('.yo-rc.json'));
      });
      after(() => {
        process.argv = oldArgv;
      });

      it('prepares an environment without blueprints', async () => {
        const builder = await EnvironmentBuilder.create().prepare();
        expect(builder._blueprintsWithVersion).toEqual({});
      });
    });

    describe('when there are no blueprints on .yo-rc.json', () => {
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        const yoRcContent = {
          'generator-jhipster': {
            blueprints: [],
          },
        };
        fs.writeFileSync('.yo-rc.json', JSON.stringify(yoRcContent));
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns an empty object', () => {
        expect(blueprintsWithVersion).toEqual({});
      });
    });

    describe('when there are blueprints on .yo-rc.json', () => {
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        const yoRcContent = {
          'generator-jhipster': {
            blueprints: [
              { name: 'generator-jhipster-beeblebrox', version: 'latest' },
              { name: 'generator-jhipster-h2g2-answer', version: '42' },
            ],
          },
        };
        fs.writeFileSync('.yo-rc.json', JSON.stringify(yoRcContent));
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns the blueprints names & versions', () => {
        expect(blueprintsWithVersion).toEqual({
          'generator-jhipster-beeblebrox': 'latest',
          'generator-jhipster-h2g2-answer': '42',
        });
      });
    });

    describe('when blueprints are defined in both command and .yo-rc.json', () => {
      let oldArgv: string[];
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;

        assert(!fs.existsSync('.yo-rc.json'));
        process.argv = ['--blueprints', 'vuejs,dotnet'];
        const yoRcContent = {
          'generator-jhipster': {
            blueprints: [
              { name: 'generator-jhipster-vuejs', version: 'latest' },
              { name: 'generator-jhipster-h2g2-answer', version: '42' },
            ],
          },
        };
        fs.writeFileSync('.yo-rc.json', JSON.stringify(yoRcContent));
      });
      after(() => {
        process.argv = oldArgv;
      });
      beforeEach(() => {
        blueprintsWithVersion = envBuilder._blueprintsWithVersion;
      });

      it('returns the blueprints names & versions, .yo-rc taking precedence', () => {
        expect(blueprintsWithVersion).toEqual({
          'generator-jhipster-vuejs': 'latest',
          'generator-jhipster-dotnet': undefined,
          'generator-jhipster-h2g2-answer': '42',
        });
      });
    });

    describe('when blueprints are disabled', () => {
      let oldArgv: string[];
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;
        process.argv = ['--blueprints', 'vuejs,dotnet'];
        const yoRcContent = {
          'generator-jhipster': {
            blueprints: [{ name: 'generator-jhipster-h2g2-answer', version: '42' }],
          },
        };
        fs.writeFileSync('.yo-rc.json', JSON.stringify(yoRcContent));
      });
      after(() => {
        process.argv = oldArgv;
      });
      beforeEach(() => {
        const builder = EnvironmentBuilder.create();
        builder.disableBlueprints = true;
        // @ts-expect-error testing without prepare()
        blueprintsWithVersion = builder._loadBlueprints()._blueprintsWithVersion;
      });

      it('ignores blueprints from both command and .yo-rc.json', () => {
        expect(blueprintsWithVersion).toEqual({});
      });
    });

    describe('when blueprints are disabled through the prepare option', () => {
      let oldArgv: string[];
      let blueprintsWithVersion: typeof envBuilder._blueprintsWithVersion;

      before(async () => {
        await helpers.prepareTemporaryDir();
        oldArgv = process.argv;
        // The flag is not in argv, the option is the only source.
        process.argv = ['--blueprints', 'vuejs,dotnet'];
        const yoRcContent = {
          'generator-jhipster': {
            blueprints: [{ name: 'generator-jhipster-h2g2-answer', version: '42' }],
          },
        };
        fs.writeFileSync('.yo-rc.json', JSON.stringify(yoRcContent));
      });
      after(() => {
        process.argv = oldArgv;
      });
      beforeEach(async () => {
        const builder = await EnvironmentBuilder.createDefaultBuilder(undefined, { disableBlueprints: true });
        blueprintsWithVersion = builder._blueprintsWithVersion;
      });

      it('ignores blueprints from both command and .yo-rc.json', () => {
        expect(blueprintsWithVersion).toEqual({});
      });
    });

    describe('when a local .blueprint directory exists', () => {
      before(async () => {
        await helpers.prepareTemporaryDir();
        fs.mkdirSync('.blueprint');
      });

      it('is registered by default', async () => {
        const builder = await EnvironmentBuilder.createDefaultBuilder();
        expect(builder.localBlueprintExists).toBe(true);
      });

      it('is disabled by disableBlueprints', async () => {
        const builder = await EnvironmentBuilder.createDefaultBuilder(undefined, { disableBlueprints: true });
        expect(builder.localBlueprintExists).toBe(false);
      });
    });

    describe('when the local .blueprint directory declares commands', () => {
      before(async () => {
        await helpers
          .prepareTemporaryDir()
          .withFiles({
            '.blueprint/cli/commands.mjs': "export default { foo: { desc: 'Foo of the local blueprint' } };",
          })
          .commitFiles();
      });

      it('registers them without the dev blueprint, like a JHipster installed from npm', async () => {
        const builder = await EnvironmentBuilder.createDefaultBuilder(undefined, { devBlueprintPath: 'no-dev-blueprint' });
        expect(builder.devBlueprintPath).toBeUndefined();
        expect(await builder.getBlueprintCommands()).toMatchObject({
          foo: { desc: 'Foo of the local blueprint', blueprint: '@jhipster/jhipster-local' },
        });
      });
    });

    describe('when the local .blueprint directory has a package.json with a name', () => {
      before(async () => {
        await helpers
          .prepareTemporaryDir()
          .withFiles({
            '.blueprint/package.json': { name: 'my-blueprint-dev', type: 'module' },
            '.blueprint/foo/index.js': 'export default class {}',
          })
          .commitFiles();
      });

      it('registers its generators under the local blueprint namespace, not the package name', async () => {
        const builder = await EnvironmentBuilder.createDefaultBuilder();
        expect(builder.getStore().getMeta('@jhipster/jhipster-local:foo')).toBeDefined();
        expect(builder.getEnvironment().sharedOptions.composeWithLocalBlueprint).toBe(true);
      });
    });
  });

  describe('_lookupBlueprints', () => {
    let envBuilder: any;
    beforeEach(async () => {
      // Use localOnly to lookup at local node_modules only to improve lookup speed.
      envBuilder = EnvironmentBuilder.create();
      await envBuilder._loadBlueprints();
      await envBuilder._lookupBlueprints({ localOnly: true });
    });
    describe('with multiple blueprints', () => {
      let oldArgv: string[];

      before(async () => {
        await helpers
          .prepareTemporaryDir()
          .withFiles(createBlueprintFiles('generator-jhipster-cli', { generator: ['foo'] }))
          .withFiles(createBlueprintFiles('generator-jhipster-cli-shared', { generator: ['foo', 'bar'] }))
          .commitFiles();
        oldArgv = process.argv;

        process.argv = ['--blueprints', 'cli,cli-shared'];
      });
      after(() => {
        process.argv = oldArgv;
      });

      it('should load all blueprints', () => {
        expect(envBuilder.getEnvironment().isPackageRegistered('jhipster-cli')).toBe(true);
        expect(envBuilder.getEnvironment().isPackageRegistered('jhipster-cli-shared')).toBe(true);
      });

      it('should load all generators', () => {
        expect(envBuilder.getEnvironment().get('jhipster-cli:foo')).toBeDefined();
        expect(envBuilder.getEnvironment().get('jhipster-cli-shared:foo')).toBeDefined();
        expect(envBuilder.getEnvironment().get('jhipster-cli-shared:bar')).toBeDefined();
      });
    });
  });

  describe('_loadSharedOptions', () => {
    let envBuilder: any;
    beforeEach(async () => {
      // Use localOnly to lookup at local node_modules only to improve lookup speed.
      // @ts-expect-error
      envBuilder = await EnvironmentBuilder.create()._loadBlueprints()._lookupBlueprints({ localOnly: true });
      await envBuilder._loadSharedOptions();
    });
    describe('with multiple blueprints', () => {
      let oldArgv: string[];

      before(async () => {
        await helpers
          .prepareTemporaryDir()
          .withFiles(createBlueprintFiles('generator-jhipster-cli', { files: cliBlueprintFiles }))
          .withFiles(createBlueprintFiles('generator-jhipster-cli-shared', { files: cliSharedBlueprintFiles }))
          .commitFiles();
        oldArgv = process.argv;

        process.argv = ['--blueprints', 'cli,cli-shared'];
      });
      after(() => {
        process.argv = oldArgv;
      });

      it('should load sharedOptions', () => {
        expect(envBuilder.getEnvironment().sharedOptions.fooBar).toMatchObject(expect.arrayContaining(['fooValue']));
        expect(envBuilder.getEnvironment().sharedOptions.single).toBe(true);
      });

      it('should merge sharedOptions', () => {
        expect(envBuilder.getEnvironment().sharedOptions.fooBar).toMatchObject(expect.arrayContaining(['fooValue']));
        expect(envBuilder.getEnvironment().sharedOptions.fooBar).toMatchObject(expect.arrayContaining(['barValue']));
      });
    });
  });
});
