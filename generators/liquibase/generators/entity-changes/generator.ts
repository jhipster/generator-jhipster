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
import fs from 'node:fs';

import { mutateData } from '../../../../lib/utils/object.ts';
import { mutateField as mutateBaseApplicationField } from '../../../base-application/entity.ts';
import BaseEntityChangesGenerator from '../../../base-entity-changes/index.ts';
import { mutateField as mutateJavaField } from '../../../java/application.ts';
import { CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY } from '../../internal/constants.ts';
import type { LiquibaseEntityChanges } from '../../internal/types.ts';
import type {
  Application as LiquibaseApplication,
  Config as LiquibaseConfig,
  Entity as LiquibaseEntity,
  Options as LiquibaseOptions,
  Source as LiquibaseSource,
} from '../../types.ts';

/**
 * The changes of the entities the liquibase generator writes the changelogs of, from the entity files: each entity
 * compared with its file on the disk (see jhipster:base-entity-changes), an entity without changelog created.
 */
export default class LiquibaseEntityChangesGenerator extends BaseEntityChangesGenerator<
  LiquibaseEntity,
  LiquibaseApplication<LiquibaseEntity>,
  LiquibaseConfig,
  LiquibaseOptions,
  LiquibaseSource
> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('java');
    await this.dependsOnBootstrap('server');
  }

  get default() {
    return this.asDefaultTaskGroup({
      giveEntityChanges({ application, entities, entityChanges = [] }) {
        // The entities the options give, else the ones with changelogs.
        const entitiesToWrite =
          this.options.entities ?? entities.filter(entity => !entity.skipDbChangelog && !entity.skipServer).map(entity => entity.name);
        this.getContextData<LiquibaseEntityChanges>(CONTEXT_DATA_LIQUIBASE_ENTITY_CHANGES_KEY, {
          override: {
            entityChanges: entityChanges.filter(
              entityChange => entitiesToWrite.length === 0 || entitiesToWrite.includes(entityChange.entityName),
            ),
            // Recreating the initial changelog writes the changelogs of the entities again, as without incremental changelogs.
            incremental: application.incrementalChangelog && !this.recreateInitialChangelog,
          },
        });
      },
    });
  }

  get [BaseEntityChangesGenerator.DEFAULT]() {
    return this.delegateTasksToBlueprint(() => this.default);
  }

  override isChangelogNew({ entityName, changelogDate }: { entityName: string; changelogDate: string }): boolean {
    return !fs.existsSync(
      this.destinationPath(`src/main/resources/config/liquibase/changelog/${changelogDate}_added_entity_${entityName}.xml`),
    );
  }

  protected override prepareEntityForComparison(entity: LiquibaseEntity): void {
    for (const field of entity.fields ?? []) {
      mutateData(field, mutateBaseApplicationField, mutateJavaField);
    }
  }
}
