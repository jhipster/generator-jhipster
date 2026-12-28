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
import defaults from 'lodash-es/defaults.js';

import { fieldTypesValues } from '../../../lib/jhipster/field-types.ts';
import { fieldTypes, validations } from '../../../lib/jhipster/index.ts';
import { type MutateDataParam, mutateData, mutateDefaults, overrideMutateDataProperty } from '../../../lib/utils/index.ts';
import { kebabCase, lowerFirst } from '../../../lib/utils/string-utils.ts';
import type CoreGenerator from '../../base-core/generator.ts';
import { mutateField } from '../entity.ts';
import type { Entity as BaseApplicationEntity, Field as BaseApplicationField } from '../types.ts';

import { addFakeDataToField } from './entity-samples.ts';

const { BlobTypes, CommonDBTypes, RelationalOnlyDBTypes } = fieldTypes;
const {
  Validations: { MAXLENGTH, PATTERN, REQUIRED, UNIQUE },
} = validations;

const { TEXT } = BlobTypes;
const { STRING } = CommonDBTypes;
const { BYTES, BYTE_BUFFER } = RelationalOnlyDBTypes;

/**
 * The default pattern of a String id the caller gives: a segment of a path, not empty, not `.` nor `..`, without `/`, `\`, `%`,
 * `;` nor control characters. Without lookaround and with the backslash as `\x5C`, for the regular expressions of every language.
 */
export const ID_PATH_SEGMENT_PATTERN = String.raw`^(?:\.*[^./\x5C%;\x00-\x1F\x7F-\x9F][^/\x5C%;\x00-\x1F\x7F-\x9F]*|\.{3,})$`;

/** The validations of a field without the default pattern of its id, for a field that copies the id of another entity. */
export const withoutDefaultIdPattern = (field: BaseApplicationField): Partial<BaseApplicationField> => {
  if (!field.fieldValidateRulesPatternDefault) return {};
  const fieldValidateRules = field.fieldValidateRules!.filter(rule => rule !== PATTERN);
  const fieldValidate = fieldValidateRules.some(rule => rule !== UNIQUE);
  return {
    fieldValidateRules,
    fieldValidateRulesPattern: undefined,
    fieldValidateRulesPatternDefault: undefined,
    fieldValidationPattern: false,
    fieldValidationPatternControlCharacters: false,
    fieldValidate,
  };
};

/** The validations of a field without the required one, for a field filled after the validation. */
export const withoutRequired = (field: Pick<BaseApplicationField, 'fieldValidateRules'>): Partial<BaseApplicationField> => {
  const fieldValidateRules = field.fieldValidateRules?.filter(rule => rule !== REQUIRED);
  return {
    fieldValidateRules,
    fieldValidationRequired: false,
    fieldValidate: Boolean(fieldValidateRules?.some(rule => rule !== UNIQUE)),
  };
};

/** The validations of a field with the required one. */
export const withRequired = ({
  fieldValidateRules = [],
}: Pick<BaseApplicationField, 'fieldValidateRules'>): Partial<BaseApplicationField> => ({
  fieldValidateRules: fieldValidateRules.includes(REQUIRED) ? fieldValidateRules : [REQUIRED, ...fieldValidateRules],
  fieldValidationRequired: true,
  fieldValidate: true,
});

/** The max length of a string that declares none: the length of the column a relational database stores it in. */
const DEFAULT_STRING_MAX_LENGTH = 255;

/**
 * A string that declares no max length takes the default one, whatever the database: every string a request sends is
 * validated by a length, and a longer value is refused by the validation instead of by a relational database. A transient
 * field is not stored, a column type of its own tells its length, and a value the application writes is not validated: a
 * read-only field, like the id of the built-in user, or a generated one, like the id of an entity that declares none. A
 * field of a MapStruct expression is both, which java:bootstrap and spring-boot:bootstrap only set later. A min length over
 * the default max length leaves no value to accept.
 * Applied before `mutateField`, which derives the validation of the field from its rules, and apart from it: the rule is
 * added to the ones the field declares, while `mutateField` overrides nothing.
 */
const mutateFieldDefaultMaxlength = {
  __override__: false,
  defaultMaxlength: field =>
    field.fieldType === 'String' &&
    !field.transient &&
    !field.readonly &&
    !field.autoGenerate &&
    !(field as { mapstructExpression?: string }).mapstructExpression &&
    (field as { columnType?: string }).columnType === undefined &&
    !(Number(field.fieldValidateRulesMinlength) > DEFAULT_STRING_MAX_LENGTH) &&
    field.fieldValidateRulesMaxlength === undefined &&
    !field.fieldValidateRules?.includes('maxlength'),
  fieldValidateRulesMaxlength: ({ defaultMaxlength }) => (defaultMaxlength === true ? DEFAULT_STRING_MAX_LENGTH : undefined),
  // The rule is added to the ones the field declares.
  fieldValidateRules: overrideMutateDataProperty(({ defaultMaxlength, fieldValidateRules }) =>
    defaultMaxlength === true && !fieldValidateRules?.includes('maxlength') ?
      [...(fieldValidateRules ?? []), 'maxlength']
    : fieldValidateRules,
  ),
} as const satisfies MutateDataParam<BaseApplicationField>;

export function prepareCommonFieldForTemplates(
  entityWithConfig: BaseApplicationEntity,
  field: BaseApplicationField,
  generator: CoreGenerator,
): BaseApplicationField {
  entityWithConfig.fakeDataLog ??= generator.log;
  // The id of the built-in user comes from the authentication, not from a request creating it.
  if (
    field.id &&
    !field.autoGenerate &&
    !entityWithConfig.builtInUser &&
    field.fieldType === STRING &&
    !field.fieldValidateRules?.includes(PATTERN)
  ) {
    field.fieldValidateRules = [...(field.fieldValidateRules ?? []), PATTERN];
    field.fieldValidateRulesPattern = ID_PATH_SEGMENT_PATTERN;
    field.fieldValidateRulesPatternDefault = true;
  }
  mutateData(field, mutateFieldDefaultMaxlength, mutateField);

  defaults(field, {
    entity: entityWithConfig,
  });
  const { fieldType } = field;

  if (field.fieldIsEnum) {
    if ((Object.values(fieldTypesValues) as string[]).includes(fieldType)) {
      throw new Error(`Field type '${fieldType}' is a reserved keyword and can't be used as an enum name.`);
    }
    // The enum of the application, prepared once for the fields using it; a field prepared alone has none.
    const { enum: fieldEnum } = field;
    mutateDefaults(field, {
      enumFileName: () => fieldEnum?.enumFileName ?? kebabCase(field.fieldType),
      enumInstance: () => fieldEnum?.enumInstance ?? lowerFirst(field.fieldType),
      enumValues: () => fieldEnum?.enumValues ?? getEnumValuesWithCustomValues(field.fieldValues!),
    });
  }

  field.fieldWithContentType = (fieldType === BYTES || fieldType === BYTE_BUFFER) && field.fieldTypeBlobContent !== TEXT;
  if (field.fieldWithContentType) {
    field.contentTypeFieldName = `${field.fieldName}ContentType`;
  }

  // unique is a constraint of the database, not a validation of the value, and the default pattern of an id is for the
  // clients: the backend checks that the id it is given is a segment of its url.
  field.fieldValidate =
    Array.isArray(field.fieldValidateRules) &&
    field.fieldValidateRules.some(rule => rule !== UNIQUE && !(rule === PATTERN && field.fieldValidateRulesPatternDefault));
  defaults(field, {
    nullable: !(field.fieldValidate && field.fieldValidateRules!.includes(REQUIRED)),
  });
  field.unique = field.fieldValidateRules?.includes(UNIQUE) ?? false;
  if (field.fieldValidate && field.fieldValidateRules!.includes(MAXLENGTH)) {
    field.maxlength = field.fieldValidateRulesMaxlength || 255;
  }

  addFakeDataToField(entityWithConfig, field);

  return field;
}

/**
 * From an enum's values (with or without custom values), returns the enum's values without custom values.
 * @param {String} [enumValues] - an enum's values.
 * @return {Array<String>} the formatted enum's values.
 */
export function getEnumValuesWithCustomValues(enumValues: string): { name: string; value: string }[] {
  if (!enumValues || enumValues === '') {
    throw new Error('Enumeration values must be passed to get the formatted values.');
  }
  return enumValues.split(',').map(enumValue => {
    if (!enumValue.includes('(')) {
      return { name: enumValue.trim(), value: enumValue.trim() };
    }
    const matched = /\s*(.+?)\s*\((.+?)\)/.exec(enumValue);
    return {
      name: matched![1],
      value: matched![2],
    };
  });
}
