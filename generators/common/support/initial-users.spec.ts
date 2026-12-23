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

import {
  type InitialUser,
  checkInitialUsers,
  getDefaultInitialUsers,
  getInitialUsersCredentials,
  resolveInitialUsers,
} from './initial-users.ts';

const defaults = {
  defaultAdminUsername: 'admin',
  defaultAdminPassword: 'admin',
  defaultAdminRoles: ['ADMIN', 'USER'],
  defaultUserUsername: 'user',
  defaultUserPassword: 'user',
  defaultUserRoles: ['USER'],
  nativeLanguage: 'en',
};

const createUser = (login: string, values: Partial<InitialUser> = {}): InitialUser => ({
  login,
  firstName: login,
  lastName: login,
  email: `${login}@localhost`,
  langKey: 'en',
  roles: ['USER'],
  activated: true,
  password: `${login}-password`,
  ...values,
});

describe('common - support - initial-users', () => {
  describe('getDefaultInitialUsers', () => {
    it('should return an admin and a user', () => {
      expect(getDefaultInitialUsers(defaults).map(user => ({ ...user }))).toEqual([
        {
          login: 'admin',
          password: 'admin',
          firstName: 'Administrator',
          lastName: 'Administrator',
          email: 'jhipster@example.com',
          activated: true,
          langKey: 'en',
          roles: ['ADMIN', 'USER'],
        },
        {
          login: 'user',
          password: 'user',
          firstName: 'User',
          lastName: 'User',
          email: 'user@example.com',
          activated: true,
          langKey: 'en',
          roles: ['USER'],
        },
      ]);
    });

    it('should keep the emails at localhost of an application that has them', () => {
      expect(getDefaultInitialUsers({ ...defaults, localhostUserEmails: true }).map(({ email }) => email)).toEqual([
        'admin@localhost',
        'user@localhost',
      ]);
    });

    it('should follow the default credentials changed afterwards', () => {
      const application = { ...defaults };
      const [admin, user] = getDefaultInitialUsers(application);
      application.defaultAdminUsername = 'root';
      application.defaultUserPassword = 'secret';
      expect(admin.login).toBe('root');
      expect(user.password).toBe('secret');
    });
  });

  describe('resolveInitialUsers', () => {
    it('should add the hashes of the default passwords, the ones of the profiles too', () => {
      const [user] = resolveInitialUsers([createUser('root', { password: 'admin', profiles: { test: { password: 'user' } } })], defaults);
      expect(user.passwordHash).toBe('$2a$10$gSAhZrxMllrbgj/kkK9UceBPpChGWJA7SYIb1Mqo.n5aNLq1/oRrC');
      expect(user.profiles).toEqual({
        test: { password: 'user', passwordHash: '$2a$10$VEjxo0jq2YG9Rbk2HmX9S.k1uZBGYUHdUcid3g/vfiEl7lwWgOH/K' },
      });
    });

    it('should keep the hash of the user and leave the unknown ones out', () => {
      const [withHash, withoutHash] = resolveInitialUsers(
        [createUser('one', { password: 'admin', passwordHash: 'hash' }), createUser('two')],
        defaults,
      );
      expect(withHash.passwordHash).toBe('hash');
      expect(withoutHash).not.toHaveProperty('passwordHash');
    });

    it('should drop the repeated roles', () => {
      expect(resolveInitialUsers([createUser('one', { roles: ['USER', 'USER'] })], defaults)[0].roles).toEqual(['USER']);
    });
  });

  describe('resolveInitialUsers - defaults', () => {
    it('should write the login and the email in lowercase', () => {
      expect(resolveInitialUsers([createUser('Root')], defaults)[0]).toMatchObject({ login: 'root', email: 'root@localhost' });
    });

    it('should activate a user by default', () => {
      const [active, inactive] = resolveInitialUsers(
        [createUser('one', { activated: undefined }), createUser('two', { activated: false })],
        defaults,
      );
      expect(active.activated).toBe(true);
      expect(inactive.activated).toBe(false);
    });

    it('should not take the hash of a password from the names of the language', () => {
      expect(resolveInitialUsers([createUser('one', { password: 'constructor' })], defaults)[0]).not.toHaveProperty('passwordHash');
    });

    it('should use the native language without a language', () => {
      const [user, french] = resolveInitialUsers([createUser('one', { langKey: undefined }), createUser('two', { langKey: 'fr' })], {
        nativeLanguage: 'pt-br',
      });
      expect(user.langKey).toBe('pt-br');
      expect(french.langKey).toBe('fr');
    });

    it('should drop the profiles without values', () => {
      const [none, some] = resolveInitialUsers(
        [
          createUser('one', { profiles: { test: {}, dev: { password: undefined } } }),
          createUser('two', { profiles: { test: {}, dev: { activated: false } } }),
        ],
        defaults,
      );
      expect(none).not.toHaveProperty('profiles');
      expect(some.profiles).toEqual({ dev: { activated: false } });
    });
  });

  describe('checkInitialUsers', () => {
    it('should accept valid users', () => {
      expect(() => checkInitialUsers([createUser('jane.doe-1@x', { firstName: "O'Neil" }), createUser('user')])).not.toThrow();
    });

    for (const [title, users, message] of [
      ['a repeated login', [createUser('user'), createUser('USER', { email: 'other@localhost' })], "The login 'user' is the one of more"],
      [
        'a repeated email',
        [createUser('one'), createUser('two', { email: 'ONE@localhost' })],
        "The email 'one@localhost' is the one of more",
      ],
      ['a login with a quote', [createUser("o'neil")], "The login 'o'neil' of an initial user must have only"],
      ['an empty login', [createUser('')], "The login '' of an initial user must have only"],
      ['a name with a semicolon', [createUser('one', { lastName: 'a;b' })], "The lastName of the initial user 'one' is required, without"],
      ['missing roles', [createUser('one', { roles: undefined })], "The roles of the initial user 'one' are required."],
      ['a missing name', [createUser('one', { firstName: undefined })], "The firstName of the initial user 'one' is required"],
      ['a missing email', [createUser('one', { email: undefined })], "The email of the initial user 'one' is required"],
      ['a user without login', [{ ...createUser('one'), login: undefined! }], "The login 'undefined' of an initial user must have only"],
      ['a name with a tab', [createUser('one', { firstName: 'a\tb' })], "The firstName of the initial user 'one' is required, without"],
      [
        'a name that is null in a csv',
        [createUser('one', { lastName: 'Null' })],
        "The lastName of the initial user 'one' must not be 'Null'",
      ],
      ['a login that is null in a csv', [createUser('null')], "The login of the initial user 'null' must not be 'null'"],
      ['a password with a tab', [createUser('one', { password: 'a\tb' })], "The password of the initial user 'one' must not have"],
      ['a password with an expression', [createUser('one', { password: 'a#{b}' })], "The password of the initial user 'one' must not have"],
      // eslint-disable-next-line no-template-curly-in-string
      ['a password with a placeholder', [createUser('one', { password: 'a${b}' })], "The password of the initial user 'one' must not have"],
      ['a password with a quote', [createUser('one', { password: "a'b" })], "The password of the initial user 'one' must not have"],
      [
        'a password of a profile with a quote',
        [createUser('one', { profiles: { test: { password: "a'b" } } })],
        "The password of the initial user 'one' must not have",
      ],
      [
        'a profile with a quote',
        [createUser('one', { profiles: { 'a"b': { activated: true } } })],
        "The profile 'a\"b' of the initial user 'one' must have only",
      ],
    ] as const) {
      it(`should refuse ${title}`, () => {
        expect(() => checkInitialUsers(resolveInitialUsers([...users], defaults))).toThrow(message);
      });
    }
  });

  describe('getInitialUsersCredentials', () => {
    const database = { ...defaults, generateUserManagement: true };
    const admin = createUser('admin', { roles: ['ADMIN', 'USER'] });

    it('should prefer the users of the default logins', () => {
      expect(
        getInitialUsersCredentials([createUser('other', { roles: ['ADMIN'] }), createUser('one'), admin, createUser('user')], database),
      ).toEqual({
        defaultAdminUsername: 'admin',
        defaultAdminPassword: 'admin-password',
        defaultAdminRoles: ['ADMIN', 'USER'],
        defaultUserUsername: 'user',
        defaultUserPassword: 'user-password',
        defaultUserRoles: ['USER'],
      });
    });

    it('should take the first admin and the first other user without the default logins', () => {
      expect(getInitialUsersCredentials([createUser('root', { roles: ['ADMIN'] }), createUser('jane')], database)).toMatchObject({
        defaultAdminUsername: 'root',
        defaultUserUsername: 'jane',
      });
    });

    it('should use the admin as the user without another one', () => {
      expect(getInitialUsersCredentials([admin], database)).toMatchObject({
        defaultUserUsername: 'admin',
        defaultUserPassword: 'admin-password',
        defaultUserRoles: ['ADMIN', 'USER'],
      });
    });

    it('should be empty without an admin that can log in', () => {
      expect(getInitialUsersCredentials([{ ...admin, activated: false }, createUser('user')], database)).toMatchObject({
        defaultAdminUsername: '',
        defaultAdminPassword: '',
        defaultAdminRoles: [],
        defaultUserUsername: 'user',
      });
      expect(getInitialUsersCredentials([{ ...admin, password: undefined }], database)).toMatchObject({ defaultAdminUsername: '' });
      expect(getInitialUsersCredentials([], database)).toMatchObject({ defaultAdminUsername: '', defaultUserUsername: '' });
    });

    it('should use the password of a profile for the users of a database only', () => {
      const users = [{ ...admin, activated: false, password: undefined, profiles: { test: { activated: true, password: 'secret' } } }];
      expect(getInitialUsersCredentials(users, database)).toMatchObject({ defaultAdminUsername: 'admin', defaultAdminPassword: 'secret' });
      expect(getInitialUsersCredentials(users, defaults)).toMatchObject({ defaultAdminUsername: '', defaultAdminPassword: '' });
    });

    it('should use the password valid in every login profile only', () => {
      const loginProfiles = ['dev', 'prod'];
      const known = { activated: true, password: 'secret' };
      const inactive = { ...admin, activated: false, password: undefined };
      const getAdmin = (profiles: InitialUser['profiles'], user: InitialUser = inactive) =>
        getInitialUsersCredentials([{ ...user, profiles }], database, { loginProfiles }).defaultAdminPassword;
      expect(getAdmin({ test: known })).toBe('');
      expect(getAdmin({ dev: known })).toBe('');
      expect(getAdmin({ dev: known, prod: { ...known, password: 'other' } })).toBe('');
      expect(getAdmin({ dev: known, prod: known })).toBe('secret');
      expect(getAdmin({ prod: { activated: false } }, admin)).toBe('');
      expect(getAdmin({ prod: { passwordHash: 'hash' } }, admin)).toBe('');
      expect(getAdmin({ test: { activated: false } }, admin)).toBe('admin-password');
    });

    it('should find the default admin by its own roles and in any case', () => {
      const users = [createUser('jane'), createUser('other', { roles: ['SUPER'] }), createUser('root', { roles: ['SUPER'] })];
      const values = { ...database, defaultAdminUsername: 'Root', defaultAdminRoles: ['SUPER'] };
      expect(getInitialUsersCredentials(users, values)).toMatchObject({ defaultAdminUsername: 'root', defaultUserUsername: 'jane' });
      expect(getInitialUsersCredentials(users, database)).toMatchObject({ defaultAdminUsername: '', defaultUserUsername: 'jane' });
    });
  });
});
