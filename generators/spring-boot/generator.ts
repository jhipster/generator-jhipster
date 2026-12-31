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
import chalk from 'chalk';

import { APPLICATION_TYPE_MICROSERVICE } from '../../lib/core/application-types.ts';
import { cacheTypes, databaseTypes, searchEngineTypes, testFrameworkTypes, websocketTypes } from '../../lib/jhipster/index.ts';
import { mutateDefaults } from '../../lib/utils/index.ts';
import { lowerFirst } from '../../lib/utils/string-utils.ts';
import BaseApplicationGenerator from '../base-application/index.ts';
import { isRelationshipOnDisk } from '../base-application/internal/legacy-names.ts';
import { createNeedleCallback, isWin32 } from '../base-core/support/index.ts';
import { editPropertiesFileCallback } from '../base-core/support/properties-file.ts';
import type { Config as ClientConfig } from '../client/types.ts';
import type { Source as CommonSource } from '../common/types.ts';
import { ADD_SPRING_MILESTONE_REPOSITORY } from '../generator-constants.ts';
import { addJavaImport, createKeyStore, hasLegacyPluralNames, javaBeanCase, saveLegacyColumnNames } from '../java/support/index.ts';
import type { JavaArtifactType } from '../java-simple-application/types.ts';
import { compositeIdFieldTypes, insertContentIntoApplicationProperties } from '../server/support/index.ts';

import cleanupTask from './cleanup.ts';
import { writeFiles as writeEntityFiles } from './entity-files.ts';
import { serverFiles } from './files.ts';
import springBootDependencies, { springBootDependenciesOverrides } from './resources/spring-boot-dependencies-4.ts';
import type {
  Application as SpringBootApplication,
  Config as SpringBootConfig,
  Entity as SpringBootEntity,
  Features,
  Options,
  Options as SpringBootOptions,
  Source as SpringBootSource,
  SpringBootModule,
} from './types.ts';

const { CAFFEINE, EHCACHE, HAZELCAST, INFINISPAN, MEMCACHED, REDIS } = cacheTypes;
const { SPRING_WEBSOCKET } = websocketTypes;
const { CASSANDRA, COUCHBASE, MONGODB, NEO4J, SQL } = databaseTypes;
const { ELASTICSEARCH } = searchEngineTypes;

const { CUCUMBER, GATLING } = testFrameworkTypes;

export class SpringBootApplicationGenerator extends BaseApplicationGenerator<
  SpringBootEntity,
  SpringBootApplication,
  SpringBootConfig,
  SpringBootOptions,
  SpringBootSource
> {}

export default class SpringBootGenerator extends SpringBootApplicationGenerator {
  fakeKeytool!: boolean;

  constructor(args?: string[], options?: Options, features?: Features) {
    super(args, options, { ...features, loadCommand: ['jhipster:client'] });
  }

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('spring-boot');
      await this.dependsOnJHipster('jhipster:java');
      await this.dependsOnJHipster('jhipster:java:domain');
      await this.dependsOnJHipster('jhipster:java-simple-application:build-tool');
      await this.dependsOnJHipster('jhipster:java:server');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      mergeTestConfig() {
        if (this.jhipsterConfig.serverTestFrameworks) {
          this.jhipsterConfig.testFrameworks = [
            ...new Set([...(this.jhipsterConfig.testFrameworks ?? []), ...this.jhipsterConfig.serverTestFrameworks]),
          ];
          delete this.jhipsterConfig.serverTestFrameworks;
        }
      },
      syncUserWithIdpMigration({ control }) {
        if (
          this.jhipsterConfig.syncUserWithIdp === undefined &&
          this.jhipsterConfigWithDefaults.authenticationType === 'oauth2' &&
          control.isJhipsterVersionLessThan('8.1.1')
        ) {
          this.jhipsterConfig.syncUserWithIdp = true;
        }
      },
      feignMigration({ control }) {
        const { reactive, applicationType, feignClient } = this.jhipsterConfigWithDefaults;
        if (feignClient) {
          if (reactive) {
            this.handleCheckFailure('Feign client is not supported by reactive applications.');
          }
          if (applicationType !== APPLICATION_TYPE_MICROSERVICE) {
            this.handleCheckFailure('Feign client is only supported by microservice applications.');
          }
        }
        if (
          feignClient === undefined &&
          control.isJhipsterVersionLessThan('8.0.1') &&
          !reactive &&
          applicationType === APPLICATION_TYPE_MICROSERVICE
        ) {
          this.jhipsterConfig.feignClient = true;
        }
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get composing() {
    return this.asComposingTaskGroup({
      async composing() {
        const {
          applicationType,
          authenticationType,
          databaseType,
          enableTranslation,
          graalvmSupport,
          searchEngine,
          websocket,
          testFrameworks,
          feignClient,
          enableSwaggerCodegen,
          serviceDiscoveryType,
        } = this.jhipsterConfigWithDefaults;
        const { cacheProvider, messageBroker } = this.jhipsterConfigWithDefaults;

        await this.composeWithJHipster('jhipster:java:i18n');
        await this.composeWithJHipster('docker');
        await this.composeWithJHipster('jhipster:java-simple-application:jib');
        await this.composeWithJHipster('jhipster:java-simple-application:code-quality');

        if (enableTranslation) {
          await this.dependsOnBootstrap('languages');
        }

        if (authenticationType === 'jwt' || authenticationType === 'oauth2') {
          await this.composeWithJHipster(`jhipster:spring-boot:${authenticationType}`);
        }

        if (graalvmSupport) {
          await this.composeWithJHipster('jhipster:spring-boot:graalvm');
        }

        if (enableSwaggerCodegen) {
          await this.composeWithJHipster('jhipster:java-simple-application:openapi-generator');
        }

        if (applicationType !== 'monolith' || messageBroker !== 'no' || serviceDiscoveryType !== 'no' || feignClient) {
          await this.composeWithJHipster('jhipster:spring-cloud');
        }

        if (testFrameworks?.includes(CUCUMBER)) {
          await this.composeWithJHipster('jhipster:spring-boot:cucumber');
        }
        if (testFrameworks?.includes(GATLING)) {
          await this.composeWithJHipster('jhipster:java:gatling');
        }

        switch (databaseType) {
          case SQL: {
            await this.composeWithJHipster('jhipster:spring-boot:data-relational');
            break;
          }
          case CASSANDRA: {
            await this.composeWithJHipster('jhipster:spring-boot:data-cassandra');
            break;
          }
          case COUCHBASE: {
            await this.composeWithJHipster('jhipster:spring-boot:data-couchbase');
            break;
          }
          case MONGODB: {
            await this.composeWithJHipster('jhipster:spring-boot:data-mongodb');
            break;
          }
          case NEO4J: {
            await this.composeWithJHipster('jhipster:spring-boot:data-neo4j');
            break;
          }
        }
        if (searchEngine === ELASTICSEARCH) {
          await this.composeWithJHipster('jhipster:spring-boot:data-elasticsearch');
        }
        if (websocket === SPRING_WEBSOCKET) {
          await this.composeWithJHipster('jhipster:spring-boot:websocket');
        }
        if (([EHCACHE, CAFFEINE, HAZELCAST, INFINISPAN, MEMCACHED, REDIS] as string[]).includes(cacheProvider!)) {
          await this.composeWithJHipster('jhipster:spring-boot:cache');
        }
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get composingComponent() {
    return this.asComposingComponentTaskGroup({
      async composing() {
        const { clientFramework, skipClient } = this.jhipsterConfigWithDefaults as ClientConfig;
        if (!skipClient && clientFramework !== 'no') {
          // When using prompts, clientFramework will only be known after composing priority.
          await this.composeWithJHipster('jhipster:java:node');
        }
      },
      async composeLanguages() {
        if (this.jhipsterConfigWithDefaults.enableTranslation) {
          await this.composeWithJHipster('languages');
        }
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING_COMPONENT]() {
    return this.composingComponent;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      backendSupportsCompositePrimaryKey({ application }) {
        // The imperative SQL applications support composite primary keys.
        if (!application.reactive && application.databaseTypeSql) {
          mutateDefaults(application, { backendSupportsCompositePrimaryKey: true });
        }
      },
      loading({ applicationDefaults }) {
        applicationDefaults({
          communicationSpringWebsocket: ({ websocket }) => websocket === SPRING_WEBSOCKET,
        });
      },
      updateLanguages({ application }) {
        if (!application.enableTranslation || !application.generateUserManagement) return;

        application.addLanguageCallbacks.push((_newLanguages, allLanguages) => {
          const { javaPackageTestDir } = application;
          this.editFile(
            `${javaPackageTestDir}/service/MailServiceIT.java`,
            createNeedleCallback({
              contentToAdd: allLanguages.map(language => `"${language.languageTag}"`).join(',\n'),
              needle: 'jhipster-needle-i18n-language-constant',
            }),
          );
        });
      },
      loadSpringBootBom({ application }) {
        if (this.useVersionPlaceholders) {
          application.springBootDependencies = {
            'spring-boot-dependencies': "'SPRING-BOOT-VERSION'",
          };
        } else {
          application.springBootDependencies = this.prepareDependencies(
            { ...springBootDependencies.versions, ...springBootDependenciesOverrides.versions },
            'java',
          );
          application.javaDependencies['spring-boot'] = application.springBootDependencies['spring-boot-dependencies'];
          Object.assign(application.javaManagedProperties, springBootDependencies.properties, springBootDependenciesOverrides.properties);
          Object.assign(application.javaDependencies, springBootDependenciesOverrides.dependencies);
          application.javaDependencies.liquibase = application.javaManagedProperties['liquibase.version']!;
        }
      },
      prepareForTemplates({ application, applicationDefaults }) {
        const SPRING_BOOT_VERSION = application.springBootDependencies['spring-boot-dependencies'];

        applicationDefaults({
          addSpringSnapshotRepository: SPRING_BOOT_VERSION.includes('-SNAPSHOT'),
        });

        application.addSpringMilestoneRepository =
          (application.backendType ?? 'Java') === 'Java' &&
          (ADD_SPRING_MILESTONE_REPOSITORY || SPRING_BOOT_VERSION.includes('M') || SPRING_BOOT_VERSION.includes('RC'));
      },
      prepare({ applicationDefaults }) {
        applicationDefaults({
          __override__: false,
          generateSpringAuditor: ctx =>
            ctx.databaseTypeSql || ctx.databaseTypeMongodb || ctx.databaseTypeNeo4j || ctx.databaseTypeCouchbase,
        });
      },
      registerSpringFactory({ source, application }) {
        source.addTestSpringFactory = ({ key, value }) => {
          const springFactoriesFile = `${application.srcTestResources}META-INF/spring.factories`;
          this.editFile(
            springFactoriesFile,
            { create: true },
            editPropertiesFileCallback([{ key, value, valueSep: ',' }], { sortFile: true }),
          );
        };
      },
      addSpringIntegrationTest({ application, source }) {
        source.addIntegrationTestAnnotation = annotation =>
          source.editJavaFile!(this.destinationPath(`${application.javaPackageTestDir}IntegrationTest.java`), {
            annotations: [annotation],
          });
      },
      addApplicationYamlDocument({ application, source }) {
        source.addApplicationYamlDocument = content =>
          this.editFile(
            this.destinationPath(`${application.srcMainResources}config/application.yml`),
            createNeedleCallback({ needle: 'add-application-yaml-document', autoIndent: false, contentToAdd: `---\n${content}` }),
          );
      },
      addLogNeedles({ source }) {
        source.addLogbackLogEntry = ({ file, name, level }) =>
          this.editFile(
            this.destinationPath(file),
            createNeedleCallback({
              needle: 'logback-add-log',
              contentToAdd: `<logger name="${name}" level="${level}"/>`,
            }),
          );
        source.addMainLog = opts => source.addLogbackLogEntry!({ file: 'src/main/resources/logback-spring.xml', ...opts });
        source.addTestLog = opts => source.addLogbackLogEntry!({ file: 'src/test/resources/logback.xml', ...opts });
      },
      addApplicationPropertiesNeedles({ application, source }) {
        source.addApplicationPropertiesContent = needles =>
          this.editFile(
            `${application.javaPackageSrcDir}config/ApplicationProperties.java`,
            insertContentIntoApplicationProperties(needles),
          );
        source.addApplicationPropertiesProperty = ({ propertyName, propertyType }) =>
          source.addApplicationPropertiesContent!({
            property: `private ${propertyType} ${propertyName};`,
            propertyGetter: `
public ${propertyType} get${javaBeanCase(propertyName)}() {
    return ${propertyName};
}

public void set${javaBeanCase(propertyName)}(${propertyType} ${propertyName}) {
    this.${propertyName} = ${propertyName};
}
`,
          });
        source.addApplicationPropertiesClass = ({ propertyType, propertyName = lowerFirst(propertyType), classStructure }) => {
          const classProperties = Object.entries(classStructure).map(([name, type]) => ({
            name,
            type: Array.isArray(type) ? type[0] : type,
            defaultValue: Array.isArray(type) ? ` = ${type[1]}` : '',
            beanName: javaBeanCase(name),
          }));
          return source.addApplicationPropertiesContent!({
            property: `private final ${propertyType} ${propertyName} = new ${propertyType}();`,
            propertyGetter: `
public ${propertyType} get${javaBeanCase(propertyName)}() {
    return ${propertyName};
}
`,
            propertyClass: `public static class ${propertyType} {
${classProperties.map(({ name, type, defaultValue }) => `\n    private ${type} ${name}${defaultValue};`).join('\n')}
${classProperties.map(({ name, type, beanName }) => `\n    public ${type} get${beanName}() {\n        return ${name};\n    }\n`).join('\n')}
${classProperties
  .map(({ name, type, beanName }) => `\n    public void set${beanName}(${type} ${name}) {\n        this.${name} = ${name};\n    }`)
  .join('\n')}
}
`,
          });
        };
      },
      blockhound({ application, source }) {
        source.addAllowBlockingCallsInside = ({ classPath, method }) => {
          if (!application.reactive) throw new Error('Blockhound is only supported by reactive applications');

          method = Array.isArray(method) ? method : [method];
          this.editFile(
            `${application.javaPackageTestDir}config/JHipsterBlockHoundIntegration.java`,
            createNeedleCallback({
              needle: 'blockhound-integration',
              contentToAdd: method.map(m => `builder.allowBlockingCallsInside("${classPath}", "${m}");`),
            }),
          );
        };
      },
      addNativeHint({ source, application }) {
        source.addNativeHint = ({
          advanced = [],
          declaredConstructors = [],
          publicConstructors = [],
          publicMethods = [],
          resources = [],
        }) => {
          this.editFile(
            `${application.javaPackageSrcDir}config/NativeConfiguration.java`,
            addJavaImport('org.springframework.aot.hint.MemberCategory'),
            createNeedleCallback({
              contentToAdd: [
                ...advanced,
                ...resources.map(resource => `hints.resources().registerPattern("${resource}");`),
                ...publicConstructors.map(
                  classPath =>
                    `hints.reflection().registerType(${classPath}, (hint) -> hint.withMembers(MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS));`,
                ),
                ...publicMethods.map(
                  classPath =>
                    `hints.reflection().registerType(${classPath}, (hint) -> hint.withMembers(MemberCategory.INVOKE_PUBLIC_METHODS));`,
                ),
                ...declaredConstructors.map(
                  classPath =>
                    `hints.reflection().registerType(${classPath}, (hint) -> hint.withMembers(MemberCategory.INVOKE_DECLARED_CONSTRUCTORS));`,
                ),
              ],
              needle: 'add-native-hints',
              ignoreWhitespaces: true,
            }),
          );
        };
      },
      needles({ source }) {
        const getScopeForModule = (moduleName: SpringBootModule): JavaArtifactType['scope'] => {
          if (moduleName === 'spring-boot-properties-migrator') return 'runtime';
          if (moduleName === 'spring-boot-configuration-processor') return 'annotationProcessor';
          return /-test($|-|containers)/.test(moduleName) ? 'test' : undefined;
        };
        source.addSpringBootModule = (...moduleNames) =>
          source.addJavaDependencies?.(
            moduleNames
              .filter(module => typeof module === 'string' || module.condition)
              .map(module => (typeof module === 'string' ? module : module.module))
              .map(name => ({
                groupId: 'org.springframework.boot',
                artifactId: name,
                scope: getScopeForModule(name),
              })),
          );

        source.overrideProperty = props => source.addJavaProperty!(props);
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      packageJsonScripts({ application }) {
        // Tries the application, in a demonstration: builds the jar of the production profile, then runs it with the sample secrets.
        // Cleans first, so the only jar is the one to run: e2e builds and older versions would match the wildcard too.
        // A script already set, by a blueprint or the user, is kept.
        mutateDefaults(application.packageJsonScripts, {
          'pretry-it': `./${application.buildToolGradle ? 'gradlew' : 'mvnw'} clean && npm run java:jar:prod`,
          'try-it': `java -jar ${application.javaPackagingDestDir}*.jar --spring.profiles.include=secret-samples`,
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get configuringEachEntity() {
    return this.asConfiguringEachEntityTaskGroup({
      saveLegacyColumnNames({ application, control, entityName, entityStorage, entityConfig }) {
        if (!hasLegacyPluralNames(control)) return;
        const databaseType = (entityConfig as { databaseType?: string }).databaseType ?? application.databaseType;
        // Older versions stored a collection named in the plural with another plural ending, kept for the existing documents.
        if (
          saveLegacyColumnNames(entityConfig.relationships ?? [], databaseType, isRelationshipOnDisk(this.getEntityConfigPath(entityName)))
        ) {
          entityStorage.save();
        }
      },
    });
  }

  get [BaseApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
    return this.configuringEachEntity;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      checkUserRelationships({ entity, entityName, relationship }) {
        if (!entity.dtoMapstruct && relationship.otherEntity.builtInUser) {
          this.log.warn(
            `Entity ${entityName} doesn't use DTO. You should check for User data leakage through ${relationship.relationshipName} relationship.`,
          );
        }
      },
      checkRelatedEntityAuthorities({ entity, entityName, relationship }) {
        const { otherEntity, otherEntityField, readersWithoutRelatedEntity, relatedEntityRestricted } = relationship;
        // Returned by the entity saving the relationship, and by the other one of a one-to-one when it has no DTO, which leaves it out.
        if (entity.skipServer || !entity.entityRestLayer || !readersWithoutRelatedEntity) return;
        if (!relationship.persistableRelationship && (!relationship.relationshipOneToOne || entity.dtoMapstruct)) return;

        const shownField = otherEntityField === otherEntity.primaryKey?.name ? '' : ` and the ${otherEntityField}`;
        const returned =
          relatedEntityRestricted || entity.dtoMapstruct ? `only the ${otherEntity.primaryKey?.name}${shownField} of` : 'all of';
        this.log.warn(
          `Entity ${entityName} returns ${returned} its ${relationship.relationshipName} relationship to ${readersWithoutRelatedEntity}, who cannot read the entity ${otherEntity.name}. To let them read it, add them to the @EntityReadAuthority of ${otherEntity.name}; not to return it, restrict who reads ${entityName} or remove the relationship.`,
        );
      },
      checkDtoRelationships({ entity, entityName, relationship }) {
        if (
          entity.dto !== relationship.otherEntity.dto &&
          !relationship.otherEntity.builtInUser &&
          !relationship.otherEntity.builtInAuthority
        ) {
          this.log.warn(
            `Relationship between entities with different DTO configurations can cause unexpected results. Check ${relationship.relationshipName} in the ${entityName} entity.`,
          );
        }
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      checkCompositePrimaryKey({ application, entity, entityName }) {
        const { primaryKey } = entity;
        if (!primaryKey?.composite || entity.embedded) return;

        // The server of an entity of another application, like a microservice entity in a gateway, is not generated here.
        if (!entity.skipServer) {
          const unsupported = (reason: string): never => {
            throw new Error(`Composite primary keys are not supported ${reason} yet (entity ${entityName}).`);
          };
          if (application.reactive) unsupported('by reactive applications');
          if (!application.databaseTypeSql) unsupported(`with the "${application.databaseType}" database`);
          if (entity.dtoMapstruct) unsupported('with MapStruct DTOs');
          if (entity.jpaMetamodelFiltering) unsupported('with JPA metamodel filtering');
          if (entity.searchEngineAny) unsupported('with a search engine');
          if (entity.relationships.some(relationship => relationship.id)) unsupported('with @Id relationships');
          const unsupportedFields = primaryKey.ownFields!.filter(field => !compositeIdFieldTypes.includes(field.javaFieldType));
          if (unsupportedFields.length > 0) {
            throw new Error(
              `Composite primary key field type(s) ${unsupportedFields
                .map(field => `"${field.fieldType}" (${field.fieldName})`)
                .join(', ')} of entity ${entityName} are not supported yet. Supported types are: ${compositeIdFieldTypes.join(', ')}.`,
            );
          }
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      prepareSortsCompositePrimaryKeys({ application, entities }) {
        mutateDefaults(application, {
          sortsCompositePrimaryKeys: entities.some(entity => entity.primaryKey?.composite && !entity.embedded && !entity.skipServer),
        });
      },
      prepareSortsRestrictedRelatedEntities({ application, entities }) {
        mutateDefaults(application, {
          sortsRestrictedRelatedEntities: entities.some(
            entity => !entity.skipServer && entity.relationships.some(relationship => relationship.relatedEntityJsonProperties),
          ),
        });
      },
      checkCompositeKeyRelationships({ entities }) {
        // A relationship to a composite key entity is not supported: the related entity's id is a synthetic key class
        // that neither the REST layer nor the client knows how to serialize or look up.
        for (const entity of entities) {
          for (const relationship of entity.relationships) {
            if (relationship.otherEntity.primaryKey?.composite) {
              throw new Error(
                `Relationships to entities with a composite primary key are not supported yet (${entity.name} -> ${relationship.otherEntity.name}).`,
              );
            }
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
      cleanupTask,
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '9.2.1': [
            [application.applicationTypeMicroservice && application.microfrontend, `${application.srcMainResources}static/index.html`],
          ],
        });
        if (control.isJhipsterVersionLessThan('9.5.1')) {
          // The sample KeyStore was renamed: the one of the project is kept, under its new name.
          const oldKeyStoreFile = this.destinationPath(`${application.srcMainResources}config/tls/keystore.p12`);
          const keyStoreFile = this.destinationPath(`${application.srcMainResources}config/tls/keystore-samples.p12`);
          if (this.fs.exists(oldKeyStoreFile) && !this.fs.exists(keyStoreFile)) {
            this.fs.move(oldKeyStoreFile, keyStoreFile);
          } else {
            this.removeFile(oldKeyStoreFile);
          }
        }
      },
      async writeFiles({ application }) {
        return this.writeFiles({
          sections: serverFiles,
          context: application,
        });
      },
      generateKeyStore({ application }) {
        const keyStoreFile = this.destinationPath(`${application.srcMainResources}config/tls/keystore-samples.p12`);
        if (this.fakeKeytool) {
          this.writeDestination(keyStoreFile, 'fake key-tool');
        } else if (this.fs.exists(keyStoreFile)) {
          // A write once file, written back as it is: the KeyStore is told apart from the files no generator writes.
          this.writeDestination(keyStoreFile, this.fs.read(keyStoreFile, { raw: true }), { metadata: { writeOnce: true } });
          this.log.info(`KeyStore '${keyStoreFile}' already exists. Leaving unchanged.`);
        } else {
          // Written through the in-memory file system, the KeyStore goes through the commit pipeline like any other
          // generated file, `--export-application` included.
          const creationTimestamp = this.options.reproducibleSecrets ? this.jhipsterConfig.creationTimestamp : undefined;
          this.writeDestination(keyStoreFile, createKeyStore({ packageName: application.packageName!, creationTimestamp }), {
            metadata: { writeOnce: true },
          });
          this.log.info(`KeyStore '${keyStoreFile}' generated successfully.`);
        }
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      ...writeEntityFiles(),
    });
  }

  get [BaseApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      overrideManagedVersions({ source }) {
        if (this.useVersionPlaceholders) return;
        for (const [property, value] of Object.entries(springBootDependenciesOverrides.properties)) {
          source.addJavaProperty!({ property, value });
        }
      },
      baseDependencies({ application, source }) {
        source.addSpringBootModule!(
          'spring-boot-configuration-processor',
          'spring-boot-starter',
          'spring-boot-starter-actuator',
          'spring-boot-starter-aspectj',
          'spring-boot-starter-jackson',
          'spring-boot-starter-jackson-test',
          'spring-boot-starter-mail',
          'spring-boot-starter-security',
          'spring-boot-starter-security-test',
          'spring-boot-starter-test',
          'spring-boot-starter-thymeleaf',
          'spring-boot-starter-tomcat',
          'spring-boot-starter-validation',
          `spring-boot-starter-web${application.reactive ? 'flux' : ''}`,
          `spring-boot-starter-web${application.reactive ? 'flux' : 'mvc'}-test`,
          'spring-boot-test',
        );
      },
      addJHipsterBomDependencies({ application, source }) {
        const { jhipsterDependenciesVersion } = application;

        if (application.reactive && application.graalvmSupport) {
          source.addNativeHint!({
            advanced: [
              // Tomcat
              'hints.reflection().registerType(org.apache.catalina.connector.RequestFacade.class, (hint) -> hint.withMembers(MemberCategory.DECLARED_FIELDS));',
              'hints.reflection().registerType(org.apache.catalina.connector.ResponseFacade.class, (hint) -> hint.withMembers(MemberCategory.DECLARED_FIELDS));',
            ],
          });
        }
        source.addJavaDefinitions?.({
          dependencies: [{ groupId: 'tech.jhipster', artifactId: 'jhipster-framework', version: jhipsterDependenciesVersion! }],
          mavenDefinition: {
            properties: [
              {
                property: 'spring-boot.version',
                // eslint-disable-next-line no-template-curly-in-string
                value: '${project.parent.version}',
              },
            ],
          },
        });
      },
      blockHound({ application, source }) {
        if (!application.reactive) return;

        source.addAllowBlockingCallsInside!({ classPath: 'java.util.UUID', method: 'randomUUID' });
        source.addAllowBlockingCallsInside!({
          classPath: 'org.springframework.validation.beanvalidation.SpringValidatorAdapter',
          method: 'validate',
        });
        source.addAllowBlockingCallsInside!({
          classPath: 'org.springframework.web.method.annotation.HandlerMethodValidator',
          method: 'validateArguments',
        });
        // The method validation of a @Validated resource, like the email of a password reset, loads the messages bundle at its first error.
        source.addAllowBlockingCallsInside!({
          classPath: 'org.springframework.validation.beanvalidation.MethodValidationAdapter',
          method: 'invokeValidatorForArguments',
        });
        source.addAllowBlockingCallsInside!({
          classPath: `${application.packageName}.service.MailService`,
          method: 'sendEmailFromTemplate',
        });
        source.addAllowBlockingCallsInside!({
          classPath: `${application.packageName}.security.DomainUserDetailsService`,
          method: 'createSpringSecurityUser',
        });
        source.addAllowBlockingCallsInside!({
          classPath: 'org.springframework.web.reactive.result.method.InvocableHandlerMethod',
          method: 'invoke',
        });
      },
      addLogstashEncoder({ application, source }) {
        // Writes the logs in json and sends them to logstash, optional in jhipster-framework.
        source.addJavaDependencies?.([
          {
            groupId: 'net.logstash.logback',
            artifactId: 'logstash-logback-encoder',
            version: application.javaDependencies['logstash-logback-encoder'],
          },
        ]);
      },
      addSpringdoc({ application, source }) {
        const springdocDependency = `springdoc-openapi-starter-${application.reactive ? 'webflux' : 'webmvc'}-api`;
        source.addJavaDependencies?.([
          { groupId: 'org.springdoc', artifactId: springdocDependency, version: application.javaDependencies.springdoc },
        ]);
        if (application.reactive) {
          source.addAllowBlockingCallsInside?.({ classPath: 'org.springdoc.core.service.OpenAPIService', method: 'build' });
          source.addAllowBlockingCallsInside?.({ classPath: 'org.springdoc.core.service.OpenAPIService', method: 'getWebhooksClasses' });
          source.addAllowBlockingCallsInside?.({ classPath: 'org.springdoc.core.service.AbstractRequestService', method: 'build' });
        }
      },
      addSpringSnapshotRepository({ application, source }) {
        if (application.buildToolMaven) {
          if (application.addSpringMilestoneRepository) {
            const springRepository = {
              id: 'spring-milestone',
              name: 'Spring Milestones',
              url: 'https://repo.spring.io/milestone',
            };
            source.addMavenPluginRepository?.(springRepository);
            source.addMavenRepository?.(springRepository);
            source.addSpringBootModule?.('spring-boot-properties-migrator');
          }
          if (application.addSpringSnapshotRepository) {
            const snapshotRepository = {
              id: 'spring-snapshot',
              url: 'https://repo.spring.io/snapshot',
              releasesEnabled: false,
              snapshotsEnabled: true,
            };
            source.addMavenPluginRepository?.(snapshotRepository);
            source.addMavenRepository?.(snapshotRepository);
            source.addSpringBootModule?.('spring-boot-properties-migrator');
          }
        } else if (application.buildToolGradle) {
          // The libraries of JHipster built locally are resolved from the local maven repository alone: a repository before it
          // that fails, like Maven Central answering 429, fails their resolution instead of falling back to the next one.
          const mavenLocalRepository =
            application.jhipsterDependenciesVersion?.includes('-CICD') ?
              `exclusiveContent {
    forRepository {
        mavenLocal()
    }
    filter {
        includeGroup "tech.jhipster"
    }
}`
            : '// mavenLocal()';
          source.addGradleRepository?.({
            repository: `// Local maven repository is required for libraries built locally with maven like development jhipster-bom.
${mavenLocalRepository}`,
          });
          if (application.addSpringMilestoneRepository) {
            source.addGradlePluginManagementRepository?.({ repository: 'mavenCentral()' });

            const milestoneRepository = { url: 'https://repo.spring.io/milestone' };
            source.addGradleMavenRepository?.(milestoneRepository);
            source.addGradlePluginManagementRepository?.(milestoneRepository);
          }
          if (application.addSpringSnapshotRepository) {
            source.addGradlePluginManagementRepository?.({ repository: 'mavenCentral()' });

            const snapshotRepository = { url: 'https://repo.spring.io/snapshot' };
            source.addGradlePluginManagementRepository?.(snapshotRepository);
            source.addGradleRepository?.({
              repository: `maven {
    url "https://repo.spring.io/snapshot"
    mavenContent {
        snapshotsOnly()
    }
}`,
            });
          }
        }
      },
      addSpringBootPlugin({ application, source }) {
        if (application.buildToolGradle) {
          source.applyFromGradle!({ script: 'gradle/spring-boot.gradle' });
          source.addGradleDependencyCatalogPlugins?.([
            {
              pluginName: 'gradle-git-properties',
              id: 'com.gorylenko.gradle-git-properties',
              version: application.javaDependencies['gradle-git-properties'],
              addToBuild: true,
            },
            {
              pluginName: 'spring-boot',
              id: 'org.springframework.boot',
              version: application.javaDependencies['spring-boot'],
              addToBuild: true,
            },
          ]);
        }
      },
      addSpringBootCompose({ application, source }) {
        if (!application.dockerServices?.length) return;

        source.addMainLog!({ name: 'org.springframework.boot.docker', level: 'WARN' });
        source.addMainLog!({ name: 'java.lang.ProcessBuilder', level: 'INFO' });

        const dockerComposeArtifact = { groupId: 'org.springframework.boot', artifactId: 'spring-boot-docker-compose' };
        if (application.buildToolGradle) {
          source.addGradleDependency!({ ...dockerComposeArtifact, scope: 'developmentOnly' });
        } else if (application.buildToolMaven) {
          // Add dependency to profile due to jib issue https://github.com/GoogleContainerTools/jib-extensions/issues/158
          source.addMavenDefinition!({
            profiles: [
              {
                id: 'docker-compose',
                content: `
                <activation>
                  <activeByDefault>true</activeByDefault>
                </activation>`,
              },
            ],
          });
          source.addMavenDependency!({ inProfile: 'docker-compose', ...dockerComposeArtifact, optional: true });
        }
      },
      sonar({ application, source }) {
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S125',
          ruleKey: 'xml:S125',
          resourceKey: `${application.srcMainResources}logback-spring.xml`,
          comment: `Rule xml:S125 is ignored, we provide commented examples`,
        });

        if (!application.authenticationUsesCsrf && application.generateAuthenticationApi) {
          (source as CommonSource).ignoreSonarRule?.({
            ruleId: 'S4502',
            ruleKey: 'java:S4502',
            resourceKey: `${application.javaPackageSrcDir}config/SecurityConfiguration.java`,
            comment: `Rule java:S4502 is ignored, as for JWT tokens we are not subject to CSRF attack`,
          });
        }

        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S4684',
          ruleKey: 'java:S4684',
          resourceKey: `${application.javaPackageSrcDir}web/rest/**/*`,
          comment: `Rule java:S4684`,
        });

        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S5145',
          ruleKey: 'javasecurity:S5145',
          resourceKey: `${application.javaPackageSrcDir}**/*`,
          comment: `Rule java:S5145 is ignored, as we use log filter to format log messages`,
        });

        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S6437',
          ruleKey: 'java:S6437',
          resourceKey: `${application.srcMainResources}config/application-secret-samples.yml`,
          comment: `Rule java:S6437 is ignored, hardcoded passwords are provided for development purposes`,
        });
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S6437-2',
          ruleKey: 'java:S6437',
          resourceKey: `${application.srcMainResources}config/application-tls-samples.yml`,
          comment: `Rule java:S6437 is ignored, hardcoded passwords are provided for development purposes`,
        });
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S6418',
          ruleKey: 'yaml:S6418',
          resourceKey: `${application.srcMainResources}config/application-secret-samples.yml`,
          comment: `Rule yaml:S6418 is ignored, hardcoded passwords are provided for development and testing purposes`,
        });
      },
      dependencies({ application, source }) {
        source.addJavaDefinitions!(
          {
            versions: [
              { name: 'mapstruct', version: application.javaDependencies.mapstruct },
              { name: 'archunit-junit5', version: application.javaDependencies['archunit-junit5'] },
            ],
            dependencies: [
              { groupId: 'io.micrometer', artifactId: 'micrometer-registry-prometheus' },
              { groupId: 'org.apache.commons', artifactId: 'commons-lang3' },
              { groupId: 'org.mapstruct', artifactId: 'mapstruct', versionRef: 'mapstruct' },
              { groupId: 'org.mapstruct', artifactId: 'mapstruct-processor', versionRef: 'mapstruct', scope: 'annotationProcessor' },
              { groupId: 'org.springframework.security', artifactId: 'spring-security-test', scope: 'test' },
              {
                scope: 'test',
                groupId: 'com.tngtech.archunit',
                artifactId: 'archunit-junit5-api',
                versionRef: 'archunit-junit5',
                exclusions: [{ groupId: 'org.slf4j', artifactId: 'slf4j-api' }],
              },
              {
                scope: 'testRuntimeOnly',
                groupId: 'com.tngtech.archunit',
                artifactId: 'archunit-junit5-engine',
                versionRef: 'archunit-junit5',
                exclusions: [{ groupId: 'org.slf4j', artifactId: 'slf4j-api' }],
              },
            ],
          },
          {
            condition: application.reactive,
            versions: [
              { name: 'blockhound-junit-platform', version: application.javaDependencies['blockhound-junit-platform'] },
              { name: 'micrometer-context-propagation', version: application.javaDependencies['micrometer-context-propagation'] },
            ],
            dependencies: [
              { groupId: 'io.netty', artifactId: 'netty-tcnative-boringssl-static', scope: 'runtime' },
              { groupId: 'io.micrometer', artifactId: 'context-propagation', versionRef: 'micrometer-context-propagation' },
              {
                groupId: 'io.projectreactor.tools',
                artifactId: 'blockhound-junit-platform',
                versionRef: 'blockhound-junit-platform',
                scope: 'test',
              },
              { groupId: 'org.springframework.data', artifactId: 'spring-data-commons' },
            ],
          },
          {
            condition: application.addSpringMilestoneRepository,
            dependencies: [{ groupId: 'org.springframework.boot', artifactId: 'spring-boot-properties-migrator', scope: 'runtime' }],
          },
        );

        if (application.buildToolGradle && application.reactive) {
          this.editFile('build.gradle', {
            needle: 'gradle-dependency',
            contentToAdd: `OperatingSystem os = org.gradle.nativeplatform.platform.internal.DefaultNativePlatform.getCurrentOperatingSystem();
Architecture arch = org.gradle.nativeplatform.platform.internal.DefaultNativePlatform.getCurrentArchitecture();
if (os.isMacOsX() && !arch.isAmd64()) {
    implementation("io.netty:netty-resolver-dns-native-macos") {
        artifact {
            classifier = "osx-aarch_64"
        }
    }
}`,
          });
        } else if (application.buildToolMaven) {
          source.addJavaDefinitions!({
            condition: application.reactive,
            dependencies: [{ groupId: 'io.netty', artifactId: 'netty-resolver-dns-native-macos', classifier: 'osx-aarch_64' }],
          });
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get end() {
    return this.asEndTaskGroup({
      end({ application, control }) {
        const { buildToolExecutable } = application;
        this.log.ok(`Spring Boot ${application.springBootDependencies['spring-boot-dependencies']} application generated successfully.`);

        if (application.dockerServices?.length && !this.skipEnvironmentChecks && !control.environmentHasDockerCompose) {
          const dockerComposeCommand = chalk.yellow.bold('docker compose');
          this.log('');
          this.log
            .warn(`${dockerComposeCommand} command was not found in your environment. The generated Spring Boot application uses ${dockerComposeCommand} integration by default. You can disable it by setting
${chalk.yellow.bold(`
spring:
  docker:
    compose:
      enabled: false
`)}
in your ${chalk.yellow.bold(`${application.srcMainResources}config/application.yml`)} file or removing 'spring-boot-docker-compose' dependency.
`);
        }

        let logMsgComment = '';
        if (isWin32) {
          logMsgComment = ` (${chalk.yellow.bold(buildToolExecutable)} if using Windows Command Prompt)`;
        }
        this.log.log(
          chalk.green(`  Run your Spring Boot application:\n  ${chalk.yellow.bold(`./${buildToolExecutable}`)}${logMsgComment}`),
        );
      },
    });
  }

  get [BaseApplicationGenerator.END]() {
    return this.end;
  }
}
