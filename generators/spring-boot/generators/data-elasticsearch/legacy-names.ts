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

import { lowerFirst, pluralize } from '../../../../lib/utils/string-utils.ts';
import { pluralOf } from '../../../base-application/internal/property-names.ts';
import type { Relationship as BaseApplicationRelationship } from '../../../base-application/types.ts';

const COLLECTION_RELATIONSHIPS = new Set(['many-to-many', 'one-to-many']);

/**
 * Whether a relationship is indexed in the Elasticsearch document rather than marked `@Transient`.
 * Matches `ownerSide || reactive`, deriving `ownerSide` from the stored configuration the same way
 * as `base-application` bootstrap when it has not been prepared yet.
 */
export const isElasticsearchRelationshipIndexed = (
  relationship: { ownerSide?: boolean; relationshipType?: string; relationshipSide?: string },
  reactive = false,
): boolean =>
  reactive ||
  (relationship.ownerSide ??
    (relationship.relationshipType === 'many-to-one' ||
      (relationship.relationshipType !== 'one-to-many' && relationship.relationshipSide === 'left')));

/**
 * From 9.0.0 up to 10.0.0-beta.0 a collection named in the plural had a second plural ending, `jobses` for `jobs`. Saves that name as the
 * `elasticsearchFieldName` option of each indexed collection relationship of an Elasticsearch-backed entity written by such a
 * version, so existing Elasticsearch indexes remain readable. Only the relationships `generated` tells are saved, the ones the
 * older version generated. Returns whether it saved any.
 */
export const saveLegacyElasticsearchFieldNames = (
  relationships: BaseApplicationRelationship[],
  generated: (relationship: BaseApplicationRelationship) => boolean = () => true,
  { reactive = false }: { reactive?: boolean } = {},
): boolean => {
  let saved = false;
  for (const relationship of relationships) {
    if (
      !COLLECTION_RELATIONSHIPS.has(relationship.relationshipType) ||
      !isElasticsearchRelationshipIndexed(relationship, reactive) ||
      relationship.options?.elasticsearchFieldName !== undefined ||
      (relationship as { elasticsearchFieldName?: string }).elasticsearchFieldName !== undefined ||
      !generated(relationship)
    ) {
      continue;
    }
    const relationshipFieldName = lowerFirst(relationship.relationshipName);
    const legacyName = pluralize(relationshipFieldName, { force: true });
    if (legacyName !== pluralOf(relationshipFieldName)) {
      relationship.options = { ...relationship.options, elasticsearchFieldName: legacyName };
      saved = true;
    }
  }
  return saved;
};
