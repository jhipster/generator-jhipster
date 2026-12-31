import type { CommandTypeMap } from '../../lib/command/types.ts';
import type { DatabaseField, DatabaseProperty } from '../base-application/generators/database-bootstrap/types.d.ts';
import type { DatabaseFakeDataEntity, DatabaseFakeDataRelationship } from '../base-application/generators/database-fake-data/types.d.ts';
import type {
  Config as BaseEntityChangesConfig,
  Entity as BaseEntityChangesEntity,
  Features as BaseEntityChangesFeatures,
  Field as BaseEntityChangesField,
  Options as BaseEntityChangesOptions,
  Relationship as BaseEntityChangesRelationship,
  Source as BaseEntityChangesSource,
} from '../base-entity-changes/types.d.ts';
import type { Application as JavaApplication, Entity as JavaEntity, Field as JavaField, Source as JavaSource } from '../java/types.ts';

import type command from './command.ts';
import type { LiquibaseColumnType, LiquibaseLoadColumnType } from './support/prepare-field.ts';

export type Features = BaseEntityChangesFeatures;

type Command = CommandTypeMap<typeof command>;

export type Config = BaseEntityChangesConfig & Command['Config'];

export type Options = BaseEntityChangesOptions & Command['Options'];

export type LiquibaseChangelog = { changelogName: string };
export type LiquibaseChangelogSection = LiquibaseChangelog & { section?: 'base' | 'incremental' | 'constraints' };

export type LiquibaseSourceType = BaseEntityChangesSource & {
  addLiquibaseChangelog?(changelog: LiquibaseChangelogSection): void;
  addLiquibaseIncrementalChangelog?(changelog: LiquibaseChangelog): void;
  addLiquibaseConstraintsChangelog?(changelog: LiquibaseChangelog): void;
};

export type Source = LiquibaseSourceType & JavaSource;

type Property = {
  liquibaseGenerateFakeData?: boolean;
} & DatabaseProperty;

export interface Relationship extends BaseEntityChangesRelationship, DatabaseFakeDataRelationship, Property {
  columnDataType?: string;

  onDelete?: string;
  onUpdate?: string;

  shouldWriteRelationship?: boolean;

  unique?: boolean;

  /** The id of the row of the other entity each fake data row references, none past the rows the other entity loads. */
  liquibaseFakeDataReferences?: unknown[];
  /** The rows of the join table the fake data loads, the values of its joinColumn and of its inverseJoinColumn. */
  liquibaseFakeDataJoinRows?: [unknown, unknown][];
  /** The distinct ids of the entity and of the other entity in liquibaseFakeDataJoinRows, as SQL literals. */
  liquibaseFakeDataJoinedIds?: string[][];
  /** The name of the foreign key constraint of a relationship written in the table of the entity. */
  liquibaseForeignKeyName?: string;
  /** The names of the unique constraints of a one-to-one relationship, by the column name of the id field it references. */
  liquibaseUniqueConstraintNames?: Record<string, string>;
}

export type Field = BaseEntityChangesField &
  DatabaseField &
  Property &
  JavaField & {
    columnType?: LiquibaseColumnType;
    loadColumnType?: LiquibaseLoadColumnType;

    shouldDropDefaultValue?: boolean;

    liquibaseAutoIncrement?: boolean;
    liquibaseSequenceGeneratorName?: string;
    liquibaseCustomSequenceGenerator?: boolean;

    liquibaseDefaultValueAttributeValue?: string;
    liquibaseDefaultValueAttributeName?: string;
    /** The default value attribute of the column, like `defaultValue="value"`, empty without a default value. */
    liquibaseDefaultValueAttribute?: string;
    /** The attribute giving the default value to the existing rows of a table the column is added to, empty when the database gives it. */
    liquibaseExistingRowsValueAttribute?: string;
    /** The attribute loading the file of the fake data of a blob, like `valueBlobFile="path"`, empty for a value of another type. */
    liquibaseFakeDataFileAttribute?: string;
    /** The attributes of the column after its type: the default value and the remarks, each with a leading space. */
    liquibaseColumnAttributes?: string;

    uniqueConstraintName?: string;
  };

export interface Entity<F extends Field = Field, R extends Relationship = Relationship>
  extends BaseEntityChangesEntity<F, R>, JavaEntity<F, R>, DatabaseFakeDataEntity<F, R> {
  anyRelationshipIsOwnerSide: boolean;
  /** The remarks attribute of the table, with a leading space, empty without documentation. */
  liquibaseRemarksAttribute?: string;
  /** The rows of databaseFakeData, written as the values of a CSV. */
  liquibaseFakeData: Record<string, any>[];
  /** @deprecated use databaseFakeDataCount */
  fakeDataCount: number;
}

export type Application<E extends Entity> = JavaApplication<E> & {
  liquibaseDefaultSchemaName: string;
  liquibaseAddH2Properties: boolean;
  prodLiquibaseUrl: string;
  devLiquibaseUrl: string;
  incrementalChangelog: boolean;
};
