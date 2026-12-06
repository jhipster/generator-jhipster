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
import type { RelationshipWithEntity } from '../../base-application/types.ts';
import type { ClientHeaderFilter, Entity as ClientEntity, Field as ClientField, Relationship as ClientRelationship } from '../entity.ts';

import { isClientField } from './filter-entities.ts';

type HeaderFilterInput = Pick<ClientHeaderFilter, 'inputType' | 'options' | 'sampleValue'>;

const textInput: HeaderFilterInput = { inputType: 'text', sampleValue: 'a' };
const numberInput: HeaderFilterInput = { inputType: 'number', sampleValue: '1' };
const booleanInput: HeaderFilterInput = {
  inputType: 'select',
  options: [{ value: 'true' }, { value: 'false' }],
  sampleValue: 'true',
};

/**
 * The filter of the header of the list for a field: a String contains the text, a UUID, a number, a Boolean and an enum equal the value.
 * The dates, the times, the durations and the blobs are not filtered by the header.
 */
export const getFieldHeaderFilter = (
  field: ClientField,
  { frontendAppName }: { frontendAppName?: string } = {},
): ClientHeaderFilter | undefined => {
  if (!isClientField(field) || field.clientConstantsAsValues || field.transient || field.collection || field.hidden || field.hideListView) {
    return undefined;
  }
  const { fieldName, fieldType } = field;
  const equals = { name: `${fieldName}.equals`, property: fieldName };
  if (field.fieldIsEnum) {
    const options = (field.enumValues ?? []).map(({ name }) => ({
      value: name,
      translationKey: `${frontendAppName}.${fieldType}.${name}`,
    }));
    return { ...equals, inputType: 'select', options, sampleValue: options[0]?.value ?? '' };
  }
  if (fieldType === 'String') {
    return { name: `${fieldName}.contains`, property: fieldName, ...textInput };
  }
  if (fieldType === 'UUID') {
    return { ...equals, ...textInput, sampleValue: '9fec3727-3421-4967-b213-ba36557ca194' };
  }
  if (fieldType === 'Boolean') {
    return { ...equals, ...booleanInput };
  }
  if (field.fieldTypeNumeric) {
    return { ...equals, ...numberInput };
  }
  return undefined;
};

/**
 * The filter of the header of the list for a relationship: the id of the other entity of a relationship to one entity.
 */
export const getRelationshipHeaderFilter = (
  relationship: RelationshipWithEntity<ClientRelationship, ClientEntity>,
): ClientHeaderFilter | undefined => {
  const { otherEntity } = relationship;
  const { primaryKey } = otherEntity;
  if (
    relationship.skipClient ||
    relationship.collection ||
    !relationship.persistableRelationship ||
    otherEntity.embedded ||
    !primaryKey ||
    primaryKey.composite
  ) {
    return undefined;
  }
  const property = `${relationship.relationshipName}Id`;
  return { name: `${property}.equals`, property, ...(primaryKey.typeNumeric ? numberInput : textInput) };
};

/**
 * The filters of the header of the user management list, the ones its REST resource accepts: a part of the login and
 * of the email, the activation and an authority.
 */
export const getUserManagementHeaderFilter = (property: ClientField | ClientRelationship): ClientHeaderFilter | undefined => {
  const name = 'fieldName' in property ? property.fieldName : property.relationshipName;
  if (name === 'login' || name === 'email') {
    return { name: `${name}.contains`, property: name, ...textInput };
  }
  if (name === 'activated') {
    return { name: 'activated.equals', property: name, ...booleanInput };
  }
  if (name === 'authorities' || name === 'authority') {
    const authorities = ('fieldValues' in property && property.fieldValues) || 'ROLE_ADMIN,ROLE_USER';
    const options = authorities.split(',').map(value => ({ value: value.trim() }));
    return { name: 'authority.equals', property: 'authority', inputType: 'select', options, sampleValue: options[0].value };
  }
  return undefined;
};

type HeaderFiltersApplication = {
  frontendAppName?: string;
  /** The user management of the server filters its list with a SQL database, not reactive. */
  databaseTypeSql?: boolean;
  reactive?: boolean;
};

/**
 * Prepare the filters of the header of the list of an entity with jpaMetamodelFiltering and pagination,
 * the criteria the backend of the entity accepts, and of the user management list with a SQL database, not reactive.
 */
export const prepareEntityHeaderFilters = (entity: ClientEntity, application: HeaderFiltersApplication = {}): void => {
  if (entity.builtInUserManagement) {
    if (entity.pagination === 'pagination' && application.databaseTypeSql && !application.reactive) {
      for (const field of entity.fields) {
        if (!isClientField(field) || field.hidden || field.hideListView) continue;
        field.clientHeaderFilter ??= getUserManagementHeaderFilter(field);
      }
      for (const relationship of entity.relationships as ClientRelationship[]) {
        if (relationship.skipClient) continue;
        relationship.clientHeaderFilter ??= getUserManagementHeaderFilter(relationship);
      }
    }
    entity.entityClientHeaderFilterList ??= [
      ...entity.fields.map(field => field.clientHeaderFilter),
      ...(entity.relationships as ClientRelationship[]).map(relationship => relationship.clientHeaderFilter),
    ].filter(filter => filter !== undefined);
  } else if (!entity.jpaMetamodelFiltering || entity.pagination !== 'pagination') {
    entity.entityClientHeaderFilterList ??= [];
  } else {
    for (const field of entity.fields) {
      if (field.id) continue;
      field.clientHeaderFilter ??= getFieldHeaderFilter(field, application);
    }
    for (const relationship of entity.relationships as RelationshipWithEntity<ClientRelationship, ClientEntity>[]) {
      relationship.clientHeaderFilter ??= getRelationshipHeaderFilter(relationship);
    }
    entity.entityClientHeaderFilterList ??= [
      ...entity.fields.map(field => field.clientHeaderFilter),
      ...(entity.relationships as ClientRelationship[]).map(relationship => relationship.clientHeaderFilter),
    ].filter(filter => filter !== undefined);
  }
  entity.entityClientHeaderFilters ??= entity.entityClientHeaderFilterList.length > 0;
};
