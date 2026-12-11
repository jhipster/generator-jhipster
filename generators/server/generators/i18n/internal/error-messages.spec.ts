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
import { describe, expect, it } from 'expect-node';

import { ERROR_MESSAGES_COMMENT, errorMessagesProperties } from './error-messages.ts';

describe('generator - server - i18n - internal - errorMessagesProperties', () => {
  it('writes the error keys of the translations as properties, nested keys joined by a dot', () => {
    expect(errorMessagesProperties([{ error: { title: 'Error', http: { 404: 'Not found' } }, global: { title: 'App' } }])).toBe(
      `${ERROR_MESSAGES_COMMENT}\nerror.title=Error\nerror.http.404=Not found`,
    );
  });

  it('takes a key of a later translation over the same key of an earlier one', () => {
    expect(errorMessagesProperties([{ error: { title: 'First', other: 'Other' } }, { error: { title: 'Second' } }])).toBe(
      `${ERROR_MESSAGES_COMMENT}\nerror.title=Second\nerror.other=Other`,
    );
  });

  it('escapes the backslashes, line breaks and tabs of a value, and keeps its leading space', () => {
    expect(errorMessagesProperties([{ error: { value: ' a\\b\n\r\t' } }])).toBe(
      `${ERROR_MESSAGES_COMMENT}\nerror.value=\\ a\\\\b\\n\\r\\t`,
    );
  });

  it('skips the values that are not strings and the translations without error keys', () => {
    expect(errorMessagesProperties([undefined, { global: {} }, { error: 'Error' }, { error: { count: 1, list: [] } }])).toBe('');
  });
});
