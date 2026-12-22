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
import { mutateApplicationLoading, mutateApplicationPreparing } from '../../application.ts';
import { JavascriptSimpleApplicationGenerator } from '../../generator.ts';

const NODE_PACKAGE_MANAGERS = ['npm', 'pnpm'];

export default class JavascriptBootstrapGenerator extends JavascriptSimpleApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('base-simple-application');
  }

  get loading() {
    return this.asLoadingTaskGroup({
      jsExtensions({ applicationDefaults }) {
        applicationDefaults(mutateApplicationLoading);
      },
    });
  }

  get [JavascriptSimpleApplicationGenerator.LOADING]() {
    return this.loading;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loadNodeDependencies({ application }) {
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('javascript-simple-application', 'resources', 'package.json'),
        );
      },
      preparing({ applicationDefaults }) {
        if (this.useVersionPlaceholders) {
          applicationDefaults({
            nodeVersion: 'NODE_VERSION',
          });
        }
        applicationDefaults(mutateApplicationPreparing);
      },
      checkNodePackageManager({ application }) {
        // It is the command of the scripts, of the hooks and of the ci: a stored value is not one of the choices of the option.
        const { nodePackageManager } = application;
        if (!NODE_PACKAGE_MANAGERS.includes(nodePackageManager)) {
          throw new Error(
            `The nodePackageManager ${JSON.stringify(nodePackageManager)} is not supported, use ${NODE_PACKAGE_MANAGERS.join(' or ')}.`,
          );
        }
      },
      addSource({ application, source }) {
        source.mergeClientPackageJson = args => {
          this.mergeDestinationJson(`${application.clientRootDir}package.json`, args);
        };
      },
    });
  }

  get [JavascriptSimpleApplicationGenerator.PREPARING]() {
    return this.preparing;
  }
}
