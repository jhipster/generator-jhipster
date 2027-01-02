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
import { isFileStateModified } from 'mem-fs-editor/state';

import { clientFrameworkTypes, fieldTypes } from '../../lib/jhipster/index.ts';
import { mutateData, mutateDefaults } from '../../lib/utils/index.ts';
import { getEntityAuthorities } from '../base-application/support/index.ts';
import { createNeedleCallback } from '../base-core/support/index.ts';
import { ClientApplicationGenerator } from '../client/generator.ts';
import {
  generateEntityClientEnumImports as getClientEnumImportsFormat,
  generateEntityClientFields as getHydratedEntityClientFields,
  generateEntityClientImports as formatEntityClientImports,
  isClientField,
} from '../client/support/index.ts';

import cleanupOldFilesTask from './cleanup.ts';
import { cleanupEntitiesFiles, postWriteEntitiesFiles, writeEntitiesFiles } from './entity-files-react.ts';
import { writeFiles } from './files-react.ts';
import {
  addAdminRoute,
  addIconImport,
  addItemToAccountMenu,
  addItemToAdminMenu,
  isTranslatedReactFile,
  translateReactFilesTransform,
} from './support/index.ts';
import type {
  Application as ReactApplication,
  Config as ReactConfig,
  Entity as ReactEntity,
  Features as ReactFeatures,
  Field as ReactField,
  Options as ReactOptions,
  ReactFieldClientConstant,
  Source as ReactSource,
} from './types.d.ts';

const { CommonDBTypes } = fieldTypes;
const TYPE_BOOLEAN = CommonDBTypes.BOOLEAN;
const { REACT } = clientFrameworkTypes;

/**
 * Client constants backing the values of `clientConstantsAsValues` fields, by field type.
 */
const reactClientConstants: Record<string, ReactFieldClientConstant> = {
  Languages: {
    reactConstantImport: "import { locales } from 'app/config/translation';",
    reactConstantValues: 'locales',
  },
  Authority: {
    reactConstantImport: "import { Authority } from 'app/shared/jhipster/constants';",
    reactConstantValues: 'Object.values(Authority)',
  },
};

export class ReactApplicationGenerator extends ClientApplicationGenerator<
  ReactEntity,
  ReactApplication,
  ReactConfig,
  ReactOptions,
  ReactSource
> {}

const isAdminEntity = (application: { applicationTypeMicroservice?: boolean }, entity: { adminEntity?: boolean }): boolean =>
  Boolean(entity.adminEntity && !application.applicationTypeMicroservice);

export default class ReactGenerator extends ReactApplicationGenerator {
  constructor(args?: string[], options?: ReactOptions, features?: ReactFeatures) {
    super(args, options, { ...features, loadCommand: ['jhipster:server'] });
  }

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('react');
    if (!this.delegateToBlueprint) {
      await this.dependsOnJHipster('jhipster:client:i18n');
      await this.dependsOnJHipster('client');
      await this.dependsOnJHipster('languages');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      migrateToVite({ control }) {
        if (this.jhipsterConfig.clientBundler === 'webpack') {
          // Webpack support was replaced with Vite.
          delete this.jhipsterConfig.clientBundler;
        }
        if (this.jhipsterConfig.devServerPort !== undefined && control.isJhipsterVersionLessThan('9.2.1')) {
          // Vite dev server listens directly on the BrowserSync port previously used by webpack.
          const { applicationIndex = 0 } = this.jhipsterConfigWithDefaults;
          this.jhipsterConfig.devServerPort = 9000 + applicationIndex;
        }
      },
    });
  }

  get [ReactApplicationGenerator.CONFIGURING]() {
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
        // The models of the entities are the types of the REST API.
        await this.composeWithJHipster('jhipster:client:rest-domain');
        // The client of a websocket of the backend, whichever it is.
        const { websocket } = this.jhipsterConfigWithDefaults as { websocket?: string };
        if (websocket && websocket !== 'no') {
          await this.composeWithJHipster('jhipster:client:encode-csrf-token');
        }
      },
    });
  }

  get [ReactApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadPackageJson({ application }) {
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('react', 'resources', 'package.json'),
        );
      },
      applicationDefaults({ application, applicationDefaults }) {
        application.prettierExtensions.push('html', 'tsx', 'css', 'scss');
        application.prettierFolders.push('build-plugins/**/');
        applicationDefaults({
          __override__: true,
          webappEnumerationsDir: app => `${app.clientSrcDir}app/shared/model/enumerations/`,
        });
      },
      javaNodeBuildPaths({ application }) {
        const { javaNodeBuildPaths, microfrontend } = application;

        javaNodeBuildPaths?.push('postcss.config.ts', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts');
        if (microfrontend) {
          javaNodeBuildPaths?.push('module-federation.config.ts');
        }
      },
      prepareForTemplates({ application, source }) {
        source.addClientStyle = ({ style, comment }) => {
          comment =
            comment ?
              `/* ==========================================================================
${comment}
========================================================================== */
`
            : '';
          this.editFile(
            `${application.clientSrcDir}app/app.scss`,
            createNeedleCallback({
              needle: 'scss-add-main',
              contentToAdd: `${comment}${style}`,
              contentToCheck: style,
            }),
          );
        };

        source.addIconImport = args => {
          const ignoreNonExisting = this.ignoreNeedlesError && 'Icon imports not updated with icon';
          this.editFile(`${application.clientSrcDir}app/config/icon-loader.ts`, { ignoreNonExisting }, addIconImport(args));
        };

        source.addItemToAdminMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/shared/layout/menus/admin.tsx`,
            addItemToAdminMenu({ enableTranslation: application.enableTranslation, ...args }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addAdminRoute = args =>
          this.editFile(`${application.clientSrcDir}app/modules/administration/index.tsx`, addAdminRoute(args));

        source.addItemToAccountMenu = args => {
          this.editFile(
            `${application.clientSrcDir}app/shared/layout/menus/account.tsx`,
            addItemToAccountMenu({ enableTranslation: application.enableTranslation, ...args }),
          );
          if (args.icon) {
            source.addIconImport!({ icon: args.icon });
          }
        };

        source.addEntitiesToClient = ({ application, entities }) => {
          const entityRoutes = `${application.clientSrcDir}app/entities/routes.tsx`;
          const entityReducers = `${application.clientSrcDir}app/entities/reducers.ts`;
          const entityMenu = `${application.clientSrcDir}app/entities/menu.tsx`;
          const adminRoutes = `${application.clientSrcDir}app/modules/administration/index.tsx`;
          const adminMenu = `${application.clientSrcDir}app/shared/layout/menus/admin.tsx`;
          const rootReducers = `${application.clientSrcDir}app/shared/reducers/index.ts`;
          for (const entity of entities) {
            const {
              entityAngularName,
              entityInstance,
              entityFolderName,
              entityFileName,
              entityPage,
              entityUrl,
              entityTranslationKeyMenuPath,
              entityNameHumanized,
            } = entity;

            // Admin entities, like the users, go to the admin menu, its routes and the reducers of the application.
            const adminEntity = isAdminEntity(application, entity);
            this.editFile(
              adminEntity ? adminMenu : entityMenu,
              createNeedleCallback({
                needle: adminEntity ? 'add-element-to-admin-menu' : 'add-entity-to-menu',
                contentToAdd: `<MenuItem icon="${entity.builtInUserManagement ? 'users' : 'asterisk'}" to="/${entityPage}">
  ${application.enableTranslation ? `<Translate contentKey="${entityTranslationKeyMenuPath}" />` : entityNameHumanized}
</MenuItem>`,
              }),
            );
            this.editFile(
              adminEntity ? adminRoutes : entityRoutes,
              createNeedleCallback({
                needle: 'add-route-import',
                contentToAdd: `import ${entityAngularName} from '${adminEntity ? 'app/entities' : '.'}/${entityFolderName}';`,
              }),
              createNeedleCallback({
                needle: 'add-route-path',
                contentToAdd: `<Route path="${adminEntity ? entity.entityFileName : `/${entityUrl}`}/*" element={<${entityAngularName} />} />`,
              }),
            );
            this.editFile(
              adminEntity ? rootReducers : entityReducers,
              createNeedleCallback({
                needle: 'add-reducer-import',
                contentToAdd: `import ${entityInstance} from 'app/entities/${entityFolderName}/${entityFileName}.reducer';`,
              }),
              createNeedleCallback({
                needle: 'add-reducer-combine',
                contentToAdd: `${entityInstance},`,
              }),
            );
          }
        };
      },
    });
  }

  get [ReactApplicationGenerator.PREPARING]() {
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

  get [ReactApplicationGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      react({ application, entity }) {
        entity.entityReactState =
          application.applicationTypeMonolith || isAdminEntity(application, entity) ?
            entity.entityInstance
          : `${application.lowercaseBaseName}.${entity.entityInstance}`;
        // The authorities of the routes, unset when they ask for none.
        const asAuthorities = (authorities: string[]): string | undefined =>
          authorities.length > 0 ? authorities.map(authority => `'${authority}'`).join(', ') : undefined;
        const { authorities, readAuthorities } = getEntityAuthorities(entity);
        mutateDefaults(entity, {
          entityReactAuthorities: () => asAuthorities(authorities),
          entityReactReadAuthorities: () => asAuthorities(readAuthorities),
          entityReactRoutesAuthorities: () => asAuthorities([...new Set([...authorities, ...readAuthorities])]),
        });
      },
    });
  }

  get [ReactApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      react({ field }) {
        if (field.clientConstantsAsValues) {
          const reactFieldClientConstant = reactClientConstants[field.fieldType];
          if (!reactFieldClientConstant) {
            throw new Error(`Field type '${field.fieldType}' has no React client constant to back its values`);
          }
          field.reactFieldClientConstant = reactFieldClientConstant;
        }
        mutateData(field, {
          reactFieldDocumentation: ({ documentation }) => {
            // The lines of a documentation are joined by a literal \n.
            const text = documentation?.replaceAll(String.raw`\n`, '\n');
            return text && /[&<>{}\n]/.test(text) ? `{${JSON.stringify(text)}}` : text;
          },
        });
        const { fieldValidateRulesPattern } = field;
        if (fieldValidateRulesPattern !== undefined) {
          // Single-quoted string literal content, given to `new RegExp` by the form, as Angular and Vue do: a regex literal
          // would expose every useless escape of the pattern to the lint (`no-useless-escape`).
          field.fieldValidateRulesPatternReactString ??= fieldValidateRulesPattern.replaceAll('\\', '\\\\').replaceAll("'", String.raw`\'`);
        }
      },
    });
  }

  get [ReactApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get postPreparingEachEntity() {
    return this.asPostPreparingEachEntityTaskGroup({
      checkCompositePrimaryKey({ entity, entityName }) {
        // The React client addresses an entity by a single id.
        if (entity.primaryKey?.composite && !entity.embedded && !entity.skipClient) {
          throw new Error(`Composite primary keys are not supported by the React client yet (entity ${entityName}).`);
        }
      },
      prepareEntityModel({ entity }) {
        // The fields the clients skip are left out of the model.
        const fieldsWithoutId = entity.fields.filter(field => !field.id && isClientField(field));
        mutateDefaults(entity, {
          entityClientFields: () =>
            this.generateEntityClientFields(
              entity.primaryKey,
              entity.fields,
              entity.relationships,
              entity.dto,
              'dayjs.Dayjs',
              entity.embedded,
            ),
          entityClientImports: () => this.generateEntityClientImports(entity.relationships, entity.dto),
          entityClientFieldDefaultValues: () => this.generateEntityClientFieldDefaultValues(fieldsWithoutId),
          entityModelEnumImports: () => this.generateEntityClientEnumImports(fieldsWithoutId),
          entityClientEnumImports: () => this.generateEntityClientEnumImports(entity.fields),
        });
      },
    });
  }

  get [ReactApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
    return this.postPreparingEachEntity;
  }

  get default() {
    return this.asDefaultTaskGroup({
      queueTranslateTransform({ application }) {
        if (!application.enableTranslation) {
          this.queueTransformStream(
            {
              name: 'translating react application',
              filter: file => isFileStateModified(file) && file.path.startsWith(this.destinationPath()) && isTranslatedReactFile(file),
              refresh: false,
            },
            translateReactFilesTransform(application.getWebappTranslation!),
          );
        }
      },
    });
  }

  get [ReactApplicationGenerator.DEFAULT]() {
    return this.default;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '9.0.0-alpha.0': [
            // Try to remove possibles old eslint config files
            'eslint.config.js',
            'eslint.config.mjs',
            'postcss.config.js',
          ],
          '9.2.1': [
            // Webpack was replaced with Vite
            'webpack/package.json',
            'webpack/environment.js',
            'webpack/webpack.common.js',
            'webpack/webpack.dev.js',
            'webpack/webpack.prod.js',
            'webpack/utils.js',
            'webpack/logo-jhipster.png',
            [application.microfrontend, 'webpack/webpack.microfrontend.js'],
          ],
          '9.5.1': [`${application.clientSrcDir}app/modules/login/login-modal.tsx`],
          '10.0.0-beta.1': [`${application.clientSrcDir}app/shared/reducers/user-management.spec.ts`],
        });
      },
      cleanupOldFilesTask,
      writeFiles,
    });
  }

  get [ReactApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get writingEntities() {
    return {
      cleanupEntitiesFiles,
      writeEntitiesFiles,
    };
  }

  get [ReactApplicationGenerator.WRITING_ENTITIES]() {
    return this.writingEntities;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addMicrofrontendDependencies({ application, source }) {
        if (!application.microfrontend) return;
        source.mergeClientPackageJson!({
          dependencies: { '@module-federation/runtime': null },
          devDependencies: { '@module-federation/vite': null },
        });
      },
      addIndexAsset({ application, source }) {
        if (application.websocketAny) {
          source.addExternalResourceToRoot!({
            resource: '<script>const global = globalThis;</script>',
            comment: 'sockjs-client requires the global object to be defined',
          });
        }
        source.addExternalResourceToRoot!({
          resource: `<script type="module" src="./app/${application.microfrontend ? 'main.tsx' : 'index.tsx'}"></script>`,
          comment: 'Load react main',
        });
      },
      addWebsocketDependencies({ application, source }) {
        const { websocketAny, nodeDependencies } = application;
        if (websocketAny) {
          source.mergeClientPackageJson!({
            dependencies: {
              rxjs: nodeDependencies.rxjs,
              'sockjs-client': nodeDependencies['sockjs-client'],
              'webstomp-client': nodeDependencies['webstomp-client'],
            },
          });
        }
      },
      sonar({ application, source }) {
        const { clientI18nDir, clientDistDir, clientSrcDir, temporaryDir } = application;
        source.addSonarProperties?.([
          { key: 'sonar.test.inclusions', value: `${clientSrcDir}app/**/*.spec.ts, ${clientSrcDir}app/**/*.spec.tsx`, valueSep: ', ' },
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

  get [ReactApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get postWritingEntities() {
    return {
      postWriteEntitiesFiles,
    };
  }

  get [ReactApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.postWritingEntities;
  }

  get end() {
    return this.asEndTaskGroup({
      end({ application }) {
        this.log.ok(`React ${application.nodeDependencies.react} application generated successfully.`);
        this.log.log(
          chalk.green(`  Start your Vite development server with:
  ${chalk.yellow.bold(`${application.nodePackageManager} start`)}
`),
        );
      },
    });
  }

  get [ReactApplicationGenerator.END]() {
    return this.end;
  }

  /**
   * @private
   * Generate Entity Client Field Default Values
   */
  generateEntityClientFieldDefaultValues(fields: ReactField[]): Record<string, string> {
    const defaultVariablesValues: Record<string, string> = {};
    fields.forEach(field => {
      const { fieldType, fieldName } = field;
      // A Boolean the form doesn't require starts not informed.
      if (fieldType === TYPE_BOOLEAN && !field.clientFormOptionalBoolean) {
        defaultVariablesValues[fieldName] = `${fieldName}: false,`;
      }
    });
    return defaultVariablesValues;
  }

  generateEntityClientFields(
    primaryKey: Parameters<typeof getHydratedEntityClientFields>[0],
    fields: Parameters<typeof getHydratedEntityClientFields>[1],
    relationships: Parameters<typeof getHydratedEntityClientFields>[2],
    dto: Parameters<typeof getHydratedEntityClientFields>[3],
    customDateType: Parameters<typeof getHydratedEntityClientFields>[4],
    embedded: Parameters<typeof getHydratedEntityClientFields>[5] = false,
  ) {
    return getHydratedEntityClientFields(primaryKey, fields, relationships, dto, customDateType, embedded, REACT);
  }

  generateEntityClientImports(
    relationships: Parameters<typeof formatEntityClientImports>[0],
    dto: Parameters<typeof formatEntityClientImports>[1],
  ) {
    return formatEntityClientImports(relationships, dto, REACT);
  }

  generateEntityClientEnumImports(fields: ReactField[]) {
    return getClientEnumImportsFormat(fields, REACT);
  }
}
