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
import { lookupCommandsConfigs } from '../../../../lib/command/lookup-commands-configs.ts';
import { validateConfigs } from '../../../../lib/command/validate-configs.ts';
import { getConfigWithDefaults } from '../../../../lib/jhipster/default-application-options.ts';
import { removeFieldsWithNullishValues } from '../../../../lib/utils/object.ts';
import packageJson from '../../../../package.json' with { type: 'json' };
import { mutateApplicationLoading, mutateApplicationPreparing } from '../../application.ts';
import BaseSimpleApplicationGenerator from '../../index.ts';

export default class BaseSimpleApplicationBootstrapGenerator extends BaseSimpleApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('project-name');
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      configuring() {
        this.jhipsterConfig.baseName ??= 'jhipster';
      },
    });
  }

  get [BaseSimpleApplicationGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get loading() {
    return this.asLoadingTaskGroup({
      cleanup({ application }) {
        // Null values may be set by prompts, remove them.
        for (const key of Object.keys(application)) {
          if (application[key] === null) {
            delete application[key];
          }
        }
      },
      loadConfig({ applicationDefaults }) {
        // The stored version and migrations tell an unreleased JHipster apart, the generated files take the version of the package at preparing.
        const { jhipsterVersion: _jhipsterVersion, jhipsterMigrations: _jhipsterMigrations, ...config } = this.config.getAll();
        validateConfigs(lookupCommandsConfigs(), 'storage', config);
        applicationDefaults(
          removeFieldsWithNullishValues(config),
          {
            commandName: this.options.commandName,
          },
          mutateApplicationLoading,
        );
      },
    });
  }

  get [BaseSimpleApplicationGenerator.LOADING]() {
    return this.loading;
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      preparing({ applicationDefaults }) {
        applicationDefaults({
          // The version of package.json when the meta has none, like a generator registered without its packagePath.
          jhipsterVersion: this.useVersionPlaceholders ? 'JHIPSTER_VERSION' : (this._meta.getPackageVersion?.() ?? packageJson.version),
        });

        applicationDefaults(mutateApplicationPreparing);
      },
      loadNodeDependencies({ application }) {
        this.loadNodeDependenciesFromPackageJson(
          application.nodeDependencies,
          this.fetchFromInstalledJHipster('common', 'resources', 'package.json'),
        );
      },
      loadDefaults({ application, applicationDefaults }) {
        const applyDefaults = this.options.applyDefaults ?? getConfigWithDefaults;
        applicationDefaults(applyDefaults(application));
      },
    });
  }

  get [BaseSimpleApplicationGenerator.PREPARING]() {
    return this.preparing;
  }
}
