import type {
  Entity as BaseApplicationEntity,
  Field as BaseApplicationField,
  Relationship as BaseApplicationRelationship,
} from '../base-application/types.ts';

export type { Application, Config, Features, Options, Relationship, Source } from '../base-application/types.ts';

export type Field = BaseApplicationField & {
  defaultValue?: any;
  defaultValueComputed?: any;
};

export interface Entity<
  Field extends BaseApplicationField = BaseApplicationField,
  Relationship extends BaseApplicationRelationship = BaseApplicationRelationship,
> extends BaseApplicationEntity<Field, Relationship> {
  incrementalChangelog?: boolean;
}

/** The data the changelog of an entity is written with, filled by the generator writing it. */
export type BaseChangelogData<E extends BaseApplicationEntity = BaseApplicationEntity> = {
  skipFakeData: boolean;
  allFields: E['fields'];
  fields: E['fields'];
  addedFields: E['fields'];
  removedFields: E['fields'];
  relationships: E['relationships'];
  addedRelationships: E['relationships'];
  removedRelationships: E['relationships'];
  relationshipsToRecreateForeignKeysOnly: E['relationships'];
  /** The added relationships whose columns are added to the table of the entity: the ones of a foreign key recreated only are there. */
  relationshipsToAddColumns: E['relationships'];
  /** The removed relationships whose columns are dropped from the table of the entity, like relationshipsToAddColumns. */
  relationshipsToDropColumns: E['relationships'];
  removedDefaultValueFields: E['fields'];
  addedDefaultValueFields: E['fields'];
  hasFieldConstraint: boolean;
  /** The required columns added without a default value, the existing rows have no value for. */
  requiredAddedColumnNames: string[];
  /**
   * The added fields whose existing rows get a sample value, the ones their column does not accept without one. The other
   * ones are left empty or with their default value: a sample value would pass for one somebody entered.
   */
  addedFieldsWithExistingRowsFakeData: E['fields'];
  /** The other added fields with fake data, whose sample values only the rows of a table created with them get. */
  addedFieldsWithNewTableFakeData: E['fields'];
  /** The added relationships whose column has a sample value, the required ones: the optional ones are left empty. */
  addedRelationshipsWithFakeData: E['relationships'];
  hasDefaultValueChange: boolean;
  hasRelationshipConstraint: boolean;
  shouldWriteAnyRelationship: boolean;
  requiresUpdateChangelogs: boolean;
};

export type BaseChangelog<E extends BaseApplicationEntity = BaseApplicationEntity> = {
  writeContext?: {
    entity: E;
    databaseChangelog: BaseChangelog<E>;
    changelogDate: string;
    databaseType: string;
    prodDatabaseType?: string;
    authenticationType?: string;
    jhiPrefix?: string;
    reactive: boolean | undefined;
    incrementalChangelog: boolean;
  };
  newEntity: boolean;
  incremental: boolean;

  entityName: string;
  entity: E;

  changelogDate?: string;
  previousEntity?: E;

  addedFields: E['fields'];
  removedFields: E['fields'];
  addedRelationships: E['relationships'];
  removedRelationships: E['relationships'];
  relationshipsToRecreateForeignKeysOnly: E['relationships'];
  removedDefaultValueFields: E['fields'];
  addedDefaultValueFields: E['fields'];
  changelogData?: BaseChangelogData<E>;
};
