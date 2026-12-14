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

import { ALPHANUMERIC_UNDERSCORE_PATTERN } from '../../../constants/jdl.ts';
import { quoteJDLString } from '../utils/jdl-string.ts';

/** The names the JDL parser accepts for an enum value. */
const JDL_ENUM_VALUE_NAME_PATTERN = /^[A-Z]\w*$/;

export default class JDLEnumValue {
  name: string;
  value?: string;
  comment?: string;

  constructor(name: string, value?: string, comment?: string) {
    if (!name) {
      throw new Error('The enum value name has to be passed to create an enum.');
    }
    this.name = name;
    this.value = value;
    this.comment = comment;
  }

  toString() {
    if (!JDL_ENUM_VALUE_NAME_PATTERN.test(this.name)) {
      throw new Error(`Invalid enum value name ${JSON.stringify(this.name)}. JDL enum values must start with an uppercase letter.`);
    }
    if (this.value === undefined) {
      return this.name;
    }
    // Bare values must also satisfy the enum validator, which is stricter than the NAME token.
    const unquotedValue = this.value.match(ALPHANUMERIC_UNDERSCORE_PATTERN)?.[0];
    const value = unquotedValue === this.value ? this.value : quoteJDLString(this.value);
    return `${this.name} (${value})`;
  }
}
