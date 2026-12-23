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

import { prepareSpringBootInitialUsers } from './initial-users.ts';

const PASSWORD_HASH = '$2a$10$gSAhZrxMllrbgj/kkK9UceBPpChGWJA7SYIb1Mqo.n5aNLq1/oRrC';

const createUser = (values: Partial<InitialUser> = {}): InitialUser => ({
  login: 'jane',
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@localhost',
  langKey: 'en',
  roles: ['USER'],
  activated: true,
  ...values,
});

const prepare = (initialUser: InitialUser, values: Partial<Parameters<typeof prepareSpringBootInitialUsers>[0]> = {}) =>
  prepareSpringBootInitialUsers({
    initialUsers: [initialUser],
    defaultAdminUsername: 'admin',
    defaultAdminPassword: 'admin',
    defaultAdminRoles: ['ADMIN'],
    defaultUserUsername: 'user',
    defaultUserPassword: 'user',
    defaultUserRoles: ['USER'],
    generateUserManagement: true,
    databaseTypeSql: true,
    databaseType: 'sql',
    ...values,
  });

describe('spring-boot - internal - initial-users', () => {
  it('should keep the hash of a password', () => {
    const user = createUser({ password: 'secret', passwordHash: PASSWORD_HASH });
    prepare(user);
    expect(user.passwordHash).toBe(PASSWORD_HASH);
  });

  it('should give a hash no password matches to a user without password', () => {
    const user = createUser();
    prepare(user);
    expect(user.passwordHash).toBe('!');
  });

  it('should leave the credentials empty for a password of the test profile only', () => {
    const credentials = {
      defaultAdminUsername: 'jane',
      defaultAdminPassword: 'admin',
      defaultAdminRoles: ['ADMIN'],
      defaultUserUsername: 'jane',
      defaultUserPassword: 'admin',
      defaultUserRoles: ['ADMIN'],
    };
    const access = { activated: true, password: 'admin', passwordHash: PASSWORD_HASH };
    const prepareProfiles = (profiles: InitialUser['profiles']) => {
      const application = {
        ...credentials,
        initialUsers: [createUser({ roles: ['ADMIN'], activated: false, profiles })],
        generateUserManagement: true,
        databaseTypeSql: true,
      };
      prepareSpringBootInitialUsers(application);
      return application;
    };
    expect(prepareProfiles({ test: access })).toMatchObject({ defaultAdminUsername: '', defaultAdminPassword: '' });
    expect(prepareProfiles({ dev: access, prod: access })).toMatchObject({ defaultAdminUsername: 'jane', defaultAdminPassword: 'admin' });
  });

  it('should refuse a password without its hash', () => {
    expect(() => prepare(createUser({ password: 'secret' }))).toThrow("The initial user 'jane' has a password without its BCrypt hash");
    expect(() => prepare(createUser({ profiles: { test: { password: 'secret' } } }))).toThrow('has a password without its BCrypt hash');
  });

  it('should refuse a hash that is not a BCrypt one', () => {
    const message = "The passwordHash of the initial user 'jane' is not a BCrypt hash.";
    for (const passwordHash of ['secret', `${PASSWORD_HASH}"`, `${PASSWORD_HASH};`, `{noop}secret`]) {
      expect(() => prepare(createUser({ passwordHash }))).toThrow(message);
      expect(() => prepare(createUser({ profiles: { prod: { passwordHash } } }))).toThrow(message);
    }
  });

  it('should accept an email as the login of its own user only', () => {
    expect(() => prepare(createUser({ login: 'jane@localhost' }))).not.toThrow();
    expect(() => prepare(createUser({ login: 'jane@example.com' }))).toThrow("The login 'jane@example.com' of an initial user is an email");
  });

  it('should refuse a role without authority', () => {
    expect(() => prepare(createUser({ roles: ['USER', 'EDITOR'] }))).toThrow(
      "The role 'EDITOR' of the initial user 'jane' is not supported",
    );
    expect(() => prepare(createUser({ roles: ['', 'USER'] }))).toThrow("The role '' of the initial user 'jane' is not supported");
  });

  it('should accept the profiles with a SQL database only', () => {
    const profiles = { test: { activated: true } };
    expect(() => prepare(createUser({ profiles }))).not.toThrow();
    expect(() => prepare(createUser({ profiles }), { databaseTypeSql: false, databaseType: 'mongodb' })).toThrow(
      "The profiles of the initial user 'jane' are supported by the SQL databases only, not by mongodb.",
    );
  });

  it('should not check the users the application does not keep in a database', () => {
    const user = createUser({ password: 'secret', roles: ['EDITOR'] });
    expect(() => prepare(user, { generateUserManagement: false })).not.toThrow();
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('should refuse a user kept in memory without an admin', () => {
    const values = { generateUserManagement: false, generateInMemoryUserCredentials: true };
    expect(() => prepare(createUser(), { ...values, defaultAdminUsername: '' })).toThrow('none was found');
    expect(() => prepare(createUser(), values)).not.toThrow();
  });
});
