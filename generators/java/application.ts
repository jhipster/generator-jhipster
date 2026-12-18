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
import { buildMutateDataForProperty } from '../../lib/utils/derived-property.ts';
import {
  type MutateDataParam,
  type MutateDataPropertiesWithRequiredProperties,
  dontOverrideMutateDataProperty,
} from '../../lib/utils/object.ts';
import { upperFirst } from '../../lib/utils/string-utils.ts';
import { singularOf } from '../base-application/internal/property-names.ts';
import { getJavaValueGeneratorForType } from '../server/support/index.ts';

import { formatDocAsJavaDoc } from './support/doc.ts';
import { javaBeanCase } from './support/java-formatting.ts';
import type { Application as JavaApplication, Field as JavaField, Relationship as JavaRelationship } from './types.ts';

export type JavaAddedApplicationProperties = {
  useNpmWrapper: boolean;
};

export const mutateApplicationPreparing = {
  __override__: false,

  useNpmWrapper: false,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<JavaApplication>, JavaAddedApplicationProperties>;

type JavaAddedPropertyProperties = {
  propertyJavaBeanName?: string;
  /**
   * Name of the Supplier (Getter) method to use to initialize the property.
   */
  propertySupplierName?: string;
  /**
   * Name of the Consumer (Setter) method to use to set the property.
   */
  propertyConsumerName?: string;
  /**
   * Name of the method that adds an item to a property that is a collection: `addJob` for a relationship `jobs`.
   */
  propertyAdderName?: string;
  /**
   * Name of the method that removes an item from a property that is a collection: `removeJob` for a relationship `jobs`.
   */
  propertyRemoverName?: string;
};

export type JavaAddedFieldProperties = JavaAddedPropertyProperties & {
  javaFieldType: string;
  fieldInJavaBeanMethod: string;
  fieldJavadoc: string | undefined;
  fieldJavaValueGenerator?: string;
  /** @deprecated Use `fieldJavaValueGenerator` instead */
  javaValueGenerator?: string;
  javaValueSample1: string | undefined;
  javaValueSample2: string | undefined;
  fieldValidateRulesPatternJava: string | undefined;
};

const primaryKeyTypes = ['String', 'Integer', 'Long', 'UUID'] as const;
const sampleValues = (fieldName: string, javaFieldType: (typeof primaryKeyTypes)[number]): string[] | undefined => {
  if (javaFieldType === 'String') {
    return [`"${fieldName}1"`, `"${fieldName}2"`];
  }
  return {
    Integer: ['1', '2'],
    Long: ['1L', '2L'],
    UUID: ['UUID.fromString("23d8dc04-a48b-45d9-a01d-4b728f0ad4aa")', 'UUID.fromString("ad79f240-3727-46c3-b89f-2cf6ebd74367")'],
  }[javaFieldType];
};

export const mutateField = {
  __override__: false,
  transient: ({ mapstructExpression }) => (mapstructExpression ? true : undefined),
  fieldInJavaBeanMethod: ({ fieldName }) => javaBeanCase(fieldName),
  propertyJavaBeanName: ({ propertyName }) => javaBeanCase(propertyName),
  propertyConsumerName: ({ propertyJavaBeanName }) => `set${propertyJavaBeanName}`,
  propertySupplierName: ({ propertyJavaBeanName }) => `get${propertyJavaBeanName}`,
  javaFieldType: field => (field.blobContentTypeText ? 'String' : field.fieldType),
  fieldJavadoc: ({ documentation }) => (documentation ? formatDocAsJavaDoc(documentation, 4) : undefined),
  ...buildMutateDataForProperty('javaFieldType', primaryKeyTypes),
  javaValueSample1: ({ fieldName, javaFieldType }) => sampleValues(fieldName, javaFieldType as any)?.[0],
  javaValueSample2: ({ fieldName, javaFieldType }) => sampleValues(fieldName, javaFieldType as any)?.[1],
  fieldJavaValueGenerator: ({ javaFieldType }) =>
    primaryKeyTypes.includes(javaFieldType as any) ? getJavaValueGeneratorForType(javaFieldType) : undefined,
  javaValueGenerator: ({ fieldJavaValueGenerator }) => fieldJavaValueGenerator,
  fieldValidateRulesPatternJava: ({ fieldValidateRulesPattern }) =>
    fieldValidateRulesPattern?.replaceAll('\\', '\\\\').replaceAll('"', String.raw`\"`),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<JavaField>, JavaAddedFieldProperties>;

export type JavaAddedValidatedFieldProperties = JavaAddedPropertyProperties & {
  javaFieldValidatorsPartial?: string;
};

export const mutateValidatedField = {
  javaFieldValidatorsPartial: dontOverrideMutateDataProperty(field => {
    const validators = [];
    const MAX_VALUE = 2147483647;

    if (field.fieldValidationRequired) {
      // reactive tests need a default validation message because lookup is blocking
      validators.push(`@NotNull`);
    }
    if (field.fieldValidationMinLength && !field.fieldValidationMaxLength) {
      validators.push(`@Size(min = ${field.fieldValidateRulesMinlength})`);
    }
    if (field.fieldValidationMaxLength && !field.fieldValidationMinLength) {
      validators.push(`@Size(max = ${field.fieldValidateRulesMaxlength})`);
    }
    if (field.fieldValidationMinLength && field.fieldValidationMaxLength) {
      validators.push(`@Size(min = ${field.fieldValidateRulesMinlength}, max = ${field.fieldValidateRulesMaxlength})`);
    }
    // The size of a blob of a file is the one of its bytes: a text blob is a String, a ByteBuffer has no size to validate.
    if (field.fieldTypeBytes && !field.blobContentTypeText) {
      const sizes = [
        ...(field.fieldValidationMinBytes ? [`min = ${field.fieldValidateRulesMinbytes}`] : []),
        ...(field.fieldValidationMaxBytes ? [`max = ${field.fieldValidateRulesMaxbytes}`] : []),
      ];
      if (sizes.length > 0) {
        validators.push(`@Size(${sizes.join(', ')})`);
      }
    }
    if (field.fieldValidationMin) {
      if (field.fieldTypeFloat || field.fieldTypeDouble || field.fieldTypeBigDecimal) {
        validators.push(`@DecimalMin(value = "${field.fieldValidateRulesMin}")`);
      } else {
        const isLong = (field.fieldValidateRulesMin ?? 0) > MAX_VALUE || field.fieldTypeLong ? 'L' : '';
        validators.push(`@Min(value = ${field.fieldValidateRulesMin}${isLong})`);
      }
    }
    if (field.fieldValidationMax) {
      if (field.fieldTypeFloat || field.fieldTypeDouble || field.fieldTypeBigDecimal) {
        validators.push(`@DecimalMax(value = "${field.fieldValidateRulesMax}")`);
      } else {
        const isLong = (field.fieldValidateRulesMax ?? 0) > MAX_VALUE || field.fieldTypeLong ? 'L' : '';
        validators.push(`@Max(value = ${field.fieldValidateRulesMax}${isLong})`);
      }
    }
    // The default pattern of an id is for the clients: the resource checks that the id is a segment of its url.
    if (field.fieldValidationPattern && !field.fieldValidateRulesPatternDefault) {
      validators.push(`@Pattern(regexp = "${field.fieldValidateRulesPatternJava}")`);
    }
    return `${validators.join('\n    ')}\n`;
  }),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<JavaField>, JavaAddedValidatedFieldProperties>;

export type JavaAddedRelationshipProperties = JavaAddedPropertyProperties;

export const mutateRelationship = {
  __override__: false,

  propertyJavaBeanName: ({ propertyName }) => javaBeanCase(propertyName),
  propertyConsumerName: ({ propertyJavaBeanName }) => `set${propertyJavaBeanName}`,
  propertySupplierName: ({ propertyJavaBeanName }) => `get${propertyJavaBeanName}`,
  propertyAdderName: ({ relationshipName }) => `add${upperFirst(singularOf(relationshipName))}`,
  propertyRemoverName: ({ relationshipName }) => `remove${upperFirst(singularOf(relationshipName))}`,
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<JavaRelationship>, JavaAddedRelationshipProperties>;
