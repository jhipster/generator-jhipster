import { describe, expect, it } from 'expect-node';
import { readdirSync } from 'node:fs';

import { COMMON_TRANSLATION_FILES, getWebappTranslationFile } from './common-translation-files.ts';

describe('generator - languages - support - common translation files', () => {
  it('should list every translation file of the webapp', () => {
    const folder = new URL('../generators/i18n-bootstrap/templates/src/main/webapp/i18n/en/', import.meta.url);
    const templates = readdirSync(folder).map(file => file.replace(/\.json(\.ejs)?$/, ''));
    expect([...COMMON_TRANSLATION_FILES]).toEqual(templates.sort());
  });

  it('should prefix the common files only', () => {
    expect(getWebappTranslationFile('home')).toBe('_home');
    expect(getWebappTranslationFile('_home')).toBe('_home');
    expect(getWebappTranslationFile('health-groups')).toBe('health-groups');
  });
});
