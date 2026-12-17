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
import { lowerFirst } from '../../../lib/utils/string-utils.ts';
import { formatDocAsJavaDoc } from '../../java/support/doc.ts';
import type { Field as BaseApplicationField } from '../types.d.ts';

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

const doesTheEnumValueHaveACustomValue = (enumValue: string) => enumValue.includes('(');

/** Whether the values of an enum declare a custom value (`NAME (value)`): none of them, some of them or all of them. */
export const getCustomValuesState = (enumValues: string[]): EnumValuesData => {
  const state = {
    withoutCustomValue: 0,
    withCustomValue: 0,
  };
  enumValues.forEach(enumValue => {
    if (doesTheEnumValueHaveACustomValue(enumValue)) {
      state.withCustomValue++;
    } else {
      state.withoutCustomValue++;
    }
  });
  return {
    withoutCustomValues: state.withCustomValue === 0,
    withSomeCustomValues: state.withCustomValue !== 0 && state.withoutCustomValue !== 0,
    withCustomValues: state.withoutCustomValue === 0,
  };
};

/**
 * The values of an enum, with their custom value, the name when they have none, and the Javadoc of their documentation.
 * @param enums - the values as declared, trimmed
 * @param comments - the documentation of each value, by its name
 */
export const getEnumNameValues = (
  enums: string[],
  customValuesState: Pick<EnumValuesData, 'withoutCustomValues'>,
  comments?: Record<string, string>,
): EnumNameValue[] => {
  if (customValuesState.withoutCustomValues) {
    return enums.map(enumValue => ({
      name: enumValue,
      value: enumValue,
      comment: comments?.[enumValue] && formatDocAsJavaDoc(comments[enumValue], 4),
    }));
  }
  return enums.map(enumValue => {
    if (!doesTheEnumValueHaveACustomValue(enumValue)) {
      return {
        name: enumValue.trim(),
        value: enumValue.trim(),
        comment: comments?.[enumValue] && formatDocAsJavaDoc(comments[enumValue], 4),
      };
    }

    const matched = /\s*(.+?)\s*\((.+?)\)/.exec(enumValue);
    return {
      name: matched![1],
      value: matched![2],
      comment: comments?.[matched![1]] && formatDocAsJavaDoc(comments[matched![1]], 4),
    };
  });
};

const extractEnumInstance = (field: Pick<BaseApplicationField, 'fieldType'>): string => {
  const { fieldType } = field;
  return lowerFirst(fieldType);
};

/** The values of an enum as declared (`A,B (b)`), each one trimmed. */
export const splitEnumValues = (values: string): string[] => values.split(',').map(value => value.trim());

const extractEnumEntries = (field: Pick<BaseApplicationField, 'fieldValues'>): string[] => splitEnumValues(field.fieldValues!);

/**
 * Build an enum object
 * @param {Object} field - entity field
 * @param {String} [clientRootFolder] - the client's root folder
 * @return {Object} the enum info.
 * @deprecated use getApplicationEnumInfo with the enum of the field, `field.enum`, prepared once for the application.
 */
export const getEnumInfo = (
  field: Pick<BaseApplicationField, 'enumInstance' | 'fieldType' | 'fieldValues' | 'fieldValuesJavadocs' | 'fieldTypeDocumentation'>,
  clientRootFolder?: string,
): EnumValuesData & {
  enumName: string;
  enumInstance: string;
  enums: string[];
  enumValues: EnumNameValue[];
  clientRootFolder: string;
  enumJavadoc?: string;
} => {
  const enums = extractEnumEntries(field);
  const customValuesState = getCustomValuesState(enums);
  return {
    enumName: field.fieldType,
    enumJavadoc: field.fieldTypeDocumentation && formatDocAsJavaDoc(field.fieldTypeDocumentation),
    enumInstance: field.enumInstance ?? extractEnumInstance(field),
    enums,
    ...customValuesState,
    enumValues: getEnumNameValues(enums, customValuesState, field.fieldValuesJavadocs),
    clientRootFolder: clientRootFolder ? `${clientRootFolder}-` : '',
  };
};
