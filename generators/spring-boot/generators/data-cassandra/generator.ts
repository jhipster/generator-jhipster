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
import { PaginationTypes } from '../../../../lib/jhipster/entity-options.ts';
import type { Source as LiquibaseSource } from '../../../liquibase/types.d.ts';
import { SpringBootApplicationGenerator } from '../../generator.ts';

import cleanupCassandraFilesTask from './cleanup.ts';
import writeCassandraEntityFilesTask, { cleanupCassandraEntityFilesTask } from './entity-files.ts';
import writeCassandraFilesTask from './files.ts';

const { NO: NO_PAGINATION } = PaginationTypes;

export default class CassandraGenerator extends SpringBootApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('spring-boot');
      await this.dependsOnJHipster('jhipster:java:domain');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      configMigration({ control }) {
        // The stored value may be a choice that no longer exists, like loader.
        const { databaseMigration }: { databaseMigration?: string } = this.jhipsterConfig;
        if (databaseMigration === 'liquibase') return;
        // Cassandra ignored databaseMigration before v9.3.1: an application prior to it relies on the CQL scripts.
        const cqlLoader = databaseMigration === 'loader' || control.isJhipsterVersionLessThan('9.3.1');
        if (!cqlLoader && databaseMigration === undefined) return;
        // Liquibase creates the keyspace tables of Cassandra, the custom CQL loader was removed.
        this.jhipsterConfig.databaseMigration = 'liquibase';
        if (cqlLoader) {
          this.log.warn(
            'The CQL loader of Cassandra was removed, the application now uses Liquibase, which creates the tables at startup. ' +
              'On an existing database, whose tables the CQL scripts created, mark the changesets of the initial schema and of ' +
              'the entities as applied with the changelogSync command of Liquibase before starting the application, and move ' +
              'the CQL scripts written by hand in src/main/resources/config/cql/changelog to Liquibase changesets.',
          );
        } else {
          this.log.warn('Cassandra creates its tables with Liquibase, databaseMigration is set to liquibase.');
        }
      },
    });
  }

  get [SpringBootApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get composing() {
    return this.asComposingTaskGroup({
      async liquibase() {
        if (this.jhipsterConfigWithDefaults.databaseMigration === 'liquibase') {
          await this.composeWithJHipster('jhipster:spring-boot:liquibase');
        }
      },
    });
  }

  get [SpringBootApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      baseRepository({ applicationDefaults }) {
        applicationDefaults({
          springDataDescription: ({ reactive }) => `Spring Data Cassandra${reactive ? ' reactive' : ''}`,
          cassandraKeyspaceName: ({ baseName }) => baseName.toLowerCase().replace(/[^a-z0-9_]/g, ''),
          springBootBaseRepositoryClass: ({ reactive }) => `${reactive ? 'Reactive' : ''}CassandraRepository`,
          springBootBaseRepositoryImport: ({ springBootBaseRepositoryClass }) =>
            `org.springframework.data.cassandra.repository.${springBootBaseRepositoryClass}`,
        });
      },
    });
  }

  get [SpringBootApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get configuringEachEntity() {
    return this.asConfiguringEachEntityTaskGroup({
      checkEntities({ entityName, entityConfig }) {
        if (entityConfig.pagination && entityConfig.pagination !== NO_PAGINATION) {
          const errorMessage = `Pagination is not supported for entity ${entityName} when the app uses Cassandra.`;
          if (!this.skipConsistencyChecks) {
            throw new Error(errorMessage);
          }

          this.log.warn(errorMessage);
          entityConfig.pagination = 'no';
        }
      },
    });
  }

  get [SpringBootApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
    return this.configuringEachEntity;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '9.2.1': [
            `${application.javaPackageTestDir}config/CassandraTestContainersSpringContextCustomizerFactory.java`,
            `${application.javaPackageTestDir}config/EmbeddedCassandra.java`,
            `${application.srcTestResources}META-INF/spring.factories`,
          ],
          '9.3.1': [
            // The custom cql migration was replaced with liquibase, the files are kept by the loader migration
            [
              application.databaseMigrationLiquibase,
              `${application.srcMainResources}config/cql/create-keyspace-prod.cql`,
              `${application.srcMainResources}config/cql/create-keyspace.cql`,
              `${application.srcMainResources}config/cql/drop-keyspace.cql`,
              `${application.srcMainResources}config/cql/changelog/README.md`,
              `${application.srcMainResources}config/cql/changelog/00000000000000_create-tables.cql`,
              `${application.srcMainResources}config/cql/changelog/00000000000001_insert_default_users.cql`,
            ],
          ],
          '9.5.1': [
            // The cql loader was removed, the applications that used it moved to liquibase
            `${application.srcMainResources}config/cql/create-keyspace-prod.cql`,
            `${application.srcMainResources}config/cql/create-keyspace.cql`,
            `${application.srcMainResources}config/cql/drop-keyspace.cql`,
            `${application.srcMainResources}config/cql/changelog/README.md`,
            `${application.srcMainResources}config/cql/changelog/00000000000000_create-tables.cql`,
            `${application.srcMainResources}config/cql/changelog/00000000000001_insert_default_users.cql`,
          ],
        });
      },
      cleanupCassandraFilesTask,
      writeCassandraFilesTask,
    });
  }

  get [SpringBootApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      cleanupCassandraEntityFilesTask,
      writeCassandraEntityFilesTask,
    });
  }

  get [SpringBootApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addLog({ source }) {
        source.addMainLog?.({ name: 'com.datastax.oss.driver', level: 'INFO' });
      },
      customizeApplicationProperties({ application, source }) {
        if (application.databaseMigrationLiquibase) {
          // Creation of the keyspace by the application when it does not exist yet
          source.addApplicationPropertiesClass?.({
            propertyType: 'Cassandra',
            classStructure: {
              createKeyspace: ['Boolean', 'true'],
              keyspaceReplication: ['String', `"{'class': 'SimpleStrategy', 'replication_factor': 1}"`],
            },
          });
        }
      },
      addDependencies({ application, source }) {
        const { reactive, javaDependencies } = application;

        source.addSpringBootModule?.(`spring-boot-starter-data-cassandra${reactive ? '-reactive' : ''}`, 'spring-boot-testcontainers');
        source.addJavaDependencies?.([
          { groupId: 'org.apache.cassandra', artifactId: 'java-driver-mapper-runtime' },
          { groupId: 'commons-codec', artifactId: 'commons-codec' },
          { groupId: 'at.yawk.lz4', artifactId: 'lz4-java', version: javaDependencies['lz4-java'] },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers-junit-jupiter' },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers' },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers-cassandra' },
          { scope: 'annotationProcessor', groupId: 'org.apache.cassandra', artifactId: 'java-driver-mapper-processor' },
        ]);
      },
      blockHound({ application, source }) {
        if (!application.reactive) return;

        source.addAllowBlockingCallsInside!({ classPath: 'io.netty.util.NetUtil', method: '<clinit>' });
        // The driver shuts its executors down from Netty's global executor when a session closes. Waking an executor up
        // takes the lock of its task queue, which blocks when the lock is contended: the error then keeps the session from
        // closing, and the tests hang.
        source.addAllowBlockingCallsInside!({
          classPath: 'io.netty.util.concurrent.SingleThreadEventExecutor',
          method: 'shutdownGracefully',
        });
      },
      integrationTest({ application, source }) {
        source.editJavaFile!(`${application.javaPackageTestDir}IntegrationTest.java`, {
          imports: [`${application.packageName}.config.CassandraTestContainer`],
          annotations: [
            {
              package: 'org.springframework.boot.test.context',
              annotation: 'SpringBootTest',
              parameters: (_, cb) => cb.addKeyValue('classes', 'CassandraTestContainer.class'),
            },
          ],
        });
      },
    });
  }

  get [SpringBootApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return this.asPostWritingEntitiesTaskGroup({
      addLiquibaseChangelogs({ application, entities, source }) {
        if (!application.databaseMigrationLiquibase) return;
        for (const entity of entities.filter(entity => !entity.skipServer && !entity.skipDbChangelog)) {
          (source as LiquibaseSource).addLiquibaseChangelog?.({
            changelogName: `${entity.changelogDate}_added_entity_${entity.entityClass}`,
            section: 'base',
          });
        }
      },
    });
  }

  get [SpringBootApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }
}
