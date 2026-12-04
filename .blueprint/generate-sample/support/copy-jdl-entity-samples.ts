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

import { existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

import { jdlEntitiesSamplesFolder, optionalJdlEntitiesSamplesFolder } from '../../constants.ts';

const isDirectory = (dir: string) => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

const samplePathIn = (folder: string, entity: string): string => {
  const samplePath = join(folder, entity);
  return isDirectory(samplePath) || extname(samplePath) === '.jdl' ? samplePath : `${samplePath}.jdl`;
};

/**
 * The file or folder copied for a jdl entity sample name: a folder, a `.jdl` file, or `<name>.jdl`, of the jdl entity
 * samples, else of the optional ones.
 */
export const jdlEntitySamplePath = (entity: string): string => {
  const samplePath = samplePathIn(jdlEntitiesSamplesFolder, entity);
  if (existsSync(samplePath)) {
    return samplePath;
  }
  const optionalSamplePath = samplePathIn(optionalJdlEntitiesSamplesFolder, entity);
  return existsSync(optionalSamplePath) ? optionalSamplePath : samplePath;
};
