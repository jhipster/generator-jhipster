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

import { requireGeneratorCommand } from '../resolver/generator-command.ts';
import type { GeneratorsStore } from '../resolver/generator-commands.ts';
import { type ResolveGeneratorDependenciesOptions, resolveCommandDependencies } from '../resolver/generator-dependencies.ts';
import { getJHipsterStore, lookupGeneratorsMeta } from '../resolver/lookups.ts';

import type { JHipsterConfig, JHipsterConfigs } from './types.ts';

let jhipsterConfigs: JHipsterConfigs;

export const lookupCommandsConfigs = (options?: { filter: (config: JHipsterConfig) => boolean }): JHipsterConfigs => {
  const { filter = () => true } = options ?? {};
  if (!jhipsterConfigs) {
    jhipsterConfigs = {};
    for (const meta of lookupGeneratorsMeta()) {
      try {
        const command = requireGeneratorCommand(meta);
        if (command?.configs) {
          Object.assign(jhipsterConfigs, command.configs);
        }
      } catch (error) {
        throw new Error(`Error loading configs from ${meta.resolved}`, { cause: error });
      }
    }
  }
  return Object.fromEntries(Object.entries(jhipsterConfigs).filter(([_key, value]) => filter(value)));
};

/**
 * The configs of the commands of the blueprints, given by their namespaces. An option defined more than once has the definition of the
 * command line, whose order is the one of the generators the app command resolves.
 */
export const lookupBlueprintsConfigs = (
  env: GeneratorsStore & Pick<ResolveGeneratorDependenciesOptions, 'getGeneratorMeta'>,
  namespaces: string[],
  { filter = () => true }: { filter?: (config: JHipsterConfig) => boolean } = {},
): JHipsterConfigs => {
  if (namespaces.length === 0) return {};
  // The generators the app command does not import are not resolved by it.
  const registered = lookupGeneratorsMeta(env)
    .filter(meta => namespaces.some(namespace => meta.namespace.startsWith(`${namespace}:`)))
    .map(meta => requireGeneratorCommand(meta));
  const jhipsterStore = getJHipsterStore();
  const resolved = resolveCommandDependencies(
    { command: 'app' },
    { getGeneratorMeta: namespace => env.getGeneratorMeta(namespace) ?? jhipsterStore.getMeta(namespace), blueprintNamespaces: namespaces },
  )
    .filter(({ blueprintNamespace }) => blueprintNamespace)
    .map(({ command }) => command);
  const configs = [...registered, ...resolved].flatMap(command => Object.entries(command?.configs ?? {}));
  return Object.fromEntries(Object.entries(Object.fromEntries(configs)).filter(([_name, config]) => filter(config)));
};
