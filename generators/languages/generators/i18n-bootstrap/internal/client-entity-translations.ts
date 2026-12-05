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

import { startCase } from '../../../../../lib/utils/string-utils.ts';
import { isContentTypeField } from '../../../../base-application/internal/content-type-fields.ts';
import { getEnumInfo } from '../../../../base-application/support/enum.ts';
import type { Entity as ClientEntity } from '../../../../client/types.d.ts';

/**
 * The texts of an entity in a language, its translation file: the content type field of a blob is shown with its blob. Its keys
 * are rooted at the translation root of the application, the `frontendAppName` of the templates of the translations.
 */
export const getEntityTranslationContext = (
  application: { baseName: string; appTranslationRoot: string; clientSrcDir?: string; clientI18nDir?: string },
  entity: ClientEntity,
  languageTag: string,
) => {
  const { baseName, appTranslationRoot, clientSrcDir, clientI18nDir } = application;
  return {
    ...entity,
    fields: entity.fields.filter(field => !isContentTypeField(field)),
    baseName,
    clientSrcDir,
    clientI18nDir,
    frontendAppName: appTranslationRoot,
    lang: languageTag,
  };
};

/** The translation of each enum of an entity, its file prefixed with the client root folder of the entity. */
export const getEntityEnumTranslations = (entity: ClientEntity, appTranslationRoot: string) =>
  entity.fields
    .filter(field => field.fieldIsEnum && !field.clientConstantsAsValues)
    .map(field => {
      const { clientRootFolder, enumInstance, enumName, enumValues } = getEnumInfo(field, entity.clientRootFolder);
      return {
        file: `${clientRootFolder}${enumInstance}`,
        translation: {
          [appTranslationRoot]: {
            [enumName]: { null: '', ...Object.fromEntries(enumValues.map(({ name, value }) => [name, value])) },
          },
        },
      };
    });

/** The label of the menu entry of an entity, in the entities menu. */
export const getEntityMenuTranslationValue = (entity: ClientEntity) =>
  entity.entityNameHumanized ?? startCase(entity.entityNameCapitalized);
