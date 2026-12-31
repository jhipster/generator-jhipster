/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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

import { checkEntitiesApiConflicts } from './entity-api.ts';

const person = { name: 'Person', entityApi: '', entityApiUrl: 'people' };
const people = { name: 'People', entityApi: '', entityApiUrl: 'people' };
const check = (entities: Record<string, unknown>[], application = {}) => checkEntitiesApiConflicts(entities as any, application);

describe('checkEntitiesApiConflicts', () => {
  it('should accept entities at different addresses', () => {
    expect(() => check([person, { name: 'Order', entityApi: '', entityApiUrl: 'orders' }])).not.toThrow();
  });

  it('should refuse two entities at the same address', () => {
    expect(() => check([person, people])).toThrow(
      "The entities 'Person' and 'People' have the same API address '/api/people', rename one of them.",
    );
  });

  it('should refuse an entity at the address of the public users', () => {
    const user = { name: 'User', entityApi: '', entityApiUrl: 'users', builtInUser: true, entityRestLayer: false };
    expect(() => check([user, { name: 'Users', entityApi: '', entityApiUrl: 'users' }])).toThrow("'/api/users'");
  });

  it('should ignore an entity without an API', () => {
    expect(() => check([{ ...person, embedded: true }, people])).not.toThrow();
    expect(() => check([person, { ...people, entityRestLayer: false }])).not.toThrow();
  });

  it('should ignore an entity without server nor client, unless it is a built-in one', () => {
    const skipped = { ...person, skipServer: true, skipClient: true };
    expect(() => check([skipped, people])).not.toThrow();
    expect(() => check([{ ...skipped, skipClient: false }, people])).toThrow("'/api/people'");
    expect(() => check([{ ...skipped, builtIn: true }, people])).toThrow("'/api/people'");
  });

  it('should accept the same address at different microservices of a gateway', () => {
    expect(() => check([person, { ...people, entityApi: 'services/crm/' }])).not.toThrow();
  });

  it('should refuse the same address at a gateway for one microservice', () => {
    const entityApi = 'services/crm/';
    expect(() =>
      check([
        { ...person, entityApi },
        { ...people, entityApi },
      ]),
    ).toThrow("'/services/crm/api/people'");
  });

  it('should refuse the address of a built-in entity at a microservice', () => {
    expect(() => check([person, { ...people, entityApi: 'services/crm/' }], { applicationTypeMicroservice: true })).toThrow(
      "'/api/people'",
    );
  });
});
