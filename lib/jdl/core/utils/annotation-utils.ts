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

import { lowerFirst } from '../../../utils/string-utils.ts';
import type { ParsedJDLAnnotation } from '../parsing/index.ts';

/**
 * The options of an annotation list: `true` for an annotation without value, and an annotation repeated with different
 * values gives a list, the way the export writes a list (one annotation for each item).
 */
export function annotationsToOptions(annotations: ParsedJDLAnnotation[] = []): Record<string, any> {
  const result: Record<string, any> = {};
  for (const annotation of annotations) {
    const name = lowerFirst(annotation.optionName);
    const value = annotation.optionValue ?? true;
    if (!(name in result)) {
      result[name] = value;
    } else if (!(Array.isArray(result[name]) ? result[name] : [result[name]]).includes(value)) {
      result[name] = [result[name], value].flat();
    }
  }
  return result;
}
