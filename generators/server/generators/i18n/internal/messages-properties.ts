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

/** The sections of the messages, by the prefix of their keys, each written after a comment telling what it is. */
const MESSAGES_SECTIONS: [prefix: string, heading: string][] = [
  ['error', 'Error page'],
  ['email.activation', 'Activation email'],
  ['email.creation', 'Creation email'],
  ['email.reset', 'Reset email'],
];

export type MessagesPropertiesLine = {
  /** The line starts a section after another one: an empty line separates them. */
  separated: boolean;
  /** The comment of the section the line starts. */
  heading?: string;
  /** The key, escaped for a properties file. */
  key: string;
  /** The value, escaped for a properties file. */
  value: string;
};

/** Escapes the backslashes and the line breaks, which a properties file reads as an escape and as the end of the line. */
const escapeValue = (value: string): string => value.replaceAll('\\', '\\\\').replaceAll('\r', '\\r').replaceAll('\n', '\\n');

/** Escapes a key too for the characters that end a key, and for the ones that start a comment. */
const escapeKey = (key: string): string =>
  escapeValue(key)
    .replaceAll(/[ \t\f:=]/g, String.raw`\$&`)
    .replace(/^[#!]/, String.raw`\$&`);

const flatten = (translation: Record<string, any>, prefix = ''): [string, string][] =>
  Object.entries(translation).flatMap(([key, value]) =>
    value && typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [[`${prefix}${key}`, String(value)] as [string, string]],
  );

/**
 * The lines of a messages properties file from a backend translation file: a key by line, in the order of the file, each
 * section after its comment. A key of no section stays in the section before it.
 */
export const getMessagesPropertiesLines = (translation: Record<string, any>): MessagesPropertiesLine[] => {
  let section: string | undefined;
  return flatten(translation).map(([key, value], index) => {
    const prefix = MESSAGES_SECTIONS.find(([sectionPrefix]) => key === sectionPrefix || key.startsWith(`${sectionPrefix}.`));
    const starts = prefix !== undefined && prefix[0] !== section;
    if (starts) {
      section = prefix[0];
    }
    return {
      separated: starts && index > 0,
      heading: starts ? prefix[1] : undefined,
      key: escapeKey(key),
      value: escapeValue(value),
    };
  });
};
