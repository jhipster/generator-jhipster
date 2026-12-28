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

import type { JHipsterCommandDefinition } from '../../lib/command/index.ts';
import { ALPHANUMERIC_PATTERN, ALPHANUMERIC_UNDERSCORE_PATTERN, RELATIVE_FOLDER_PATTERN } from '../../lib/constants/jdl.ts';
import { APPLICATION_TYPE_GATEWAY, APPLICATION_TYPE_MICROSERVICE } from '../../lib/core/application-types.ts';
import { clientFrameworkTypes, testFrameworkTypes } from '../../lib/jhipster/index.ts';

import { retrieveBootswatchThemes } from './internal/bootswatch.ts';

const { CYPRESS, PLAYWRIGHT } = testFrameworkTypes;
const { ANGULAR, REACT, VUE, NO: CLIENT_FRAMEWORK_NO } = clientFrameworkTypes;

const microfrontendsToPromptValue = (answer: string | { baseName: string }[]) =>
  Array.isArray(answer) ? answer.map(({ baseName }) => baseName).join(',') : answer;
const promptValueToMicrofrontends = (answer: string): { baseName: string }[] =>
  answer ?
    answer
      .split(',')
      .map(baseName => baseName.trim())
      .filter(Boolean)
      .map(baseName => ({ baseName }))
  : [];

const command = {
  configs: {
    clientFramework: {
      description: 'Provide client framework for the application',
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      prompt: generator => ({
        type: 'select',
        message: () =>
          generator.jhipsterConfigWithDefaults.applicationType === APPLICATION_TYPE_MICROSERVICE ?
            `Which ${chalk.yellow('*framework*')} would you like to use as microfrontend?`
          : `Which ${chalk.yellow('*framework*')} would you like to use for the client?`,
      }),
      choices: [
        { value: ANGULAR, name: 'Angular' },
        { value: REACT, name: 'React' },
        { value: VUE, name: 'Vue' },
        { value: CLIENT_FRAMEWORK_NO, name: 'No client' },
      ],
      scope: 'storage',
    },
    clientBundler: {
      cli: {
        type: String,
        hide: true,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      choices: ['webpack', 'vite', 'esbuild', 'rsbuild'],
      scope: 'storage',
    },
    devServerPort: {
      cli: {
        type: Number,
        hide: true,
      },
      scope: 'storage',
    },
    devServerPortProxy: {
      cli: {
        type: Number,
        hide: true,
      },
      scope: 'storage',
    },
    microfrontend: {
      description: 'Enable microfrontend support',
      cli: {
        type: Boolean,
      },
      jdl: {
        type: 'boolean',
        tokenType: 'BOOLEAN',
      },
      prompt: ({ jhipsterConfigWithDefaults: config }) => ({
        type: 'confirm',
        when: answers =>
          [ANGULAR, REACT, VUE].includes(answers.clientFramework ?? config.clientFramework) &&
          config.applicationType === APPLICATION_TYPE_GATEWAY,
        message: `Do you want to enable ${chalk.yellow('*microfrontends*')}?`,
        default: false,
      }),
      scope: 'storage',
    },
    microfrontends: {
      description: 'Microfrontends to load',
      cli: {
        type: (val: string) => promptValueToMicrofrontends(val),
      },
      jdl: {
        type: 'list',
        tokenType: 'list',
        tokenValuePattern: ALPHANUMERIC_UNDERSCORE_PATTERN,
      },
      prompt: ({ jhipsterConfigWithDefaults: config }) => ({
        when: answers => {
          const askForMicrofrontends = Boolean(
            (answers.microfrontend ?? config.microfrontend) &&
            (answers.applicationType ?? config.applicationType) === APPLICATION_TYPE_GATEWAY,
          );
          if (askForMicrofrontends && answers.microfrontends) {
            answers.microfrontends = microfrontendsToPromptValue(answers.microfrontends);
          } else {
            answers.microfrontends = [];
          }
          return askForMicrofrontends;
        },
        type: 'input',
        message: `Comma separated ${chalk.yellow('*microfrontend*')} app names.`,
        filter: promptValueToMicrofrontends,
        transformer: microfrontendsToPromptValue,
      }),
      scope: 'storage',
    },
    clientTestFramework: {
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      scope: 'storage',
      choices: ['vitest'],
      default: 'vitest',
    },
    clientTestFrameworks: {
      description: 'Client test frameworks',
      cli: {
        type: Array,
        hide: true,
      },
      prompt: ({ jhipsterConfigWithDefaults: config }) => ({
        when: answers => [ANGULAR, REACT, VUE].includes(answers.clientFramework ?? config.clientFramework),
        type: 'checkbox',
        message: 'Besides Vitest, which testing frameworks would you like to use?',
        default: () => [CYPRESS, PLAYWRIGHT].filter(framework => config.testFrameworks?.includes(framework)),
      }),
      choices: [
        { name: 'Cypress', value: CYPRESS },
        { name: 'Playwright', value: PLAYWRIGHT },
      ],
      scope: 'storage',
    },
    e2eTls: {
      description:
        'Run the end-to-end tests of the packaged application over TLS, the server started with its tls and tls-samples profiles',
      cli: {
        type: Boolean,
        hide: true,
      },
      scope: 'storage',
    },
    withAdminUi: {
      description: 'Generate administrative user interface',
      cli: {
        type: Boolean,
      },
      jdl: {
        type: 'boolean',
        tokenType: 'BOOLEAN',
      },
      prompt: ({ jhipsterConfigWithDefaults: config }) => ({
        type: 'confirm',
        when: answers => [ANGULAR, REACT, VUE].includes(answers.clientFramework ?? config.clientFramework),
        message: 'Do you want to generate the admin UI?',
      }),
      scope: 'storage',
    },
    clientTheme: {
      cli: {
        type: String,
        hide: true,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      prompt: generator => ({
        type: 'select',
        when: answers => [ANGULAR, REACT, VUE].includes(answers.clientFramework ?? generator.jhipsterConfigWithDefaults.clientFramework),
        message: 'Would you like to use a Bootswatch theme (https://bootswatch.com/)?',
        choices: async () => [{ value: 'none', name: 'Default JHipster' }, ...(await retrieveBootswatchThemes(generator))],
      }),
      scope: 'storage',
    },
    clientThemeVariant: {
      cli: {
        type: String,
        hide: true,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      prompt: ({ jhipsterConfigWithDefaults: config }) => ({
        type: 'select',
        when: answers => (answers.clientTheme ?? config.clientTheme ?? 'none') !== 'none' && !config.skipClient,
        message: 'Choose a Bootswatch variant navbar theme (https://bootswatch.com/)?',
      }),
      choices: [
        { value: 'primary', name: 'Primary' },
        { value: 'dark', name: 'Dark' },
        { value: 'light', name: 'Light' },
      ],
      scope: 'storage',
    },
    clientRootDir: {
      description: 'Client root',
      pattern: RELATIVE_FOLDER_PATTERN,
      cli: {
        type: String,
      },
      scope: 'storage',
    },
    restDomainPrefix: {
      description: 'Add prefix before the names of the types of the REST API in the client',
      pattern: ALPHANUMERIC_UNDERSCORE_PATTERN,
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      default: 'Rest',
      scope: 'storage',
    },
  },
  entity: {
    clientRootFolder: { description: 'Client folder of the entities', jdl: { type: 'binary' } },
  },
  import: ['common', 'angular', 'react', 'vue', 'cypress', 'playwright'],
} as const satisfies JHipsterCommandDefinition<any>;

export default command;
