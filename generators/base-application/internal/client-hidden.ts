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

/** A field the web clients leave out of the list, the details and the form, and its former property. */
type Hideable = { clientHidden?: boolean; hidden?: boolean };
type HideableField = Hideable & { fieldName?: string; options?: Hideable };

/**
 * Gives the fields declared with the former `hidden`, also in their options, its new name, `clientHidden`, which wins when both are
 * declared.
 *
 * @returns the fields declared with the former name.
 */
export const renameHiddenFields = <F extends HideableField>({ fields = [] }: { fields?: F[] }): F[] =>
  fields.filter(field => {
    const { clientHidden } = field;
    const formerFields = [field, field.options].filter(hideable => hideable?.hidden !== undefined) as Hideable[];
    for (const former of formerFields) {
      former.clientHidden ??= clientHidden ?? former.hidden;
      delete former.hidden;
    }
    return formerFields.length > 0;
  });

/** Keeps the former `hidden` as an alias of `clientHidden`, for the blueprints that read or set it. */
export const aliasHiddenField = (field: HideableField): void => {
  const clientHidden = field.clientHidden ?? field.hidden;
  if (clientHidden !== undefined) {
    field.clientHidden = clientHidden;
  }
  Object.defineProperty(field, 'hidden', {
    get(this: HideableField) {
      return this.clientHidden;
    },
    set(this: HideableField, value: boolean | undefined) {
      this.clientHidden = value;
    },
    // Copied with the field when it is hidden.
    enumerable: Boolean(clientHidden),
    configurable: true,
  });
};
