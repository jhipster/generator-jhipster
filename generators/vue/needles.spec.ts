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

import { before, describe, expect, it } from 'expect-node';

import { asPostWritingTask } from '../base-application/support/task-type-inference.ts';
import type { Application as ClientApplication, Entity as ClientEntity } from '../client/index.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import { basicHelpers as helpers, result as runResult } from '#testing';

describe('needle API Vue: JHipster client generator with blueprint', () => {
  before(() =>
    helpers
      .runJHipster('vue')
      .withJHipsterConfig({
        clientFramework: 'vue',
        skipServer: true,
        enableTranslation: false,
      })
      .withTask(
        'postWriting',
        asPostWritingTask<ClientEntity, ClientApplication>(function ({ application, source }) {
          source.addEntitiesToClient({
            application,
            entities: [
              {
                entityInstance: 'entityInstance',
                entityAngularName: 'entityName',
                entityFolderName: 'entityFolderName',
                entityFileName: 'entityFileName',
                entityUrl: 'entityUrl',
                microserviceName: 'microserviceName',
                entityPage: 'routerName',
                entityNameHumanized: 'Router Name',
              } as ClientEntity,
            ],
          });
        }),
      ),
  );

  it('menu contains the item and the root', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities-menu.vue`,
      `
    <b-dropdown-item to="/routerName">
      <font-awesome-icon icon="asterisk" />
      <span>Router Name</span>
    </b-dropdown-item>
`,
    );
  });

  it('menu contains the item in router import', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`,
      `
const entityName = () => import('@/entities/entityFolderName/entityFileName.vue');
const entityNameUpdate = () => import('@/entities/entityFolderName/entityFileName-update.vue');
const entityNameDetails = () => import('@/entities/entityFolderName/entityFileName-details.vue');

`,
    );
  });

  it('menu contains the item in router', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`,
      `
    {
      path: 'entityFileName',
      name: 'entityName',
      component: entityName,
      meta: { authorities: ['ROLE_USER'] },
    },
    {
      path: 'entityFileName/new',
      name: 'entityNameCreate',
      component: entityNameUpdate,
      meta: { authorities: ['ROLE_USER'] },
    },
    {
      path: 'entityFileName/:entityInstanceId/edit',
      name: 'entityNameEdit',
      component: entityNameUpdate,
      meta: { authorities: ['ROLE_USER'] },
    },
    {
      path: 'entityFileName/:entityInstanceId/view',
      name: 'entityNameView',
      component: entityNameDetails,
      meta: { authorities: ['ROLE_USER'] },
    },
`,
    );
  });

  it('menu contains the item in service import', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`,
      "import entityNameService, { entityInstanceServiceKey } from './entityFolderName/entityFileName.service';",
    );
  });

  it('menu contains the item in service', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`,
      'provide(entityInstanceServiceKey, () => new entityNameService());',
    );
  });

  it('imports provide once', () => {
    const content = runResult.fs.read(`${runResult.cwd}/${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`);
    expect(content.match(/import \{ provide \} from 'vue';/g)).toHaveLength(1);
  });
});

describe('needle API Vue: entities added to an application without entities services', () => {
  before(() =>
    helpers
      .runJHipster('vue')
      .withJHipsterConfig({
        clientFramework: 'vue',
        skipServer: true,
        skipUserManagement: true,
        enableTranslation: false,
      })
      .withTask(
        'postWriting',
        asPostWritingTask<ClientEntity, ClientApplication>(function ({ application, source }) {
          source.addEntitiesToClient({
            application,
            entities: [
              {
                entityInstance: 'entityInstance',
                entityAngularName: 'entityName',
                entityFolderName: 'entityFolderName',
                entityFileName: 'entityFileName',
                entityUrl: 'entityUrl',
                microserviceName: 'microserviceName',
                entityPage: 'routerName',
                entityNameHumanized: 'Router Name',
              } as ClientEntity,
            ],
          });
        }),
      ),
  );

  it('adds the provide import with the service', () => {
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`, "import { provide } from 'vue';");
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`,
      'provide(entityInstanceServiceKey, () => new entityNameService());',
    );
  });
});

describe('needle API Vue: an item added to the account menu', () => {
  before(() =>
    helpers
      .runJHipster('vue')
      .withJHipsterConfig({
        clientFramework: 'vue',
        skipServer: true,
      })
      .withTask(
        'postWriting',
        asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
          source.addItemToAccountMenu!({ route: 'about', translationKey: 'global.menu.about', name: 'About', icon: 'circle-info' });
        }),
      ),
  );

  it('adds the item before the account menu needle', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      `
          <b-dropdown-item to="/about" active-class="active">
            <font-awesome-icon icon="circle-info" />
            <span>{{ t$('global.menu.about') }}</span>
          </b-dropdown-item>
          <!-- jhipster-needle-add-element-to-account-menu`,
    );
  });

  it('imports the icon and adds it to the library', () => {
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/config.ts`, /^ {2}faBook,\n {2}faCircleInfo,\n {2}faCloud,$/m);
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/config.ts`, /^ {4}faCircleInfo,$/m);
  });

  it('should bail on any file change adding the same item again', async () => {
    await helpers
      .runJHipsterInApplication('jhipster:vue')
      .withTask(
        'postWriting',
        asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
          source.addItemToAccountMenu!({ route: 'about', translationKey: 'global.menu.about', name: 'About', icon: 'circle-info' });
        }),
      )
      .withOptions({ force: false });
  });
});

const addAdminAboutTask = asPostWritingTask<ClientEntity, ClientApplication>(function ({ source }) {
  source.addItemToAdminMenu!({ route: 'admin/about', translationKey: 'global.menu.admin.about', name: 'About', icon: 'circle-info' });
  source.addAdminRoute!({ route: 'about', modulePath: '@/admin/about/about.vue' });
});

describe('needle API Vue: an item and a route added to the administration', () => {
  before(() =>
    helpers
      .runJHipster('vue')
      .withJHipsterConfig({
        clientFramework: 'vue',
        skipServer: true,
      })
      .withTask('postWriting', addAdminAboutTask),
  );

  it('adds the item before the administration menu needle, with its icon', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      `
          <b-dropdown-item to="/admin/about" active-class="active">
            <font-awesome-icon icon="circle-info" />
            <span>{{ t$('global.menu.admin.about') }}</span>
          </b-dropdown-item>
`,
    );
    runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/config/config.ts`, /^ {4}faCircleInfo,$/m);
  });

  it('adds the route to the administration routes', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/router/admin.ts`,
      `
  {
    path: '/admin/about',
    name: 'About',
    component: () => import('@/admin/about/about.vue'),
    meta: { authorities: [Authority.ADMIN] },
  },
  // jhipster-needle-add-admin-route`,
    );
  });

  it('should bail on any file change adding them again', async () => {
    await helpers.runJHipsterInApplication('jhipster:vue').withTask('postWriting', addAdminAboutTask).withOptions({ force: false });
  });
});

describe('needle API Vue: items of the account menu shown by the authentication of the account', () => {
  before(() =>
    helpers
      .runJHipster('vue')
      .withJHipsterConfig({
        clientFramework: 'vue',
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
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      '<b-dropdown-item to="/profile" v-if="authenticated" active-class="active">',
    );
  });

  it('adds an item shown without an authenticated account only', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      '<b-dropdown-item to="/help" v-if="!authenticated" active-class="active">',
    );
  });

  it('adds an item with the condition it is given, joined with the one of the account', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      /<b-dropdown-item to="\/billing" v-if="\(?authenticated\)? && \(?showReports\)?" active-class="active">/,
    );
  });

  it('adds an item of the administration menu with the condition it is given', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.vue`,
      '<b-dropdown-item to="/reports" v-if="showReports" active-class="active">',
    );
  });
});
