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
import { describe, expect, it } from 'expect-node';

import {
  getFieldHeaderFilter,
  getRelationshipHeaderFilter,
  getUserManagementHeaderFilter,
  prepareEntityHeaderFilters,
} from './header-filters.ts';

describe('generator - client - support - header-filters', () => {
  describe('getFieldHeaderFilter', () => {
    it('should filter a String by its text, the other types by their value', () => {
      expect(getFieldHeaderFilter({ fieldName: 'name', fieldType: 'String' } as any)).toEqual({
        name: 'name.contains',
        property: 'name',
        inputType: 'text',
        sampleValue: 'a',
      });
      expect(getFieldHeaderFilter({ fieldName: 'code', fieldType: 'UUID' } as any)).toMatchObject({
        name: 'code.equals',
        inputType: 'text',
      });
      expect(getFieldHeaderFilter({ fieldName: 'count', fieldType: 'Integer', fieldTypeNumeric: true } as any)).toEqual({
        name: 'count.equals',
        property: 'count',
        inputType: 'number',
        sampleValue: '1',
      });
      expect(getFieldHeaderFilter({ fieldName: 'active', fieldType: 'Boolean' } as any)).toEqual({
        name: 'active.equals',
        property: 'active',
        inputType: 'select',
        options: [{ value: 'true' }, { value: 'false' }],
        sampleValue: 'true',
      });
    });

    it('should select the values of an enum, with their translation key', () => {
      const field = { fieldName: 'unit', fieldType: 'Unit', fieldIsEnum: true, enumValues: [{ name: 'DAYS' }, { name: 'WEEKS' }] };
      expect(getFieldHeaderFilter(field as any, { frontendAppName: 'app' })).toEqual({
        name: 'unit.equals',
        property: 'unit',
        inputType: 'select',
        options: [
          { value: 'DAYS', translationKey: 'app.Unit.DAYS' },
          { value: 'WEEKS', translationKey: 'app.Unit.WEEKS' },
        ],
        sampleValue: 'DAYS',
      });
    });

    it('should not filter the dates, the blobs and the fields the list does not show', () => {
      expect(getFieldHeaderFilter({ fieldName: 'start', fieldType: 'LocalDate' } as any)).toBeUndefined();
      expect(getFieldHeaderFilter({ fieldName: 'file', fieldType: 'byte[]', fieldTypeBinary: true } as any)).toBeUndefined();
      expect(getFieldHeaderFilter({ fieldName: 'name', fieldType: 'String', transient: true } as any)).toBeUndefined();
      expect(getFieldHeaderFilter({ fieldName: 'name', fieldType: 'String', hideListView: true } as any)).toBeUndefined();
      expect(getFieldHeaderFilter({ fieldName: 'name', fieldType: 'String', skipClient: true } as any)).toBeUndefined();
    });
  });

  describe('getRelationshipHeaderFilter', () => {
    const otherEntity = { primaryKey: { typeNumeric: true } };

    it('should filter a relationship to one entity by its id', () => {
      expect(getRelationshipHeaderFilter({ relationshipName: 'owner', persistableRelationship: true, otherEntity } as any)).toEqual({
        name: 'ownerId.equals',
        property: 'ownerId',
        inputType: 'number',
        sampleValue: '1',
      });
      expect(
        getRelationshipHeaderFilter({ relationshipName: 'owner', persistableRelationship: true, otherEntity: { primaryKey: {} } } as any),
      ).toMatchObject({ name: 'ownerId.equals', inputType: 'text' });
    });

    it('should not filter a collection or a relationship the entity does not keep', () => {
      expect(
        getRelationshipHeaderFilter({ relationshipName: 'owners', persistableRelationship: true, collection: true, otherEntity } as any),
      ).toBeUndefined();
      expect(getRelationshipHeaderFilter({ relationshipName: 'owner', otherEntity } as any)).toBeUndefined();
    });
  });

  describe('getUserManagementHeaderFilter', () => {
    it('should filter the login, the email, the activation and an authority', () => {
      expect(getUserManagementHeaderFilter({ fieldName: 'login' } as any)).toMatchObject({ name: 'login.contains', inputType: 'text' });
      expect(getUserManagementHeaderFilter({ fieldName: 'email' } as any)).toMatchObject({ name: 'email.contains', inputType: 'text' });
      expect(getUserManagementHeaderFilter({ fieldName: 'activated' } as any)).toMatchObject({
        name: 'activated.equals',
        inputType: 'select',
      });
      expect(getUserManagementHeaderFilter({ fieldName: 'authorities', fieldValues: 'ROLE_A,ROLE_B' } as any)).toEqual({
        name: 'authority.equals',
        property: 'authority',
        inputType: 'select',
        options: [{ value: 'ROLE_A' }, { value: 'ROLE_B' }],
        sampleValue: 'ROLE_A',
      });
      expect(getUserManagementHeaderFilter({ relationshipName: 'authority' } as any)).toMatchObject({
        name: 'authority.equals',
        options: [{ value: 'ROLE_ADMIN' }, { value: 'ROLE_USER' }],
      });
      expect(getUserManagementHeaderFilter({ fieldName: 'firstName' } as any)).toBeUndefined();
    });

    it('should prepare the filters of the user management with a SQL database, not reactive', () => {
      const userManagement = (application: Record<string, unknown>) => {
        const entity = {
          builtInUserManagement: true,
          pagination: 'pagination',
          fields: [{ fieldName: 'login' }, { fieldName: 'firstName' }],
          relationships: [],
        } as any;
        prepareEntityHeaderFilters(entity, application);
        return entity;
      };

      expect(userManagement({ databaseTypeSql: true }).entityClientHeaderFilterList).toMatchObject([{ name: 'login.contains' }]);
      expect(userManagement({ databaseTypeSql: true, reactive: true }).entityClientHeaderFilters).toBe(false);
      expect(userManagement({ databaseTypeSql: false }).entityClientHeaderFilters).toBe(false);
    });
  });

  describe('prepareEntityHeaderFilters', () => {
    const entity = (properties: Record<string, unknown>) =>
      ({
        fields: [
          { fieldName: 'id', fieldType: 'Long', fieldTypeNumeric: true, id: true },
          { fieldName: 'name', fieldType: 'String' },
        ],
        relationships: [],
        ...properties,
      }) as any;

    it('should prepare the filters of an entity with filtering and pagination', () => {
      const filtered = entity({ jpaMetamodelFiltering: true, pagination: 'pagination' });
      prepareEntityHeaderFilters(filtered);

      expect(filtered.entityClientHeaderFilters).toBe(true);
      expect(filtered.fields[0].clientHeaderFilter).toBeUndefined();
      expect(filtered.entityClientHeaderFilterList).toEqual([filtered.fields[1].clientHeaderFilter]);
      expect(filtered.fields[1].clientHeaderFilter).toMatchObject({ name: 'name.contains', inputType: 'text' });
    });

    it('should not prepare filters without filtering or pagination', () => {
      for (const properties of [{ pagination: 'pagination' }, { jpaMetamodelFiltering: true, pagination: 'infinite-scroll' }]) {
        const notFiltered = entity(properties);
        prepareEntityHeaderFilters(notFiltered);

        expect(notFiltered.entityClientHeaderFilters).toBe(false);
        expect(notFiltered.entityClientHeaderFilterList).toEqual([]);
        expect(notFiltered.fields[1].clientHeaderFilter).toBeUndefined();
      }
    });
  });
});
