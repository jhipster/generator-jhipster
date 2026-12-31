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
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { SERVER_MAIN_RES_DIR } from '../generator-constants.ts';
import type GeneratorsByNamespace from '../types.ts';

import { runResult, skipPrettierHelpers as helpers } from '#testing';

const exceptSourceMethods = ['addLiquibaseChangelog', 'addLiquibaseIncrementalChangelog', 'addLiquibaseConstraintsChangelog'];

const incrementalFiles = [
  `${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`,
  `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/00000000000000_initial_schema.xml`,
];

const baseName = 'JhipsterApp';

const jdlApplication = `
application {
    config {
      baseName ${baseName}
      creationTimestamp ${new Date('2020-01-01').getTime()}
      incrementalChangelog true
      skipClient true
    }
    entities *
}`;

const jdlApplicationWithEntities = `
${jdlApplication}
entity One {
    @Id oneId Long
    original String
}
entity Another {
    @Id anotherId Long
    original String
}`;

const jdlApplicationWithChangedEntitiesAndRelationship = `
${jdlApplication}
entity One {
  @Id oneId Long
  original String
  newFieldOfOne Boolean
}
entity Another {
  @Id anotherId Long
  originalChanged String
}
relationship ManyToOne {
  Another to One,
}
`;

const jdlApplicationWithRelationshipToUser = `
${jdlApplicationWithEntities}
relationship ManyToOne {
    One{user(login)} to User with builtInEntity
}
`;

const jdlApplicationWithMapstructExpression = `
${jdlApplication}
entity MapstructExpressionTest {
  name String
  @MapstructExpression("java(s.getName())")
  value String
}
dto MapstructExpressionTest with mapstruct
`;

const jdlApplicationEntityWithByteTypes = `
${jdlApplication}
entity Smarty {
  name String required unique minlength(2) maxlength(10)
  price Float required min(0)
  description TextBlob required
  picture ImageBlob required
  specification Blob
  category ProductCategory
  inventory Integer required min(0)
}
enum ProductCategory {
  Laptop, Desktop, Phone, Tablet, Accessory
}`;

const jdlApplicationEntityWithoutByteTypes = `
${jdlApplication}
entity Smarty {
  name String
  age Integer
  height Long
  income BigDecimal
  expense Double
  savings Float
  category ProductCategory
  happy Boolean
  dob LocalDate
  exactTime ZonedDateTime
  travelTime Duration
  moment Instant
}
enum ProductCategory {
  Laptop, Desktop, Phone, Tablet, Accessory
}`;

const jdlApplicationWithEntitiesAndRelationship = `
${jdlApplicationWithEntities}
relationship OneToOne {
One to Another,
}`;

const jdlApplicationWithEntitiesAndRelationshipsWithOnHandlers = `
${jdlApplicationWithEntities}
relationship ManyToOne {
One to @OnDelete("CASCADE") @OnUpdate("SET NULL") Another,
}`;

const jdlApplicationWithEntitiesAndRelationshipsWithChangedOnHandlers = `
${jdlApplicationWithEntities}
relationship ManyToOne {
One to @OnDelete("SET NULL") @OnUpdate("CASCADE") Another,
}`;

const jdlApplicationWithEntitiesAndRelationshipsWithChangedOnHandlersAndChangedNaming = `
${jdlApplicationWithEntities}
relationship ManyToOne {
One{anotherEnt} to @OnDelete("SET NULL") @OnUpdate("CASCADE") Another,
}`;

const jdlApplicationWithEntitiesWithDefaultValues = `
${jdlApplication}
entity One {
  @Id uuid UUID
  @defaultValue(true)
  active Boolean
  @defaultValue(42)
  someLong Long
  someDate Instant
}

entity Two {
  @defaultValue("some-default-string-value")
  comment String
  @defaultValueComputed("NOW(6)")
  computedDate Instant
}
`;

const jdlApplicationWithEntitiesWithChangedDefaultValuesAndNewRelationship = `
${jdlApplication}
entity One {
  @Id uuid UUID
  @defaultValue(true)
  active Boolean
  @defaultValue(69)
  someLong Long
  @defaultValueComputed("NOW(6)")
  someDate Instant
  @defaultValue(true)
  anotherBoolean Boolean
}

entity Two {
  @defaultValue("some-default-string-value")
  commentNew String
  computedDate Instant
}

relationship ManyToOne {
  Two to One
}
`;

const jdlApplicationWithEntitiesAndAddedNewMnyToManyRelationship = `
${jdlApplicationWithEntities}
relationship ManyToMany {
  One to Another
}`;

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
  'jhipster:liquibase:entity-changes',
  'jhipster:base-application:database-fake-data',
];

/** Generates the application of a JDL, then the one of its change with changelogs of 2020-01-02. */
const runJdlChange = async (before: string, after: string) => {
  await helpers
    .runJDL(before)
    .withMockedSource({ except: exceptSourceMethods })
    .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
  await helpers
    .runJDLInApplication(after)
    .withMockedSource({ except: exceptSourceMethods })
    .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
    .withOptions({ creationTimestamp: '2020-01-02' });
};

describe('generator - app - --incremental-changelog', () => {
  describe('when creating a new application', () => {
    before(async () => {
      await helpers
        .runJHipster('server')
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when incremental liquibase files exists', () => {
    describe('with default options', () => {
      before(async () => {
        await helpers
          .runJHipster('server')
          .withJHipsterConfig({ incrementalChangelog: true })
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
          .withFiles(Object.fromEntries(incrementalFiles.map(filePath => [filePath, basename(filePath)])));
      });

      it('should create application', () => {
        runResult.assertFile(['.yo-rc.json']);
      });

      it('should not override existing incremental files', () => {
        incrementalFiles.forEach(filePath => {
          runResult.assertFileContent(filePath, basename(filePath));
        });
      });

      it('should match snapshot', () => {
        expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
      });
    });

    describe('with --recreate-initial-changelog', () => {
      before(async () => {
        await helpers
          .runJHipster('server')
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
          .withJHipsterConfig({ incrementalChangelog: true })
          .withOptions({ recreateInitialChangelog: true })
          .withFiles(Object.fromEntries(incrementalFiles.map(filePath => [filePath, basename(filePath)])));
      });

      it('should create application', () => {
        runResult.assertFile(['.yo-rc.json']);
      });

      it('should override existing incremental files', () => {
        incrementalFiles.forEach(filePath => {
          runResult.assertNoFileContent(filePath, filePath);
        });
      });

      it('should match snapshot', () => {
        expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
      });
    });
  });

  describe('regenerating the application', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithRelationshipToUser)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await helpers.runJHipsterInApplication('jhipster:jdl').withOptions({
        inline: jdlApplicationWithRelationshipToUser,
        creationTimestamp: '2020-01-02',
      });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000200_entity_another.csv`,
      ]);
    });
    it('should not create the entity update changelog', () => {
      runResult.assertNoFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_constraints_Another.xml`,
      ]);
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when adding a field without constraints', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
    foo String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'Customer.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_Customer.xml`]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_customer.csv`]);
    });
    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'addColumn tableName="customer"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'column name="foo" type="varchar(255)"',
      );
      runResult.assertNoFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'dropColumn',
      );
    });
    it('should not create the entity constraint update changelog', () => {
      runResult.assertNoFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_Customer.xml`]);
    });
    it('should not warn about the primary key', () => {
      const warnings = (runResult.env.adapter.log as any).warn.mock.calls
        .map(({ arguments: [message] }: { arguments: [string] }) => message)
        .filter((message: string) => message.includes('primary key'));
      expect(warnings).toEqual([]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  for (const { prodDatabaseType, existingRowsColumns, newTableColumns } of [
    {
      prodDatabaseType: 'postgresql',
      existingRowsColumns: ['required_field', 'unique_with_default_value'],
      newTableColumns: ['optional_field', 'status', 'visits', 'unique_field'],
    },
    {
      // It accepts a single row without a value in a unique column.
      prodDatabaseType: 'mssql',
      existingRowsColumns: ['required_field', 'unique_with_default_value', 'unique_field'],
      newTableColumns: ['optional_field', 'status', 'visits'],
    },
  ]) {
    describe(`when adding fields the existing rows can be without with ${prodDatabaseType}`, () => {
      const application = jdlApplication.replace(
        'incrementalChangelog',
        `prodDatabaseType ${prodDatabaseType}\n      incrementalChangelog`,
      );
      const changelogFolder = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/`;
      const changedFields = `
  optionalField String
  requiredField String required
  @DefaultValue("NEW") status String required
  @DefaultValue("3") visits Integer
  @DefaultValue("NEW") uniqueWithDefaultValue String unique
  uniqueField String unique
  photo ImageBlob
  requiredText TextBlob required`;
      const changeCustomer = (fields: string, creationTimestamp: string) =>
        helpers
          .runJDLInApplication(`${application}\nentity Customer {\n  original String${fields}\n}`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
          .withOptions({ creationTimestamp });
      const readFile = (file: string) => Object.values(runResult.getSnapshot(`**/${file}`))[0].contents!;
      /** The columns a changeset loads from the CSV, the ones it skips and the ones it loads from a file. */
      const loadedColumns = (changeSetId: string) => {
        const [, changeSet] = readFile(`${changelogFolder}20200102000100_updated_entity_migrate_Customer.xml`).split(`id="${changeSetId}"`);
        const columns = [...changeSet.split('</changeSet>')[0].matchAll(/<column name="(\w+)" type="(\w+)"/g)];
        return {
          loaded: columns.filter(([, , type]) => type !== 'skip').map(([, name]) => name),
          skipped: columns
            .filter(([, , type]) => type === 'skip')
            .map(([, name]) => name)
            .toSorted(),
          files: [...changeSet.split('</changeSet>')[0].matchAll(/<column name="(\w+)" (value\w+File="[^"]+")/g)].map(([, name, file]) => [
            name,
            file,
          ]),
        };
      };
      const includedChangelogs = () =>
        [
          ...readFile(`${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`).matchAll(
            /<include file="config\/liquibase\/changelog\/(\w+)\.xml"/g,
          ),
        ].map(([, name]) => name);

      before(async () => {
        await helpers
          .runJDL(`${application}\nentity Customer {\n  original String\n}`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
        await changeCustomer(changedFields, '2020-01-02');
      });

      it('should load in every row only the values its columns need', () => {
        expect(loadedColumns('20200102000100-columns-faker')).toEqual({
          loaded: ['id', ...existingRowsColumns],
          skipped: ['required_text', ...newTableColumns, 'photo', 'photo_content_type'].toSorted(),
          files: [['required_text', 'valueClobFile="../fake-data/blob/hipster.txt"']],
        });
      });

      it('should load the other ones in a table created by the same run', () => {
        expect(loadedColumns('20200102000100-optional-columns-faker')).toEqual({
          loaded: ['id', ...newTableColumns, 'photo_content_type'],
          skipped: ['photo', ...existingRowsColumns, 'required_text'].toSorted(),
          files: [['photo', 'valueBlobFile="../fake-data/blob/hipster.png"']],
        });
      });

      it('should give the existing rows the default value where the database does not', () => {
        const givenValues = [...readFile(`${changelogFolder}20200102000100_updated_entity_Customer.xml`).matchAll(/ (value\w*="\w+")/g)];
        expect(givenValues.map(([, value]) => value)).toEqual(
          prodDatabaseType === 'mssql' ? ['value="NEW"', 'valueNumeric="3"', 'value="NEW"'] : [],
        );
      });

      it('should start each run by the changelog the condition asks for, included once', async () => {
        runResult.assertFile(`${changelogFolder}00000000000000_run_start.xml`);
        expect(includedChangelogs()[0]).toBe('00000000000000_run_start');

        await changeCustomer(`${changedFields}\n  another String`, '2020-01-03');
        expect(includedChangelogs().filter(name => name === '00000000000000_run_start')).toHaveLength(1);
        expect(includedChangelogs()[0]).toBe('00000000000000_run_start');
      });
    });
  }

  describe('when changing the primary key', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    @id code String
    original String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should warn that the incremental changelog does not migrate it, once', () => {
      const warnings = (runResult.env.adapter.log as any).warn.mock.calls
        .map(({ arguments: [message] }: { arguments: [string] }) => message)
        .filter((message: string) => message.includes('primary key'));
      expect(warnings).toEqual([
        'The primary key of the entity Customer changed: the incremental changelog does not migrate it, the database has to be changed by hand.',
      ]);
    });
  });

  for (const { change, before: previous, after } of [
    { change: 'making a field the primary key', before: 'code String', after: '@Id code String' },
    { change: 'making the primary key a field', before: '@Id code String', after: 'code String' },
    {
      change: 'making another field than the one named id the primary key',
      before: 'id UUID\n  code String',
      after: 'id UUID\n  @Id code String',
    },
  ]) {
    describe(`when ${change}`, () => {
      before(async () => {
        await helpers
          .runJDL(`${jdlApplication}\nentity Customer {\n  ${previous}\n}`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

        await helpers
          .runJDLInApplication(`${jdlApplication}\nentity Customer {\n  ${after}\n}`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
          .withOptions({ creationTimestamp: '2020-01-02' });
      });

      it('should not write an update changelog adding or dropping a column the table has', () => {
        expect(Object.keys(runResult.getSnapshot('**/changelog/*_updated_entity_*'))).toEqual([]);
      });
    });
  }
  for (const idField of ['id UUID', '@AutoGenerate(false) id UUID']) {
    describe(`when changing another entity than the one with the field ${idField}`, () => {
      const entityWithId = `
${jdlApplication}
entity Visit {
  ${idField}
  note String
}
`;
      before(async () => {
        await helpers
          .runJDL(`${entityWithId}entity Other`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

        await helpers
          .runJDLInApplication(`${entityWithId}entity Other {\n  added String\n}`)
          .withMockedSource({ except: exceptSourceMethods })
          .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
          .withOptions({ creationTimestamp: '2020-01-02' });
      });

      it('should only write the update changelog of the entity changed', () => {
        const changelogs = Object.keys(runResult.getSnapshot('**/changelog/*_updated_entity_*')).map(file => basename(file));
        expect(changelogs).toEqual(['20200102000100_updated_entity_Other.xml', '20200102000100_updated_entity_migrate_Other.xml']);
      });
    });
  }

  describe('when regenerating without incremental changelog the entities created incrementally', () => {
    const entities = `
entity Customer {
    original String
}
entity Purchase {
    total Integer
}
relationship ManyToOne {
    Purchase to Customer
}
`;
    before(async () => {
      await helpers.runJDL(`${jdlApplication}${entities}`);
      await helpers
        .runJDLInApplication(`${jdlApplication.replace('incrementalChangelog true', 'incrementalChangelog false')}${entities}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
    });

    it('should keep their incrementalChangelogDate', () => {
      runResult.assertJsonFileContent('.jhipster/Customer.json', { annotations: { incrementalChangelogDate: '20200101000100' } });
      runResult.assertNoFileContent('.jhipster/Customer.json', '"changelogDate"');
    });
    it('should keep their changelogs in the incremental section', () => {
      const masterXml = runResult.fs.read(`${runResult.cwd}/${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`);
      const incrementalSection = masterXml.split('jhipster-needle-liquibase-add-constraints-changelog')[1];
      expect(incrementalSection).toContain('_added_entity_Customer.xml');
      expect(incrementalSection).toContain('_added_entity_constraints_Purchase.xml');
    });
    it('should load the fake data file it writes', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/customer.csv`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_Customer.xml`,
        'file="../fake-data/customer.csv"',
      );
    });
  });

  describe('when an entity created incrementally has a changelogDate', () => {
    const entities = `
entity Customer {
    original String
}
`;
    before(async () => {
      await helpers.runJDL(`${jdlApplication}${entities}`);
      await helpers
        .runJDLInApplication(`${jdlApplication}${entities}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .doInDir(cwd => {
          // Generated by a version without incrementalChangelogDate.
          const entityFile = join(cwd, '.jhipster/Customer.json');
          writeFileSync(entityFile, readFileSync(entityFile).toString().replace('incrementalChangelogDate', 'changelogDate'));
          const yoRcFile = join(cwd, '.yo-rc.json');
          const yoRc = JSON.parse(readFileSync(yoRcFile).toString());
          writeFileSync(
            yoRcFile,
            JSON.stringify({ ...yoRc, 'generator-jhipster': { ...yoRc['generator-jhipster'], jhipsterVersion: '9.5.0' } }),
          );
        });
    });

    it('should take its incrementalChangelogDate from the incremental section of master.xml', () => {
      runResult.assertJsonFileContent('.jhipster/Customer.json', { annotations: { incrementalChangelogDate: '20200101000100' } });
      runResult.assertNoFileContent('.jhipster/Customer.json', '"changelogDate"');
    });
  });

  describe('when adding a field to an entity of a 9.5.0 application with a back reference named after the entity', () => {
    const entities = (relationship: string, invoiceFields = '') => `
entity Member {
    name String
}
entity Invoice {
    total Integer${invoiceFields}
}
relationship OneToMany {
    ${relationship}
}
`;
    before(async () => {
      // The relationship named as 9.5.0 named it, `member`, which a relationship without name gets in this version only for an older application.
      await helpers
        .runJDL(`${jdlApplication}${entities('Member{publishedInvoices} to Invoice{member}')}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await helpers
        .runJDLInApplication(`${jdlApplication}${entities('Member{publishedInvoices} to Invoice', '\n    note String')}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({ creationTimestamp: '2020-01-02' })
        .doInDir(cwd => {
          // The entity files as 9.5.0 wrote them for the unidirectional relationship: no name on the relationship, no back reference.
          const memberFile = join(cwd, '.jhipster/Member.json');
          const member = JSON.parse(readFileSync(memberFile).toString());
          for (const relationship of member.relationships) {
            delete relationship.otherEntityRelationshipName;
          }
          writeFileSync(memberFile, JSON.stringify(member));
          const invoiceFile = join(cwd, '.jhipster/Invoice.json');
          writeFileSync(invoiceFile, JSON.stringify({ ...JSON.parse(readFileSync(invoiceFile).toString()), relationships: [] }));
          const yoRcFile = join(cwd, '.yo-rc.json');
          const yoRc = JSON.parse(readFileSync(yoRcFile).toString());
          writeFileSync(
            yoRcFile,
            JSON.stringify({ ...yoRc, 'generator-jhipster': { ...yoRc['generator-jhipster'], jhipsterVersion: '9.5.0' } }),
          );
        });
    });

    it('should save the name of the back reference', () => {
      runResult.assertJsonFileContent('.jhipster/Member.json', {
        relationships: [{ relationshipName: 'publishedInvoices', options: { backReferenceName: 'member' } }],
      });
    });
    it('should only add the column of the field', () => {
      const changelogs = Object.keys(runResult.getSnapshot('**/config/liquibase/changelog/20200102*_Invoice.xml'));
      // No changelog of constraints: the foreign key of the back reference stays.
      expect(changelogs.map(file => basename(file))).toEqual([
        '20200102000100_updated_entity_Invoice.xml',
        '20200102000100_updated_entity_migrate_Invoice.xml',
      ]);
      const changelog = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Invoice.xml`;
      runResult.assertFileContent(changelog, 'column name="note"');
      runResult.assertNoFileContent(changelog, 'dropColumn');
      runResult.assertNoFileContent(changelog, 'member_as_published_invoices_id');
    });
  });

  describe('when renaming a TextBlob field while upgrading a 9.4.0 application on PostgreSQL', () => {
    const application = jdlApplication.replace('incrementalChangelog true', 'incrementalChangelog true\n      prodDatabaseType postgresql');
    before(async () => {
      await helpers
        .runJDL(`${application}\nentity Post {\n    content TextBlob\n}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
      await helpers
        .runJDLInApplication(`${application}\nentity Post {\n    body TextBlob\n}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({ creationTimestamp: '2020-01-02' })
        .doInDir(cwd => {
          const yoRcFile = join(cwd, '.yo-rc.json');
          const yoRc = JSON.parse(readFileSync(yoRcFile).toString());
          writeFileSync(
            yoRcFile,
            JSON.stringify({ ...yoRc, 'generator-jhipster': { ...yoRc['generator-jhipster'], jhipsterVersion: '9.4.0' } }),
          );
        });
    });

    it('should move the large objects after the column is renamed', () => {
      const masterXml = runResult.fs.read(`${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`);
      const updated = masterXml.indexOf('_updated_entity_Post.xml');
      const migrated = masterXml.indexOf('_migrated_text_blob_large_objects_Post.xml');
      expect(updated).toBeGreaterThan(-1);
      expect(migrated).toBeGreaterThan(updated);
    });
  });

  describe('when adding fields in two reproducible runs', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
    foo String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
    foo String
    bar String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
    });

    it('should keep the changelog of the first run', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_updated_entity_Customer.xml`,
        'column name="foo" type="varchar(255)"',
      );
    });
    it('should create the changelog of the second run after the last one', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000300_updated_entity_Customer.xml`,
        'column name="bar" type="varchar(255)"',
      );
    });
  });

  describe('when regenerating an entity with a MapStruct expression', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithMapstructExpression)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithMapstructExpression)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should not create an entity update changelog', () => {
      runResult.assertNoFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_MapstructExpressionTest.xml`,
      ]);
    });

    it('should not persist the derived transient property', () => {
      runResult.assertNoFileContent(join('.jhipster', 'MapstructExpressionTest.json'), '"transient"');
    });
  });

  describe('when adding a field with constraints', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
  original String
  foo String required
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'Customer.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_Customer.xml`]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_customer.csv`]);
    });
    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'addColumn tableName="customer"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'column name="foo" type="varchar(255)"',
      );
      runResult.assertNoFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'dropColumn',
      );
    });
    it('should create the entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_Customer.xml`]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when removing a field without constraints', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
    foo String
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'Customer.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_Customer.xml`]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_customer.csv`]);
    });
    it('should create entity update changelog with dropColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'dropColumn tableName="customer"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'column name="foo"',
      );
      runResult.assertNoFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'addColumn',
      );
    });
    it('should not create the entity constraint update changelog', () => {
      runResult.assertNoFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_Customer.xml`]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when removing a blob field of a file', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
    contract AnyBlob
    binary AnyBlob
    @transient temp AnyBlob
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should drop the column of the blob and of its content type', () => {
      const updatedChangelog = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`;
      runResult.assertFileContent(updatedChangelog, 'column name="contract"');
      runResult.assertFileContent(updatedChangelog, 'column name="contract_content_type"');
      runResult.assertNoFileContent(updatedChangelog, 'addColumn');
    });

    it('should drop the column of the content type named after the column of its blob, a reserved keyword', () => {
      const updatedChangelog = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`;
      runResult.assertFileContent(updatedChangelog, 'column name="jhi_binary"');
      runResult.assertFileContent(updatedChangelog, 'column name="jhi_binary_content_type"');
    });

    it('should drop no column of a transient blob, nor of its content type', () => {
      const updatedChangelog = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`;
      runResult.assertNoFileContent(updatedChangelog, 'column name="temp');
    });
  });

  describe('when regenerating an entity with a blob field of a file', () => {
    before(async () => {
      const jdl = `
${jdlApplication}
entity Customer {
    original String
    contract AnyBlob
}
`;
      await helpers.runJDL(jdl);

      await helpers
        .runJDLInApplication(jdl)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should not write an update changelog for the content type', () => {
      runResult.assertNoFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`]);
    });
    it('should not write the content type field to the entity file', () => {
      runResult.assertNoFileContent(join('.jhipster', 'Customer.json'), 'contractContentType');
    });
  });

  describe('when removing a field with constraints', () => {
    before(async () => {
      await helpers.runJDL(`
${jdlApplication}
entity Customer {
    original String
    foo String required
}
`);

      await helpers
        .runJDLInApplication(
          `
${jdlApplication}
entity Customer {
    original String
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'Customer.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_Customer.xml`]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_customer.csv`]);
    });
    it('should create entity update changelog with dropColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'dropColumn tableName="customer"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'column name="foo"',
      );
      runResult.assertNoFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_Customer.xml`,
        'addColumn',
      );
    });
    it('should not create the entity constraint update changelog', () => {
      runResult.assertNoFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_Customer.xml`]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when adding a relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'addColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`, 'dropColumn');
    });
    it('should create the entity constraint update changelog with fitting column names', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'baseColumnNames="another_another_id"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'referencedColumnNames="another_id"',
      );
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when adding a required relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(
          `${jdlApplicationWithEntities}
relationship ManyToOne {
  One{another required} to Another,
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should write the fake data of the update', () => {
      runResult.assertFile(`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200102000100_entity_one.csv`);
    });
  });

  describe('when adding required relationships without a column in the entity', () => {
    const constraintsFile = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`;
    const manyToMany = '\nrelationship ManyToMany {\n  One{another required} to Another{one}\n}';

    for (const [change, from] of [
      ['a new many-to-many', ''],
      ['a many-to-one made many-to-many', '\nrelationship ManyToOne {\n  One{another required} to Another\n}'],
    ]) {
      describe(change, () => {
        before(() => runJdlChange(`${jdlApplicationWithEntities}${from}`, `${jdlApplicationWithEntities}${manyToMany}`));

        it('should add the foreign keys of the join table, without a constraint of a column', () => {
          runResult.assertFileContent(constraintsFile, 'baseTableName="rel_one__another"');
          runResult.assertNoFileContent(constraintsFile, 'addNotNullConstraint');
          runResult.assertNoFileContent(constraintsFile, '-relationship-constraints"');
        });
      });
    }

    describe('with a required relationship having one', () => {
      before(() =>
        runJdlChange(
          jdlApplicationWithEntities,
          `${jdlApplicationWithEntities}${manyToMany}\nrelationship ManyToOne {\n  One{owner required} to Another\n}`,
        ),
      );

      it('should add the not null constraint of its column only', () => {
        runResult.assertFileContent(constraintsFile, 'columnName="owner_another_id"');
        runResult.assertNoFileContent(constraintsFile, 'columnName="another_another_id"');
      });
    });
  });

  describe('when adding required relationships to an entity whose primary key is not named id', () => {
    before(async () => {
      const entities = `
${jdlApplication}
entity Device {
  @Id code String
}
entity Category {
  @Id slug String
}
entity Seat {
  @Id row String
  @Id place Integer
  name String
}`;
      await helpers
        .runJDL(entities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(
          `${entities.replace('name String', 'name String\n  note String')}
relationship ManyToOne {
  Device{category required} to Category
}
relationship OneToOne {
  Device{spare required} to Category
}
`,
        )
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/changelog/20200102*')).toMatchSnapshot();
    });
  });

  describe('when adding a field to an embedded entity', () => {
    before(async () => {
      await helpers
        .runJDL(`${jdlApplication}\n@Embedded entity Address {\n  street String\n}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(`${jdlApplication}\n@Embedded entity Address {\n  street String\n  city String\n}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({ creationTimestamp: '2020-01-02' });
    });

    it('should write the update changelog without fake data, an embedded entity has no primary key', () => {
      const changelogs = Object.keys(runResult.getSnapshot('**/changelog/20200102*')).map(file => basename(file));
      expect(changelogs).toEqual(['20200102000100_updated_entity_Address.xml']);
    });
  });

  describe('when adding a many-to-many relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndAddedNewMnyToManyRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create relationship table', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'createTable tableName="rel_one__another"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="one_one_id" type="bigint"',
      );
    });
    it('should create the entity constraint update changelog referencing both columns of the join table', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'baseColumnNames="one_one_id"',
      );

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'baseColumnNames="another_another_id"',
      );
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when changing a many-to-many relationship', () => {
    const manyToMany = (relationship: string) => `${jdlApplicationWithEntities}
relationship ManyToMany {
  ${relationship}
}`;
    const updateFile = `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`;
    const updateChangelogs = () => Object.keys(runResult.getSnapshot('**/config/liquibase/changelog/20200102*.xml'));

    for (const [change, from, to] of [
      ['adding its inverse side', 'One{another} to Another', 'One{another} to Another{one}'],
      ['removing its inverse side', 'One{another} to Another{one}', 'One{another} to Another'],
      ['making it required', 'One{another} to Another{one}', 'One{another required} to Another{one}'],
    ]) {
      describe(change, () => {
        before(() => runJdlChange(manyToMany(from), manyToMany(to)));

        it('should write no changelog, its join table being the same', () => {
          expect(updateChangelogs()).toEqual([]);
        });
      });
    }

    describe('at its on delete handler', () => {
      before(() =>
        runJdlChange(manyToMany('One{another} to Another{one}'), manyToMany('One{another} to @OnDelete("CASCADE") Another{one}')),
      );

      it('should drop the foreign keys of the join table only', () => {
        runResult.assertFileContent(
          updateFile,
          'dropForeignKeyConstraint baseTableName="rel_one__another" constraintName="fk_rel_one__another__one_id"',
        );
        runResult.assertFileContent(
          updateFile,
          'dropForeignKeyConstraint baseTableName="rel_one__another" constraintName="fk_rel_one__another__another_id"',
        );
        runResult.assertNoFileContent(updateFile, 'dropTable');
        runResult.assertNoFileContent(updateFile, 'createTable');
      });
    });

    describe('at its name', () => {
      before(() => runJdlChange(manyToMany('One{another} to Another{one}'), manyToMany('One{other} to Another{one}')));

      it('should drop the former join table and create the new one', () => {
        runResult.assertFileContent(updateFile, 'dropTable cascadeConstraints="true" tableName="rel_one__another"');
        runResult.assertFileContent(updateFile, 'createTable tableName="rel_one__other"');
      });
    });
  });

  describe('when adding entities with relationships to one added after them', () => {
    const entities = `
entity Room
entity Zone
entity Equipment
relationship ManyToOne {
  Room to Zone
}
relationship ManyToMany {
  Room{equipment} to Equipment
}
`;
    const addedChangelogs = () => {
      const masterXml = runResult.fs.read(`${SERVER_MAIN_RES_DIR}config/liquibase/master.xml`);
      return [...masterXml.matchAll(/\/(20200102\d+_\w+)\.xml/g)].map(([, name]) => name);
    };
    const expectedChangelogs = [
      '20200102000100_added_entity_Room',
      '20200102000200_added_entity_Zone',
      '20200102000300_added_entity_Equipment',
      '20200102000100_added_entity_constraints_Room',
    ];

    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(`${jdlApplicationWithEntities}${entities}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({ creationTimestamp: '2020-01-02' });
    });

    it('should include the constraints after every table they can reference', () => {
      expect(addedChangelogs()).toEqual(expectedChangelogs);
    });
    it('should keep the order when changing them again', async () => {
      await helpers
        .runJDLInApplication(`${jdlApplicationWithEntities}${entities.replace('entity Zone', 'entity Zone {\n  name String\n}')}`)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({ creationTimestamp: '2020-01-03' });
      expect(addedChangelogs()).toEqual(expectedChangelogs);
    });
  });

  describe('when adding a relationship with on handlers', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationshipsWithOnHandlers)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'addColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`, 'dropColumn');
    });
    it('should create the entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);
    });
    it('should contain onUpdate and onDelete handlers', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onUpdate="SET NULL"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onDelete="CASCADE"',
      );
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/changelog/**')).toMatchSnapshot();
    });
  });
  describe('when modifying a relationship with on handlers, only at these handlers', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationshipsWithOnHandlers)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationshipsWithChangedOnHandlers)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-03',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });

    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'addColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`, 'dropColumn');
    });
    it('should create the first entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);
    });
    it('should contain onUpdate and onDelete handlers', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onUpdate="SET NULL"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onDelete="CASCADE"',
      );
    });

    it('should create entity update changelog without add/dropColumn for on handler change', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`]);
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`, 'addColumn');
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`, 'dropColumn');
    });

    it('should create entity update changelog with dropForeignKeyConstraint', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`,
        'dropForeignKeyConstraint',
      );
    });

    it('should create the second entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`]);
    });

    it('should contain addForeignKeyConstraint with correct onUpdate and onDelete handlers', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'addForeignKeyConstraint',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'onUpdate="CASCADE"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'onDelete="SET NULL"',
      );
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/changelog/**')).toMatchSnapshot();
    });
  });

  describe('when modifying an existing relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationshipsWithOnHandlers)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesAndRelationshipsWithChangedOnHandlersAndChangedNaming)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-03',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });

    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'addColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`, 'dropColumn');
    });
    it('should create the first entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);
    });
    it('should contain onUpdate and onDelete handlers', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onUpdate="SET NULL"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`,
        'onDelete="CASCADE"',
      );
    });

    it('should create entity update changelog with add/dropColumn for on handler change', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`]);

      runResult.assertFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`, 'addColumn');
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`,
        'column name="another_ent_another_id" type="bigint"',
      );

      runResult.assertFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`, 'dropColumn');
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`,
        'column name="another_another_id"',
      );
    });

    it('should create entity update changelog with dropForeignKeyConstraint', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_One.xml`,
        'dropForeignKeyConstraint',
      );
    });

    it('should create the second entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`]);
    });

    it('should contain addForeignKeyConstraint with correct onUpdate and onDelete handlers', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'addForeignKeyConstraint',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'onUpdate="CASCADE"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200103000100_updated_entity_constraints_One.xml`,
        'onDelete="SET NULL"',
      );
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/changelog/**')).toMatchSnapshot();
    });
  });

  describe('when initially creating an application with entities with relationships having on handlers', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntitiesAndRelationshipsWithOnHandlers)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should have a foreign key column in initial changelog', () => {
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        'column name="another_another_id" type="bigint"',
      );
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create entity initial constraint changelog with addForeignKeyConstraint and proper on handlers', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_constraints_One.xml`]);

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_constraints_One.xml`,
        'addForeignKeyConstraint',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_constraints_One.xml`,
        'onUpdate="SET NULL"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_constraints_One.xml`,
        'onDelete="CASCADE"',
      );
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/changelog/**')).toMatchSnapshot();
    });
  });

  describe('when removing a relationship', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntitiesAndRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create entity update changelog with dropColumn and dropForeignKeyConstraint', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'dropColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="another_another_id"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'dropForeignKeyConstraint baseTableName="one" constraintName="fk_one__another_id"',
      );
    });
    it('should not create an additional entity constraint update changelog', () => {
      runResult.assertNoFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_constraints_One.xml`]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when modifying fields and relationships at the same time in different entities', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntities)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithChangedEntitiesAndRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Another.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Another.xml`,
      ]);
    });
    it('should create entity initial fake data', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_one.csv`]);
    });
    it('should create entity update changelog with addColumn', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'addColumn tableName="one"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`,
        'column name="new_field_of_one" type="boolean"',
      );
      runResult.assertNoFileContent(`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000100_updated_entity_One.xml`, 'dropColumn');
    });
    it('should create entity update changelog with addColumn and dropColumn on Another', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`,
        'addColumn tableName="another"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`,
        'column name="original_changed" type="varchar(255)"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`,
        'dropColumn tableName="another"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000200_updated_entity_Another.xml`,
        'column name="original"',
      );
    });
    it('should create the entity relationship field', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000400_updated_entity_Another.xml`]);
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000400_updated_entity_Another.xml`,
        'addColumn tableName="another"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000400_updated_entity_Another.xml`,
        'column name="one_one_id" type="bigint"',
      );
    });
    it('should create the entity constraint update changelog', () => {
      runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200102000400_updated_entity_constraints_Another.xml`]);
    });
    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when creating entities with default values', () => {
    before(async () => {
      await helpers.runJHipster('jdl').withOptions({ inline: jdlApplicationWithEntitiesWithDefaultValues });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Two.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
      ]);

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        'column name="active" type="boolean" defaultValueBoolean="true"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        'column name="some_long" type="bigint" defaultValueNumeric="42"',
      );

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
        'column name="comment" type="varchar(255)" defaultValue="some-default-string-value"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
        // eslint-disable-next-line no-template-curly-in-string
        'column name="computed_date" type="${datetimeType}" defaultValueComputed="NOW(6)"',
      );
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('when modifying default values, fields with default values and relationships', () => {
    before(async () => {
      await helpers
        .runJDL(jdlApplicationWithEntitiesWithDefaultValues)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators });

      await helpers
        .runJDLInApplication(jdlApplicationWithEntitiesWithChangedDefaultValuesAndNewRelationship)
        .withMockedSource({ except: exceptSourceMethods })
        .withMockedJHipsterGenerators({ except: exceptMockedGenerators })
        .withOptions({
          creationTimestamp: '2020-01-02',
        });
    });

    it('should create application', () => {
      runResult.assertFile(['.yo-rc.json']);
    });
    it('should create entity config file', () => {
      runResult.assertFile([join('.jhipster', 'One.json'), join('.jhipster', 'Two.json')]);
    });
    it('should create entity initial changelog', () => {
      runResult.assertFile([
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
      ]);

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        'column name="active" type="boolean" defaultValueBoolean="true"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000100_added_entity_One.xml`,
        'column name="some_long" type="bigint" defaultValueNumeric="42"',
      );

      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
        'column name="comment" type="varchar(255)" defaultValue="some-default-string-value"',
      );
      runResult.assertFileContent(
        `${SERVER_MAIN_RES_DIR}config/liquibase/changelog/20200101000200_added_entity_Two.xml`,
        // eslint-disable-next-line no-template-curly-in-string
        'column name="computed_date" type="${datetimeType}" defaultValueComputed="NOW(6)"',
      );
    });

    it('should match snapshot', () => {
      expect(runResult.getSnapshot('**/src/main/resources/config/liquibase/**')).toMatchSnapshot();
    });
  });

  describe('entities with/without byte fields should create fake data', () => {
    [
      {
        entity: jdlApplicationEntityWithByteTypes,
        bytesFields: true,
      },
      {
        entity: jdlApplicationEntityWithoutByteTypes,
        bytesFields: false,
      },
    ].forEach(eachEntityConfig => {
      describe(`testing ${eachEntityConfig.bytesFields ? 'with' : 'without'} byte fields`, () => {
        before(async () => {
          await helpers
            .runJDL(eachEntityConfig.entity)
            .withMockedSource({ except: exceptSourceMethods })
            .withMockedJHipsterGenerators({ except: exceptMockedGenerators });
        });

        it('should create entity config file', () => {
          runResult.assertFile([join('.jhipster', 'Smarty.json')]);
        });
        it('should create entity initial fake data file', () => {
          runResult.assertFile([`${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_smarty.csv`]);
        });
        it('should create fake data file with required content - snapshot', () => {
          expect(
            runResult.getSnapshot(`**/${SERVER_MAIN_RES_DIR}config/liquibase/fake-data/20200101000100_entity_smarty.csv`),
          ).toMatchSnapshot();
        });
      });
    });
  });
});
