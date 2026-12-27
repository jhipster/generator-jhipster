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
import { asPostWritingEntitiesTask, asWriteFilesSection, asWritingEntitiesTask } from '../base-application/support/index.ts';
import { clientApplicationTemplatesBlock, filterEntitiesForClient } from '../client/support/index.ts';
import type { Application as ClientApplication, Entity as ClientEntity, Source as ClientSource } from '../client/types.ts';

export const entityFiles = asWriteFilesSection({
  client: [
    clientApplicationTemplatesBlock({
      templates: ['entities/_entityFolder_/_entityFile_.model.ts'],
    }),
    {
      condition: generator => !generator.embedded && !generator.entityClientModelOnly,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'entities/_entityFolder_/_entityFile_-details.vue',
        'entities/_entityFolder_/_entityFile_-details.component.spec.ts',
        'entities/_entityFolder_/_entityFile_.vue',
        'entities/_entityFolder_/_entityFile_.component.spec.ts',
        'entities/_entityFolder_/_entityFile_.service.ts',
        'entities/_entityFolder_/_entityFile_.service.spec.ts',
      ],
    },
    {
      condition: generator => !generator.readOnly && !generator.embedded && !generator.entityClientModelOnly,
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/_entityFolder_/_entityFile_-update.vue', 'entities/_entityFolder_/_entityFile_-update.component.spec.ts'],
    },
  ],
});

const getVueItemsVar = (context: {
  entityAngularName: string;
  entityTsInstance: string;
  entityTsInstancePlural: string;
  enableTranslation?: boolean;
  anyFieldIsDuration?: boolean;
  anyFieldIsTimeDerived?: boolean;
  anyFieldHasFileBasedContentType?: boolean;
  builtInUserManagement?: boolean;
  searchEngineAny?: boolean;
  paginationNo?: boolean;
  paginationPagination?: boolean;
  paginationInfiniteScroll?: boolean;
  databaseTypeCassandra?: boolean;
  readOnly?: boolean;
}): string => {
  const activeBindings = new Set<string>([
    'inject',
    'alertServiceKey',
    'useAlertService',
    'useEntityList',
    'alertService',
    'isFetching',
    'reload',
    `${context.entityAngularName}Service`,
    `${context.entityTsInstance}ServiceKey`,
    `${context.entityTsInstance}Service`,
    ...(context.enableTranslation ? ['useI18n', 't$'] : []),
    ...(context.anyFieldIsDuration || context.anyFieldIsTimeDerived ? ['useDateFormat', 'dateFormat'] : []),
    ...(context.anyFieldHasFileBasedContentType ? ['useDataUtils', 'dataUtils'] : []),
    ...(context.builtInUserManagement ? ['useCurrentAccount', 'username', 'setActive'] : []),
    ...(context.searchEngineAny ? ['currentSearch', 'search', 'clear'] : []),
    ...(context.paginationNo ? [] : ['propOrder', 'reverse', 'changeOrder']),
    ...(context.paginationPagination && !context.databaseTypeCassandra ? ['page', 'itemsPerPage', 'totalItems'] : []),
    ...(context.paginationInfiniteScroll && !context.databaseTypeCassandra ? ['infiniteScrollEl'] : []),
    ...(context.readOnly ?
      []
    : ['useEntityRemove', 'removeId', 'removeEntity', 'prepareRemove', 'closeDialog', `remove${context.entityAngularName}`]),
  ]);
  return activeBindings.has(context.entityTsInstancePlural) ? `${context.entityTsInstancePlural}List` : context.entityTsInstancePlural;
};

export const writeEntityFiles = asWritingEntitiesTask<ClientEntity, ClientApplication>(async function writeEntityFiles({
  application,
  entities,
}) {
  for (const entity of (application.filterEntitiesAndPropertiesForClient ?? filterEntitiesForClient)(entities).filter(
    entity => !entity.skipClient && !entity.builtInUser,
  )) {
    const context = { ...application, ...entity };
    await this.writeFiles({
      sections: entityFiles,
      context: { ...context, vueItemsVar: getVueItemsVar(context) },
    });
  }
});

export const postWriteEntityFiles = asPostWritingEntitiesTask<ClientEntity, ClientApplication, ClientSource>(function postWriteEntityFiles({
  application,
  entities,
  source,
}) {
  source.addEntitiesToClient({
    application,
    entities: (application.filterEntitiesForClient ?? (entities => entities))(entities).filter(
      entity => !entity.builtInUser && !entity.embedded && !entity.entityClientModelOnly,
    ),
  });
});

export const cleanupEntitiesFiles = asWritingEntitiesTask<ClientEntity, ClientApplication>(function cleanupEntitiesFiles({
  application,
  control,
  entities,
}) {
  for (const entity of (application.filterEntitiesForClient ?? (entities => entities))(entities).filter(
    entity => !entity.builtInUser && !entity.embedded,
  )) {
    const { entityFolderName, entityFileName } = entity;
    if (control.isJhipsterVersionLessThan('8.0.0-beta.3')) {
      this.removeFile(`${application.clientTestDir}/spec/app/entities/${entityFolderName}/${entityFileName}.component.spec.ts`);
      this.removeFile(`${application.clientTestDir}/spec/app/entities/${entityFolderName}/${entityFileName}-detail.component.spec.ts`);
      this.removeFile(`${application.clientTestDir}/spec/app/entities/${entityFolderName}/${entityFileName}-update.component.spec.ts`);
      this.removeFile(`${application.clientTestDir}/spec/app/entities/${entityFolderName}/${entityFileName}.service.spec.ts`);
    }
  }
  if (control.isJhipsterVersionLessThan('9.5.1')) {
    for (const entity of (application.filterEntitiesForClient ?? (entities => entities))(entities).filter(entity => !entity.builtInUser)) {
      this.removeFile(`${application.clientSrcDir}app/shared/model/${entity.entityModelFileName}.model.ts`);
      // The components are written with script setup, in their .vue.
      for (const component of ['', '-details', '-update']) {
        this.removeFile(
          `${application.clientSrcDir}app/entities/${entity.entityFolderName}/${entity.entityFileName}${component}.component.ts`,
        );
      }
      for (const field of entity.fields) {
        if (field.fieldIsEnum) {
          this.removeFile(`${application.clientSrcDir}app/shared/model/enumerations/${field.enumFileName}.model.ts`);
        }
      }
    }
  }
});
