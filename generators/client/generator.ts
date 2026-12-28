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

import { clientFrameworkTypes, testFrameworkTypes } from '../../lib/jhipster/index.ts';
import { isReservedClientClassName } from '../../lib/jhipster/reserved-keywords.ts';
import { mutateData } from '../../lib/utils/object.ts';
import { upperFirst } from '../../lib/utils/string-utils.ts';
import BaseApplicationGenerator from '../base-application/index.ts';
import { getApplicationEnumInfo, getEnumEntitiesToWrite, getEnumReferencesToWrite } from '../base-application/support/index.ts';
import { createNeedleCallback } from '../base-core/support/index.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';
import { isReservedTypescriptKeyword } from '../javascript-simple-application/support/reserved-words.ts';

import { writeFiles as writeCommonFiles } from './files-common.ts';
import { filterEntitiesAndPropertiesForClient } from './support/filter-entities.ts';
import type {
  Application as ClientApplication,
  Config as ClientConfig,
  Entity as ClientEntity,
  Features as ClientFeatures,
  Options as ClientOptions,
  Source as ClientSource,
} from './types.d.ts';

const { ANGULAR, NO: CLIENT_FRAMEWORK_NO } = clientFrameworkTypes;
const { CYPRESS, PLAYWRIGHT } = testFrameworkTypes;

export class ClientApplicationGenerator<
  Entity extends ClientEntity = ClientEntity,
  Application extends ClientApplication<Entity> = ClientApplication<Entity>,
  Config extends ClientConfig = ClientConfig,
  Options extends ClientOptions = ClientOptions,
  Source extends ClientSource = ClientSource,
> extends BaseApplicationGenerator<Entity, Application, Config, Options, Source> {}

export default class ClientGenerator extends ClientApplicationGenerator {
  declare readonly customObjectNames: readonly ['enums'];

  constructor(args?: string[], options?: ClientOptions, features?: ClientFeatures) {
    super(args, options, { skipLoadCommand: true, ...features });
  }

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('client');
      await this.dependsOnJHipster('common');
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      applyNoFramework() {
        const { clientFramework } = this.jhipsterConfigWithDefaults;
        if (clientFramework === CLIENT_FRAMEWORK_NO) {
          this.jhipsterConfig.skipClient = true;
          this.cancelCancellableTasks();
        }
      },
      mergeTestConfig() {
        if (this.jhipsterConfig.clientTestFrameworks) {
          this.jhipsterConfig.testFrameworks = [
            ...new Set([...(this.jhipsterConfig.testFrameworks ?? []), ...this.jhipsterConfig.clientTestFrameworks]),
          ];
          delete this.jhipsterConfig.clientTestFrameworks;
        }
      },
      upgradeAngular() {
        if ((this.jhipsterConfig.clientFramework as string) === 'angularX') {
          this.jhipsterConfig.clientFramework = ANGULAR;
        }
      },

      configureDevServerPort() {
        if (this.jhipsterConfig.devServerPort !== undefined || this.jhipsterConfig.applicationIndex === undefined) return;

        const { applicationIndex, devServerPort } = this.jhipsterConfigWithDefaults;
        this.jhipsterConfig.devServerPort = devServerPort! + applicationIndex!;
      },
    });
  }

  get [ClientApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get composing() {
    return this.asComposingTaskGroup({
      async composing() {
        const { clientFramework, testFrameworks } = this.jhipsterConfigWithDefaults;
        if (['angular', 'react', 'vue'].includes(clientFramework!)) {
          await this.composeWithJHipster(clientFramework!);
        }
        if (Array.isArray(testFrameworks)) {
          if (testFrameworks.includes(CYPRESS)) {
            await this.composeWithJHipster('cypress');
          }
          if (testFrameworks.includes(PLAYWRIGHT)) {
            await this.composeWithJHipster('playwright');
          }
        }
      },
    });
  }

  get [ClientApplicationGenerator.COMPOSING]() {
    return this.composing;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadPackageJson({ application }) {
        // Load common client package.json into packageJson
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('client', 'resources', 'package.json'),
        );
      },
      prepareE2eTls({ application }) {
        // Only for an application whose e2e tests run against its own packaged server: a microservice is tested through its gateway.
        application.e2eTls &&=
          !application.applicationTypeMicroservice &&
          !application.skipServer &&
          Boolean(application.testFrameworks?.includes(CYPRESS) || application.testFrameworks?.includes(PLAYWRIGHT));
      },
      addExternalResource({ application, source }) {
        if (!application.clientFrameworkBuiltIn) {
          return;
        }
        source.addExternalResourceToRoot = ({ resource, comment }) =>
          this.editFile(
            `${application.clientSrcDir}index.html`,
            createNeedleCallback({
              needle: 'add-resources-to-root',
              contentToAdd: [comment ? `<!-- ${comment} -->` : undefined, resource].filter(i => i).join('\n'),
            }),
          );
      },
    });
  }

  get [ClientApplicationGenerator.PREPARING]() {
    return this.preparing;
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      microfrontend({ application }) {
        if (application.microfrontends) {
          if (application.exposeMicrofrontend) {
            application.microfrontends.unshift({
              self: true,
              baseName: application.baseName,
              endpointPrefix: '',
            } as any);
          }

          application.microfrontends.forEach(microfrontend => {
            const { baseName } = microfrontend;
            mutateData(microfrontend, {
              lowercaseBaseName: baseName.toLowerCase(),
              moduleFederationName: ({ lowercaseBaseName }) => lowercaseBaseName.replaceAll('-', '_'),
              capitalizedBaseName: upperFirst(baseName),
              endpointPrefix: `services/${baseName.toLowerCase()}`,
              self: false,
            });
          });
        }
      },
    });
  }

  get [BaseApplicationGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get preparingEachEntity() {
    return this.asPreparingEachEntityTaskGroup({
      preparing({ application, entity, entityName }) {
        if (isReservedTypescriptKeyword(entityName)) {
          throw new Error(`The entity name "${entityName}" is a reserved TypeScript keyword. It may cause issues in your application.`);
        }
        if (
          !entity.builtIn &&
          !entity.skipClient &&
          entity.entityTsName &&
          isReservedClientClassName(entity.entityTsName, application.clientFramework)
        ) {
          this.log.warn(
            `The entity name "${entity.entityTsName}" is reserved for client framework "${application.clientFramework}" and may cause conflicts in your application.`,
          );
        }
      },
    });
  }

  get [ClientApplicationGenerator.PREPARING_EACH_ENTITY]() {
    return this.preparingEachEntity;
  }

  get preparingEachEntityField() {
    return this.asPreparingEachEntityFieldTaskGroup({
      preparing({ entity, field }) {
        if (isReservedTypescriptKeyword(field.fieldName)) {
          throw new Error(`The field name "${field.fieldName}" in entity "${entity.name}" is a reserved TypeScript keyword.`);
        }
      },
    });
  }

  get [ClientApplicationGenerator.PREPARING_EACH_ENTITY_FIELD]() {
    return this.preparingEachEntityField;
  }

  get preparingEachEntityRelationship() {
    return this.asPreparingEachEntityRelationshipTaskGroup({
      preparing({ entity, relationship }) {
        if (isReservedTypescriptKeyword(relationship.relationshipName)) {
          throw new Error(
            `The relationship name "${relationship.relationshipName}" in entity "${entity.name}" is a reserved TypeScript keyword.`,
          );
        }
      },
    });
  }

  get [ClientApplicationGenerator.PREPARING_EACH_ENTITY_RELATIONSHIP]() {
    return this.preparingEachEntityRelationship;
  }

  get writing() {
    return this.asWritingTaskGroup({
      async cleanup({ application, control }) {
        await control.cleanupFiles({
          '8.7.4': [`${application.clientSrcDir}swagger-ui/dist/images/throbber.gif`],
        });
      },
      writeCommonFiles,
    });
  }

  get [ClientApplicationGenerator.WRITING]() {
    return this.writing;
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      sonarSources({ application, source }) {
        const { clientFrameworkBuiltIn, clientSrcDir } = application;
        // The source folder of the client in sonar.sources and sonar.tests: src when it is in it, the folder of the backend,
        // which Sonar does not take twice.
        if (clientFrameworkBuiltIn) {
          const clientSources = clientSrcDir.startsWith('src/') ? 'src' : clientSrcDir.slice(0, -1);
          source.addSonarProperties?.([
            { key: 'sonar.sources', value: clientSources, valueSep: ', ' },
            { key: 'sonar.tests', value: clientSources, valueSep: ', ' },
          ]);
        }
      },
      packageJsonScripts({ application }) {
        if (!application.clientFrameworkBuiltIn) {
          return;
        }
        const packageJsonStorage = this.createStorage(this.destinationPath(application.clientRootDir, 'package.json'));
        const scriptsStorage = packageJsonStorage.createStorage('scripts');

        if (application.clientFrameworkReact) {
          scriptsStorage.set('ci:frontend:test', 'npm run webapp:build:$npm_package_config_default_environment && npm run test');
        } else {
          scriptsStorage.set('ci:frontend:build', 'npm run webapp:build:$npm_package_config_default_environment');
          scriptsStorage.set('ci:frontend:test', 'npm run ci:frontend:build && npm test');
        }

        if (application.clientRootDir) {
          // Add scripts to map to client package.json
          this.packageJson.merge({
            scripts: {
              'webapp:build': `npm run -w ${application.clientRootDir} webapp:build`,
              'ci:frontend:test': `npm run -w ${application.clientRootDir} ci:frontend:test`,
            },
          });

          const clientWorkspace = application.clientRootDir.slice(0, -1);
          const packageJson = this.packageJson.createProxy();
          const workspaces = packageJson.workspaces as string[] | undefined;
          if (!workspaces?.includes(clientWorkspace)) {
            packageJson.workspaces = [...(workspaces ?? []), clientWorkspace];
          }
        }
      },
    });
  }

  get [ClientApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }

  get writingObjects() {
    return this.asWritingObjectsTaskGroup({
      async writeEnumerationFiles({ application, enums }) {
        if (!application.webappEnumerationsDir || !application.clientFrameworkBuiltIn) {
          return;
        }
        const { entities: entitiesToWrite } = this.options;
        const clientEntities = (application.filterEntitiesAndPropertiesForClient ?? filterEntitiesAndPropertiesForClient)(
          getEnumEntitiesToWrite(enums, entitiesToWrite),
        );
        const clientFields = new Set(clientEntities.flatMap(entity => entity.fields));
        for (const applicationEnum of enums) {
          // Written once, when a field of the client uses it as an enum, not as the values of constants.
          const reference = getEnumReferencesToWrite(applicationEnum, entitiesToWrite).find(
            ({ field }) => clientFields.has(field) && !field.clientConstantsAsValues,
          );
          if (!reference) continue;
          await this.writeFiles({
            templates: [
              {
                sourceFile: `${CLIENT_MAIN_SRC_DIR}app/entities/enumerations/enum.model.ts`,
                destinationFile: `${application.webappEnumerationsDir}${applicationEnum.enumFileName}.model.ts`,
              },
            ],
            context: {
              ...getApplicationEnumInfo(applicationEnum, reference.entity.clientRootFolder),
              frontendAppName: application.frontendAppName,
              packageName: application.packageName,
              webappEnumerationsDir: application.webappEnumerationsDir,
            },
          });
        }
      },
    });
  }

  get [ClientApplicationGenerator.WRITING_OBJECTS]() {
    return this.writingObjects;
  }
}
