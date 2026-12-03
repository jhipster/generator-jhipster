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

import { asPostWritingEntitiesTask, asPostWritingTask } from '../base-application/support/task-type-inference.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import type { Application as AngularApplication, Entity as AngularEntity, Source as AngularSource } from './types.ts';

import { defaultHelpers as helpers, runResult } from '#testing';

const postWritingTask = asPostWritingEntitiesTask<AngularEntity, AngularApplication, AngularSource>(function ({ source, application }) {
  source.addEntitiesToClient({
    application,
    entities: [
      {
        name: 'entityName',
        entityInstance: 'entityInstance',
        entityFolderName: 'entityFolderName',
        entityFileName: 'entityFileName',
        entityUrl: 'entityUrl',
        i18nKeyPrefix: 'entity',
        entityPage: 'entityPage',
        entityTranslationKeyMenuPath: 'entityTranslationKeyMenuPath',
        entityNameHumanized: 'entityNameHumanized',
      } as AngularEntity,
    ],
  });
  source.addItemToAccountMenu!({ route: 'about', translationKey: 'global.menu.about', name: 'About', icon: 'circle-info' });
});

describe('needle API Angular generator : JHipster with blueprint', () => {
  before(async () => {
    await helpers
      .runJHipster('angular')
      .withJHipsterConfig({
        skipServer: true,
      })
      .withTask('postWriting', postWritingTask);
  });

  it('entity menu contains the entity added by needle api', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      `
            <li>
              <a class="dropdown-item" routerLink="/entityPage" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="collapseNavbar()">
                <fa-icon icon="asterisk" [fixedWidth]="true" />
                <span jhiTranslate="entityTranslationKeyMenuPath">entityNameHumanized</span>
              </a>
            </li>
`,
    );
  });

  it('account menu contains the item added by needle api, before the needle', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      `
          }
          <li>
            <a class="dropdown-item" routerLink="/about" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="collapseNavbar()">
              <fa-icon icon="circle-info" [fixedWidth]="true" />
              <span jhiTranslate="global.menu.about">About</span>
            </a>
          </li>
          <!-- jhipster-needle-add-element-to-account-menu`,
    );
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/config/font-awesome-icons.ts`,
      /^ {2}faCheck,\n {2}faCircleInfo,\n {2}faCloud,$/m,
    );
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/config/font-awesome-icons.ts`,
      /^ {2}faCircleInfo,\n {2}\/\/ jhipster-needle-add-icon-import$/m,
    );
  });

  it('entity module contains the microservice object added by needle api', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/entities/entity.routes.ts`,
      '  {\n' +
        "    path: 'entityUrl',\n" +
        "    title: 'entity.home.title',\n" +
        "    loadChildren: () => import('./entityFolderName/entityFileName.routes'),\n" +
        '  }',
    );
  });
  it('should bail on any file change adding same needles again', async () => {
    await helpers.runJHipsterInApplication('jhipster:angular').withTask('postWriting', postWritingTask).withOptions({
      force: false,
    });
  });
});

describe('needle API Angular: items of the account menu shown by the authentication of the account', () => {
  before(() =>
    helpers
      .runJHipster('angular')
      .withJHipsterConfig({
        clientFramework: 'angular',
        skipServer: true,
      })
      .withTask(
        'postWriting',
        asPostWritingTask<AngularEntity, AngularApplication, AngularSource>(function ({ source }) {
          source.addItemToAccountMenu!({ route: 'profile', name: 'Profile', icon: 'circle-info', authenticated: true });
          source.addItemToAccountMenu!({ route: 'help', name: 'Help', icon: 'circle-info', authenticated: false });
          source.addItemToAccountMenu!({ route: 'billing', name: 'Billing', icon: 'circle-info', authenticated: true, if: 'showReports' });
          source.addItemToAdminMenu!({ route: 'reports', name: 'Reports', icon: 'circle-info', if: 'showReports' });
        }),
      ),
  );

  it('adds an item shown with an authenticated account only', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      /@if \(accountRef !== null\) \{\s*<li>\s*<a class="dropdown-item" routerLink="\/profile"/,
    );
  });

  it('adds an item shown without an authenticated account only', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      /@if \(accountRef === null\) \{\s*<li>\s*<a class="dropdown-item" routerLink="\/help"/,
    );
  });

  it('adds an item with the condition it is given, joined with the one of the account', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      /@if \(\(accountRef !== null\) && \(showReports\)\) \{\s*<li>\s*<a class="dropdown-item" routerLink="\/billing"/,
    );
  });

  it('adds an item of the administration menu with the condition it is given', () => {
    runResult.assertFileContent(
      `${CLIENT_MAIN_SRC_DIR}app/layouts/navbar/navbar.html`,
      /@if \(showReports\) \{\s*<li>\s*<a class="dropdown-item" routerLink="\/reports"/,
    );
  });
});
