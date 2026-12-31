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
import type { JHipsterCommandDefinition } from '../../../../lib/command/types.ts';

const command = {
  configs: {
    fullCoverage: {
      description: 'Require full test coverage also for the technologies that do not officially support it yet',
      cli: {
        type: Boolean,
      },
      scope: 'storage',
    },
    skipJhipsterDependencies: {
      description: "Don't write jhipster dependencies to package.json.",
      cli: {
        type: Boolean,
        env: 'JHI_SKIP_JHIPSTER_DEPENDENCIES',
      },
      scope: 'storage',
    },
  },
  import: ['base', 'jhipster:project-name'],
} as const satisfies JHipsterCommandDefinition;

export default command;
