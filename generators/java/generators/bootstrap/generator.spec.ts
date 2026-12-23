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
import { before, describe, expect, it } from 'expect-node';
import { basename, resolve } from 'node:path';

import { testBootstrapEntities } from '../../../../test/support/bootstrap-tests.ts';

import Generator from './generator.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator, { bootstrapGenerator: true }));

  describe('with default config', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withMockedSource().withSharedApplication({}).withJHipsterConfig({
        skipClient: true,
      });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.composedMockedGenerators).toMatchInlineSnapshot(`[]`);
    });
  });

  describe('with relationships', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig({ skipClient: true }, [
          {
            name: 'Employee',
            relationships: ['job', 'tasks', 'classes', 'userData', 's'].map(relationshipName => ({
              relationshipName,
              otherEntityName: 'employee',
              relationshipType: 'one-to-many',
              otherEntityRelationshipName: `${relationshipName}Owner`,
            })),
          },
        ]);
    });

    it('should name the methods of an item of a collection after the relationship', () => {
      const names = result
        .entities!.Employee.relationships!.filter(({ relationshipLeftSide }: any) => relationshipLeftSide)
        .map(({ propertyAdderName, propertyRemoverName }: any) => [propertyAdderName, propertyRemoverName]);
      expect(names).toEqual([
        ['addJob', 'removeJob'],
        ['addTasks', 'removeTasks'],
        ['addClasses', 'removeClasses'],
        ['addUserData', 'removeUserData'],
        ['addS', 'removeS'],
      ]);
    });
  });

  describe('with a MapStruct expression', () => {
    const runWithExpression = (fieldType: string, entity: Record<string, unknown> = { dto: 'mapstruct' }) =>
      helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig({ skipUserManagement: true }, [
          { name: 'Foo', ...entity, fields: [{ fieldName: 'label', fieldType, options: { mapstructExpression: 'java(null)' } }] } as any,
        ])
        .withSkipWritingPriorities();

    for (const fieldType of ['String', 'TextBlob']) {
      it(`should make a ${fieldType} field readonly and store it in no column`, async () => {
        await runWithExpression(fieldType);
        const label = result.entities!.Foo.fields!.find(field => field.fieldName === 'label');
        expect(label).toMatchObject({ readonly: true, transient: true });
      });
    }

    it('should refuse it in an entity without MapStruct DTOs', async () => {
      await expect(runWithExpression('String', {})).rejects.toThrow(
        '@MapstructExpression requires an Entity with mapstruct dto [Foo.label].',
      );
    });

    it('should refuse it in a blob of a file, whose content type it does not give', async () => {
      await expect(runWithExpression('ImageBlob')).rejects.toThrow('@MapstructExpression does not support a blob of a file [Foo.label].');
    });
  });

  describe('without client', () => {
    before(async () => {
      await helpers.runJHipster(generator).withMockedJHipsterGenerators().withMockedSource().withJHipsterConfig({ clientFramework: 'no' });
    });

    it('should not use the npm wrapper', () => {
      expect(result.application).toMatchObject({ useNpmWrapper: false, nodePackageManagerCommand: 'npm' });
    });
  });

  describe('with pnpm', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig({ clientFramework: 'angular', nodePackageManager: 'pnpm' });
    });

    it('should use the pnpm wrapper', () => {
      expect(result.application).toMatchObject({ useNpmWrapper: true, nodePackageManagerCommand: './pnpmw' });
    });
  });

  testBootstrapEntities(generator, { skipClient: true });
});
