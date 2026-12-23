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
import { type InitialUser, type InitialUsersCredentials, getInitialUsersCredentials } from '../../common/support/initial-users.ts';

/** A hash no password matches, for the users without password: the column does not take a null. */
const NO_PASSWORD_HASH = '!';

/** The profiles the end to end tests run with: the known password of a user must be the one of both. */
const E2E_PROFILES = ['dev', 'prod'];

const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z\d]{53}$/;

const SUPPORTED_ROLES = ['ADMIN', 'USER'];

/**
 * Checks the initial users Spring Boot can create, and gives every user of the database a password hash: the generator does
 * not hash the passwords, the ones other than the default ones come with their BCrypt hash.
 */
export const prepareSpringBootInitialUsers = (
  application: InitialUsersCredentials & {
    initialUsers: InitialUser[];
    generateUserManagement?: boolean;
    generateInMemoryUserCredentials?: boolean;
    databaseTypeSql?: boolean;
    databaseType?: string;
  },
): void => {
  if (application.generateInMemoryUserCredentials && !application.defaultAdminUsername) {
    throw new Error('The user kept in memory is the first admin of the initial users that can log in, none was found.');
  }
  if (!application.generateUserManagement) return;

  for (const initialUser of application.initialUsers) {
    const { login, email, roles, profiles = {} } = initialUser;
    if (login.includes('@') && login !== email) {
      // The login is looked up as an email when it is one.
      throw new Error(`The login '${login}' of an initial user is an email, it must be the email of the user.`);
    }
    const unsupportedRole = roles.find(role => !SUPPORTED_ROLES.includes(role));
    if (unsupportedRole !== undefined) {
      throw new Error(
        `The role '${unsupportedRole}' of the initial user '${login}' is not supported, use ${SUPPORTED_ROLES.join(' or ')}.`,
      );
    }
    if (Object.keys(profiles).length > 0 && !application.databaseTypeSql) {
      throw new Error(
        `The profiles of the initial user '${login}' are supported by the SQL databases only, not by ${application.databaseType}.`,
      );
    }
    for (const { password, passwordHash } of [initialUser, ...Object.values(profiles)]) {
      if (password !== undefined && !passwordHash) {
        throw new Error(`The initial user '${login}' has a password without its BCrypt hash, set it as the passwordHash of the user.`);
      }
      if (passwordHash && !BCRYPT_HASH.test(passwordHash)) {
        throw new Error(`The passwordHash of the initial user '${login}' is not a BCrypt hash.`);
      }
    }
    initialUser.passwordHash ??= NO_PASSWORD_HASH;
  }
  Object.assign(application, getInitialUsersCredentials(application.initialUsers, application, { loginProfiles: E2E_PROFILES }));
};
