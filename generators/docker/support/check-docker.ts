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
import { execaSync } from 'execa';

/** Whether `docker compose` is installed, detected at the first call and kept for the process. */
let dockerComposeAvailable: boolean | undefined;

/**
 * Whether `docker compose` is installed: `docker compose version` runs once for the process, which may generate many
 * times.
 */
export const isDockerComposeAvailable = (): boolean => {
  if (dockerComposeAvailable === undefined) {
    const commandReturn = execaSync({ reject: false, stdio: 'pipe' })`docker compose version`;
    dockerComposeAvailable = !commandReturn?.failed; // TODO looks to be a bug on ARM MaCs and execaSync, does not return anything, assuming mac users are smart and install docker.
  }
  return dockerComposeAvailable;
};
