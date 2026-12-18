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
  isJHipsterCheckout,
  isStoredMigrationPending,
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

  describe('isJHipsterCheckout', () => {
    it('should tell an installed package is no checkout', () => {
      expect(withPackageRoot(installedPackage, packageRoot => isJHipsterCheckout(packageRoot))).toBe(false);
    });

    it('should tell a checkout', () => {
      expect(withPackageRoot(checkout, packageRoot => isJHipsterCheckout(packageRoot))).toBe(true);
    });

    it('should tell a worktree, whose .git is a file', () => {
      expect(withPackageRoot(worktree, packageRoot => isJHipsterCheckout(packageRoot))).toBe(true);
    });
  });

  describe('getStoredJHipsterVersion', () => {
    it('should keep the version of a release', () => {
      expect(getStoredJHipsterVersion('10.0.0-beta.0', false)).toBe('10.0.0-beta.0');
    });

    it('should mark the version of an unreleased JHipster', () => {
      expect(getStoredJHipsterVersion('10.0.0-beta.0', true)).toBe('10.0.0-beta.0+unreleased');
    });

    it('should keep a single build in a version that already has one', () => {
      expect(getStoredJHipsterVersion('10.0.0-beta.0+acme.1', true)).toBe('10.0.0-beta.0+unreleased.acme.1');
    });

    it('should keep the build of the version of a release', () => {
      expect(getStoredJHipsterVersion('10.0.0-beta.0+acme.1', false)).toBe('10.0.0-beta.0+acme.1');
    });

    it('should keep a missing version', () => {
      expect(getStoredJHipsterVersion(undefined, true)).toBeUndefined();
    });
  });

  describe('getStoredJHipsterMigrations', () => {
    it('should store no migration for a release', () => {
      expect(getStoredJHipsterMigrations({ unreleased: false, newApplication: true })).toBeUndefined();
    });

    it('should store every migration to the next version in a new application', () => {
      expect(getStoredJHipsterMigrations({ unreleased: true, newApplication: true })).toEqual([...NEXT_VERSION_MIGRATIONS]);
    });

    it('should store no migration in an existing application without one', () => {
      expect(getStoredJHipsterMigrations({ unreleased: true })).toEqual([]);
    });

    it('should keep the migrations to the next version of an existing application only', () => {
      expect(getStoredJHipsterMigrations({ unreleased: true, appliedMigrations: ['foo', 'text-blob-large-objects'] })).toEqual([
        'text-blob-large-objects',
      ]);
    });
  });

  describe('isStoredMigrationPending', () => {
    for (const [storedVersion, version, expected] of [
      ['10.0.0-beta.0', '10.0.0-beta.0', false],
      ['10.0.0-beta.0', '10.0.0-beta.1', true],
      ['9.5.0', '9.5.1', true],
      // A migration to the next version is told by its name for a checkout.
      ['10.0.0-beta.0+unreleased', '10.0.0-beta.1', false],
      ['10.0.0-beta.0+unreleased', '10.0.0-beta.2', true],
      ['10.0.0-beta.0+unreleased', '10.0.0', true],
      ['9.5.0+unreleased', '9.5.1', false],
      ['9.5.0+unreleased', '9.5.2', true],
      ['9.5.0+unreleased', '10.0.0-beta.1', true],
      // The build of the version of the package follows the one of the checkout.
      ['10.0.0-beta.0+unreleased.acme.1', '10.0.0-beta.1', false],
      ['10.0.0-beta.0+unreleased.acme.1', '10.0.0-beta.2', true],
      // Another build is no checkout.
      ['9.5.0+foo', '9.5.1', true],
    ] as const) {
      it(`should tell ${storedVersion} with the migration ${expected ? 'misses' : 'does not miss'} it to ${version}`, () => {
        expect(isStoredMigrationPending(storedVersion, version, 'foo', ['foo'])).toBe(expected);
      });
    }

    for (const [storedVersion, storedMigrations, expected] of [
      // A checkout from before the migration, and one that has it.
      ['10.0.0-beta.0+unreleased', undefined, true],
      ['10.0.0-beta.0+unreleased', [], true],
      ['10.0.0-beta.0+unreleased', ['bar'], true],
      ['10.0.0-beta.0+unreleased', ['foo'], false],
      ['10.0.0-beta.0+unreleased', ['bar', 'foo'], false],
      ['10.0.0-beta.0+unreleased.acme.1', ['foo'], false],
      // The version of a release tells, whatever is stored.
      ['10.0.0-beta.0', ['foo'], true],
      ['10.0.0-beta.1', undefined, false],
      ['10.0.0-beta.1+unreleased', undefined, false],
    ] as const) {
      it(`should tell ${storedVersion} with the migrations ${JSON.stringify(storedMigrations)} ${expected ? 'misses' : 'does not miss'} a migration to the next version`, () => {
        expect(isStoredMigrationPending(storedVersion, '10.0.0-beta.1', 'foo', storedMigrations)).toBe(expected);
      });
    }

    it('should not need the name of a migration to a version after the next one', () => {
      expect(isStoredMigrationPending('10.0.0-beta.0+unreleased', '10.0.0-beta.2', 'foo', ['foo'])).toBe(true);
    });
  });
});
