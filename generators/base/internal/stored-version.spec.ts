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

import { execaSync } from 'execa';

import { getStoredJHipsterVersion, isStoredVersionLessThan } from './stored-version.ts';

describe('generator - base - stored version', () => {
  describe('getStoredJHipsterVersion', () => {
    const storedVersionOf = (prepare: (packageRoot: string) => void, version: string | undefined = '10.0.0-beta.0') => {
      const packageRoot = mkdtempSync(join(tmpdir(), 'jhipster-stored-version-'));
      try {
        prepare(packageRoot);
        return getStoredJHipsterVersion(version, packageRoot);
      } finally {
        rmSync(packageRoot, { recursive: true });
      }
    };

    it('should keep the version of an installed package', () => {
      expect(storedVersionOf(() => {})).toBe('10.0.0-beta.0');
    });

    it('should mark the version of a checkout with the date of its last commit in UTC', () => {
      const version = storedVersionOf(packageRoot => {
        const git = (...args: string[]) =>
          execaSync('git', ['-c', 'user.name=foo', '-c', 'user.email=foo@example.com', '-c', 'commit.gpgsign=false', ...args], {
            cwd: packageRoot,
            env: { GIT_AUTHOR_DATE: '2020-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-12-17T23:30:05-03:00' },
          });
        git('init');
        git('commit', '--allow-empty', '--no-verify', '-m', 'foo');
      });
      expect(version).toBe('10.0.0-beta.0+git.20261218023005');
    });

    it('should mark the version of a checkout without a commit to read', () => {
      expect(storedVersionOf(packageRoot => mkdirSync(join(packageRoot, '.git')))).toBe('10.0.0-beta.0+git');
    });

    it('should keep a single build in a version that already has one', () => {
      expect(storedVersionOf(packageRoot => mkdirSync(join(packageRoot, '.git')), '10.0.0-beta.0+acme.1')).toBe('10.0.0-beta.0+git.acme.1');
    });

    it('should keep the build of the version of an installed package', () => {
      expect(storedVersionOf(() => {}, '10.0.0-beta.0+acme.1')).toBe('10.0.0-beta.0+acme.1');
    });

    it('should mark the version of a worktree, whose .git is a file', () => {
      expect(storedVersionOf(packageRoot => writeFileSync(join(packageRoot, '.git'), 'gitdir: foo'))).toBe('10.0.0-beta.0+git');
    });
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
      // Another build is no checkout.
      ['9.5.0+foo', '9.5.1', true],
    ] as const) {
      it(`should tell ${storedVersion} is ${expected ? '' : 'not '}less than ${version}`, () => {
        expect(isStoredVersionLessThan(storedVersion, version)).toBe(expected);
      });
    }

    for (const [storedVersion, expected] of [
      ['10.0.0-beta.0+git.20261217174918', true],
      ['10.0.0-beta.0+git.20261217174919', false],
      ['10.0.0-beta.0+git.20261218000000', false],
      ['10.0.0-beta.0+git', false],
      // The build of the version of the package follows the one of the checkout, and is no date.
      ['10.0.0-beta.0+git.20261217174918.acme.1', true],
      ['10.0.0-beta.0+git.20261217174919.acme.1', false],
      ['10.0.0-beta.0+git.1', false],
      ['10.0.0-beta.0+git.acme.1', false],
      ['10.0.0-beta.0', true],
      ['10.0.0-beta.1+git.20261201000000', false],
    ] as const) {
      it(`should tell ${storedVersion} is ${expected ? '' : 'not '}before a migration merged later than its version`, () => {
        expect(isStoredVersionLessThan(storedVersion, '10.0.0-beta.1', '2026-12-17T14:49:19-03:00')).toBe(expected);
      });
    }

    it('should not need the date of a migration to a version after the next one', () => {
      expect(isStoredVersionLessThan('10.0.0-beta.0+git.20261218000000', '10.0.0-beta.2', '2026-12-17T17:49:19Z')).toBe(true);
    });
  });
});
