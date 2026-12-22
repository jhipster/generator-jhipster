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
import { validations } from '../../../lib/jhipster/index.ts';
import type { ValidationResult } from '../../base-core/api.ts';
import type { Entity as BaseApplicationEntity } from '../types.ts';

const {
  Validations: { MAX, MAXBYTES, MAXLENGTH, MIN, MINBYTES, MINLENGTH, PATTERN },
} = validations;

const BOUNDS = [
  [MIN, MAX, 'fieldValidateRulesMin', 'fieldValidateRulesMax'],
  [MINLENGTH, MAXLENGTH, 'fieldValidateRulesMinlength', 'fieldValidateRulesMaxlength'],
  [MINBYTES, MAXBYTES, 'fieldValidateRulesMinbytes', 'fieldValidateRulesMaxbytes'],
] as const;

const patternCompileError = (pattern: string): string | undefined => {
  try {
    new RegExp(pattern);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
};

/**
 * Checks the validations of the fields that no value can satisfy: a minimum greater than its maximum, and a pattern that
 * does not compile.
 * A pattern is checked as JavaScript compiles it, in the form the client compiles: the syntax particular to Java, like a
 * possessive quantifier, is refused too. Angular and Vue take a doubled backslash as a single one
 * (`clientUnescapesBackslashes`), so a pattern they compile is not refused.
 * A pattern only the backend compiles is told as a warning, as Java is the one to compile it: an application without a
 * client, a field or an entity the client skips, and a pattern that compiles only in the form of the client.
 */
export const checkFieldValidations = (
  entities: (Pick<BaseApplicationEntity, 'name' | 'fields'> & { skipClient?: boolean })[],
  {
    patternCompiledByClient = true,
    clientUnescapesBackslashes = false,
  }: { patternCompiledByClient?: boolean; clientUnescapesBackslashes?: boolean } = {},
): ValidationResult => {
  const result: { warning: string[]; error: string[] } = { warning: [], error: [] };
  for (const entity of entities) {
    for (const field of entity.fields ?? []) {
      const rules: string[] = field.fieldValidateRules ?? [];
      const fieldId = `the field '${field.fieldName}' of the entity '${entity.name}'`;
      for (const [minRule, maxRule, minProperty, maxProperty] of BOUNDS) {
        const min = Number(field[minProperty]);
        const max = Number(field[maxProperty]);
        if (rules.includes(minRule) && rules.includes(maxRule) && min > max) {
          result.error.push(`The ${minRule} (${min}) of ${fieldId} is greater than its ${maxRule} (${max}): no value is valid.`);
        }
      }
      const pattern = field.fieldValidateRulesPattern;
      if (rules.includes(PATTERN) && pattern !== undefined) {
        const clientError =
          patternCompiledByClient && !entity.skipClient && !field.skipClient ?
            patternCompileError(clientUnescapesBackslashes ? pattern.replaceAll('\\\\', '\\') : pattern)
          : undefined;
        const compileError = clientError ?? patternCompileError(pattern);
        if (compileError) {
          result[clientError ? 'error' : 'warning'].push(
            `The pattern of ${fieldId} does not compile as a JavaScript regular expression: ${compileError}`,
          );
        }
      }
    }
  }
  return result;
};
