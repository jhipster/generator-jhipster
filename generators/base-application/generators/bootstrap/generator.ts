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
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

import { passthrough } from '@yeoman/transform';
import chalk from 'chalk';
import type { MemFsEditorFile } from 'mem-fs-editor';
import { isFileStateModified } from 'mem-fs-editor/state';

import type { Entity as BaseEntity } from '../../../../lib/jhipster/types/entity.ts';
import { finalizeDefault, isWin32, mutateData } from '../../../../lib/utils/index.ts';
import { lowerFirst } from '../../../../lib/utils/string-utils.ts';
import type { Application as SpringDataRelationalApplication } from '../../../spring-boot/generators/data-relational/types.ts';
import type { Application as SpringBootApplication } from '../../../spring-boot/types.ts';
import { mutateApplication } from '../../application.ts';
import { mutateRelationship, mutateRelationshipWithEntity } from '../../entity.ts';
import { mutateEnum } from '../../enums.ts';
import BaseApplicationGenerator from '../../index.ts';
import { requireContentTypeFieldWithBlob, withContentTypeFields } from '../../internal/content-type-fields.ts';
import { convertFieldBlobType, getBlobContentType, isFieldBinaryType, isFieldBlobType } from '../../internal/types/field-types.ts';
import {
  createAuthorityEntity,
  createUserEntity,
  createUserManagementEntity,
  getChangelogDateForBuiltInEntities,
} from '../../internal/utils.ts';
import {
  ENUMS_CUSTOM_OBJECT,
  addEntitiesOtherRelationships,
  addFakerToEntity,
  derivedPrimaryKeyProperties,
  hasCyclicRequiredRelationship,
  hasLegacyBackReferenceNames,
  isRequiredRelationship,
  loadEntitiesAnnotations,
  loadEntitiesOtherSide,
  needsOtherRelationship,
  prepareCommonFieldForTemplates,
  prepareEntity as prepareEntityForTemplates,
  prepareEntityPrimaryKeyForTemplates,
  preparePostEntityCommonDerivedProperties,
  prepareRelationship,
  saveLegacyBackReferenceNames,
  saveLegacyColumnNames,
  saveLegacyElasticsearchFieldNames,
  stringifyApplicationData,
} from '../../support/index.ts';
import type { EntityToLoad } from '../../tasks.ts';
import type { Application as BaseApplicationApplication, Entity as BaseApplicationEntity } from '../../types.ts';

/**
 * Adds a built-in entity to the entities to load, in place of the entry of its `.jhipster` file, which customizes it.
 */
function addBuiltInEntityToLoad(entitiesToLoad: EntityToLoad<any>[], entity: any): any {
  const entry = entitiesToLoad.find(({ entityName }) => entityName === entity.name);
  if (entry) {
    // Keep the object of the entry, the one of the tasks.
    return Object.assign(entry.entityBootstrap, entity);
  }
  entitiesToLoad.push({ entityName: entity.name, entityBootstrap: entity });
  return entity;
}

export default class BootstrapBaseApplicationGenerator extends BaseApplicationGenerator<BaseApplicationEntity, BaseApplicationApplication> {
  declare readonly customObjectNames: readonly ['enums'];

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (this.delegateToBlueprint) {
      throw new Error('Only sbs blueprint is supported');
    }

    await this.dependsOnBootstrap('jdl');
    await this.dependsOnBootstrap('javascript-simple-application');
    await this.dependsOnBootstrap('docker');
  }

  get initializing() {
    return this.asInitializingTaskGroup({
      displayLogo() {
        this.printDestinationInfo();
      },
    });
  }

  get [BaseApplicationGenerator.INITIALIZING]() {
    return this.initializing;
  }

  get loading() {
    return this.asLoadingTaskGroup({
      loadConfig({ applicationDefaults }) {
        applicationDefaults({
          testFrameworks: () => [],
          user: undefined,
        });
      },
    });
  }

  get [BaseApplicationGenerator.LOADING]() {
    return this.loading;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadApplicationKeysForEjs({ application }) {
        mutateData(application as unknown as SpringDataRelationalApplication, {
          communicationSpringWebsocket: undefined,
          devDatabaseTypeH2Any: undefined,
        });
      },
      loadApplication({ applicationDefaults, application }) {
        applicationDefaults(
          {
            anyEntityHasRelationshipWithUser: this.getExistingEntities().some(entity =>
              (entity.definition.relationships ?? []).some(relationship => relationship.otherEntityName.toLowerCase() === 'user'),
            ),
          },
          mutateApplication,
        );
        mutateData(application as unknown as SpringBootApplication, {
          buildToolUnknown: ({ buildTool }) => !['gradle', 'maven'].includes(buildTool),
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get configuringEachEntity() {
    return this.asConfiguringEachEntityTaskGroup({
      configureEntity({ application, control, entityName, entityStorage, entityConfig }) {
        entityStorage.defaults({ fields: [], relationships: [], annotations: {} });

        // Saved once: saving writes the file, which gives the storage a new store, the fields left would be converted in the old one.
        const blobFields = entityConfig.fields!.filter(field => field.fieldType === 'byte[]');
        if (blobFields.length > 0) {
          blobFields.forEach(field => convertFieldBlobType(field));
          entityStorage.save();
        }

        if (entityConfig.changelogDate) {
          entityConfig.annotations!.changelogDate = entityConfig.changelogDate;
          delete entityConfig.changelogDate;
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
          !(entityConfig as { adminEntity?: boolean }).adminEntity &&
          !entityConfig.annotations!.adminEntity &&
          (entityConfig as { entityAuthority?: string }).entityAuthority === undefined &&
          entityConfig.annotations!.entityAuthority === undefined
        ) {
          entityConfig.annotations = { ...entityConfig.annotations, entityAuthority: '' };
        }
        // Older versions stored the creation of an entity in incremental mode as a flag.
        if (control.isJhipsterVersionLessThan('9.5.1') && 'incrementalChangelog' in entityConfig) {
          const { incrementalChangelog } = entityConfig as { incrementalChangelog?: boolean };
          delete (entityConfig as { incrementalChangelog?: boolean }).incrementalChangelog;
          const { changelogDate, ...otherAnnotations } = entityConfig.annotations!;
          if (incrementalChangelog && changelogDate && !otherAnnotations.incrementalChangelogDate) {
            entityConfig.annotations = { ...otherAnnotations, incrementalChangelogDate: changelogDate };
          }
        }
        const namedByOlderPlural = control.isMigrationPending('plural-names', '10.0.0-beta.1');
        if (namedByOlderPlural || hasLegacyBackReferenceNames(control)) {
          // The relationships of the entity file on the disk, the ones the older version generated: a jdl imported in this run
          // writes its relationships in memory only.
          const entityConfigPath = this.getEntityConfigPath(entityName);
          const generatedRelationships: { relationshipName: string; otherEntityName: string }[] =
            existsSync(entityConfigPath) ? (JSON.parse(readFileSync(entityConfigPath, 'utf-8')).relationships ?? []) : [];
          const isGenerated = (relationship: { relationshipName: string; otherEntityName: string }) =>
            generatedRelationships.some(
              generated =>
                generated.relationshipName === relationship.relationshipName && generated.otherEntityName === relationship.otherEntityName,
            );
          const databaseType = (entityConfig as { databaseType?: string }).databaseType ?? application.databaseType;
          const searchEngine = (entityConfig as { searchEngine?: string | boolean }).searchEngine ?? application.searchEngine;
          // Older versions named the back reference of a relationship without a name after the entity, kept for the existing fields and columns.
          const savedBackReferenceNames =
            hasLegacyBackReferenceNames(control) &&
            saveLegacyBackReferenceNames({ name: entityName, relationships: entityConfig.relationships }, databaseType, isGenerated);
          // Older versions stored a collection named in the plural with another plural ending, kept for the existing documents and indexes.
          const savedColumnNames = namedByOlderPlural && saveLegacyColumnNames(entityConfig.relationships!, databaseType, isGenerated);
          const savedElasticsearchFieldNames =
            namedByOlderPlural &&
            saveLegacyElasticsearchFieldNames(entityConfig.relationships!, searchEngine, isGenerated, {
              reactive: application.reactive,
            });
          if (savedBackReferenceNames || savedColumnNames || savedElasticsearchFieldNames) {
            entityStorage.save();
          }
        }
        const annotations = entityConfig.annotations!;
        if (annotations.changelogDate && annotations.incrementalChangelogDate) {
          throw new Error(`Entity ${entityName} cannot have both changelogDate and incrementalChangelogDate.`);
        }
        if (!annotations.changelogDate && !annotations.incrementalChangelogDate) {
          if (
            (entityName === 'UserManagement' && application.generateUserManagement) ||
            (entityName === 'User' && application.generateBuiltInUserEntity) ||
            (entityName === 'Authority' && application.generateBuiltInAuthorityEntity)
          ) {
            annotations.changelogDate = getChangelogDateForBuiltInEntities(this.jhipsterConfig.creationTimestamp)[entityName];
          } else if (application.incrementalChangelog) {
            // Its changelog goes to the incremental section of master.xml, also when master.xml is written again.
            annotations.incrementalChangelogDate = this.nextTimestamp();
          } else {
            annotations.changelogDate = this.nextTimestamp();
          }
          entityStorage.save();
        }
      },

      configureRelationships({ entityName, entityStorage, entityConfig }) {
        // Validate entity json relationship content
        entityConfig.relationships!.forEach(relationship => {
          const { otherEntityName, relationshipType } = relationship;

          assert(
            otherEntityName,
            `otherEntityName is missing in .jhipster/${entityName}.json for relationship ${stringifyApplicationData(relationship)}`,
          );
          assert(
            relationshipType,
            `relationshipType is missing in .jhipster/${entityName}.json for relationship ${stringifyApplicationData(relationship)}`,
          );

          if (!relationship.relationshipSide) {
            // Try to create relationshipSide based on best bet.
            if (relationship.ownerSide === undefined) {
              // Missing ownerSide (one-to-many/many-to-one relationships) depends on the otherSide existence.
              const unidirectionalRelationship = !relationship.otherEntityRelationshipName;
              const bidirectionalOneToManySide = !unidirectionalRelationship && relationship.relationshipType === 'one-to-many';
              relationship.relationshipSide = unidirectionalRelationship || bidirectionalOneToManySide ? 'left' : 'right';
            } else {
              relationship.relationshipSide = relationship.ownerSide ? 'left' : 'right';
            }
          }

          relationship.otherEntityName = lowerFirst(otherEntityName);
          if (relationship.relationshipName === undefined) {
            relationship.relationshipName = relationship.otherEntityName;
            this.log.warn(
              `relationshipName is missing in .jhipster/${entityName}.json for relationship ${stringifyApplicationData(
                relationship,
              )}, using ${relationship.otherEntityName} as fallback`,
            );
          }
        });
        entityStorage.save();
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
    return this.configuringEachEntity;
  }

  get loadingEntities() {
    return this.asLoadingEntitiesTaskGroup({
      loadUser({ application, entitiesToLoad }) {
        if (application.generateBuiltInUserEntity) {
          // The .jhipster file of User customizes it.
          const customUserData: any = this.getEntityConfig('User')?.getAll() ?? {};
          application.user = addBuiltInEntityToLoad(
            entitiesToLoad,
            createUserEntity.call(this, { ...customUserData, ...customUserData.annotations }, application),
          );
        }
      },
      loadUserManagement({ application, entitiesToLoad }) {
        if (application.generateBuiltInUserEntity && application.generateUserManagement) {
          const customUserManagementData: any = this.getEntityConfig('UserManagement')?.getAll() ?? {};
          application.userManagement = addBuiltInEntityToLoad(
            entitiesToLoad,
            createUserManagementEntity.call(
              this,
              { ...customUserManagementData, ...customUserManagementData.annotations },
              application as any,
            ),
          );
        }
      },
      loadAuthority({ application, entitiesToLoad }) {
        if (application.generateBuiltInAuthorityEntity) {
          const customEntityData: any = this.getEntityConfig('Authority')?.getAll() ?? {};
          application.authority = addBuiltInEntityToLoad(
            entitiesToLoad,
            createAuthorityEntity.call(this, { ...customEntityData, ...customEntityData.annotations }, application),
          );
        }
      },
    });
  }

  get [BaseApplicationGenerator.LOADING_ENTITIES]() {
    return this.loadingEntities;
  }

  get postLoadingEntities() {
    return this.asPostLoadingEntitiesTaskGroup({
      loadEntities({ application, entitiesToLoad }) {
        for (const { entityName, entityBootstrap, entityStorage } of entitiesToLoad) {
          if (!entityBootstrap.builtIn) {
            let entity = (entityStorage?.getAll() ?? {}) as BaseEntity;
            entity.name ??= entityName;
            entity = { ...entity, ...entity.annotations };
            entity.changelogDate ??= entity.incrementalChangelogDate;
            Object.assign(entityBootstrap, entity);
          }
        }
        // The entities in the order they were created, by their changelog date: the built-in ones, dated before the
        // creation of the application, first, also at the same date.
        const changelogDate = ({ entityBootstrap }: EntityToLoad<any>): number => Number(entityBootstrap.changelogDate ?? Infinity);
        const builtInFirst = ({ entityBootstrap }: EntityToLoad<any>): number => (entityBootstrap.builtIn ? 0 : 1);
        // Two entities without date compare as equal (Infinity - Infinity is NaN).
        entitiesToLoad.sort((a, b) => changelogDate(a) - changelogDate(b) || builtInFirst(a) - builtInFirst(b));

        const entities = entitiesToLoad.map(({ entityBootstrap }) => entityBootstrap);
        loadEntitiesAnnotations(entities);
        this.validateResult(loadEntitiesOtherSide(entities, { application }));

        for (const entity of entities) {
          for (const field of entity.fields) {
            if (isFieldBinaryType(field)) {
              if (isFieldBlobType(field)) {
                field.fieldTypeBlobContent ??= getBlobContentType(field.fieldType);
              }
              if (application.databaseTypeCassandra || entity.databaseType === 'cassandra') {
                // @ts-expect-error set another type
                field.fieldType = 'ByteBuffer';
              } else if (isFieldBlobType(field)) {
                field.fieldType = 'byte[]' as any;
              }
            }
          }
          // A new array: the fields of the entity file are left as they are.
          entity.fields = withContentTypeFields(entity.fields) as typeof entity.fields;
          for (const relationship of entity.relationships) {
            // ownerSide backward compatibility
            relationship.ownerSide ??=
              relationship.relationshipType === 'many-to-one' ||
              (relationship.relationshipType !== 'one-to-many' && relationship.relationshipSide === 'left');
          }
        }
      },
      addOtherRelationships({ application, entitiesToLoad }) {
        // The other side every database needs, and the one of a one-to-many but where the database tells it has none
        // (relationshipsHaveBackReference, which an application without the server has not): the server bootstrap adds
        // the one of the relationships of its database.
        const { relationshipsHaveBackReference } = application as { relationshipsHaveBackReference?: boolean };
        this.validateResult(
          addEntitiesOtherRelationships(
            entitiesToLoad.map(({ entityBootstrap }) => entityBootstrap),
            (entity, relationship) =>
              needsOtherRelationship(entity, relationship) ||
              (relationship.relationshipType === 'one-to-many' && relationshipsHaveBackReference !== false),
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
      checkMicroserviceRelationships({ entity }) {
        // Checked once the entities are loaded: the common bootstrap gives the microserviceName of the application to
        // the entities of a microservice that have none in postLoadingEntities, after the tasks of this generator.
        if (!entity.builtIn) {
          const invalidRelationship = entity.relationships.find(
            ({ otherEntity }) => !otherEntity.builtIn && entity.microserviceName !== otherEntity.microserviceName,
          );
          if (invalidRelationship) {
            throw new Error(
              `Microservice entities cannot have relationships with entities from other microservice: '${entity.name}.${invalidRelationship.relationshipName}'`,
            );
          }
        }
      },
      async preparingEachEntity({ application, entity }) {
        await addFakerToEntity(entity, application.nativeLanguage);
        prepareEntityForTemplates(entity, this);
      },
      requiredRelationships({ entityDefaults }) {
        // Delayed: the relationships are prepared after the entity, these are set once the entities are prepared.
        entityDefaults({
          requiredRelationships: finalizeDefault(({ relationships }: BaseApplicationEntity) =>
            relationships.filter(isRequiredRelationship),
          ),
          anyRelationshipIsRequired: finalizeDefault(
            ({ requiredRelationships }: BaseApplicationEntity) => requiredRelationships!.length > 0,
          ),
          hasCyclicRequiredRelationship: finalizeDefault((entity: BaseApplicationEntity) => hasCyclicRequiredRelationship(entity)),
        });
      },
      preparePrimaryKey({ entity, application }) {
        // If primaryKey doesn't exist, create it.
        if (!entity.embedded && !entity.primaryKey) {
          prepareEntityPrimaryKeyForTemplates.call(this, { entity, application });
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareFieldsForTemplates({ entity, field }) {
        requireContentTypeFieldWithBlob(field, entity.fields);
        prepareCommonFieldForTemplates(entity, field, this);
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareRelationshipsForTemplates({ entity, relationship }) {
        const entityName = entity.name;
        if (!relationship.otherEntity) {
          throw new Error(
            `Error at entity ${entityName}: could not find the entity of the relationship ${stringifyApplicationData(relationship)}`,
          );
        }
        mutateData(relationship, mutateRelationship, mutateRelationshipWithEntity);

        prepareRelationship.call(this, entity, relationship);
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      processEntityPrimaryKeysDerivedProperties({ entity }) {
        if (!entity.primaryKey) return;
        derivedPrimaryKeyProperties(entity.primaryKey);
      },
      processDerivedPrimaryKeyFields({ entity }) {
        const { primaryKey } = entity;
        if (!primaryKey || primaryKey.composite || !primaryKey.derived) {
          return;
        }
        // derivedPrimary uses '@MapsId', which requires for each relationship id field to have corresponding field in the model
        const { derivedFields } = primaryKey;
        entity.fields.unshift(...derivedFields!);
      },
      prepareEntityDerivedProperties({ entity }) {
        preparePostEntityCommonDerivedProperties(entity);
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      task({ application }) {
        const packageJsonFiles = [this.destinationPath('package.json')];
        if (application.clientRootDir) {
          packageJsonFiles.push(this.destinationPath(`${application.clientRootDir}package.json`));
        }
        const isPackageJson = (file: MemFsEditorFile): boolean => packageJsonFiles.includes(file.path);
        const populateNullValues = (dependencies: Record<string, string | null>) => {
          if (!dependencies) return;
          for (const key of Object.keys(dependencies)) {
            if (dependencies[key] === null && application.nodeDependencies[key]) {
              dependencies[key] = application.nodeDependencies[key];
            }
          }
        };
        this.queueTransformStream(
          {
            name: 'updating package.json dependencies versions',
            filter: file => isFileStateModified(file) && file.path.startsWith(this.destinationPath()) && isPackageJson(file),
            refresh: false,
          },
          passthrough(file => {
            const contents = file.contents.toString();
            if (contents.includes('null')) {
              const content = JSON.parse(file.contents.toString());
              populateNullValues(content.dependencies);
              populateNullValues(content.devDependencies);
              populateNullValues(content.peerDependencies);
              file.contents = Buffer.from(`${JSON.stringify(content, null, 2)}\n`);
            }
          }),
        );
      },
      prepareUserFieldsByName({ application }) {
        // The validations of the user in every layer are read from its fields.
        if (application.user) {
          application.user.fieldsByName = Object.fromEntries(application.user.fields.map(field => [field.fieldName, field]));
        }
      },
      checkProperties({ entities }) {
        for (const entity of entities) {
          const properties = [...entity.fields.map(entity => entity.propertyName), ...entity.relationships.map(rel => rel.propertyName)];
          if (new Set(properties).size !== properties.length) {
            // Has duplicated properties.
            const duplicated = [...new Set(properties.filter((v, i, a) => a.indexOf(v) !== i))];
            throw new Error(`You have duplicate properties in entity ${entity.name}: ${duplicated.join(', ')}`);
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  /**
   * Return the user home
   */
  getUserHome() {
    return process.env[isWin32 ? 'USERPROFILE' : 'HOME'];
  }

  printDestinationInfo(cwd = this.destinationPath()) {
    this.log.log(
      chalk.green(' _______________________________________________________________________________________________________________\n'),
    );
    this.log.log(
      chalk.white(`  Documentation for creating an application is at ${chalk.yellow('https://www.jhipster.tech/creating-an-app/')}

  Application files will be generated in folder: ${chalk.yellow(cwd)}`),
    );
    if (process.cwd() === this.getUserHome()) {
      this.log.log(chalk.red.bold('\n️⚠️  WARNING ⚠️  You are in your HOME folder!'));
      this.log.log(chalk.red('This can cause problems, you should always create a new directory and run the jhipster command from here.'));
      this.log.log(chalk.white(`See the troubleshooting section at ${chalk.yellow('https://www.jhipster.tech/installation/')}`));
    }
    this.log.log(
      chalk.green(' _______________________________________________________________________________________________________________\n'),
    );
  }

  get preparingEnums() {
    return this.asCustomObjectTaskGroup(ENUMS_CUSTOM_OBJECT, {
      prepareEnums({ enums }) {
        for (const applicationEnum of enums) {
          mutateData(applicationEnum, mutateEnum);
        }
      },
    });
  }

  get [BaseApplicationGenerator.objectPriority(ENUMS_CUSTOM_OBJECT, 'preparing')]() {
    return this.preparingEnums;
  }
}
