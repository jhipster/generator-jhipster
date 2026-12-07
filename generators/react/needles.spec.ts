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

import { before, describe, it } from 'expect-node';

import { asPostWritingTask } from '../base-application/support/task-type-inference.ts';
import type { Application as ClientApplication, Entity as ClientEntity } from '../client/index.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import { basicHelpers as helpers, result as runResult } from '#testing';

const addAboutTask = asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
  source.addItemToAccountMenu!({ route: 'about', translationKey: 'global.menu.about', name: 'About', icon: 'circle-info' });
});

describe('needle API React: an item added to the account menu', () => {
  before(() =>
    helpers
      .runJHipster('react')
      .withJHipsterConfig({
        clientFramework: 'react',
        skipServer: true,
      })
      .withTask('postWriting', addAboutTask),
  );

  it('adds the item before the account menu needle', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/account.tsx`,
      `
    <MenuItem icon="circle-info" to="/about">
      <Translate contentKey="global.menu.about">About</Translate>
    </MenuItem>
    {/* jhipster-needle-add-element-to-account-menu`,
    );
  });

  it('imports the icon and adds it to the library', () => {
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/icon-loader.ts`, /^ {2}faBook,\n {2}faCircleInfo,\n {2}faCircleXmark,$/m);
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/config/icon-loader.ts`,
      /^ {4}faCircleInfo,\n {4}\/\/ jhipster-needle-add-icon-import$/m,
    );
  });

  it('should bail on any file change adding the same item again', async () => {
    await helpers.runJHipsterInApplication('jhipster:react').withTask('postWriting', addAboutTask).withOptions({ force: false });
  });
});

const addAdminAboutTask = asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
  source.addItemToAdminMenu!({ route: 'admin/about', translationKey: 'global.menu.admin.about', name: 'About', icon: 'circle-info' });
  source.addAdminRoute!({ route: 'about', modulePath: './about/about' });
});

describe('needle API React: an item and a route added to the administration', () => {
  before(() =>
    helpers
      .runJHipster('react')
      .withJHipsterConfig({
        clientFramework: 'react',
        skipServer: true,
      })
      .withTask('postWriting', addAdminAboutTask),
  );

  it('adds the item before the administration menu needle, with its icon', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/admin.tsx`,
      `
    <MenuItem icon="circle-info" to="/admin/about">
      <Translate contentKey="global.menu.admin.about">About</Translate>
    </MenuItem>
`,
    );
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/icon-loader.ts`, /^ {4}faCircleInfo,$/m);
  });

  it('adds the route and its import to the administration routes', () => {
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/modules/administration/index.tsx`, "import About from './about/about';");
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/modules/administration/index.tsx`, '<Route path="about" element={<About />} />');
  });

  it('should bail on any file change adding them again', async () => {
    await helpers.runJHipsterInApplication('jhipster:react').withTask('postWriting', addAdminAboutTask).withOptions({ force: false });
  });
});

describe('needle API React: items of the account menu shown by the authentication of the account', () => {
  before(() =>
    helpers
      .runJHipster('react')
      .withJHipsterConfig({
        clientFramework: 'react',
        skipServer: true,
      })
      .withTask(
        'postWriting',
        asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
          source.addItemToAccountMenu!({ route: 'profile', name: 'Profile', icon: 'circle-info', authenticated: true });
          source.addItemToAccountMenu!({ route: 'help', name: 'Help', icon: 'circle-info', authenticated: false });
          source.addItemToAccountMenu!({ route: 'billing', name: 'Billing', icon: 'circle-info', authenticated: true, if: 'showReports' });
          source.addItemToAdminMenu!({ route: 'reports', name: 'Reports', icon: 'circle-info', if: 'showReports' });
        }),
      ),
  );

  it('adds an item shown with an authenticated account only', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/account.tsx`,
      /\{isAuthenticated && \(\s*<MenuItem icon="circle-info" to="\/profile">/,
    );
  });

  it('adds an item shown without an authenticated account only', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/account.tsx`,
      /\{!isAuthenticated && \(\s*<MenuItem icon="circle-info" to="\/help">/,
    );
  });

  it('adds an item with the condition it is given, joined with the one of the account', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/account.tsx`,
      /\{\(?isAuthenticated\)? && \(?showReports\)? && \(\s*<MenuItem icon="circle-info" to="\/billing">/,
    );
  });

  it('adds an item of the administration menu with the condition it is given', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/shared/layout/menus/admin.tsx`,
      /\{showReports && \(\s*<MenuItem icon="circle-info" to="\/reports">/,
    );
  });
});
