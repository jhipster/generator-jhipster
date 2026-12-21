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
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type BuildScriptViolation, createBuildScriptData, getTemplateIdentifiers, guessBuildScriptType } from './build-script-data.ts';

describe('generator - base-core - internal - build-script-data', () => {
  let templateFile: string;

  before(() => {
    templateFile = join(mkdtempSync(join(tmpdir(), 'build-script-data-')), 'settings.gradle.ejs');
    writeFileSync(
      templateFile,
      `server = "<%- host %>"
<%_ for (const app of apps) { _%>
include '<%- app.name %>'
<%_ } _%>
version = "<%- versions.core %>"
`,
    );
  });

  const check = (data: object, options: Partial<Parameters<typeof createBuildScriptData>[1]> = {}) => {
    const violations: BuildScriptViolation[] = [];
    const checked = createBuildScriptData(data, {
      templateFile,
      file: 'settings.gradle',
      buildScript: 'gradle',
      onViolation: violation => violations.push(violation),
      ...options,
    }) as any;
    return { checked, violations };
  };

  describe('guessBuildScriptType', () => {
    for (const [file, type] of [
      ['pom.xml', 'pom'],
      ['server/pom.xml', 'pom'],
      ['settings.gradle', 'gradle'],
      ['buildSrc/src/main/groovy/conventions.txt', 'gradle'],
      ['src/main/docker/jib/entrypoint.sh', 'shell'],
      ['src/main/docker/Redis-Cluster.Dockerfile', 'dockerfile'],
      ['.devcontainer/Dockerfile', 'dockerfile'],
      ['.github/workflows/main.yml', 'ci'],
      ['Jenkinsfile', 'ci'],
      ['src/main/java/Foo.java', undefined],
    ] as const) {
      it(`should take ${file} as ${type}`, () => {
        expect(guessBuildScriptType(file)).toBe(type);
      });
    }
  });

  describe('getTemplateIdentifiers', () => {
    it('should give the names the tags of the template start with', () => {
      expect([...getTemplateIdentifiers(templateFile)].toSorted()).toEqual(['app', 'apps', 'const', 'for', 'host', 'of', 'versions']);
    });
  });

  describe('createBuildScriptData', () => {
    it('should refuse a string the template names that closes a literal', () => {
      const { violations } = check({ host: 'https://example.com";run();def z="', apps: [], versions: {} });
      expect(violations).toEqual([{ file: 'settings.gradle', type: 'gradle', path: 'host', value: 'https://example.com";run();def z="' }]);
    });

    it('should throw by default', () => {
      expect(() => createBuildScriptData({ host: '"' }, { templateFile, file: 'settings.gradle', buildScript: 'gradle' })).toThrow(
        'The value of host rendered into the gradle build script settings.gradle contains characters a build script could run: "\\""',
      );
    });

    it('should not check a string the template does not name', () => {
      const { checked, violations } = check({ host: 'https://example.com', other: '"', apps: [], versions: {} });
      expect(checked.other).toBe('"');
      expect(violations).toEqual([]);
    });

    it('should check the nested strings the template reads, and only those', () => {
      const { checked, violations } = check({ host: 'h', apps: [{ name: "a'b", pattern: '$' }], versions: { core: '1.0', other: '"' } });
      expect(violations).toEqual([]);
      for (const app of checked.apps) {
        expect(app.name).toBe("a'b");
      }
      expect(checked.versions.core).toBe('1.0');
      expect(violations.map(({ path }) => path)).toEqual(['apps.0.name']);
    });

    it('should refuse the characters of the kind of the build script only', () => {
      const data = { host: 'jdbc:mysql://localhost/app?a=b&c=d;e', apps: [], versions: {} };
      expect(check(data, { buildScript: 'gradle' }).violations).toEqual([]);
      expect(check(data, { buildScript: 'pom' }).violations).toEqual([]);
      expect(check(data, { buildScript: 'shell' }).violations.map(({ path }) => path)).toEqual(['host']);
    });

    it('should not check the allowed paths and values', () => {
      expect(check({ host: '"' }, { buildScript: { type: 'gradle', allow: ['host'] } }).violations).toEqual([]);
      expect(check({ host: "'CORE-VERSION'" }, { allowValue: /^'[A-Z0-9-]+-VERSION'$/ }).violations).toEqual([]);
    });

    it('should return the data itself when the template names no object of it', () => {
      const data = { host: 'h' };
      expect(check(data).checked).toBe(data);
    });
  });
});
