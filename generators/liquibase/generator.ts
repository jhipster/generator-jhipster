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

import type { EntityAll } from '../../lib/types/application-all.d.ts';
import { mutateData, mutateDefaults } from '../../lib/utils/object.ts';
import { escape } from '../../lib/utils/string-utils.ts';
import {
  mutateRelationship as mutateBaseApplicationRelationship,
  mutateRelationshipWithEntity as mutateBaseApplicationRelationshipWithEntity,
} from '../base-application/entity.ts';
import { getJdbcUrl } from '../base-application/generators/database-bootstrap/support/database-url.ts';
import {
  getFKConstraintName,
  getUXConstraintName,
  prepareEntityForDatabase,
} from '../base-application/generators/database-bootstrap/support/index.ts';
import type DatabaseFakeDataGenerator from '../base-application/generators/database-fake-data/generator.ts';
import { DEFAULT_FAKE_DATA_ROWS } from '../base-application/generators/database-fake-data/generator.ts';
import BaseApplicationGenerator from '../base-application/index.ts';
import {
  formatEntitySample,
  prepareCommonFieldForTemplates,
  prepareEntity,
  prepareEntityPrimaryKeyForTemplates,
  prepareRelationship,
} from '../base-application/support/index.ts';
import type { BaseChangelogData } from '../base-entity-changes/types.ts';
import { mutateField as commonMutateField } from '../common/entity.ts';
import type { Field as CommonField } from '../common/types.ts';
import { prepareEntity as prepareEntityForServer } from '../java/support/index.ts';
import type { MavenProperty } from '../java-simple-application/generators/maven/types.ts';
import { prepareField as prepareServerFieldForTemplates } from '../server/support/index.ts';
import type { Entity as ServerEntity } from '../server/types.ts';
import type { Application as SpringDataRelationalApplication } from '../spring-boot/generators/data-relational/types.ts';

import {
  RUN_START_CHANGELOG,
  addEntityFiles,
  fakeFiles,
  fakeJoinTableFiles,
  migratedTextBlobLargeObjectsFiles,
  removeEntityFiles,
  runStartFiles,
  updateConstraintsFiles,
  updateEntityFiles,
  updateMigrateFiles,
} from './changelog-files.ts';
import { liquibaseFiles } from './files.ts';
import { CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY } from './internal/constants.ts';
import {
  addFirstLiquibaseChangelogCallback,
  addLiquibaseChangelogCallback,
  addLiquibaseConstraintsChangelogCallback,
  addLiquibaseIncrementalChangelogCallback,
} from './internal/needles.ts';
import { checkAndReturnRelationshipOnValue } from './internal/relationship-on-handler-options.ts';
import type { LiquibaseDatabaseChangelog, LiquibaseEntityChange, LiquibaseEntityChanges } from './internal/types.ts';
import {
  formatAsSqlLiteral,
  liquibaseComment,
  postPrepareEntity,
  prepareField as prepareFieldForLiquibase,
  prepareRelationshipForLiquibase,
} from './support/index.ts';
import mavenPlugin from './support/maven-plugin.ts';
import type {
  Application as LiquibaseApplication,
  Config as LiquibaseConfig,
  Entity as LiquibaseEntity,
  Field as LiquibaseField,
  LiquibaseChangelogSection,
  Options as LiquibaseOptions,
  Relationship as LiquibaseRelationship,
  Source as LiquibaseSource,
} from './types.ts';

/** The columns of the TextBlob fields of an entity. */
const textBlobColumns = (entity: LiquibaseEntity): string[] =>
  entity.fields.filter(field => !field.transient && field.fieldTypeBytes && field.blobContentTypeText).map(field => field.columnName!);

export default class LiquibaseGenerator extends BaseApplicationGenerator<
  LiquibaseEntity,
  LiquibaseApplication<LiquibaseEntity>,
  LiquibaseConfig,
  LiquibaseOptions,
  LiquibaseSource
> {
  #masterXml?: string;
  #fakeDataGenerator?: DatabaseFakeDataGenerator;
  #numberOfRows?: number;
  databaseChangelogs: LiquibaseDatabaseChangelog[] = [];
  injectBuildTool = true;
  injectLogs = true;

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('java');
    await this.dependsOnBootstrap('server');
    // An existing database refuses changes in the data of its initial changelog, like other emails of the initial users.
    await this.dependsOnJHipster('jhipster:base-application:migration');
    // The fake data rows the changelogs load.
    this.#fakeDataGenerator = await this.dependsOnJHipster('jhipster:base-application:database-fake-data');
    if (this.#numberOfRows !== undefined) {
      this.#fakeDataGenerator.numberOfRows = this.#numberOfRows;
    }
    // The changes of the entities, whose changelogs this generator writes, from the entity files or the changelog objects.
    await this.dependsOnJHipster(
      this.jhipsterConfigWithDefaults.liquibaseChangelogs === 'objects' ?
        'jhipster:liquibase:changelog-objects'
      : 'jhipster:liquibase:entity-changes',
    );
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      checkDatabaseCompatibility({ application }) {
        if (!application.databaseTypeSql && !application.databaseTypeNeo4j && !application.databaseTypeCassandra) {
          throw new Error(`Database type ${application.databaseType} is not supported`);
        }
      },
      preparing({ applicationDefaults }) {
        applicationDefaults({
          liquibaseDefaultSchemaName: '',
          // Generate h2 properties at master.xml for blueprints that uses h2 for tests or others purposes.
          liquibaseAddH2Properties: data => data.devDatabaseTypeH2Any,
          prodLiquibaseUrl: data => {
            if (data.databaseTypeNeo4j) {
              return 'jdbc:neo4j:bolt://localhost:7687';
            }
            if (data.databaseTypeCassandra) {
              return `jdbc:cassandra://localhost:9042/${data.cassandraKeyspaceName}?compliancemode=Liquibase&requesttimeout=20000&localdatacenter=datacenter1`;
            }
            return getJdbcUrl(data.prodDatabaseType, {
              databaseName: data.prodDatabaseName,
              hostname: 'localhost',
              skipExtraOptions: true,
            });
          },
          devLiquibaseUrl: data => {
            if (!data.devDatabaseTypeH2Any) {
              return data.prodLiquibaseUrl;
            }
            return getJdbcUrl(data.devDatabaseType, {
              ...(data.devDatabaseTypeH2Memory ?
                {
                  protocolSuffix: 'h2:tcp://',
                  localDirectory: 'localhost:18080/mem:',
                }
              : {
                  // eslint-disable-next-line no-template-curly-in-string
                  buildDirectory: data.buildToolGradle ? `./${data.temporaryDir}` : '${project.build.directory}/',
                }),
              databaseName: data.devDatabaseName,
              skipExtraOptions: true,
            });
          },
        });
      },
      addNeedles({ source, application }) {
        source.addLiquibaseChangelog = changelog =>
          this.editFile(`${application.srcMainResources}config/liquibase/master.xml`, addLiquibaseChangelogCallback(changelog));
        source.addLiquibaseIncrementalChangelog = changelog =>
          this.editFile(`${application.srcMainResources}config/liquibase/master.xml`, addLiquibaseIncrementalChangelogCallback(changelog));
        source.addLiquibaseConstraintsChangelog = changelog =>
          this.editFile(`${application.srcMainResources}config/liquibase/master.xml`, addLiquibaseConstraintsChangelogCallback(changelog));
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get configuringEachEntity() {
    return this.asConfiguringEachEntityTaskGroup({
      migrateIncrementalChangelogDate({ control, entityName, entityConfig }) {
        // An entity created in incremental mode by JHipster 7, without the flag: its changelog is in the incremental section.
        const { changelogDate, ...annotations } = entityConfig.annotations ?? {};
        if (!changelogDate || !control.isJhipsterVersionLessThan('9.5.1')) return;
        this.#masterXml ??= this.readDestination('src/main/resources/config/liquibase/master.xml', { defaults: '' });
        const incrementalSection = this.#masterXml.split('jhipster-needle-liquibase-add-constraints-changelog')[1] ?? '';
        if (incrementalSection.includes(`/${changelogDate}_added_entity_${entityName}.xml"`)) {
          entityConfig.annotations = { ...annotations, incrementalChangelogDate: changelogDate };
        }
      },
      migrateTextBlobLargeObjects({ control, entityConfig }) {
        // JHipster 8.0.0 to 9.4.0 saved a TextBlob field on PostgreSQL as a large object, its OID in the text column.
        const annotations = entityConfig.annotations ?? {};
        if (annotations.textBlobLargeObjectsChangelogDate || !control.isMigrationPending('text-blob-large-objects', '10.0.0-beta.1'))
          return;
        if (control.isJhipsterVersionLessThan('8.0.0')) return;
        const { databaseType, prodDatabaseType, reactive } = this.jhipsterConfigWithDefaults as {
          databaseType?: string;
          prodDatabaseType?: string;
          reactive?: boolean;
        };
        if (databaseType !== 'sql' || prodDatabaseType !== 'postgresql' || reactive) return;
        const hasTextBlobField = (entityConfig.fields ?? []).some(
          field => field.fieldType === 'TextBlob' || (field.fieldType === 'byte[]' && field.fieldTypeBlobContent === 'text'),
        );
        if (hasTextBlobField) {
          entityConfig.annotations = { ...annotations, textBlobLargeObjectsChangelogDate: this.nextTimestamp() };
        }
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
    return this.configuringEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareEntityField({ application, field }) {
        if (!field.transient) {
          prepareFieldForLiquibase(application, field);
        }
      },
      validateConsistencyOfField({ entity, field }) {
        if (field.columnRequired && field.liquibaseDefaultValueAttributeValue) {
          this.handleCheckFailure(
            `The field ${field.fieldName} in entity ${entity.name} has both columnRequired and a defaultValue, this can lead to unexpected behaviors.`,
          );
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareEntityRelationship({ application, entity, relationship }) {
        prepareRelationshipForLiquibase({ application, entity, relationship });
        this.#prepareConstraintNames(application, entity, relationship);
        relationship.onDelete = checkAndReturnRelationshipOnValue(relationship.onDelete, this);
        relationship.onUpdate = checkAndReturnRelationshipOnValue(relationship.onUpdate, this);
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      postPrepareEntity,
      prepareLiquibaseFakeData({ entity }) {
        // The rows of the database fake data, written as the values of a CSV once drawn, from this priority on.
        let liquibaseFakeData: LiquibaseEntity['liquibaseFakeData'] | undefined;
        Object.defineProperty(entity, 'liquibaseFakeData', {
          get: () => {
            if (!liquibaseFakeData && entity.databaseFakeData) {
              const fields = entity.fields.filter(field => !field.transient);
              liquibaseFakeData = entity.databaseFakeData.map(row => formatEntitySample(fields, row, 'csv'));
            }
            return liquibaseFakeData;
          },
          set: (value: LiquibaseEntity['liquibaseFakeData']) => {
            liquibaseFakeData = value;
          },
          enumerable: true,
          configurable: true,
        });
        Object.defineProperty(entity, 'fakeDataCount', { get: () => entity.databaseFakeDataCount, enumerable: true, configurable: true });
      },
      planTextBlobLargeObjectsColumns({ entity, entityName }) {
        // Keep the columns of the run that planned the migration, so a later rename of a field leaves its changelog as it was written.
        const annotations = entity.annotations ?? {};
        if (!annotations.textBlobLargeObjectsChangelogDate || annotations.textBlobLargeObjectsColumns) return;
        const columns = textBlobColumns(entity);
        if (columns.length === 0) return;
        const textBlobLargeObjectsColumns = columns.join(',');
        const storage = this.getEntityConfig(entityName, true)!;
        storage.set('annotations', { ...(storage.get('annotations') as object), textBlobLargeObjectsColumns });
        entity.annotations = { ...annotations, textBlobLargeObjectsColumns };
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      prepareLiquibaseFakeDataReferences({ entities }) {
        // The id of the row of the other entity each row references, none past the rows the other entity loads.
        for (const entity of entities.filter(entity => entity.databaseFakeData)) {
          for (const relationship of entity.relationships.filter(relationship => relationship.databaseFakeDataRows)) {
            const { otherEntity } = relationship;
            const otherCount = otherEntity.databaseFakeDataCount ?? 0;
            relationship.liquibaseFakeDataReferences = relationship.databaseFakeDataRows!.map(row =>
              row < otherCount ? otherEntity.liquibaseFakeData[row][otherEntity.primaryKey!.name] : undefined,
            );
          }
          for (const relationship of entity.relationships.filter(({ joinTable }) => joinTable?.joinColumns.length === 1)) {
            const { otherEntity, databaseFakeDataJoinRows, joinTable } = relationship;
            if (!databaseFakeDataJoinRows || !otherEntity.databaseFakeDataCount || joinTable!.inverseJoinColumns.length > 1) continue;
            const rows = databaseFakeDataJoinRows
              .map((otherRow, row) => [row, otherRow])
              .filter(([, otherRow]) => otherRow < otherEntity.databaseFakeDataCount!);
            relationship.liquibaseFakeDataJoinRows = rows.map(([row, otherRow]) => [
              entity.liquibaseFakeData[row][entity.primaryKey!.name],
              otherEntity.liquibaseFakeData[otherRow][otherEntity.primaryKey!.name],
            ]);
            // The values as the tables have them: the ones of a CSV may be quoted.
            relationship.liquibaseFakeDataJoinedIds = [entity, otherEntity].map((joinedEntity, index) =>
              Array.from(new Set(rows.map(row => row[index])), row =>
                formatAsSqlLiteral(joinedEntity.databaseFakeData![row][joinedEntity.primaryKey!.name]),
              ),
            );
          }
        }
      },
      calculateChangelogs({ application }) {
        const { entityChanges } = this.#entityChanges;
        if (!application.databaseTypeSql || this.options.skipDbChangelog) {
          return;
        }

        for (const databaseChangelog of entityChanges) {
          if (!databaseChangelog.newEntity) {
            // Previous entities are not prepared using default jhipster priorities.
            // Prepare them.
            const entity = databaseChangelog.previousEntity!;
            // TODO fix types
            prepareEntity(entity, this);
            // The table an entity file does not declare, like the current entities: the join tables are named after it.
            prepareEntityForDatabase({ entity });
            // TODO fix types
            prepareEntityForServer(entity, application);
            if (!entity.embedded && !entity.primaryKey) {
              prepareEntityPrimaryKeyForTemplates.call(this, { entity: entity as unknown as EntityAll, application });
            }
            for (const field of entity.fields ?? []) {
              prepareCommonFieldForTemplates(entity, field, this);
              mutateData(field as unknown as CommonField, commonMutateField);
              prepareServerFieldForTemplates(application as any, entity as unknown as ServerEntity, field as any, this);
              prepareFieldForLiquibase(application, field);
            }
          }
        }

        for (const databaseChangelog of entityChanges) {
          if (!databaseChangelog.newEntity) {
            // Previous entities are not prepared using default jhipster priorities.
            // Prepare them.
            const entity = databaseChangelog.previousEntity!;
            for (const relationship of entity.relationships ?? []) {
              mutateData(relationship, mutateBaseApplicationRelationship, mutateBaseApplicationRelationshipWithEntity);
              prepareRelationship.call(this, entity, relationship, true);
              prepareRelationshipForLiquibase({ application, entity, relationship });
              // The constraints of a removed relationship are dropped from the table of the entity as it is now.
              this.#prepareConstraintNames(application, databaseChangelog.entity, relationship);
            }
            postPrepareEntity.call(this, { application, entity } as any);
          }
        }

        for (const databaseChangelog of entityChanges) {
          // A removal is written last, see below.
          if (databaseChangelog.removedEntity) continue;
          // An update recorded with its date is written whole: another changelog would have the same date, and so the same files.
          if (databaseChangelog.newEntity || databaseChangelog.changelogDate) {
            this.#addChangelogOf(databaseChangelog, {
              databaseChangelog: {
                ...databaseChangelog,
                changelogData: { ...databaseChangelog.changelogData! },
              },
              application,
            });
          } else if (databaseChangelog.addedFields.length > 0 || databaseChangelog.removedFields.length > 0) {
            this.#addChangelogOf(databaseChangelog, {
              databaseChangelog: {
                ...databaseChangelog,
                changelogData: { ...databaseChangelog.changelogData! },
                addedRelationships: [],
                removedRelationships: [],
                removedDefaultValueFields: [],
                addedDefaultValueFields: [],
                relationshipsToRecreateForeignKeysOnly: [],
              },
              application,
            });
          }
        }
        // Relationships needs to be added later to make sure every related field is already added.
        for (const databaseChangelog of entityChanges) {
          if (
            databaseChangelog.incremental &&
            !databaseChangelog.changelogDate &&
            (databaseChangelog.addedRelationships.length > 0 ||
              databaseChangelog.removedRelationships.length > 0 ||
              databaseChangelog.removedDefaultValueFields.length > 0 ||
              databaseChangelog.addedDefaultValueFields.length > 0)
          ) {
            this.#addChangelogOf(databaseChangelog, {
              databaseChangelog: {
                ...databaseChangelog,
                changelogData: { ...databaseChangelog.changelogData! },
                addedFields: [],
                removedFields: [],
              },
              application,
            });
          }
        }
        // The removals come last, master.xml following this order: the changelogs of the other entities drop their
        // relationships to a removed entity before its table is dropped.
        for (const databaseChangelog of entityChanges) {
          if (!databaseChangelog.removedEntity) continue;
          const removal = this.#prepareRemoval({ databaseChangelog, application });
          if (removal) {
            this.databaseChangelogs.push(removal);
            databaseChangelog.liquibaseFiles = this.#changelogFiles(removal);
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writing({ application }) {
        await this.writeFiles({
          sections: liquibaseFiles,
          context: {
            ...application,
            incrementalChangelog: this.#entityChanges.incremental,
          },
        });
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      writeChangelogs() {
        return Promise.all(this.databaseChangelogs.map(databaseChangelog => this.writeChangelog({ databaseChangelog })));
      },
      async writeRunStartChangelog({ application }) {
        if (!this.#requiresRunStart(application)) return;
        await this.writeFiles({ sections: runStartFiles, context: application });
        this.editFile(
          `${application.srcMainResources}config/liquibase/master.xml`,
          addFirstLiquibaseChangelogCallback({ changelogName: RUN_START_CHANGELOG }),
        );
      },
      async writeTextBlobLargeObjectsChangelogs({ application, entities }) {
        for (const entity of entities) {
          const changelog = this.#textBlobLargeObjectsChangelog(application, entity);
          if (!changelog) continue;
          await this.writeFiles({
            sections: migratedTextBlobLargeObjectsFiles,
            context: { ...application, entity, ...changelog },
          });
        }
      },
    });
  }

  get [BaseApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      customizeSpringLogs({ source }) {
        if (!this.injectLogs) return;
        source.addMainLog?.({ name: 'liquibase', level: 'WARN' });
        source.addMainLog?.({ name: 'LiquibaseSchemaResolver', level: 'INFO' });
        source.addTestLog?.({ name: 'liquibase', level: 'WARN' });
        source.addTestLog?.({ name: 'LiquibaseSchemaResolver', level: 'INFO' });
      },
      customizeMaven({ source, application }) {
        if (!application.buildToolMaven || !this.injectBuildTool) return;
        if (!application.javaDependencies) {
          throw new Error('Some application fields are mandatory');
        }

        const { javaDependencies } = application;
        const shouldAddProperty = (property: string, value: string) =>
          value && !source.hasJavaProperty?.(property) && application.javaManagedProperties[property] !== value;
        const checkProperty = (property: string) => {
          if (!source.hasJavaManagedProperty?.(property) && !source.hasJavaProperty?.(property)) {
            const message = `${property} is required by maven-liquibase-plugin, make sure to add it to your pom.xml`;
            if (this.skipConsistencyChecks) {
              this.log.warn(message);
            } else {
              throw new Error(message);
            }
          }
        };

        const {
          'jakarta-persistence': persistenceVersion,
          'jakarta-validation': validationVersion,
          h2: h2Version,
          liquibase: liquibaseVersion,
        } = javaDependencies;

        const relationalApplication = application as unknown as SpringDataRelationalApplication;
        const databaseTypeProfile = relationalApplication.devDatabaseTypeH2Any ? 'prod' : undefined;

        let liquibasePluginHibernateDialect;
        let liquibasePluginJdbcDriver;
        const mavenProperties: MavenProperty[] = [];
        if (relationalApplication.devDatabaseTypeH2Any) {
          // eslint-disable-next-line no-template-curly-in-string
          liquibasePluginHibernateDialect = '${liquibase-plugin.hibernate-dialect}';
          // eslint-disable-next-line no-template-curly-in-string
          liquibasePluginJdbcDriver = '${liquibase-plugin.driver}';
          if (shouldAddProperty('h2.version', h2Version)) {
            mavenProperties.push({ property: 'h2.version', value: h2Version });
          } else {
            checkProperty('h2.version');
          }
          mavenProperties.push(
            { property: 'liquibase-plugin.hibernate-dialect' },
            { property: 'liquibase-plugin.driver' },
            { inProfile: 'dev', property: 'liquibase-plugin.hibernate-dialect', value: relationalApplication.devHibernateDialect },
            { inProfile: 'prod', property: 'liquibase-plugin.hibernate-dialect', value: relationalApplication.prodHibernateDialect },
            { inProfile: 'dev', property: 'liquibase-plugin.driver', value: relationalApplication.devJdbcDriver },
            { inProfile: 'prod', property: 'liquibase-plugin.driver', value: relationalApplication.prodJdbcDriver },
          );
        } else {
          liquibasePluginHibernateDialect = relationalApplication.prodHibernateDialect;
          liquibasePluginJdbcDriver = relationalApplication.prodJdbcDriver;
        }

        if (shouldAddProperty('jakarta-validation.version', validationVersion)) {
          mavenProperties.push({ property: 'jakarta-validation.version', value: validationVersion });
        } else {
          checkProperty('jakarta-validation.version');
        }

        if (shouldAddProperty('jakarta-persistence.version', persistenceVersion)) {
          mavenProperties.push({ property: 'jakarta-persistence.version', value: persistenceVersion });
        } else {
          checkProperty('jakarta-persistence.version');
        }

        if (shouldAddProperty('liquibase.version', liquibaseVersion)) {
          mavenProperties.push({ property: 'liquibase.version', value: liquibaseVersion });
        } else {
          checkProperty('liquibase.version');
        }

        source.addMavenDefinition?.({
          properties: [
            ...mavenProperties,
            { inProfile: 'no-liquibase', property: 'profile.no-liquibase', value: ',no-liquibase' },
            { property: 'profile.no-liquibase' },
            { property: 'liquibase-plugin.url' },
            { property: 'liquibase-plugin.username' },
            { property: 'liquibase-plugin.password' },
            { inProfile: 'dev', property: 'liquibase-plugin.url', value: relationalApplication.devLiquibaseUrl },
            { inProfile: 'dev', property: 'liquibase-plugin.username', value: relationalApplication.devDatabaseUsername },
            { inProfile: 'dev', property: 'liquibase-plugin.password', value: relationalApplication.devDatabasePassword },
            { inProfile: 'prod', property: 'liquibase-plugin.url', value: relationalApplication.prodLiquibaseUrl },
            { inProfile: 'prod', property: 'liquibase-plugin.username', value: relationalApplication.prodDatabaseUsername },
            { inProfile: 'prod', property: 'liquibase-plugin.password', value: relationalApplication.prodDatabasePassword },
          ],
          pluginManagement: [
            {
              groupId: 'org.liquibase',
              artifactId: 'liquibase-maven-plugin',
              // eslint-disable-next-line no-template-curly-in-string
              version: '${liquibase.version}',
              additionalContent: mavenPlugin({
                backendTypeSpringBoot: application.backendTypeSpringBoot,
                hibernateNamingPhysicalStrategy: application.hibernateNamingPhysicalStrategy,
                hibernateNamingImplicitStrategy: application.hibernateNamingImplicitStrategy,
                packageName: application.packageName!,
                srcMainResources: application.srcMainResources,
                devDatabaseTypeH2Any: relationalApplication.devDatabaseTypeH2Any!,
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
                driver: liquibasePluginJdbcDriver!,
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
                hibernateDialect: liquibasePluginHibernateDialect!,
                defaultSchemaName: application.liquibaseDefaultSchemaName,
                addLiquibaseHibernate: application.databaseTypeSql && !application.reactive,
                // eslint-disable-next-line no-template-curly-in-string
                url: '${liquibase-plugin.url}',
                // eslint-disable-next-line no-template-curly-in-string
                username: '${liquibase-plugin.username}',
                // eslint-disable-next-line no-template-curly-in-string
                password: '${liquibase-plugin.password}',
              }),
            },
          ],
          dependencies: [
            {
              groupId: 'org.liquibase',
              artifactId: 'liquibase-core',
              // eslint-disable-next-line no-template-curly-in-string
              version: '${liquibase.version}',
            },
          ],
        });

        if (relationalApplication.prodDatabaseTypeMssql) {
          source.addMavenDependency?.({
            inProfile: databaseTypeProfile,
            groupId: 'org.liquibase.ext',
            artifactId: 'liquibase-mssql',
            // eslint-disable-next-line no-template-curly-in-string
            version: '${liquibase.version}',
          });
        }

        if (application.databaseTypeNeo4j) {
          source.addMavenDependency?.([
            {
              groupId: 'org.liquibase.ext',
              artifactId: 'liquibase-neo4j',
              // eslint-disable-next-line no-template-curly-in-string
              version: application.javaDependencies['liquibase-neo4j'] ?? '${liquibase.version}',
              // Exclude current neo4j driver and use the one provided by spring-data
              // See: https://github.com/jhipster/generator-jhipster/pull/24241
              additionalContent: `
              <exclusions>
                  <exclusion>
                      <groupId>org.neo4j.driver</groupId>
                      <artifactId>neo4j-java-driver</artifactId>
                  </exclusion>
                  <exclusion>
                      <groupId>org.slf4j</groupId>
                      <artifactId>*</artifactId>
                  </exclusion>
              </exclusions>`,
            },
          ]);
        }

        if (application.databaseTypeCassandra) {
          source.addMavenDependency?.({
            groupId: 'org.liquibase.ext',
            artifactId: 'liquibase-cassandra',
            // eslint-disable-next-line no-template-curly-in-string
            version: '${liquibase.version}',
          });
        }
      },
      injectGradle({ source, application }) {
        if (!application.buildToolGradle || !this.injectBuildTool) return;
        if (!application.javaDependencies) {
          throw new Error('Some application fields are mandatory');
        }

        const { liquibase: liquibaseVersion, 'gradle-liquibase': gradleLiquibaseVersion } = application.javaDependencies;
        if (liquibaseVersion) {
          source.addGradleProperty?.({ property: 'liquibaseVersion', value: liquibaseVersion });
        } else {
          this.log.warn('liquibaseVersion is required by gradle-liquibase-plugin, make sure to add it to your dependencies');
        }

        source.addGradleProperty?.({ property: 'liquibaseTaskPrefix', value: 'liquibase' });
        source.addGradleProperty?.({ property: 'liquibasePluginVersion', value: gradleLiquibaseVersion });

        source.applyFromGradle?.({ script: 'gradle/liquibase.gradle' });
        source.addGradlePlugin?.({ id: 'org.liquibase.gradle' });
        // eslint-disable-next-line no-template-curly-in-string
        source.addGradlePluginManagement?.({ id: 'org.liquibase.gradle', version: '${liquibasePluginVersion}' });

        if (application.databaseTypeSql && !application.reactive) {
          source.addGradleDependency?.(
            {
              scope: 'liquibaseRuntime',
              groupId: 'org.liquibase.ext',
              artifactId: 'liquibase-hibernate7',
              // eslint-disable-next-line no-template-curly-in-string
              version: liquibaseVersion ? '${liquibaseVersion}' : "${dependencyManagement.importedProperties['liquibase.version']}",
            },
            { gradleFile: 'gradle/liquibase.gradle' },
          );
        }
        if (application.databaseTypeNeo4j && application.javaDependencies['liquibase-neo4j']) {
          source.addGradleDependencyCatalogLibrary!({
            libraryName: 'liquibase-neo4j',
            module: 'org.liquibase.ext:liquibase-neo4j',
            version: application.javaDependencies['liquibase-neo4j'],
          });
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return this.asPostWritingEntitiesTaskGroup({
      postWriteChangelogs({ source }) {
        // The incremental section has the constraints of the new entities among their tables: the tables are added first, the
        // constraints added with each entity can reference any of them.
        for (const databaseChangelog of this.databaseChangelogs) {
          if (databaseChangelog.newEntity && databaseChangelog.incremental && !databaseChangelog.entity.skipServer) {
            const [tableFile] = this.#addedEntityFiles(databaseChangelog.entity, databaseChangelog);
            source.addLiquibaseChangelog!(tableFile);
          }
        }
        return Promise.all(
          this.databaseChangelogs.map(databaseChangelog => {
            const { entity } = databaseChangelog;
            // A changelog prepared for writing has its data.
            const changelogData = databaseChangelog.changelogData!;
            if (entity.skipServer) {
              return undefined;
            }

            if (databaseChangelog.removedEntity) {
              for (const { changelogName } of this.#changelogFiles(databaseChangelog)) {
                source.addLiquibaseIncrementalChangelog!({ changelogName });
              }
              return undefined;
            }
            if (databaseChangelog.newEntity) {
              return this._addLiquibaseFilesReferences({ entity, databaseChangelog, source });
            }
            if (changelogData.requiresUpdateChangelogs) {
              return this._addUpdateFilesReferences({ entity, databaseChangelog, changelogData, source });
            }
            return undefined;
          }),
        );
      },
      // After the changelogs of this run, which can rename a TextBlob column.
      postWriteTextBlobLargeObjectsChangelogs({ application, entities, source }) {
        for (const entity of entities) {
          const changelog = this.#textBlobLargeObjectsChangelog(application, entity);
          if (changelog) {
            source.addLiquibaseIncrementalChangelog!({
              changelogName: `${changelog.changelogDate}_migrated_text_blob_large_objects_${entity.entityClass}`,
            });
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }

  /** The changes of the entities the generator of the mode of the changelogs gives, none without it. */
  get #entityChanges(): LiquibaseEntityChanges {
    return this.getContextData<LiquibaseEntityChanges>(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, {
      factory: () => ({ entityChanges: [], incremental: false }),
    });
  }

  /** Prepares a changelog of a change of an entity to write, the files it writes recorded in the change. */
  #addChangelogOf(
    entityChange: LiquibaseEntityChange,
    prepare: { databaseChangelog: LiquibaseDatabaseChangelog; application: LiquibaseApplication<LiquibaseEntity> },
  ): void {
    const databaseChangelog = this.#prepareChangelog(prepare);
    if (!databaseChangelog) return;
    this.databaseChangelogs.push(databaseChangelog);
    entityChange.liquibaseFiles = [...(entityChange.liquibaseFiles ?? []), ...this.#changelogFiles(databaseChangelog)];
  }

  /** The changelog that moves the TextBlob fields of an entity out of PostgreSQL large objects, if it was planned for it. */
  #textBlobLargeObjectsChangelog(
    application: LiquibaseApplication<LiquibaseEntity>,
    entity: LiquibaseEntity,
  ): { changelogDate: string; textBlobColumns: string[] } | undefined {
    const changelogDate = entity.annotations?.textBlobLargeObjectsChangelogDate as string | undefined;
    if (!changelogDate || entity.skipServer || !application.prodDatabaseTypePostgresql || application.reactive) return undefined;
    const plannedColumns = entity.annotations?.textBlobLargeObjectsColumns as string | undefined;
    const columns = plannedColumns ? plannedColumns.split(',').filter(Boolean) : textBlobColumns(entity);
    return columns.length > 0 ? { changelogDate, textBlobColumns: columns } : undefined;
  }

  /** Whether a changelog, written now or before, asks what the current run of Liquibase executed (see RUN_START_CHANGELOG). */
  #requiresRunStart(application: LiquibaseApplication<LiquibaseEntity>): boolean {
    return (
      this.databaseChangelogs.some(
        ({ newEntity, entity, changelogData }) =>
          !newEntity &&
          !entity.skipServer &&
          changelogData?.requiresUpdateChangelogs &&
          !changelogData.skipFakeData &&
          changelogData.addedFieldsWithNewTableFakeData.length > 0,
      ) || this.existsDestination(`${application.srcMainResources}config/liquibase/changelog/${RUN_START_CHANGELOG}.xml`)
    );
  }

  /** The files a changelog prepared for writing writes, by the section of master.xml they are added to. */
  #changelogFiles(databaseChangelog: LiquibaseDatabaseChangelog): LiquibaseChangelogSection[] {
    const { entity } = databaseChangelog;
    const changelogData = databaseChangelog.changelogData!;
    if (entity.skipServer) return [];
    if (databaseChangelog.removedEntity) {
      return [{ changelogName: `${databaseChangelog.changelogDate}_removed_entity_${entity.entityClass}`, section: 'incremental' }];
    }
    if (databaseChangelog.newEntity) return this.#addedEntityFiles(entity, databaseChangelog);
    if (changelogData.requiresUpdateChangelogs) return this.#updatedEntityFiles(entity, databaseChangelog, changelogData);
    return [];
  }

  /**
   * Write files for new entities.
   */
  _writeLiquibaseFiles({ context: writeContext, changelogData }: { context: any; changelogData: BaseChangelogData<LiquibaseEntity> }) {
    const promises: any[] = [];
    const fakeDataJoinTableRelationships =
      changelogData.skipFakeData ? [] : changelogData.relationships.filter(relationship => relationship.liquibaseFakeDataJoinRows?.length);
    const context = {
      ...writeContext,
      skipFakeData: changelogData.skipFakeData,
      fields: changelogData.allFields,
      allFields: changelogData.allFields,
      relationships: changelogData.relationships,
      fakeDataJoinTableRelationships,
    };
    // Write initial liquibase files
    promises.push(this.writeFiles({ sections: addEntityFiles, context }));
    if (!changelogData.skipFakeData) {
      promises.push(this.writeFiles({ sections: fakeFiles, context }));
      for (const relationship of fakeDataJoinTableRelationships) {
        promises.push(this.writeFiles({ sections: fakeJoinTableFiles, context: { ...context, relationship } }));
      }
    }

    return Promise.all(promises);
  }

  /**
   * Write files for new entities.
   */
  _addLiquibaseFilesReferences({
    entity,
    databaseChangelog,
    source,
  }: {
    entity: LiquibaseEntity;
    databaseChangelog: LiquibaseDatabaseChangelog;
    source: LiquibaseSource;
  }) {
    for (const changelogFile of this.#addedEntityFiles(entity, databaseChangelog)) {
      source.addLiquibaseChangelog!(changelogFile);
    }
  }

  /** The files the changelogs of a new entity write, its table then its constraints, by the section of master.xml they are added to. */
  #addedEntityFiles(entity: LiquibaseEntity, databaseChangelog: LiquibaseDatabaseChangelog): LiquibaseChangelogSection[] {
    const { changelogDate, incremental } = databaseChangelog;
    return [
      { changelogName: `${changelogDate}_added_entity_${entity.entityClass}`, section: incremental ? 'incremental' : 'base' },
      ...(entity.anyRelationshipIsOwnerSide ?
        [
          {
            changelogName: `${changelogDate}_added_entity_constraints_${entity.entityClass}`,
            section: incremental ? ('incremental' as const) : ('constraints' as const),
          },
        ]
      : []),
    ];
  }

  /**
   * Write files for updated entities.
   */
  _writeUpdateFiles({ context: writeContext, changelogData }: { context: any; changelogData: BaseChangelogData<LiquibaseEntity> }) {
    const {
      addedFields,
      allFields,
      removedFields,
      addedRelationships,
      removedRelationships,
      hasFieldConstraint,
      requiredAddedColumnNames,
      addedFieldsWithExistingRowsFakeData,
      addedFieldsWithNewTableFakeData,
      addedRelationshipsWithFakeData,
      hasRelationshipConstraint,
      shouldWriteAnyRelationship,
      relationshipsToRecreateForeignKeysOnly,
      relationshipsToAddColumns,
      relationshipsToDropColumns,
      hasDefaultValueChange,
      removedDefaultValueFields,
      addedDefaultValueFields,
    } = changelogData;

    const context = {
      ...writeContext,
      skipFakeData: changelogData.skipFakeData,
      addedFields,
      removedFields,
      fields: addedFields,
      allFields,
      hasFieldConstraint,
      requiredAddedColumnNames,
      addedFieldsWithExistingRowsFakeData,
      addedFieldsWithNewTableFakeData,
      addedRelationshipsWithFakeData,
      addedRelationships,
      removedRelationships,
      relationships: addedRelationships,
      hasRelationshipConstraint,
      shouldWriteAnyRelationship,
      relationshipsToRecreateForeignKeysOnly,
      relationshipsToAddColumns,
      relationshipsToDropColumns,
      hasDefaultValueChange,
      removedDefaultValueFields,
      addedDefaultValueFields,
    };

    const promises: Promise<any>[] = [];
    if (this._isBasicEntityUpdate(changelogData)) {
      promises.push(this.writeFiles({ sections: updateEntityFiles, context }));
    }

    if (this._requiresWritingFakeData(changelogData)) {
      promises.push(this.writeFiles({ sections: fakeFiles, context }), this.writeFiles({ sections: updateMigrateFiles, context }));
    }

    if (this._requiresConstraintUpdates(changelogData)) {
      promises.push(this.writeFiles({ sections: updateConstraintsFiles, context }));
    }
    return Promise.all(promises);
  }

  private _requiresConstraintUpdates(changelogData: BaseChangelogData<LiquibaseEntity>) {
    return changelogData.hasFieldConstraint || changelogData.addedRelationships.length > 0 || changelogData.hasDefaultValueChange;
  }

  private _isBasicEntityUpdate(changelogData: BaseChangelogData<LiquibaseEntity>) {
    return changelogData.addedFields.length > 0 || changelogData.removedFields.length > 0 || changelogData.shouldWriteAnyRelationship;
  }

  private _requiresWritingFakeData(changelogData: BaseChangelogData<LiquibaseEntity>) {
    return !changelogData.skipFakeData && (changelogData.addedFields.length > 0 || changelogData.addedRelationshipsWithFakeData.length > 0);
  }

  /**
   * Write files for updated entities.
   */
  _addUpdateFilesReferences({
    entity,
    databaseChangelog,
    changelogData,
    source,
  }: {
    entity: LiquibaseEntity;
    databaseChangelog: LiquibaseDatabaseChangelog;
    changelogData: BaseChangelogData<LiquibaseEntity>;
    source: LiquibaseSource;
  }) {
    for (const { changelogName } of this.#updatedEntityFiles(entity, databaseChangelog, changelogData)) {
      source.addLiquibaseIncrementalChangelog!({ changelogName });
    }
  }

  /** The files the changelogs of an updated entity write, all in the incremental section of master.xml. */
  #updatedEntityFiles(
    entity: LiquibaseEntity,
    databaseChangelog: LiquibaseDatabaseChangelog,
    changelogData: BaseChangelogData<LiquibaseEntity>,
  ): LiquibaseChangelogSection[] {
    const prefix = `${databaseChangelog.changelogDate}_updated_entity`;
    return [
      ...(this._isBasicEntityUpdate(changelogData) ? [`${prefix}_${entity.entityClass}`] : []),
      ...(this._requiresWritingFakeData(changelogData) ? [`${prefix}_migrate_${entity.entityClass}`] : []),
      ...(this._requiresConstraintUpdates(changelogData) ? [`${prefix}_constraints_${entity.entityClass}`] : []),
    ].map(changelogName => ({ changelogName, section: 'incremental' as const }));
  }

  /**
   * @private
   * Format As Liquibase Remarks
   *
   * @param {string} text - text to format
   * @param {boolean} addRemarksTag - add remarks tag
   * @returns formatted liquibase remarks
   */
  /**
   * The names of the foreign key and unique constraints of a relationship written in the table of the entity, the ones too
   * long told. The unique constraint of a relationship that is the id is named only when it is added to an existing table.
   */
  #prepareConstraintNames(
    application: object,
    entity: LiquibaseEntity,
    relationship: LiquibaseRelationship & { otherEntity?: LiquibaseEntity },
    { idRelationship = false }: { idRelationship?: boolean } = {},
  ) {
    const { entityTableName } = entity;
    const { prodDatabaseType, skipCheckLengthOfIdentifier } = application as {
      prodDatabaseType: string;
      skipCheckLengthOfIdentifier?: boolean;
    };
    if (relationship.shouldWriteRelationship) {
      mutateDefaults(relationship, {
        liquibaseForeignKeyName: () =>
          this.getFKConstraintName(entityTableName, relationship.relationshipName, prodDatabaseType, false, skipCheckLengthOfIdentifier),
      });
    }
    if (
      relationship.unique &&
      relationship.relationshipType === 'one-to-one' &&
      Boolean(relationship.id) === idRelationship &&
      relationship.otherEntity?.primaryKey
    ) {
      const { fields, ownFields } = relationship.otherEntity.primaryKey;
      mutateDefaults(relationship, {
        liquibaseUniqueConstraintNames: () =>
          Object.fromEntries(
            [...new Set([...fields, ...(ownFields ?? [])])].map(idField => [
              idField.columnName,
              this.getUXConstraintName(
                entityTableName,
                `${relationship.columnName}_${idField.columnName}`,
                prodDatabaseType,
                false,
                skipCheckLengthOfIdentifier,
              ),
            ]),
          ),
      });
    }
  }

  /**
   * The fake data rows generated for each entity.
   * @deprecated set numberOfRows of the jhipster:base-application:database-fake-data generator, which prepares the rows.
   */
  get numberOfRows(): number {
    return this.#fakeDataGenerator?.numberOfRows ?? this.#numberOfRows ?? DEFAULT_FAKE_DATA_ROWS;
  }

  set numberOfRows(numberOfRows: number) {
    this.#numberOfRows = numberOfRows;
    if (this.#fakeDataGenerator) {
      this.#fakeDataGenerator.numberOfRows = numberOfRows;
    }
  }

  formatAsLiquibaseRemarks(text: string, addRemarksTag = false) {
    return liquibaseComment(text, addRemarksTag);
  }

  /**
   * @private
   * Create the fitting liquibase default value attribute for a field.
   * @param field
   * @param leadingWhitespace
   */
  createDefaultValueLiquibaseAttribute(field: LiquibaseField, leadingWhitespace = false) {
    if (field.liquibaseDefaultValueAttributeValue === undefined) {
      return '';
    }

    return `${leadingWhitespace ? ' ' : ''}${field.liquibaseDefaultValueAttributeName}="${escape(field.liquibaseDefaultValueAttributeValue)}"`;
  }

  #prepareChangelog({
    databaseChangelog,
    application,
  }: {
    databaseChangelog: LiquibaseDatabaseChangelog;
    application: LiquibaseApplication<LiquibaseEntity>;
  }) {
    if (!databaseChangelog.changelogDate) {
      databaseChangelog.changelogDate = this.nextTimestamp();
    }
    const { entity } = databaseChangelog;

    if (entity.skipServer) {
      return undefined;
    }

    const entityChanges = databaseChangelog.changelogData!;
    entityChanges.skipFakeData = application.skipFakeData || entity.skipFakeData;

    entityChanges.allFields = entity.fields.filter(field => !field.transient);

    if (databaseChangelog.newEntity) {
      entityChanges.fields = entityChanges.allFields;
    } else {
      // The rows to update are found by their primary key, which an embedded entity does not have.
      entityChanges.skipFakeData ||= !entity.primaryKey;
      entityChanges.addedFields = databaseChangelog.addedFields.filter(field => !field.transient);
      entityChanges.removedFields = databaseChangelog.removedFields.filter(field => !field.transient);
    }

    if (databaseChangelog.newEntity) {
      entityChanges.relationships = entity.relationships;
    } else {
      entityChanges.addedRelationships = databaseChangelog.addedRelationships;
      for (const relationship of entityChanges.addedRelationships) {
        this.#prepareConstraintNames(application, entity, relationship, { idRelationship: true });
      }
      entityChanges.removedRelationships = databaseChangelog.removedRelationships;
      entityChanges.relationshipsToRecreateForeignKeysOnly = databaseChangelog.relationshipsToRecreateForeignKeysOnly;
      entityChanges.removedDefaultValueFields = databaseChangelog.removedDefaultValueFields;
      entityChanges.addedDefaultValueFields = databaseChangelog.addedDefaultValueFields;
    }

    this.#prepareWriteContext({ databaseChangelog, application });

    if (databaseChangelog.newEntity) {
      return databaseChangelog;
    }

    entityChanges.requiresUpdateChangelogs =
      entityChanges.addedFields.length > 0 ||
      entityChanges.removedFields.length > 0 ||
      entityChanges.addedRelationships.some(relationship => relationship.shouldWriteRelationship || relationship.shouldWriteJoinTable) ||
      entityChanges.removedRelationships.some(relationship => relationship.shouldWriteRelationship || relationship.shouldWriteJoinTable) ||
      entityChanges.addedDefaultValueFields.length > 0 ||
      entityChanges.removedDefaultValueFields.length > 0;

    if (entityChanges.requiresUpdateChangelogs) {
      entityChanges.hasFieldConstraint = entityChanges.addedFields.some(
        field => field.unique || (field.columnRequired && !field.liquibaseDefaultValueAttributeValue),
      );
      // The required columns added without a default value: the existing rows have none, Liquibase stops at their constraints.
      entityChanges.requiredAddedColumnNames = entityChanges.addedFields
        .filter(field => field.columnRequired && !field.liquibaseDefaultValueAttributeValue)
        .map(field => field.columnName!);
      const { prodDatabaseTypeMssql } = application as unknown as SpringDataRelationalApplication;
      // The default value repeats in the existing rows, and so does the missing one, which SQL Server accepts only once.
      const requiresExistingRowsValue = (field: LiquibaseField) =>
        field.liquibaseDefaultValueAttributeValue ? field.unique : field.columnRequired || (field.unique && prodDatabaseTypeMssql);
      const addedFieldsWithFakeData = entityChanges.addedFields.filter(field => field.liquibaseGenerateFakeData);
      entityChanges.addedFieldsWithExistingRowsFakeData = addedFieldsWithFakeData.filter(requiresExistingRowsValue);
      entityChanges.addedFieldsWithNewTableFakeData = addedFieldsWithFakeData.filter(field => !requiresExistingRowsValue(field));
      entityChanges.addedRelationshipsWithFakeData = entityChanges.addedRelationships.filter(
        relationship => relationship.shouldWriteRelationship && relationship.liquibaseGenerateFakeData,
      );
      if (entityChanges.requiredAddedColumnNames.length > 0) {
        this.log.warn(
          `The required columns ${entityChanges.requiredAddedColumnNames.join(', ')} added to ${entity.entityTableName} have no value in its existing rows: fill them in a changelog before ${databaseChangelog.changelogDate}_updated_entity_constraints_${entity.entityClass}.xml, Liquibase stops at it otherwise.`,
        );
      }
      entityChanges.hasDefaultValueChange =
        entityChanges.addedDefaultValueFields.length > 0 || entityChanges.removedDefaultValueFields.length > 0;
      const writesColumns = (relationship: LiquibaseEntity['relationships'][number]) =>
        Boolean(relationship.shouldWriteRelationship) && !entityChanges.relationshipsToRecreateForeignKeysOnly.includes(relationship);
      entityChanges.relationshipsToAddColumns = entityChanges.addedRelationships.filter(writesColumns);
      entityChanges.relationshipsToDropColumns = entityChanges.removedRelationships.filter(writesColumns);
      // Only a relationship with a column in the table of the entity has them: the columns of a join table are required by its creation.
      entityChanges.hasRelationshipConstraint =
        entityChanges.relationshipsToAddColumns.some(relationship => relationship.unique) ||
        entityChanges.addedRelationships.some(relationship => relationship.shouldWriteRelationship && !relationship.nullable);
      entityChanges.shouldWriteAnyRelationship =
        entityChanges.addedRelationships.some(relationship => relationship.shouldWriteRelationship || relationship.shouldWriteJoinTable) ||
        entityChanges.removedRelationships.some(relationship => relationship.shouldWriteRelationship || relationship.shouldWriteJoinTable);
    }

    return databaseChangelog;
  }

  /** A changelog removing its entity, the entity at its previous state, which drops its table: no fake data. */
  #prepareRemoval({
    databaseChangelog,
    application,
  }: {
    databaseChangelog: LiquibaseDatabaseChangelog;
    application: LiquibaseApplication<LiquibaseEntity>;
  }) {
    if (databaseChangelog.entity.skipServer) {
      return undefined;
    }
    const prepared = { ...databaseChangelog, changelogData: { ...databaseChangelog.changelogData! } };
    this.#prepareWriteContext({ databaseChangelog: prepared, application });
    return prepared;
  }

  /** The context the templates of a changelog are written with. */
  #prepareWriteContext({
    databaseChangelog,
    application,
  }: {
    databaseChangelog: LiquibaseDatabaseChangelog;
    application: LiquibaseApplication<LiquibaseEntity>;
  }) {
    const { entity } = databaseChangelog;
    const { authenticationType, jhiPrefix } = entity as any;
    const { prodDatabaseType, databaseType } = application as unknown as { prodDatabaseType: string; databaseType: string };
    databaseChangelog.writeContext = {
      entity,
      databaseChangelog,
      changelogDate: databaseChangelog.changelogDate!,
      databaseType,
      prodDatabaseType,
      authenticationType,
      jhiPrefix,
      reactive: application.reactive,
      incrementalChangelog: this.#entityChanges.incremental,
      writeOnceChangelogs: Boolean(this.#entityChanges.writeOnce),
    };
  }

  writeChangelog({ databaseChangelog }: { databaseChangelog: LiquibaseDatabaseChangelog }): Promise<any[]> | undefined {
    const { writeContext: context } = databaseChangelog;
    if (databaseChangelog.removedEntity) {
      return this.writeFiles({ sections: removeEntityFiles, context });
    }
    // A changelog prepared for writing has its data.
    const changelogData = databaseChangelog.changelogData!;
    if (databaseChangelog.newEntity) {
      return this._writeLiquibaseFiles({ context, changelogData });
    }
    if (changelogData.requiresUpdateChangelogs) {
      return this._writeUpdateFiles({ context, changelogData });
    }
    return undefined;
  }

  /**
   * @private
   * get a foreign key constraint name for tables in JHipster preferred style.
   *
   * @param {string} entityName - name of the entity
   * @param {string} relationshipName - name of the related entity
   * @param {string} prodDatabaseType - database type
   * @param {boolean} noSnakeCase - do not convert names to snakecase
   * @param {boolean} [skipCheckLengthOfIdentifier] - keep a name longer than the database allows
   */
  getFKConstraintName(
    entityName: string,
    relationshipName: string,
    prodDatabaseType: string,
    noSnakeCase: boolean,
    skipCheckLengthOfIdentifier?: boolean,
  ): string {
    const result = getFKConstraintName(entityName, relationshipName, { prodDatabaseType, noSnakeCase, skipCheckLengthOfIdentifier });
    this.validateResult(result);
    return result.value;
  }

  /**
   * @private
   * get a unique constraint name for tables in JHipster preferred style.
   *
   * @param {string} entityName - name of the entity
   * @param {string} columnName - name of the column
   * @param {string} prodDatabaseType - database type
   * @param {boolean} noSnakeCase - do not convert names to snakecase
   * @param {boolean} [skipCheckLengthOfIdentifier] - keep a name longer than the database allows
   */
  getUXConstraintName(
    entityName: string,
    columnName: string,
    prodDatabaseType: string,
    noSnakeCase: boolean,
    skipCheckLengthOfIdentifier?: boolean,
  ): string {
    const result = getUXConstraintName(entityName, columnName, { prodDatabaseType, noSnakeCase, skipCheckLengthOfIdentifier });
    this.validateResult(result);
    return result.value;
  }
}
