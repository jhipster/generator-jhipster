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

import chalk from 'chalk';

import { monitoringTypes, serviceDiscoveryTypes } from '../../../lib/jhipster/index.ts';
import { asPromptingTask } from '../../base-application/support/index.ts';
import { asPromptingWorkspacesTask } from '../support/task-type-inference.ts';

const { PROMETHEUS } = monitoringTypes;
const monitoring = monitoringTypes;

const NO_MONITORING = monitoring.NO;
const { CONSUL, EUREKA, NO: NO_SERVICE_DISCOVERY } = serviceDiscoveryTypes;

/**
 * Ask For Monitoring
 */
export const askForMonitoring = asPromptingTask(async function askForMonitoring({ control }) {
  if (!this.shouldAskForPrompts({ control })) return;

  await this.prompt(
    [
      {
        type: 'select',
        name: 'monitoring',
        message: 'Do you want to setup monitoring for your applications ?',
        choices: [
          {
            value: NO_MONITORING,
            name: 'No',
          },
          {
            value: PROMETHEUS,
            name: 'Yes, for metrics only with Prometheus',
          },
        ],
        default: NO_MONITORING,
      },
    ],
    this.config,
  );
});

export const askForClustersModeWorkspace = asPromptingWorkspacesTask(async function askForClustersMode({ control, applications }) {
  if (!this.shouldAskForPrompts({ control })) return;
  const clusteredDbApps = applications.filter(app => app.databaseTypeMongodb || app.databaseTypeCouchbase).map(app => app.appFolder!);
  if (clusteredDbApps.length === 0) return;

  await this.prompt(
    [
      {
        type: 'checkbox',
        name: 'clusteredDbApps',
        message: 'Which applications do you want to use with clustered databases (only available with MongoDB and Couchbase)?',
        choices: clusteredDbApps,
        default: clusteredDbApps,
      },
    ],
    this.config,
  );
});

export const askForServiceDiscoveryWorkspace = asPromptingWorkspacesTask(async function askForServiceDiscovery({ control, applications }) {
  const askForPrompts = this.shouldAskForPrompts({ control });
  // Without prompts, a deployment that doesn't set it takes the service discovery of its applications.
  if (!askForPrompts && this.jhipsterConfig.serviceDiscoveryType) return;
  const serviceDiscoveryEnabledApps = applications.filter(app => app.serviceDiscoveryAny);
  if (serviceDiscoveryEnabledApps.length === 0) {
    this.jhipsterConfig.serviceDiscoveryType = NO_SERVICE_DISCOVERY;
    return;
  }

  if (serviceDiscoveryEnabledApps.every(app => app.serviceDiscoveryConsul)) {
    this.jhipsterConfig.serviceDiscoveryType = CONSUL;
    this.log.log(chalk.green('Consul detected as the service discovery and configuration provider used by your apps'));
  } else if (serviceDiscoveryEnabledApps.every(app => app.serviceDiscoveryTypeEureka)) {
    this.jhipsterConfig.serviceDiscoveryType = EUREKA;
    this.log.log(chalk.green('JHipster registry detected as the service discovery and configuration provider used by your apps'));
  } else {
    this.log.warn(
      chalk.yellow('Unable to determine the service discovery and configuration provider to use from your apps configuration.'),
    );
    this.log.verboseInfo('Your service discovery enabled apps:');
    serviceDiscoveryEnabledApps.forEach(app => {
      this.log.verboseInfo(` -${app.baseName} (${app.serviceDiscoveryType})`);
    });

    if (!askForPrompts) {
      // Without prompts, applications that mix service discoveries take the default of the prompt.
      this.jhipsterConfig.serviceDiscoveryType = CONSUL;
      return;
    }
    await this.prompt(
      [
        {
          type: 'select',
          name: 'serviceDiscoveryType',
          message: 'Which Service Discovery registry and Configuration server would you like to use ?',
          choices: [
            {
              value: CONSUL,
              name: 'Consul',
            },
            {
              value: EUREKA,
              name: 'JHipster Registry',
            },
            {
              value: NO_SERVICE_DISCOVERY,
              name: 'No Service Discovery and Configuration',
            },
          ],
          default: CONSUL,
        },
      ],
      this.config,
    );
  }
  if (askForPrompts && this.jhipsterConfig.serviceDiscoveryType === EUREKA) {
    await this.prompt(
      [
        {
          type: 'input',
          name: 'adminPassword',
          message: 'Enter the admin password used to secure the JHipster Registry',
          default: 'admin',
          validate: input => (input.length < 5 ? 'The password must have at least 5 characters' : true),
        },
      ],
      this.config,
    );
  }
});
