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
import type { ClientAccountMenuItem, ClientAdminRoute, ClientMenuItem } from '../../client/types.d.ts';
import { addNamedImports } from '../../javascript-simple-application/support/imports.ts';
import { addListItem } from '../../javascript-simple-application/support/list-items.ts';

/** Adds an icon to the named imports of @fortawesome/free-solid-svg-icons, and to the icons of the library before its add-icon-import needle. */
export const addIconImport = ({ icon }: { icon: string }) => {
  const iconImport = `fa${upperFirstCamelCase(icon)}`;
  return joinCallbacks(
    addNamedImports({ module: '@fortawesome/free-solid-svg-icons', names: [iconImport] }),
    addListItem({ needle: 'add-icon-import', item: iconImport }),
  );
};

/** The conditions an item is shown with, joined, none without them. */
const joinConditions = (...conditions: (string | undefined)[]): string | undefined => {
  const given = conditions.filter(Boolean);
  if (given.length < 2) return given[0];
  return given.map(condition => `(${condition})`).join(' && ');
};

/** Adds a MenuItem before the needle of a menu, with its condition. */
const addItemToMenu = ({
  needle,
  enableTranslation,
  route,
  translationKey,
  name = '',
  icon = 'asterisk',
  if: condition,
}: ClientMenuItem & { needle: string; enableTranslation?: boolean }) => {
  const item = `<MenuItem icon="${icon}" to="/${route}">
  ${enableTranslation ? `<Translate contentKey="${translationKey}">${name}</Translate>` : name}
</MenuItem>`;
  return createNeedleCallback({
    needle,
    contentToAdd: condition ? `{${condition} && (\n  ${item.replaceAll('\n', '\n  ')}\n)}` : item,
    contentToCheck: `to="/${route}"`,
  });
};

/**
 * Adds a MenuItem before the add-element-to-account-menu needle of the account menu, shown with an authenticated account,
 * without one, or always.
 */
export const addItemToAccountMenu = ({ authenticated, ...item }: ClientAccountMenuItem & { enableTranslation?: boolean }) =>
  addItemToMenu({
    needle: 'add-element-to-account-menu',
    ...item,
    if: joinConditions(authenticated === undefined ? undefined : `${authenticated ? '' : '!'}isAuthenticated`, item.if),
  });

/** Adds a MenuItem before the add-element-to-admin-menu needle of the administration menu. */
export const addItemToAdminMenu = (item: ClientMenuItem & { enableTranslation?: boolean }) =>
  addItemToMenu({ needle: 'add-element-to-admin-menu', ...item });

/**
 * Adds a route to the administration routes: the component, the default export of modulePath or its moduleName export,
 * and its Route at route.
 */
export const addAdminRoute = ({ route, modulePath, moduleName }: ClientAdminRoute) => {
  const componentName = moduleName ?? upperFirstCamelCase(route);
  return joinCallbacks(
    createNeedleCallback({
      needle: 'add-route-import',
      contentToAdd: moduleName ? `import { ${moduleName} } from '${modulePath}';` : `import ${componentName} from '${modulePath}';`,
      contentToCheck: `from '${modulePath}';`,
    }),
    createNeedleCallback({
      needle: 'add-route-path',
      contentToAdd: `<Route path="${route}" element={<${componentName} />} />`,
      contentToCheck: `<Route path="${route}"`,
    }),
  );
};
