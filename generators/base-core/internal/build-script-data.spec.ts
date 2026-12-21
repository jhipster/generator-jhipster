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

import {
  type BuildScriptFilter,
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
      const filters: BuildScriptFilters = new Map([['pom', { files: /pom\.xml$/, objects: ['dependencies'] }]]);
      expect(findBuildScriptFilter(filters, 'pom.xml')).toEqual({
        files: /pom\.xml$/,
        unsafeCharacters: fallbackBuildScriptFilter.unsafeCharacters,
        objects: ['dependencies'],
      });
      expect(findBuildScriptFilter(filters, 'run.sh')).toBe(fallbackBuildScriptFilter);
    });

    it('should give the named filter, whatever the file', () => {
      const filters: BuildScriptFilters = new Map([['pom', { unsafeCharacters: /</g }]]);
      expect(findBuildScriptFilter(filters, 'notes.txt', 'pom')!.unsafeCharacters).toEqual(/</g);
      expect(() => findBuildScriptFilter(filters, 'notes.txt', 'gradle')).toThrow(
        'The build script filter gradle of notes.txt is not registered',
      );
    });
  });

  describe('registerBuildScriptFilters', () => {
    it('should replace what a filter of the same name sets and add its objects', () => {
      const filters: BuildScriptFilters = new Map();
      registerBuildScriptFilters(filters, { pom: { files: /pom\.xml$/, unsafeCharacters: /</g, objects: ['a'] } });
      registerBuildScriptFilters(filters, { pom: { unsafeCharacters: />/g, objects: ['b', 'a'] }, gradle: { files: /\.gradle$/ } });
      expect(Object.fromEntries(filters)).toEqual({
        pom: { files: /pom\.xml$/, unsafeCharacters: />/g, objects: ['a', 'b'] },
        gradle: { files: /\.gradle$/, objects: [] },
      });
    });
  });

  describe('createBuildScriptData', () => {
    const filter: BuildScriptFilter = { files: /\.gradle$/, unsafeCharacters: /["'\\$\r\n]/g, objects: ['apps', 'versions'] };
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

    it('should filter the strings read from the kept objects, without changing them', () => {
      const apps = [{ name: "a'b", ports: [{ host: '$h' }] }];
      const data = filtered({ apps, versions: { core: "'CORE-VERSION'" } }, { allowValue: /^'[A-Z0-9-]+-VERSION'$/ });
      expect(data.apps.map((app: any) => app.name)).toEqual(['ab']);
      expect(data.apps[0].ports[0].host).toBe('h');
      expect(data.versions.core).toBe("'CORE-VERSION'");
      expect(apps[0].name).toBe("a'b");
    });

    it('should filter the strings read below a frozen object', () => {
      const data = filtered({ versions: Object.freeze({ inner: Object.freeze({ core: '"1"' }) }) });
      expect(data.versions.inner.core).toBe('1');
    });

    it('should call the methods of a Map and of a Date, filtering what they return', () => {
      const data = filtered({ versions: new Map([['core', '"1"']]), apps: { date: new Date(0) } });
      expect(data.versions.get('core')).toBe('1');
      expect(data.versions.size).toBe(1);
      expect([...data.versions.values()]).toEqual(['1']);
      expect(data.apps.date.toISOString()).toBe('1970-01-01T00:00:00.000Z');
    });
  });
});
