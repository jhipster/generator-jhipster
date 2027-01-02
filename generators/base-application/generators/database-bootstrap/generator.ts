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
import { databaseTypes } from '../../../../lib/jhipster/index.ts';
import { mutateDefaults } from '../../../../lib/utils/index.ts';
import BaseApplicationGenerator from '../../index.ts';
import type { Application as BaseApplicationApplication, Entity as BaseApplicationEntity } from '../../types.d.ts';

import {
  databaseData,
  getDatabaseTypeData,
  hibernateSnakeCase,
  prepareEntityForDatabase,
  prepareFieldColumnForDatabase,
  prepareFieldForDatabase,
  prepareRelationshipForDatabase,
  prepareSqlApplicationProperties,
} from './support/index.ts';
import type { Application as DatabaseApplication, DatabaseEntity } from './types.d.ts';

/**
 * Prepares the application and its entities for the database it uses, whichever it is: the properties a generator writing
 * a backend needs of the database, and the ones a relational database adds, which a generator of another technology would
 * otherwise read from the generators of a Java backend.
 */
export default class DatabaseGenerator extends BaseApplicationGenerator<
  BaseApplicationEntity,
  BaseApplicationApplication<BaseApplicationEntity> & DatabaseApplication
> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('base-application');
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.asPreparingTaskGroup({
      prepareDatabase({ application, applicationDefaults }) {
        // The database configuration is declared by the generator of the backend, which differs from blueprint to
        // blueprint: the properties the preparation of the database reads, derived here when it does not give them.
        if (application.databaseType === databaseTypes.SQL) {
          mutateDefaults(application as { prodDatabaseType?: string }, { prodDatabaseType: databaseTypes.POSTGRESQL });
        }
        applicationDefaults({
          databaseTypeAny: ({ databaseType }) => Boolean(databaseType) && databaseType !== databaseTypes.NO,
          databaseTypeSql: ({ databaseType }) => databaseType === databaseTypes.SQL,
          databaseTypeCassandra: ({ databaseType }) => databaseType === databaseTypes.CASSANDRA,
          databaseTypeNeo4j: ({ databaseType }) => databaseType === databaseTypes.NEO4J,
          jhiTablePrefix: ({ jhiPrefix }) => hibernateSnakeCase(jhiPrefix),
          // The port of a relational database depends on its vendor, the one of another database on its type.
          prodDatabasePort: (data, { undefinedMarker }) =>
            (data.databaseType === databaseTypes.SQL ?
              databaseData[data.prodDatabaseType]?.defaultPort
            : getDatabaseTypeData(data.databaseType).defaultPort) ?? undefinedMarker,
        });
        // The connection properties of a database Liquibase or Spring Data reads: a relational one, Neo4j and Cassandra.
        prepareSqlApplicationProperties({ application: application as any });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.asPreparingEachEntityTaskGroup({
      prepareEntityForDatabase({ entity }) {
        prepareEntityForDatabase({ entity: entity as DatabaseEntity });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareFieldForDatabase({ application, entity, field }) {
        // The column of every field, a transient one too, as the generator of the server has it.
        if ((application as any).databaseTypeAny) {
          prepareFieldColumnForDatabase({ application, entity: entity as any, field, log: this.log });
        }
        // A transient field is stored in no column, as the generator of the changelog has it.
        if (!field.transient) {
          prepareFieldForDatabase({ field });
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      checkIdRelationshipOwner({ application, entity, relationship }) {
        // Only the owner side has the column the id is taken from: the entity of the other side could not be saved.
        if (!application.databaseTypeSql || !relationship.id || relationship.ownerSide || entity.builtIn || entity.skipServer) return;
        const { otherEntity, relationshipName, relationshipOneToOne } = relationship;
        const ownerRelationshipName = relationship.otherEntityRelationshipName ?? entity.entityInstance;
        throw new Error(
          `The relationship ${relationshipName} of the entity ${entity.name} is annotated @Id, and ${otherEntity.name} is its owner side: ${entity.name} has no column to take its id from, and could not be saved. ${
            relationshipOneToOne ?
              `For ${otherEntity.name} to share the id of ${entity.name}, write { ${otherEntity.name}{${ownerRelationshipName}} to @Id ${entity.name} }.`
            : `Take @Id out of the relationship.`
          }`,
        );
      },
      checkIdRelationshipType({ application, entity, relationship }) {
        // The entity takes its whole id from the other one: only one entity can share it, so the relationship is a one-to-one.
        if (!application.databaseTypeSql || !relationship.id || !relationship.ownerSide || entity.builtIn || entity.skipServer) return;
        if (relationship.relationshipOneToOne || !entity.primaryKey?.derived) return;
        const { otherEntity, relationshipName, relationshipManyToOne } = relationship;
        throw new Error(
          `The relationship ${relationshipName} of the entity ${entity.name} is annotated @Id, and is not a one-to-one: with the id of ${otherEntity.name}, only one ${entity.name} can exist for each ${otherEntity.name}. ${
            relationshipManyToOne ?
              `Take @Id out of the relationship, or declare it as a OneToOne: { ${entity.name}{${relationshipName}} to @Id ${otherEntity.name} }.`
            : `Take @Id out of the relationship.`
          }`,
        );
      },
      prepareRelationshipForDatabase({ application, entity, relationship }) {
        prepareRelationshipForDatabase({ application, entity: entity as any, relationship, log: this.log });
      },
    });
  }
}
