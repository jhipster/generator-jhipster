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
import type { EntitySample } from '../../support/entity-samples.ts';
import type { DatabaseEntity, DatabaseField, DatabaseRelationship } from '../database-bootstrap/types.d.ts';

export interface DatabaseFakeDataRelationship extends DatabaseRelationship {
  /**
   * For each fake data row of the entity, the index of the fake data row of the other entity it references: the same row, or
   * a random one when the other entity has fewer rows and the relationship is not unique. A relationship that keeps a
   * reference in the entity only, neither a collection nor its inverse side.
   */
  databaseFakeDataRows?: number[];
  /**
   * For each fake data row of the entity, the index of the fake data row of the other entity a required many-to-many
   * relationship joins it to: a row of the join table for each one. The owner side of the relationship only.
   */
  databaseFakeDataJoinRows?: number[];
}

export interface DatabaseFakeDataEntity<
  F extends DatabaseField = DatabaseField,
  R extends DatabaseFakeDataRelationship = DatabaseFakeDataRelationship,
> extends DatabaseEntity<F, R> {
  /**
   * The fake data rows of the entity, the value of each persisted field by its name, serializable to JSON: each consumer
   * writes them in its own format, like formatEntitySample does. A numeric id is the number of the row, and a derived field
   * the value of the same row of its entity. None for an entity without backend nor for a built-in entity, the built-in user
   * aside.
   */
  databaseFakeData?: EntitySample[];
  /**
   * The rows of databaseFakeData to load, the ones the table has: fewer when a required unique relationship has fewer rows to
   * reference, and none when the entity has no changelog, skips the fake data or requires an entity without rows.
   */
  databaseFakeDataCount?: number;
}
