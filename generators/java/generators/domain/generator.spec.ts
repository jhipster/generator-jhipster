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

import { before, describe, expect, it } from 'expect-node';
import { basename, resolve } from 'node:path';

import type { Field as JavaField } from '../../types.d.ts';

import { enumFiles } from './entity-files.ts';
import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, typedResult } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;
const result = typedResult<Generator>();

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('with default config', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Foo',
          fields: [
            { fieldName: 'name', documentation: 'My Name', fieldType: 'String', fieldValidateRules: ['required'] },
            { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH,ENGLISH', fieldTypeDocumentation: 'Enum Doc' },
          ],
        },
        {
          name: 'Bar',
          documentation: 'Custom Bar',
          fields: [{ fieldName: 'name2', fieldType: 'String', fieldValidateRules: ['required'] }],
        },
      ]);
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should generate entities containing jakarta', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Foo.java', 'jakarta');
    });

    it('should generate javadocs', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Foo.java', '* A Foo');
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Foo.java', '* My Name');
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Bar.java', '* Custom Bar');
    });

    it('should generate openapi @Schema', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Bar.java', '@Schema(description = "Custom Bar")');
    });

    it('should write enum files', () => {
      result.assertFile('src/main/java/com/mycompany/myapp/domain/enumeration/MyEnum.java');
      expect(Object.keys(result.getStateSnapshot('**/enumeration/**'))).toHaveLength(1);
    });

    it('should generate enum javadoc', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/enumeration/MyEnum.java', '* Enum Doc');
    });

    it('should have options defaults set', () => {
      const { generator } = result;
      expect(generator.generateEntities).toBe(true);
      expect(generator.generateEnums).toBe(true);
      expect(generator.useJakartaValidation).toBe(true);
    });
  });

  describe('with classes named like the constraints', () => {
    const getValidators = (entityName: string, fieldName: string) =>
      (result.entities![entityName].fields as JavaField[]).find(field => field.fieldName === fieldName)!.javaFieldValidatorsPartial!.trim();

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Product',
          fields: [
            { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required', 'maxlength'], fieldValidateRulesMaxlength: 10 },
            { fieldName: 'size', fieldType: 'Size', fieldValues: 'S,M' },
          ],
        },
        {
          name: 'Pattern',
          fields: [
            { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 10 },
            { fieldName: 'code', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: '^a+$' },
          ],
        },
      ] as any);
    });

    it('should write the constraints an enum of the entity hides with their package', () => {
      expect(getValidators('Product', 'name')).toContain('@jakarta.validation.constraints.Size(max = 10)');
      expect(getValidators('Product', 'name')).toMatch(/^@NotNull/);
      expect(getValidators('Pattern', 'name')).toContain('@Size(max = 10)');
    });

    it('should write the constraints an entity hides with their package', () => {
      expect(getValidators('Pattern', 'code')).toContain('@jakarta.validation.constraints.Pattern(regexp = "^a+$")');
    });
  });

  describe('with jakarta and enums disabled', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [
          {
            name: 'Foo',
            fields: [
              { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required'] },
              { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH,ENGLISH' },
            ],
          },
        ])
        .withOptions({ useJakartaValidation: false, generateEnums: false });
    });

    it('should generate entities not containing jakarta', () => {
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/domain/Foo.java', 'jakarta');
    });

    it('should not write enum files', () => {
      expect(Object.keys(result.getStateSnapshot('**/enumeration/**'))).toHaveLength(0);
    });
  });

  describe('with a MapStruct expression', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'MapstructExpression',
          dto: 'mapstruct',
          fields: [
            { fieldName: 'name', fieldType: 'String' },
            {
              fieldName: 'displayName',
              fieldType: 'String',
              options: { mapstructExpression: 'java(s.getName())' },
            },
          ],
        },
      ]);
    });

    it('should omit the field from the domain class without Liquibase', () => {
      expect(result.getComposedGenerators()).not.toContain('jhipster:liquibase');
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/MapstructExpression.java', 'private String name;');
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/domain/MapstructExpression.java', 'private String displayName;');
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/domain/MapstructExpression.java', 'getDisplayName()');
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/domain/MapstructExpression.java', 'setDisplayName(');
    });
  });

  describe('with a transient field', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Memo',
          fields: [
            { fieldName: 'name', fieldType: 'String' },
            { fieldName: 'note', fieldType: 'String', options: { transient: true } },
          ],
        },
      ]);
    });

    it('should leave it out of the domain class and of its test samples', () => {
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/domain/Memo.java', 'note');
      result.assertFileContent('src/test/java/com/mycompany/myapp/domain/MemoTestSamples.java', '.name(');
      result.assertNoFileContent('src/test/java/com/mycompany/myapp/domain/MemoTestSamples.java', '.note(');
    });
  });

  describe('with a single character field name', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          name: 'Unit',
          fields: [{ fieldName: 'x', fieldType: 'Double' }],
        },
      ]);
    });

    it('should generate capitalized bean accessors', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Unit.java', 'public Double getX()');
      result.assertFileContent('src/main/java/com/mycompany/myapp/domain/Unit.java', 'public void setX(');
    });
  });

  describe('with entities disabled', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [
          {
            name: 'Foo',
            fields: [
              { fieldName: 'name', fieldType: 'String', fieldValidateRules: ['required'] },
              { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH,ENGLISH' },
            ],
          },
        ])
        .withOptions({ generateEntities: false });
    });

    it('should not contain jakarta', () => {
      result.assertNoFile('src/main/java/com/mycompany/myapp/domain/Foo.java');
    });
  });

  describe('with an enum of entities of several packages', () => {
    const writtenEnums: string[] = [];

    before(async () => {
      const myEnum = { fieldName: 'myEnum', fieldType: 'MyEnum', fieldValues: 'FRENCH,ENGLISH' };
      await helpers
        .runJHipster<Generator>(generator)
        .withJHipsterConfig({}, [
          { name: 'Foo', fields: [myEnum] },
          { name: 'Bar', fields: [{ ...myEnum, fieldName: 'otherEnum' }] },
          { name: 'Baz', entityPackage: 'other', fields: [myEnum] },
          { name: 'Qux', skipServer: true, entityPackage: 'skipped', fields: [myEnum] },
        ])
        .onGenerator(generator => {
          const writeFiles = generator.writeFiles.bind(generator);
          generator.writeFiles = (options: any) => {
            if (options.sections === enumFiles) {
              writtenEnums.push(options.context.entityAbsolutePackage);
            }
            return writeFiles(options);
          };
        });
    });

    it('should write the enum once in the package of each entity using it on the server', () => {
      expect(writtenEnums).toEqual(['com.mycompany.myapp', 'com.mycompany.myapp.other']);
      expect(Object.keys(result.getStateSnapshot('**/enumeration/**')).sort()).toEqual([
        'src/main/java/com/mycompany/myapp/domain/enumeration/MyEnum.java',
        'src/main/java/com/mycompany/myapp/other/domain/enumeration/MyEnum.java',
      ]);
    });
  });

  describe('with the entities option', () => {
    before(async () => {
      await helpers
        .runJHipster<Generator>(generator)
        .withJHipsterConfig({}, [
          { name: 'Foo', fields: [{ fieldName: 'size', fieldType: 'Size', fieldValues: 'S,M' }] },
          { name: 'Bar', fields: [{ fieldName: 'color', fieldType: 'Color', fieldValues: 'RED,BLUE' }] },
        ])
        .withOptions({ entities: ['Bar'] });
    });

    it('should write the enums of the entities of the option', () => {
      expect(Object.keys(result.getStateSnapshot('**/enumeration/**'))).toEqual([
        'src/main/java/com/mycompany/myapp/domain/enumeration/Color.java',
      ]);
    });
  });

  describe('with the name of a Java class the generated code uses', () => {
    const runWithEntity = (entity: Record<string, unknown>) => helpers.runJHipster(generator).withJHipsterConfig({}, [entity as any]);

    it('should reject an entity of that name', async () => {
      await expect(runWithEntity({ name: 'List' })).rejects.toThrow(
        "The entity name 'List' is the name of a Java class the generated code uses.",
      );
    });

    it('should accept a field and a relationship of that name', async () => {
      const list = { otherEntityName: 'foo', relationshipName: 'list', relationshipType: 'many-to-one', relationshipSide: 'left' };
      await expect(runWithEntity({ name: 'Foo', fields: [{ fieldName: 'list', fieldType: 'String' }] })).resolves.toBeDefined();
      await expect(runWithEntity({ name: 'Foo', relationships: [list] })).resolves.toBeDefined();
    });
  });

  describe('with custom properties values', () => {
    before(async () => {
      await helpers
        .runJHipster<Generator>(generator)
        .withJHipsterConfig({})
        .onGenerator(generator => {
          generator.generateEntities = false;
          generator.generateEnums = false;
          generator.useJakartaValidation = false;
        });
    });

    it('should not override custom values', () => {
      const { generator } = result;
      expect(generator.generateEntities).toBe(false);
      expect(generator.generateEnums).toBe(false);
      expect(generator.useJakartaValidation).toBe(false);
    });
  });
});
