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

import chalk from 'chalk';
import { isFileStateModified } from 'mem-fs-editor/state';

import { clientFrameworkTypes, fieldTypes } from '../../lib/jhipster/index.ts';
import { mutateData, mutateDefaults } from '../../lib/utils/index.ts';
import BaseApplicationGenerator from '../base-application/generator.ts';
import { getEntityAuthorities } from '../base-application/support/index.ts';
import type { Field } from '../base-application/types.ts';
import { createNeedleCallback } from '../base-core/support/index.ts';
import {
  generateEntityClientEnumImports as getClientEnumImportsFormat,
  generateEntityClientFields as getHydratedEntityClientFields,
  generateEntityClientImports as formatEntityClientImports,
  isClientField,
} from '../client/support/index.ts';
import type { Field as ClientField } from '../client/types.ts';

import cleanupOldFilesTask from './cleanup.ts';
import { cleanupEntitiesFiles, postWriteEntityFiles, writeEntityFiles } from './entity-files-vue.ts';
import { writeFiles } from './files-vue.ts';
import {
  addAdminRoute,
  addIconImport,
  addItemToAccountMenu,
  addItemToAdminMenu,
  convertTranslationsSupport,
  isTranslatedVueFile,
  translateVueFilesTransform,
} from './support/index.ts';
import type {
  Application as VueApplication,
  Config as VueConfig,
  Entity as VueEntity,
  Features as VueFeatures,
  Field as VueField,
  Options as VueOptions,
  Source as VueSource,
  VueFieldClientConstant,
} from './types.ts';

const { CommonDBTypes } = fieldTypes;
const { VUE } = clientFrameworkTypes;
const TYPE_BOOLEAN = CommonDBTypes.BOOLEAN;

/**
 * Client constants backing the values of `clientConstantsAsValues` fields, by field type.
 */
const vueClientConstants: Record<string, VueFieldClientConstant> = {
  Languages: {
    vueConstantImport: "import languages from '@/config/languages';",
    vueConstantValues: 'Object.keys(languages())',
  },
  Authority: {
    vueConstantImport: "import { Authority } from '@/shared/jhipster/constants';",
    vueConstantValues: 'Object.values(Authority)',
  },
};

export class VueApplicationGenerator extends BaseApplicationGenerator<
  VueEntity,
  VueApplication,
  VueConfig,
  VueOptions,
  VueSource,
  VueFeatures
> {}

/** The rules of the field for useEntityValidation, as a TypeScript object literal. */
const validationRules = (field: VueField, login: boolean): string => {
  if (!field.clientFormValidate) return '{}';
  const rules = [
    (field.fieldValidationRequired || field.clientFormRequired) && 'required: true',
    field.fieldValidationEmail && 'email: true',
    field.fieldValidationMinLength && `minLength: ${field.fieldValidateRulesMinlength}`,
    field.fieldValidationMaxLength && `maxLength: ${field.fieldValidateRulesMaxlength}`,
    (field.fieldTypeInteger || field.fieldTypeLong) && 'integer: true',
    field.fieldValidationMin && `min: ${field.fieldValidateRulesMin}`,
    field.fieldValidationMax && `max: ${field.fieldValidateRulesMax}`,
    field.fieldValidationPattern &&
      // The comment disabling no-control-regex takes a line of its own, before the regular expression.
      `pattern: { ${field.fieldValidationPatternControlCharacters ? '\n// eslint-disable-next-line no-control-regex\n' : ''}regex: new RegExp('${field.fieldValidateRulesPatternVue}'), name: '${field.fieldNameHumanized}'${login ? ', login: true' : ''} }`,
  ].filter(Boolean);
  return rules.length > 0 ? `{ ${rules.join(', ')} }` : '{}';
};

/** A TypeScript expression of a value failing a validation of the field other than required, which an empty value fails. */
const invalidValue = (field: Field): string | undefined => {
  if (field.fieldValidationMaxLength) return `'x'.repeat(${Number(field.fieldValidateRulesMaxlength) + 1})`;
  if (field.fieldValidationMinLength && Number(field.fieldValidateRulesMinlength) > 1) return "'x'";
  if (field.fieldValidationMin) return `${Number(field.fieldValidateRulesMin) - 1}`;
  if (field.fieldValidationMax) return `${Number(field.fieldValidateRulesMax) + 1}`;
  if (field.fieldTypeInteger || field.fieldTypeLong) return '0.5';
  if (field.fieldValidationPattern) {
    try {
      const pattern = new RegExp(field.fieldValidateRulesPattern!);
      const value = ['\n', '!', ' ', 'x', '0'].find(value => !pattern.test(value));
      return value === undefined ? undefined : JSON.stringify(value);
    } catch {
      // A pattern JavaScript does not parse.
    }
  }
  return undefined;
};

export default class VueGenerator extends VueApplicationGenerator {
  constructor(args?: string[], options?: VueOptions, features?: VueFeatures) {
    super(args, options, { ...features, loadCommand: ['jhipster:server'] });
  }

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('vue');
    if (!this.delegateToBlueprint) {
      await this.dependsOnJHipster('jhipster:client:i18n');
      await this.dependsOnJHipster('client');
      await this.dependsOnJHipster('languages');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      migrateFromWebpack() {
        if (this.jhipsterConfig.clientBundler === 'webpack') {
          // Webpack support was removed, use the default bundler.
          this.jhipsterConfig.clientBundler = undefined;
          // Webpack dev server used a different port range, reset it to the new bundler default.
          this.jhipsterConfig.devServerPort = undefined;
        }
      },
      configureDevServerPort({ control }) {
        if (this.jhipsterConfig.devServerPort === undefined) return;
        if (control.isJhipsterVersionLessThan('8.7.4')) {
          // Migrate old devServerPort with new one
          const { applicationIndex = 0 } = this.jhipsterConfigWithDefaults;
          this.jhipsterConfig.devServerPort = 9000 + applicationIndex;
        }
      },
    });
  }

  get [VueApplicationGenerator.CONFIGURING]() {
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
        // The client of a websocket of the backend, whichever it is.
        const { websocket } = this.jhipsterConfigWithDefaults as { websocket?: string };
        if (websocket && websocket !== 'no') {
          await this.composeWithJHipster('jhipster:client:encode-csrf-token');
        }
      },
    });
  }

  get [VueApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadPackageJson({ application }) {
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('vue', 'resources', 'package.json'),
        );
      },
      applicationDefaults({ application, applicationDefaults }) {
        applicationDefaults({
          __override__: true,
          webappEnumerationsDir: app => `${app.clientSrcDir}app/entities/enumerations/`,
        });
        application.prettierFolders.push('build-plugins/**/');
      },
      javaNodeBuildPaths({ application }) {
        const { clientBundlerRsbuild, clientBundlerVite, microfrontend, enableTranslation, enableI18nRTL, javaNodeBuildPaths } =
          application;

        javaNodeBuildPaths?.push('tsconfig.json', 'tsconfig.app.json');
        if (enableTranslation && enableI18nRTL) {
          javaNodeBuildPaths?.push('postcss.config.ts');
        }
        if (microfrontend) {
          javaNodeBuildPaths?.push('module-federation.config.ts');
        }
        if (clientBundlerVite) {
          javaNodeBuildPaths?.push('vite.config.ts');
        }
        if (clientBundlerRsbuild) {
          javaNodeBuildPaths?.push('rsbuild.config.ts');
        }
      },
      prepareForTemplates({ application, source }) {
        application.prettierExtensions.push('html', 'vue', 'css', 'scss');

        source.addIconImport = args => {
          const ignoreNonExisting = this.ignoreNeedlesError && 'Icon imports not updated with icon';
          this.editFile(`${application.clientSrcDir}app/config/config.ts`, { ignoreNonExisting }, addIconImport(args));
        };

        source.addItemToAdminMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/layouts/navbar/navbar.vue`,
            addItemToAdminMenu({ enableTranslation: application.enableTranslation, ...args }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addAdminRoute = args => this.editFile(`${application.clientSrcDir}app/router/admin.ts`, addAdminRoute(args));

        source.addItemToAccountMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/layouts/navbar/navbar.vue`,
            addItemToAccountMenu({ enableTranslation: application.enableTranslation, ...args }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addEntitiesToClient = ({ application, entities }) => {
          const { enableTranslation } = application;
          for (const entity of entities) {
            const { entityVueAuthorities = "'ROLE_USER'", entityVueReadAuthorities = "'ROLE_USER'" } = entity as VueEntity;
            const {
              entityInstance,
              entityTsInstance = entityInstance,
              entityFolderName,
              entityFileName,
              entityNameHumanized,
              entityPage,
              entityTranslationKeyMenuPath,
              entityAngularName,
              readOnly,
            } = entity;
            // The pages of an entity of the administration are among the administration ones.
            const adminPage = Boolean(entity.adminEntity && !application.applicationTypeMicroservice);

            // The path of the route is relative to the one of the entities, the base name of a microservice included.
            const entityPath = adminPage ? entityPage : entityFileName;

            this.editFile(
              `${application.clientSrcDir}/app/entities/entities.routes.ts`,
              createNeedleCallback({
                needle: 'jhipster-needle-add-entity-to-router-import',
                contentToAdd: `const ${entityAngularName} = () => import('@/entities/${entityFolderName}/${entityFileName}.vue');${
                  readOnly ? '' : (
                    `
const ${entityAngularName}Update = () => import('@/entities/${entityFolderName}/${entityFileName}-update.vue');`
                  )
                }
const ${entityAngularName}Details = () => import('@/entities/${entityFolderName}/${entityFileName}-details.vue');
`,
                contentToCheck: `import('@/entities/${entityFolderName}/${entityFileName}.vue');`,
              }),
            );

            this.editFile(
              `${application.clientSrcDir}/app/entities/entities.routes.ts`,
              createNeedleCallback({
                needle: 'jhipster-needle-add-entity-to-router',
                contentToAdd: `{
  path: '${entityPath}',
  name: '${entityAngularName}',
  component: ${entityAngularName},
  meta: { authorities: [${entityVueReadAuthorities}] },
},${
                  readOnly ? '' : (
                    `
{
  path: '${entityPath}/new',
  name: '${entityAngularName}Create',
  component: ${entityAngularName}Update,
  meta: { authorities: [${entityVueAuthorities}] },
},
{
  path: '${entityPath}/:${entityInstance}Id/edit',
  name: '${entityAngularName}Edit',
  component: ${entityAngularName}Update,
  meta: { authorities: [${entityVueAuthorities}] },
},`
                  )
                }
{
  path: '${entityPath}/:${entityInstance}Id/view',
  name: '${entityAngularName}View',
  component: ${entityAngularName}Details,
  meta: { authorities: [${entityVueReadAuthorities}] },
},`,
                contentToCheck: `path: '${entityPath}'`,
              }),
            );

            const escapeRegExp = (value: string) => value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
            this.editFile(
              `${application.clientSrcDir}/app/entities/entities.vue`,
              (content: string) => {
                if (entityTsInstance === entityInstance) {
                  return content;
                }
                const serviceImportPattern = new RegExp(
                  String.raw`(\b${escapeRegExp(entityAngularName)}Service\s*,\s*\{\s*)${escapeRegExp(entityInstance)}ServiceKey(\s*\}\s*from\s*['"]\.\/${escapeRegExp(entityFolderName)}\/${escapeRegExp(entityFileName)}\.service['"])`,
                  'g',
                );
                const providePattern = new RegExp(
                  String.raw`(provide\(\s*)${escapeRegExp(entityInstance)}ServiceKey(\s*,\s*\(\)\s*=>\s*new\s+${escapeRegExp(entityAngularName)}Service\(\s*\)\s*\))`,
                  'g',
                );
                return content
                  .replaceAll(serviceImportPattern, `$1${entityTsInstance}ServiceKey$2`)
                  .replaceAll(providePattern, `$1${entityTsInstance}ServiceKey$2`);
              },
              createNeedleCallback({
                needle: 'jhipster-needle-add-entity-service-to-entities-component-import',
                contentToAdd: "import { provide } from 'vue';\n",
                contentToCheck: /import \{[^}]*\bprovide\b[^}]*\} from 'vue'/,
              }),
              createNeedleCallback({
                needle: 'jhipster-needle-add-entity-service-to-entities-component-import',
                contentToAdd: `import ${entityAngularName}Service, { ${entityTsInstance}ServiceKey } from './${entityFolderName}/${entityFileName}.service';`,
                contentToCheck: new RegExp(
                  String.raw`import\s+${escapeRegExp(entityAngularName)}Service\s*,\s*\{\s*${escapeRegExp(entityTsInstance)}ServiceKey\s*\}\s*from\s*['"]\.\/${escapeRegExp(entityFolderName)}\/${escapeRegExp(entityFileName)}\.service['"]`,
                ),
              }),
              createNeedleCallback({
                needle: 'add-entity-service-to-entities-component',
                contentToAdd: `provide(${entityTsInstance}ServiceKey, () => new ${entityAngularName}Service());`,
                contentToCheck: `provide(${entityTsInstance}ServiceKey,`,
              }),
            );

            const menuItem = `<b-dropdown-item to="/${entityPage}"${entity.adminEntity ? ' active-class="active"' : ''}>
  <font-awesome-icon icon="${entity.builtInUserManagement ? 'users' : 'asterisk'}" />
  <span>${enableTranslation ? `{{ $t('${entityTranslationKeyMenuPath}') }}` : entityNameHumanized}</span>
</b-dropdown-item>`;
            // Admin entities, like the authorities, go to the admin menu.
            this.editFile(
              entity.adminEntity ?
                `${application.clientSrcDir}/app/layouts/navbar/navbar.vue`
              : `${application.clientSrcDir}/app/entities/entities-menu.vue`,
              createNeedleCallback({
                needle: entity.adminEntity ? 'add-element-to-admin-menu' : 'add-entity-to-menu',
                contentToAdd: menuItem,
                contentToCheck: `<b-dropdown-item to="/${entityPage}"`,
              }),
            );
          }
        };
      },
    });
  }

  get [VueApplicationGenerator.PREPARING]() {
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

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      prepareField({ field }) {
        if (field.clientConstantsAsValues) {
          const vueFieldClientConstant = vueClientConstants[field.fieldType];
          if (!vueFieldClientConstant) {
            throw new Error(`Field type '${field.fieldType}' has no Vue client constant to back its values`);
          }
          field.vueFieldClientConstant = vueFieldClientConstant;
        }
        mutateData(field, {
          // Single-quoted string literal content of a RegExp.
          fieldValidateRulesPatternVue: ({ fieldValidateRulesPattern }) =>
            fieldValidateRulesPattern?.replaceAll('\\\\', '\\').replaceAll('\\', '\\\\').replaceAll("'", "\\'"),
        });
      },
    });
  }

  get [BaseApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      checkCompositePrimaryKey({ entity, entityName }) {
        // The Vue client addresses an entity by a single id.
        if (entity.primaryKey?.composite && !entity.embedded && !entity.skipClient) {
          throw new Error(`Composite primary keys are not supported by the Vue client yet (entity ${entityName}).`);
        }
      },
      prepareFieldValidation({ entity }) {
        for (const field of entity.fields) {
          mutateDefaults(field, {
            vueInvalidValue: () => (field.clientFormValidate ? invalidValue(field) : undefined),
            vueValidationRules: () => validationRules(field, Boolean(entity.builtInUserManagement && field.fieldName === 'login')),
          });
        }
      },
      prepareEntityModel({ entity }) {
        // The fields the clients skip are left out of the model.
        const fieldsWithoutId = entity.fields.filter(field => !field.id && isClientField(field));
        const formFields = entity.entityClientFormFields!;
        const editableCollectionFields = formFields.filter(field => field.clientConstantsAsValues && field.collection);
        // The relationships the update form shows, validates and loads the options of.
        const formRelationships = entity.relationships.filter(
          relationship => relationship.persistableRelationship && !relationship.otherEntity.embedded,
        );
        // The authorities of the routes, empty when they ask for none: the guard then asks for an authenticated user.
        const asAuthorities = (authorities: string[]): string => authorities.map(authority => `'${authority}'`).join(', ');
        const { authorities, readAuthorities } = getEntityAuthorities(entity);
        mutateDefaults(entity, {
          entityVueAuthorities: () => asAuthorities(authorities),
          entityVueReadAuthorities: () => asAuthorities(readAuthorities),
          entityClientFields: () =>
            this.generateEntityClientFields(
              entity.primaryKey,
              fieldsWithoutId,
              entity.relationships,
              entity.dto,
              'string',
              entity.embedded,
            ),
          entityClientImports: () => this.generateEntityClientImports(entity.relationships, entity.dto),
          entityClientFieldDefaultValues: () => this.generateEntityClientFieldDefaultValues(fieldsWithoutId),
          entityModelEnumImports: () => this.generateEntityClientEnumImports(fieldsWithoutId),
          entityClientEnumImports: () => this.generateEntityClientEnumImports(entity.fields),
          vueFormTimeFields: () => formFields.some(field => field.fieldTypeInstant || field.fieldTypeZonedDateTime),
          vueEditableCollectionFields: () => editableCollectionFields,
          vueFormRelationships: () => formRelationships,
          // The properties the update form shows the errors of the server for, which the toasts leave out.
          vueServerErrorProperties: () => [
            ...formFields.map(field => field.fieldName),
            ...formRelationships.map(relationship =>
              relationship.collection ? relationship.relationshipFieldNamePlural : relationship.relationshipFieldName,
            ),
          ],
          vueEditableCollections: () => [
            ...editableCollectionFields,
            ...entity.relationships.filter(
              relationship => !relationship.otherEntity.embedded && relationship.collection && relationship.persistableRelationship,
            ),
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
          // The model types the dates as the strings of the server, the samples of the client (written at default) as dayjs.
          const toVueSample = (sample?: string) => sample?.replaceAll(/dayjs\(('[^']*')\)/g, '$1');
          entity.vueTsSampleWithFullData = toVueSample(entity.tsSampleWithFullData);
          entity.vueTsSampleWithRequiredData = toVueSample(entity.tsSampleWithRequiredData);
          entity.vueTsSampleWithPartialData = toVueSample(entity.tsSampleWithPartialData);
        }
      },
      queueTranslateTransform({ application }) {
        const { clientI18nDir, enableTranslation, getWebappTranslation } = application;

        assert.ok(getWebappTranslation, 'getWebappTranslation is required');

        this.queueTransformStream(
          {
            name: 'translating vue application',
            filter: file => isFileStateModified(file) && file.path.startsWith(this.destinationPath()) && isTranslatedVueFile(file),
            refresh: false,
          },
          translateVueFilesTransform.call(this, { enableTranslation, getWebappTranslation }),
        );
        if (enableTranslation) {
          const { transform, isTranslationFile } = convertTranslationsSupport({ clientI18nDir });
          this.queueTransformStream(
            {
              name: 'converting vue translations',
              filter: file => isFileStateModified(file) && file.path.startsWith(this.destinationPath()) && isTranslationFile(file),
              refresh: false,
            },
            transform,
          );
        }
      },
    });
  }

  get [VueApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ control, application }) {
        await control.cleanupFiles({
          '9.5.1': [
            // The login modal was replaced with a login page
            `${application.clientSrcDir}app/account/login-modal.ts`,
            `${application.clientSrcDir}app/account/login-modal.spec.ts`,
            `${application.clientSrcDir}app/core/error/error-loading.vue`,
            `${application.clientSrcDir}app/core/error/error.component.spec.ts`,
            `${application.clientSrcDir}app/core/error/error.vue`,
            `${application.clientSrcDir}app/core/home/home.component.spec.ts`,
            `${application.clientSrcDir}app/core/home/home.vue`,
            `${application.clientSrcDir}app/core/jhi-footer/jhi-footer.vue`,
            `${application.clientSrcDir}app/core/jhi-navbar/jhi-navbar.component.spec.ts`,
            `${application.clientSrcDir}app/core/jhi-navbar/jhi-navbar.vue`,
            `${application.clientSrcDir}app/core/ribbon/ribbon.component.spec.ts`,
            `${application.clientSrcDir}app/core/ribbon/ribbon.vue`,
            `${application.clientSrcDir}app/locale/translation.service.ts`,
            `${application.clientSrcDir}app/shared/composables/date-format.ts`,
            `${application.clientSrcDir}app/shared/composables/index.ts`,
            `${application.clientSrcDir}app/shared/composables/validation.ts`,
            `${application.clientSrcDir}app/shared/computables/arrays.ts`,
            `${application.clientSrcDir}app/shared/computables/index.ts`,
            `${application.clientSrcDir}app/shared/config/axios-interceptor.spec.ts`,
            `${application.clientSrcDir}app/shared/config/axios-interceptor.ts`,
            `${application.clientSrcDir}app/shared/config/config-bootstrap-vue.ts`,
            `${application.clientSrcDir}app/shared/config/config.ts`,
            `${application.clientSrcDir}app/shared/config/dayjs.ts`,
            `${application.clientSrcDir}app/shared/config/languages.ts`,
            `${application.clientSrcDir}app/shared/config/store/account-store.ts`,
            `${application.clientSrcDir}app/shared/config/store/translation-store.ts`,
            `${application.clientSrcDir}app/shared/data/data-utils.service.spec.ts`,
            `${application.clientSrcDir}app/shared/data/data-utils.service.ts`,
            `${application.clientSrcDir}app/shared/jhi-item-count.vue`,
            `${application.clientSrcDir}app/shared/sort/sorts.spec.ts`,
            `${application.clientSrcDir}app/shared/sort/sorts.ts`,
            `${application.clientSrcDir}app/store.ts`,
            // The language is kept by useLanguage
            `${application.clientSrcDir}app/shared/language/translation.service.ts`,
            `${application.clientSrcDir}app/stores/translation-store.ts`,
            `${application.clientSrcDir}app/stores/translation-store.spec.ts`,
          ],
          '8.6.1': ['.eslintrc.json', '.eslintignore'],
          '8.7.4': [
            [
              application.microfrontend,
              `${application.srcMainWebapp}microfrontends/entities-menu-test.vue`,
              `${application.srcMainWebapp}microfrontends/entities-menu-component-test.ts`,
              `${application.srcMainWebapp}microfrontends/entities-router-test.ts`,
            ],
          ],
          '9.0.0-alpha.0': [
            '.postcssrc.js',
            // Try to remove possibles old eslint config files
            'eslint.config.js',
            'eslint.config.mjs',
          ],
          '9.0.0-beta.1': [
            `${application.clientSrcDir}app/config/error.constants.ts`,
            `${application.clientSrcDir}app/shared/security/authority.ts`,
          ],
          '9.3.1': [
            // Webpack support was removed
            'webpack/package.json',
            'webpack/config.js',
            'webpack/webpack.common.js',
            'webpack/webpack.dev.js',
            'webpack/webpack.prod.js',
            'webpack/vue.utils.js',
            [application.microfrontend, 'webpack/webpack.microfrontend.js'],
            [application.microfrontend, 'module-federation.config.cjs'],
          ],
        });
      },
      cleanupOldFilesTask,
      writeFiles,
    });
  }

  get [VueApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      cleanupEntitiesFiles,
      writeEntityFiles,
    });
  }

  get [VueApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addPackageJsonScripts({ application, source }) {
        const { clientBundlerRsbuild, clientBundlerVite, nodePackageManager } = application;
        if (clientBundlerVite) {
          source.mergeClientPackageJson!({
            scripts: {
              'webapp:build:dev': `${nodePackageManager} run vite-build`,
              'webapp:build:prod': `${nodePackageManager} run vite-build`,
              'webapp:dev': `${nodePackageManager} run vite-serve`,
              'webapp:serve': `${nodePackageManager} run vite-serve`,
              'vite-serve': 'vite',
              'vite-build': 'vite build',
            },
          });
        }
        if (clientBundlerRsbuild) {
          source.mergeClientPackageJson!({
            devDependencies: {
              '@rsbuild/core': null,
              '@rsbuild/plugin-sass': null,
              '@rsbuild/plugin-vue': null,
            },
            scripts: {
              start: 'rsbuild dev',
              build: 'rsbuild build',
              'webapp:build:dev': `${nodePackageManager} run build -- --mode=development`,
              'webapp:build:prod': `${nodePackageManager} run build -- --mode=production`,
              'webapp:dev': `${nodePackageManager} run start`,
              'webapp:serve': `${nodePackageManager} start`,
            },
          });
        }
      },
      addMicrofrontendDependencies({ application, source }) {
        const { clientBundlerRsbuild, clientBundlerVite, microfrontend } = application;
        if (!microfrontend) return;
        if (clientBundlerVite) {
          source.mergeClientPackageJson!({
            dependencies: {
              '@module-federation/runtime': null,
            },
            devDependencies: {
              '@module-federation/vite': null,
            },
          });
        }
        if (clientBundlerRsbuild) {
          source.mergeClientPackageJson!({
            devDependencies: {
              '@module-federation/rsbuild-plugin': null,
              '@module-federation/enhanced': null,
            },
          });
        }
      },
      addIndexAsset({ source, application }) {
        if (!application.clientBundlerVite) return;
        if (application.websocketAny) {
          source.addExternalResourceToRoot!({
            resource: '<script>const global = globalThis;</script>',
            comment: 'sockjs-client requires the global object to be defined',
          });
        }
        source.addExternalResourceToRoot!({
          resource: `<script type="module" src="./app/${application.microfrontend ? 'index.ts' : 'main.ts'}"></script>`,
          comment: 'Load vue main',
        });
      },
      sonar({ application, source }) {
        const { clientI18nDir, clientDistDir, clientSrcDir, temporaryDir } = application;
        source.addSonarProperties?.([
          { key: 'sonar.test.inclusions', value: `${clientSrcDir}app/**/*.spec.ts`, valueSep: ', ' },
          { key: 'sonar.testExecutionReportPaths', value: `${temporaryDir}test-results/TESTS-results-vitest.xml`, valueSep: ', ' },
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

  get [VueApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return this.asPostWritingEntitiesTaskGroup({
      postWriteEntityFiles,
    });
  }

  get [VueApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }

  get end() {
    return this.asEndTaskGroup({
      end({ application }) {
        this.log.ok(`Vue ${application.nodeDependencies.vue} application generated successfully.`);
        this.log.log(
          chalk.green(`  Start your development server with:
  ${chalk.yellow.bold(`${application.nodePackageManager} start`)}
`),
        );
      },
    });
  }

  get [VueApplicationGenerator.END]() {
    return this.end;
  }

  /**
   * @private
   * Generate Entity Client Field Default Values
   */
  generateEntityClientFieldDefaultValues(fields: ClientField[]): Record<string, string> {
    const defaultVariablesValues: Record<string, string> = {};
    fields.forEach(field => {
      const { fieldType, fieldName, defaultValue, clientFormOptionalBooleanDefault } = field as ClientField & { defaultValue?: unknown };
      if (fieldType === TYPE_BOOLEAN) {
        // The default value of the field, like the activated of a new user, else false; a Boolean the form doesn't require starts not informed (null).
        const value = clientFormOptionalBooleanDefault ?? String(String(defaultValue) === 'true');
        defaultVariablesValues[fieldName] = `this.${fieldName} = this.${fieldName} ?? ${value};`;
      }
    });
    return defaultVariablesValues;
  }

  generateEntityClientFields(
    primaryKey: Parameters<typeof getHydratedEntityClientFields>[0],
    fields: Parameters<typeof getHydratedEntityClientFields>[1],
    relationships: Parameters<typeof getHydratedEntityClientFields>[2],
    dto: Parameters<typeof getHydratedEntityClientFields>[3],
    customDateType: Parameters<typeof getHydratedEntityClientFields>[4] = 'dayjs.Dayjs',
    embedded: Parameters<typeof getHydratedEntityClientFields>[5] = false,
  ) {
    return getHydratedEntityClientFields(primaryKey, fields, relationships, dto, customDateType, embedded, VUE);
  }

  generateEntityClientImports(
    relationships: Parameters<typeof formatEntityClientImports>[0],
    dto: Parameters<typeof formatEntityClientImports>[1],
  ) {
    return formatEntityClientImports(relationships, dto, VUE);
  }

  generateEntityClientEnumImports(fields: Field[]): Map<string, string> {
    return getClientEnumImportsFormat(fields, VUE);
  }
}
