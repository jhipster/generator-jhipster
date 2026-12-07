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

import { type EnumValues, serializeEnumValues } from '../../../utils/enum.ts';
import type { ParsedJDLEnumValue } from '../parsing/index.ts';
import { escapeJDLComment } from '../utils/jdl-string.ts';
import { merge } from '../utils/object-utils.ts';

import JDLEnumValue from './jdl-enum-value.ts';

export default class JDLEnum {
  comment?: string;
  name: string;
  values: Map<string, JDLEnumValue>;

  constructor(args: Partial<Omit<JDLEnum, 'values'> & { values: ParsedJDLEnumValue[] }>) {
    const merged: Partial<Omit<JDLEnum, 'values'> & { values: ParsedJDLEnumValue[] }> = merge(defaults(), args);
    if (!merged.name) {
      throw new Error("The enum's name must be passed to create an enum.");
    }
    this.comment = merged.comment;
    this.name = merged.name;
    this.values = new Map(
      merged.values!.map((entry: ParsedJDLEnumValue) => [entry.key, new JDLEnumValue(entry.key, entry.value, entry.comment)]),
    );
  }

  /** Legacy-only storage. Use getValues() when writing entity JSON with arbitrary custom values. */
  getValuesAsString(): string {
    const values = this.getValues();
    if (typeof values !== 'string') {
      throw new Error(`The enum ${this.name} requires structured entity JSON values. Use getValues() instead.`);
    }
    return values;
  }

  getValues(): EnumValues {
    return serializeEnumValues(Array.from(this.values.values(), ({ name, value }) => (value === undefined ? { name } : { name, value })));
  }

  getValueJavadocs(): Record<string, string> {
    const documentations: Record<string, string> = {};
    this.values.forEach(jdlEnumValue => {
      if (jdlEnumValue.comment) {
        documentations[jdlEnumValue.name] = jdlEnumValue.comment;
      }
    });
    return documentations;
  }

  toString(): string {
    let comment = '';
    if (this.comment) {
      comment += `/**\n * ${escapeJDLComment(this.comment)}\n */\n`;
    }
    const values = stringifyValues(this.values);
    return `${comment}enum ${this.name} {\n  ${values.join(',\n  ')}\n}`;
  }
}

function defaults(): { values: any[] } {
  return {
    values: [],
  };
}

function stringifyValues(jdlEnumValues: Map<string, JDLEnumValue>): string[] {
  const values: string[] = [];
  jdlEnumValues.forEach(jdlEnumValue => {
    values.push(jdlEnumValue.toString());
  });
  return values;
}
