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
import { type EnumValue, type EnumValues, parseEnumValues } from '../../../lib/utils/enum.ts';
import { lowerFirst } from '../../../lib/utils/string-utils.ts';
import { formatDocAsJavaDoc } from '../../java/support/doc.ts';
import type { Field } from '../types.d.ts';

type EnumField = Pick<
  Field,
  'fieldType' | 'fieldValues' | 'fieldValuesJavadocs' | 'fieldTypeDocumentation' | 'enumInstance' | 'clientConstantsAsValues'
>;

export type EnumValuesData = {
  withoutCustomValues: boolean;
  withSomeCustomValues: boolean;
  withCustomValues: boolean;
};

export type EnumNameValue = {
  name: string;
  value: string;
  comment?: string;
};

export const getCustomValuesState = (enumValues: EnumValue[] | string[]): EnumValuesData => {
  const custom = enumValues.filter(entry => (typeof entry === 'string' ? entry.includes('(') : entry.value !== undefined)).length;
  return {
    withoutCustomValues: custom === 0,
    withSomeCustomValues: custom > 0 && custom < enumValues.length,
    withCustomValues: custom === enumValues.length,
  };
};

/** Keep the legacy list for blueprints, without flattening structured custom values into ambiguous strings. */
export const splitEnumValues = (values: EnumValues): string[] =>
  typeof values === 'string' ?
    values
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)
  : values.map(({ name }) => name);

export const getEnumNameValues = (
  enums: EnumValue[] | string[],
  customValuesState: Pick<EnumValuesData, 'withoutCustomValues'>,
  comments?: Record<string, string>,
): EnumNameValue[] =>
  enums.map(entry => {
    if (typeof entry === 'string') {
      entry = customValuesState.withoutCustomValues ? { name: entry } : parseEnumValues(entry)[0];
    }
    const { name, value } = entry;
    return {
      name,
      value: value ?? name,
      comment: comments?.[name] && formatDocAsJavaDoc(comments[name], 4),
    };
  });

/**
 * Build an enum object
 * @param {Object} field - entity field
 * @param {String} [clientRootFolder] - the client's root folder
 * @return {Object} the enum info.
 */

export const getEnumInfo = (
  field: EnumField,
  clientRootFolder?: string,
): EnumValuesData & {
  enumName: string;
  enumInstance: string;
  /** Prefer `enumValues`: the raw entries are ambiguous, so structured values give only the names, without the custom values. */
  enums: string[];
  enumValues: EnumNameValue[];
  clientRootFolder: string;
  enumJavadoc?: string;
} => {
  const entries = parseEnumValues(field.fieldValues, { clientConstants: field.clientConstantsAsValues });
  const customValuesState = getCustomValuesState(entries);
  return {
    enumName: field.fieldType,
    enumJavadoc: field.fieldTypeDocumentation && formatDocAsJavaDoc(field.fieldTypeDocumentation),
    enumInstance: field.enumInstance ?? lowerFirst(field.fieldType),
    enums: splitEnumValues(field.fieldValues!),
    ...customValuesState,
    enumValues: getEnumNameValues(entries, customValuesState, field.fieldValuesJavadocs),
    clientRootFolder: clientRootFolder ? `${clientRootFolder}-` : '',
  };
};
