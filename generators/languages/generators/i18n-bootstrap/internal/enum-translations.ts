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

import { getApplicationEnumInfo } from '../../../../base-application/support/application-enums.ts';
import type { Enum } from '../../../../base-application/types.d.ts';
import type { Entity as LanguagesEntity } from '../../../types.d.ts';

/**
 * The client root folders of the entities using an enum whose values are translated: once in each of them, as its translation
 * file and keys are prefixed with it. Every entity using it: the generator writing them chooses the entities.
 */
export const getEnumClientRootFolders = (references: Enum<LanguagesEntity, LanguagesEntity['fields'][number]>['references']): Set<string> =>
  new Set(
    references
      .filter(({ entity, field }) => !entity.builtInUser && !field.clientConstantsAsValues)
      .map(({ entity }) => entity.clientRootFolder),
  );

/**
 * The translation of an enum, its file prefixed with the client root folder of the entities using it, its keys rooted at
 * `i18nKeyRoot`, the root of the translation keys of the application.
 */
export const getEnumTranslation = (applicationEnum: Enum, entityClientRootFolder: string, i18nKeyRoot: string) => {
  const { clientRootFolder, enumInstance, enumName, enumValues } = getApplicationEnumInfo(applicationEnum, entityClientRootFolder);
  return {
    file: `${clientRootFolder}${enumInstance}`,
    translation: {
      [i18nKeyRoot]: {
        [enumName]: { null: '', ...Object.fromEntries(enumValues.map(({ name, value }) => [name, value])) },
      },
    },
  };
};
