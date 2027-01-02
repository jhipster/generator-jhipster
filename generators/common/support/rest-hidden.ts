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
import type { Entity as CommonEntity } from '../types.ts';

type RestHideable = { restHidden?: boolean };

/**
 * Refuses the `@RestHidden` that no backend can follow: on an id, which the clients open and edit the entity by, and on the field
 * a relationship shows, which the REST API would have to give.
 */
export const checkRestHiddenFields = (entities: CommonEntity[]): void => {
  for (const { name, builtIn, fields, relationships } of entities) {
    const hiddenFields = fields.filter(field => (field as RestHideable).restHidden);
    const [hiddenField] = hiddenFields;
    if (hiddenField && builtIn) {
      throw new Error(`The field ${hiddenField.fieldName} of the built-in entity ${name} can't be @RestHidden`);
    }
    const hiddenId = hiddenFields.find(field => field.id);
    if (hiddenId) {
      throw new Error(`The id ${hiddenId.fieldName} of ${name} can't be @RestHidden, the clients open and edit the entity by it`);
    }
    for (const { relationshipName, otherEntity, otherEntityField } of relationships) {
      const shownField = otherEntity.fields.find(field => field.fieldName === otherEntityField);
      if ((shownField as RestHideable | undefined)?.restHidden) {
        throw new Error(
          `The relationship ${relationshipName} of ${name} shows the field ${otherEntityField} of ${otherEntity.name}, which is @RestHidden: show another field`,
        );
      }
    }
  }
};
