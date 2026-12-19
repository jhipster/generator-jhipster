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

import { databaseTypes } from '../../../lib/jhipster/index.ts';
import { lowerFirst, pluralize } from '../../../lib/utils/string-utils.ts';
import type { NextVersionMigration } from '../../base/internal/stored-version.ts';
import { pluralOf } from '../../base-application/internal/property-names.ts';
import type { Relationship as BaseApplicationRelationship } from '../../base-application/types.ts';

const { MONGODB, COUCHBASE } = databaseTypes;

/**
 * Whether the application on the disk names a collection in the plural with a second plural ending, `jobses` for `jobs`: written by
 * a version from 9.0.0, which forced the plural ending, up to 10.0.0-beta.0.
 */
export const hasLegacyPluralNames = (control: {
  isJhipsterVersionLessThan(version: string): boolean;
  isMigrationPending(migration: NextVersionMigration, version: string): boolean;
}): boolean => control.isMigrationPending('plural-names', '10.0.0-beta.1') && !control.isJhipsterVersionLessThan('9.0.0');

/** The relationships a document database stores in a field with their plural name: MongoDB stores a one-to-many with its own name. */
const RELATIONSHIPS_STORED_IN_PLURAL: Record<string, string[]> = {
  [COUCHBASE]: ['many-to-many', 'one-to-many'],
  [MONGODB]: ['many-to-many'],
};

/**
 * From 9.0.0 up to 10.0.0-beta.0 a collection named in the plural had a second plural ending, `jobses` for `jobs`. Saves that name as the
 * `columnName` option of each such relationship of an application written by such a version, so a document database
 * reads the documents already stored.
 *
 * It belongs to the Java generators: the document databases of a Java backend name the stored field after the Java property, which
 * had that second ending. It is exported so that the Java backends of the blueprints, like Micronaut and Quarkus, whose persistence
 * named the field the same way, can save the names of their applications too, in the configuring of each entity, before the
 * relationships are prepared. A relational database and Neo4j name theirs after the relationship, not its plural. Only
 * the relationships `generated` tells are saved, the ones the older version generated. Returns whether it saved any.
 */
export const saveLegacyColumnNames = (
  relationships: BaseApplicationRelationship[],
  databaseType: string | undefined,
  generated: (relationship: BaseApplicationRelationship) => boolean = () => true,
): boolean => {
  const storedInPlural = RELATIONSHIPS_STORED_IN_PLURAL[databaseType!] ?? [];
  let saved = false;
  for (const relationship of relationships) {
    if (
      !storedInPlural.includes(relationship.relationshipType) ||
      relationship.options?.columnName !== undefined ||
      !generated(relationship)
    ) {
      continue;
    }
    const relationshipFieldName = lowerFirst(relationship.relationshipName);
    const legacyName = pluralize(relationshipFieldName, { force: true });
    if (legacyName !== pluralOf(relationshipFieldName)) {
      relationship.options = { ...relationship.options, columnName: legacyName };
      saved = true;
    }
  }
  return saved;
};
