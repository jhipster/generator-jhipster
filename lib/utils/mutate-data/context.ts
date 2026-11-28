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

import { LEGACY_MUTATION_CONTEXT_KEY, MUTATION_CONTEXT_SYMBOL } from './markers.ts';
import type { ContextWithMutationOptions, MutationContextOptions } from './types.ts';

const defineMutationContext = (data: object, key: PropertyKey, options: MutationContextOptions): void => {
  Object.defineProperty(data, key, { value: options, enumerable: false, configurable: true, writable: true });
};

export const isMutationContext = <T extends object>(context: T): context is ContextWithMutationOptions<T> => {
  if (!context || typeof context !== 'object') {
    return false;
  }
  if ((context as any)[MUTATION_CONTEXT_SYMBOL] !== undefined) {
    return true;
  }
  // A context made by a copy 9.4.0 or older has only the string key: it gets the symbol too, sharing its options.
  // TODO v11: remove, with LEGACY_MUTATION_CONTEXT_KEY.
  const legacyOptions: unknown = LEGACY_MUTATION_CONTEXT_KEY in context ? (context as any)[LEGACY_MUTATION_CONTEXT_KEY] : undefined;
  if (legacyOptions && typeof legacyOptions === 'object') {
    defineMutationContext(context, MUTATION_CONTEXT_SYMBOL, legacyOptions as MutationContextOptions);
    return true;
  }
  return false;
};

/**
 * Makes an object a mutation context: a mutation may then return the delay marker, and `finalizeMutations` applies the
 * delayed ones. The context is not enumerable, so copies of the object do not share it. An object already a mutation
 * context is kept as it is.
 */
export const enableDelayedMutations = <T extends object>(
  data: T,
  options: Omit<MutationContextOptions, 'delayContext' | 'waitingFor'> = {},
): T => {
  if (!isMutationContext(data)) {
    const mutationOptions = { ...options, delayContext: {} };
    defineMutationContext(data, MUTATION_CONTEXT_SYMBOL, mutationOptions);
    // A copy 9.4.0 or older, the nested one of a blueprint, reads the context by its string key.
    defineMutationContext(data, LEGACY_MUTATION_CONTEXT_KEY, mutationOptions);
  }
  return data;
};

/**
 * Creates an empty mutation context, as `enableDelayedMutations` makes one of an existing object.
 */
export const createDelayedMutationContext = <T extends object>(
  options: Omit<MutationContextOptions, 'delayContext' | 'waitingFor'> = {},
): T => enableDelayedMutations({} as T, options);
