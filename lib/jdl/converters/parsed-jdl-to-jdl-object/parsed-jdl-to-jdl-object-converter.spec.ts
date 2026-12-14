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

import { APPLICATION_TYPE_GATEWAY, APPLICATION_TYPE_MICROSERVICE, APPLICATION_TYPE_MONOLITH } from '../../../core/application-types.ts';
import fieldTypes from '../../../jhipster/field-types.ts';
import { entityOptions } from '../../../jhipster/index.ts';
import { getTestFile, parseFromConfigurationObject, parseFromContent, parseFromFiles } from '../../core/__test-support__/index.ts';
import { binaryOptions, unaryOptions, validations } from '../../core/built-in-options/index.ts';
import type AbstractJDLOption from '../../core/models/abstract-jdl-option.ts';
import { JDLEntity, JDLEnum } from '../../core/models/index.ts';
import JDLBinaryOption from '../../core/models/jdl-binary-option.ts';
import JDLField from '../../core/models/jdl-field.ts';
import type JDLObject from '../../core/models/jdl-object.ts';
import type JDLOptions from '../../core/models/jdl-options.ts';
import type JDLRelationship from '../../core/models/jdl-relationship.ts';
import JDLUnaryOption from '../../core/models/jdl-unary-option.ts';
import JDLValidation from '../../core/models/jdl-validation.ts';
import type { ParsedJDLApplications } from '../../core/parsing/index.ts';

const { MapperTypes, ServiceTypes, PaginationTypes } = entityOptions;

const BinaryOptionValues = binaryOptions.Values;
const { DTO } = binaryOptions.Options;
const { MAPSTRUCT } = MapperTypes;
const { SERVICE_CLASS, SERVICE_IMPL } = ServiceTypes;
const { INFINITE_SCROLL, PAGINATION } = PaginationTypes;
const {
  Validations: { REQUIRED, UNIQUE, MINLENGTH, MAXLENGTH },
} = validations;

describe('jdl - ParsedJDLToJDLObjectConverter', () => {
  describe('parse', () => {
    describe('when passing invalid args', () => {
      describe('because there is no parsedContent', () => {
        it('should fail', () => {
          expect(() => {
            // @ts-expect-error
            parseFromConfigurationObject({});
          }).toThrow(/^The parsed JDL content must be passed\.$/);
        });
      });
    });
    describe('when passing valid args', () => {
      describe('with no error', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('complex_jdl.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should build a JDLObject', () => {
          expect(jdlObject).not.toBeNull();
          expect(jdlObject.entities.Department).toEqual(
            new JDLEntity({
              name: 'Department',
              tableName: undefined,
              fields: {
                guid: new JDLField({
                  name: 'guid',
                  type: fieldTypes.CommonDBTypes.UUID,
                  validations: {
                    required: new JDLValidation({ name: REQUIRED }),
                  },
                }),
                name: new JDLField({
                  name: 'name',
                  type: fieldTypes.CommonDBTypes.STRING,
                  validations: {
                    required: new JDLValidation({ name: REQUIRED }),
                    unique: new JDLValidation({ name: UNIQUE }),
                  },
                }),
                description: new JDLField({
                  name: 'description',
                  type: fieldTypes.CommonDBTypes.TEXT_BLOB,
                }),
                advertisement: new JDLField({
                  name: 'advertisement',
                  type: fieldTypes.CommonDBTypes.BLOB,
                }),
                logo: new JDLField({
                  name: 'logo',
                  type: fieldTypes.CommonDBTypes.IMAGE_BLOB,
                }),
              },
            }),
          );
          expect(jdlObject.entities.JobHistory).toEqual(
            new JDLEntity({
              name: 'JobHistory',
              tableName: undefined,
              fields: {
                startDate: new JDLField({
                  name: 'startDate',
                  type: fieldTypes.CommonDBTypes.ZONED_DATE_TIME,
                }),
                endDate: new JDLField({
                  name: 'endDate',
                  type: fieldTypes.CommonDBTypes.ZONED_DATE_TIME,
                }),
                language: new JDLField({ name: 'language', type: 'Language' }),
              },
              comment: 'JobHistory comment.',
            }),
          );
          expect(jdlObject.getEnum('JobType')).toEqual(
            new JDLEnum({
              name: 'JobType',
              values: [{ key: 'TYPE1' }, { key: 'TYPE2' }],
            }),
          );
          expect(jdlObject.entities.Job).toEqual(
            new JDLEntity({
              name: 'Job',
              tableName: undefined,
              fields: {
                jobTitle: new JDLField({
                  name: 'jobTitle',
                  type: fieldTypes.CommonDBTypes.STRING,
                  validations: {
                    minlength: new JDLValidation({
                      name: MINLENGTH,
                      value: '5',
                    }),
                    maxlength: new JDLValidation({
                      name: MAXLENGTH,
                      value: '25',
                    }),
                  },
                }),
                jobType: new JDLField({ name: 'jobType', type: 'JobType' }),
                minSalary: new JDLField({
                  name: 'minSalary',
                  type: fieldTypes.CommonDBTypes.LONG,
                }),
                maxSalary: new JDLField({
                  name: 'maxSalary',
                  type: fieldTypes.CommonDBTypes.LONG,
                }),
              },
            }),
          );
          expect(jdlObject.getOptions()).toEqual([
            new JDLUnaryOption({
              name: unaryOptions.SKIP_SERVER,
              entityNames: new Set(['Country']),
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.DTO,
              entityNames: new Set(['Employee']),
              value: BinaryOptionValues.dto.MAPSTRUCT,
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.SERVICE,
              entityNames: new Set(['Employee']),
              value: BinaryOptionValues.service.SERVICE_CLASS,
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.PAGINATION,
              entityNames: new Set(['JobHistory', 'Employee']),
              value: BinaryOptionValues.pagination['INFINITE-SCROLL'],
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.PAGINATION,
              entityNames: new Set(['Job']),
              value: BinaryOptionValues.pagination.PAGINATION,
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.MICROSERVICE,
              entityNames: new Set(['*']),
              value: 'mymicroservice',
            }),
            new JDLBinaryOption({
              name: binaryOptions.Options.SEARCH,
              entityNames: new Set(['Employee']),
              value: BinaryOptionValues.search.ELASTICSEARCH,
            }),
          ]);
        });
      });
      describe('with an application type', () => {
        let input: ReturnType<typeof parseFromFiles>;

        before(() => {
          input = parseFromFiles([getTestFile('invalid_field_type.jdl')]);
        });

        it('should not check for field types', () => {
          parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_GATEWAY,
          });
        });
      });
      describe('with a required relationship', () => {
        let jdlObject;
        let relationship: ReturnType<ReturnType<typeof parseFromConfigurationObject>['relationships']['getOneToOne']>;

        before(() => {
          const input = parseFromFiles([getTestFile('required_relationships.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          relationship = jdlObject.relationships.getOneToOne('OneToOne_A{b}_B{a}');
        });

        it('should add it', () => {
          expect(relationship?.isInjectedFieldInFromRequired).toBe(true);
          expect(relationship?.isInjectedFieldInToRequired).toBe(false);
        });
      });
      describe("with a field name 'id'", () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('id_field.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should add it', () => {
          expect(jdlObject.entities.A).toEqual(
            new JDLEntity({
              name: 'A',
              tableName: undefined,
              fields: {
                email: new JDLField({ name: 'email', type: fieldTypes.CommonDBTypes.STRING }),
                id: new JDLField({
                  name: 'id',
                  type: fieldTypes.CommonDBTypes.LONG,
                }),
              },
            }),
          );
        });
      });
      describe('with User entity as destination for a relationship', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('user_entity_to_relationship.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should be processed', () => {
          expect(jdlObject.relationships.getManyToOne('ManyToOne_A{user}_User')?.to).toBe('User');
          expect(jdlObject.relationships.getOneToOne('OneToOne_B{user}_User')?.to).toBe('User');
        });
      });
      describe('with Authority entity as destination for a relationship', () => {
        let jdlObject: JDLObject;

        before(() => {
          const input = parseFromFiles([getTestFile('authority_entity_to_relationship.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('is processed', () => {
          expect(jdlObject.relationships.getManyToOne('ManyToOne_A{authority}_Authority')?.to).toBe('Authority');
          expect(jdlObject.relationships.getOneToOne('OneToOne_B{authority}_Authority')?.to).toBe('Authority');
        });
      });
      describe('with an invalid option', () => {
        let input: ParsedJDLApplications;

        before(() => {
          input = parseFromFiles([getTestFile('invalid_option.jdl')]);
        });

        it('should not fail', () => {
          parseFromConfigurationObject({
            parsedContent: input,
          });
        });
      });
      describe('with a required enum', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;
        let enumField: JDLField;

        before(() => {
          const input = parseFromFiles([getTestFile('enum.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          enumField = new JDLField({
            name: 'sourceType',
            type: 'MyEnum',
          });
          enumField.addValidation(
            new JDLValidation({
              name: REQUIRED,
            }),
          );
        });

        it('should add it', () => {
          expect(jdlObject.getEnum('MyEnum')).toEqual(
            new JDLEnum({
              name: 'MyEnum',
              values: [{ key: 'AAA' }, { key: 'BBB' }, { key: 'CCC' }],
            }),
          );
          expect(jdlObject.entities.MyEntity.fields.sourceType).toEqual(enumField);
        });
      });
      describe('when using the noFluentMethods option', () => {
        let input;
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          input = parseFromFiles([getTestFile('fluent_methods.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should add it correctly', () => {
          expect(jdlObject.getOptions()).toEqual([
            new JDLUnaryOption({
              name: unaryOptions.NO_FLUENT_METHOD,
              entityNames: new Set(['A']),
            }),
          ]);
        });
      });
      describe('when having following comments', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('following_comments.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should accept them', () => {
          expect(jdlObject.entities.A.fields.name.comment).toBe('abc');
          expect(jdlObject.entities.A.fields.thing.comment).toBe('def');
          expect(jdlObject.entities.A.fields.another.comment).toBeUndefined();
        });
        describe('when having both forms of comments', () => {
          it('should accept the one defined first', () => {
            expect(jdlObject.entities.B.fields.name.comment).toBe('xyz');
          });
        });
        describe('when using commas', () => {
          it('should assign the comment to the next field', () => {
            expect(jdlObject.entities.C.fields.name.comment).toBeUndefined();
            expect(jdlObject.entities.C.fields.thing.comment).toBe('abc');
          });
        });
      });
      describe('when parsing another complex JDL file', () => {
        let jdlObject;
        let options: any[];

        before(() => {
          const input = parseFromFiles([getTestFile('complex_jdl_2.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          options = jdlObject.getOptions();
        });

        describe('checking the options', () => {
          it('should parse them', () => {
            expect(options).toHaveLength(7);
            expect(options[0].name).toBe('skipClient');
            expect(options[1].name).toBe('skipServer');
            expect(options[2].name).toBe(DTO);
            expect(options[2].value).toBe(MAPSTRUCT);
            expect(options[3].name).toBe('service');
            expect(options[3].value).toBe(SERVICE_IMPL);
            expect(options[4].name).toBe('service');
            expect(options[4].value).toBe(SERVICE_CLASS);
            expect(options[5].name).toBe('pagination');
            expect(options[5].value).toBe(INFINITE_SCROLL);
            expect(options[6].name).toBe('pagination');
            expect(options[6].value).toBe(PAGINATION);
          });
        });
      });
      describe('when having two consecutive comments for fields', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('field_comments.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it('should assign them correctly', () => {
          expect(jdlObject.entities.TestEntity.fields.first.comment).toBe('first comment');
          expect(jdlObject.entities.TestEntity.fields.second.comment).toBe('second comment');
          expect(jdlObject.entities.TestEntity2.fields.first.comment).toBe('first comment');
          expect(jdlObject.entities.TestEntity2.fields.second.comment).toBe('second comment');
        });
      });
      describe('when having constants', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('constants.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
        });

        it("should assign the constants' value when needed", () => {
          expect(jdlObject.entities.A.fields.name.validations).toEqual({
            minlength: {
              name: 'minlength',
              value: '1',
            },
            maxlength: {
              name: 'maxlength',
              value: '42',
            },
          });
          expect(jdlObject.entities.A.fields.content.validations).toEqual({
            minbytes: {
              name: 'minbytes',
              value: '20',
            },
            maxbytes: {
              name: 'maxbytes',
              value: '40',
            },
          });
          expect(jdlObject.entities.A.fields.count.validations).toEqual({
            min: {
              name: 'min',
              value: '0',
            },
            max: {
              name: 'max',
              value: '41',
            },
          });
        });
      });
      describe('when parsing applications', () => {
        let parsedConfig: ReturnType<typeof parseFromConfigurationObject>['applications']['toto'];

        before(() => {
          const input = parseFromFiles([getTestFile('application.jdl')]);
          const jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          parsedConfig = jdlObject.applications.toto;
        });

        it('should parse it - snapshot', () => {
          expect(parsedConfig).toMatchInlineSnapshot(`
JDLApplication {
  "config": JDLApplicationConfiguration {
    "namespace": undefined,
    "options": {
      "baseName": StringJDLApplicationConfigurationOption {
        "name": "baseName",
        "quoted": false,
        "value": "toto",
      },
      "enableTranslation": BooleanJDLApplicationConfigurationOption {
        "name": "enableTranslation",
        "value": false,
      },
      "languages": ListJDLApplicationConfigurationOption {
        "name": "languages",
        "quoted": false,
        "value": Set {},
      },
      "packageName": StringJDLApplicationConfigurationOption {
        "name": "packageName",
        "quoted": false,
        "value": "com.mathieu.sample",
      },
    },
  },
  "entityNames": JDLApplicationEntities {
    "entityNames": Set {},
  },
  "namespaceConfigs": [],
  "options": JDLOptions {
    "optionSize": 0,
    "options": {},
  },
}
`);
        });
      });
      describe('when parsing deployments', () => {
        let deployment: ReturnType<typeof parseFromConfigurationObject>['deployments']['docker-compose'];

        before(() => {
          const input = parseFromFiles([getTestFile('deployments.jdl')]);
          const jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          deployment = jdlObject.deployments['docker-compose'];
        });

        it('should parse it - snapshot', () => {
          expect(deployment.appsFolders).toEqual(new Set(['tata', 'titi']));
          delete deployment.appsFolders;
          delete deployment.clusteredDbApps;

          expect(deployment).toMatchInlineSnapshot(`
JDLDeployment {
  "deploymentType": "docker-compose",
  "directoryPath": "../",
  "dockerRepositoryName": "test",
  "gatewayType": "SpringCloudGateway",
  "ingressDomain": undefined,
  "ingressType": undefined,
  "istio": undefined,
  "kubernetesServiceType": undefined,
  "monitoring": "no",
  "storageType": undefined,
}
`);
        });
      });
      describe('when parsing filtered entities', () => {
        let jdlObject;
        let filterOption: ReturnType<ReturnType<typeof parseFromConfigurationObject>['getOptionsForName']>[0];

        before(() => {
          const input = parseFromFiles([getTestFile('filtering_without_service.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          filterOption = jdlObject.getOptionsForName(unaryOptions.FILTER)[0];
        });

        it('should work', () => {
          expect(filterOption.entityNames.has('*')).toBe(true);
          expect(filterOption.excludedNames.has('B')).toBe(true);
        });
      });
      describe('when parsing entities with a custom client root folder', () => {
        describe('inside a microservice app', () => {
          let jdlObject;
          let clientRootFolderOption: any;

          before(() => {
            const input = parseFromFiles([getTestFile('simple_microservice_setup.jdl')]);
            jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MICROSERVICE,
              applicationName: 'ms',
            });
            clientRootFolderOption = jdlObject.getOptionsForName(binaryOptions.Options.CLIENT_ROOT_FOLDER)[0];
          });

          it('should set the microservice name as clientRootFolder', () => {
            expect(clientRootFolderOption.value).toBe('ms');
          });
        });
        describe('inside any other app', () => {
          let jdlObject;
          let clientRootFolderOption: any;

          before(() => {
            const input = parseFromFiles([getTestFile('client_root_folder.jdl')]);
            jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MONOLITH,
            });
            clientRootFolderOption = jdlObject.getOptionsForName(binaryOptions.Options.CLIENT_ROOT_FOLDER)[0];
          });

          it("should set the option's value", () => {
            expect(clientRootFolderOption.entityNames.has('*')).toBe(true);
            expect(clientRootFolderOption.excludedNames.has('C')).toBe(true);
            expect(clientRootFolderOption.value).toBe('test-root');
          });
        });
        describe('written in quotes', () => {
          it('should take the value without its quotes, and quote it again in the jdl', () => {
            const parse = (jdl: string) =>
              parseFromConfigurationObject({ parsedContent: parseFromContent(jdl), applicationType: APPLICATION_TYPE_MONOLITH });
            const jdlObject = parse('entity A\nclientRootFolder A with "../shared"');
            expect((jdlObject.getOptionsForName(binaryOptions.Options.CLIENT_ROOT_FOLDER)[0] as JDLBinaryOption).value).toBe('../shared');
            const reparsed = parse(jdlObject.toString());
            expect((reparsed.getOptionsForName(binaryOptions.Options.CLIENT_ROOT_FOLDER)[0] as JDLBinaryOption).value).toBe('../shared');
          });
        });
      });
      describe('when parsing a JDL inside a microservice app', () => {
        describe('without the microservice option in the JDL', () => {
          let jdlObject: ReturnType<typeof parseFromConfigurationObject>;
          let microserviceOption: AbstractJDLOption;

          before(() => {
            const input = parseFromFiles([getTestFile('no_microservice.jdl')]);
            jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MICROSERVICE,
              applicationName: 'toto',
            });
            microserviceOption = jdlObject.getOptionsForName(binaryOptions.Options.MICROSERVICE)[0];
          });

          it('should add it to every entity', () => {
            expect(jdlObject.getOptionQuantity()).toBe(2);
            expect(microserviceOption.entityNames).toEqual(new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G']));
          });
        });
        describe('with the microservice option in the JDL', () => {
          let jdlObject: ReturnType<typeof parseFromConfigurationObject>;
          let microserviceOption: AbstractJDLOption;

          before(() => {
            const input = parseFromFiles([getTestFile('simple_microservice_setup.jdl')]);
            jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MICROSERVICE,
              applicationName: 'toto',
            });
            microserviceOption = jdlObject.getOptionsForName(binaryOptions.Options.MICROSERVICE)[0];
          });

          it('does not automatically setup the microservice option', () => {
            expect(jdlObject.getOptionQuantity()).toBe(2);
            expect(microserviceOption.entityNames).toEqual(new Set(['A']));
          });
        });
      });
      describe('when parsing a JDL microservice application with entities', () => {
        let entityNames: string[];

        before(() => {
          const input = parseFromFiles([getTestFile('application_with_entities.jdl')]);
          const jdlObject = parseFromConfigurationObject({
            parsedContent: input,
          });
          entityNames = jdlObject.applications.MyApp.getEntityNames();
        });

        it('should add the application entities in the application object - snapshot', () => {
          expect(entityNames).toMatchInlineSnapshot(`
[
  "BankAccount",
]
`);
        });
      });
      describe('when parsing a relationship with no injected field', () => {
        let jdlObject;
        let relationshipOneToOne: JDLRelationship | undefined;
        let relationshipOneToMany: JDLRelationship | undefined;
        let relationshipManyToMany: JDLRelationship | undefined;

        before(() => {
          const input = parseFromFiles([getTestFile('no_injected_field.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_MONOLITH,
          });
          relationshipOneToOne = jdlObject.relationships.getOneToOne('OneToOne_A{b}_B{a}');
          relationshipOneToMany = jdlObject.relationships.getOneToMany('OneToMany_A{b}_B{a}');
          relationshipManyToMany = jdlObject.relationships.getManyToMany('ManyToMany_A{b}_B{a}');
        });

        it('should add a default one', () => {
          expect(relationshipOneToOne?.injectedFieldInTo).toBe('a');
          expect(relationshipOneToOne?.injectedFieldInFrom).toBe('b');
          expect(relationshipOneToMany?.injectedFieldInTo).toBe('a');
          expect(relationshipOneToMany?.injectedFieldInFrom).toBe('b');
          expect(relationshipManyToMany?.injectedFieldInTo).toBe('a');
          expect(relationshipManyToMany?.injectedFieldInFrom).toBe('b');
        });
      });
      describe('when parsing entities with annotations', () => {
        describe('that are not capitalized', () => {
          let entityA: JDLEntity;
          let entityB: JDLEntity;
          let entityC: JDLEntity;
          let fieldAnnotation: JDLField['options']['id'];
          let relationshipAnnotationOnSource: Record<string, any>;
          let relationshipAnnotationOnDestination: Record<string, any>;

          before(() => {
            const input = parseFromFiles([getTestFile('annotations.jdl')]);
            const jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MONOLITH,
            });
            entityA = jdlObject.entities.A;
            entityB = jdlObject.entities.B;
            entityC = jdlObject.entities.C;
            fieldAnnotation = jdlObject.entities.A.fields.name.options.id;
            relationshipAnnotationOnSource = jdlObject.relationships.getOneToMany('OneToMany_A{b}_B{a}')!.options.source;
            relationshipAnnotationOnDestination = jdlObject.relationships.getOneToMany('OneToMany_A{b}_B{a}')!.options.destination;
          });

          it('should set the annotations as options - snapshot', () => {
            expect(entityA.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "myCustomBinaryOption": "customValue",
  "myCustomUnaryOption": true,
  "service": "serviceClass",
  "skipClient": true,
}
`);
            expect(entityB.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "myCustomUnaryOption": true,
  "pagination": "pagination",
  "service": "serviceClass",
}
`);
            expect(entityC.annotations).toMatchInlineSnapshot(`
{
  "filter": true,
  "myCustomBinaryOption": "customValue2",
  "pagination": "pagination",
  "skipClient": true,
}
`);
            expect(fieldAnnotation).toBe(true);
            expect(relationshipAnnotationOnSource).toMatchInlineSnapshot(`
{
  "annotationOnSource": "toto",
}
`);
            expect(relationshipAnnotationOnDestination).toMatchInlineSnapshot(`
{
  "annotationOnDestination": true,
}
`);
          });
        });
        describe('that are capitalized', () => {
          let entityA: JDLEntity;
          let entityB: JDLEntity;
          let entityC: JDLEntity;
          let fieldAnnotation: JDLField['options']['id'];
          let relationshipAnnotationOnSource: Record<string, any>;
          let relationshipAnnotationOnDestination: Record<string, any>;

          before(() => {
            const input = parseFromFiles([getTestFile('capitalized_annotations.jdl')]);
            const jdlObject = parseFromConfigurationObject({
              parsedContent: input,
              applicationType: APPLICATION_TYPE_MONOLITH,
            });
            entityA = jdlObject.entities.A;
            entityB = jdlObject.entities.B;
            entityC = jdlObject.entities.C;
            fieldAnnotation = jdlObject.entities.A.fields.name.options.id;
            relationshipAnnotationOnSource = jdlObject.relationships.getOneToMany('OneToMany_A{b}_B{a}')!.options.source;
            relationshipAnnotationOnDestination = jdlObject.relationships.getOneToMany('OneToMany_A{b}_B{a}')!.options.destination;
          });

          it('should set the annotations as options with lower-case letters first - snapshot', () => {
            expect(entityA.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "myCustomBinaryOption": "customValue",
  "myCustomUnaryOption": true,
  "service": "serviceClass",
  "skipClient": true,
}
`);
            expect(entityB.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "myCustomUnaryOption": true,
  "paginate": "pagination",
  "service": "serviceClass",
}
`);
            expect(entityC.annotations).toMatchInlineSnapshot(`
{
  "filter": true,
  "myCustomBinaryOption": "customValue2",
  "paginate": "pagination",
  "skipClient": true,
}
`);
            expect(fieldAnnotation).toBe(true);
            expect(relationshipAnnotationOnSource).toMatchInlineSnapshot(`
{
  "annotationOnSource": true,
}
`);
            expect(relationshipAnnotationOnDestination).toMatchInlineSnapshot(`
{
  "annotationOnDestination": true,
}
`);
          });
        });
      });
      describe('when parsing a mix between annotations and regular options', () => {
        let entityA: JDLEntity;
        let entityB: JDLEntity;
        let entityC: JDLEntity;

        before(() => {
          const input = parseFromFiles([getTestFile('annotations_and_options.jdl')]);
          const jdlObject = parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_MONOLITH,
          });
          entityA = jdlObject.entities.A;
          entityB = jdlObject.entities.B;
          entityC = jdlObject.entities.C;
        });

        describe('correctly should set the options', () => {
          it('should set the annotations as options with lower-case letters first - snapshot', () => {
            expect(entityA.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "service": "serviceClass",
  "skipClient": true,
}
`);
            expect(entityB.annotations).toMatchInlineSnapshot(`
{
  "dto": "mapstruct",
  "paginate": "pagination",
  "service": "serviceClass",
}
`);
            expect(entityC.annotations).toMatchInlineSnapshot(`
{
  "embedded": true,
  "filter": true,
  "paginate": "pagination",
  "readOnly": true,
  "skipClient": true,
}
`);
          });
        });
      });
      describe('when having a pattern validation with a quote in it', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('pattern_validation_with_quote.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_MONOLITH,
          });
        });

        it('formats it', () => {
          expect(jdlObject.getEntity('Alumni').fields.firstName.validations.pattern.value).toBe(String.raw`(^[a-z ,.\'-]+$)`);
        });
      });
      describe('when parsing a JDL with the unique constraint', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('unique.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_MONOLITH,
          });
        });

        it('should accept it', () => {
          expect(jdlObject.entities.A.fields.myString.validations.unique).toBeDefined();
          expect(jdlObject.entities.A.fields.myInteger.validations.unique).toBeDefined();
        });
      });
      describe('when parsing a JDL relationship with built in entity enabled', () => {
        let jdlObject: ReturnType<typeof parseFromConfigurationObject>;

        before(() => {
          const input = parseFromFiles([getTestFile('relationship_built_in_entity.jdl')]);
          jdlObject = parseFromConfigurationObject({
            parsedContent: input,
            applicationType: APPLICATION_TYPE_MONOLITH,
          });
        });

        it('should set it', () => {
          expect(jdlObject.relationships.getOneToOne('OneToOne_A{b}_B')?.options.global).toEqual({
            builtInEntity: true,
          });
        });
      });
      describe('when parsing entity options in applications', () => {
        describe('if the entity list contains all the entities mentioned in options', () => {
          let optionsForFirstApplication: JDLOptions;
          let optionsForSecondApplication: JDLOptions;

          before(() => {
            const input = parseFromContent(`application {
  config {
    baseName testApp1
  }
  entities A, B, C
  readOnly A
  paginate * with pagination except C
  search C with couchbase
}

application {
  config {
    baseName testApp2
  }
  entities A, D
  readOnly D
}

entity A
entity B
entity C
entity D

skipClient D
`);
            const jdlObject = parseFromConfigurationObject({
              parsedContent: input,
            });
            optionsForFirstApplication = jdlObject.applications.testApp1.options;
            optionsForSecondApplication = jdlObject.applications.testApp2.options;
          });

          it('should parse them', () => {
            expect(optionsForFirstApplication.size()).toBe(3);
            expect(optionsForSecondApplication.size()).toBe(1);
          });
        });
      });
    });
    describe('when parsing an annotation repeated on an entity', () => {
      it('should refuse it with different values', () => {
        expect(() =>
          parseFromConfigurationObject({
            parsedContent: parseFromContent('@Dto(mapstruct)\n@Dto(no)\nentity A'),
          }),
        ).toThrow('The annotation @Dto of entity A is repeated with different values, it accepts only one.');
      });
      it('should accept it with the same value', () => {
        const jdlObject = parseFromConfigurationObject({
          parsedContent: parseFromContent('@Foo("a")\n@Foo("a")\n@Bar\nentity A'),
        });
        expect(jdlObject.entities.A.annotations).toEqual({ foo: 'a', bar: true });
      });
    });
    describe('when writing back an application with blueprint configs', () => {
      it('should write jdl that parses to the same configs', () => {
        const jdl = `application {
  config { baseName app blueprints [foo, bar] }
  config(foo) { text "a \\"b\\" c" name some.value count 2 negative -5 digits "8" enabled true items [x, y] }
  config(bar) { other "1.0" code 007 big 12345678901234567890 }
}`;
        const parse = (content: string) => parseFromConfigurationObject({ parsedContent: parseFromContent(content) });
        const reparsed = parseFromContent(parse(jdl).toString());
        expect(reparsed.applications[0].namespaceConfigs).toEqual({
          foo: { text: 'a "b" c', name: 'some.value', count: 2, negative: -5, digits: '8', enabled: true, items: ['x', 'y'] },
          bar: { other: '1.0', code: '007', big: '12345678901234567890' },
        });
      });
    });
  });
});
