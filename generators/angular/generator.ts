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
import path from 'node:path';

import chalk from 'chalk';
import { isFileStateModified } from 'mem-fs-editor/state';
import pluralize from 'pluralize';

import { clientFrameworkTypes } from '../../lib/jhipster/index.ts';
import { mutateData, mutateDefaults } from '../../lib/utils/index.ts';
import BaseApplicationGenerator from '../base-application/index.ts';
import { createNeedleCallback } from '../base-core/support/index.ts';
import { generateEntityClientEnumImports as getClientEnumImportsFormat } from '../client/support/index.ts';
import { defaultLanguage } from '../languages/support/index.ts';
import type { Config as SpringBootConfig } from '../spring-boot/types.d.ts';

import cleanupOldFilesTask from './cleanup.ts';
import { cleanupEntitiesFiles, postWriteEntitiesFiles, writeEntitiesFiles } from './entity-files-angular.ts';
import { writeFiles } from './files-angular.ts';
import {
  addAdminEntitiesRoute,
  addEntitiesRoute,
  addIconImport,
  addItemToAccountMenu,
  addItemToAdminMenu,
  addRoute,
  addToEntitiesMenu,
  isAdminPageEntity,
  isTranslatedAngularFile,
  translateAngularFilesTransform,
} from './support/index.ts';
import type {
  AngularFieldClientConstant,
  Application as AngularApplication,
  Config as AngularConfig,
  Entity as AngularEntity,
  Options as AngularOptions,
  Source as AngularSource,
} from './types.ts';

const { ANGULAR } = clientFrameworkTypes;

/**
 * Client constants backing the values of `clientConstantsAsValues` fields, by field type.
 */
const angularClientConstants: Record<string, AngularFieldClientConstant> = {
  Languages: {
    angularConstantName: 'LANGUAGES',
    angularConstantImportPath: 'app/config',
    angularConstantTsType: '(typeof LANGUAGES)[number]',
    angularConstantValues: 'LANGUAGES',
    angularConstantLabelPipe: { name: 'findLanguageFromKey', importName: 'FindLanguageFromKeyPipe', importPath: 'app/shared/language' },
  },
  Authority: {
    angularConstantName: 'Authority',
    angularConstantImportPath: 'app/shared/jhipster/constants',
    angularConstantTsType: 'string',
    angularConstantValues: 'Object.values(Authority)',
  },
};

export class AngularApplicationGenerator extends BaseApplicationGenerator<
  AngularEntity,
  AngularApplication,
  AngularConfig,
  AngularOptions,
  AngularSource
> {}

export default class AngularGenerator extends AngularApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('angular');
    if (!this.delegateToBlueprint) {
      await this.dependsOnJHipster('jhipster:client:i18n');
      await this.dependsOnJHipster('client');
      await this.dependsOnJHipster('languages');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      migrateToEsbuild() {
        // @ts-expect-error renamed option
        if (this.jhipsterConfig.clientBundler === 'experimentalEsbuild' || this.jhipsterConfig.clientBundler === 'webpack') {
          // Webpack support was replaced with esbuild.
          delete this.jhipsterConfig.clientBundler;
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
        await this.composeWithJHipster('jhipster:javascript-simple-application:eslint');
        await this.composeWithJHipster('jhipster:client:common');
        if (this.jhipsterConfigWithDefaults.skipServer) {
          // A client without a backend is analysed by the npm scanner, a backend composing Sonar otherwise.
          await this.composeWithJHipster('jhipster:javascript-simple-application:sonar');
        }
        if ((this.jhipsterConfigWithDefaults as SpringBootConfig).websocket === 'spring-websocket') {
          await this.composeWithJHipster('jhipster:client:encode-csrf-token');
        }
      },
    });
  }

  get [BaseApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadPackageJson({ application }) {
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('angular', 'resources', 'package.json'),
        );
      },
      applicationDefaults({ application, applicationDefaults }) {
        applicationDefaults({
          __override__: true,
          webappEnumerationsDir: app => `${app.clientSrcDir}app/entities/enumerations/`,
          angularLocaleId: app => app.nativeLanguageDefinition.angularLocale ?? defaultLanguage.angularLocale!,
        });
        application.prettierExtensions.push('html', 'css', 'scss');
        application.prettierFolders.push('build-plugins/**/');
      },
      javaNodeBuildPaths({ application }) {
        application.javaNodeBuildPaths?.push('angular.json', 'tsconfig.json', 'tsconfig.app.json', 'build-plugins/');
        if (application.microfrontend) {
          application.javaNodeBuildPaths?.push('federation.config.ts', 'tsconfig.federation.json');
        }
        if (application.enableI18nRTL) {
          application.javaNodeBuildPaths?.push('postcss.conf.json');
        }
      },
      addNeedles({ source, application }) {
        source.addEntitiesToClient = param => {
          const routeTemplatePath = `${param.application.clientSrcDir}app/entities/entity.routes.ts`;
          const ignoreNonExistingRoute = chalk.yellow(`Route(s) not added to ${routeTemplatePath}.`);
          const addRouteCallback = addEntitiesRoute(param);
          this.editFile(routeTemplatePath, { ignoreNonExisting: ignoreNonExistingRoute }, addRouteCallback);
          if (param.entities.some(entity => isAdminPageEntity(application, entity))) {
            const adminRoutesPath = `${param.application.clientSrcDir}app/admin/admin.routes.ts`;
            this.editFile(
              adminRoutesPath,
              { ignoreNonExisting: chalk.yellow(`Route(s) not added to ${adminRoutesPath}.`) },
              addAdminEntitiesRoute(param),
            );
          }

          if (application.exposeMicrofrontend) {
            const adminEntities = application.applicationTypeMicroservice ? [] : param.entities.filter(entity => entity.adminEntity);
            if (adminEntities.length > 0) {
              const navbarPath = `${application.clientSrcDir}app/layouts/navbar/navbar.html`;
              const ignoreNonExisting = chalk.yellow('Reference to entities not added to menu.');
              this.editFile(navbarPath, { ignoreNonExisting }, addToEntitiesMenu({ ...param, entities: adminEntities }));
            }
            this.editFile(
              `${application.clientSrcDir}app/entities/entity-navbar-items.ts`,
              createNeedleCallback({
                needle: 'add-entity-navbar',
                contentToAdd: param.entities
                  .filter(entity => !adminEntities.includes(entity))
                  .map(entity => ({
                    contentToCheck: `route: '/${entity.entityPage}',`,
                    content: `{
  name: '${entity.entityAngularName}',
  route: '/${entity.entityPage}',${
    application.enableTranslation ?
      `
  translationKey: '${entity.entityTranslationKeyMenuPath}',`
    : ''
  }
  },`,
                  })),
              }),
            );
          } else {
            const filePath = `${application.clientSrcDir}app/layouts/navbar/navbar.html`;
            const ignoreNonExisting = chalk.yellow('Reference to entities not added to menu.');
            const editCallback = addToEntitiesMenu(param);
            this.editFile(filePath, { ignoreNonExisting }, editCallback);
          }
        };

        source.addAdminRoute = args =>
          this.editFile(
            `${application.clientSrcDir}app/admin/admin.routes.ts`,
            addRoute({
              needle: 'add-admin-route',
              ...args,
            }),
          );

        source.addItemToAdminMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/layouts/navbar/navbar.html`,
            addItemToAdminMenu({
              enableTranslation: application.enableTranslation,
              jhiPrefix: application.jhiPrefix,
              ...args,
            }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addItemToAccountMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/layouts/navbar/navbar.html`,
            addItemToAccountMenu({
              enableTranslation: application.enableTranslation,
              jhiPrefix: application.jhiPrefix,
              ...args,
            }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addIconImport = args => {
          const iconsPath = `${application.clientSrcDir}app/config/font-awesome-icons.ts`;
          const ignoreNonExisting = this.ignoreNeedlesError && 'Icon imports not updated with icon';
          this.editFile(iconsPath, { ignoreNonExisting }, addIconImport(args));
        };
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      async composeSpringBoot({ application }) {
        if (application.backendTypeSpringBoot) {
          await this.composeWithJHipster('jhipster:client:spring-boot');
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      prepareEntity({ entity }) {
        const asAuthorities = (authorities: string[]): string | undefined =>
          authorities.length > 0 ? authorities.map(auth => `'${auth}'`).join(', ') : undefined;
        mutateData(entity, {
          entityAngularAuthorities: asAuthorities(entity.entityAuthority?.split(',') ?? []),
          entityAngularReadAuthorities: asAuthorities([
            ...(entity.entityAuthority?.split(',') ?? []),
            ...(entity.entityReadAuthority?.split(',') ?? []),
          ]),
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareField({ field }) {
        if (field.clientConstantsAsValues) {
          const angularFieldClientConstant = angularClientConstants[field.fieldType];
          if (!angularFieldClientConstant) {
            throw new Error(`Field type '${field.fieldType}' has no Angular client constant to back its values`);
          }
          field.angularFieldClientConstant = angularFieldClientConstant;
          field.tsType = angularFieldClientConstant.angularConstantTsType;
        }
        mutateData(field, {
          angularFieldNameSingular: ({ fieldName }) => pluralize.singular(fieldName),
          fieldTsDefaultValue: ({ fieldTsDefaultValue, defaultValue, fieldTypeCharSequence, fieldTypeTemporal, fieldIsEnum }) => {
            let returnValue: string | undefined;
            if (fieldTsDefaultValue !== undefined || defaultValue !== undefined) {
              let fieldDefaultValue;
              if (fieldTsDefaultValue === undefined) {
                fieldDefaultValue = defaultValue;
              } else {
                fieldDefaultValue = fieldTsDefaultValue;
              }

              fieldDefaultValue = String(fieldDefaultValue).replace(/'/g, String.raw`\'`);

              // The dates of the entity are the strings of the REST API.
              if (fieldTypeCharSequence || fieldIsEnum || fieldTypeTemporal) {
                returnValue = `'${fieldDefaultValue}'`;
              } else {
                returnValue = fieldDefaultValue;
              }
            }
            return returnValue;
          },
          fieldValidateRulesPatternAngular: ({ fieldValidateRulesPattern }) =>
            fieldValidateRulesPattern?.replace(/\\\\/g, '\\').replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      prepareRelationship({ entity, relationshipDefaults }) {
        relationshipDefaults({
          propertyTsType: ({ otherEntity, relationshipSerializePrimaryKeyOnly }) =>
            relationshipSerializePrimaryKeyOnly ? otherEntity.primaryKey!.tsType : `I${otherEntity.entityAngularName}`,
          relationshipShouldUsePick: ({ otherEntity, relationshipSerializePrimaryKeyOnly }) =>
            !relationshipSerializePrimaryKeyOnly &&
            !entity.builtInUserManagement &&
            !otherEntity.embedded &&
            (entity.dtoAny || otherEntity.builtInUser),
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      prepareEnumImports({ entity }) {
        mutateDefaults(entity, {
          entityClientEnumImports: ({ fields }) => getClientEnumImportsFormat(fields, ANGULAR),
        });
      },
      preparePrimaryKeyNames({ entity }) {
        mutateDefaults(entity, {
          angularPrimaryKeyNames: ({ primaryKey }) => primaryKey?.fields.map(field => `'${field.fieldName}'`).join(' | '),
          angularInterfaceName: ({ entityAngularName }) => `I${entityAngularName}`,
        });
      },
      prepareTranslationPipeUsage({ application: { enableTranslation }, entity }) {
        mutateData(entity as AngularEntity & { searchEngineAny?: boolean }, {
          angularEntityDetailsRequiresTranslationPipe: ({ fields }) =>
            enableTranslation && fields.some(field => !field.hidden && Boolean(field.documentation)),
          angularEntityUpdateRequiresTranslationPipe: ({ angularEntityDetailsRequiresTranslationPipe, fields }) =>
            Boolean(angularEntityDetailsRequiresTranslationPipe) ||
            (enableTranslation && fields.some(field => !field.hidden && field.fieldIsEnum && !field.clientConstantsAsValues)),
          angularEntityListRequiresTranslationPipe: ({ searchEngineAny, relationships }) =>
            enableTranslation &&
            (searchEngineAny ||
              relationships.some(
                relationship =>
                  !relationship.otherEntity.embedded &&
                  relationship.otherEntity.jpaMetamodelFiltering &&
                  relationship.otherEntity.paginationPagination &&
                  relationship.collection &&
                  !relationship.persistableRelationship,
              )),
        });
      },
      prepareFormEmptyValues({ entity }) {
        for (const field of entity.fields) {
          mutateData(field, {
            __override__: false,
            angularFormKeepsEmptyValue: ({
              fieldValidationRequired,
              id,
              clientConstantsAsValues,
              fieldTypeBoolean,
              fieldTypeString,
              blobContentTypeText,
            }) =>
              !fieldValidationRequired &&
              !id &&
              !clientConstantsAsValues &&
              Boolean(fieldTypeBoolean || fieldTypeString || blobContentTypeText),
          });
        }
        mutateData(entity, {
          __override__: false,
          angularFormKeepsEmptyValues: ({ fields }) => fields.some(field => field.angularFormKeepsEmptyValue),
        });
      },
      prepareSortBy({ entity }) {
        // The server sorts the parts of a composite primary key by the path of the property in its embedded id.
        const embeddedIdName = entity.primaryKey?.composite ? entity.primaryKey.name : undefined;
        for (const field of entity.fields) {
          mutateDefaults(field, {
            angularSortBy: ({ fieldName, id }) => (id && embeddedIdName ? `${embeddedIdName}.${fieldName}` : fieldName),
          });
        }
      },
      prepareServerErrors({ entity }) {
        for (const field of entity.fields) {
          mutateDefaults(field, {
            angularShowsServerError: ({ hidden, readonly, id, autoGenerate }) => !hidden && !readonly && !(id && autoGenerate),
          });
        }
        for (const relationship of entity.relationships) {
          mutateDefaults(relationship, {
            angularShowsServerError: ({ otherEntity, persistableRelationship }) =>
              Boolean(otherEntity.primaryKey && persistableRelationship),
          });
        }
        mutateDefaults(entity, {
          angularServerErrorProperties: ({ fields, relationships }) => [
            ...fields.filter(field => field.angularShowsServerError).map(field => field.fieldName),
            ...relationships.filter(relationship => relationship.angularShowsServerError).map(relationship => relationship.propertyName),
          ],
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      prepareEntitySamples({ entities }) {
        for (const entity of entities) {
          // The model types the dates as the strings of the REST API, the samples of the client as dayjs: a date stays
          // its text, a date and time is the ISO text the form gives back from its input, in UTC.
          const toAngularSample = (sample?: string) =>
            sample
              ?.replaceAll(/dayjs\('(\d{4}-\d{2}-\d{2})'\)/g, "'$1'")
              .replaceAll(/dayjs\('(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})'\)/g, "'$1:00.000Z'");
          entity.angularTsSampleWithFullData = toAngularSample(entity.tsSampleWithFullData);
          entity.angularTsSampleWithRequiredData = toAngularSample(entity.tsSampleWithRequiredData);
          entity.angularTsSampleWithPartialData = toAngularSample(entity.tsSampleWithPartialData);
          entity.angularTsSampleWithNewData = toAngularSample(entity.tsSampleWithNewData);
        }
      },
      queueTranslateTransform({ application }) {
        const { enableTranslation, jhiPrefix } = application;
        this.queueTransformStream(
          {
            name: 'translating angular application',
            filter: file => isFileStateModified(file) && file.path.startsWith(this.destinationPath()) && isTranslatedAngularFile(file),
            refresh: false,
          },
          translateAngularFilesTransform(application.getWebappTranslation!, { enableTranslation, jhiPrefix }),
        );
      },
    });
  }

  get [BaseApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '8.6.1': ['.eslintrc.json', '.eslintignore'],
          '8.7.4': [`${application.clientSrcDir}app/app.constants.ts`],
          '9.0.0-alpha.0': [
            // Try to remove possibles old eslint config files
            'eslint.config.js',
            'eslint.config.mjs',
            `${application.clientRootDir}build-plugins/define-esbuild.mjs`,
            `${application.clientRootDir}build-plugins/i18n-esbuild.mjs`,
            [
              !application.microfrontend || !application.applicationTypeMicroservice,
              `${application.clientSrcDir}app/entities/entity-navbar-items.ts`,
            ],
            `${application.clientSrcDir}app/config/uib-pagination.config.ts`,
          ],
          '9.1.1': [[application.enableTranslation, `${application.clientSrcDir}app/shared/language/translation.module.ts`]],
          '8.0.0-beta.1': [
            `${application.clientRootDir}jest.js`,
            `${application.clientSrcDir}app/shared/shared.module.ts.ejs`,
            `${application.clientSrcDir}app/core/interceptor/index.ts.ejs`,
            `${application.clientSrcDir}default-test-providers.ts.ejs`,
            `${application.clientSrcDir}app/config/error.constants.ts`,
            `${application.clientSrcDir}app/config/authority.constants.ts`,
          ],
          '8.0.0-beta.4': [
            `${application.clientSrcDir}app/admin/user-management/user-management.route.ts`,
            `${application.clientSrcDir}app/admin/user-management/user-management.model.ts`,
            `${application.clientSrcDir}app/admin/user-management/list/user-management.html`,
            `${application.clientSrcDir}app/admin/user-management/list/user-management.spec.ts`,
            `${application.clientSrcDir}app/admin/user-management/list/user-management.ts`,
            `${application.clientSrcDir}app/admin/user-management/detail/user-management-detail.html`,
            `${application.clientSrcDir}app/admin/user-management/detail/user-management-detail.spec.ts`,
            `${application.clientSrcDir}app/admin/user-management/detail/user-management-detail.ts`,
            `${application.clientSrcDir}app/admin/user-management/update/user-management-update.html`,
            `${application.clientSrcDir}app/admin/user-management/update/user-management-update.spec.ts`,
            `${application.clientSrcDir}app/admin/user-management/update/user-management-update.ts`,
            `${application.clientSrcDir}app/admin/user-management/delete/user-management-delete-dialog.html`,
            `${application.clientSrcDir}app/admin/user-management/delete/user-management-delete-dialog.spec.ts`,
            `${application.clientSrcDir}app/admin/user-management/delete/user-management-delete-dialog.ts`,
            `${application.clientSrcDir}app/admin/user-management/service/user-management.service.spec.ts`,
            `${application.clientSrcDir}app/admin/user-management/service/user-management.service.ts`,
          ],
          '9.2.1': [
            `${application.clientSrcDir}app/core/config/application-config.service.ts`,
            `${application.clientSrcDir}app/core/config/application-config.service.spec.ts`,
            [application.clientBundlerEsbuild!, `${application.clientRootDir}build-plugins/package.json`],
            [
              application.clientBundlerEsbuild!,
              // Previously copied into the sources by build-plugins/define-esbuild.ts
              ...[
                'axios.min.js',
                'favicon-16x16.png',
                'favicon-32x32.png',
                'index.css',
                'swagger-ui.css',
                'swagger-ui-bundle.js',
                'swagger-ui-standalone-preset.js',
              ].map(file => `${application.clientSrcDir}swagger-ui/${file}`),
            ],
            [!application.authenticationTypeOauth2, `${application.clientSrcDir}app/login/login.model.ts`],
            [application.authenticationTypeOauth2, `${application.clientSrcDir}app/login/logout.model.ts`],
          ],
          '9.3.1': [
            // Webpack was replaced with esbuild
            `${application.clientRootDir}webpack/environment.js`,
            `${application.clientRootDir}webpack/package.json`,
            `${application.clientRootDir}webpack/proxy.conf.js`,
            `${application.clientRootDir}webpack/webpack.custom.js`,
            `${application.clientRootDir}webpack/logo-jhipster.png`,
            [application.microfrontend, `${application.clientRootDir}webpack/webpack.microfrontend.js`],
          ],
          '9.5.0': [
            `${application.clientSrcDir}app/admin/configuration/configuration.model.ts`,
            `${application.clientSrcDir}app/admin/health/health.model.ts`,
            `${application.clientSrcDir}app/admin/logs/log.model.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/jvm-memory/jvm-memory.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/jvm-memory/jvm-memory.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/jvm-threads/jvm-threads.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/jvm-threads/jvm-threads.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-cache/metrics-cache.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-cache/metrics-cache.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-datasource/metrics-datasource.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-datasource/metrics-datasource.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-endpoints-requests/metrics-endpoints-requests.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-endpoints-requests/metrics-endpoints-requests.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-garbagecollector/metrics-garbagecollector.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-garbagecollector/metrics-garbagecollector.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-modal-threads/metrics-modal-threads.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-modal-threads/metrics-modal-threads.spec.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-modal-threads/metrics-modal-threads.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-request/metrics-request.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-request/metrics-request.ts`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-system/metrics-system.html`,
            `${application.clientSrcDir}app/admin/metrics/blocks/metrics-system/metrics-system.ts`,
            `${application.clientSrcDir}app/admin/metrics/metrics.model.ts`,
          ],
        });
      },
      cleanupOldFilesTask,
      writeFiles,
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      cleanupEntitiesFiles,
      writeEntitiesFiles,
    });
  }

  get [BaseApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addPrettierConfig({ application, source }) {
        source.mergePrettierConfig?.({
          overrides: [{ files: path.posix.join(application.clientSrcDir, '**/*.html'), options: { parser: 'angular' } }],
        });
      },
      clientBundler({ application, source }) {
        const { enableTranslation, microfrontend } = application;
        source.mergeClientPackageJson!({
          dependencies: {
            ...(microfrontend ? { 'es-module-shims': null } : {}),
          },
          devDependencies: {
            '@angular/build': null,
            tinyglobby: null,
            ...(enableTranslation ? { '@types/folder-hash': null, 'folder-hash': null, deepmerge: null } : {}),
            ...(microfrontend ?
              {
                '@angular-architects/native-federation': null,
                '@angular-devkit/architect': null,
                '@softarc/native-federation-orchestrator': null,
              }
            : {
                '@angular-builders/custom-esbuild': null,
              }),
          },
        });
      },
      addWebsocketDependencies({ application, source }) {
        const { authenticationUsesCsrf, communicationSpringWebsocket, nodeDependencies } = application;
        const dependencies: Record<string, string> = {};
        if (communicationSpringWebsocket) {
          if (authenticationUsesCsrf) {
            dependencies['ngx-cookie-service'] = nodeDependencies['ngx-cookie-service'];
          }
          source.mergeClientPackageJson!({
            dependencies: {
              'sockjs-client': nodeDependencies['sockjs-client'],
              '@stomp/rx-stomp': nodeDependencies['@stomp/rx-stomp'],
              ...dependencies,
            },
            devDependencies: {
              '@types/sockjs-client': nodeDependencies['@types/sockjs-client'],
            },
          });
        }
      },
      sonar({ application, source }) {
        const { clientDistDir, clientSrcDir, clientI18nDir, temporaryDir } = application;
        source.addSonarProperties?.([
          { key: 'sonar.test.inclusions', value: `${clientSrcDir}app/**/*.spec.ts`, valueSep: ', ' },
          { key: 'sonar.testExecutionReportPaths', value: `${temporaryDir}test-results/TESTS-results-sonar-vitest.xml`, valueSep: ', ' },
          { key: 'sonar.javascript.lcov.reportPaths', value: `${temporaryDir}test-results/lcov-report/lcov.info`, valueSep: ', ' },
          {
            key: 'sonar.exclusions',
            value: `${clientSrcDir}content/**/*.*, ${clientI18nDir}*.ts, ${clientDistDir}**/*.*`,
            valueSep: ', ',
          },
        ]);
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return this.asPostWritingEntitiesTaskGroup({
      postWriteEntitiesFiles,
    });
  }

  get [BaseApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }

  get end() {
    return this.asEndTaskGroup({
      end({ application }) {
        this.log.ok(`Angular ${application.nodeDependencies['@angular/common']} application generated successfully.`);
        this.log.log(
          chalk.green(`  Start your Angular development server with:
  ${chalk.yellow.bold(`${application.nodePackageManager} start`)}
`),
        );
      },
    });
  }

  get [BaseApplicationGenerator.END]() {
    return this.end;
  }
}
