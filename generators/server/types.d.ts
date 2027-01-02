import type {
  ExportApplicationPropertiesFromCommand,
  ExportGeneratorOptionsFromCommand,
  ExportStoragePropertiesFromCommand,
} from '../../lib/command/index.ts';
import type { DatabaseEntity } from '../base-application/generators/database-bootstrap/types.d.ts';
import type { Entity as BaseApplicationEntity, Features as BaseApplicationFeatures } from '../base-application/types.ts';
import type {
  Application as CommonApplication,
  Entity as CommonEntity,
  Field as CommonField,
  Relationship as CommonRelationship,
} from '../common/types.d.ts';
import type {
  Application as JavaApplication,
  Config as JavaConfig,
  Entity as JavaEntity,
  Field as JavaField,
  Options as JavaOptions,
  Relationship as JavaRelationship,
  Source as JavaSource,
} from '../java/types.ts';
import type { Relationship as LanguagesRelationship } from '../languages/types.d.ts';

import type { ServerAddedApplicationProperties } from './application.ts';
import type Command from './command.ts';

export { BaseApplicationFeatures as Features };

export type Config = JavaConfig & ExportStoragePropertiesFromCommand<typeof Command>;

export type Options = JavaOptions & ExportGeneratorOptionsFromCommand<typeof Command>;

export type Field = JavaField &
  CommonField & {
    /**
     * The REST API reads the field, but writes it neither at create nor at update: the other code of the application sets it.
     * The readonly fields that are not ids, generated or transient, with the content type of a readonly blob, but in a built-in
     * entity. Prepared at the post preparing priority of each entity.
     */
    restAccessReadOnly?: boolean;
  };

export interface Relationship extends JavaRelationship, LanguagesRelationship, CommonRelationship {
  relationshipApiDescription?: string;
}

export interface Entity<F extends Field = Field, R extends Relationship = Relationship>
  extends JavaEntity<F, R>, CommonEntity<F, R>, DatabaseEntity<F, R> {
  skipCheckLengthOfIdentifier?: boolean;
  /** The search engines the server supports, of the search engine of the entity. */
  searchEngineElasticsearch: boolean;
  searchEngineCouchbase: boolean;
}

export type Application<E extends BaseApplicationEntity = Entity> = ExportApplicationPropertiesFromCommand<typeof Command> &
  CommonApplication<E> &
  JavaApplication<E> & {
    oauth2AppSchemes?: string[];
    devDatabaseTypeH2Any?: boolean;
    /** The server authenticates the requests by a session cookie and protects them with a CSRF token. */
    serverUsesCsrf: boolean;
    /** Whether the backend generates the entities with a composite primary key, set by a backend that supports them. */
    backendSupportsCompositePrimaryKey?: boolean;
  } & ServerAddedApplicationProperties;

export type { JavaSource as Source };
