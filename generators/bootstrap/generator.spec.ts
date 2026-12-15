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
import { before, beforeEach, describe, exnode, expect, it } from 'expect-node';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { transform } from '@yeoman/transform';
import { unzipSync } from 'fflate';
import { isFileStateModified } from 'mem-fs-editor/state';

import BaseGenerator from '../base/index.ts';

import Generator from './index.ts';

import { shouldSupportFeatures } from '#test-support';
import { basicHelpers, defaultHelpers as helpers, result, skipPrettierHelpers } from '#testing';

const generator = basename(import.meta.dirname);

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);

  describe('instance', () => {
    let bootstrapGenerator: Generator;

    beforeEach(async () => {
      bootstrapGenerator = await helpers.instantiateDummyGenerator(Generator);
    });

    it('should not set jhipsterConfig', () => {
      expect(bootstrapGenerator.jhipsterConfig).toBeUndefined();
    });

    it('should reject jhipsterConfigWithDefaults access', () => {
      expect(() => bootstrapGenerator.jhipsterConfigWithDefaults).toThrow(
        'jhipsterConfigWithDefaults is not available in uniqueGlobally generators',
      );
    });
  });

  describe('a multi-step template written after the commit', () => {
    let debug: ReturnType<typeof exnode.spyOn>;

    before(async () => {
      await helpers.runJHipster(generator);
      debug = exnode.spyOn(result.generator.log, 'debug');
      result.memFs.add({ path: result.generator.destinationPath('late.txt.jhi'), contents: Buffer.from('late') });
    });

    it('is logged, as it will not be merged', () => {
      expect(debug).toHaveBeenCalledWith(
        `The template ${result.generator.destinationPath('late.txt.jhi')} was written after the commit, it will not be merged.`,
      );
    });
  });

  describe('removeNeedles', () => {
    const content = 'first\n// jhipster-needle-add-content - JHipster will add content here\nlast\n';

    class NeedleGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('file.txt', content);
          },
        });
      }
    }

    describe('with removeNeedles config', () => {
      before(async () => {
        await helpers.run(NeedleGenerator).withJHipsterConfig({ removeNeedles: true }).withJHipsterGenerators();
      });

      it('should remove needles from the committed file', () => {
        result.assertEqualsFileContent('file.txt', 'first\nlast\n');
      });
    });

    describe('without removeNeedles config', () => {
      before(async () => {
        await helpers.run(NeedleGenerator).withJHipsterGenerators();
      });

      it('should keep needles', () => {
        result.assertEqualsFileContent('file.txt', content);
      });
    });
  });

  describe('with the record option of the conflicter', () => {
    const content = 'first\n// jhipster-needle-add-content - JHipster will add content here\nlast\n';

    class RecordGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.env.conflicterOptions = { ...this.env.conflicterOptions, record: true };
            this.writeDestination('file.txt', content);
          },
        });
      }
    }

    before(async () => {
      await helpers.run(RecordGenerator).withJHipsterConfig({ removeNeedles: true }).withJHipsterGenerators();
    });

    const getCommittedPasses = (fileName: string) =>
      (
        result.memFs.get(result.generator.destinationPath(fileName)) as { conflicterHistory?: { passes?: unknown }[] }
      ).conflicterHistory?.at(-1)?.passes;

    it('should record the passes of the commit transforms', () => {
      expect(getCommittedPasses('file.txt')).toEqual([{ name: 'needles', changed: true }]);
      expect(getCommittedPasses('.yo-rc.json')).toEqual([{ name: 'sort-config-files', changed: false }]);
    });
  });

  describe('prettier editor metadata', () => {
    const unformatted = 'key=value\nother.key   =   other value\n';
    const formatted = 'key = value\nother.key = other value\n';

    class PropertiesGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('flagged.properties', unformatted, { metadata: { prettier: true } });
            this.writeDestination('not-flagged.properties', unformatted);
          },
        });
      }
    }

    before(async () => {
      await basicHelpers.run(PropertiesGenerator).withJHipsterGenerators();
    });

    it('formats files written with the prettier metadata, even if prettier does not format their extension', () => {
      result.assertEqualsFileContent('flagged.properties', formatted);
    });

    it('does not format the other files with that extension', () => {
      result.assertEqualsFileContent('not-flagged.properties', unformatted);
    });
  });

  describe('skipPrettier and skipEslint', () => {
    const unformatted = "import { unused } from 'unused';\n\nexport const value   =   1;\n";

    class TypeScriptGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('file.ts', unformatted);
          },
        });
      }
    }

    describe('with skipPrettier only', () => {
      before(async () => {
        await skipPrettierHelpers.run(TypeScriptGenerator).withOptions({ skipEslint: false }).withJHipsterGenerators();
      });

      it('lints the file with eslint without formatting it with prettier', () => {
        result.assertEqualsFileContent('file.ts', '\nexport const value   =   1;\n');
      });
    });

    describe('with basicHelpers', () => {
      before(async () => {
        await basicHelpers.run(TypeScriptGenerator).withJHipsterGenerators();
      });

      it('lints the file with eslint and formats it with prettier', () => {
        result.assertEqualsFileContent('file.ts', 'export const value = 1;\n');
      });
    });

    describe('with skipEslint only', () => {
      before(async () => {
        await basicHelpers.run(TypeScriptGenerator).withOptions({ skipEslint: true }).withJHipsterGenerators();
      });

      it('formats the file with prettier without linting it with eslint', () => {
        // Prettier without a config of the project uses double quotes.
        result.assertEqualsFileContent('file.ts', 'import { unused } from "unused";\n\nexport const value = 1;\n');
      });
    });
  });

  describe('exportApplication', () => {
    class WriteGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('file.txt', 'exported content\n');
          },
        });
      }
    }

    before(async () => {
      // skipPrettierHelpers keeps dryRun disabled, so files would be written to disk without export mode.
      await skipPrettierHelpers.run(WriteGenerator).withOptions({ exportApplication: true }).withJHipsterGenerators();
    });

    it('does not write the generated file to disk', () => {
      expect(existsSync(join(result.cwd, 'file.txt'))).toBe(false);
    });

    it('writes an export-application.zip archive instead', () => {
      expect(existsSync(join(result.cwd, 'export-application.zip'))).toBe(true);
    });

    it('includes the generated file in the archive', () => {
      const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
      expect(Object.keys(archive)).toContain('file.txt');
      expect(Buffer.from(archive['file.txt']).toString('utf8')).toBe('exported content\n');
    });
  });

  describe('deferCommit', () => {
    class WriteGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('deferred.txt', 'deferred content\n');
          },
        });
      }
    }

    before(async () => {
      await skipPrettierHelpers.run(WriteGenerator).withOptions({ deferCommit: true }).withJHipsterGenerators();
    });

    it('does not write the generated file to disk', () => {
      expect(existsSync(join(result.cwd, 'deferred.txt'))).toBe(false);
    });

    it('does not write an archive, the parent generator owns the export', () => {
      expect(existsSync(join(result.cwd, 'export-application.zip'))).toBe(false);
    });

    it('leaves the file in the shared mem-fs', () => {
      expect(result.getStateSnapshot()).toMatchObject({ 'deferred.txt': { state: 'modified' } });
    });
  });

  describe('a transform a generator adds to the commit', () => {
    class TransformGenerator extends BaseGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, features);
        this.setFeatures({
          commitTransformFactory: () => [
            {
              stage: 'start',
              transform: transform((file: any) => {
                if (file.path.endsWith('transformed.txt')) {
                  file.contents = Buffer.from(`${file.contents.toString()}transformed\n`);
                }
                return file;
              }),
            },
          ],
        });
      }

      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('transformed.txt', 'content\n');
          },
        });
      }
    }

    describe('committing to disk', () => {
      before(async () => {
        await skipPrettierHelpers.run(TransformGenerator).withJHipsterGenerators();
      });

      it('is applied to the file written', () => {
        expect(readFileSync(join(result.cwd, 'transformed.txt'), 'utf8')).toBe('content\ntransformed\n');
      });
    });

    describe('with autoCrlf, which commits the git configuration files first', () => {
      before(async () => {
        await skipPrettierHelpers.run(TransformGenerator).withOptions({ autoCrlf: true }).withJHipsterGenerators();
      });

      it('is applied once to the file written', () => {
        expect(readFileSync(join(result.cwd, 'transformed.txt'), 'utf8').replaceAll('\r\n', '\n')).toBe('content\ntransformed\n');
      });
    });

    describe('with exportApplication', () => {
      before(async () => {
        await skipPrettierHelpers.run(TransformGenerator).withOptions({ exportApplication: true }).withJHipsterGenerators();
      });

      it('is applied to the file of the archive', () => {
        const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
        expect(Buffer.from(archive['transformed.txt']).toString('utf8')).toBe('content\ntransformed\n');
      });
    });

    describe('with deferCommit', () => {
      before(async () => {
        await skipPrettierHelpers.run(TransformGenerator).withOptions({ deferCommit: true }).withJHipsterGenerators();
      });

      it('is applied to the file left in the shared mem-fs', () => {
        expect(result.getSnapshot()['transformed.txt'].contents).toBe('content\ntransformed\n');
      });
    });
  });

  describe('a transform a generator adds to the commit reading a configuration file', () => {
    const configFile = 'legacy-folder/format.cfg';

    /** Writes to the files the configuration found on the disk, or in the mem-fs when nothing is committed. */
    class ConfigFilesGenerator extends BaseGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, features);
        const append = (path: string, getText: () => string) =>
          transform((file: any) => {
            if (file.path === this.destinationPath(path) && isFileStateModified(file)) {
              file.contents = Buffer.from(`${file.contents ?? ''}${getText()}`);
            }
            return file;
          });
        this.setFeatures({
          commitTransformFactory: ({ createBlockingCommitTransform }) => [
            { stage: 'format', transform: append(configFile, () => ' transformed') },
            {
              stage: 'format',
              transform: createBlockingCommitTransform({ filter: file => file.path === this.destinationPath(configFile) }),
            },
            {
              stage: 'format',
              transform: append('source.txt', () =>
                options.exportApplication || options.deferCommit ?
                  this.readDestination(configFile)
                : readFileSync(this.destinationPath(configFile), 'utf8'),
              ),
            },
          ],
        });
      }

      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            if ((this.options as any).removeConfig) {
              this.removeFolder('legacy-folder');
              return;
            }
            this.writeDestination('source.txt', 'formatted by: ');
            // The last one: the files before it must read it too.
            this.writeDestination(configFile, 'generated');
          },
        });
      }
    }

    const runWithConfigOnDisk = (action: string, options: Record<string, unknown> = {}) =>
      skipPrettierHelpers
        // Not forced, as the cli, the conflicter asks about the files that changed.
        .run(ConfigFilesGenerator, undefined, { force: false })
        .withFiles({ [configFile]: 'of the project' })
        .commitFiles()
        .withOptions(options)
        .withAnswers({ action })
        .withJHipsterGenerators();

    const readFiles = () => [configFile, 'source.txt'].map(file => readFileSync(join(result.cwd, file), 'utf8'));

    it('reads the configuration written at the conflict', async () => {
      await runWithConfigOnDisk('write');
      expect(readFiles()).toEqual(['generated transformed', 'formatted by: generated transformed']);
    });

    it('reads the configuration of the project when the generated one is refused', async () => {
      await runWithConfigOnDisk('skip');
      expect(readFiles()).toEqual(['of the project', 'formatted by: of the project']);
    });

    it('reads the transformed configuration with exportApplication', async () => {
      await runWithConfigOnDisk('write', { exportApplication: true });
      const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
      expect(Buffer.from(archive[configFile]).toString('utf8')).toBe('generated transformed');
      expect(Buffer.from(archive['source.txt']).toString('utf8')).toBe('formatted by: generated transformed');
      expect(result.askedQuestions).toEqual([]);
    });

    it('reads the transformed configuration with deferCommit', async () => {
      await runWithConfigOnDisk('write', { deferCommit: true });
      expect(result.getSnapshot()).toMatchObject({
        [configFile]: { contents: 'generated transformed', state: 'modified' },
        'source.txt': { contents: 'formatted by: generated transformed', state: 'modified' },
      });
      expect(result.askedQuestions).toEqual([]);
    });

    it('removes the legacy folder of a removed configuration', async () => {
      await runWithConfigOnDisk('write', { removeConfig: true });
      expect(existsSync(join(result.cwd, 'legacy-folder'))).toBe(false);
    });

    for (const [title, createTransforms] of [
      ['a transform', () => transform((file: any) => file)],
      ['the transforms without a stage', () => [transform((file: any) => file)]],
    ] as const) {
      it(`rejects a factory returning ${title}`, async () => {
        class NoStageGenerator extends BaseGenerator {
          constructor(args: any, options: any, features: any) {
            super(args, options, features);
            this.setFeatures({ commitTransformFactory: createTransforms as any });
          }
        }
        await expect(skipPrettierHelpers.run(NoStageGenerator).withJHipsterGenerators()).rejects.toThrow(
          'must return a list of { stage, transform }',
        );
      });
    }
  });

  describe('the stages of the commit', () => {
    class StagesGenerator extends BaseGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, features);
        const append = (path: string, text: string) =>
          transform((file: any) => {
            if (file.path === this.destinationPath(path) && isFileStateModified(file)) {
              file.contents = Buffer.from(`${file.contents}${text}`);
            }
            return file;
          });
        this.setFeatures({
          commitTransformFactory: ({ createBlockingCommitTransform }) => [
            { stage: 'format', transform: append('file.js', 'format(  );\n') },
            { stage: 'start', transform: append('file.js', 'start(  );\n') },
            { stage: 'format', transform: append('config.js', 'config(  );\n') },
            {
              stage: 'format',
              transform: createBlockingCommitTransform({ filter: file => file.path === this.destinationPath('config.js') }),
            },
            { stage: 'format', transform: append('config.js', 'committed(  );\n') },
          ],
        });
      }

      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('file.js', 'file(  );\n');
            this.writeDestination('config.js', 'file(  );\n');
          },
        });
      }
    }

    before(async () => {
      await skipPrettierHelpers.run(StagesGenerator).withOptions({ skipPrettier: false, autoCrlf: true }).withJHipsterGenerators();
    });

    it('applies start before prettier, and format after it and before the line endings', () => {
      expect(readFileSync(join(result.cwd, 'file.js'), 'utf8')).toBe('file();\r\nstart();\r\nformat(  );\r\n');
    });

    it('commits the config files after prettier and the transforms before it, with the line endings', () => {
      expect(readFileSync(join(result.cwd, 'config.js'), 'utf8')).toBe('file();\r\nconfig(  );\r\n');
    });
  });

  describe('gitattributes generated in the same run, with autoCrlf', () => {
    class GitAttributesGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          async write() {
            await this.createSimpleGit().init();
            const metadata = { gitRoot: this.destinationPath() };
            this.writeDestination('file.txt', 'content\n', { metadata });
            this.writeDestination('.prettierrc.yml', 'tabWidth: 4\n', { metadata });
            // The last one: the files before it must get its line endings too.
            this.writeDestination('.gitattributes', '* text eol=lf\n');
          },
        });
      }
    }

    before(async () => {
      await skipPrettierHelpers.run(GitAttributesGenerator).withOptions({ autoCrlf: true }).withJHipsterGenerators();
    });

    it('applies its line endings to the config files and to the others', () => {
      expect(readFileSync(join(result.cwd, '.prettierrc.yml'), 'utf8')).toBe('tabWidth: 4\n');
      expect(readFileSync(join(result.cwd, 'file.txt'), 'utf8')).toBe('content\n');
    });
  });

  describe('prettier config generated in the same run', () => {
    const unformatted = 'function answer() {\nreturn 42;\n}\n';
    const formattedWithTabWidth2 = 'function answer() {\n  return 42;\n}\n';
    const formattedWithTabWidth4 = 'function answer() {\n    return 42;\n}\n';
    // tabWidth 4 only applies to ts files, through an override.
    const prettierConfig = "tabWidth: 2\noverrides:\n  - files: '*.ts'\n    options:\n      tabWidth: 4\n";

    class PrettierConfigGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('src/file.ts', unformatted);
            this.writeDestination('src/file.js', unformatted);
            // The last one, and formatted by prettier as its extension asks: the files before it must be formatted with it too.
            this.writeDestination('.prettierrc.yml', prettierConfig);
          },
        });
      }
    }

    describe('with exportApplication', () => {
      before(async () => {
        await basicHelpers.run(PrettierConfigGenerator).withOptions({ exportApplication: true }).withJHipsterGenerators();
      });

      it('formats with the generated prettier config and its overrides, which are not on disk', () => {
        const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
        expect(Buffer.from(archive['src/file.ts']).toString('utf8')).toBe(formattedWithTabWidth4);
        expect(Buffer.from(archive['src/file.js']).toString('utf8')).toBe(formattedWithTabWidth2);
      });
    });

    describe('with deferCommit', () => {
      before(async () => {
        await basicHelpers.run(PrettierConfigGenerator).withOptions({ deferCommit: true }).withJHipsterGenerators();
      });

      it('formats with the generated prettier config and its overrides, which are not on disk', () => {
        const snapshot = result.getSnapshot(file => file.path.includes('file.'));
        expect(snapshot['src/file.ts'].contents).toBe(formattedWithTabWidth4);
        expect(snapshot['src/file.js'].contents).toBe(formattedWithTabWidth2);
      });
    });

    describe('committing to disk', () => {
      before(async () => {
        await basicHelpers.run(PrettierConfigGenerator).withJHipsterGenerators();
      });

      it('formats with the generated prettier config and its overrides', () => {
        result.assertEqualsFileContent('src/file.ts', formattedWithTabWidth4);
        result.assertEqualsFileContent('src/file.js', formattedWithTabWidth2);
      });
    });
  });

  describe('exportApplication with a registered path outside of the destination root', () => {
    class SiblingGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          async write() {
            // A deployment or a blueprint generating a sibling application registers its own destination root.
            const siblingRoot = this.destinationPath('..', 'exported-sibling', { allowOutsideRoot: true });
            const bootstrapGenerator = await this.composeWithJHipster('bootstrap');
            bootstrapGenerator.registerExportPath(siblingRoot);

            this.writeDestination('inside.txt', 'inside\n');
            this.writeDestination(join(siblingRoot, 'sibling.txt'), 'sibling\n', { allowOutsideRoot: true });
          },
        });
      }
    }

    before(async () => {
      await skipPrettierHelpers.run(SiblingGenerator).withOptions({ exportApplication: true }).withJHipsterGenerators();
    });

    it('does not write the generated file to disk', () => {
      expect(existsSync(join(result.cwd, '..', 'exported-sibling', 'sibling.txt'))).toBe(false);
    });

    it('exports the registered path under its folder name', () => {
      const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
      expect(Object.keys(archive)).toContain('inside.txt');
      expect(Object.keys(archive)).toContain('exported-sibling/sibling.txt');
    });
  });

  describe('exportApplication with a file outside the destination root', () => {
    class EscapeGenerator extends BaseGenerator {
      get [BaseGenerator.WRITING]() {
        return this.asWritingTaskGroup({
          write() {
            this.writeDestination('inside.txt', 'inside\n');
            this.writeDestination(this.destinationPath('..', 'escaped.txt', { allowOutsideRoot: true }), 'escaped\n', {
              allowOutsideRoot: true,
            });
          },
        });
      }
    }

    before(async () => {
      await skipPrettierHelpers.run(EscapeGenerator).withOptions({ exportApplication: true }).withJHipsterGenerators();
    });

    it('does not write the escaped file to disk', () => {
      expect(existsSync(join(result.cwd, '..', 'escaped.txt'))).toBe(false);
    });

    it('ignores the escaped file and keeps the ones inside the root', () => {
      const archive = unzipSync(readFileSync(join(result.cwd, 'export-application.zip')));
      expect(Object.keys(archive)).toContain('inside.txt');
      expect(Object.keys(archive).some(entry => entry.includes('escaped.txt'))).toBe(false);
    });
  });
});
