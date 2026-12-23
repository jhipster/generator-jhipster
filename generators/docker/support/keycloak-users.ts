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
import type { InitialUser } from '../../common/support/initial-users.ts';

type KeycloakRealmUser = {
  id?: string;
  createdTimestamp?: number;
  login: string;
  enabled: boolean;
  firstName: string;
  lastName: string;
  email: string;
  /** The fields of the credential of the user, none for a user without password. */
  credential?: Record<string, string | number>;
  groups: string[];
};

/** The ids and the hashed passwords of the default users, kept for the realm not to change at each generation. */
const DEFAULT_USERS: Record<string, { id: string; createdTimestamp: number }> = {
  admin: { id: '4c973896-5761-41fc-8217-07c5d13a004b', createdTimestamp: 1505479415590 },
  user: { id: 'c4af4e2f-b432-4c3b-8405-cca86cd5b97b', createdTimestamp: 1505479373742 },
};

const CREDENTIAL_DATA = '{"hashIterations":27500,"algorithm":"pbkdf2-sha256"}';

const DEFAULT_CREDENTIALS: Record<string, Record<string, string | number>> = {
  admin: {
    id: 'b860462b-9b02-48ba-9523-d3a8926a917b',
    type: 'password',
    createdDate: 1505479429154,
    secretData:
      '{"value":"4pf9K2jWSCcHC+CwsZP/qidN5pSmDUe6AX6wBerSGdBVKkExay8MWKx+EKmaaObZW6FVsD8vdW/ZsyUFD9gJ1Q==","salt":"1/qNkZ5kr77jOMOBPBogGw=="}',
    credentialData: CREDENTIAL_DATA,
  },
  user: {
    id: '7821832b-1e82-45a2-b8d3-f1a6ad909e64',
    type: 'password',
    createdDate: 1505479392766,
    secretData:
      '{"value":"MbKsMgWPnZyImih8s4SaoCSCq+XIY/c6S9F93sXEidHF1TjPWxCqMkec0+o3860CMLXHt3az61cIJOWI0FW9aw==","salt":"fmpBI1r8R1u75hDLMUlwBw=="}',
    credentialData: CREDENTIAL_DATA,
  },
};

/**
 * The users of the Keycloak realm: the initial users with their own values, the realm does not know the profiles of the
 * application. Keycloak hashes the passwords given as text when it imports the realm.
 */
export const getKeycloakRealmUsers = (initialUsers: InitialUser[]): KeycloakRealmUser[] =>
  initialUsers.map(({ login, activated, firstName, lastName, email, password, roles }) => {
    // The id of a credential is unique: the default one is of the default user.
    const defaultCredential = password === login && Object.hasOwn(DEFAULT_CREDENTIALS, login) ? DEFAULT_CREDENTIALS[login] : undefined;
    return {
      ...DEFAULT_USERS[login],
      login,
      enabled: activated !== false,
      firstName,
      lastName,
      email,
      ...(password !== undefined && { credential: defaultCredential ?? { type: 'password', value: password } }),
      groups: [...(roles.includes('ADMIN') ? ['/Admins'] : []), ...(roles.includes('USER') ? ['/Users'] : [])],
    };
  });

/**
 * The initial users of the applications of a deployment that share the realm, the OAuth2 ones: the first one of each login. A user
 * one of the applications does not have is still in the realm for the other ones. Keycloak refuses two users with the same email.
 */
export const getDeploymentInitialUsers = (
  applications: { authenticationTypeOauth2?: boolean; initialUsers?: InitialUser[] }[],
): InitialUser[] => {
  const users = new Map<string, InitialUser>();
  for (const initialUser of applications.flatMap(app => (app.authenticationTypeOauth2 ? (app.initialUsers ?? []) : []))) {
    if (users.has(initialUser.login)) continue;
    const sameEmail = [...users.values()].find(({ email }) => email === initialUser.email);
    if (sameEmail) {
      throw new Error(
        `The initial users '${sameEmail.login}' and '${initialUser.login}' of the applications have the same email '${initialUser.email}', the Keycloak realm they share needs a different one for each.`,
      );
    }
    users.set(initialUser.login, initialUser);
  }
  return [...users.values()];
};
