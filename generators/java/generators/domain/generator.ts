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
import { mutateData } from '../../../../lib/utils/index.ts';
import { getApplicationEnumInfo, getEnumReferencesToWrite } from '../../../base-application/support/index.ts';
import type { Source as CommonSource } from '../../../common/types.d.ts';
import { mutateValidatedField } from '../../application.ts';
import { JavaApplicationGenerator } from '../../generator.ts';
import { javaTestPackageTemplatesBlock } from '../../support/index.ts';
import { isReservedJavaClassName, isReservedJavaKeyword } from '../../support/reserved-keywords.ts';

import { entityServerFiles, enumFiles } from './entity-files.ts';
import { qualifyHiddenConstraints } from './internal/constraints.ts';

export default class DomainGenerator extends JavaApplicationGenerator {
  declare readonly customObjectNames: readonly ['enums'];

  generateEntities!: boolean;
  useJakartaValidation!: boolean;
  useJacksonIdentityInfo!: boolean;
  generateEnums!: boolean;

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('java');
    }
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      checkForReservedKeyword({ entityName }) {
        if (isReservedJavaKeyword(entityName)) {
          throw new Error(`The entity name '${entityName}' is a reserved Java keyword.`);
        }
        if (isReservedJavaClassName(entityName)) {
          throw new Error(`The entity name '${entityName}' is the name of a Java class the generated code uses.`);
        }
      },
      prepareEntity({ entity }) {
        mutateData(entity, {
          entityDomainLayer: true,
        });
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      checkForReservedKeyword({ entityName, field }) {
        if (isReservedJavaKeyword(field.fieldName)) {
          throw new Error(`The field '${field.fieldName}' in entity '${entityName}' is a reserved Java keyword.`);
        }
      },
      prepareEntity({ entity, field }) {
        if (entity.dtoMapstruct || entity.builtInUser || entity.builtInAuthority) {
          field.propertyDtoJavaType = field.fieldTypeBlobContent === 'text' ? 'String' : field.fieldType;
        }
      },
      normalizeMapstructExpression({ field }) {
        const expression: string | undefined = field.mapstructExpression;
        if (expression) {
          // The expression is written inside a java string literal.
          // A JDL gives the expression as written in java, so its backslashes and quotes are escaped.
          // An expression with an escaped quote is a java string literal already, as in the entity files of a JDL imported before
          // the JDL unescaped its strings, or in a copy of `jhipster info`: every quote is escaped exactly once.
          field.mapstructExpression =
            expression.includes('\\"') ? expression.replace(/\\*"/g, '\\"') : expression.replace(/[\\"]/g, '\\$&');
        }
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      checkForReservedKeyword({ entityName, relationship }) {
        if (isReservedJavaKeyword(relationship.relationshipName)) {
          throw new Error(`The relationship '${relationship.relationshipName}' in entity '${entityName}' is a reserved Java keyword.`);
        }
      },
      prepareEntity({ entity, relationship }) {
        if (entity.dtoMapstruct) {
          relationship.propertyDtoJavaType =
            relationship.collection ? `Set<${relationship.otherEntity.dtoClass}>` : relationship.otherEntity.dtoClass;
        }
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      checkForCircularRelationships({ entity }) {
        entity.skipJunitTests = entity.hasCyclicRequiredRelationship ? 'Cyclic required relationships detected' : undefined;
      },

      validators({ application, entity }) {
        const classNames = new Set([
          ...entity.fields.filter(field => field.fieldIsEnum).map(field => field.fieldType),
          ...this.getExistingEntityNames().map(entityName => `${entityName}${application.entitySuffix ?? ''}`),
        ]);
        for (const field of entity.fields.filter(f => f.fieldValidate)) {
          mutateData(field, mutateValidatedField);
          field.javaFieldValidatorsPartial = qualifyHiddenConstraints(field.javaFieldValidatorsPartial!, classNames);
        }
        // The entities of a relational database have the annotation next to the ones of the persistence.
        // The clients do not send an embedded entity.
        if (!application.databaseTypeSql) {
          for (const relationship of entity.relationships.filter(
            rel => rel.relationshipValidate && rel.relationshipRequired && rel.ownerSide && !rel.otherEntity.embedded,
          )) {
            relationship.relationshipValidationAnnotation = qualifyHiddenConstraints(
              relationship.collection ? '@NotEmpty' : '@NotNull',
              classNames,
            );
          }
        }
      },
    });
  }

  get [JavaApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writeDomainBaseFiles({ application }) {
        await this.writeFiles({
          blocks: [
            javaTestPackageTemplatesBlock({
              templates: ['domain/AssertUtils.java'],
            }),
          ],
          context: application,
        });
      },
    });
  }

  get [JavaApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      async writeServerFiles({ application, entities }) {
        if (!this.generateEntities) return;

        const { useJakartaValidation, useJacksonIdentityInfo } = this;
        for (const entity of entities.filter(entity => !entity.skipServer)) {
          await this.writeFiles({
            sections: entityServerFiles,
            context: { ...application, ...entity, useJakartaValidation, useJacksonIdentityInfo },
          });
        }
      },
    });
  }

  get [JavaApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      sonar({ application, source }) {
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S7027-domain',
          ruleKey: 'javaarchitecture:S7027',
          resourceKey: `${application.javaPackageSrcDir}domain/**/*`,
          comment: 'Rule java:S7027 is ignored for entities',
        });

        // TODO improve comment
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S3437',
          ruleKey: 'squid:S3437',
          resourceKey: `${application.javaPackageSrcDir}**/*`,
          comment: 'Rule java:S3437 is ignored',
        });
      },
    });
  }

  get [JavaApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get writingObjects() {
    return this.asWritingObjectsTaskGroup({
      async writeEnumFiles({ application, enums }) {
        if (!this.generateEnums) return;

        // The enums of the entities written, every entity without the entities option.
        const { entities: entitiesToWrite } = this.options;
        for (const applicationEnum of enums) {
          // Written once in the package of each entity using it on the server.
          const entitiesByPackage = new Map<string, (typeof applicationEnum.references)[number]['entity']>();
          for (const { entity, field } of getEnumReferencesToWrite(applicationEnum, entitiesToWrite)) {
            if (entity.skipServer || field.skipServer) continue;
            const entityAbsolutePackage = entity.entityAbsolutePackage || application.packageName!;
            if (!entitiesByPackage.has(entityAbsolutePackage)) {
              entitiesByPackage.set(entityAbsolutePackage, entity);
            }
          }
          for (const [entityAbsolutePackage, entity] of entitiesByPackage) {
            await this.writeFiles({
              sections: enumFiles,
              context: {
                ...application,
                ...getApplicationEnumInfo(applicationEnum, entity.clientRootFolder),
                entityJavaPackageFolder: entity.entityJavaPackageFolder,
                entityAbsolutePackage,
              },
            });
          }
        }
      },
    });
  }

  get [JavaApplicationGenerator.WRITING_OBJECTS]() {
    return this.writingObjects;
  }
}
