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
import { clientApplicationTemplatesBlock, clientRootTemplatesBlock, clientSrcTemplatesBlock } from '../client/support/files.ts';

import type { Application as AngularApplication, Entity as AngularEntity } from './types.ts';

export const files = asWriteFilesSection({
  jhipsterProject: [
    {
      templates: ['README.md.jhi.client.angular'],
    },
  ],
  common: [
    clientRootTemplatesBlock({
      templates: [
        'eslint.config.ts.jhi.angular',
        'ngsw-config.json',
        'package.json',
        'tsconfig.json',
        'tsconfig.app.json',
        'tsconfig.spec.json',
      ],
    }),
    clientRootTemplatesBlock({
      condition: ctx => ctx.enableTranslation && ctx.enableI18nRTL,
      templates: ['postcss.config.json'],
    }),
  ],
  vitest: [
    clientRootTemplatesBlock({
      templates: ['vitest-base.config.ts'],
    }),
  ],
  esbuild: [
    clientRootTemplatesBlock({
      templates: ['angular.json', 'proxy.config.mjs', 'build-plugins/define-esbuild.ts'],
    }),
    clientRootTemplatesBlock({
      condition: ctx => ctx.enableTranslation,
      templates: ['build-plugins/i18n-esbuild.ts'],
    }),
    clientSrcTemplatesBlock({
      condition: ctx => ctx.enableTranslation,
      templates: ['i18n/index.ts'],
    }),
  ],
  sass: [
    {
      ...clientSrcTemplatesBlock(),
      templates: [
        'content/scss/_bootstrap-variables.scss',
        'content/scss/global.scss',
        'content/scss/vendor.scss',
        'environments/environment.ts',
        'environments/environment.development.ts',
      ],
    },
  ],
  angularApp: [
    {
      ...clientSrcTemplatesBlock(),
      templates: ['main.ts', 'bootstrap.ts', 'declarations.d.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['app.config.ts', 'app.ts', 'app.routes.ts', 'app-page-title-strategy.ts'],
    },
  ],
  microfrontend: [
    clientRootTemplatesBlock({
      condition: generator => generator.microfrontend,
      templates: [
        'federation.config.ts',
        'tsconfig.federation.json',
        'build-plugins/builders.json',
        'build-plugins/native-federation.ts',
        'build-plugins/native-federation.schema.json',
      ],
    }),
    clientApplicationTemplatesBlock({
      condition: data => data.microfrontend,
      templates: ['core/microfrontend/index.ts', 'entities/entity-navbar-items.ts'],
    }),
    clientApplicationTemplatesBlock({
      condition: data => data.microfrontend && data.enableTranslation,
      templates: ['core/microfrontend/microfrontend-translation.loader.ts'],
    }),
  ],
  angularMain: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        // entities
        'entities/entity.routes.ts',
        // home module
        'home/home.ts',
        'home/home.html',
        // layouts
        'layouts/profiles/page-ribbon.ts',
        'layouts/profiles/profile.service.ts',
        'layouts/profiles/profile-info.model.ts',
        'layouts/main/main.ts',
        'layouts/main/main.html',
        'layouts/navbar/navbar-item.model.d.ts',
        'layouts/layout-screens.spec.ts',
        'shared/shared-utilities.spec.ts',
        'layouts/profiles/profile.service.spec.ts',
        'core/auth/state-storage.service.spec.ts',
        'layouts/navbar/navbar.ts',
        'layouts/navbar/navbar.html',
        'layouts/footer/footer.ts',
        'layouts/footer/footer.html',
        'layouts/error/error.route.ts',
        'layouts/error/error.ts',
        'layouts/error/error.html',
        // login
        'login/login.service.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: ['layouts/navbar/active-menu.directive.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: ['layouts/profiles/page-ribbon.scss', 'layouts/navbar/navbar.scss'],
    },
    // login
    {
      ...clientApplicationTemplatesBlock(),
      condition: generator => !generator.authenticationTypeOauth2,
      templates: ['login/login.ts', 'login/login.html', 'core/auth/login.model.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      condition: generator => generator.authenticationTypeOauth2,
      templates: ['core/auth/logout.model.ts'],
    },
  ],
  angularAccountModule: [
    {
      ...clientApplicationTemplatesBlock(),
      condition: generator => generator.generateUserManagement,
      templates: [
        'account/account-screens.spec.ts',
        'account/account.route.ts',
        'account/password/password.route.ts',
        'account/password/password-strength-bar/password-strength-bar.ts',
        'account/password/password-strength-bar/password-strength-bar.html',
        'account/password/password-strength-bar/password-strength-bar.scss',
        'account/password/password.ts',
        'account/password/password.html',
        'account/password/password.service.ts',
        'account/password-reset/init/password-reset-init.route.ts',
        'account/password-reset/init/password-reset-init.ts',
        'account/password-reset/init/password-reset-init.html',
        'account/password-reset/init/password-reset-init.service.ts',
        'account/password-reset/finish/password-reset-finish.route.ts',
        'account/password-reset/finish/password-reset-finish.ts',
        'account/password-reset/finish/password-reset-finish.html',
        'account/password-reset/finish/password-reset-finish.service.ts',
        'account/settings/settings.route.ts',
        'account/settings/settings.ts',
        'account/settings/settings.html',
      ],
    },
    {
      ...clientApplicationTemplatesBlock(),
      condition: generator => generator.generateUserRegistration,
      templates: [
        'account/activate/activate.route.ts',
        'account/activate/activate.ts',
        'account/activate/activate.html',
        'account/activate/activate.service.ts',
        'account/register/register.route.ts',
        'account/register/register.ts',
        'account/register/register.html',
        'account/register/register.service.ts',
        'account/register/register.model.ts',
      ],
    },
    {
      condition: generator => generator.authenticationTypeSession && generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'account/sessions/sessions.route.ts',
        'account/sessions/session.model.ts',
        'account/sessions/sessions.ts',
        'account/sessions/sessions.html',
        'account/sessions/sessions.service.ts',
      ],
    },
  ],
  angularAdminModule: [
    {
      condition: generator => !generator.applicationTypeMicroservice,
      ...clientApplicationTemplatesBlock(),
      templates: ['admin/admin.routes.ts', 'admin/docs/docs.ts', 'admin/docs/docs.html', 'admin/docs/docs.scss'],
    },
    {
      condition: generator => generator.withAdminUi,
      ...clientApplicationTemplatesBlock(),
      templates: [
        // admin modules
        'admin/configuration/configuration.ts',
        'admin/configuration/configuration.html',
        'admin/configuration/configuration.service.ts',
        'admin/health/health.ts',
        'admin/health/health.html',
        'admin/health/modal/health-modal.ts',
        'admin/health/modal/health-modal.html',
        'admin/health/health.service.ts',
        'admin/logs/logs.ts',
        'admin/logs/logs.html',
        'admin/logs/logs.service.ts',
        'admin/metrics/metrics.ts',
        'admin/metrics/metrics.html',
        'admin/metrics/metrics.service.ts',
        'admin/metrics/metrics-details-modal.ts',
        'admin/metrics/metrics-details-modal.html',
      ],
    },
    {
      condition: generator => generator.websocketAny,
      ...clientSrcTemplatesBlock(),
      templates: ['sockjs-client.polyfill.ts'],
    },
    {
      condition: generator => generator.generateUserTracker,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'admin/tracker/tracker.ts',
        'admin/tracker/tracker.html',
        'admin/tracker/tracker.spec.ts',
        'core/tracker/tracker-activity.model.ts',
        'core/tracker/tracker.service.ts',
        'core/tracker/tracker.service.spec.ts',
      ],
    },
    {
      condition: ctx => ctx.applicationTypeGateway && ctx.gatewayServicesApiAvailable,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'admin/gateway/gateway-route.model.ts',
        'admin/gateway/gateway.ts',
        'admin/gateway/gateway.html',
        'admin/gateway/gateway-routes.service.ts',
      ],
    },
  ],
  angularCore: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'core/util/index.ts',
        'core/util/data-util.service.ts',
        'core/util/parse-links.service.ts',
        'core/util/alert.service.ts',
        'core/util/event-manager.service.ts',

        // config
        'config/index.ts',
        'config/dayjs.ts',
        'config/datepicker-adapter.ts',
        'config/font-awesome-icons.ts',
        'config/endpoint.constants.ts',
        'config/input.constants.ts',
        'config/navigation.constants.ts',
        'config/pagination.constants.ts',

        // interceptors
        'core/interceptor/error-handler.interceptor.ts',
        'core/interceptor/notification.interceptor.ts',
        'core/interceptor/auth-expired.interceptor.ts',
        'core/interceptor/language.interceptor.ts',
        'core/interceptor/language.interceptor.spec.ts',
        'core/interceptor/error-handler.interceptor.spec.ts',

        // request
        'core/request/index.ts',
        'core/request/request-util.ts',
        'core/request/request.model.ts',
      ],
    },
    {
      condition: generator => generator.authenticationTypeJwt,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/interceptor/auth.interceptor.ts'],
    },
    {
      condition: generator => !generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/interceptor/auth-expired.interceptor.spec.ts'],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: ['config/language.constants.ts', 'config/translation.config.ts'],
    },
  ],
  angularShared: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'shared/date/index.ts',
        'shared/date/duration.pipe.ts',
        'shared/date/format-medium-date.pipe.ts',
        'shared/date/format-medium-datetime.pipe.ts',
        'shared/form/form-values.ts',
        'shared/form/form-values.spec.ts',
        'shared/form/index.ts',
        'shared/form/select-options.directive.ts',
        'shared/form/select-options.directive.spec.ts',
        'shared/form/server-error.ts',
        'shared/form/server-error.spec.ts',
        'shared/form/server-field-errors.ts',
        'shared/form/server-field-errors.spec.ts',
        'shared/sort/index.ts',
        'shared/sort/sort-by.directive.ts',
        'shared/sort/sort-by.directive.spec.ts',
        'shared/sort/sort-state.ts',
        'shared/sort/sort.directive.spec.ts',
        'shared/sort/sort.directive.ts',
        'shared/sort/sort.service.spec.ts',
        'shared/sort/sort.service.ts',
        'shared/pagination/index.ts',
        'shared/pagination/item-count.ts',
        // alert service code
        'shared/alert/index.ts',
        'shared/alert/alert.ts',
        'shared/alert/alert.html',
        'shared/alert/alert-error.ts',
        'shared/alert/alert-error.html',
        'shared/alert/alert-error.model.ts',
        // filtering options
        'shared/filter/index.ts',
        'shared/filter/filter.html',
        'shared/filter/filter.ts',
        'shared/filter/filter-screens.spec.ts',
        'shared/filter/filter.model.spec.ts',
        'shared/filter/filter.model.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'shared/language/index.ts',
        'shared/language/translation.provider.ts',
        'shared/language/find-language-from-key.pipe.ts',
        'shared/language/label.pipe.ts',
        'shared/language/translate.directive.ts',
      ],
    },
  ],
  angularAuthService: [
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'core/auth/index.ts',
        'core/auth/state-storage.service.ts',
        'shared/auth/index.ts',
        'shared/auth/has-any-authority.directive.ts',
        'core/auth/account.model.ts',
        'core/auth/account.service.ts',
        'core/auth/account.service.spec.ts',
        'core/auth/user-route-access.service.ts',
        'core/auth/user-route-access.service.spec.ts',
      ],
    },
    {
      condition: generator => generator.authenticationTypeJwt,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/auth/auth-jwt.service.ts', 'core/auth/auth-jwt.service.spec.ts'],
    },
    {
      condition: generator => generator.authenticationUsesCsrf,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/auth/auth-session.service.ts'],
    },
    {
      condition: generator => generator.authenticationTypeSession,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/auth/auth-session.service.spec.ts'],
    },
    {
      condition: generator => generator.authenticationUsesCsrf && generator.websocketAny,
      ...clientApplicationTemplatesBlock(),
      templates: ['core/auth/csrf.service.ts'],
    },
  ],
  clientTestFw: [
    {
      condition: generator => !generator.applicationTypeMicroservice,
      ...clientApplicationTemplatesBlock(),
      templates: ['admin/admin.routes.spec.ts', 'admin/docs/docs.spec.ts'],
    },
    {
      condition: generator => generator.withAdminUi,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'admin/configuration/configuration.spec.ts',
        'admin/configuration/configuration.service.spec.ts',
        'admin/health/modal/health-modal.spec.ts',
        'admin/health/health.spec.ts',
        'admin/health/health.service.spec.ts',
        'admin/logs/logs.spec.ts',
        'admin/logs/logs.service.spec.ts',
        'admin/metrics/metrics.spec.ts',
        'admin/metrics/metrics.service.spec.ts',
        'admin/metrics/metrics-details-modal.spec.ts',
      ],
    },
    {
      condition: ctx => ctx.applicationTypeGateway && ctx.gatewayServicesApiAvailable,
      ...clientApplicationTemplatesBlock(),
      templates: ['admin/gateway/gateway.spec.ts'],
    },
    {
      ...clientApplicationTemplatesBlock(),
      templates: [
        'shared/auth/has-any-authority.directive.spec.ts',
        'core/util/event-manager.service.spec.ts',
        'core/util/data-util.service.spec.ts',
        'core/util/parse-links.service.spec.ts',
        'core/util/alert.service.spec.ts',
        'home/home.spec.ts',
        'layouts/error/error.route.spec.ts',
        'layouts/main/main.spec.ts',
        'layouts/navbar/navbar.spec.ts',
        'layouts/profiles/page-ribbon.spec.ts',
        'shared/alert/alert.spec.ts',
        'shared/alert/alert-error.spec.ts',
        'shared/date/duration.pipe.spec.ts',
        'shared/date/format-medium-date.pipe.spec.ts',
        'shared/date/format-medium-datetime.pipe.spec.ts',
        'shared/pagination/item-count.spec.ts',
      ],
    },
    {
      condition: generator => generator.enableTranslation,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'shared/language/translate.directive.spec.ts',
        'shared/language/label.pipe.spec.ts',
        'shared/language/translation.provider.spec.ts',
      ],
    },
    {
      condition: generator => generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'account/password/password.spec.ts',
        'account/password/password.service.spec.ts',
        'account/password/password-strength-bar/password-strength-bar.spec.ts',
        'account/password-reset/init/password-reset-init.spec.ts',
        'account/password-reset/init/password-reset-init.service.spec.ts',
        'account/password-reset/finish/password-reset-finish.spec.ts',
        'account/password-reset/finish/password-reset-finish.service.spec.ts',
        'account/settings/settings.spec.ts',
      ],
    },
    {
      condition: generator => generator.generateUserRegistration,
      ...clientApplicationTemplatesBlock(),
      templates: [
        'account/activate/activate.spec.ts',
        'account/activate/activate.service.spec.ts',
        'account/register/register.spec.ts',
        'account/register/register.service.spec.ts',
      ],
    },
    {
      condition: generator => !generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['login/login.spec.ts'],
    },
    {
      condition: generator => generator.authenticationTypeOauth2,
      ...clientApplicationTemplatesBlock(),
      templates: ['login/login.service.spec.ts'],
    },
    {
      condition: generator => generator.authenticationTypeSession && generator.generateUserManagement,
      ...clientApplicationTemplatesBlock(),
      templates: ['account/sessions/sessions.spec.ts'],
    },
  ],
});

export const writeFiles = asWritingTask<AngularEntity, AngularApplication>(async function writeFiles({ application }) {
  if (!application.clientFrameworkAngular) return;

  await this.writeFiles({
    sections: files,
    context: application,
  });
});
