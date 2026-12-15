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

import { getMessagesPropertiesLines } from './messages-properties.ts';

describe('getMessagesPropertiesLines', () => {
  it('should give a key by line in the order of the file, each section after its comment and an empty line', () => {
    expect(
      getMessagesPropertiesLines({
        error: { title: 'Error', mail: 'Not sent' },
        email: { activation: { title: 'Activation' }, signature: 'Team', reset: { title: 'Reset' } },
      }),
    ).toEqual([
      { separated: false, heading: 'Error page', key: 'error.title', value: 'Error' },
      { separated: false, heading: undefined, key: 'error.mail', value: 'Not sent' },
      { separated: true, heading: 'Activation email', key: 'email.activation.title', value: 'Activation' },
      { separated: false, heading: undefined, key: 'email.signature', value: 'Team' },
      { separated: true, heading: 'Reset email', key: 'email.reset.title', value: 'Reset' },
    ]);
  });

  it('should keep a key of no section in the file, without a comment', () => {
    expect(getMessagesPropertiesLines({ other: { title: 'Other' } })).toEqual([
      { separated: false, heading: undefined, key: 'other.title', value: 'Other' },
    ]);
  });

  it('should escape the backslash and the line break of a value, and keep the placeholders and the quotes', () => {
    expect(getMessagesPropertiesLines({ error: { title: "C:\\path\nnext {0} l'app" } })[0].value).toBe("C:\\\\path\\nnext {0} l'app");
  });

  it('should escape the carriage return of a value', () => {
    expect(getMessagesPropertiesLines({ error: { title: 'one\r\ntwo\rthree' } })[0].value).toBe(String.raw`one\r\ntwo\rthree`);
  });

  it('should escape the characters of a key that end it, and keep the dots', () => {
    expect(getMessagesPropertiesLines({ error: { 'a:b=c d\\e\tf\fg\nh\ri': 'text' } })[0].key).toBe(
      'error.a\\:b\\=c\\ d\\\\e\\\tf\\\fg\\nh\\ri',
    );
  });

  it('should escape the character of a comment at the start of a key only', () => {
    expect(getMessagesPropertiesLines({ '#one#': 'text', '!two!': 'text' }).map(({ key }) => key)).toEqual([
      String.raw`\#one#`,
      String.raw`\!two!`,
    ]);
  });
});
