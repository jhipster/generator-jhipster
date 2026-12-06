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

import type { DatabaseEntity, DatabaseField } from '../types.d.ts';

import { prepareEntityDefaultMaxlength, prepareFieldColumnForDatabase } from './prepare-field.ts';

const prepareColumn = (field: Partial<DatabaseField>, { jhiTablePrefix = 'jhi', prodDatabaseType = 'postgresql' } = {}) => {
  const warnings: string[] = [];
  const entity = { entityTableName: 'book' } as DatabaseEntity;
  prepareFieldColumnForDatabase({
    application: { jhiTablePrefix, databaseType: 'sql', prodDatabaseType },
    entity,
    field: field as DatabaseField,
    log: { warn: message => warnings.push(message) },
  });
  return { field: field as DatabaseField, warnings };
};

/** The fields of an entity once its strings got their default max length, by name. */
const withDefaultMaxlength = (fields: Record<string, any>[], relationships: Record<string, any>[] = []) => {
  prepareEntityDefaultMaxlength({ entity: { fields: fields as DatabaseField[], relationships } });
  return Object.fromEntries(fields.map(field => [field.fieldName, field]));
};

describe('generator - base-application:database-bootstrap - prepare-field', () => {
  describe('prepareEntityDefaultMaxlength', () => {
    it('should give a string without a max length the default one, its other rules kept', () => {
      const { title, code } = withDefaultMaxlength([
        { fieldName: 'title', fieldType: 'String' },
        { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['required', 'minlength'], fieldValidateRulesMinlength: 3 },
      ]);
      expect(title).toEqual({
        fieldName: 'title',
        fieldType: 'String',
        fieldValidateRules: ['maxlength'],
        fieldValidateRulesMaxlength: 255,
        defaultMaxlength: true,
      });
      expect(code).toMatchObject({
        fieldValidateRules: ['required', 'minlength', 'maxlength'],
        fieldValidateRulesMinlength: 3,
        fieldValidateRulesMaxlength: 255,
        defaultMaxlength: true,
      });
    });

    it('should keep the max length a string declares', () => {
      const declared = { fieldName: 'title', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 50 };
      const withoutRule = { fieldName: 'code', fieldType: 'String', fieldValidateRulesMaxlength: 100 };
      const { title, code } = withDefaultMaxlength([{ ...declared }, { ...withoutRule }]);
      expect(title).toEqual(declared);
      expect(code).toEqual(withoutRule);
    });

    it('should leave a field that is not a string, has no column or has a column type of its own', () => {
      const fields = [
        { fieldName: 'pages', fieldType: 'Integer' },
        { fieldName: 'summary', fieldType: 'byte[]', fieldTypeBlobContent: 'text' },
        { fieldName: 'label', fieldType: 'String', transient: true },
        { fieldName: 'notes', fieldType: 'String', columnType: 'varchar(1000)' },
      ];
      expect(Object.values(withDefaultMaxlength(fields.map(field => ({ ...field }))))).toEqual(fields);
    });

    it('should leave a value the application generates', () => {
      const fields = [
        { fieldName: 'id', fieldType: 'String' },
        { fieldName: 'createdBy', fieldType: 'String', autoGenerate: true },
        { fieldName: 'reference', fieldType: 'String', readonly: true },
      ];
      expect(Object.values(withDefaultMaxlength(fields.map(field => ({ ...field }))))).toEqual(fields);
    });

    it('should give the default max length to an id the request sends', () => {
      const declared = withDefaultMaxlength([
        { fieldName: 'code', fieldType: 'String', id: true },
        { fieldName: 'id', fieldType: 'String' },
      ]);
      expect(declared.code.fieldValidateRulesMaxlength).toBe(255);
      expect(declared.id.fieldValidateRulesMaxlength).toBe(255);

      const notGenerated = withDefaultMaxlength([{ fieldName: 'id', fieldType: 'String', autoGenerate: false }]);
      expect(notGenerated.id.fieldValidateRulesMaxlength).toBe(255);

      const idRelationship = withDefaultMaxlength([{ fieldName: 'id', fieldType: 'String' }], [{ relationshipName: 'owner', id: true }]);
      expect(idRelationship.id.fieldValidateRulesMaxlength).toBe(255);
    });
  });

  describe('prepareFieldColumnForDatabase', () => {
    it('should name the column of a field in snake case', () => {
      const { field } = prepareColumn({ fieldName: 'publishedAt' });
      expect(field).toMatchObject({ fieldNameAsDatabaseColumn: 'published_at', columnName: 'published_at' });
    });

    it('should prefix a reserved keyword of the database with the table prefix of JHipster', () => {
      expect(prepareColumn({ fieldName: 'order' }).field.columnName).toBe('jhi_order');
    });

    it('should warn of a reserved keyword without a table prefix, and keep its name', () => {
      const { field, warnings } = prepareColumn({ fieldName: 'order' }, { jhiTablePrefix: '' });
      expect(field.columnName).toBe('order');
      expect(warnings).toHaveLength(1);
    });

    it('should keep the column a field already has', () => {
      expect(prepareColumn({ fieldName: 'title', fieldNameAsDatabaseColumn: 'book_title' }).field.columnName).toBe('book_title');
    });

    describe('of the content type of a blob', () => {
      const prepareContentTypeColumn = (blob: Partial<DatabaseField>) => {
        const contentType = { fieldName: `${blob.fieldName}ContentType`, fieldType: 'String', contentTypeOf: blob.fieldName };
        const entity = { entityTableName: 'book', fields: [blob, contentType] } as unknown as DatabaseEntity;
        for (const field of entity.fields) {
          prepareFieldColumnForDatabase({
            application: { jhiTablePrefix: 'jhi', databaseType: 'sql', prodDatabaseType: 'postgresql' },
            entity,
            field,
            log: { warn: () => {} },
          });
        }
        return contentType as unknown as DatabaseField;
      };

      it('should name it after the column of its blob', () => {
        expect(prepareContentTypeColumn({ fieldName: 'coverImage' }).columnName).toBe('cover_image_content_type');
      });

      it('should name it after the column of a blob that is a reserved keyword of the database', () => {
        expect(prepareContentTypeColumn({ fieldName: 'order' }).columnName).toBe('jhi_order_content_type');
      });

      it('should name it after the column a blob already has', () => {
        expect(prepareContentTypeColumn({ fieldName: 'cover', fieldNameAsDatabaseColumn: 'book_cover' }).columnName).toBe(
          'book_cover_content_type',
        );
      });
    });

    it('should name the unique constraint of a unique field', () => {
      expect(prepareColumn({ fieldName: 'isbn', unique: true }).field.uniqueConstraintName).toBe('ux_book__isbn');
    });
  });
});
