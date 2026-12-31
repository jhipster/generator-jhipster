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
import { mutateDefaults } from '../../../../../lib/utils/index.ts';
import type { DatabaseEntity } from '../types.d.ts';

import { hibernateSnakeCase } from './string.ts';

/** The table of an entity that declares none, which every generator writing its database reads. */
export const prepareEntityForDatabase = ({ entity }: { entity: DatabaseEntity }): void => {
  mutateDefaults(entity, {
    entityTableName: ({ entityNameCapitalized }) => hibernateSnakeCase(entityNameCapitalized),
  });
};
