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
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  NEXT_VERSION_MIGRATIONS,
  getStoredJHipsterMigrations,
  getStoredJHipsterVersion,
  isStoredVersionLessThan,
} from './stored-version.ts';

describe('generator - base - stored version', () => {
  const withPackageRoot = <T>(prepare: (packageRoot: string) => void, read: (packageRoot: string) => T): T => {
    const packageRoot = mkdtempSync(join(tmpdir(), 'jhipster-stored-version-'));
    try {
      prepare(packageRoot);
      return read(packageRoot);
    } finally {
      rmSync(packageRoot, { recursive: true });
    }
  };
  const installedPackage = () => {};
  const checkout = (packageRoot: string) => mkdirSync(join(packageRoot, '.git'));
  const worktree = (packageRoot: string) => writeFileSync(join(packageRoot, '.git'), 'gitdir: foo');

  describe('getStoredJHipsterVersion', () => {
    const storedVersionOf = (prepare: (packageRoot: string) => void, version: string | undefined = '10.0.0-beta.0') =>
      withPackageRoot(prepare, packageRoot => getStoredJHipsterVersion(version, packageRoot));

    it('should keep the version of an installed package', () => {
      expect(storedVersionOf(installedPackage)).toBe('10.0.0-beta.0');
    });

    it('should mark the version of a checkout', () => {
      expect(storedVersionOf(checkout)).toBe('10.0.0-beta.0+git');
    });

    it('should mark the version of a worktree, whose .git is a file', () => {
      expect(storedVersionOf(worktree)).toBe('10.0.0-beta.0+git');
    });

    it('should keep a single build in a version that already has one', () => {
      expect(storedVersionOf(checkout, '10.0.0-beta.0+acme.1')).toBe('10.0.0-beta.0+git.acme.1');
    });

    it('should keep the build of the version of an installed package', () => {
      expect(storedVersionOf(installedPackage, '10.0.0-beta.0+acme.1')).toBe('10.0.0-beta.0+acme.1');
    });

    it('should keep a missing version', () => {
      expect(withPackageRoot(checkout, packageRoot => getStoredJHipsterVersion(undefined, packageRoot))).toBeUndefined();
    });
  });

  describe('getStoredJHipsterMigrations', () => {
    it('should store no migration for an installed package', () => {
      expect(
        withPackageRoot(installedPackage, packageRoot => getStoredJHipsterMigrations({ newApplication: true }, packageRoot)),
      ).toBeUndefined();
    });

    for (const [title, prepare] of [
      ['checkout', checkout],
      ['worktree', worktree],
    ] as const) {
      it(`should store every migration to the next version in a new application for a ${title}`, () => {
        expect(withPackageRoot(prepare, packageRoot => getStoredJHipsterMigrations({ newApplication: true }, packageRoot))).toEqual([
          ...NEXT_VERSION_MIGRATIONS,
        ]);
      });

      it(`should store no migration in an existing application without one for a ${title}`, () => {
        expect(withPackageRoot(prepare, packageRoot => getStoredJHipsterMigrations({}, packageRoot))).toEqual([]);
      });

      it(`should keep the migrations to the next version of an existing application only for a ${title}`, () => {
        expect(
          withPackageRoot(prepare, packageRoot =>
            getStoredJHipsterMigrations({ appliedMigrations: ['foo', 'text-blob-large-objects'] }, packageRoot),
          ),
        ).toEqual(['text-blob-large-objects']);
      });
    }
  });

  describe('isStoredVersionLessThan', () => {
    for (const [storedVersion, version, expected] of [
      ['10.0.0-beta.0', '10.0.0-beta.0', false],
      ['10.0.0-beta.0', '10.0.0-beta.1', true],
      ['9.5.0', '9.5.1', true],
      // The migrations of the next version are the ones a checkout already has.
      ['10.0.0-beta.0+git', '10.0.0-beta.1', false],
      ['10.0.0-beta.0+git', '10.0.0-beta.2', true],
      ['10.0.0-beta.0+git', '10.0.0', true],
      ['9.5.0+git', '9.5.1', false],
      ['9.5.0+git', '9.5.2', true],
      ['9.5.0+git', '10.0.0-beta.1', true],
      // The build of the version of the package follows the one of the checkout.
      ['10.0.0-beta.0+git.acme.1', '10.0.0-beta.1', false],
      ['10.0.0-beta.0+git.acme.1', '10.0.0-beta.2', true],
      // Another build is no checkout.
      ['9.5.0+foo', '9.5.1', true],
    ] as const) {
      it(`should tell ${storedVersion} is ${expected ? '' : 'not '}less than ${version}`, () => {
        expect(isStoredVersionLessThan(storedVersion, version)).toBe(expected);
      });
    }

    for (const [storedVersion, storedMigrations, expected] of [
      // A checkout from before the migration, and one that has it.
      ['10.0.0-beta.0+git', undefined, true],
      ['10.0.0-beta.0+git', [], true],
      ['10.0.0-beta.0+git', ['bar'], true],
      ['10.0.0-beta.0+git', ['foo'], false],
      ['10.0.0-beta.0+git', ['bar', 'foo'], false],
      ['10.0.0-beta.0+git.acme.1', ['foo'], false],
      // The version of a release tells, whatever is stored.
      ['10.0.0-beta.0', ['foo'], true],
      ['10.0.0-beta.1', undefined, false],
      ['10.0.0-beta.1+git', undefined, false],
    ] as const) {
      it(`should tell ${storedVersion} with the migrations ${JSON.stringify(storedMigrations)} is ${expected ? '' : 'not '}before a migration to the next version`, () => {
        expect(isStoredVersionLessThan(storedVersion, '10.0.0-beta.1', 'foo', storedMigrations)).toBe(expected);
      });
    }

    it('should not need the name of a migration to a version after the next one', () => {
      expect(isStoredVersionLessThan('10.0.0-beta.0+git', '10.0.0-beta.2', 'foo', ['foo'])).toBe(true);
    });
  });
});
