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
import type { JHipsterCommandDefinition } from '../../lib/command/types.ts';
import { ALPHANUMERIC_PATTERN, NPM_PACKAGE_NAME_PATTERN, NUMERIC_PATTERN } from '../../lib/constants/jdl.ts';

import { parseCreationTimestamp } from './support/timestamp.ts';

const command = {
  configs: {
    useVersionPlaceholders: {
      description: 'replace mutable versions with placeholders',
      cli: {
        type: Boolean,
        env: 'VERSION_PLACEHOLDERS',
        hide: true,
      },
      scope: 'generator',
    },
    skipChecks: {
      description: 'Skip every check, the ones of the environment and the ones of consistency',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    skipEnvironmentChecks: {
      description: 'Skip the checks of the environment, like the required tools and the blueprints installed',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    skipConsistencyChecks: {
      description: 'Skip the checks of consistency of the options, the config and the entities',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    experimental: {
      description:
        'Enable experimental features. Please note that these features may be unstable and may undergo breaking changes at any time',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    blueprints: {
      description:
        'A comma separated list of one or more generator blueprints to use for the sub generators, e.g. --blueprints kotlin,vuejs',
      cli: {
        type: String,
      },
      // A list in the jdl, `blueprints [kotlin, vuejs]`, the comma separated string being the cli form.
      jdl: { type: 'list', tokenType: 'list', tokenValuePattern: NPM_PACKAGE_NAME_PATTERN },
      scope: 'none',
    },
    globalBlueprints: {
      description:
        'A comma separated list of blueprints to use for every project generated, the ones in other folders included (the applications of a jdl or of a workspace, the deployments), stored in each one',
      cli: {
        type: String,
      },
      scope: 'none',
    },
    disableBlueprints: {
      description: 'Disable blueprints support',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    debugEnabled: {
      description: 'Enable debugger',
      cli: {
        name: 'debug',
        type: Boolean,
        alias: 'd',
      },
      scope: 'generator',
    },
    defaults: {
      cli: {
        description: 'Execute jhipster with default config',
        type: Boolean,
      },
      scope: 'none',
    },
    reproducible: {
      description: 'Try to reproduce changelog',
      cli: {
        type: Boolean,
      },
      scope: 'none',
    },
    reproducibleSecrets: {
      description:
        'Derive the generated secrets (jwtSecretKey, rememberMeKey, development KeyStore, the ones of a deployment) from the creation timestamp',
      cli: {
        type: Boolean,
      },
      scope: 'none',
    },
    ignoreNeedlesError: {
      description: 'Ignore needles failures',
      cli: {
        type: Boolean,
        hide: true,
      },
      scope: 'generator',
    },
    nodePackageManager: {
      description: 'Node.js package manager of the application',
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
        tokenValuePattern: ALPHANUMERIC_PATTERN,
      },
      choices: ['npm', 'pnpm'],
      scope: 'storage',
    },
    ignoreErrors: {
      description: "Don't fail on prettier errors.",
      cli: {
        type: Boolean,
      },
      scope: 'none',
    },
    creationTimestamp: {
      description: 'Project creation timestamp (used for reproducible builds)',
      cli: {
        type: parseCreationTimestamp,
      },
      jdl: {
        type: 'integer',
        tokenType: 'INTEGER',
        tokenValuePattern: NUMERIC_PATTERN,
      },
      scope: 'storage',
    },
    blueprint: {
      description: 'DEPRECATED: Specify a generator blueprint to use for the sub generators',
      internal: {
        type: Array,
      },
      jdl: { type: 'string', tokenType: 'NAME', tokenValuePattern: NPM_PACKAGE_NAME_PATTERN },
      scope: 'none',
    },
    jdlDefinitions: {
      internal: {
        type: Object,
      },
      scope: 'none',
    },
    removeNeedles: {
      description: 'Remove needles; they are used by entity and language generators to inject code into files',
      cli: {
        type: Boolean,
      },
      jdl: {
        tokenType: 'BOOLEAN',
        type: 'boolean',
      },
      scope: 'storage',
    },
  },
} as const satisfies JHipsterCommandDefinition;

export default command;
