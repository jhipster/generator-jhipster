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

import { mutateData, overrideMutateDataProperty } from '../../../../lib/utils/index.ts';
import { upperFirst } from '../../../../lib/utils/string-utils.ts';
import { mutateApplicationPreparing, mutateField, mutateRelationship } from '../../application.ts';
import { JavaApplicationGenerator } from '../../generator.ts';
import { prepareEntity } from '../../support/index.ts';
import type { Application as JavaApplication } from '../../types.d.ts';

export default class JavaBootstrapGenerator extends JavaApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('base-application');
    await this.dependsOnBootstrap('java-simple-application');
    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('server');
    }
  }

  get loading() {
    return this.asLoadingTaskGroup({
      prettierFolders({ applicationDefaults }) {
        // At loading, not at preparing: client:bootstrap adds the sources of the client once clientSrcDir is resolved,
        // at preparing with a Java backend, unless a folder already formats them, like this one.
        applicationDefaults({
          prettierFolders: overrideMutateDataProperty(({ prettierFolders }: JavaApplication) =>
            prettierFolders.includes('src/**/') ? prettierFolders : [...prettierFolders, 'src/**/'],
          ),
        });
      },
    });
  }

  get [JavaApplicationGenerator.LOADING]() {
    return this.loading;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      preparing({ applicationDefaults }) {
        applicationDefaults(
          {
            __override__: false,
            // The wrapper runs the npm or pnpm the build tool installs.
            useNpmWrapper: ({ clientFramework }) => (clientFramework ?? 'no') !== 'no',
          },
          {
            __override__: true,
            nodePackageManagerCommand: data => (data.useNpmWrapper ? `./${data.nodePackageManager}w` : data.nodePackageManagerCommand),
          },
          mutateApplicationPreparing,
        );
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      prepareEntity({ application, entity }) {
        prepareEntity(entity, application);

        if (entity.primaryKey) {
          mutateData(entity.primaryKey, {
            propertyConsumerName: ({ nameCapitalized }) => `set${nameCapitalized}`,
            propertySupplierName: ({ nameCapitalized }) => `get${nameCapitalized}`,
          });
        }
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareEntity({ field }) {
        mutateData(field, mutateField);
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareRelationship({ application, relationship }) {
        mutateData(relationship, mutateRelationship, {
          relationshipNameCapitalizedPlural: ({ relationshipNamePlural }) => upperFirst(relationshipNamePlural),
          relationshipUpdateBackReference: ({ ownerSide, relationshipRightSide, otherEntity }) =>
            !otherEntity.embedded && (application.databaseTypeNeo4j ? relationshipRightSide : !ownerSide),
        });
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      postPreparingEntity({ entity, application }) {
        entity.relationships
          .filter(relationship => relationship.ignoreOtherSideProperty === undefined)
          .forEach(relationship => {
            relationship.ignoreOtherSideProperty =
              application.databaseType !== 'neo4j' &&
              !entity.embedded &&
              !relationship.otherEntity.embedded &&
              relationship.otherEntity.relationships.length > 0;
          });
        entity.relationshipsContainOtherSideIgnore = entity.relationships.some(relationship => relationship.ignoreOtherSideProperty);
      },
      checkRelationshipMethods({ entity }) {
        // Two methods of the class with the same name and the same parameter do not compile: `people` and `persons` both add a `person`.
        const relationshipsByMethod = new Map<string, string>();
        for (const relationship of entity.relationships) {
          const { relationshipName, collection, otherEntity } = relationship;
          const fluentMethods = entity.fluentMethods ? [relationship.relationshipFieldName] : [];
          const methods = collection ? [relationship.propertyAdderName!, relationship.propertyRemoverName!] : fluentMethods;
          for (const method of methods) {
            const signature = `${method}(${otherEntity.name})`;
            const otherRelationshipName = relationshipsByMethod.get(signature);
            if (otherRelationshipName) {
              throw new Error(
                `The relationships ${otherRelationshipName} and ${relationshipName} of the entity ${entity.name} generate the same method ${method}, rename one of them`,
              );
            }
            relationshipsByMethod.set(signature, relationshipName);
          }
        }
      },
    });
  }

  get [JavaApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      loadDomains({ application, entities }) {
        const entityPackages = [
          ...new Set([application.packageName, ...entities.map(entity => entity.entityAbsolutePackage).filter(Boolean)]),
        ] as string[];
        application.entityPackages.push(...entityPackages);
        application.domains.push(...entityPackages);
      },
    });
  }

  get [JavaApplicationGenerator.DEFAULT]() {
    return this.default;
  }
}
