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

import { escapeJDLComment, quoteJDLString } from '../utils/jdl-value-writer.ts';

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
    // A value that is not a name, like one with spaces, is written as a string, its quotes and backslashes escaped.
    let value = '';
    if (this.value) {
      value = /^[A-Za-z]\w*$/.test(this.value) ? ` (${this.value})` : ` (${quoteJDLString(this.value)})`;
    }
    const comment = this.comment ? `/** ${escapeJDLComment(this.comment)} */ ` : '';
    return `${comment}${this.name}${value}`;
  }
}
