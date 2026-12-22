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
import { describe, expect, it } from 'expect-node';

import { type BuildScriptFilter, mergeBuildScriptFilters, sanitizeShellValue } from '../support/build-script-filters.ts';

import {
  type BuildScriptFilters,
  createBuildScriptData,
  fallbackBuildScriptFilter,
  findBuildScriptFilter,
  registerBuildScriptFilters,
} from './build-script-data.ts';

describe('generator - base-core - internal - build-script-data', () => {
  describe('findBuildScriptFilter', () => {
    for (const file of [
      'pom.xml',
      'server/pom.xml',
      'settings.gradle',
      'buildSrc/src/main/groovy/conventions.txt',
      'src/main/docker/jib/entrypoint.sh',
      'src/main/docker/Redis-Cluster.Dockerfile',
      '.devcontainer/Dockerfile',
      '.github/workflows/main.yml',
      'Jenkinsfile',
      '.husky/pre-commit',
      'npmw',
      'pnpmw.cmd',
      '.travis.yml',
      'server\\pom.xml',
    ]) {
      it(`should give the fallback filter to ${file}`, () => {
        expect(findBuildScriptFilter(new Map(), file)).toBe(fallbackBuildScriptFilter);
      });
    }

    it('should give no filter to a file that is not a build script', () => {
      expect(findBuildScriptFilter(new Map(), 'src/main/java/Foo.java')).toBeUndefined();
    });

    it('should give the registered filter of the file, completed by the fallback one', () => {
      const files = (file: string) => file.endsWith('pom.xml');
      const filters: BuildScriptFilters = new Map([['pom', { files, objects: ['dependencies'] }]]);
      expect(findBuildScriptFilter(filters, 'server\\pom.xml')).toEqual({
        files,
        sanitize: fallbackBuildScriptFilter.sanitize,
        objects: ['dependencies'],
      });
      expect(findBuildScriptFilter(filters, 'run.sh')).toBe(fallbackBuildScriptFilter);
    });

    it('should give the named filter, whatever the file', () => {
      const sanitize = (value: string) => value.trim();
      const filters: BuildScriptFilters = new Map([['pom', { sanitize }]]);
      expect(findBuildScriptFilter(filters, 'notes.txt', 'pom')!.sanitize).toBe(sanitize);
      expect(() => findBuildScriptFilter(filters, 'notes.txt', 'gradle')).toThrow(
        'The build script filter gradle of notes.txt is not registered',
      );
    });

    it('should remove with the fallback filter the characters that close a literal or a command', () => {
      expect(fallbackBuildScriptFilter.sanitize('a"b\'c`d\\e;f|g&h$i<j>k(l)m{n}o\r\np')).toBe('abcdefghijklmnop');
    });
  });

  describe('sanitizeShellValue', () => {
    it('should remove the characters that close a literal or a command', () => {
      expect(sanitizeShellValue('a"b\'c`d\\e;f|g&h$i<j>k(l)m{n}o\r\np --q\tr')).toBe('abcdefghijklm{n}op--qr');
    });
  });

  describe('mergeBuildScriptFilters', () => {
    it('should keep what a filter of the same name does not set', () => {
      const files = (file: string) => file.endsWith('pom.xml');
      const sanitize = (value: string) => value.trim();
      expect(mergeBuildScriptFilters({ pom: { files, sanitize, objects: ['a'] } }, undefined, { pom: { objects: ['b'] } })).toEqual({
        pom: { files, sanitize, objects: ['a', 'b'], dataObjects: [] },
      });
    });
  });

  describe('registerBuildScriptFilters', () => {
    it('should replace what a filter of the same name sets and add its objects', () => {
      const files = (file: string) => file.endsWith('pom.xml');
      const first = (value: string) => value;
      const second = (value: string) => value.trim();
      const filters: BuildScriptFilters = new Map();
      registerBuildScriptFilters(filters, { pom: { files, sanitize: first, objects: ['a'], dataObjects: ['c'] } });
      registerBuildScriptFilters(filters, { pom: { sanitize: second, objects: ['b', 'a'], dataObjects: ['d'] }, gradle: { files } });
      expect(Object.fromEntries(filters)).toEqual({
        pom: { files, sanitize: second, objects: ['a', 'b'], dataObjects: ['c', 'd'] },
        gradle: { files, objects: [], dataObjects: [] },
      });
    });
  });

  describe('createBuildScriptData', () => {
    const filter: BuildScriptFilter = {
      files: file => file.endsWith('.gradle'),
      sanitize: value => value.replaceAll(/["'\\$\r\n]/g, ''),
      objects: ['versions'],
      dataObjects: ['apps'],
    };
    const filtered = (data: object, options: object = {}) => createBuildScriptData(data, { filter, ...options }) as any;

    it('should remove the unsafe characters from every string', () => {
      expect(filtered({ host: 'https://example.com";run();def z="', name: 'app' })).toEqual({
        host: 'https://example.com;run();def z=',
        name: 'app',
      });
    });

    it('should keep the values that are not strings nor objects', () => {
      const helper = () => '"';
      expect(filtered({ enabled: true, port: 8080, missing: undefined, nothing: null, helper })).toEqual({
        enabled: true,
        port: 8080,
        missing: undefined,
        nothing: null,
        helper,
      });
    });

    it('should remove the objects the filter does not keep', () => {
      expect(Object.keys(filtered({ apps: [], versions: {}, entities: [], config: {} }))).toEqual(['apps', 'versions']);
    });

    it('should take the inherited properties', () => {
      expect(filtered(Object.create({ host: '"a"' })).host).toBe('a');
    });

    it('should not change the allowed values', () => {
      expect(filtered({ version: "'CORE-VERSION'", other: "'core'" }, { allowValue: /^'[A-Z0-9-]+-VERSION'$/ })).toEqual({
        version: "'CORE-VERSION'",
        other: 'core',
      });
    });

    it('should copy the kept objects with their strings sanitized, without changing them', () => {
      const versions = { core: "'CORE-VERSION'", other: "'1'", list: ['$a', { b: '"b"', enabled: true }] };
      const data = filtered({ versions }, { allowValue: /^'[A-Z0-9-]+-VERSION'$/ });
      expect(data.versions).toEqual({ core: "'CORE-VERSION'", other: '1', list: ['a', { b: 'b', enabled: true }] });
      expect(versions.other).toBe("'1'");
    });

    it('should filter the data objects as the data, without changing them', () => {
      const app: any = { name: "a'b", enabled: true, versions: { core: '$1' }, entities: [{ name: '"' }] };
      app.self = app;
      const data = filtered({ apps: [app] });
      expect(data.apps).toEqual([{ name: 'ab', enabled: true, versions: { core: '1' } }]);
      expect(filtered({ apps: app }).apps).toEqual({ name: 'ab', enabled: true, versions: { core: '1' } });
      expect(app.name).toBe("a'b");
    });
  });
});
