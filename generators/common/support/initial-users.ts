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
import { removeFieldsWithNullishValues } from '../../../lib/utils/object.ts';

/** The values of an initial user that a profile can change. */
export type InitialUserAccess = {
  /** Whether the user can log in, true by default. */
  activated?: boolean;
  /** The password as text, for each backend to hash its own way. A user without password cannot log in. */
  password?: string;
  /** The BCrypt hash of the password, required by Spring Boot for a password other than the default ones. */
  passwordHash?: string;
};

/** A user the application is created with, whichever the authentication type is. */
export type InitialUser = InitialUserAccess & {
  /** Written in lowercase, like the email, as the backends look for them. */
  login: string;
  firstName: string;
  lastName: string;
  email: string;
  /** The native language of the application by default. */
  langKey?: string;
  /** The authorities without the `ROLE_` prefix. */
  roles: string[];
  /**
   * The values of the user in each profile, over its own ones, like a password known in the tests only:
   * `{ activated: false, profiles: { test: { activated: true, password: 'admin' } } }`.
   */
  profiles?: Record<string, Partial<InitialUserAccess>>;
};

export type InitialUsersCredentials = {
  defaultAdminUsername: string;
  defaultAdminPassword: string;
  defaultAdminRoles: string[];
  defaultUserUsername: string;
  defaultUserPassword: string;
  defaultUserRoles: string[];
};

const ADMIN_ROLE = 'ADMIN';

const DEFAULT_PASSWORD_HASHES = new Map([
  ['admin', '$2a$10$gSAhZrxMllrbgj/kkK9UceBPpChGWJA7SYIb1Mqo.n5aNLq1/oRrC'],
  ['user', '$2a$10$VEjxo0jq2YG9Rbk2HmX9S.k1uZBGYUHdUcid3g/vfiEl7lwWgOH/K'],
]);

const withPasswordHash = <const Access extends Partial<InitialUserAccess>>(access: Access): Access => {
  const passwordHash = access.passwordHash ?? DEFAULT_PASSWORD_HASHES.get(access.password!);
  return passwordHash === undefined ? { ...access } : { ...access, passwordHash };
};

/**
 * The initial users of an application by default, an admin and a user.
 * They read the default credentials of the application, to follow the changes a blueprint makes to them.
 */
export const getDefaultInitialUsers = (
  application: InitialUsersCredentials & { nativeLanguage: string; localhostUserEmails?: boolean },
): [admin: InitialUser, user: InitialUser] => {
  const admin: InitialUser = {
    get login() {
      return application.defaultAdminUsername;
    },
    get password() {
      return application.defaultAdminPassword;
    },
    firstName: 'Administrator',
    lastName: 'Administrator',
    email: application.localhostUserEmails ? 'admin@localhost' : 'jhipster@example.com',
    activated: true,
    get langKey() {
      return application.nativeLanguage;
    },
    get roles() {
      return application.defaultAdminRoles;
    },
  };
  const user: InitialUser = {
    get login() {
      return application.defaultUserUsername;
    },
    get password() {
      return application.defaultUserPassword;
    },
    firstName: 'User',
    lastName: 'User',
    email: application.localhostUserEmails ? 'user@localhost' : 'user@example.com',
    activated: true,
    get langKey() {
      return application.nativeLanguage;
    },
    get roles() {
      return application.defaultUserRoles;
    },
  };
  return [admin, user];
};

/** The values set for each profile, without the profiles that set none. */
const resolveProfiles = (profiles: NonNullable<InitialUser['profiles']>): InitialUser['profiles'] => {
  const resolved = Object.entries(profiles)
    .map(([profile, access]) => [profile, withPasswordHash(removeFieldsWithNullishValues(access))] as const)
    .filter(([, access]) => Object.keys(access).length > 0);
  return resolved.length > 0 ? Object.fromEntries(resolved) : undefined;
};

/** The initial users with their final values, the hashes of the default passwords included. */
export const resolveInitialUsers = (initialUsers: InitialUser[], { nativeLanguage }: { nativeLanguage: string }): InitialUser[] =>
  initialUsers.map(initialUser => {
    const { profiles, ...values } = initialUser;
    const resolvedProfiles = profiles && resolveProfiles(profiles);
    return {
      ...withPasswordHash(values),
      login: values.login?.toLowerCase(),
      email: values.email?.toLowerCase(),
      langKey: values.langKey ?? nativeLanguage,
      activated: values.activated ?? true,
      roles: values.roles && [...new Set(values.roles)],
      ...(resolvedProfiles && { profiles: resolvedProfiles }),
    };
  });

/** Refuses the users the generated files cannot hold: repeated ones and values that would break the files they are written in. */
export const checkInitialUsers = (initialUsers: InitialUser[]): void => {
  const logins = new Set<string>();
  const emails = new Set<string>();
  for (const { login, password, firstName, lastName, email, langKey, roles, profiles = {} } of initialUsers) {
    if (!login || !/^[\w.@-]+$/.test(login)) {
      throw new Error(`The login '${login}' of an initial user must have only letters, digits, '_', '.', '@' and '-'.`);
    }
    for (const [name, value] of Object.entries({ login, firstName, lastName, email, langKey })) {
      if (/^null$/i.test(value ?? '')) {
        // Liquibase loads it from a csv file as a null, in any case.
        throw new Error(`The ${name} of the initial user '${login}' must not be '${value}'.`);
      }
    }
    for (const [name, value] of Object.entries({ firstName, lastName, email, langKey })) {
      if (value === undefined || /[";\\\p{Cc}]/u.test(value)) {
        throw new Error(
          `The ${name} of the initial user '${login}' is required, without quotes, semicolons, backslashes or control characters.`,
        );
      }
    }
    if (!roles) {
      throw new Error(`The roles of the initial user '${login}' are required.`);
    }
    if (logins.has(login.toLowerCase())) {
      throw new Error(`The login '${login}' is the one of more than one initial user.`);
    }
    if (emails.has(email.toLowerCase())) {
      throw new Error(`The email '${email}' is the one of more than one initial user.`);
    }
    for (const value of [password, ...Object.values(profiles).map(access => access.password)]) {
      if (value !== undefined && /["'\\\p{Cc}]|[#$]\{/u.test(value)) {
        // Gatling and Spring replace an expression, '#{' and '${'.
        throw new Error(
          `The password of the initial user '${login}' must not have quotes, backslashes, control characters, '#{' or '\${'.`,
        );
      }
    }
    for (const profile of Object.keys(profiles)) {
      if (!/^[\w-]+$/.test(profile)) {
        throw new Error(`The profile '${profile}' of the initial user '${login}' must have only letters, digits, '_' and '-'.`);
      }
    }
    logins.add(login.toLowerCase());
    emails.add(email.toLowerCase());
  }
};

/** Refuses the values longer than the fields of the user entity they are saved in. */
export const checkInitialUsersLength = (
  initialUsers: InitialUser[],
  fields: { fieldName: string; fieldValidateRulesMaxlength?: string | number }[],
): void => {
  for (const initialUser of initialUsers) {
    for (const { fieldName, fieldValidateRulesMaxlength: maxlength } of fields) {
      const value = initialUser[fieldName as keyof InitialUser];
      if (maxlength !== undefined && typeof value === 'string' && value.length > Number(maxlength)) {
        throw new Error(`The ${fieldName} of the initial user '${initialUser.login}' must have at most ${maxlength} characters.`);
      }
    }
  }
};

/**
 * The password the user logs in with: the one valid in every profile given, or without them its own one, else the first one of
 * its profiles.
 */
const findPassword = (initialUser: InitialUser, { usesProfiles, loginProfiles }: { usesProfiles: boolean; loginProfiles?: string[] }) => {
  const profiles = usesProfiles ? (initialUser.profiles ?? {}) : {};
  const passwords = (loginProfiles ? loginProfiles.map(profile => profiles[profile] ?? {}) : [{}, ...Object.values(profiles)])
    // A profile that changes the hash only has another password, not known.
    .map(access => ({ ...initialUser, ...(access.passwordHash && { password: undefined }), ...access }))
    .map(({ activated, password }) => (activated !== false && password ? password : undefined));
  if (loginProfiles) {
    return new Set(passwords).size === 1 ? passwords[0] : undefined;
  }
  return passwords.find(password => password !== undefined);
};

/**
 * The credentials the tests log in with, from the initial users that can log in: an admin and another user, or the admin for
 * both when there is no other one. Without an admin or without any user its credentials are empty.
 */
export const getInitialUsersCredentials = (
  initialUsers: InitialUser[],
  {
    defaultAdminUsername,
    defaultAdminRoles,
    defaultUserUsername,
    generateUserManagement,
  }: Pick<InitialUsersCredentials, 'defaultAdminUsername' | 'defaultAdminRoles' | 'defaultUserUsername'> & {
    generateUserManagement?: boolean;
  },
  /** The profiles the tests run with, every profile by default. */
  { loginProfiles }: { loginProfiles?: string[] } = {},
): InitialUsersCredentials => {
  // Only the users of a database have profiles.
  const usesProfiles = Boolean(generateUserManagement);
  const users = initialUsers
    .map(initialUser => ({
      login: initialUser.login,
      roles: initialUser.roles,
      password: findPassword(initialUser, { usesProfiles, loginProfiles }),
    }))
    .filter(({ password }) => password !== undefined);
  const none = { login: '', password: '', roles: [] as string[] };
  // A blueprint can give the default admin other roles.
  const isAdmin = (roles: string[]) =>
    roles.includes(ADMIN_ROLE) || (defaultAdminRoles.length > 0 && defaultAdminRoles.every(role => roles.includes(role)));
  const admins = users.filter(({ roles }) => isAdmin(roles));
  const admin = admins.find(({ login }) => login === defaultAdminUsername.toLowerCase()) ?? admins[0] ?? none;
  const user =
    users.find(({ login }) => login === defaultUserUsername.toLowerCase()) ?? users.find(({ roles }) => !isAdmin(roles)) ?? admin;
  return {
    defaultAdminUsername: admin.login,
    defaultAdminPassword: admin.password!,
    defaultAdminRoles: admin.roles,
    defaultUserUsername: user.login,
    defaultUserPassword: user.password!,
    defaultUserRoles: user.roles,
  };
};
