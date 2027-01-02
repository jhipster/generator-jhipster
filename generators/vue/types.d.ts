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
import type {
  Application as ClientApplication,
  Entity as ClientEntity,
  Field as ClientField,
  Relationship as ClientRelationship,
} from '../client/types.d.ts';

import type { VueAddedApplicationProperties } from './application.ts';

export type { Config, Features, Options, Relationship, Source } from '../client/types.d.ts';

/** A client constant backing the values of a `clientConstantsAsValues` field. */
export type VueFieldClientConstant = {
  /** Import statement of the constant. */
  vueConstantImport: string;
  /** Expression that evaluates to the list of values. */
  vueConstantValues: string;
};

export type Field = ClientField & {
  vueFieldClientConstant?: VueFieldClientConstant;
  /** The validation pattern of the field, as the content of a single-quoted string. */
  fieldValidateRulesPatternVue?: string;
  /** A TypeScript expression of a value failing a validation of the field other than required. */
  vueInvalidValue?: string;
  /** The rules of the field for useEntityValidation, as a TypeScript object literal. */
  vueValidationRules?: string;
};

export interface Entity<F extends ClientField = Field, R extends ClientRelationship = ClientRelationship> extends ClientEntity<F, R> {
  /** The authorities of the routes that change the entity, as a list of string literals, empty when they ask for none. */
  entityVueAuthorities?: string;
  /** The authorities of the routes that read the entity, as a list of string literals, empty when they ask for none. */
  entityVueReadAuthorities?: string;
  /** The authorities of who sees the buttons changing the entity, empty when every user does or when it is read-only. */
  vueWriteAuthorities?: string;
  /** Whether a field of the update form is an Instant or a ZonedDateTime. */
  vueFormTimeFields?: boolean;
  /** The fields of the update form whose constants it edits as a collection, with a multiple select. */
  vueEditableCollectionFields?: F[];
  /**
   * The collections the update form edits, the fields of vueEditableCollectionFields and the persistable collection
   * relationships, each one read by its propertyName: the server gives null for one without values, the form edits an array.
   */
  vueEditableCollections?: (F | R)[];
  /** The relationships the update form shows, validates and loads the options of: the persistable ones, embedded entities left out. */
  vueFormRelationships?: R[];
  /** The properties of the update form, its fields and the relationships of vueFormRelationships, whose server errors it shows. */
  vueServerErrorProperties?: string[];
  /** The sample with the data of every field, its dates written as the strings of the server like the model types them. */
  vueTsSampleWithFullData?: string;
  /** The sample with the data of the required fields, its dates written as the strings of the server. */
  vueTsSampleWithRequiredData?: string;
  /** The sample with the data of some fields, its dates written as the strings of the server. */
  vueTsSampleWithPartialData?: string;
}

export type Application = ClientApplication & VueAddedApplicationProperties;
