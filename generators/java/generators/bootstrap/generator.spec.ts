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

    it('should name the methods of an item of a collection in the singular', () => {
      const names = result
        .entities!.Employee.relationships!.filter(({ relationshipLeftSide }: any) => relationshipLeftSide)
        .map(({ propertyAdderName, propertyRemoverName }: any) => [propertyAdderName, propertyRemoverName]);
      // A reserved word is kept: addClass is a valid name.
      expect(names).toEqual([
        ['addJob', 'removeJob'],
        ['addTask', 'removeTask'],
        ['addClass', 'removeClass'],
        ['addUserDatum', 'removeUserDatum'],
        ['addS', 'removeS'],
      ]);
    });
  });

  describe('with relationships generating the same method', () => {
    const runWithRelationships = (
      relationships: { relationshipName: string; relationshipType: 'one-to-many' | 'many-to-one'; otherEntityName?: string }[],
    ) =>
      helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withJHipsterConfig({ skipClient: true }, [
          {
            name: 'Employee',
            relationships: relationships.map(relationship => ({
              otherEntityName: 'employee',
              ...relationship,
              otherEntityRelationshipName: `${relationship.relationshipName}Owner`,
            })),
          },
          { name: 'Person' },
        ]);

    it('should refuse two collections with the same singular', async () => {
      await expect(
        runWithRelationships([
          { relationshipName: 'people', relationshipType: 'one-to-many' },
          { relationshipName: 'persons', relationshipType: 'one-to-many' },
        ]),
      ).rejects.toThrow(
        'The relationships people and persons of the entity Employee generate the same method addPerson, rename one of them',
      );
    });

    it('should refuse a relationship named as the method adding an item of a collection', async () => {
      await expect(
        runWithRelationships([
          { relationshipName: 'jobs', relationshipType: 'one-to-many' },
          { relationshipName: 'addJob', relationshipType: 'many-to-one' },
        ]),
      ).rejects.toThrow('The relationships jobs and addJob of the entity Employee generate the same method addJob, rename one of them');
    });

    it('should accept two collections of different entities with the same singular', async () => {
      await runWithRelationships([
        { relationshipName: 'people', relationshipType: 'one-to-many', otherEntityName: 'person' },
        { relationshipName: 'persons', relationshipType: 'one-to-many' },
      ]);
      expect(
        result
          .entities!.Employee.relationships!.filter(({ relationshipLeftSide }: any) => relationshipLeftSide)
          .map(({ propertyAdderName, otherEntity }: any) => [propertyAdderName, otherEntity.name]),
      ).toEqual([
        ['addPerson', 'Person'],
        ['addPerson', 'Employee'],
      ]);
    });

    it('should accept a relationship named as the item of a collection', async () => {
      await runWithRelationships([
        { relationshipName: 'jobs', relationshipType: 'one-to-many' },
        { relationshipName: 'job', relationshipType: 'many-to-one' },
      ]);
      expect(result.entities!.Employee.relationships!.map(({ relationshipName }: any) => relationshipName)).toEqual(
        expect.arrayContaining(['jobs', 'job']),
      );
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
