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

import { getEntityDerivedPropertyMutations } from '../../../../lib/command/mutations.ts';
import { mutateData, mutateDefaults } from '../../../../lib/utils/index.ts';
import { upperFirst } from '../../../../lib/utils/string-utils.ts';
import BaseApplicationGenerator from '../../../base-application/index.ts';
import { addEntitiesOtherRelationships } from '../../../base-application/support/relationship.ts';
import { loadDockerDependenciesTask, loadDockerElasticsearchVersion } from '../../../base-workspaces/internal/docker-dependencies.ts';
import javaDomainCommand from '../../../java/generators/domain/command.ts';
import type { Application as SpringDataRelationalApplication } from '../../../spring-boot/generators/data-relational/types.d.ts';
import { mutateApplication } from '../../application.ts';
import {
  getPrimaryKeyValue,
  isRestAccessReadOnly,
  prepareField as prepareServerFieldForTemplates,
  preparePostEntityServerDerivedProperties,
  prepareRelationship,
} from '../../support/index.ts';
import type { Application as ServerApplication, Entity as ServerEntity } from '../../types.ts';

export default class ServerBootstrapGenerator extends BaseApplicationGenerator<ServerEntity, ServerApplication> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (this.delegateToBlueprint) {
      throw new Error('Only sbs blueprint is supported');
    }

    await this.dependsOnBootstrap('common');
    // The database preparation the backend reads, composed before it so its tasks of a priority run first.
    await this.dependsOnJHipster('jhipster:base-application:database-bootstrap');
  }

  get composingBootstrap() {
    return this.asComposingBootstrapTaskGroup({
      async composeBackendType({ application }) {
        const { backendType = this.jhipsterConfigWithDefaults.backendType } = application;
        if (!backendType || ['spring-boot', 'java'].includes(backendType.toLowerCase())) {
          await this.composeWithJHipster('jhipster:spring-boot:bootstrap');
        }
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING_BOOTSTRAP]() {
    return this.composingBootstrap;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      properties({ application, applicationDefaults }) {
        applicationDefaults(mutateApplication);
        mutateData(application as unknown as SpringDataRelationalApplication, {
          devDatabaseTypeH2Any: ({ devDatabaseType }) => devDatabaseType === 'h2Disk' || devDatabaseType === 'h2Memory',
          // A microservice only validates the token of the request, the session is held by the gateway.
          serverUsesCsrf: ({ generateAuthenticationApi, authenticationType }) =>
            generateAuthenticationApi && ['oauth2', 'session'].includes(authenticationType!),
          devJdbcUrl: undefined,
          devDatabaseUsername: undefined,
          devDatabasePassword: undefined,
          prodJdbcUrl: undefined,
          prodDatabaseUsername: undefined,
          prodDatabasePassword: undefined,
        });
      },
      loadDockerDependencies({ application }) {
        loadDockerDependenciesTask.call(this, { context: application });
      },
      checkSuffix({ application }) {
        if (application.entitySuffix === application.dtoSuffix) {
          throw new Error('Entities cannot be generated as the entity suffix and DTO suffix are equal!');
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      loadDockerDependencies({ application }) {
        loadDockerElasticsearchVersion.call(this, {
          dockerContainers: application.dockerContainers,
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get postLoadingEntities() {
    return this.asPostLoadingEntitiesTaskGroup({
      prepareSearchEngine({ application, entitiesToLoad }) {
        const { searchEngine: applicationSearchEngine = 'no' } = application as { searchEngine?: string };
        for (const { entityBootstrap } of entitiesToLoad) {
          const entity = entityBootstrap as { microserviceName?: string; searchEngine?: string | boolean };
          // The search engine of the application, for an entity without one.
          entity.searchEngine ??= applicationSearchEngine;
          if (entity.searchEngine === true && (!entity.microserviceName || entity.microserviceName === application.baseName)) {
            // The search engine of the application, for an entity of the application that enables the search.
            if (applicationSearchEngine === 'no') {
              entity.searchEngine = 'no';
              this.log.warn('Search engine is enabled at entity level, but disabled at application level. Search engine will be disabled');
            } else {
              entity.searchEngine = applicationSearchEngine;
            }
          }
        }
      },
      addOtherRelationshipsOfTheDatabase({ application, entitiesToLoad }) {
        const entities = entitiesToLoad.map(({ entityBootstrap }) => entityBootstrap);
        const { databaseType } = application;
        if (!application.relationshipsHaveBackReference) {
          // The relationships of these databases have no back reference.
          for (const relationship of entities.flatMap(entity => entity.relationships ?? [])) {
            if (!relationship.otherRelationship) {
              relationship.relationshipIgnoreBackReference ??= true;
            }
          }
          return;
        }
        this.validateResult(
          addEntitiesOtherRelationships(
            entities,
            // OneToOne back reference is required due to filtering, the base bootstrap handled the named ones
            (_entity, { relationshipType, otherEntityRelationshipName }) =>
              relationshipType === 'one-to-one' && !otherEntityRelationshipName && databaseType === 'sql',
          ),
        );
      },
    });
  }

  get [BaseApplicationGenerator.POST_LOADING_ENTITIES]() {
    return this.postLoadingEntities;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      prepareEntity({ application, entityDefaults }) {
        entityDefaults(getEntityDerivedPropertyMutations(javaDomainCommand.entity), {
          entitySuffix: application.entitySuffix ?? '',
          dtoSuffix: application.dtoSuffix ?? 'DTO',
          entityClassPlural: ({ entityNamePlural }) => upperFirst(entityNamePlural),
          persistClass: ({ entityClass, entitySuffix }) => `${entityClass}${entitySuffix ?? ''}`,
          persistInstance: ({ entityInstance, entitySuffix }) => `${entityInstance}${entitySuffix ?? ''}`,
          // Even if dto is not used, we need to generate the dtoClass and dtoInstance is added to avoid errors in rendered relationships templates. The resulting class will not exist then.
          dtoClass: ({ entityClass, dtoSuffix }) => `${entityClass}${dtoSuffix ?? ''}`,
          dtoInstance: ({ entityInstance, dtoSuffix }) => `${entityInstance}${dtoSuffix ?? ''}`,

          restClass: ({ dtoAny, dtoClass, persistClass }) => (dtoAny ? dtoClass! : persistClass),
          restInstance: ({ dtoAny, dtoInstance, persistInstance }) => (dtoAny ? dtoInstance! : persistInstance),
          // The search engines the server supports, of the search engine it resolved once the entities were loaded.
          searchEngineElasticsearch: ({ searchEngine }) => searchEngine === 'elasticsearch',
          searchEngineCouchbase: ({ searchEngine }) => searchEngine === 'couchbase',
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareFieldsForTemplates({ application, entity, field }) {
        if (application.databaseTypeAny) {
          prepareServerFieldForTemplates(application, entity, field, this);
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareRelationship({ relationship }) {
        prepareRelationship({ relationship });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      prepareRestAccess({ entity }) {
        // Once every generator prepared the fields: a backend makes readonly or transient the ones it fills.
        for (const field of entity.fields) {
          mutateDefaults(field, { restAccessReadOnly: isRestAccessReadOnly(entity, field) });
        }
      },
      prepareEntityDerivedProperties({ application, entity }) {
        preparePostEntityServerDerivedProperties(entity as any, application);
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      postPreparingEntity({ application, entities }) {
        if (!application.backendTypeJavaAny) return;
        for (const entity of entities) {
          if (entity.primaryKey) {
            entity.resetFakerSeed!(`${application.baseName}post-prepare-server`);
            entity.primaryKey.javaSampleValues ??= [
              getPrimaryKeyValue(entity.primaryKey, application.databaseType!, 1),
              getPrimaryKeyValue(entity.primaryKey, application.databaseType!, 2),
              getPrimaryKeyValue(entity.primaryKey, application.databaseType!, entity.faker!.number.int({ min: 10, max: 100 })),
            ];
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }
}
