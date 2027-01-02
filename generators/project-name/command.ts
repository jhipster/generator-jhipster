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
import type { JHipsterCommandDefinition } from '../../lib/command/index.ts';
import { APPLICATION_NAME_PATTERN, PROJECT_NAME_PATTERN } from '../../lib/constants/jdl.ts';

import { BASE_NAME_DESCRIPTION } from './constants.ts';

const command = {
  configs: {
    defaultBaseName: {
      internal: {
        type: Function,
      },
      scope: 'generator',
    },
    validateBaseName: {
      internal: {
        type: Function,
      },
      scope: 'generator',
    },
    baseName: {
      description: BASE_NAME_DESCRIPTION,
      pattern: PROJECT_NAME_PATTERN,
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'NAME',
      },
      prompt: gen => ({
        type: 'input',
        validate: (input: string) => gen.validateBaseName(input),
        message: 'What is the base name of your application?',
        default: () => gen.defaultBaseName(),
      }),
      scope: 'storage',
    },
    applicationName: {
      description: 'Name of the application its users read, the base name in words by default',
      pattern: APPLICATION_NAME_PATTERN,
      cli: {
        type: String,
      },
      jdl: {
        type: 'string',
        tokenType: 'STRING',
        quoted: true,
      },
      scope: 'storage',
    },
    defaults: {
      internal: {
        type: Boolean,
      },
      scope: 'none',
    },
  },
} as const satisfies JHipsterCommandDefinition<any>;

export default command;
