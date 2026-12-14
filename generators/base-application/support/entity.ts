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

import { upperFirst } from '../../../lib/utils/string-utils.ts';
import type { Entity as BaseApplicationEntity } from '../types.ts';

export const findEntityInEntities = (entityName: string, entities: BaseApplicationEntity[]): BaseApplicationEntity | undefined =>
  entities.find(entity => upperFirst(entity.name) === upperFirst(entityName));

/** The authorities an entity declares in one of its options, none when the option is empty. */
const declaredAuthorities = (authorities?: string): string[] => authorities?.split(',').filter(Boolean) ?? [];

/**
 * The authorities of the REST resource and of the routes of an entity: the ones writing it (`entityAuthority`, ROLE_USER
 * when the entity declares none), and the ones reading it, those with its `entityReadAuthority`. An empty option asks for
 * no authority, an authenticated user only: empty writing ones leave the reading ones to the `entityReadAuthority`.
 * The default writing ones read an entity only when it declares no reading ones: an entity declaring only who reads it
 * keeps its reading to them.
 */
export const getEntityAuthorities = (entity: {
  entityAuthority?: string;
  entityAuthorityFromDefault?: boolean;
  entityReadAuthority?: string;
}): { authorities: string[]; readAuthorities: string[] } => {
  const authorities = declaredAuthorities(entity.entityAuthority);
  const readingAuthorities = declaredAuthorities(entity.entityReadAuthority);
  const writingAuthoritiesReading = entity.entityAuthorityFromDefault && readingAuthorities.length > 0 ? [] : authorities;
  const readAuthorities = entity.entityReadAuthority === '' ? [] : [...writingAuthoritiesReading, ...readingAuthorities];
  return { authorities, readAuthorities };
};
