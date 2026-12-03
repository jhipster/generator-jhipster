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
import { upperFirstCamelCase } from '../../../lib/utils/index.ts';
import { createNeedleCallback } from '../../base-core/support/needles.ts';
import { joinCallbacks } from '../../base-core/support/write-files.ts';
import type {
  Application as ClientApplication,
  ClientAccountMenuItem,
  ClientMenuItem,
  Entity as ClientEntity,
} from '../../client/types.d.ts';
import { addNamedImports } from '../../javascript-simple-application/support/imports.ts';
import { addListItem } from '../../javascript-simple-application/support/list-items.ts';

export function addRoute({
  needle,
  route,
  pageTitle,
  title,
  modulePath,
  moduleName,
  component,
}: {
  needle: string;
  route: string;
  modulePath: string;
  pageTitle?: string;
  title?: string;
  moduleName?: string;
  component?: boolean;
}) {
  const routePath = `path: '${route}',`;
  // prettier-ignore
  const contentToAdd = `
    {
      ${routePath}${pageTitle ? `
      data: { pageTitle: '${pageTitle}' },` : ''}${title ? `
      title: '${title}',` : ''}
      load${component ? 'Component' : 'Children'}: () => import('${modulePath}')${moduleName ? `.then(m => m.${moduleName})` : ''},
    },`;
  return createNeedleCallback({
    needle,
    contentToAdd,
    contentToCheck: routePath,
  });
}

/** An entity of the administration has its pages among the administration ones, except in a microservice, which has none. */
export const isAdminPageEntity = (application: { applicationTypeMicroservice?: boolean }, entity: { adminEntity?: boolean }): boolean =>
  Boolean(entity.adminEntity && !application.applicationTypeMicroservice);

export function addEntitiesRoute<const E extends ClientEntity, const A extends ClientApplication<E>>({
  application,
  entities,
}: {
  application: A;
  entities: E[];
}) {
  const { enableTranslation } = application;
  return joinCallbacks(
    ...entities
      // The pages of an entity of the administration are among the administration ones.
      .filter(entity => !isAdminPageEntity(application, entity))
      .map(entity => {
        const { i18nKeyPrefix, entityNamePlural, entityFolderName, entityFileName, entityUrl } = entity;

        const title = enableTranslation ? `${i18nKeyPrefix}.home.title` : entityNamePlural;
        const modulePath = `./${entityFolderName}/${entityFileName}.routes`;

        return addRoute({
          needle: 'jhipster-needle-add-entity-route',
          route: entityUrl,
          modulePath,
          title,
        });
      }),
  );
}

/** The routes of the entities of the administration, among the administration ones. */
export function addAdminEntitiesRoute<const E extends ClientEntity, const A extends ClientApplication<E>>({
  application,
  entities,
}: {
  application: A;
  entities: E[];
}) {
  const { enableTranslation } = application;
  return joinCallbacks(
    ...entities
      .filter(entity => isAdminPageEntity(application, entity))
      .map(entity => {
        const { i18nKeyPrefix, entityNamePlural, entityFolderName, entityFileName, entityUrl } = entity;
        return addRoute({
          needle: 'add-admin-route',
          route: entityUrl,
          modulePath: `../entities/${entityFolderName}/${entityFileName}.routes`,
          title: enableTranslation ? `${i18nKeyPrefix}.home.title` : entityNamePlural,
        });
      }),
  );
}

type MenuItem = ClientMenuItem & {
  jhiPrefix: string;
  enableTranslation?: boolean;
};

/** The conditions an item is shown with, joined, none without them. */
const joinConditions = (...conditions: (string | undefined)[]): string | undefined => {
  const given = conditions.filter(Boolean);
  if (given.length < 2) return given[0];
  return given.map(condition => `(${condition})`).join(' && ');
};

/** The condition of the account an item of the account menu is shown with, in the navbar. */
const accountCondition = (authenticated?: boolean): string | undefined => {
  if (authenticated === undefined) return undefined;
  return authenticated ? 'accountRef !== null' : 'accountRef === null';
};

export function addItemToMenu({
  needle,
  enableTranslation,
  jhiPrefix,
  icon = 'asterisk',
  route,
  translationKey,
  name = '',
  if: condition,
}: MenuItem & { needle: string }) {
  const routerLink = `routerLink="/${route}"`;
  const item = `
        <li>
          <a class="dropdown-item" ${routerLink} routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="collapseNavbar()">
            <fa-icon icon="${icon}" [fixedWidth]="true" />
            <span${enableTranslation ? ` ${jhiPrefix}Translate="${translationKey}"` : ''}>${name}</span>
          </a>
        </li>`;
  const contentToAdd = condition ? `\n        @if (${condition}) {${item.replaceAll('\n', '\n  ')}\n        }` : item;

  return createNeedleCallback({
    needle,
    contentToAdd,
    contentToCheck: routerLink,
  });
}

export const addItemToAdminMenu = (menu: MenuItem) =>
  addItemToMenu({
    needle: 'add-element-to-admin-menu',
    ...menu,
  });

/** An item at the end of the account menu, shown with an authenticated account, without one, or always. */
export const addItemToAccountMenu = ({ authenticated, ...menu }: MenuItem & ClientAccountMenuItem) =>
  addItemToMenu({
    needle: 'add-element-to-account-menu',
    ...menu,
    if: joinConditions(accountCondition(authenticated), menu.if),
  });

/** Adds an icon to the named imports of @fortawesome/free-solid-svg-icons, and to the list of the icons before its add-icon-import needle. */
export const addIconImport = ({ icon }: { icon: string }) => {
  const iconImport = `fa${upperFirstCamelCase(icon)}`;
  return joinCallbacks(
    addNamedImports({ module: '@fortawesome/free-solid-svg-icons', names: [iconImport] }),
    addListItem({ needle: 'add-icon-import', item: iconImport }),
  );
};

export function addToEntitiesMenu<const E extends ClientEntity, const A extends ClientApplication<E>>({
  application,
  entities,
}: {
  application: A;
  entities: E[];
}) {
  const { enableTranslation, jhiPrefix } = application;
  return joinCallbacks(
    ...entities.map(entity => {
      return addItemToMenu({
        needle: entity.adminEntity ? 'jhipster-needle-add-element-to-admin-menu' : 'jhipster-needle-add-entity-to-menu',
        enableTranslation,
        icon: entity.builtInUserManagement ? 'users' : 'asterisk',
        route: entity.entityPage!,
        translationKey: entity.entityTranslationKeyMenuPath,
        name: entity.entityNameHumanized,
        jhiPrefix,
      });
    }),
  );
}
