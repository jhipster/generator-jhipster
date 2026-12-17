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
import pluralizeLibrary from 'pluralize';

import { isReservedFieldName } from '../../../lib/jhipster/reserved-keywords.ts';
import { pluralize } from '../../../lib/utils/string-utils.ts';

/** The singular of a name, or the name itself when its singular is empty, like the one of `s`. */
export const singularOf = (name: string): string => pluralizeLibrary.singular(name) || name;

/** The plural of a name, with an ending forced only when it would be the same as the singular. */
export const pluralOf = (name: string): string => {
  const plural = pluralizeLibrary.plural(name);
  return plural === singularOf(name) ? pluralize(plural, { force: true }) : plural;
};

/** The name of a variable with an item of a property: `classes` can't name it `class`. */
export const itemNameOf = (name: string): string => {
  const singular = singularOf(name);
  return isReservedFieldName(singular) ? `${singular}_` : singular;
};
