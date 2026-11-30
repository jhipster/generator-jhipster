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
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The folder of the translation files of a project, `<folder>/<language>/<file>.json`, merged into the ones of the webapp. */
export const PROJECT_TRANSLATIONS_FOLDER = '.blueprint/i18n';

type Translation = Record<string, any>;

/** The translations of a project, by language and by the name of the file, from the JSON files of its folder. */
export const readProjectTranslations = (folder: string): Record<string, Record<string, Translation>> => {
  if (!existsSync(folder)) return {};
  const translations: Record<string, Record<string, Translation>> = {};
  for (const languageTag of readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
    const languageFolder = join(folder, languageTag.name);
    for (const file of readdirSync(languageFolder)
      .filter(file => file.endsWith('.json'))
      .sort()) {
      (translations[languageTag.name] ??= {})[file.slice(0, -'.json'.length)] = JSON.parse(
        readFileSync(join(languageFolder, file)).toString(),
      );
    }
  }
  return translations;
};
