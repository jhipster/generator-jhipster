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
import { splitEnumValues } from '../../lib/utils/enum-values.ts';
import type { MutateDataParam, MutateDataPropertiesWithRequiredProperties } from '../../lib/utils/object.ts';
import { kebabCase, lowerFirst } from '../../lib/utils/string-utils.ts';
import { formatDocAsJavaDoc } from '../java/support/doc.ts';

import { type EnumNameValue, type EnumValuesData, getCustomValuesState, getEnumNameValues } from './support/enum.ts';

/** The field using an enum, with its entity. */
export type EnumReference<E = any, F = any> = {
  entity: E;
  field: F;
};

/**
 * An enum of the application, prepared once for the fields using it: loaded from them, the enums of the same name being
 * the same one.
 */
export type Enum<E = any, F = any> = {
  /** The name of the enum, the type of the fields using it. */
  name: string;
  /** The values as the fields declare them: `A,B (b)`. */
  values: string;
  /** The documentation of the enum (`fieldTypeDocumentation` of the fields). */
  documentation?: string;
  /** The documentation of each value, by its name (`fieldValuesJavadocs` of the fields). */
  valuesDocumentation?: Record<string, string>;
  /** The fields using the enum, with their entity, in the order of the entities. */
  references: EnumReference<E, F>[];
} & Partial<EnumAddedProperties>;

/** The properties of an enum, prepared once: the ones `getEnumInfo` gives for a field, the client root folder aside. */
type EnumAddedProperties = EnumValuesData & {
  /** The name of the files of the enum. */
  enumFileName: string;
  /** The name of an instance of the enum. */
  enumInstance: string;
  /** The name of the enum, its type. */
  enumName: string;
  /** The documentation of the enum, as a Javadoc. */
  enumJavadoc: string | undefined;
  /** The values as declared, each one trimmed: `B (b)`. */
  enums: string[];
  /** The values of the enum, with their custom value, the name when they have none, and the Javadoc of their documentation. */
  enumValues: EnumNameValue[];
};

export const mutateEnum = {
  __override__: false,
  enumFileName: ({ name }) => kebabCase(name),
  enumInstance: ({ name }) => lowerFirst(name),
  enumName: ({ name }) => name,
  enumJavadoc: ({ documentation }) => documentation && formatDocAsJavaDoc(documentation),
  enums: ({ values }) => splitEnumValues(values),
  withoutCustomValues: ({ enums }) => getCustomValuesState(enums!).withoutCustomValues,
  withSomeCustomValues: ({ enums }) => getCustomValuesState(enums!).withSomeCustomValues,
  withCustomValues: ({ enums }) => getCustomValuesState(enums!).withCustomValues,
  enumValues: ({ enums, withoutCustomValues, valuesDocumentation }) =>
    getEnumNameValues(enums!, { withoutCustomValues: withoutCustomValues! }, valuesDocumentation),
} as const satisfies MutateDataPropertiesWithRequiredProperties<MutateDataParam<Enum>, EnumAddedProperties>;
