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
import { asWriteFilesSection, asWritingTask } from '../base-application/support/index.ts';
import { clientApplicationTemplatesBlock, clientRootTemplatesBlock } from '../client/support/files.ts';
import type { Application as ClientApplication, Entity as ClientEntity } from '../client/types.ts';

export const files = asWriteFilesSection({
  common: [
    clientRootTemplatesBlock({
      templates: [
        'eslint.config.ts.jhi.react',
        'package.json',
        'tsconfig.json',
        'tsconfig.vitest.json',
        'vite.config.ts',
        'vitest.config.ts',
      ],
    }),
  ],
  sass: [
    clientRootTemplatesBlock({
      templates: ['postcss.config.ts'],
    }),
  ],
  reactApp: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'app.tsx',
        'index.tsx',
        'routes.tsx',
        'setup-tests.ts',
        'typings.d.ts',
        'config/constants.ts',
        'config/dayjs.ts',
        'config/axios-interceptor.ts',
        'config/error-middleware.ts',
        'config/logger-middleware.ts',
        'config/notification-middleware.ts',
        'config/store.ts',
        'config/icon-loader.ts',
        'config/loading-bar-middleware.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'config/translation.ts',
        'config/translation.spec.ts',
        'shared/util/locale-storage.ts',
        'shared/util/locale-storage.spec.ts',
      ],
    },
    {
      condition: generator => generator.generateUserTracker,
      ...clientApplicationTemplatesBlock(),
      templates: ['config/websocket-middleware.ts', 'config/websocket-middleware.spec.ts'],
    },
    {
      condition: generator => generator.authenticationTypeJwt,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/auth/authentication-token.ts', 'shared/auth/authentication-token.spec.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['app.scss', '_bootstrap-variables.scss'],
    },
  ],
  reactEntities: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/reducers.ts', 'entities/menu.tsx', 'entities/routes.tsx'],
    },
  ],
  reactMain: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/home/home.tsx', 'modules/login/logout.tsx'],
    },
    {
      condition: generator => !generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/login/login.tsx'],
    },
    {
      condition: generator => generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/login/login-redirect.tsx'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/home/home.scss'],
    },
  ],
  reducers: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'shared/reducers/index.ts',
        'shared/reducers/reducer.utils.ts',
        'shared/reducers/authentication.ts',
        'shared/reducers/application-profile.ts',
        'shared/reducers/loading-bar.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/reducers/locale.ts', 'shared/language/translate.tsx'],
    },
    {
      condition: generator => generator.generateBuiltInUserEntity,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/reducers/user-management.ts'],
    },
  ],
  accountModule: [
    {
      condition: generator => generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/account/index.tsx',
        'modules/account/password/password.tsx',
        'modules/account/password-reset/init/password-reset-init.tsx',
        'modules/account/password-reset/finish/password-reset-finish.tsx',
        'modules/account/settings/settings.tsx',
        'modules/account/password-reset/password-reset.reducer.ts',
        'modules/account/password/password.reducer.ts',
        'modules/account/settings/settings.reducer.ts',
      ],
    },
    {
      condition: generator => generator.generateUserRegistration,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/account/activate/activate.tsx',
        'modules/account/activate/activate.reducer.ts',
        'modules/account/register/register.tsx',
        'modules/account/register/register.reducer.ts',
      ],
    },
    {
      condition: generator => generator.authenticationTypeSession && generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/account/sessions/sessions.tsx', 'modules/account/sessions/sessions.reducer.ts'],
    },
  ],
  adminModule: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/administration/index.tsx',
        'modules/administration/administration.reducer.ts',
        'modules/administration/docs/docs.tsx',
        'modules/administration/docs/docs.scss',
      ],
    },
    {
      condition: generator => generator.withAdminUi,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/administration/configuration/configuration.tsx',
        'modules/administration/health/health.tsx',
        'modules/administration/health/health-modal.tsx',
        'modules/administration/logs/logs.tsx',
        'modules/administration/metrics/metrics-details-modal.tsx',
        'modules/administration/metrics/metrics.tsx',
        'shared/util/label-utils.ts',
      ],
    },
    {
      condition: generator => generator.generateUserTracker,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/administration/tracker/tracker.tsx', 'modules/administration/tracker/tracker.spec.tsx'],
    },
    {
      condition: ctx => ctx.applicationTypeGateway && ctx.gatewayServicesApiAvailable,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/administration/gateway/gateway.tsx'],
    },
  ],
  reactShared: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        // layouts
        'shared/layout/footer/footer.tsx',
        'shared/layout/header/header.tsx',
        'shared/layout/header/header-components.tsx',
        'shared/layout/menus/index.ts',
        'shared/layout/menus/admin.tsx',
        'shared/layout/menus/account.tsx',
        'shared/layout/menus/entities.tsx',
        'shared/layout/menus/menu-components.tsx',
        'shared/layout/menus/menu-item.tsx',
        'shared/layout/page-title.tsx',
        'shared/layout/password/password-strength-bar.tsx',
        // util
        'shared/util/date-utils.ts',
        'shared/util/pagination.constants.ts',
        'shared/util/entity-utils.ts',
        // components
        'shared/auth/private-route.tsx',
        'shared/error/error-boundary.tsx',
        'shared/error/error-boundary-routes.tsx',
        'shared/error/page-not-found.tsx',
        'shared/DurationFormat.tsx',
        'shared/form/validated-form.tsx',
        'shared/form/validators.ts',
        'shared/language/translator-context.ts',
        'shared/pagination/item-count.tsx',
        'shared/pagination/pagination.tsx',
        // entities
        'shared/entity/entity-remove-dialog.tsx',
        'shared/entity/entity-requests.ts',
        'shared/entity/entity-resource.ts',
        'shared/entity/entity.model.ts',
        'shared/entity/index.ts',
        'shared/entity/list-search.tsx',
        'shared/entity/sort-header.tsx',
        'shared/entity/use-entity.ts',
        'shared/entity/use-entity-list.ts',
        'shared/entity/use-entity-options.ts',
        'shared/entity/use-entity-remove.ts',
        'shared/entity/use-entity-save.ts',
        'shared/entity/use-request.ts',
        'shared/entity/use-submit.ts',
        // model
        'shared/model/user.model.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/layout/menus/locale.tsx'],
    },
    {
      condition: generator => generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/util/url-utils.ts'],
    },
    {
      condition: generator => generator.authenticationUsesCsrf && generator.websocketAny,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/util/cookie-utils.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/layout/header/header.scss', 'shared/layout/password/password-strength-bar.scss'],
    },
  ],
  microfrontend: [
    clientRootTemplatesBlock({
      condition: generator => generator.microfrontend,
      templates: ['module-federation.config.ts'],
    }),
    {
      condition: generator => generator.microfrontend,
      ...clientApplicationTemplatesBlock(),
      templates: ['main.tsx', 'shared/error/error-loading.tsx'],
    },
  ],
  clientTestFw: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/routes.spec.tsx'],
    },
    {
      condition: generator => !generator.applicationTypeMonolith,
      ...clientApplicationTemplatesBlock(),
      templates: ['entities/menu.spec.tsx'],
    },
    {
      condition: generator => !generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/login/login.spec.tsx'],
    },
    {
      condition: generator => generator.microfrontend || generator.applicationTypeGateway,
      ...clientApplicationTemplatesBlock(),
      templates: ['config/store.spec.ts'],
    },
    {
      condition: generator => generator.microfrontend,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/layout/menus/entities.spec.tsx'],
    },
    {
      condition: generator => generator.authenticationTypeSession && generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/account/sessions/sessions.reducer.spec.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'config/axios-interceptor.spec.ts',
        'config/error-middleware.spec.ts',
        'config/loading-bar-middleware.spec.ts',
        'shared/util/test-utils.tsx',
        'config/notification-middleware.spec.ts',
        'shared/reducers/reducer.utils.spec.ts',
        'shared/DurationFormat.spec.tsx',
        'shared/form/validated-form.spec.tsx',
        'shared/form/validators.spec.ts',
        'shared/util/date-utils.spec.ts',
        'shared/pagination/item-count.spec.tsx',
        'shared/pagination/pagination.spec.tsx',
        'shared/reducers/application-profile.spec.ts',
        'shared/reducers/authentication.spec.ts',
        'shared/entity/entity-requests.spec.ts',
        'shared/entity/entity-hooks.spec.tsx',
        'shared/util/entity-utils.spec.ts',
        'shared/auth/private-route.spec.tsx',
        'shared/error/error-boundary.spec.tsx',
        'shared/error/error-boundary-routes.spec.tsx',
        'shared/layout/header/header.spec.tsx',
        'shared/layout/header/header-components.spec.tsx',
        'shared/layout/password/password-strength-bar.spec.tsx',
        'shared/language/translator-context.spec.ts',
        'shared/layout/menus/account.spec.tsx',
        'shared/layout/page-title.spec.tsx',
        'modules/administration/administration.reducer.spec.ts',
        'modules/administration/admin-test-utils.ts',
        'modules/administration/docs/docs.spec.tsx',
        'modules/administration/index.spec.tsx',
      ],
    },
    {
      condition: generator => generator.withAdminUi,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/administration/configuration/configuration.spec.tsx',
        'modules/administration/health/health.spec.tsx',
        'modules/administration/health/health-modal.spec.tsx',
        'modules/administration/logs/logs.spec.tsx',
        'modules/administration/metrics/metrics-details-modal.spec.tsx',
        'modules/administration/metrics/metrics.spec.tsx',
      ],
    },
    {
      condition: ctx => ctx.applicationTypeGateway && ctx.gatewayServicesApiAvailable,
      ...clientApplicationTemplatesBlock(),
      templates: ['modules/administration/gateway/gateway.spec.tsx'],
    },
    {
      condition: generator => generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/account/password/password.reducer.spec.ts',
        'modules/account/password-reset/password-reset.reducer.spec.ts',
        'modules/account/settings/settings.reducer.spec.ts',
      ],
    },
    {
      condition: generator => generator.generateUserRegistration,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'modules/account/register/register.spec.tsx',
        'modules/account/register/register.reducer.spec.ts',
        'modules/account/activate/activate.reducer.spec.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: ['shared/reducers/locale.spec.ts', 'shared/language/translate.spec.tsx'],
    },
  ],
});

export const writeFiles = asWritingTask<ClientEntity, ClientApplication>(async function writeFiles({ application }) {
  if (!application.clientFrameworkReact) return;

  await this.writeFiles({
    sections: files,
    context: application,
  });
});
