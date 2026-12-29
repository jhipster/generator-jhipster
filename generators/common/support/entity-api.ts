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
import type { Entity as CommonEntity } from '../types.ts';

/**
 * Refuses two entities at the same address of the REST API, like Person and People, both at `/api/people`: the server cannot map both.
 * The address is part of the API, so it is not changed to avoid the conflict.
 */
export const checkEntitiesApiConflicts = (
  entities: (CommonEntity & { entityRestLayer?: boolean })[],
  { applicationTypeMicroservice }: { applicationTypeMicroservice?: boolean },
): void => {
  const entityNameByApi = new Map<string, string>();
  for (const { name, entityApi, entityApiUrl, embedded, builtIn, builtInUser, entityRestLayer, skipServer, skipClient } of entities) {
    // The users have a public API without having the REST layer of the entities.
    if (embedded || (entityRestLayer === false && !builtInUser)) continue;
    // An entity without server nor client is not generated; the built-in ones have files of their own.
    if (skipServer && skipClient && !builtIn) continue;

    // A microservice serves all its entities, a gateway reaches those of each microservice at an address of its own.
    const api = applicationTypeMicroservice ? `api/${entityApiUrl}` : `${entityApi}api/${entityApiUrl}`;
    const otherEntityName = entityNameByApi.get(api);
    if (otherEntityName) {
      throw new Error(`The entities '${otherEntityName}' and '${name}' have the same API address '/${api}', rename one of them.`);
    }
    entityNameByApi.set(api, name);
  }
};
