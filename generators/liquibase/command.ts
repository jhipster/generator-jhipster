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
import type { JHipsterCommandDefinition } from '../../lib/command/index.ts';
import { ALPHABETIC_LOWER_PATTERN } from '../../lib/constants/jdl.ts';

const command = {
  configs: {
    entities: {
      argument: {
        description: 'Which entities to generate a new changelog',
        type: Array,
      },
      scope: 'none',
    },
    skipFakeData: {
      description: 'Skip generation of fake data for development',
      cli: {
        type: Boolean,
      },
      scope: 'storage',
    },
    recreateInitialChangelog: {
      description: 'Recreate the initial database changelog based on the current config',
      cli: {
        type: Boolean,
      },
      scope: 'generator',
    },
    skipDbChangelog: {
      description: 'Skip the generation of database migrations',
      cli: {
        type: Boolean,
      },
      scope: 'none',
    },
    incrementalChangelog: {
      cli: {
        description: 'Creates incremental database changelogs',
        type: Boolean,
      },
      jdl: {
        type: 'boolean',
        tokenType: 'BOOLEAN',
      },
      scope: 'storage',
    },
    liquibaseChangelogs: {
      cli: {
        description: 'What the changelogs of the entities are written from',
        type: String,
      },
      choices: [
        { value: 'entities', name: 'The entity files on the disk, compared with the entities of the generation' },
        { value: 'objects', name: 'The changelog objects of the application, recorded by the database-changelogs generator' },
      ],
      jdl: { type: 'string', tokenType: 'NAME', tokenValuePattern: ALPHABETIC_LOWER_PATTERN },
      default: 'entities',
      scope: 'storage',
    },
  },
} as const satisfies JHipsterCommandDefinition;

export default command;
