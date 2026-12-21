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
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { isRelationshipOnDisk } from './legacy-names.ts';

describe('isRelationshipOnDisk', () => {
  const entityConfigPath = join(mkdtempSync(join(tmpdir(), 'legacy-names-')), 'Order.json');
  writeFileSync(entityConfigPath, JSON.stringify({ relationships: [{ relationshipName: 'jobs', otherEntityName: 'Member' }] }));
  const onDisk = isRelationshipOnDisk(entityConfigPath);

  it('should find a relationship whose other entity the bootstrap wrote with a lower first letter', () => {
    expect(onDisk({ relationshipName: 'jobs', otherEntityName: 'member' })).toBe(true);
  });

  it('should not find a relationship added since', () => {
    expect(onDisk({ relationshipName: 'parents', otherEntityName: 'member' })).toBe(false);
  });

  it('should find no relationship of an entity without a file', () => {
    expect(
      isRelationshipOnDisk(join(tmpdir(), 'legacy-names-missing', 'Order.json'))({ relationshipName: 'jobs', otherEntityName: 'member' }),
    ).toBe(false);
  });
});
