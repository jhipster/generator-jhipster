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

import { existsSync, readFileSync } from 'node:fs';

import { lowerFirst } from '../../../lib/utils/string-utils.ts';
import { relationshipAddsBackReference } from '../support/relationship.ts';
import type { Relationship as BaseApplicationRelationship } from '../types.ts';

/**
 * The version from which a back reference without a name is named after its relationship, see `backReferenceName`.
 * A build of main records `9.5.1-snapshot`, which sorts below `9.5.1`, so its applications are not taken for older ones.
 */
const DERIVED_BACK_REFERENCE_NAME_VERSION = '9.5.1-snapshot';

/** Whether the application on the disk names the back references after the entity: written by a version older than 9.5.1. */
export const hasLegacyBackReferenceNames = (control: { isJhipsterVersionLessThan(version: string): boolean }): boolean =>
  control.isJhipsterVersionLessThan(DERIVED_BACK_REFERENCE_NAME_VERSION);

/**
 * Up to 9.4.0 the back reference of a relationship without `otherEntityRelationshipName` was named after the entity, `order`
 * for `Order{publisher} to Member`. Saves that name as the `backReferenceName` option of each such relationship of an
 * application written by such a version, so its fields and columns keep their names; the relationships added later get the
 * derived name. Two of them to the same entity stopped the generation, so they keep no name. Only the relationships
 * `generated` tells are saved, the ones the older version generated, not the ones added since. Returns whether it saved any.
 */
export const saveLegacyBackReferenceNames = (
  entity: { name: string; databaseType?: string; relationships?: BaseApplicationRelationship[] },
  databaseType = entity.databaseType,
  generated: (relationship: BaseApplicationRelationship) => boolean = () => true,
): boolean => {
  const legacyName = lowerFirst(entity.name);
  const relationships = (entity.relationships ?? []).filter(
    relationship =>
      generated(relationship) &&
      !relationship.otherEntityRelationshipName &&
      relationship.options?.backReferenceName === undefined &&
      // A built-in entity gets no back reference.
      !(relationship as { relationshipWithBuiltInEntity?: boolean }).relationshipWithBuiltInEntity &&
      relationshipAddsBackReference(relationship.relationshipType, databaseType),
  );
  const toSave = relationships.filter(
    relationship =>
      relationships.filter(other => other.otherEntityName === relationship.otherEntityName).length === 1 &&
      // The name is already saved for another relationship to that entity.
      !entity.relationships!.some(
        other => other.otherEntityName === relationship.otherEntityName && other.options?.backReferenceName === legacyName,
      ),
  );
  for (const relationship of toSave) {
    relationship.options = { ...relationship.options, backReferenceName: legacyName };
  }
  return toSave.length > 0;
};

/**
 * Whether a relationship is in the entity file on the disk, one the older version generated: a jdl imported in this run writes its
 * relationships in memory only.
 */
export const isRelationshipOnDisk = (
  entityConfigPath: string,
): ((relationship: { relationshipName: string; otherEntityName: string }) => boolean) => {
  const relationships: { relationshipName: string; otherEntityName: string }[] =
    existsSync(entityConfigPath) ? (JSON.parse(readFileSync(entityConfigPath, 'utf-8')).relationships ?? []) : [];
  return relationship =>
    relationships.some(
      // The bootstrap generator writes the other entity name with a lower first letter, which the file may not have.
      onDisk =>
        onDisk.relationshipName === relationship.relationshipName &&
        lowerFirst(onDisk.otherEntityName) === lowerFirst(relationship.otherEntityName),
    );
};
