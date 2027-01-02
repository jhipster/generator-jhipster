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
import { describe, expect, it } from 'expect-node';

import { checkRestHiddenFields } from './rest-hidden.ts';

const area = { name: 'Area', fields: [{ fieldName: 'name' }, { fieldName: 'note', restHidden: true }], relationships: [] };
const ticketOf = (otherEntityField: string) => ({
  name: 'Ticket',
  fields: [{ fieldName: 'title' }],
  relationships: [{ relationshipName: 'area', otherEntity: area, otherEntityField }],
});
const check = (entities: Record<string, unknown>[]) => checkRestHiddenFields(entities as any);

describe('checkRestHiddenFields', () => {
  it('should accept a hidden field no relationship shows', () => {
    expect(() => check([area, ticketOf('name')])).not.toThrow();
  });

  it('should refuse a hidden id', () => {
    expect(() => check([{ name: 'Area', fields: [{ fieldName: 'code', id: true, restHidden: true }], relationships: [] }])).toThrow(
      "The id code of Area can't be @RestHidden",
    );
  });

  it('should refuse a relationship that shows a hidden field', () => {
    expect(() => check([area, ticketOf('note')])).toThrow(
      'The relationship area of Ticket shows the field note of Area, which is @RestHidden',
    );
  });

  it('should refuse a hidden field of a built-in entity', () => {
    expect(() => check([{ ...area, name: 'User', builtIn: true }])).toThrow(
      "The field note of the built-in entity User can't be @RestHidden",
    );
  });
});
