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
import { asWriteFilesSection } from '../base-application/support/task-type-inference.ts';
import type { BaseChangelog } from '../base-entity-changes/types.ts';
import { SERVER_MAIN_RES_DIR } from '../generator-constants.ts';

import type { Application as TemplateData, Entity as LiquibaseEntity } from './types.ts';

/**
 * Whether a file of a changelog is written again: a changelog of the changelog objects is written once, the file the project
 * has kept, written back as it is (override false).
 */
const override = (ctx: { writeOnceChangelogs?: boolean; [key: string]: unknown }) => !ctx.writeOnceChangelogs;

export const addEntityFiles = asWriteFilesSection<TemplateData<LiquibaseEntity> & BaseChangelog<LiquibaseEntity>>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/added_entity.xml',
          renameTo: generator => `config/liquibase/changelog/${generator.changelogDate}_added_entity_${generator.entity.entityClass}.xml`,
        },
      ],
    },
    {
      condition: generator => generator.entity.anyRelationshipIsOwnerSide,
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/added_entity_constraints.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.changelogDate}_added_entity_constraints_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

export const updateEntityFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/updated_entity.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.databaseChangelog.changelogDate}_updated_entity_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

export const removeEntityFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/removed_entity.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.databaseChangelog.changelogDate}_removed_entity_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

export const updateConstraintsFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/updated_entity_constraints.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.databaseChangelog.changelogDate}_updated_entity_constraints_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

export const updateMigrateFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/changelog/updated_entity_migrate.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.databaseChangelog.changelogDate}_updated_entity_migrate_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

/** The name of the changelog each run of Liquibase starts with, which the sample data of the added columns asks for. */
export const RUN_START_CHANGELOG = '00000000000000_run_start';

export const runStartFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          file: 'config/liquibase/changelog/run_start.xml',
          renameTo: () => `config/liquibase/changelog/${RUN_START_CHANGELOG}.xml`,
        },
      ],
    },
  ],
});

export const migratedTextBlobLargeObjectsFiles = asWriteFilesSection<any>({
  dbChangelog: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          file: 'config/liquibase/changelog/migrated_text_blob_large_objects.xml',
          renameTo: generator =>
            `config/liquibase/changelog/${generator.changelogDate}_migrated_text_blob_large_objects_${generator.entity.entityClass}.xml`,
        },
      ],
    },
  ],
});

export const fakeFiles = asWriteFilesSection<any>({
  fakeData: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/fake-data/table_entity.csv',
          renameTo: generator => {
            if (!generator.incrementalChangelog) {
              return `config/liquibase/fake-data/${generator.entity.entityTableName}.csv`;
            }

            return `config/liquibase/fake-data/${generator.databaseChangelog.changelogDate}_entity_${generator.entity.entityTableName}.csv`;
          },
        },
      ],
    },
    {
      condition: generator => generator.entity.anyFieldHasImageContentType || generator.entity.anyFieldIsBlobDerived,
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/fake-data/blob/hipster.png',
          transform: false,
        },
      ],
    },
    {
      condition: generator => generator.entity.anyFieldHasTextContentType,
      path: SERVER_MAIN_RES_DIR,
      templates: [{ override, file: 'config/liquibase/fake-data/blob/hipster.txt' }],
    },
  ],
});

/** The rows of the join table of a relationship. */
export const fakeJoinTableFiles = asWriteFilesSection<any>({
  fakeData: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          override,
          file: 'config/liquibase/fake-data/join_table.csv',
          renameTo: ({ incrementalChangelog, databaseChangelog, relationship }) =>
            `config/liquibase/fake-data/${incrementalChangelog ? `${databaseChangelog.changelogDate}_` : ''}${relationship.joinTable.name}.csv`,
        },
      ],
    },
  ],
});
