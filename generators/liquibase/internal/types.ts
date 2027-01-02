/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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
import type { BaseChangelog } from '../../base-entity-changes/types.ts';
import type { Entity as LiquibaseEntity, LiquibaseChangelogSection } from '../types.ts';

/** A foreign key, by the table it is of. */
export type LiquibaseForeignKey = { tableName: string; constraintName: string };

/** A changelog of an entity the liquibase generator writes. */
export type LiquibaseDatabaseChangelog = BaseChangelog<LiquibaseEntity> & {
  /** A changelog removing its entity, the entity at its previous state: its table and its join tables dropped. */
  removedEntity?: boolean;
  /** Of a changelog removing its entity, the foreign keys to its table of the tables dropped after it, dropped first. */
  foreignKeysToDrop?: LiquibaseForeignKey[];
  writeContext?: NonNullable<BaseChangelog<LiquibaseEntity>['writeContext']> & {
    /** Whether the changelog is written once, the files the project has kept (see LiquibaseEntityChanges). */
    writeOnceChangelogs?: boolean;
  };
};

/** A change of an entity the liquibase generator writes the changelogs of, with the files they write once prepared. */
export type LiquibaseEntityChange = LiquibaseDatabaseChangelog & {
  /** The files the changelogs of the change write, by the section of master.xml they are added to. */
  liquibaseFiles?: LiquibaseChangelogSection[];
};

/** What the generator of the mode of the changelogs gives the liquibase generator. */
export type LiquibaseEntityChanges = {
  /** The changes of the entities to write the changelogs of. */
  entityChanges: LiquibaseEntityChange[];
  /**
   * Whether the changelogs of the project are incremental: master.xml and the initial schema kept, a changelog of each
   * change with its own fake data.
   */
  incremental: boolean;
  /**
   * Whether a changelog is written once: every file of the changelogs given declared at each generation, the one the
   * project has kept, written back as it is (override false).
   */
  writeOnce?: boolean;
};
