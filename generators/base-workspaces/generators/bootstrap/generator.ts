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
import defaults from 'lodash-es/defaults.js';

import { removeFieldsWithNullishValues } from '../../../../lib/utils/object.ts';
import { normalizePathEnd } from '../../../../lib/utils/path.ts';
import { CONTEXT_DATA_EXISTING_PROJECT } from '../../../base/support/constants.ts';
import { createReproducibleTimestamp } from '../../../base-application/support/faker.ts';
import BaseWorkspacesGenerator from '../../index.ts';

export default class BootstrapWorkspacesGenerator extends BaseWorkspacesGenerator {
  async beforeQueue() {
    this.getContextData(CONTEXT_DATA_EXISTING_PROJECT, {
      factory: () => Boolean(this.jhipsterConfig.appsFolders),
    });

    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }
  }

  get configuring() {
    return this.asConfiguringTaskGroup({
      configureWorkspaces() {
        if (this.jhipsterConfig.directoryPath) {
          this.jhipsterConfig.directoryPath = normalizePathEnd(this.jhipsterConfigWithDefaults.directoryPath);
        }
      },
      async configureCreationTimestamp() {
        // A deployment has no other use for it: the secrets are derived from its own, so they don't change with its applications.
        if (!this.options.reproducibleSecrets || this.jhipsterConfig.creationTimestamp) return;
        this.jhipsterConfig.creationTimestamp =
          this.options.reproducible ? await createReproducibleTimestamp(this.jhipsterConfig.deploymentType ?? 'deployment') : Date.now();
      },
    });
  }

  get [BaseWorkspacesGenerator.CONFIGURING]() {
    return this.configuring;
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      async bootstrapApplications() {
        await this.bootstrapApplications();
      },
    });
  }

  get [BaseWorkspacesGenerator.POST_PREPARING]() {
    return this.postPreparing;
  }

  get loadingWorkspaces() {
    return this.asLoadingWorkspacesTaskGroup({
      loadDefaults({ deployment }) {
        defaults(deployment, removeFieldsWithNullishValues(this.jhipsterConfig));
      },
    });
  }

  get [BaseWorkspacesGenerator.LOADING_WORKSPACES]() {
    return this.loadingWorkspaces;
  }

  get preparingWorkspaces() {
    return this.asPreparingWorkspacesTaskGroup({
      loadDefaults({ deployment }) {
        defaults(deployment, this.jhipsterConfigWithDefaults);
      },
      derivedProperties({ deployment }) {
        // elk is not offered any more, kept for existing configurations. TODO drop for v10
        deployment.monitoringElk = deployment.monitoring === 'elk';
      },
    });
  }

  get [BaseWorkspacesGenerator.PREPARING_WORKSPACES]() {
    return this.preparingWorkspaces;
  }
}
