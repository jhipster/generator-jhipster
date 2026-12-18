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
import { basename, resolve } from 'node:path';

import { createReproducibleTimestamp } from '../../../base-application/support/faker.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, runResult } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  it('bootstrap migration', async () => {
    await helpers
      .runJHipster('jhipster:bootstrap-workspaces')
      .prepareEnvironment()
      .withMockedGenerators(['jhipster:base-workspaces:bootstrap']);
    expect(runResult.getComposedGenerators()).toContain('jhipster:base-workspaces:bootstrap');
  });

  describe('creation timestamp of the deployment', () => {
    const creationTimestampOf = async (options: Record<string, any>, config: Record<string, any> = {}) => {
      await helpers
        .runJHipster(generator)
        .withYoRcConfig('generator-jhipster', { deploymentType: 'kubernetes', appsFolders: [], ...config })
        .withOptions({ reproducible: false, ...options } as any);
      return (runResult.fs.readJSON(`${runResult.cwd}/.yo-rc.json`) as any)['generator-jhipster'].creationTimestamp;
    };

    it('should not be stored without reproducibleSecrets', async () => {
      expect(await creationTimestampOf({})).toBeUndefined();
    });

    it('should be the current time with reproducibleSecrets', async () => {
      const start = Date.now();
      const creationTimestamp = await creationTimestampOf({ reproducibleSecrets: true });
      expect(creationTimestamp).toBeGreaterThanOrEqual(start);
      expect(creationTimestamp).toBeLessThanOrEqual(Date.now());
    });

    it('should be the same for the same deployment type with a reproducible generation', async () => {
      const options = { reproducibleSecrets: true, reproducible: true };
      const creationTimestamp = await creationTimestampOf(options);
      expect(creationTimestamp).toBe(await createReproducibleTimestamp('kubernetes'));
      expect(await creationTimestampOf(options, { deploymentType: 'docker-compose' })).not.toBe(creationTimestamp);
    });

    it('should keep the one of the deployment', async () => {
      const config = { creationTimestamp: 1577836800000 };
      expect(await creationTimestampOf({ reproducibleSecrets: true, reproducible: true }, config)).toBe(1577836800000);
    });
  });
});
