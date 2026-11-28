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

/**
 * The key of the mutation context of an object: a symbol, so it is never taken for a property of the data, and a
 * registered one, so two loaded copies of generator-jhipster (npm link) share the contexts they create.
 */
export const MUTATION_CONTEXT_SYMBOL: unique symbol = Symbol.for('jhipster.MutationContext');

/**
 * The key of the mutation context before it was a symbol, which a copy of generator-jhipster 9.4.0 or older (the nested
 * one of a blueprint) reads and writes: a context has it too, the same as the symbol's.
 * @deprecated TODO v11: remove.
 */
export const LEGACY_MUTATION_CONTEXT_KEY = '__MutationContext__';

export const DelayedMutation = '__DelayedMutation__';
export const UndefinedMutation = '__UndefinedMutation__';

/** The mark of a function of overrideMutateDataProperty, a registered symbol as the key of the mutation context. */
export const OverrideMutation = Symbol.for('jhipster.OverrideMutation');
