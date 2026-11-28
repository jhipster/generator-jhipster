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
import type { BaseChangelog } from '../../base-entity-changes/types.ts';
import type { Entity as LiquibaseEntity } from '../types.ts';

/** The changes of the entities the liquibase generator writes the changelogs of, given by the generator of its mode. */
const CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY = 'jhipster:liquibase:entity-changes';

type Generator = { getContextData: <T>(key: string, opts: { override: T } | { factory: () => T }) => T };

/** Gives the changes of the entities whose changelogs the liquibase generator writes. */
export const setLiquibaseEntityChanges = (generator: Generator, entityChanges: BaseChangelog<LiquibaseEntity>[]): void => {
  generator.getContextData(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, { override: entityChanges });
};

/** The changes of the entities whose changelogs the liquibase generator writes, none until the generator of its mode gives them. */
export const getLiquibaseEntityChanges = (generator: Generator): BaseChangelog<LiquibaseEntity>[] | undefined =>
  generator.getContextData<BaseChangelog<LiquibaseEntity>[] | undefined>(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, {
    factory: () => undefined,
  });
