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
import { validations } from '../../../lib/jhipster/index.ts';
import type { Entity as ServerEntity, Field as ServerField } from '../types.d.ts';

const { REQUIRED } = validations.Validations;

/** Whether the field is declared readonly, and not an id. The content type of a blob is readonly like its blob. A built-in entity has its own APIs. */
const isDeclaredReadOnly = (entity: ServerEntity, field: ServerField): boolean => {
  const { contentTypeOf } = field as { contentTypeOf?: string };
  const { readonly } = (contentTypeOf ? entity.fields.find(other => other.fieldName === contentTypeOf) : field) ?? {};
  return !entity.builtIn && Boolean(readonly) && !field.id;
};

/** Whether the REST API reads the field without writing it, see `restAccessReadOnly` of the field. */
export const isRestAccessReadOnly = (entity: ServerEntity, field: ServerField): boolean =>
  isDeclaredReadOnly(entity, field) && !field.autoGenerate && !field.transient && !field.restHidden;

/**
 * Refuses a required readonly or `@RestHidden` field: the create leaves it empty, as the REST API ignores its value, and the form
 * can't fill a transient one. For a backend whose REST API ignores those fields, called once the server prepared the entity.
 * @param fillsDefaultValue - whether the create of the backend fills the default value of the field, never by default: a stored
 * field it fills can be required.
 */
export const checkRequiredReadOnlyFields = (
  entity: ServerEntity & { entityRestLayer?: boolean },
  { fillsDefaultValue }: { fillsDefaultValue?: (field: ServerField) => boolean } = {},
): void => {
  // A read only or an embedded entity, and one without a REST layer, have no create.
  if (entity.entityRestLayer === false || entity.readOnly || entity.embedded) return;
  for (const field of entity.fields) {
    const leftEmpty = field.restHidden || field.restAccessReadOnly || (isDeclaredReadOnly(entity, field) && field.transient);
    if (leftEmpty && field.fieldValidateRules?.includes(REQUIRED) && (field.transient || !fillsDefaultValue?.(field))) {
      const solution = fillsDefaultValue && !field.transient ? ' without a @DefaultValue the create can fill' : '';
      throw new Error(
        `The create can't fill the ${field.restHidden ? '@RestHidden' : 'readonly'} field ${field.fieldName} of ${entity.name}, so it can't be required${solution}`,
      );
    }
  }
};
