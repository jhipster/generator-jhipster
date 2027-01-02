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
import { toInstantText } from '../../../lib/utils/date-time.ts';
import type { Field as JavaField } from '../types.ts';

type JavaValueField = Pick<JavaField, 'fieldIsEnum' | 'javaFieldType'>;
type JavaCode = (value: string | number | boolean) => string;

/** The values of a Java type written as Java code, from the value a json-serializable sample gives. */
const javaValues: Partial<Record<string, JavaCode>> = {
  String: value => `"${String(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n').replaceAll('\r', '\\r')}"`,
  Integer: value => `${value}`,
  Boolean: value => `${value}`,
  Long: value => `${value}L`,
  Float: value => `${value}F`,
  Double: value => `${value}D`,
  BigDecimal: value => `new BigDecimal("${value}")`,
  UUID: value => `UUID.fromString("${value}")`,
  LocalDate: value => `LocalDate.parse("${value}")`,
  Instant: value => `Instant.parse("${toInstantText(String(value)) ?? value}")`,
  ZonedDateTime: value => `ZonedDateTime.ofInstant(Instant.parse("${toInstantText(String(value)) ?? value}"), ZoneOffset.UTC)`,
  LocalTime: value => `LocalTime.parse("${value}")`,
  Duration: value => `Duration.parse("${value}")`,
};

/** The number of a value written as Java code, like `new BigDecimal("1.00")` or `1.5D`. */
const numberOfJavaValue = (value: string): number =>
  Number(/^(?:new BigDecimal\(")?(-?[\d.]+(?:e[+-]?\d+)?)(?:"\)|[LFD])?$/i.exec(value)?.[1] ?? Number.NaN);

/** Whether two values of a type written as Java code are equal: a number by its value, `1.00` being `1`. */
export const isSameJavaValue = (value: string, other: string): boolean =>
  value === other || numberOfJavaValue(value) === numberOfJavaValue(other);

/** The classes the values of a Java type use, see `javaValue`. */
export const javaValueImports: Partial<Record<string, string[]>> = {
  BigDecimal: ['java.math.BigDecimal'],
  UUID: ['java.util.UUID'],
  LocalDate: ['java.time.LocalDate'],
  Instant: ['java.time.Instant'],
  ZonedDateTime: ['java.time.Instant', 'java.time.ZoneOffset', 'java.time.ZonedDateTime'],
  LocalTime: ['java.time.LocalTime'],
  Duration: ['java.time.Duration'],
};

/**
 * A value of a field written as Java code, from the value a json-serializable sample gives: undefined for a type it does
 * not write, like a blob.
 *
 * @example
 * javaValue(field, '2026-01-01'); // LocalDate.parse("2026-01-01") for a LocalDate field
 */
export const javaValue = ({ fieldIsEnum, javaFieldType }: JavaValueField, value: string | number | boolean): string | undefined =>
  fieldIsEnum ? `${javaFieldType}.${value}` : javaValues[javaFieldType]?.(value);
