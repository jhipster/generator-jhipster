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
import { describe, expect, it } from 'expect-node';

import type { InitialUser } from '../../common/support/initial-users.ts';

import { getDeploymentInitialUsers, getKeycloakRealmUsers } from './keycloak-users.ts';

const createUser = (login: string, values: Partial<InitialUser> = {}): InitialUser => ({
  login,
  firstName: 'First',
  lastName: 'Last',
  email: `${login}@localhost`,
  langKey: 'en',
  roles: ['USER'],
  activated: true,
  password: login,
  ...values,
});

describe('docker - support - keycloak-users', () => {
  describe('getKeycloakRealmUsers', () => {
    it('should keep the id and the credential of the default users', () => {
      const [admin] = getKeycloakRealmUsers([createUser('admin', { roles: ['ADMIN', 'USER'] })]);
      expect(admin).toMatchObject({
        id: '4c973896-5761-41fc-8217-07c5d13a004b',
        login: 'admin',
        enabled: true,
        credential: { id: 'b860462b-9b02-48ba-9523-d3a8926a917b' },
        groups: ['/Admins', '/Users'],
      });
    });

    it('should write the password of the other users as text', () => {
      expect(getKeycloakRealmUsers([createUser('jane', { password: 'admin' })])).toEqual([
        {
          login: 'jane',
          enabled: true,
          firstName: 'First',
          lastName: 'Last',
          email: 'jane@localhost',
          credential: { type: 'password', value: 'admin' },
          groups: ['/Users'],
        },
      ]);
      expect(getKeycloakRealmUsers([createUser('admin', { password: 'secret' })])[0].credential).toEqual({
        type: 'password',
        value: 'secret',
      });
    });

    it('should not take a credential from the names of the language', () => {
      expect(getKeycloakRealmUsers([createUser('constructor')])[0].credential).toEqual({ type: 'password', value: 'constructor' });
    });

    it('should not use the values of the profiles', () => {
      const [user] = getKeycloakRealmUsers([
        createUser('admin', { activated: false, password: undefined, profiles: { test: { activated: true, password: 'admin' } } }),
      ]);
      expect(user.enabled).toBe(false);
      expect(user).not.toHaveProperty('credential');
    });
  });

  describe('getDeploymentInitialUsers', () => {
    it('should return the first user of each login', () => {
      const first = createUser('admin', { firstName: 'Gateway' });
      expect(
        getDeploymentInitialUsers([
          { authenticationTypeOauth2: true, initialUsers: [first, createUser('user')] },
          { authenticationTypeOauth2: true },
          { authenticationTypeOauth2: true, initialUsers: [createUser('admin'), createUser('jane')] },
        ]),
      ).toEqual([first, createUser('user'), createUser('jane')]);
    });

    it('should refuse two users with the same email', () => {
      const root = createUser('root', { email: 'admin@localhost' });
      const oauth2 = { authenticationTypeOauth2: true };
      expect(() =>
        getDeploymentInitialUsers([
          { ...oauth2, initialUsers: [createUser('admin')] },
          { ...oauth2, initialUsers: [root] },
        ]),
      ).toThrow("The initial users 'admin' and 'root' of the applications have the same email 'admin@localhost'");
    });

    it('should not return the users of an application without the realm', () => {
      const root = createUser('root', { email: 'admin@localhost' });
      expect(
        getDeploymentInitialUsers([
          { authenticationTypeOauth2: true, initialUsers: [createUser('admin')] },
          { authenticationTypeOauth2: false, initialUsers: [root] },
        ]),
      ).toEqual([createUser('admin')]);
    });
  });
});
