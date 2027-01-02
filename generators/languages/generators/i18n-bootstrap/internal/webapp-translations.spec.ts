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
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

import { supportedLanguages } from '../../../support/languages.ts';
import { prepareTranslation } from '../support/index.ts';

import { getWebappTranslationPreparation } from './webapp-translations.ts';

const prepareWebappTranslation = (
  file: string,
  translation: Record<string, any>,
  options: Parameters<typeof getWebappTranslationPreparation>[0],
) => {
  const { names, conditions } = getWebappTranslationPreparation(options);
  return prepareTranslation(translation, { names, conditions: conditions[file], options });
};

const translationsFolder = join(import.meta.dirname, '../templates/src/main/webapp/i18n');
const readTranslation = (languageTag: string, file: string) =>
  JSON.parse(readFileSync(join(translationsFolder, languageTag, `${file}.json`), 'utf8'));

/**
 * Finds the mistakes in the HTML markup of a text: a `<` or `>` outside a complete tag (like `</strong` or `<<br/>`), a closing
 * tag that does not match the last opened tag, and a tag left open. Tags take no attributes and void tags close themselves
 * (`<br/>`): when translations are disabled, React inlines the texts into TSX, escaping their quotes.
 */
const getMarkupMistakes = (text: string): string[] => {
  const mistakes: string[] = [];
  const openTags: string[] = [];
  for (const { 0: markup, index, groups } of text.matchAll(
    /<\/(?<closing>[a-z][a-z0-9]*)\s*>|<(?<opening>[a-z][a-z0-9]*)\s*(?<selfClosing>\/)?>|[<>]/g,
  )) {
    const { closing, opening, selfClosing } = groups!;
    if (closing) {
      const lastOpened = openTags.pop();
      if (lastOpened !== closing) {
        mistakes.push(`${markup} closes ${lastOpened ? `<${lastOpened}>` : 'no tag'}`);
      }
    } else if (opening) {
      if (!selfClosing) {
        openTags.push(opening);
      }
    } else {
      mistakes.push(`stray ${markup} in "${text.slice(index, index + 12)}"`);
    }
  }
  return [...mistakes, ...openTags.map(tag => `<${tag}> not closed`)];
};

const names = {
  applicationName: "Clínica d'Ávila & Filhos",
  hipsterName: 'Java Hipster',
  hipsterProductName: 'JHipster',
  hipsterHomePageProductName: 'JHipster',
  hipsterStackOverflowProductName: 'JHipster',
  hipsterBugTrackerProductName: 'JHipster',
  hipsterChatProductName: 'JHipster',
  hipsterTwitterUsername: '@jhipster',
};

describe('generator - languages:i18n-bootstrap - internal - prepareWebappTranslation', () => {
  it('should have the translation files of English in every supported language', () => {
    const files = readdirSync(join(translationsFolder, 'en')).sort();
    for (const { languageTag } of supportedLanguages) {
      expect({ languageTag, files: readdirSync(join(translationsFolder, languageTag)).sort() }).toEqual({ languageTag, files });
    }
  });

  it('should have well-formed HTML markup in every translation of every language', () => {
    const mistakes: string[] = [];
    const collectMistakes = (value: unknown, file: string, key?: string) => {
      if (typeof value === 'string') {
        mistakes.push(...getMarkupMistakes(value).map(mistake => `${file} ${key}: ${mistake}`));
      } else if (value && typeof value === 'object') {
        for (const [childKey, child] of Object.entries(value)) {
          collectMistakes(child, file, key ? `${key}.${childKey}` : childKey);
        }
      }
    };
    for (const languageTag of readdirSync(translationsFolder)) {
      for (const file of readdirSync(join(translationsFolder, languageTag))) {
        collectMistakes(readTranslation(languageTag, basename(file, '.json')), `${languageTag}/${file}`);
      }
    }
    expect(mistakes).toEqual([]);
  });

  it('should write the names of the application', () => {
    const translation = prepareWebappTranslation('home', readTranslation('en', 'home'), names);
    expect(translation.home.title).toBe('Welcome, Java Hipster!');
    expect(prepareWebappTranslation('global', readTranslation('en', 'global'), names).global.title).toBe(names.applicationName);
  });

  it('should leave out the keys whose options do not hold', () => {
    const { indicator } = prepareWebappTranslation('health', readTranslation('en', 'health'), names).health;
    expect(indicator).not.toHaveProperty('db');
    expect(indicator).not.toHaveProperty('consul');
    expect(indicator).toHaveProperty('diskSpace');
    expect(prepareWebappTranslation('global', readTranslation('en', 'global'), names).global.menu.admin).not.toHaveProperty('gateway');
  });

  it('should keep the keys whose options hold', () => {
    const { indicator } = prepareWebappTranslation('health', readTranslation('en', 'health'), {
      ...names,
      databaseTypeSql: true,
      reactive: true,
      applicationTypeGateway: true,
      serviceDiscoveryConsul: true,
    }).health;
    expect(indicator).toMatchObject({ r2dbc: 'Database', consul: 'Consul', discoveryComposite: 'Discovery Composite' });
    expect(indicator).not.toHaveProperty('db');
    expect(indicator).not.toHaveProperty('reactiveDiscoveryClients');
  });
});
