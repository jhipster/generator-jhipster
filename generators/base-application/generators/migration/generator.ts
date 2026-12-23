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
import { existsSync } from 'node:fs';

import BaseApplicationGenerator from '../../index.ts';
import { hasLegacyBackReferenceNames, isRelationshipOnDisk, saveLegacyBackReferenceNames } from '../../internal/legacy-names.ts';
import { convertFieldBlobType } from '../../internal/types/field-types.ts';
import type { Entity as BaseApplicationEntity } from '../../types.ts';

type LegacyEntityConfig = Omit<BaseApplicationEntity, 'changelogDate'> & {
  changelogDate?: string;
  incrementalChangelog?: boolean;
  adminEntity?: boolean;
  entityAuthority?: string;
  javadoc?: string;
  databaseType?: string;
};

/**
 * Migrates the entity files of an application written by an older version to the current format, and saves them.
 *
 * The migrations live here, not in a bootstrap generator: the bootstrap generators are composed by other generators,
 * like the workspaces ones, to read an application without generating it, and must not change its files. This generator
 * runs only when the application is generated: the common generator depends on it.
 * It runs at the configuring priority, before the entities are configured, so every generator reads them migrated.
 */
export default class MigrationGenerator extends BaseApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      keepInitialUserEmails({ control }) {
        // Up to 10.0.0-beta.0 the emails of the default users were at localhost. An existing database refuses other ones: they are
        // in the checksum of its initial changelog. The option is stored, for the next generations to keep them too.
        if (control.isMigrationPending('initial-user-emails', '10.0.0-beta.1')) {
          (this.jhipsterConfig as { localhostUserEmails?: boolean }).localhostUserEmails ??= true;
        }
      },
      migrateEntities({ control }) {
        for (const entityName of this.getExistingEntityNames()) {
          const entityStorage = this.getEntityConfig(entityName)!;
          const entityConfig = entityStorage.createProxy() as LegacyEntityConfig;
          let changed = false;

          // Blob fields were stored as byte[] with their content.
          for (const field of entityConfig.fields ?? []) {
            if (field.fieldType === 'byte[]') {
              convertFieldBlobType(field);
              changed = true;
            }
          }

          if (entityConfig.changelogDate) {
            entityConfig.annotations = { ...entityConfig.annotations, changelogDate: entityConfig.changelogDate };
            delete entityConfig.changelogDate;
            changed = true;
          }
          // Older versions stored the creation of an entity in incremental mode as a flag.
          if (control.isJhipsterVersionLessThan('9.5.1') && 'incrementalChangelog' in entityConfig) {
            const { incrementalChangelog } = entityConfig;
            delete entityConfig.incrementalChangelog;
            const { changelogDate, ...otherAnnotations } = entityConfig.annotations ?? {};
            if (incrementalChangelog && changelogDate && !otherAnnotations.incrementalChangelogDate) {
              entityConfig.annotations = { ...otherAnnotations, incrementalChangelogDate: changelogDate };
            }
            changed = true;
          }
          // Up to the 10.0.0-beta.0 prerelease, an entity declaring no authority required an authenticated user only, which an
          // empty authority keeps: ROLE_USER is the default of the entities created since. The built-in entities keep theirs.
          // Only the versions before 10.0.0-beta.0 are migrated, as main generates that version too, with ROLE_USER, until the
          // next release: the entities of the prerelease get ROLE_USER. An entity added in this run, like by a jdl import, is in
          // memory only: the older version did not generate it.
          if (
            control.isJhipsterVersionLessThan('10.0.0-beta.0') &&
            !['User', 'UserManagement', 'Authority'].includes(entityName) &&
            existsSync(this.getEntityConfigPath(entityName)) &&
            !entityConfig.adminEntity &&
            !entityConfig.annotations?.adminEntity &&
            entityConfig.entityAuthority === undefined &&
            entityConfig.annotations?.entityAuthority === undefined
          ) {
            entityConfig.annotations = { ...entityConfig.annotations, entityAuthority: '' };
            changed = true;
          }

          // The documentation was stored as javadoc.
          for (const field of entityConfig.fields ?? []) {
            if (field.javadoc) {
              field.documentation ??= field.javadoc;
              delete field.javadoc;
              changed = true;
            }
            if (field.fieldTypeJavadoc) {
              field.fieldTypeDocumentation ??= field.fieldTypeJavadoc;
              delete field.fieldTypeJavadoc;
              changed = true;
            }
          }
          for (const relationship of entityConfig.relationships ?? []) {
            if (relationship.javadoc) {
              relationship.documentation = relationship.javadoc;
              delete relationship.javadoc;
              changed = true;
            }
          }
          if (entityConfig.javadoc) {
            entityConfig.documentation = entityConfig.javadoc;
            delete entityConfig.javadoc;
            changed = true;
          }

          // Older versions named the back reference of a relationship without a name after the entity, kept for the existing fields and columns.
          if (
            hasLegacyBackReferenceNames(control) &&
            saveLegacyBackReferenceNames(
              { name: entityName, relationships: entityConfig.relationships },
              entityConfig.databaseType ?? (this.jhipsterConfigWithDefaults as { databaseType?: string }).databaseType,
              isRelationshipOnDisk(this.getEntityConfigPath(entityName)),
            )
          ) {
            changed = true;
          }

          if (changed) {
            entityStorage.save();
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }
}
