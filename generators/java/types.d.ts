import type {
  ExportEntityDerivedPropertiesFromCommand,
  ExportGeneratorOptionsFromCommand,
  ExportStoragePropertiesFromCommand,
} from '../../lib/command/index.ts';
import type { Application as DatabaseApplication } from '../base-application/generators/database-bootstrap/types.d.ts';
import type {
  Application as BaseApplicationApplication,
  Config as BaseApplicationConfig,
  Entity as BaseApplicationEntity,
  Field as BaseApplicationField,
  Options as BaseApplicationOptions,
  Relationship as BaseApplicationRelationship,
  Source as BaseApplicationSource,
} from '../base-application/types.d.ts';
import type GraalvmCommand from '../java-simple-application/generators/graalvm/command.ts';
import type { Application as GradleApplication } from '../java-simple-application/generators/gradle/types.ts';
import type {
  Application as JavaSimpleApplicationApplication,
  Config as JavaSimpleApplicationConfig,
  Options as JavaSimpleApplicationOptions,
  Source as JavaSimpleApplicationSource,
} from '../java-simple-application/types.ts';
import type { Application as LanguagesApplication } from '../languages/types.ts';

import type {
  JavaAddedApplicationProperties,
  JavaAddedFieldProperties,
  JavaAddedRelationshipProperties,
  JavaAddedValidatedFieldProperties,
} from './application.ts';
import type DomainCommand from './generators/domain/command.ts';

export type {
  ConditionalJavaDefinition,
  Features,
  JavaArtifact,
  JavaArtifactType,
  JavaArtifactVersion,
  JavaDefinition,
  JavaDependency,
  JavaDependencyVersion,
  JavaNeedleOptions,
  SpringBean,
} from '../java-simple-application/types.ts';

type Property = {
  propertyDtoJavaType?: string;
  mapstructExpression?: string;
};

export type Field = BaseApplicationField &
  JavaAddedFieldProperties &
  JavaAddedValidatedFieldProperties &
  Property & {
    // TODO move to spring-boot?
    fieldJavaBuildSpecification?: string;
    // TODO move to spring-boot?
    propertyJavaCustomFilter?: { type: string; superType: string; fieldType: string };
  };

export interface Relationship extends BaseApplicationRelationship, JavaAddedRelationshipProperties, Property {
  relationshipJavadoc?: string;
  propertyDtoJavaType?: string;
  relationshipUpdateBackReference?: boolean;
  /**
   * The validation annotation of a required relationship, for the databases whose own annotations do not require it.
   */
  relationshipValidationAnnotation?: string;
  relationshipNameCapitalizedPlural?: string;
  ignoreOtherSideProperty?: boolean;
  /**
   * The only properties of the related entity the JSON of the entity has, its id and the field the relationship shows, when
   * some readers of the entity cannot read the related one. Undefined to have them all.
   */
  relatedEntityJsonProperties?: string[];
}

type DomainCommandEntity = ExportEntityDerivedPropertiesFromCommand<typeof DomainCommand>;

export interface Entity<F extends Field = Field, R extends Relationship = Relationship>
  extends BaseApplicationEntity<F, R>, DomainCommandEntity {
  entityDomainLayer?: boolean;

  dtoSuffix?: string;

  dtoClass?: string;
  dtoInstance?: string;

  entityJavadoc?: string;
  entityApiDescription?: string;

  entityClassPlural: string;
  entityAbsoluteClass: string;
  /** Entity folder relative to project root */
  entityAbsoluteFolder: string;
  /** Full entity package */
  entityAbsolutePackage?: string;
  /** Entity folder relative to src/main/java folder */
  entityJavaPackageFolder?: string;

  persistClass: string;
  persistInstance: string;
  restClass: string;
  restInstance: string;

  skipJunitTests?: string;

  /** Import swagger Schema annotation */
  importApiModelProperty?: boolean;
  relationshipsContainOtherSideIgnore?: boolean;
}

export type Config = BaseApplicationConfig & JavaSimpleApplicationConfig & ExportStoragePropertiesFromCommand<typeof GraalvmCommand>;

export type Options = BaseApplicationOptions & JavaSimpleApplicationOptions & ExportGeneratorOptionsFromCommand<typeof GraalvmCommand>;

type SpringApplication = {
  generateSpringAuditor: boolean;
};

export type Application<E extends BaseApplicationEntity = Entity> = BaseApplicationApplication<E> &
  JavaSimpleApplicationApplication &
  JavaAddedApplicationProperties &
  GradleApplication &
  SpringApplication &
  LanguagesApplication &
  DatabaseApplication;

export type Source = BaseApplicationSource & JavaSimpleApplicationSource;
