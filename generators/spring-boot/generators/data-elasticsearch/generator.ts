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

import { mutateData } from '../../../../lib/utils/index.ts';
import { isRelationshipOnDisk } from '../../../base-application/internal/legacy-names.ts';
import { hasLegacyPluralNames } from '../../../java/support/index.ts';
import { SpringBootApplicationGenerator } from '../../generator.ts';

import cleanupElasticsearchFilesTask from './cleanup.ts';
import writeElasticsearchEntityFilesTask, { cleanupElasticsearchEntityFilesTask } from './entity-files.ts';
import writeElasticsearchFilesTask from './files.ts';
import { saveLegacyElasticsearchFieldNames } from './legacy-names.ts';

export default class ElasticsearchGenerator extends SpringBootApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('spring-boot');
    }
  }

  get configuringEachEntity() {
    return this.asConfiguringEachEntityTaskGroup({
      saveLegacyElasticsearchFieldNames({ application, control, entityName, entityStorage, entityConfig }) {
        if (!hasLegacyPluralNames(control)) return;
        const { searchEngine, skipServer } = entityConfig as { searchEngine?: string | boolean; skipServer?: boolean };
        if (skipServer || searchEngine === 'no' || searchEngine === false) return;
        // Versions from 9.0.0 up to 10.0.0-beta.0 indexed plural collections with another plural ending, kept for existing indexes.
        if (
          saveLegacyElasticsearchFieldNames(entityConfig.relationships ?? [], isRelationshipOnDisk(this.getEntityConfigPath(entityName)), {
            reactive: application.reactive,
          })
        ) {
          entityStorage.save();
        }
      },
    });
  }

  get [SpringBootApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
    return this.configuringEachEntity;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      prepareEntity({ entity }) {
        mutateData(entity, {
          entitySearchLayer: true,
          // Keeps an existing index reachable when the entity is renamed, since the index name is otherwise derived.
          elasticsearchIndexName: ({ entityInstance, elasticsearchIndexName }) => elasticsearchIndexName ?? entityInstance.toLowerCase(),
        });
      },
    });
  }

  get [SpringBootApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareRelationship({ relationship }) {
        mutateData(relationship, {
          // The name reaches the index mapping, so it must survive a rename of the java property.
          elasticsearchFieldName: ({ propertyName, elasticsearchFieldName }) => elasticsearchFieldName ?? propertyName,
        });
      },
    });
  }

  get [SpringBootApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '9.0.0-beta.1': [
            `${application.javaPackageTestDir}config/TestContainersSpringContextCustomizerFactory.java`,
            `${application.javaPackageTestDir}config/EmbeddedElasticsearch.java`,
            `${application.srcTestResources}META-INF/spring.factories`,
          ],
        });
      },
      cleanupElasticsearchFilesTask,
      writeElasticsearchFilesTask,
    });
  }

  get [SpringBootApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      cleanupElasticsearchEntityFilesTask,
      writeElasticsearchEntityFilesTask,
    });
  }

  get [SpringBootApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      integrationTest({ application, source }) {
        source.editJavaFile!(`${application.javaPackageTestDir}IntegrationTest.java`, {
          imports: [
            `${application.packageName}.config.ElasticsearchTestContainer`,
            `${application.packageName}.config.ElasticsearchTestConfiguration`,
          ],
          annotations: [
            {
              package: 'org.springframework.boot.test.context',
              annotation: 'SpringBootTest',
              parameters: (_, cb) => cb.addKeyValue('classes', 'ElasticsearchTestContainer.class'),
            },
            {
              package: 'org.springframework.boot.test.context',
              annotation: 'SpringBootTest',
              parameters: (_, cb) => cb.addKeyValue('classes', 'ElasticsearchTestConfiguration.class'),
            },
          ],
        });
      },
      blockHound({ application, source }) {
        if (!application.reactive) return;

        source.addAllowBlockingCallsInside!({ classPath: 'org.elasticsearch.client.indices.CreateIndexRequest', method: 'settings' });
      },
      addDependencies({ source }) {
        source.addSpringBootModule?.('spring-boot-starter-data-elasticsearch', 'spring-boot-testcontainers');
        source.addJavaDependencies?.([
          { scope: 'test', groupId: 'org.awaitility', artifactId: 'awaitility' },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers-elasticsearch' },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers-junit-jupiter' },
          { scope: 'test', groupId: 'org.testcontainers', artifactId: 'testcontainers' },
        ]);
      },
    });
  }

  get [SpringBootApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }
}
