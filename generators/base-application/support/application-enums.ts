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
import { isDeepStrictEqual } from 'node:util';

import type { Entity as BaseEntity } from '../../../lib/jhipster/types/entity.ts';
import type { Enum } from '../enums.ts';
import type { Entity as BaseApplicationEntity, Field as BaseApplicationField } from '../types.d.ts';

import { getEnumValuesWithCustomValues } from './prepare-field.ts';

/** The name of the custom object of the enums of the application. */
export const ENUMS_CUSTOM_OBJECT = 'enums';

/**
 * The custom object of the enums, which every generator of an application declares: loaded once the entities are
 * loaded, prepared before the entities, so the fields read their prepared enum.
 */
export const enumsCustomObject = { name: ENUMS_CUSTOM_OBJECT, before: 'preparingEachEntity' };

/** The enums of the application, shared by its generators. */
export const CONTEXT_DATA_APPLICATION_ENUMS_KEY = 'jhipster:application:enums';

/** How a field declares its enum: two fields of an enum declare it the same way. */
const enumDeclaration = (
  entityName: string,
  field: Pick<
    BaseApplicationField,
    'fieldName' | 'fieldValues' | 'fieldTypeDocumentation' | 'fieldValuesJavadocs' | 'clientConstantsAsValues'
  >,
) => ({
  values: getEnumValuesWithCustomValues(field.fieldValues!, {
    clientConstants: field.clientConstantsAsValues,
    fieldPath: `${entityName}.${field.fieldName}`,
  }),
  documentation: field.fieldTypeDocumentation,
  valuesDocumentation: field.fieldValuesJavadocs,
});

/**
 * The enums of the fields of the entities, by their name, the type of the fields: a field with values (`fieldValues`)
 * uses an enum. Each field gets its enum (`enum`). Two fields of an enum declaring other values or documentation are an
 * error.
 */
export const loadApplicationEnums = (entities: BaseEntity[]): Enum<BaseApplicationEntity, BaseApplicationField>[] => {
  const enums = new Map<string, Enum<BaseApplicationEntity, BaseApplicationField>>();
  for (const entity of entities) {
    for (const field of entity.fields ?? []) {
      if (!field.fieldValues) continue;
      const { fieldType: name } = field;
      let fieldEnum = enums.get(name);
      if (fieldEnum) {
        const [{ entity: otherEntity, field: otherField }] = fieldEnum.references;
        if (!isDeepStrictEqual(enumDeclaration(entity.name, field), enumDeclaration(otherEntity.name, otherField))) {
          throw new Error(
            `The enum ${name} of ${entity.name}.${field.fieldName} declares other values or documentation than the one of ${otherEntity.name}.${otherField.fieldName}.`,
          );
        }
      } else {
        fieldEnum = {
          name,
          values: field.fieldValues,
          documentation: field.fieldTypeDocumentation,
          valuesDocumentation: field.fieldValuesJavadocs,
          references: [],
        };
        enums.set(name, fieldEnum);
      }
      fieldEnum.references.push({ entity: entity as BaseApplicationEntity, field: field as BaseApplicationField });
      (field as BaseApplicationField).enum = fieldEnum;
    }
  }
  return [...enums.values()];
};

/**
 * The enum info of an enum of the application, prepared once (`mutateEnum`), as `getEnumInfo` gives the one of a field using
 * it.
 * @param clientRootFolder - the client root folder of the entity the enum is written for
 */
export const getApplicationEnumInfo = (applicationEnum: Enum, clientRootFolder?: string) => {
  const { enumName, enumJavadoc, enumInstance, enums, withoutCustomValues, withSomeCustomValues, withCustomValues, enumValues } =
    applicationEnum;
  return {
    enumName: enumName!,
    enumJavadoc,
    enumInstance: enumInstance!,
    enums: enums!,
    withoutCustomValues: withoutCustomValues!,
    withSomeCustomValues: withSomeCustomValues!,
    withCustomValues: withCustomValues!,
    enumValues: enumValues!,
    clientRootFolder: clientRootFolder ? `${clientRootFolder}-` : '',
  };
};

/**
 * The uses of the enums by the entities written: every entity, or the ones of the entities option.
 * @param entitiesToWrite - the names of the entities of the entities option
 */
export const getEnumReferencesToWrite = <E extends Enum>(applicationEnum: E, entitiesToWrite: string[] = []): E['references'] =>
  applicationEnum.references.filter(({ entity }) => entitiesToWrite.length === 0 || entitiesToWrite.includes(entity.name));

/**
 * The entities written using the enums: every entity, or the ones of the entities option.
 * @param entitiesToWrite - the names of the entities of the entities option
 */
export const getEnumEntitiesToWrite = <E extends Enum>(enums: E[], entitiesToWrite?: string[]): E['references'][number]['entity'][] => [
  ...new Set(enums.flatMap(applicationEnum => getEnumReferencesToWrite(applicationEnum, entitiesToWrite).map(({ entity }) => entity))),
];
