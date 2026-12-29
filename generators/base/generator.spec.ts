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
import { before, describe, exnode, expect, it } from 'expect-node';
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';

import { passthrough } from '@yeoman/transform';

import EnvironmentBuilder from '../../cli/environment-builder.ts';
import { getPackageRoot } from '../../lib/index.ts';

import BaseGenerator from './index.ts';
import { NEXT_VERSION_MIGRATIONS } from './internal/stored-version.ts';

import { getCommandHelpOutput, shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result, skipPrettierHelpers } from '#testing';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(BaseGenerator);
  describe('help', () => {
    it('should print expected information - snapshot', async () => {
      expect(await getCommandHelpOutput()).toMatchSnapshot();
    });
  });

  describe('EnvironmentBuilder', () => {
    let envBuilder: EnvironmentBuilder;
    before(async () => {
      envBuilder = await EnvironmentBuilder.createDefaultBuilder();
    });
    it(`should be registered as jhipster:${generator} at yeoman-environment`, async () => {
      expect(await envBuilder.getEnvironment().get(`jhipster:${generator}`)).toBe(BaseGenerator);
    });
  });

  describe('skipPriorities', () => {
    const initializing = exnode.fn();
    const prompting = exnode.fn();
    const writing = exnode.fn();
    const postWriting = exnode.fn();

    class CustomGenerator extends BaseGenerator {
      get [BaseGenerator.INITIALIZING]() {
        return { initializing };
      }

      get [BaseGenerator.PROMPTING]() {
        return { prompting };
      }

      get [BaseGenerator.WRITING]() {
        return { writing };
      }

      get [BaseGenerator.POST_WRITING]() {
        return { postWriting };
      }
    }

    before(async () => {
      await helpers
        .run(CustomGenerator)
        .withJHipsterGenerators({ useDefaultMocks: true })
        .withOptions({
          skipPriorities: ['prompting', 'writing', 'postWriting'],
        });
    });

    it('should not run the tasks of skipped priorities', () => {
      expect(initializing).toHaveBeenCalled();
      expect(prompting).not.toHaveBeenCalled();
      expect(writing).not.toHaveBeenCalled();
      expect(postWriting).not.toHaveBeenCalled();
    });

    describe('a priority registered outside base-core', () => {
      const custom = exnode.fn();

      class CustomPriorityGenerator extends BaseGenerator {
        constructor(args: any, options: any, features: any) {
          super(args, options, features);
          this.registerPriorities([{ priorityName: 'customPriority', queueName: 'jhipster:customPriority', before: 'writing' }]);
        }

        get '>customPriority'() {
          return { custom };
        }
      }

      it('should skip it by its priority name', async () => {
        await helpers
          .run(CustomPriorityGenerator)
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withOptions({ skipPriorities: ['customPriority'] });
        expect(custom).not.toHaveBeenCalled();
      });

      it('should run it when another priority is skipped', async () => {
        custom.mockClear();
        await helpers
          .run(CustomPriorityGenerator)
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withOptions({ skipPriorities: ['writing'] });
        expect(custom).toHaveBeenCalled();
      });
    });

    describe('transform queue', () => {
      const transformed = exnode.fn();

      class TransformGenerator extends BaseGenerator {
        get [BaseGenerator.DEFAULT]() {
          return this.asDefaultTaskGroup({
            queueTransform() {
              this.queueTransformStream(
                { name: 'test transform' },
                passthrough(() => {
                  transformed();
                }),
              );
            },
          });
        }

        get [BaseGenerator.WRITING]() {
          return this.asWritingTaskGroup({
            writing() {
              this.writeDestination('foo.txt', 'foo');
            },
          });
        }
      }

      it('should run the transform by default', async () => {
        await helpers.run(TransformGenerator).withJHipsterGenerators({ useDefaultMocks: true });
        expect(transformed).toHaveBeenCalled();
      });

      it('should skip the transform when the transform queue is skipped', async () => {
        transformed.mockClear();
        await helpers
          .run(TransformGenerator)
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withOptions({ skipPriorities: ['transform'] });
        expect(transformed).not.toHaveBeenCalled();
      });
    });
  });

  describe('with storeJHipsterVersion', () => {
    class VersionGenerator extends BaseGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, storeJHipsterVersion: true });
      }

      // Not taken as a blueprint, which does not store the version.
      rootGeneratorName() {
        return 'generator-jhipster';
      }

      beforeQueue() {
        this.customLifecycle = true;
        this._meta = { ...this._meta, getPackageVersion: () => '10.0.0-beta.0' };
      }
    }
    const checkout = existsSync(getPackageRoot('.git'));
    const readStoredConfig = () => (result.fs.readJSON(join(result.cwd, '.yo-rc.json')) as any)['generator-jhipster'];

    it('should detect a checkout as unreleased', async () => {
      await helpers
        .run(VersionGenerator)
        .withOptions({ reproducibleTests: false })
        .withJHipsterGenerators({ useDefaultMocks: true })
        .withTask('initializing', () => {});
      expect(readStoredConfig().jhipsterVersion).toBe(checkout ? '10.0.0-beta.0+unreleased' : '10.0.0-beta.0');
    });

    for (const unreleased of [true, false]) {
      describe(`told ${unreleased ? 'unreleased' : 'a release'}`, () => {
        it('should store the version of the generator and every migration in a new application', async () => {
          await helpers
            .run(VersionGenerator)
            .withJHipsterConfig({ jhipsterMigrations: ['foo'] })
            .withOptions({ reproducibleTests: false, unreleased })
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withTask('initializing', () => {});
          const { jhipsterVersion, jhipsterMigrations } = readStoredConfig();
          expect(jhipsterVersion).toBe(unreleased ? '10.0.0-beta.0+unreleased' : '10.0.0-beta.0');
          // A release stores none, and removes the ones stored.
          expect(jhipsterMigrations).toEqual(unreleased ? [...NEXT_VERSION_MIGRATIONS] : undefined);
        });

        it('should keep every migration in a new application when a generator asks for one', async () => {
          await helpers
            .run(VersionGenerator)
            .withOptions({ reproducibleTests: false, unreleased })
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withTask('initializing', function (this, { control }) {
              control.isMigrationPending('plural-names', '10.0.0-beta.1');
            });
          expect(readStoredConfig().jhipsterMigrations).toEqual(unreleased ? [...NEXT_VERSION_MIGRATIONS] : undefined);
        });

        it('should keep the migrations of an existing application when no generator asks for another', async () => {
          await helpers
            .run(VersionGenerator)
            .withJHipsterConfig({ jhipsterVersion: '10.0.0-beta.0+unreleased', jhipsterMigrations: ['foo', 'plural-names'] })
            .commitFiles()
            .withOptions({ reproducibleTests: false, unreleased })
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withTask('initializing', () => {});
          expect(readStoredConfig().jhipsterMigrations).toEqual(unreleased ? ['plural-names'] : undefined);
        });

        describe('with the config replaced in the run, as by the config of a sample copied over a generated application', () => {
          const runReplacing = (replaceConfig: (this: BaseGenerator) => void, migrations?: string[]) =>
            helpers
              .run(
                class extends VersionGenerator {
                  beforeQueue() {
                    super.beforeQueue();
                    replaceConfig.call(this);
                  }
                },
              )
              .withJHipsterConfig({ jhipsterVersion: '10.0.0-beta.0+unreleased', jhipsterMigrations: ['text-blob-large-objects'] })
              .commitFiles()
              .withOptions({ reproducibleTests: false, unreleased })
              .withJHipsterGenerators({ useDefaultMocks: true })
              .withTask('initializing', function (this, { control }) {
                if (migrations) {
                  (this as unknown as BaseGenerator).jhipsterConfig.jhipsterMigrations = migrations.length > 0 ? migrations : undefined;
                  control.isMigrationPending('plural-names', '10.0.0-beta.1');
                }
              });

          it('should keep the migrations stored on the disk when the config has none', async () => {
            await runReplacing(function () {
              delete this.jhipsterConfig.jhipsterMigrations;
            });
            expect(readStoredConfig().jhipsterMigrations).toEqual(unreleased ? ['text-blob-large-objects'] : undefined);
          });

          it('should add the migration a generator asks for to the ones stored on the disk when the config has none', async () => {
            await runReplacing(() => {}, []);
            expect(readStoredConfig().jhipsterMigrations).toEqual(unreleased ? ['plural-names', 'text-blob-large-objects'] : undefined);
          });

          it('should store the ones of the disk and the one asked whatever the config has', async () => {
            await runReplacing(() => {}, ['plural-names']);
            // A release leaves what the task set.
            expect(readStoredConfig().jhipsterMigrations).toEqual(
              unreleased ? ['plural-names', 'text-blob-large-objects'] : ['plural-names'],
            );
          });
        });

        it('should store the migration a generator asks for in an existing application', async () => {
          let pending: boolean[] | undefined;
          let jhipsterUnreleased: boolean | undefined;
          await helpers
            .run(VersionGenerator)
            .withJHipsterConfig({ jhipsterVersion: '10.0.0-beta.0' })
            .commitFiles()
            .withOptions({ reproducibleTests: false, unreleased })
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withTask('initializing', function (this, { control }) {
              ({ jhipsterUnreleased } = control);
              // Asked twice, as for each entity: the application gets the migration in the whole run.
              pending = [
                control.isMigrationPending('text-blob-large-objects', '10.0.0-beta.1'),
                control.isMigrationPending('text-blob-large-objects', '10.0.0-beta.1'),
              ];
            });
          expect(jhipsterUnreleased).toBe(unreleased);
          expect(pending).toEqual([true, true]);
          expect(readStoredConfig().jhipsterMigrations).toEqual(unreleased ? ['text-blob-large-objects'] : undefined);
          // Shared with the generators composed with.
          expect(result.env.sharedOptions.unreleased).toBe(unreleased);
        });
      });
    }
  });

  describe('control', () => {
    class CustomGenerator extends BaseGenerator {
      beforeQueue() {
        this.customLifecycle = true;
      }
    }

    describe('.jhipsterOldVersion', () => {
      let jhipsterOldVersion: string | undefined;

      before(async () => {
        await helpers
          .run(CustomGenerator)
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .commitFiles()
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withTask('postWriting', async function (this, { control }) {
            ({ jhipsterOldVersion } = control);
          });
      });

      it('have jhipsterOldVersion set correctly', async () => {
        expect(jhipsterOldVersion).toBe('1.0.0');
      });
    });

    describe('.jhipsterUnreleased', () => {
      it('should tell whether the generator runs from a checkout', async () => {
        let jhipsterUnreleased: boolean | undefined;
        await helpers
          .run(CustomGenerator)
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withTask('postWriting', async function (this, { control }) {
            ({ jhipsterUnreleased } = control);
          });
        expect(jhipsterUnreleased).toBe(existsSync(getPackageRoot('.git')));
      });
    });

    describe('.isJhipsterVersionLessThan and .isMigrationPending', () => {
      for (const [jhipsterVersion, jhipsterMigrations, expected] of [
        ['10.0.0-beta.0', undefined, [true, true]],
        // The version alone does not tell a checkout from the release before it.
        ['10.0.0-beta.0+unreleased', undefined, [true, true]],
        ['10.0.0-beta.0+unreleased', ['text-blob-large-objects'], [true, true]],
        ['10.0.0-beta.0+unreleased', ['plural-names'], [true, false]],
        ['10.0.0-beta.1', undefined, [false, false]],
      ] as const) {
        it(`should be ${expected} for the next version and for a migration to it for an application generated by ${jhipsterVersion} with ${jhipsterMigrations}`, async () => {
          let lessThan: boolean[] | undefined;
          await helpers
            .run(CustomGenerator)
            .withJHipsterConfig({ jhipsterVersion, jhipsterMigrations: jhipsterMigrations && [...jhipsterMigrations] })
            .commitFiles()
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withTask('postWriting', async function (this, { control }) {
              lessThan = [control.isJhipsterVersionLessThan('10.0.0-beta.1'), control.isMigrationPending('plural-names', '10.0.0-beta.1')];
            });
          expect(lessThan).toEqual(expected);
        });
      }
    });

    describe('.cleanupFiles', () => {
      let removeFiles: ReturnType<typeof exnode.fn>;

      before(async () => {
        removeFiles = exnode.fn();

        await helpers
          .run(CustomGenerator)
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .commitFiles()
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withTask('postWriting', async function (this, { control }) {
            control.removeFiles = removeFiles;
            await control.cleanupFiles({
              '1.0.1': [
                '1.0.1-file.txt',
                [true, '1.0.1-conditional-truthy-file1.txt', '1.0.1-conditional-truthy-file2.txt'],
                [false, '1.0.1-conditional-falsy-file1.txt'],
              ],
            });
          });
      });

      it('should call removeFiles - snapshot', async () => {
        expect(removeFiles.mock.lastCall).toMatchInlineSnapshot(`
[
  {
    "oldVersion": "1.0.0",
    "removedInVersion": "1.0.1",
  },
  "1.0.1-file.txt",
  "1.0.1-conditional-truthy-file1.txt",
  "1.0.1-conditional-truthy-file2.txt",
]
`);
      });
    });

    describe('.cleanupBlueprintFiles of a blueprint, the control created by a jhipster generator', () => {
      let removeFiles: ReturnType<typeof exnode.fn>;

      class BlueprintGenerator extends BaseGenerator {
        rootGeneratorName() {
          return 'generator-jhipster-foo';
        }

        get [BaseGenerator.POST_WRITING]() {
          return this.asPostWritingTaskGroup({
            async cleanup({ control }) {
              control.removeFiles = removeFiles;
              await control.cleanupBlueprintFiles({ '1.0.1': ['1.0.1-file.txt'] });
            },
          });
        }
      }

      before(async () => {
        removeFiles = exnode.fn();

        await helpers
          .run(
            class extends CustomGenerator {
              rootGeneratorName() {
                return 'generator-jhipster';
              }

              async beforeQueue() {
                super.beforeQueue();
                // The version of the blueprint that generated the project, as storeBlueprintVersion records it.
                this.getContextData('oldVersion:generator-jhipster-foo', { replacement: '1.0.0' });
                // Composed like a side by side blueprint: its tasks are queued after the ones of this generator.
                await this.composeWithJHipster('jhipster-foo:blueprint');
              }
            },
          )
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .commitFiles()
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withGenerators([[BlueprintGenerator, { namespace: 'jhipster-foo:blueprint' }]])
          .withTask('initializing', () => {});
      });

      it('should remove the files with the old version of the blueprint', () => {
        expect(removeFiles).toHaveBeenCalledWith({ oldVersion: '1.0.0', removedInVersion: '1.0.1' }, '1.0.1-file.txt');
      });
    });

    describe('.cleanupBlueprintFiles of two blueprints', () => {
      let removeFiles: ReturnType<typeof exnode.fn>;

      const createBlueprintGenerator = (rootGeneratorName: string, cleanup: Record<string, string[]>) =>
        class extends BaseGenerator {
          rootGeneratorName() {
            return rootGeneratorName;
          }

          get [BaseGenerator.POST_WRITING]() {
            return this.asPostWritingTaskGroup({
              async cleanup({ control }) {
                control.removeFiles = removeFiles;
                await control.cleanupBlueprintFiles(cleanup);
              },
            });
          }
        };

      before(async () => {
        removeFiles = exnode.fn();

        await helpers
          .run(
            class extends CustomGenerator {
              rootGeneratorName() {
                return 'generator-jhipster';
              }

              async beforeQueue() {
                super.beforeQueue();
                this.getContextData('oldVersion:generator-jhipster-foo', { replacement: '1.0.0' });
                this.getContextData('oldVersion:generator-jhipster-bar', { replacement: '2.0.0' });
                await this.composeWithJHipster('jhipster-foo:blueprint');
                await this.composeWithJHipster('jhipster-bar:blueprint');
              }
            },
          )
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .commitFiles()
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withGenerators([
            [createBlueprintGenerator('generator-jhipster-foo', { '1.0.1': ['foo-file.txt'] }), { namespace: 'jhipster-foo:blueprint' }],
            [createBlueprintGenerator('generator-jhipster-bar', { '2.0.1': ['bar-file.txt'] }), { namespace: 'jhipster-bar:blueprint' }],
          ])
          .withTask('initializing', () => {});
      });

      it('should remove the files of each blueprint with its own old version', () => {
        expect(removeFiles).toHaveBeenCalledTimes(2);
        expect(removeFiles).toHaveBeenCalledWith({ oldVersion: '1.0.0', removedInVersion: '1.0.1' }, 'foo-file.txt');
        expect(removeFiles).toHaveBeenCalledWith({ oldVersion: '2.0.0', removedInVersion: '2.0.1' }, 'bar-file.txt');
      });
    });

    describe('.removeFiles', () => {
      before(async () => {
        await helpers
          .run(CustomGenerator)
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .withFiles({ 'diskFileToBeRemoved1.txt': 'foo', 'diskFileToBeRemoved2.txt': 'foo', 'diskFileNotToBeRemoved1.txt': 'foo' })
          .commitFiles()
          .withFiles({ 'memFsFileToBeRemoved1.txt': 'foo' })
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withTask('postWriting', async function (this, { control }) {
            await control.removeFiles({ removedInVersion: '1.0.0' }, 'diskFileNotToBeRemoved1.txt');
            await control.removeFiles({ removedInVersion: '1.0.1' }, 'diskFileToBeRemoved1.txt', 'memFsFileToBeRemoved1.txt');
            await control.removeFiles({ oldVersion: '0.1.0', removedInVersion: '1.0.0' }, 'diskFileToBeRemoved2.txt');
          });
      });

      it('should remove files', () => {
        result.assertNoFile('diskFileToBeRemoved1.txt');
        result.assertNoFile('diskFileToBeRemoved2.txt');
        result.assertNoFile('memFsFileToBeRemoved1.txt');
      });
      it('should not remove files', () => {
        result.assertFile('diskFileNotToBeRemoved1.txt');
      });
      it('should match state snapshot', async () => {
        expect(result.getStateSnapshot()).toMatchInlineSnapshot(`
{
  ".yo-rc.json": {
    "stateCleared": "modified",
  },
  "diskFileNotToBeRemoved1.txt": {
    "stateCleared": "modified",
  },
  "diskFileToBeRemoved1.txt": {
    "stateCleared": "deleted",
  },
  "diskFileToBeRemoved2.txt": {
    "stateCleared": "deleted",
  },
  "memFsFileToBeRemoved1.txt": {
    "stateCleared": "deleted",
  },
}
`);
      });
    });
  });

  describe('legacy removals', () => {
    class RemoveLegacyGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          async removeLegacyFiles({ control }) {
            this.writeDestination('conflicting.txt', 'generated');
            this.removeFile('legacy-file.txt');
            this.removeFile('.legacy-file');
            // With a trailing separator.
            this.removeFolder('legacy-folder/');
            await control.removeFiles({ removedInVersion: '1.0.1' }, 'legacy-control-file.txt');
          },
        });
      }
    }

    const legacyPaths = [
      'legacy-file.txt',
      '.legacy-file',
      'legacy-folder/legacy.txt',
      'legacy-folder/nested/.legacy',
      'legacy-control-file.txt',
    ];
    // The generator changes the conflicting file, the conflicter asks about it when not forced.
    const projectFiles = Object.fromEntries(['conflicting.txt', ...legacyPaths].map(path => [path, 'legacy']));
    const pathsOnDisk = (paths: string[]) => paths.filter(path => existsSync(join(result.cwd, path)));

    describe('committing to disk', () => {
      before(async () => {
        await skipPrettierHelpers
          // Not forced, as the cli, the conflicter asks about the files that changed.
          .run(RemoveLegacyGenerator, undefined, { force: false })
          .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
          .withFiles(projectFiles)
          .commitFiles()
          .withAnswers({ action: 'write' })
          .withJHipsterGenerators();
      });

      it('should remove the legacy files from the disk', () => {
        expect(pathsOnDisk(legacyPaths)).toEqual([]);
      });

      it('should remove the legacy folder, left empty', () => {
        expect(pathsOnDisk(['legacy-folder'])).toEqual([]);
      });

      it('should ask about the conflicting file only', () => {
        expect(result.askedQuestions).toEqual([{ name: 'action', answer: 'write' }]);
      });
    });

    for (const [title, helpersOfTheRun, options] of [
      ['with a dry run', helpers, {}],
      ['exporting the application', skipPrettierHelpers, { exportApplication: true }],
      ['deferring the commit', skipPrettierHelpers, { deferCommit: true }],
    ] as const) {
      describe(title, () => {
        before(async () => {
          await helpersOfTheRun
            .run(RemoveLegacyGenerator)
            .withJHipsterConfig({ jhipsterVersion: '1.0.0' })
            .withFiles(projectFiles)
            .commitFiles()
            .withOptions(options)
            .withJHipsterGenerators();
        });

        it('should keep the legacy files on the disk', () => {
          expect(pathsOnDisk(legacyPaths)).toEqual(legacyPaths);
        });

        it('should remove them from the mem-fs', () => {
          result.assertNoFile(legacyPaths);
        });
      });
    }

    describe('logs', () => {
      const messages: string[] = [];

      class LogRemovalsGenerator extends BaseGenerator {
        get [BaseGenerator.WRITING]() {
          return this.asWritingTaskGroup({
            removeLegacyFiles() {
              const record = (message: string) => messages.push(message);
              Object.defineProperty(this, 'log', { value: Object.assign(record, { info: record, log: record }) });
              this.removeFile('legacy-file.txt');
              this.removeFile('missing-file.txt');
              this.removeFolder('legacy-folder');
              this.removeFolder('missing-folder');
            },
          });
        }
      }

      before(async () => {
        await helpers.run(LogRemovalsGenerator).withFiles(projectFiles).commitFiles().withJHipsterGenerators();
      });

      it('should tell the removal of the legacy file and folder found only', () => {
        expect(messages).toEqual(['Removing legacy file legacy-file.txt', 'Removing legacy folder legacy-folder']);
      });
    });
  });

  describe('editorMetadata', () => {
    class WritingGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('written.txt', 'content');
            this.editFile('edited.txt', { create: true }, () => 'content');
          },
        });
      }
    }

    const editorMetadataOf = (file: string) => result.memFs.get(result.generator.destinationPath(file)).editorMetadata;

    describe('by default', () => {
      before(async () => {
        await helpers.run(WritingGenerator).withJHipsterGenerators({ useDefaultMocks: true });
      });

      it('should attach empty metadata to written files', () => {
        expect(editorMetadataOf('written.txt')).toEqual({});
        expect(editorMetadataOf('edited.txt')).toEqual({});
      });
    });

    describe('with removeNeedles config', () => {
      before(async () => {
        await helpers.run(WritingGenerator).withJHipsterConfig({ removeNeedles: true }).withJHipsterGenerators({ useDefaultMocks: true });
      });

      it('should attach removeNeedles to written files', () => {
        expect(editorMetadataOf('written.txt')).toEqual({ removeNeedles: true });
        expect(editorMetadataOf('edited.txt')).toEqual({ removeNeedles: true });
      });
    });
  });
  describe('configChanges', () => {
    const configChangesOfTasks: unknown[] = [];

    class ConfigChangesGenerator extends BaseGenerator {
      get [BaseGenerator.CONFIGURING]() {
        return this.asConfiguringTaskGroup({
          changeConfig() {
            Object.assign(this.jhipsterConfig, {
              baseName: 'changed',
              languages: ['en', 'fr', 'de'],
              counts: [1, 0],
              newArray: ['x'],
              objects: [{ a: 1 }],
            });
            this.config.delete('removedKey' as never);
          },
        });
      }

      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          first({ configChanges }) {
            configChangesOfTasks.push(configChanges);
          },
          second({ configChanges }) {
            configChangesOfTasks.push(configChanges);
          },
        });
      }
    }

    before(async () => {
      configChangesOfTasks.length = 0;
      await helpers
        .run(ConfigChangesGenerator)
        .withJHipsterConfig({
          baseName: 'original',
          languages: ['en', 'fr'],
          counts: [1, 2],
          objects: [{ a: 1 }],
          unchanged: 'same',
          removedKey: 'removed',
        } as never)
        .commitFiles()
        .withJHipsterGenerators({ useDefaultMocks: true });
    });

    it('should provide the changes of the config since the last run', () => {
      expect(configChangesOfTasks[0]).toEqual({
        baseName: { newValue: 'changed', oldValue: 'original' },
        languages: { newValue: ['en', 'fr', 'de'], oldValue: ['en', 'fr'] },
        counts: { newValue: [1, 0], oldValue: [1, 2] },
        newArray: { newValue: ['x'], oldValue: undefined },
        removedKey: { newValue: undefined, oldValue: 'removed' },
      });
    });

    it('should compute the changes once', () => {
      expect(configChangesOfTasks).toHaveLength(2);
      expect(configChangesOfTasks[0]).toBeDefined();
      expect(configChangesOfTasks[1]).toBe(configChangesOfTasks[0]);
    });
  });
  describe('generatorConfig and instanceConfig', () => {
    for (const { title, namespace, section, otherSection } of [
      { title: 'a blueprint', namespace: 'jhipster-foo:bar', section: 'generator-jhipster-foo', otherSection: 'generator-jhipster' },
      { title: 'jhipster', namespace: 'jhipster:bar', section: 'generator-jhipster', otherSection: 'generator-jhipster-foo' },
    ]) {
      describe(`of a generator of ${title}`, () => {
        const generatorKey = `:${namespace.split(':')[1]}`;
        const otherContent = { [generatorKey]: { stored: 'other', '#one': { stored: 'other instance' } } };
        let read: unknown[];

        class StorageGenerator extends BaseGenerator {
          get [BaseGenerator.WRITING]() {
            return this.asWritingTaskGroup({
              readAndStore() {
                read = [this.generatorConfig!.get('stored'), this.instanceConfig!.get('stored')];
                this.generatorConfig!.set('added', 'generator');
                this.instanceConfig!.set('added', 'instance');
              },
            });
          }
        }

        before(async () => {
          read = [];
          await helpers
            .run(`${namespace}#one`)
            .withFiles({
              '.yo-rc.json': JSON.stringify({
                [section]: { [generatorKey]: { stored: 'generator', '#one': { stored: 'instance' } } },
                [otherSection]: otherContent,
              }),
            })
            .withJHipsterGenerators({ useDefaultMocks: true })
            .withGenerators([[StorageGenerator, { namespace }]]);
        });

        it('should read the stored values', () => {
          expect(read).toEqual(['generator', 'instance']);
        });

        it('should store at the section of its package', () => {
          const content = result.fs.readJSON(join(result.cwd, '.yo-rc.json')) as Record<string, any>;
          expect(content[section][generatorKey]).toEqual({
            stored: 'generator',
            added: 'generator',
            '#one': { stored: 'instance', added: 'instance' },
          });
          expect(content[otherSection][generatorKey]).toEqual(otherContent[generatorKey]);
        });
      });
    }
  });

  describe('nextTimestamp', () => {
    // A future timestamp, the next one is a second after it.
    const last = Math.floor((Date.now() + 86_400_000) / 1000) * 1000;

    it('should store the timestamp as lastChangelogTimestamp', async () => {
      const generator = await helpers.instantiateDummyGenerator(BaseGenerator);
      generator.jhipsterConfig.lastChangelogTimestamp = last;

      generator.nextTimestamp();

      expect(generator.config.get('lastChangelogTimestamp')).toBe(last + 1000);
    });

    it('should continue after the lastLiquibaseTimestamp of a project and replace it', async () => {
      const generator = await helpers.instantiateDummyGenerator(BaseGenerator);
      generator.config.set('lastLiquibaseTimestamp', last);

      generator.nextTimestamp();

      expect(generator.config.get('lastChangelogTimestamp')).toBe(last + 1000);
      expect(generator.config.get('lastLiquibaseTimestamp')).toBeUndefined();
    });

    it('should give a date right after a date far in the future', async () => {
      const generator = await helpers.instantiateDummyGenerator(BaseGenerator);

      expect(generator.nextTimestamp('29991231235959')).toBe('30000101000000');
      expect(generator.nextTimestamp()).toBe('30000101000001');
    });

    it('should give a date a minute after a date far in the future when reproducible', async () => {
      const generator = await helpers.instantiateDummyGenerator(BaseGenerator);
      generator.options.reproducible = true;

      expect(generator.nextTimestamp('29991231235959')).toBe('30000101000059');
      expect(generator.nextTimestamp()).toBe('30000101000159');
    });

    it('should ignore a date in the past', async () => {
      const generator = await helpers.instantiateDummyGenerator(BaseGenerator);
      generator.jhipsterConfig.lastChangelogTimestamp = last;

      generator.nextTimestamp('20200101000000');

      expect(generator.config.get('lastChangelogTimestamp')).toBe(last + 1000);
    });
  });
  describe('skipChecks options', () => {
    const runWithOptions = async (options: Record<string, boolean>) => {
      let skips: { environment?: boolean; consistency?: boolean; failure?: string } = {};
      await helpers
        .run(BaseGenerator)
        .withOptions(options)
        .withJHipsterGenerators({ useDefaultMocks: true })
        .withTask('initializing', function (this) {
          const generator = this as unknown as BaseGenerator;
          skips = { environment: generator.skipEnvironmentChecks, consistency: generator.skipConsistencyChecks };
          try {
            generator.handleCheckFailure('inconsistent');
          } catch (error) {
            skips.failure = (error as Error).message;
          }
        });
      return skips;
    };

    it('should skip every check with skipChecks', async () => {
      expect(await runWithOptions({ skipChecks: true, skipEnvironmentChecks: false, skipConsistencyChecks: false })).toEqual({
        environment: true,
        consistency: true,
      });
    });

    it('should skip only the checks of the environment with skipEnvironmentChecks', async () => {
      expect(await runWithOptions({ skipChecks: false, skipEnvironmentChecks: true })).toEqual({
        environment: true,
        consistency: undefined,
        failure: "inconsistent\nYou can ignore this error by passing '--skip-consistency-checks' to jhipster command.",
      });
    });

    it('should skip only the checks of consistency with skipConsistencyChecks', async () => {
      expect(await runWithOptions({ skipChecks: false, skipConsistencyChecks: true })).toEqual({
        environment: undefined,
        consistency: true,
      });
    });
  });
});
