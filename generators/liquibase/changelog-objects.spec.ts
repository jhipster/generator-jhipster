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
import { rmSync } from 'node:fs';
import { join } from 'node:path';

import { SERVER_MAIN_RES_DIR } from '../generator-constants.ts';
import type GeneratorsByNamespace from '../types.ts';

import { runResult, skipPrettierHelpers as helpers } from '#testing';

const exceptSourceMethods = ['addLiquibaseChangelog', 'addLiquibaseIncrementalChangelog', 'addLiquibaseConstraintsChangelog'];

const exceptMockedGenerators: (keyof GeneratorsByNamespace)[] = [
  'jdl',
  'app',
  'server',
  'spring-boot',
  'jhipster:java:bootstrap',
  'jhipster:java:domain',
  'jhipster:spring-boot:data-relational',
  'jhipster:spring-boot:liquibase',
  'liquibase',
  'jhipster:liquibase:changelog-objects',
  'jhipster:liquibase:entity-changes',
  'jhipster:base-application:database-changelogs',
  'jhipster:base-application:database-fake-data',
];

const changelogDir = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog`;
const fakeDataDir = `${SERVER_MAIN_RES_DIR}config/liquibase/fake-data`;

const masterXml = `${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`;

const jdlApplication = (config = '') => `
application {
  config {
    baseName jhipster
    creationTimestamp ${new Date('2020-01-01').getTime()}
    liquibaseChangelogs objects
    skipClient true
    ${config}
  }
  entities *
}`;

const jdlCustomer = `
${jdlApplication()}
entity Customer {
  original String
}`;

const jdlCustomerWithField = `
${jdlApplication()}
entity Customer {
  original String
  foo String
}`;

const jdlCustomerAndOrder = `
${jdlApplication()}
entity Customer {
  original String
}
entity CustomerOrder {
  code String
}`;

const jdlCustomerOrderRelationship = `
${jdlCustomerAndOrder}
relationship ManyToOne {
  CustomerOrder to Customer
}`;

const jdlOrder = `
${jdlApplication()}
entity CustomerOrder {
  code String
}`;

const jdlCustomerOrderManyToMany = `
${jdlCustomerAndOrder}
relationship ManyToMany {
  Customer{order} to CustomerOrder{customer}
}`;

const runInApplication = (jdl: string) =>
  helpers
    .runJDLInApplication(jdl)
    .withMockedSource({ except: exceptSourceMethods })
    .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
    .withOptions({ creationTimestamp: '2020-01-02' });

/** Runs the jdl in the application with the entity Customer removed: its file removed, which the jdl leaves. */
const runRemovingCustomer = (jdl: string) => runInApplication(jdl).doInDir(folder => rmSync(join(folder, '.jhipster/Customer.json')));

/** The changelogs master.xml includes, in their order. */
const masterChangelogs = (): string[] =>
  [...runResult.fs.read(masterXml).matchAll(/config\/liquibase\/changelog\/(\w+)\.xml/g)].map(([, name]) => name);

/** The tables and the foreign keys the removals of entities drop, in the order of master.xml. */
const removalDrops = (): string[] =>
  masterChangelogs()
    .filter(name => name.includes('_removed_entity_'))
    .flatMap(name =>
      [
        ...runResult.fs
          .read(`${changelogDir}/${name}.xml`)
          .matchAll(/<(?:dropTable tableName|dropForeignKeyConstraint baseTableName="\w+" constraintName)="(\w+)"/g),
      ].map(([, dropped]) => dropped),
    );

/** The warnings of the last generation. */
const warnings = (): string[] =>
  (runResult.env.adapter.log as any).warn.mock.calls.map(({ arguments: [message] }: { arguments: [string] }) => message);

/** The changelog objects the .yo-rc.json file declares. */
const changelogObjects = (): Record<string, any>[] => {
  const { objects = {} } = runResult.fs.readJSON('.yo-rc.json') as { objects?: Record<string, Record<string, any>> };
  return Object.values<Record<string, any>>(objects).filter(object => object.type === 'changelog');
};

describe('generator - liquibase - changelogs from the changelog objects', () => {
  describe('when creating an entity', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
    });

    it('should record the changelog creating the entity', () => {
      expect(changelogObjects().map(({ operation, entityName }) => `${operation} ${entityName}`)).toContain('create Customer');
    });
    it('should record the files of the changelog in its object', () => {
      expect(changelogObjects()[0].liquibaseFiles).toEqual([{ changelogName: '20200101000100_added_entity_Customer', section: 'base' }]);
    });
    it('should write the changelog of the entity in master.xml', () => {
      runResult.assertFile(`${changelogDir}/20200101000100_added_entity_Customer.xml`);
      runResult.assertFileContent(masterXml, 'config/liquibase/changelog/20200101000100_added_entity_Customer.xml');
    });
    it('should write the fake data of the changelog in its own file', () => {
      runResult.assertFile(`${fakeDataDir}/20200101000100_entity_customer.csv`);
      runResult.assertFileContent(
        `${changelogDir}/20200101000100_added_entity_Customer.xml`,
        'file="../fake-data/20200101000100_entity_customer.csv"',
      );
    });
  });

  describe('when adding a field', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerWithField);
    });

    it('should record the changelog of the field', () => {
      const update = changelogObjects().find(({ operation }) => operation === 'update');
      expect(update).toMatchObject({ entityName: 'Customer', addedFields: ['foo'], changelogDate: '20200102000100' });
    });
    it('should write the changelog adding its column', () => {
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'addColumn tableName="customer"');
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'column name="foo" type="varchar(255)"');
      runResult.assertNoFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'dropColumn');
    });
    it('should not write the changelog creating the entity again', () => {
      expect(runResult.getStateSnapshot()[`${changelogDir}/20200101000100_added_entity_Customer.xml`]).toBeUndefined();
    });
    it('should write the fake data of the field in its own file', () => {
      runResult.assertFile(`${fakeDataDir}/20200102000100_entity_customer.csv`);
      runResult.assertFileContent(
        `${changelogDir}/20200102000100_updated_entity_migrate_Customer.xml`,
        'file="../fake-data/20200102000100_entity_customer.csv"',
      );
      expect(runResult.getStateSnapshot()[`${fakeDataDir}/customer.csv`]).toBeUndefined();
    });
  });

  describe('when changing an entity with a changelog date far in the future', () => {
    const jdlFutureCustomer = (jdl: string) => jdl.replace('entity Customer', '@ChangelogDate("29991231235959")\nentity Customer');

    before(async () => {
      await helpers
        .runJDL(jdlFutureCustomer(jdlCustomer))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlFutureCustomer(jdlCustomerWithField));
    });

    it('should record the changelog of the field right after it', () => {
      const update = changelogObjects().find(({ operation }) => operation === 'update');
      expect(update).toMatchObject({ entityName: 'Customer', addedFields: ['foo'], changelogDate: '30000101000059' });
    });
  });

  describe('when removing a field', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerWithField)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer);
    });

    it('should write the changelog dropping its column', () => {
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'dropColumn tableName="customer"');
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'column name="foo"');
      runResult.assertNoFileContent(`${changelogDir}/20200102000100_updated_entity_Customer.xml`, 'addColumn');
    });
  });

  describe('when adding a relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerAndOrder)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerOrderRelationship);
    });

    it('should write the changelog adding its column', () => {
      runResult.assertFileContent(
        `${changelogDir}/20200102000200_updated_entity_CustomerOrder.xml`,
        'addColumn tableName="customer_order"',
      );
      runResult.assertFileContent(
        `${changelogDir}/20200102000200_updated_entity_CustomerOrder.xml`,
        'column name="customer_id" type="bigint"',
      );
    });
    it('should write the changelog adding its foreign key', () => {
      runResult.assertFileContent(
        `${changelogDir}/20200102000200_updated_entity_constraints_CustomerOrder.xml`,
        'addForeignKeyConstraint baseColumnNames="customer_id"',
      );
    });
  });

  describe('when changing the fields and adding relationships to an entity at the same time', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerAndOrder)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(`
${jdlCustomerAndOrder.replace('code String', 'number String')}
relationship ManyToOne {
  CustomerOrder{customer required} to Customer
}
relationship ManyToMany {
  CustomerOrder{follower} to Customer
}`);
    });

    it('should write the changes of the fields and of the relationships', () => {
      const [updateFile] = masterChangelogs().filter(name => name.endsWith('_updated_entity_CustomerOrder'));
      for (const change of [
        '<column name="number" type="varchar(255)"/>',
        '<column name="code"/>',
        '<column name="customer_id" type="bigint"/>',
        '<createTable tableName="rel_customer_order__follower">',
      ]) {
        runResult.assertFileContent(`${changelogDir}/${updateFile}.xml`, change);
      }
    });
    it('should load the fake data of the fields and of the relationships', () => {
      const [migrateFile] = masterChangelogs().filter(name => name.endsWith('_updated_entity_migrate_CustomerOrder'));
      const [changelogDate] = migrateFile.split('_');
      const [header] = runResult.fs.read(`${fakeDataDir}/${changelogDate}_entity_customer_order.csv`).split('\n');
      expect(header).toBe('id;number;customer_id');
    });
    it('should include each changelog once', () => {
      const changelogs = masterChangelogs();
      expect(changelogs).toEqual([...new Set(changelogs)]);
      expect(changelogs.filter(name => name.includes('_updated_entity_'))).toHaveLength(3);
    });
  });
  describe('when removing a relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerOrderRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerAndOrder);
    });

    it('should write the changelog dropping its foreign key and its column', () => {
      const changelog = Object.keys(runResult.getStateSnapshot()).find(
        file => file.startsWith(`${changelogDir}/`) && file.endsWith('_updated_entity_CustomerOrder.xml'),
      )!;
      runResult.assertFileContent(changelog, 'dropForeignKeyConstraint baseTableName="customer_order"');
      runResult.assertFileContent(changelog, 'dropColumn tableName="customer_order"');
      runResult.assertFileContent(changelog, 'column name="customer_id"');
    });
  });

  describe('when changing the handlers of a relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerOrderRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(
        jdlCustomerOrderRelationship.replace('CustomerOrder to Customer', 'CustomerOrder to @OnDelete("CASCADE") Customer'),
      );
    });

    it('should write the changelog dropping its foreign key, without changing its column', () => {
      const changelog = `${changelogDir}/20200102000100_updated_entity_CustomerOrder.xml`;
      runResult.assertFileContent(changelog, 'dropForeignKeyConstraint baseTableName="customer_order"');
      runResult.assertNoFileContent(changelog, 'addColumn');
      runResult.assertNoFileContent(changelog, 'dropColumn');
    });
    it('should write the changelog adding its foreign key with its handlers', () => {
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_constraints_CustomerOrder.xml`, 'onDelete="CASCADE"');
    });
  });

  describe('when changing the on delete handler of a one-to-one relationship', () => {
    const constraintsFile = `${changelogDir}/20200102000100_updated_entity_constraints_Customer.xml`;

    before(async () => {
      const oneToOne = (relationship: string) => `${jdlCustomerAndOrder}\nrelationship OneToOne {\n  ${relationship}\n}`;
      await helpers
        .runJDL(oneToOne('Customer{order required} to CustomerOrder'))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(oneToOne('Customer{order required} to @OnDelete("CASCADE") CustomerOrder'));
    });

    it('should create its foreign key again and keep its unique constraint', () => {
      runResult.assertFileContent(constraintsFile, 'onDelete="CASCADE"');
      runResult.assertNoFileContent(constraintsFile, 'addUniqueConstraint');
    });
  });

  describe('when changing a many-to-many relationship', () => {
    const updateFile = `${changelogDir}/20200102000100_updated_entity_Customer.xml`;
    const runChange = async (before: string, after: string) => {
      const manyToMany = (relationship: string) => `${jdlCustomerAndOrder}\nrelationship ManyToMany {\n  ${relationship}\n}`;
      await helpers
        .runJDL(manyToMany(before))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(manyToMany(after));
    };

    for (const [change, from, to] of [
      ['adding its inverse side', 'Customer{order} to CustomerOrder', 'Customer{order} to CustomerOrder{customer}'],
      ['removing its inverse side', 'Customer{order} to CustomerOrder{customer}', 'Customer{order} to CustomerOrder'],
      ['making it required', 'Customer{order} to CustomerOrder{customer}', 'Customer{order required} to CustomerOrder{customer}'],
    ]) {
      describe(change, () => {
        before(() => runChange(from, to));

        it('should write no changelog, its join table being the same', () => {
          expect(Object.keys(runResult.getSnapshot(`**/${changelogDir}/20200102*.xml`))).toEqual([]);
        });
      });
    }

    describe('at its on delete handler', () => {
      before(() =>
        runChange('Customer{order} to CustomerOrder{customer}', 'Customer{order} to @OnDelete("CASCADE") CustomerOrder{customer}'),
      );

      it('should drop the foreign keys of the join table only', () => {
        const dropForeignKey = 'dropForeignKeyConstraint baseTableName="rel_customer__order" constraintName=';
        runResult.assertFileContent(updateFile, `${dropForeignKey}"fk_rel_customer__order__customer_id"`);
        runResult.assertFileContent(updateFile, `${dropForeignKey}"fk_rel_customer__order__order_id"`);
        runResult.assertNoFileContent(updateFile, 'dropTable');
        runResult.assertNoFileContent(updateFile, 'createTable');
      });
    });

    describe('at its name', () => {
      before(() => runChange('Customer{order} to CustomerOrder{customer}', 'Customer{purchase} to CustomerOrder{customer}'));

      it('should drop the former join table and create the new one', () => {
        runResult.assertFileContent(updateFile, 'dropTable cascadeConstraints="true" tableName="rel_customer__order"');
        runResult.assertFileContent(updateFile, 'createTable tableName="rel_customer__purchase"');
      });
    });
  });

  describe('when changing the default value of a field', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer.replace('original String', '@DefaultValue("bar") original String'));
    });

    it('should write the changelog adding its default value', () => {
      runResult.assertFileContent(
        `${changelogDir}/20200102000100_updated_entity_constraints_Customer.xml`,
        'addDefaultValue tableName="customer"',
      );
      runResult.assertFileContent(`${changelogDir}/20200102000100_updated_entity_constraints_Customer.xml`, 'defaultValue="bar"');
    });
    it('should not warn about the field, its default value migrated', () => {
      expect(warnings().filter(message => message.includes('original'))).toEqual([]);
    });
  });

  describe('when changing the type of a field', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer.replace('original String', 'original Integer'));
    });

    it('should record the changelog changing the field', () => {
      expect(changelogObjects().find(({ operation }) => operation === 'update')).toMatchObject({ changedFields: ['original'] });
    });
    it('should warn that the changelog does not migrate it', () => {
      expect(warnings().filter(message => message.includes('original'))).toEqual([
        'The fields original of the entity Customer changed: the changelog migrates their default value only, the database has to be changed by hand.',
      ]);
    });
  });

  describe('when removing an entity', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerAndOrder)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlOrder);
    });

    it('should write the changelog dropping its table', () => {
      runResult.assertFileContent(`${changelogDir}/20200102000100_removed_entity_Customer.xml`, '<dropTable tableName="customer"/>');
    });
    it('should not drop the constraints of the other tables', () => {
      runResult.assertNoFileContent(`${changelogDir}/20200102000100_removed_entity_Customer.xml`, 'cascadeConstraints');
    });
    it('should warn that the changelog deletes the data of the entity', () => {
      expect(warnings().filter(message => message.includes('removed'))).toEqual([
        'The entity Customer is removed: its changelog drops the table customer, deleting its data.',
      ]);
    });
    it('should record the file of the changelog in its object', () => {
      const removal = changelogObjects().find(({ operation }) => operation === 'remove');
      expect(removal).toMatchObject({
        entityName: 'Customer',
        liquibaseFiles: [{ changelogName: '20200102000100_removed_entity_Customer', section: 'incremental' }],
      });
    });
    it('should add the changelog to master.xml after the one creating the entity', () => {
      const master = runResult.fs.read(masterXml);
      expect(master.indexOf('20200102000100_removed_entity_Customer.xml')).toBeGreaterThan(
        master.indexOf('20200101000100_added_entity_Customer.xml'),
      );
    });
  });

  describe('when removing an entity another entity has a relationship to', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerOrderRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlOrder);
    });

    it('should write the changelog dropping the foreign key of the other entity first', () => {
      const changelog = `${changelogDir}/20200102000100_updated_entity_CustomerOrder.xml`;
      runResult.assertFileContent(changelog, 'dropForeignKeyConstraint baseTableName="customer_order"');
      runResult.assertFileContent(changelog, 'column name="customer_id"');
    });
    it('should write the changelog dropping its table after it', () => {
      runResult.assertFileContent(`${changelogDir}/20200102000200_removed_entity_Customer.xml`, 'tableName="customer"');
    });
    it('should add the changelog dropping its table to master.xml after the one dropping the foreign key', () => {
      const changelogs = masterChangelogs();
      expect(changelogs.indexOf('20200102000200_removed_entity_Customer')).toBeGreaterThan(
        changelogs.indexOf('20200102000100_updated_entity_CustomerOrder'),
      );
      expect(changelogs.indexOf('20200102000100_updated_entity_CustomerOrder')).toBeGreaterThan(-1);
    });
  });

  describe('when removing an entity owning a join table', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerOrderManyToMany)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlOrder);
    });

    it('should write the changelog dropping its join table, then its table', () => {
      const changelogFile = Object.keys(runResult.getStateSnapshot()).find(
        file => file.startsWith(`${changelogDir}/`) && file.endsWith('_removed_entity_Customer.xml'),
      )!;
      const changelog = runResult.getSnapshot()[changelogFile].contents!;
      const joinTable = changelog.indexOf('<dropTable tableName="rel_customer__order"/>');
      expect(joinTable).toBeGreaterThan(-1);
      expect(changelog.indexOf('<dropTable tableName="customer"/>')).toBeGreaterThan(joinTable);
    });
  });

  describe('when removing together entities related to each other', () => {
    for (const [title, relationships, drops] of [
      [
        'with a relationship to an entity removed before',
        'relationship ManyToOne { CustomerOrder to Customer }',
        ['fk_customer_order__customer_id', 'customer', 'customer_order'],
      ],
      [
        'with a relationship to an entity removed after',
        'relationship ManyToOne { Customer{order} to CustomerOrder }',
        ['customer', 'customer_order'],
      ],
      [
        'with relationships in both directions',
        'relationship ManyToOne { CustomerOrder to Customer, Customer{lastOrder} to CustomerOrder }',
        ['fk_customer_order__customer_id', 'customer', 'customer_order'],
      ],
      [
        'with a join table to an entity removed before',
        'relationship ManyToMany { CustomerOrder{customer} to Customer{order} }',
        ['fk_rel_customer_order__customer__customer_id', 'customer', 'rel_customer_order__customer', 'customer_order'],
      ],
    ] as const) {
      describe(title, () => {
        before(async () => {
          await helpers
            .runJDL(`${jdlCustomerAndOrder}\n${relationships}`)
            .withMockedSource({ except: exceptSourceMethods })
            .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
          await runRemovingCustomer(jdlApplication()).doInDir(folder => rmSync(join(folder, '.jhipster/CustomerOrder.json')));
        });

        it('should drop the foreign keys to a table before the table', () => {
          expect(removalDrops()).toEqual(drops);
        });
      });
    }
  });

  describe('when regenerating after removing an entity', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerAndOrder)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlOrder);
      await runInApplication(jdlOrder).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should not write the changelog dropping its table again', () => {
      expect(
        Object.keys(runResult.getStateSnapshot()).filter(file => file.startsWith(`${changelogDir}/`) && file.includes('_removed_entity_')),
      ).toEqual([]);
    });
    it('should keep the changelogs of the entity in master.xml', () => {
      runResult.assertFileContent(masterXml, 'config/liquibase/changelog/20200101000100_added_entity_Customer.xml');
      runResult.assertFileContent(masterXml, 'config/liquibase/changelog/20200102000100_removed_entity_Customer.xml');
    });
  });

  describe('when creating again an entity removed', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomerAndOrder)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlOrder);
      await runInApplication(jdlCustomerAndOrder).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should add the changelog creating it again to master.xml after the one dropping its table', () => {
      expect(masterChangelogs().filter(name => name.endsWith('_entity_Customer'))).toEqual([
        '20200101000100_added_entity_Customer',
        '20200102000100_removed_entity_Customer',
        '20200103000100_added_entity_Customer',
      ]);
    });
  });

  describe('when adding a relationship to an entity created again at the same time', () => {
    // Declared before the entity created again, as the entities are listed.
    const jdlAccount = `
${jdlApplication()}
entity Account {
  code String
}`;
    const jdlAccountAndCustomer = `
${jdlAccount}
entity Customer {
  original String
}`;

    before(async () => {
      await helpers
        .runJDL(jdlAccountAndCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runRemovingCustomer(jdlAccount);
      await runInApplication(`
${jdlAccountAndCustomer}
relationship ManyToOne {
  Account to Customer
}`).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should create the entity before the changelogs referencing it', () => {
      expect(masterChangelogs().filter(name => name.startsWith('20200103'))).toEqual([
        '20200103000100_added_entity_Customer',
        '20200103000200_updated_entity_Account',
        '20200103000200_updated_entity_migrate_Account',
        '20200103000200_updated_entity_constraints_Account',
      ]);
    });
  });
  describe('when regenerating without changes', () => {
    const addedEntity = `${changelogDir}/20200101000100_added_entity_Customer.xml`;
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      // The changelog creating the entity as the project has it, changed since it was written.
      await runInApplication(jdlCustomer).onGenerator(generator => {
        generator.writeDestination(addedEntity, `${generator.readDestination(addedEntity)}<!-- applied -->\n`);
      });
    });

    it('should keep the changelog creating the entity as the project has it', () => {
      runResult.assertFileContent(addedEntity, '<!-- applied -->');
    });
    it('should write it back as a file written once', () => {
      expect(runResult.memFs.get(runResult.generator.destinationPath(addedEntity)).editorMetadata).toMatchObject({ writeOnce: true });
    });
    it('should keep the changelog creating the entity in master.xml', () => {
      expect(masterChangelogs().filter(name => name.endsWith('_entity_Customer'))).toEqual(['20200101000100_added_entity_Customer']);
    });
  });

  describe('when regenerating without the changelog creating the entity, no changelog following it', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer).onGenerator(generator => {
        generator.deleteDestination(`${changelogDir}/20200101000100_added_entity_Customer.xml`);
      });
    });

    it('should write it again from the entity', () => {
      runResult.assertFileContent(`${changelogDir}/20200101000100_added_entity_Customer.xml`, 'column name="original" type="varchar(255)"');
    });
  });

  describe('when creating again two entities, the first one with a relationship to the second one', () => {
    const jdlOther = `
${jdlApplication()}
entity Account`;
    const jdlCreatedAgain = `
${jdlOther}
entity CustomerOrder
entity Customer
relationship ManyToOne {
  CustomerOrder to Customer
}`;
    const expectedChangelogs = [
      '20200103000100_added_entity_CustomerOrder',
      '20200103000200_added_entity_Customer',
      '20200103000100_added_entity_constraints_CustomerOrder',
    ];
    const lastChangelogs = () => masterChangelogs().slice(-expectedChangelogs.length);

    before(async () => {
      await helpers
        .runJDL(jdlCreatedAgain)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlOther).doInDir(folder => {
        for (const entityName of ['Customer', 'CustomerOrder']) {
          rmSync(join(folder, `.jhipster/${entityName}.json`));
        }
      });
      await runInApplication(jdlCreatedAgain).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should include the constraints after both tables', () => {
      expect(lastChangelogs()).toEqual(expectedChangelogs);
    });
    it('should keep the order when regenerating', async () => {
      await runInApplication(jdlCreatedAgain).withOptions({ creationTimestamp: '2020-01-04' });
      expect(lastChangelogs()).toEqual(expectedChangelogs);
    });
  });
  describe('when regenerating without the changelog of an update', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerWithField);
      await runInApplication(jdlCustomerWithField)
        .withOptions({ creationTimestamp: '2020-01-03' })
        .onGenerator(generator => {
          generator.deleteDestination(`${changelogDir}/20200102000100_updated_entity_Customer.xml`);
        });
    });

    it('should not write it again', () => {
      runResult.assertNoFile(`${changelogDir}/20200102000100_updated_entity_Customer.xml`);
    });
    it('should warn that it is missing', () => {
      expect(warnings().filter(message => message.includes('missing'))).toEqual([
        'The files 20200102000100_updated_entity_Customer of the changelog _20200102000100_Customer are missing and cannot be written again: master.xml includes them, the database has to be changed by hand.',
      ]);
    });
    it('should keep it in master.xml', () => {
      expect(masterChangelogs()).toContain('20200102000100_updated_entity_Customer');
    });
  });

  describe('when regenerating a changelog whose recorded files differ from the ones it writes', () => {
    const recorded = [
      { changelogName: '20200101000100_added_entity_Customer', section: 'incremental' },
      { changelogName: '20200101000100_kept_Customer', section: 'incremental' },
    ];
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer).onGenerator(generator => {
        generator.fs.extendJSON(generator.destinationPath('.yo-rc.json'), {
          objects: { _20200101000100_Customer: { liquibaseFiles: recorded } },
        });
      });
    });

    it('should keep the files recorded', () => {
      expect(changelogObjects()).toMatchObject([{ liquibaseFiles: recorded }]);
    });
  });

  describe('when master.xml is written again, without incremental changelogs', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerWithField);
      await runInApplication(jdlCustomerWithField).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should not write the changelog of the field again', () => {
      expect(
        Object.keys(runResult.getStateSnapshot()).filter(file => file.startsWith(`${changelogDir}/`) && file.includes('_updated_entity_')),
      ).toEqual([]);
    });
    it('should add every changelog its objects record to master.xml', () => {
      runResult.assertFileContent(masterXml, 'config/liquibase/changelog/20200101000100_added_entity_Customer.xml');
      runResult.assertFileContent(masterXml, 'config/liquibase/changelog/20200102000100_updated_entity_Customer.xml');
    });
  });

  describe('when changing an entity again, without incremental changelogs', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomerWithField);
      await runInApplication(jdlCustomer).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should keep the changelogs recorded before in master.xml, before the one of this generation', () => {
      expect(masterChangelogs().filter(name => name.endsWith('_entity_Customer'))).toEqual([
        '20200101000100_added_entity_Customer',
        '20200102000100_updated_entity_Customer',
        '20200103000100_updated_entity_Customer',
      ]);
    });
  });

  describe('when regenerating without the changelog creating an entity whose former updates its object records', () => {
    before(async () => {
      const entityFiles = (jdl: string) => jdl.replace('liquibaseChangelogs objects', 'incrementalChangelog true');
      await helpers
        .runJDL(entityFiles(jdlCustomer))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(entityFiles(jdlCustomerWithField));
      await runInApplication(jdlCustomerWithField).withOptions({ creationTimestamp: '2020-01-03' });
      await runInApplication(jdlCustomerWithField)
        .withOptions({ creationTimestamp: '2020-01-04' })
        .onGenerator(generator => {
          generator.deleteDestination(`${changelogDir}/20200101000100_added_entity_Customer.xml`);
        });
    });

    it('should not write it again, the entity having changed since', () => {
      runResult.assertNoFile(`${changelogDir}/20200101000100_added_entity_Customer.xml`);
    });
    it('should warn that it is missing', () => {
      expect(warnings().filter(message => message.includes('missing'))).toEqual([
        'The files 20200101000100_added_entity_Customer of the changelog _20200101000100_Customer are missing and cannot be written again: master.xml includes them, the database has to be changed by hand.',
      ]);
    });
  });

  describe('when an application whose master.xml does not have the creation of its entities switches to the changelog objects', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer.replace('liquibaseChangelogs objects', 'incrementalChangelog true'))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      // The entity files kept, the changelogs and master.xml gone.
      await runInApplication(jdlCustomer).onGenerator(generator => {
        generator.deleteDestination(`${changelogDir}/**`);
        generator.deleteDestination(masterXml);
      });
    });

    it('should write the changelog creating the entity, master.xml not having it', () => {
      runResult.assertFileContent(`${changelogDir}/20200101000100_added_entity_Customer.xml`, 'column name="original" type="varchar(255)"');
    });
    it('should record the files of the changelog in its object', () => {
      expect(changelogObjects()).toMatchObject([
        { operation: 'create', liquibaseFiles: [{ changelogName: '20200101000100_added_entity_Customer', section: 'incremental' }] },
      ]);
    });
    it('should add the changelog to master.xml', () => {
      expect(masterChangelogs()).toContain('20200101000100_added_entity_Customer');
    });
  });

  describe('when an application of incremental changelogs from the entity files switches to the changelog objects', () => {
    before(async () => {
      await helpers
        .runJDL(jdlCustomer.replace('liquibaseChangelogs objects', 'incrementalChangelog true'))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(jdlCustomer);
      await runInApplication(jdlCustomerWithField).withOptions({ creationTimestamp: '2020-01-03' });
    });

    it('should record the changelog creating the entity as an existing one', () => {
      expect(changelogObjects().map(({ operation, entityName }) => `${operation} ${entityName}`)).toEqual([
        'create Customer',
        'update Customer',
      ]);
    });
    it('should write the changelog of the field added after the switch', () => {
      runResult.assertFileContent(`${changelogDir}/20200103000100_updated_entity_Customer.xml`, 'column name="foo" type="varchar(255)"');
    });
    it('should not write the changelog creating the entity again', () => {
      expect(
        Object.keys(runResult.getStateSnapshot()).filter(file => file.startsWith(`${changelogDir}/`) && file.includes('_added_entity_')),
      ).toEqual([]);
    });
  });

  describe('when an application with an update of incremental changelogs from the entity files switches to the changelog objects', () => {
    before(async () => {
      const entityFiles = (jdl: string) => jdl.replace('liquibaseChangelogs objects', 'incrementalChangelog true');
      await helpers
        .runJDL(entityFiles(jdlCustomer))
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await runInApplication(entityFiles(jdlCustomerWithField));
      // master.xml written again, from the changelog objects.
      await runInApplication(
        jdlCustomerWithField.replace('liquibaseChangelogs objects', 'liquibaseChangelogs objects\n    incrementalChangelog false'),
      ).withOptions({
        creationTimestamp: '2020-01-03',
      });
    });

    it('should write no changelog', () => {
      expect(
        Object.keys(runResult.getStateSnapshot()).filter(file => file.startsWith(`${changelogDir}/`) && file.includes('_entity_')),
      ).toEqual([]);
    });
    it('should record the files of the creation, then the ones of the former update, in the changelog creating the entity', () => {
      expect(changelogObjects()).toMatchObject([
        {
          operation: 'create',
          entityName: 'Customer',
          liquibaseFiles: [
            { changelogName: '20200101000100_added_entity_Customer', section: 'incremental' },
            { changelogName: '20200102000100_updated_entity_Customer', section: 'incremental' },
            { changelogName: '20200102000100_updated_entity_migrate_Customer', section: 'incremental' },
          ],
        },
      ]);
    });
    it('should keep the changelogs of the entity in master.xml, in their order', () => {
      expect(masterChangelogs().filter(name => name.endsWith('_entity_Customer') || name.endsWith('_Customer'))).toEqual([
        '20200101000100_added_entity_Customer',
        '20200102000100_updated_entity_Customer',
        '20200102000100_updated_entity_migrate_Customer',
      ]);
    });
  });
});
