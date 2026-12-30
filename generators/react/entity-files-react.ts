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
import { asPostWritingEntitiesTask, asWriteFilesSection, asWritingEntitiesTask } from '../base-application/support/task-type-inference.ts';
import { clientApplicationTemplatesBlock, filterEntitiesForClient } from '../client/support/index.ts';
import type { Application as ClientApplication, Entity as ClientEntity } from '../client/types.ts';

export const reactFiles = asWriteFilesSection({
  client: [
    {
      condition: generator => !generator.embedded && !generator.entityClientModelOnly,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'entities/_entityFolder_/_entityFile_-detail.tsx',
        'entities/_entityFolder_/_entityFile_.tsx',
        'entities/_entityFolder_/_entityFile_.reducer.ts',
        'entities/_entityFolder_/index.tsx',
      ],
    },
    {
      ...clientApplicationTemplatesBlock(),
      renameTo: data => `${data.clientSrcDir}app/shared/model/${data.entityModelFileName}.model.ts`,
      templates: ['entities/_entityFolder_/_entityModel_.model.ts'],
    },
    {
      condition: generator => !generator.readOnly && !generator.embedded && !generator.entityClientModelOnly,
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/_entityFolder_/_entityFile_-update.tsx'],
    },
  ],
  test: [
    {
      condition: generator => !generator.embedded && !generator.entityClientModelOnly,
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/_entityFolder_/_entityFile_.spec.tsx'],
    },
  ],
});

export const writeEntitiesFiles = asWritingEntitiesTask<ClientEntity, ClientApplication>(async function ({ application, entities }) {
  // Embedded entities are not filtered out, the model file is needed by entities that reference them.
  for (const entity of (application.filterEntitiesAndPropertiesForClient ?? filterEntitiesForClient)(entities).filter(
    entity => !entity.builtInUser,
  )) {
    await this.writeFiles({
      sections: reactFiles,
      context: { ...application, ...entity },
    });
  }
});

export const postWriteEntitiesFiles = asPostWritingEntitiesTask<ClientEntity, ClientApplication>(function ({
  application,
  entities,
  source,
}) {
  const clientEntities = (application.filterEntitiesForClient ?? filterEntitiesForClient)(entities).filter(
    entity => !entity.builtInUser && !entity.embedded && !entity.entityClientModelOnly,
  );
  source.addEntitiesToClient({ application, entities: clientEntities });
});

export const cleanupEntitiesFiles = asWritingEntitiesTask<ClientEntity, ClientApplication>(async function cleanupEntitiesFiles({
  application,
  control,
  entities,
}) {
  for (const entity of (application.filterEntitiesForClient ?? filterEntitiesForClient)(entities).filter(
    entity => !entity.builtInUser && !entity.embedded,
  )) {
    const { entityFolderName, entityFileName } = entity;

    if (control.isJhipsterVersionLessThan('7.0.0-beta.1')) {
      this.removeFile(`${application.clientTestDir}spec/app/entities/${entityFolderName}/${entityFileName}-reducer.spec.ts`);
    }

    await control.cleanupFiles({
      '10.0.0-beta.1': [
        `${application.clientSrcDir}app/entities/${entityFolderName}/${entityFileName}-delete-dialog.tsx`,
        `${application.clientSrcDir}app/entities/${entityFolderName}/${entityFileName}-reducer.spec.ts`,
      ],
    });
  }
});
