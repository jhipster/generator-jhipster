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

import type { Application, Entity } from './types.ts';

type UserManagementProperties<Entity extends { fields: unknown[] }> = {
  authenticationTypeUsesRemoteAuthorization: boolean;
  skipUserManagement: boolean;
  generateAuthenticationApi: boolean;
  generateUserManagement: boolean;
  skipUserRegistration?: boolean;
  /** Users register and activate their account themselves. */
  generateUserRegistration: boolean;
  generateBuiltInUserEntity?: boolean;
  generateBuiltInAuthorityEntity: boolean;
  /** The user entity, with its fields by their name, the source of the validations of the user in every layer. */
  user?: Entity & { adminUserDto?: string; fieldsByName?: Record<string, Entity['fields'][number]> };
  userManagement?: Entity;
  authority?: Entity;
  anyEntityHasRelationshipWithUser?: boolean;
};

export const mutateUserManagementApplication = {
  __override__: false,

  generateAuthenticationApi: data => data.applicationType !== 'microservice',
  authenticationTypeUsesRemoteAuthorization: data => data.authenticationType === 'oauth2',
  skipUserManagement: data =>
    !data.generateAuthenticationApi || data.authenticationTypeUsesRemoteAuthorization || data.databaseType === 'no',
  generateUserManagement: data => !data.skipUserManagement && data.generateAuthenticationApi,
  generateUserRegistration: data => data.generateUserManagement && !data.skipUserRegistration,

  syncUserWithIdp: data =>
    Boolean(
      (data.backendType ?? 'Java') === 'Java' &&
      data.authenticationType === 'oauth2' &&
      data.databaseType !== 'no' &&
      (data.applicationType === 'gateway' || data.anyEntityHasRelationshipWithUser),
    ),
  generateBuiltInUserEntity: ({ generateUserManagement, syncUserWithIdp }) => generateUserManagement || syncUserWithIdp,
  generateBuiltInAuthorityEntity: ({ generateBuiltInUserEntity, databaseType }) =>
    generateBuiltInUserEntity! && databaseType !== 'cassandra',
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Application<any>>, UserManagementProperties<Entity>>;

export type BaseApplicationAddedApplicationProperties<E extends Entity> = UserManagementProperties<E> & {
  javaNodeBuildPaths: string[];

  /** The fewest characters a user password may have, on the server and in the clients. */
  userPasswordMinLength: number;
  /** The most characters a password form accepts: a longer string cannot fit the bytes, a character taking at least one. */
  userPasswordMaxLength: number;
  /** The most bytes BCrypt accepts for a user password. */
  userPasswordMaxBytes: number;

  entitySuffix: string;
  dtoSuffix: string;

  skipCommitHook?: boolean;
  fakerSeed?: string;

  blueprints?: { name: string; version: string }[];
  testFrameworks?: string[];

  /** The type of the ids an entity does not declare, the configured one or the one of the backend. */
  defaultIdType: string;
};

export const mutateApplication = {
  ...mutateUserManagementApplication,

  javaNodeBuildPaths: (): string[] => [],
  entitySuffix: '',
  dtoSuffix: 'DTO',
  // A backend sets it first, by its database.
  defaultIdType: finalizeDefault((data: Application<any>) => (data as { pkType?: string }).pkType ?? 'Long'),

  // The password rules, declared once for the server and every client.
  userPasswordMinLength: 4,
  userPasswordMaxBytes: 72,
  // A character takes at least one byte, so a longer password could never fit the bytes.
  userPasswordMaxLength: finalizeDefault((data: Application<any>) => Math.min(50, data.userPasswordMaxBytes)),
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<Application<any>>,
  BaseApplicationAddedApplicationProperties<Entity>
>;
