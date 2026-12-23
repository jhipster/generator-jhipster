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
import { type MutateDataParam, type MutateDataPropertiesWithRequiredProperties, finalizeDefault } from '../../lib/utils/object.ts';
import { LOGIN_REGEX } from '../generator-constants.ts';

import type { InitialUser } from './support/initial-users.ts';
import type { Application as CommonApplication } from './types.ts';

export type CommonAddedApplicationProperties = {
  gatewayServicesApiAvailable?: boolean;

  endpointPrefix?: string;
  authenticationUsesCsrf: boolean;
  /**
   * True if the login keeps the user logged in across sessions on request: the jwt token validity, the session remember-me cookie.
   */
  authenticationUsesRememberMe: boolean;

  devServerPort: number;
  /**
   * The address the development tools of the application reach the local server at, like the proxy of the dev server.
   * An IPv4 address or a host name: written as the host of the urls (`http://<loopbackAddress>:<port>`) and as the address
   * of the local services, like Hazelcast and Cassandra, an IPv6 address fits neither.
   */
  loopbackAddress: string;
  serverPort: number;
  gatewayServerPort: number | undefined;

  loginRegex?: string;

  skipClient?: boolean;
  skipServer?: boolean;

  /** The backend provides a websocket, whichever it is. */
  websocketAny: boolean;
  /**
   * The user tracker: the activity of the users sent by the clients through the websocket of a Spring Boot backend, and its admin page.
   * False unless the backend sets it.
   */
  generateUserTracker: boolean;

  generateInMemoryUserCredentials: boolean;
  /**
   * The users the application is created with, whichever the authentication type is: the ones of the database, of the
   * Keycloak realm or, the first admin only, in memory. A blueprint changes them at the preparing priority of its
   * `common:bootstrap`, the default credentials follow them at the post preparing one: changing the default credentials
   * after the preparing priority does not change the users.
   */
  initialUsers: InitialUser[];
  /** The credentials of the initial users the tests log in with: empty when no initial user can log in. */
  defaultUserUsername: string;
  defaultUserPassword: string;
  defaultUserRoles: string[];
  defaultAdminUsername: string;
  defaultAdminPassword: string;
  defaultAdminRoles: string[];

  /**
   * True if the application has at least one non-builtin entity.
   */
  hasNonBuiltInEntity?: boolean;
};

export const mutateApplication = {
  __override__: false,

  loginRegex: LOGIN_REGEX,

  authenticationTypeSession: data => data.authenticationType === 'session',
  authenticationTypeJwt: data => data.authenticationType === 'jwt',
  authenticationTypeOauth2: data => data.authenticationType === 'oauth2',

  websocketAny: ({ websocket }) => typeof websocket === 'string' && websocket !== 'no',
  generateUserTracker: finalizeDefault(() => false),

  authenticationUsesCsrf: ({ authenticationType }) => ['oauth2', 'session'].includes(authenticationType!),
  // The session remember-me tokens are stored with the users.
  authenticationUsesRememberMe: finalizeDefault(
    (data: CommonApplication) => data.authenticationTypeJwt || (data.authenticationTypeSession && data.generateUserManagement),
  ),
  endpointPrefix: ({ applicationType, lowercaseBaseName }) => (applicationType === 'microservice' ? `services/${lowercaseBaseName}` : ''),

  devServerPort: finalizeDefault(() => 9060),
  loopbackAddress: '127.0.0.1',
  serverPort: ({ applicationTypeMicroservice }) => (applicationTypeMicroservice ? 8081 : 8080),
  gatewayServerPort: (ctx, { undefinedMarker }) => (ctx.microfrontend && ctx.applicationTypeMicroservice ? 8080 : undefinedMarker),

  generateInMemoryUserCredentials: data =>
    data.generateAuthenticationApi && data.skipUserManagement && !data.authenticationTypeUsesRemoteAuthorization,
  defaultAdminUsername: 'admin',
  defaultAdminPassword: 'admin',
  defaultAdminRoles: ['ADMIN', 'USER'],
  defaultUserUsername: data => (data.generateInMemoryUserCredentials ? data.defaultAdminUsername : 'user'),
  defaultUserPassword: data => (data.generateInMemoryUserCredentials ? data.defaultAdminPassword : 'user'),
  defaultUserRoles: data => (data.generateInMemoryUserCredentials ? data.defaultAdminRoles : ['USER']),
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<CommonApplication>,
  Omit<CommonAddedApplicationProperties, 'initialUsers'>
>;
