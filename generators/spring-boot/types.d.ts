import type { CommandTypeMap, ExportEntityDerivedPropertiesFromCommand } from '../../lib/command/types.ts';
import type { OptionWithDerivedProperties } from '../base-application/internal/types/application-options.ts';
import type { Entity as BaseApplicationEntity } from '../base-application/types.ts';
import type { Config as CommonConfig } from '../common/types.d.ts';
import type { JavaAnnotation } from '../java/support/add-java-annotation.ts';
import type {
  Config as JavaConfig,
  Field as JavaField,
  Options as JavaOptions,
  Relationship as JavaRelationship,
  Source as JavaSource,
} from '../java/types.ts';
import type { Application as GradleApplication } from '../java-simple-application/generators/gradle/types.ts';
import type { ApplicationPropertiesNeedles } from '../server/support/needles.ts';
import type {
  Application as ServerApplication,
  Config as ServerConfig,
  Entity as ServerEntity,
  Field as ServerField,
  Options as ServerOptions,
  Relationship as ServerRelationship,
  Source as ServerSource,
} from '../server/types.d.ts';

import type { SpringBootAddedApplicationProperties, SpringBootAddedPropertyProperties } from './application.ts';
import type command from './command.ts';
import type cacheCommand from './generators/cache/command.ts';
import type springBootDependencies from './resources/spring-boot-dependencies-4.ts';
import type { SpringBootManagedVersions } from './resources/spring-boot-dependencies-4.ts';

export type { Features } from '../server/types.d.ts';

type Command = CommandTypeMap<typeof command>;
type CacheCommand = CommandTypeMap<typeof cacheCommand>;
type CommandEntity = ExportEntityDerivedPropertiesFromCommand<typeof command>;

export type SpringBootModule = keyof (typeof springBootDependencies)['modules'];

export type SpringBootProperties = keyof (typeof springBootDependencies)['properties'];

export type Config = Command['Config'] & CacheCommand['Config'] & JavaConfig & ServerConfig & CommonConfig;

export type Options = Command['Options'] & CacheCommand['Options'] & JavaOptions & ServerOptions;

export type SpringEntity = {
  entitySearchLayer?: boolean;
  /**
   * Elasticsearch index backing the entity, when a search engine is enabled.
   * Defaults to the lower cased entity instance; set it to keep pointing at an existing index.
   */
  elasticsearchIndexName?: string;
  /* Generate entity's Repository */
  entityPersistenceLayer?: boolean;
  /* Generate entity's Rest Api */
  entityRestLayer?: boolean;
  entitySpringPreAuthorize?: string;
  entitySpringReadPreAuthorize?: string;
  /**
   * The authorities of the user of the tests of the REST resource, the ones writing the entity with the ones reading it, as
   * a list of string literals, unset when they ask for none.
   */
  entitySpringMockUserAuthorities?: string;
  entityR2dbcRepository?: boolean;

  serviceClass: boolean;
  serviceImpl: boolean;
  serviceNo: boolean;

  saveUserSnapshot?: boolean;
};

type SpringBootProperty = {
  propertyJavaFilterType?: string;
  /** Rejects a sort by the property in the REST resources (the `@NotSortable` annotation of the JDL). */
  notSortable?: boolean;
};

export type Field = ServerField &
  SpringBootAddedPropertyProperties &
  SpringBootProperty &
  JavaField & {
    filterableField?: boolean;
    autoGenerateByService?: boolean;
    autoGenerateByRepository?: boolean;

    requiresPersistableImplementation?: boolean;
    fieldNameAsDatabaseColumn?: string;
    /** The default value (`@DefaultValue`) of the field, written as Java code: the create fills the fields the REST API does not write with it. */
    javaDefaultValue?: string;
    /** The classes the `javaDefaultValue` uses. */
    javaDefaultValueImports?: string[];
    /** An expression giving another value of an id at each call in the resource integration test, written as Java code. */
    sbTestIdGenerator?: string;
    /** The values the generator of an id gives, written as Java code: the ones its validations accept, unset when they accept a UUID. */
    sbTestIdValues?: string[];
    /** The default value of the field in the resource integration test, written as Java code. */
    sbTestDefaultValue?: string;
    /** The updated value of the field in the resource integration test, written as Java code. */
    sbTestUpdatedValue?: string;
    /**
     * The values of the resource integration test that are not the one the create gives (`javaDefaultValue`): sent in a field the
     * REST API does not write, they tell it ignores them. None for a field of a single value.
     */
    sbTestIgnoredValues?: ('DEFAULT' | 'UPDATED')[];
    /** A value smaller than the default one, for the range filters of the resource integration test, written as Java code. */
    sbTestSmallerValue?: string;
    /** The sizes in bytes of a blob of a file the server rejects, one under its minbytes and one over its maxbytes, in the resource integration test. */
    sbTestRejectedBlobSizes?: number[];
    /** The length of a text the server rejects, one over its max length, in the resource integration test: none over 65536 characters. */
    sbTestRejectedLength?: number;
  };

export interface Relationship extends ServerRelationship, SpringBootAddedPropertyProperties, SpringBootProperty, JavaRelationship {
  /**
   * Name this relationship is indexed under, when a search engine is enabled.
   * Defaults to the java property name; set it to keep an existing mapping when the property is renamed.
   */
  elasticsearchFieldName?: string;
  /** Who reads the entity but cannot read the related one, to tell it: undefined when every reader reads both. */
  readersWithoutRelatedEntity?: string;
  /** The entity declares its reading authorities and some of them cannot read the related entity: it only returns some of its properties. */
  relatedEntityRestricted?: boolean;
  /** The relationship name in upper snake case, naming the Neo4j relationship type. */
  relationshipNameUpperSnakeCase?: string;
}

export interface Entity<F extends Field = Field, R extends Relationship = Relationship>
  extends ServerEntity<F, R>, SpringEntity, CommandEntity {
  entityJavaFilterableProperties: any[];
  entityJavaCustomFilters: any[];

  isUsingMapsId?: boolean;
  mapsIdAssoc?: R;

  requiresPersistableImplementation?: boolean;
  /** The REST integration test is referenced from another package, so it must be public. */
  entityRestIntegrationTestPublic?: boolean;
}

export type Source = JavaSource &
  ServerSource & {
    addTestSpringFactory?({ key, value }: { key: string; value: string }): void;
    addLogbackLogEntry?({ file, name, level }: { file: string; name: string; level: string }): void;
    addIntegrationTestAnnotation?(annotation: JavaAnnotation): void;
    addAllowBlockingCallsInside?({ classPath, method }: { classPath: string; method: string | string[] }): void;
    addApplicationPropertiesContent?(content: ApplicationPropertiesNeedles): void;
    addApplicationPropertiesProperty?({ propertyName, propertyType }: { propertyName: string; propertyType: string }): void;
    /**
     * Add a Spring Boot Module to dependencies.
     */
    addSpringBootModule?(...moduleNames: (SpringBootModule | { condition: boolean; module: SpringBootModule })[]): void;
    /**
     * Override a property defined in Spring Boot Dependencies POM.
     */
    overrideProperty?({ property, value }: { property: SpringBootProperties; value: string }): void;
    /**
     * @example
     * addApplicationPropertiesClass({
     *   propertyType: 'Liquibase',
     *   classStructure: { enabled: ['PropertyType', '"default value"'], asyncStart: 'PropertyTypeOnly' },
     * });
     */
    addApplicationPropertiesClass?(opts: {
      propertyName?: string;
      propertyType: string;
      classStructure: Record<string, string | string[]>;
    }): void;
    addNativeHint?(hints: {
      advanced?: string[];
      declaredConstructors?: string[];
      resources?: string[];
      publicConstructors?: string[];
      publicMethods?: string[];
    }): void;
    /**
     * Injects a document into the application.yml file using '---' document separator.
     *
     * @example
     * addApplicationYamlDocument(`
     * spring:
     *  key: value
     * `);
     */
    addApplicationYamlDocument?(document: string): void;
    addEntryToCache?(entry: { entry: string }): void;
    addEntityToCache?(entry: { entityAbsoluteClass: string; relationships?: { propertyName: string; collection: boolean }[] }): void;
  };

type DatabaseTypeApplication = OptionWithDerivedProperties<'databaseType', ['sql', 'no', 'cassandra', 'couchbase', 'mongodb', 'neo4j']>;

/*
Deterministic option causes types to be too complex
type BuildToolApplication = DeterministicOptionWithDerivedProperties<
  'buildTool',
  ['maven', 'gradle'],
  [
    Record<string, never>,
    {
      enableGradleDevelocity: boolean;
    },
  ]
>;
*/

type SearchEngine = {
  searchEngine: string;
};

/*
Deterministic option causes types to be too complex
type ApplicationNature = (ImperativeApplication & CacheProviderApplication) | ReactiveApplication;
*/
type ApplicationNature = { reactive: boolean };

export type Application<E extends BaseApplicationEntity = Entity> = Command['Application'] &
  CacheCommand['Application'] &
  ServerApplication<E> &
  GradleApplication &
  ApplicationNature &
  SearchEngine &
  DatabaseTypeApplication &
  SpringBootAddedApplicationProperties & {
    /** Spring Data repository the generated repositories extend, populated by the data generators */
    springBootBaseRepositoryClass?: string;
    /** Import of springBootBaseRepositoryClass */
    springBootBaseRepositoryImport?: string;
    /** The Elasticsearch indexes leave out the fields the REST API does not give, as an entity has a `@RestHidden` one. */
    elasticsearchSkipsRestHiddenFields?: boolean;
    /**
     * The versions of the Spring Boot BOM, keyed by their property without `.version`, with the ones of the overrides.
     * Only the version of Spring Boot is given with version placeholders.
     */
    springBootDependencies: Pick<SpringBootManagedVersions, 'spring-boot-dependencies'> &
      Partial<SpringBootManagedVersions> &
      Record<string, string>;

    addSpringMilestoneRepository: boolean;
    addSpringSnapshotRepository: boolean;

    enableSwaggerCodegen: boolean;
    skipFakeData: boolean;
    skipCheckLengthOfIdentifier: boolean;

    databaseMigration: string;
    databaseMigrationLiquibase: boolean;
    /** @deprecated The CQL loader of Cassandra was removed, always false. */
    databaseMigrationLoader: boolean;

    communicationSpringWebsocket: boolean;

    /** Whether an entity whose server is generated has a composite primary key, which the sort validator takes as a column. */
    sortsCompositePrimaryKeys?: boolean;
    /** Some relationship only has some properties of its related entity in the JSON, the others are not sorted by either. */
    sortsRestrictedRelatedEntities?: boolean;

    hibernateNamingPhysicalStrategy?: string;
    hibernateNamingImplicitStrategy?: string;
  };
