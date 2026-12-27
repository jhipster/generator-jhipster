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
import { before, describe, exnode, expect, it } from 'expect-node';
import { basename, join, resolve } from 'node:path';

import Generator from './generator.ts';
import {
  getEntityChangelogChanges,
  getPreviousEntityOfChangelog,
  hasFormerEntityChangelogs,
  isNewEntityChangelog,
} from './support/index.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

const order = {
  name: 'Order',
  changelogDate: '20200101000100',
  fields: [{ fieldName: 'code', fieldType: 'String' }],
  relationships: [],
};

const changelogObjects = (): Record<string, any> =>
  (result.fs.readJSON(join(result.cwd, '.yo-rc.json')) as { objects?: Record<string, any> } | undefined)?.objects ?? {};

/** Generates again, with the entities given changed. */
const generateAgain = (entities: Record<string, any>[]) =>
  result
    .create(`jhipster:${generator}`)
    .withFiles(Object.fromEntries(entities.map(entity => [`.jhipster/${entity.name}.json`, entity])))
    .run();

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);

  describe('with an entity without changelog', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [order]);
    });

    it('tells it is a changelog of this generation', () => {
      expect(isNewEntityChangelog(result.generator as Generator, { changelogDate: '20200101000100', entityName: 'Order' })).toBe(true);
    });

    it('tells the application had no changelogs', () => {
      expect(hasFormerEntityChangelogs(result.generator as Generator)).toBe(false);
    });

    it('records the changelog creating it, at its changelog date', () => {
      expect(Object.keys(changelogObjects())).toEqual(['_20200101000100_Order']);
      expect(changelogObjects()._20200101000100_Order).toMatchObject({
        type: 'changelog',
        operation: 'create',
        entityName: 'Order',
        changelogDate: '20200101000100',
        entity: {
          fields: [
            { fieldName: 'id', fieldType: 'Long', id: true },
            { fieldName: 'code', fieldType: 'String' },
          ],
        },
      });
    });
  });

  describe('with an entity created as an incremental changelog', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        {
          ...order,
          changelogDate: undefined,
          annotations: { incrementalChangelogDate: '20200101000200' },
        },
      ]);
    });

    it('records the changelog creating it at its incremental changelog date', () => {
      expect(Object.keys(changelogObjects())).toEqual(['_20200101000200_Order']);
    });
  });

  describe('with the entities of a project on the disk, without changelogs', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [order]).commitFiles();
    });

    it('tells they are not changelogs of this generation', () => {
      expect(isNewEntityChangelog(result.generator as Generator, { changelogDate: '20200101000100', entityName: 'Order' })).toBe(false);
    });

    it('tells the application had no changelogs', () => {
      expect(hasFormerEntityChangelogs(result.generator as Generator)).toBe(false);
    });

    it('records the changelogs creating them, from the disk', () => {
      expect(changelogObjects()._20200101000100_Order).toMatchObject({ operation: 'create', entityName: 'Order' });
      expect(Object.keys(changelogObjects())).toHaveLength(1);
    });
  });

  describe('with an entity changed after its changelog', () => {
    const changed = {
      ...order,
      fields: [
        { fieldName: 'code', fieldType: 'Integer' },
        { fieldName: 'total', fieldType: 'BigDecimal' },
      ],
    };

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [{ ...order, fields: [...order.fields, { fieldName: 'note', fieldType: 'String' }] }]);
      await generateAgain([changed]);
    });

    it('tells the application had changelogs', () => {
      expect(hasFormerEntityChangelogs(result.generator as Generator)).toBe(true);
    });

    it('records a changelog of the changes, the recorded one kept', () => {
      const objects = changelogObjects();
      expect(Object.keys(objects)).toHaveLength(2);
      const update = Object.values(objects).find(object => object.operation === 'update');
      expect(update).toMatchObject({
        type: 'changelog',
        entityName: 'Order',
        addedFields: ['total'],
        removedFields: ['note'],
        changedFields: ['code'],
        changedProperties: [],
        addedRelationships: [],
        removedRelationships: [],
        recreatedRelationships: [],
        optionsChangedRelationships: [],
      });
      expect(update.changelogDate > '20200101000100').toBe(true);
    });

    it('keeps the entity in the last changelog only, at its final properties', () => {
      const objects = changelogObjects();
      expect(objects._20200101000100_Order).not.toHaveProperty('entity');
      expect(objects._20200101000100_Order).not.toHaveProperty('name');
      const update = Object.values(objects).find(object => object.operation === 'update');
      expect(update.entity.fields.map((field: Record<string, any>) => field.fieldName)).toEqual(['id', 'code', 'total']);
      expect(update.entity.fields[0]).toMatchObject({ fieldName: 'id', id: true });
    });

    it('gives the previous state to the changelog of this generation', () => {
      const update = (result.generator as Generator).changelogs.find(changelog => changelog.operation === 'update');
      expect(update?.previousEntity?.fields.map((field: Record<string, any>) => field.fieldName)).toEqual(['id', 'code', 'note']);
      expect(Object.values(changelogObjects()).find(object => object.operation === 'update')).not.toHaveProperty('previousEntity');
    });
  });

  describe('with relationships and properties changed after its changelog', () => {
    const customer = { name: 'Customer', changelogDate: '20200101000000', fields: [], relationships: [] };
    const relationship = (relationshipName: string, options: Record<string, any> = {}) => ({
      relationshipName,
      otherEntityName: 'customer',
      relationshipType: 'many-to-one' as const,
      ...options,
    });

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [
        customer,
        {
          ...order,
          relationships: [relationship('buyer'), relationship('seller'), relationship('owner', { relationshipType: 'one-to-one' })],
        },
      ]);
      await generateAgain([
        {
          ...order,
          relationships: [
            relationship('buyer', { relationshipType: 'one-to-one' }),
            relationship('seller', { options: { onDelete: 'CASCADE' } }),
            relationship('owner', { relationshipType: 'one-to-one', options: { id: true } }),
          ],
          entityTableName: 'customer_order',
          documentation: 'The orders of a customer',
        },
      ]);
    });

    it('tells the relationships to recreate from the ones changed only in their options', () => {
      const update = Object.values(changelogObjects()).find(object => object.operation === 'update' && object.entityName === 'Order');
      expect(update).toMatchObject({ recreatedRelationships: ['buyer', 'owner'], optionsChangedRelationships: ['seller'] });
    });

    it('tells the properties of the entity that changed its table, the other ones aside', () => {
      const update = Object.values(changelogObjects()).find(object => object.operation === 'update' && object.entityName === 'Order');
      expect(update).toMatchObject({ changedProperties: ['entityTableName'] });
    });
  });

  describe('with a many-to-many changed after its changelog', () => {
    const tag = { name: 'Tag', changelogDate: '20200101000000', fields: [], relationships: [] };
    const orderWith = (options: Record<string, any>) => ({
      ...order,
      relationships: [
        { relationshipName: 'tags', otherEntityName: 'tag', relationshipType: 'many-to-many', relationshipSide: 'left', ...options },
      ],
    });
    const tagWith = (relationshipName: string) => ({
      ...tag,
      relationships: [
        {
          relationshipName,
          otherEntityName: 'order',
          otherEntityRelationshipName: 'tags',
          relationshipType: 'many-to-many',
          relationshipSide: 'right',
        },
      ],
    });
    const orderUpdates = () =>
      Object.values(changelogObjects()).filter(object => object.operation === 'update' && object.entityName === 'Order');

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ databaseType: 'sql', prodDatabaseType: 'postgresql' }, [tag, orderWith({}) as any]);
    });

    it('records no changelog of its other side declared', async () => {
      await generateAgain([tagWith('orders'), orderWith({ otherEntityRelationshipName: 'orders' })]);
      expect(orderUpdates()).toEqual([]);
    });

    it('records its handlers as a change of its options only', async () => {
      await generateAgain([tagWith('orders'), orderWith({ otherEntityRelationshipName: 'orders', options: { onDelete: 'CASCADE' } })]);
      expect(orderUpdates()).toMatchObject([{ recreatedRelationships: [], optionsChangedRelationships: ['tags'] }]);
    });
  });

  describe('with an entity changed outside of its database schema after its changelog', () => {
    const customer = { name: 'Customer', changelogDate: '20200101000000', fields: [], relationships: [] };
    const recorded = {
      ...order,
      fields: [{ fieldName: 'code', fieldType: 'String', fieldValidateRules: ['required'] }],
      relationships: [{ relationshipName: 'customer', otherEntityName: 'customer', relationshipType: 'many-to-one' }],
    };

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [customer, recorded as any]);
      await generateAgain([
        {
          ...recorded,
          pagination: 'pagination',
          dto: 'mapstruct',
          documentation: 'The orders',
          fields: [
            {
              ...recorded.fields[0],
              fieldValidateRules: ['required', 'minlength'],
              fieldValidateRulesMinlength: 2,
              documentation: 'A code',
            },
            { fieldName: 'label', fieldType: 'String', transient: true },
          ],
          relationships: [{ ...recorded.relationships[0], otherEntityField: 'name' }],
        },
      ]);
    });

    it('records no changelog', () => {
      expect(Object.keys(changelogObjects())).toEqual(['_20200101000000_Customer', '_20200101000100_Order']);
    });
  });

  describe('with a column constraint changed after its changelog', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [order]);
      await generateAgain([{ ...order, fields: [{ fieldName: 'code', fieldType: 'String', fieldValidateRules: ['unique'] }] }]);
    });

    it('records a changelog of the changed field', () => {
      const update = Object.values(changelogObjects()).find(object => object.operation === 'update');
      expect(update).toMatchObject({ changedFields: ['code'], addedFields: [], removedFields: [] });
    });
  });

  describe('with a relational database', () => {
    const customer = { name: 'Customer', changelogDate: '20200101000000', fields: [], relationships: [] };

    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ databaseType: 'sql', prodDatabaseType: 'postgresql' }, [
        customer,
        {
          ...order,
          fields: [{ fieldName: 'code', fieldType: 'String', fieldValidateRules: ['required', 'unique'] }],
          relationships: [
            { relationshipName: 'customers', otherEntityName: 'customer', relationshipType: 'many-to-many', relationshipSide: 'left' },
          ],
        } as any,
      ]);
    });

    it('records the entity at the final properties of its database', () => {
      const { entity } = changelogObjects()._20200101000100_Order;
      expect(entity.entityTableName).toBe('order');
      expect(entity.fields[1]).toMatchObject({
        fieldName: 'code',
        columnName: 'code',
        columnRequired: true,
        unique: true,
        uniqueConstraintName: 'ux_order__code',
      });
      expect(entity.relationships[0]).toMatchObject({
        relationshipName: 'customers',
        ownerSide: true,
        joinTable: { name: 'rel_order__customers' },
      });
      expect(entity.relationships[0].joinTable.joinColumns).toEqual([{ name: 'order_id', referencedColumnName: 'id' }]);
    });
  });

  describe('with the strings of a relational database', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({ databaseType: 'sql', prodDatabaseType: 'postgresql' }, [
        {
          ...order,
          fields: [
            { fieldName: 'code', fieldType: 'String' },
            { fieldName: 'title', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 50 },
          ],
        } as any,
      ]);
    });

    it('records the max length a string declares only, not the default one', () => {
      const { entity } = changelogObjects()._20200101000100_Order;
      expect(entity.fields[1]).toMatchObject({ fieldName: 'code', columnName: 'code' });
      expect(entity.fields[1]).not.toHaveProperty('maxlength');
      expect(entity.fields[2]).toMatchObject({ fieldName: 'title', maxlength: 50 });
    });
  });

  describe('with the changes of the changelogs of a generation', () => {
    const relationship = (relationshipName: string, options: Record<string, any> = {}) => ({
      relationshipName,
      otherEntityName: 'customer',
      relationshipType: 'many-to-one' as const,
      ...options,
    });
    const idField = { fieldName: 'id', fieldType: 'Long', columnName: 'id', id: true };
    const creation = (changelogDate: string, entityName: string, entity: { fields: object[]; relationships: object[] }) => ({
      [`_${changelogDate}_${entityName}`]: { type: 'changelog', operation: 'create', entityName, changelogDate, entity },
    });
    const changelogOf = (entityName: string) =>
      (result.generator as Generator).changelogs.findLast(changelog => changelog.entityName === entityName)!;
    const changesOf = (entityName: string) => getEntityChangelogChanges(result.generator as Generator, changelogOf(entityName))!;
    const names = (items: { fieldName?: string; relationshipName?: string }[]) =>
      items.map(({ fieldName, relationshipName }) => fieldName ?? relationshipName);

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [
          { name: 'Customer', changelogDate: '20200101000000', fields: [], relationships: [] },
          {
            ...order,
            fields: [
              { fieldName: 'code', fieldType: 'String' },
              { fieldName: 'state', fieldType: 'String', options: { defaultValue: 'new' } },
              { fieldName: 'size', fieldType: 'Long' },
              { fieldName: 'total', fieldType: 'BigDecimal' },
              { fieldName: 'computed', fieldType: 'String', transient: true } as any,
            ],
            relationships: [
              relationship('buyer', { relationshipType: 'one-to-one' }),
              relationship('seller', { options: { onDelete: 'SET NULL' } }),
              relationship('payer'),
            ],
          },
        ])
        .withYoRcConfig('objects', {
          ...creation('20200101000000', 'Customer', { fields: [idField], relationships: [] }),
          // The entity removed, whose id has another name than the default one.
          ...creation('20200101000001', 'Coupon', {
            fields: [{ fieldName: 'serial', fieldType: 'String', columnName: 'serial', id: true }],
            relationships: [],
          }),
          ...creation('20200101000002', 'Seat', {
            fields: ['row', 'number'].map(fieldName => ({ fieldName, fieldType: 'Integer', columnName: fieldName, id: true })),
            relationships: [],
          }),
          ...creation('20200101000100', 'Order', {
            fields: [
              idField,
              { fieldName: 'code', fieldType: 'String', columnName: 'code', defaultValue: 'A' },
              { fieldName: 'note', fieldType: 'String', columnName: 'note' },
              { fieldName: 'state', fieldType: 'String', columnName: 'state' },
              { fieldName: 'size', fieldType: 'Integer', columnName: 'size' },
            ],
            relationships: [
              relationship('buyer', { columnName: 'buyer', ownerSide: true }),
              relationship('seller', { columnName: 'seller', ownerSide: true, onDelete: 'CASCADE' }),
              relationship('discount', { columnName: 'discount', ownerSide: true, otherEntityName: 'coupon' }),
            ],
          }),
        });
    });

    it('gives the fields added and removed', () => {
      const { addedFields, removedFields, previousEntity } = changesOf('Order');
      expect(names(addedFields)).toEqual(['total']);
      expect(names(removedFields)).toEqual(['note']);
      expect(previousEntity.fields).toContain(removedFields[0]);
    });

    it('gives the fields whose default value changed only', () => {
      const { addedDefaultValueFields, removedDefaultValueFields } = changesOf('Order');
      expect(names(addedDefaultValueFields)).toEqual(['state']);
      expect(names(removedDefaultValueFields)).toEqual(['code']);
    });

    it('gives the relationships added and removed, the recreated one in both', () => {
      const { addedRelationships, removedRelationships } = changesOf('Order');
      const typesOf = (relationships: { relationshipName: string; relationshipType: string }[]) =>
        relationships.map(({ relationshipName, relationshipType }) => `${relationshipName} ${relationshipType}`);
      expect(typesOf(addedRelationships)).toEqual(['buyer one-to-one', 'payer many-to-one']);
      expect(typesOf(removedRelationships)).toEqual(['buyer many-to-one', 'discount many-to-one']);
      expect(removedRelationships.map(({ relationshipFieldName }) => relationshipFieldName)).toEqual(['buyer', 'discount']);
    });

    it('gives the relationships changed in their options with their previous state', () => {
      const { optionsChangedRelationships } = changesOf('Order');
      expect(optionsChangedRelationships).toHaveLength(1);
      const [{ relationship: seller, previousRelationship }] = optionsChangedRelationships;
      expect([seller.relationshipName, seller.options?.onDelete]).toEqual(['seller', 'SET NULL']);
      expect([previousRelationship.relationshipName, previousRelationship.options?.onDelete]).toEqual(['seller', 'CASCADE']);
    });

    it('links the removed relationships to their other entity, a removed one at its previous state', () => {
      const [buyer, discount] = changesOf('Order').removedRelationships;
      expect([buyer.otherEntity.name, buyer.otherEntity.primaryKey?.name]).toEqual(['Customer', 'id']);
      expect([discount.otherEntity.name, discount.otherEntity.primaryKey?.name]).toEqual(['Coupon', 'serial']);
      expect(discount.otherEntity).toBe(getPreviousEntityOfChangelog(result.generator as Generator, changelogOf('Coupon')));
    });

    it('gives the composite primary key of a previous entity its type', () => {
      const { primaryKey } = getPreviousEntityOfChangelog(result.generator as Generator, changelogOf('Seat'))!;
      expect(primaryKey).toMatchObject({ composite: true, type: 'SeatId' });
    });

    it('leaves the changelogs as they are recorded', () => {
      const { previousEntity } = changelogOf('Order');
      expect(previousEntity).not.toHaveProperty('primaryKey');
      expect(previousEntity!.relationships[0]).not.toHaveProperty('otherEntity');
      expect(previousEntity!.fields).not.toContain(changesOf('Order').previousEntity.fields[0]);
    });

    it('gives no changes for a changelog that is not an update of this generation', () => {
      const { changelogs } = result.generator as Generator;
      const creation = changelogs.find(({ entityName, operation }) => entityName === 'Order' && operation === 'create')!;
      for (const changelog of [creation, changelogOf('Coupon')]) {
        expect(getEntityChangelogChanges(result.generator as Generator, changelog)).toBeUndefined();
      }
      expect(getPreviousEntityOfChangelog(result.generator as Generator, creation)).toBeUndefined();
      // An entity left without changelog is removed from the database, the application still having it.
      const removal = { ...changelogOf('Order'), operation: 'remove' as const };
      expect(getEntityChangelogChanges(result.generator as Generator, removal)).toBeUndefined();
    });
  });

  describe('with a relationship removed to an entity nothing tells of', () => {
    before(async () => {
      const { name: entityName, changelogDate } = order;
      const relationships = [{ relationshipName: 'buyer', otherEntityName: 'customer', relationshipType: 'many-to-one' }];
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({}, [order])
        .withYoRcConfig('objects', {
          _20200101000100_Order: { type: 'changelog', operation: 'create', entityName, changelogDate, entity: { ...order, relationships } },
        });
    });

    it('tells the changelog cannot be written', () => {
      const update = (result.generator as Generator).changelogs.find(({ operation }) => operation === 'update')!;
      expect(() => getEntityChangelogChanges(result.generator as Generator, update)).toThrow(
        'The relationship buyer of the entity Order references the entity customer, which does not exist: its changelog cannot be written.',
      );
    });
  });

  describe('with an entity removed after a changelog recorded without the underscore', () => {
    let warn: ReturnType<typeof exnode.spyOn>;

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig()
        .withYoRcConfig('objects', {
          '20200101000100_Order': {
            type: 'changelog',
            operation: 'create',
            entityName: 'Order',
            changelogDate: '20200101000100',
            entity: order,
          },
        })
        .onGenerator(generator => {
          warn = exnode.spyOn(generator.log, 'warn');
        });
    });

    it('warns its name is not a name of the JDL', () => {
      expect(warn).toHaveBeenCalledWith(
        'The objects 20200101000100_Order of the .yo-rc.json file cannot be declared in a JDL: a name of the JDL starts with a letter or an underscore',
      );
    });

    it('records the changelog removing it', () => {
      const removal = Object.values(changelogObjects()).find(object => object.operation === 'remove');
      expect(removal).toMatchObject({ type: 'changelog', entityName: 'Order' });
      expect(removal).not.toHaveProperty('entity');
    });

    it('keeps the name of a changelog recorded without the underscore', () => {
      const objects = changelogObjects();
      expect(objects['20200101000100_Order']).not.toHaveProperty('entity');
      expect(objects['20200101000100_Order']).not.toHaveProperty('name');
      expect(objects).not.toHaveProperty('_20200101000100_Order');
    });
  });

  describe('generated again without changes', () => {
    before(async () => {
      await helpers.runJHipster(generator).withJHipsterConfig({}, [order]);
      await result.create(`jhipster:${generator}`).run();
    });

    it('records no other changelog', () => {
      expect(Object.keys(changelogObjects())).toEqual(['_20200101000100_Order']);
    });
  });
});
