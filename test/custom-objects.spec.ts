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

import BaseApplicationGenerator from '../generators/base-application/index.ts';
import CoreGenerator from '../generators/base-core/index.ts';
import BaseWorkspacesGenerator from '../generators/base-workspaces/index.ts';
import { mutateData } from '../lib/utils/object.ts';

import { defaultHelpers as helpers } from '#testing';

const { objectPriority } = CoreGenerator;

/** The order the priorities of a generator with a `service` custom object run in, by the base it extends. */
const bases = [
  {
    Generator: CoreGenerator,
    order: [
      'preparing',
      'loadingService service',
      'preparingService service',
      'postPreparingService service',
      'postPreparing',
      'default',
      'writing',
      'writingObjects service',
      'postWriting',
      'postWritingObjects service',
    ],
  },
  {
    Generator: BaseApplicationGenerator,
    order: [
      'preparing',
      'loadingService custom service',
      'preparingService custom service',
      'postPreparingService custom service',
      'postPreparing',
      'configuringEachEntity',
      'loadingEntities',
      'preparingEachEntity',
      'postPreparingEachEntity',
      'default',
      'writing',
      'writingObjects custom service',
      'postWriting',
      'postWritingObjects custom source service',
    ],
  },
  {
    Generator: BaseWorkspacesGenerator,
    order: [
      'preparing',
      'postPreparing',
      'loadingWorkspaces',
      'preparingWorkspaces',
      'loadingService deployment applications service',
      'preparingService deployment applications service',
      'postPreparingService deployment applications service',
      'default',
      'writing',
      'writingObjects deployment applications service',
      'postWriting',
      'postWritingObjects deployment applications service',
    ],
  },
];

describe('custom objects', () => {
  for (const { Generator, order } of bases) {
    describe(Generator.name, () => {
      const events: string[] = [];
      /** The priority, with the application or the deployment and its applications the phases of the object get. */
      const event = (priorityName: string, { application, deployment, applications, source, service }: any = {}) =>
        [
          priorityName,
          application?.baseName,
          deployment && 'deployment',
          applications && 'applications',
          source && 'source',
          Array.isArray(service) && 'service',
        ]
          .filter(Boolean)
          .join(' ');

      class CustomGenerator extends (Generator as typeof CoreGenerator) {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service' }] });
        }

        get service() {
          return this.getContextData('test:service', { factory: () => [{}] });
        }

        async beforeQueue() {
          if (this instanceof BaseApplicationGenerator) {
            await this.dependsOnBootstrap('app');
          }
        }

        get [CoreGenerator.PREPARING]() {
          return { preparing: () => events.push('preparing') };
        }

        get [objectPriority('service', 'loading')]() {
          return { loading: (arg: any) => events.push(event('loadingService', arg)) };
        }

        get [objectPriority('service', 'preparing')]() {
          return { preparing: (arg: any) => events.push(event('preparingService', arg)) };
        }

        get [objectPriority('service', 'postPreparing')]() {
          return { postPreparing: (arg: any) => events.push(event('postPreparingService', arg)) };
        }

        get [CoreGenerator.POST_PREPARING]() {
          return { postPreparing: () => events.push('postPreparing') };
        }

        get [BaseApplicationGenerator.CONFIGURING_EACH_ENTITY]() {
          return { configuring: () => events.push('configuringEachEntity') };
        }

        get [BaseApplicationGenerator.LOADING_ENTITIES]() {
          return { loading: () => events.push('loadingEntities') };
        }

        get [BaseApplicationGenerator.PREPARING_EACH_ENTITY]() {
          return { preparing: () => events.push('preparingEachEntity') };
        }

        get [BaseApplicationGenerator.POST_PREPARING_EACH_ENTITY]() {
          return { postPreparing: () => events.push('postPreparingEachEntity') };
        }

        get [BaseWorkspacesGenerator.LOADING_WORKSPACES]() {
          return { loading: () => events.push('loadingWorkspaces') };
        }

        get [BaseWorkspacesGenerator.PREPARING_WORKSPACES]() {
          return { preparing: () => events.push('preparingWorkspaces') };
        }

        get [CoreGenerator.DEFAULT]() {
          return { default: () => events.push('default') };
        }

        get [CoreGenerator.WRITING_OBJECTS]() {
          return { writing: (arg: any) => events.push(event('writingObjects', arg)) };
        }

        get [CoreGenerator.WRITING]() {
          return { writing: () => events.push('writing') };
        }

        get [CoreGenerator.POST_WRITING]() {
          return { postWriting: () => events.push('postWriting') };
        }

        get [CoreGenerator.POST_WRITING_OBJECTS]() {
          return { postWriting: (arg: any) => events.push(event('postWritingObjects', arg)) };
        }
      }

      before(async () => {
        await helpers
          .run(CustomGenerator)
          .withJHipsterGenerators({ useDefaultMocks: true })
          .withJHipsterConfig({ baseName: 'custom', skipUserManagement: true }, [{ name: 'One' }]);
      });

      it('runs the phases of the object in order', () => {
        expect(events).toEqual(order);
      });
    });
  }

  describe('base-core with several generators', () => {
    let events: string[];

    /** A generator with a `service` custom object, shared by the generators, recording its phases. */
    const createServiceGenerator = (generatorName: string, compose?: string) =>
      class extends CoreGenerator {
        constructor(args: any, options: any, features: any) {
          super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service' }] });
        }

        get service() {
          return this.getContextData('test:service', { factory: () => [{}] });
        }

        async beforeQueue() {
          if (compose) {
            await this.composeWith(compose);
          }
        }

        get [CoreGenerator.PREPARING]() {
          return {
            preparing() {
              events.push(`${generatorName} preparing`);
            },
          };
        }

        get [objectPriority('service', 'loading')]() {
          return {
            loading({ service: [service] }: any) {
              service.loadedBy = [...(service.loadedBy ?? []), generatorName];
              events.push(`${generatorName} loading`);
            },
          };
        }

        get [objectPriority('service', 'preparing')]() {
          return {
            preparing({ service: [service] }: any) {
              service.preparedBy ??= generatorName;
              events.push(`${generatorName} preparing ${service.loadedBy.join(', ')}`);
            },
          };
        }

        get [objectPriority('service', 'postPreparing')]() {
          return {
            postPreparing({ service: [service] }: any) {
              events.push(`${generatorName} post preparing ${service.preparedBy}`);
            },
          };
        }

        get [CoreGenerator.POST_PREPARING]() {
          return {
            postPreparing() {
              events.push(`${generatorName} post preparing`);
            },
          };
        }
      };

    before(async () => {
      events = [];
      await helpers
        .run(createServiceGenerator('first', 'jhipster-foo:second'))
        .withGenerators([[createServiceGenerator('second'), { namespace: 'jhipster-foo:second' }]]);
    });

    it('runs the phases of the object between the preparing and the post preparing priorities, the object shared', () => {
      expect(events).toEqual([
        'first preparing',
        'second preparing',
        'first loading',
        'second loading',
        'first preparing first, second',
        'second preparing first, second',
        // The first generator prepared the object first.
        'first post preparing first',
        'second post preparing first',
        'first post preparing',
        'second post preparing',
      ]);
    });

    it('gives the priority name of a phase', () => {
      expect(objectPriority('service', 'loading')).toBe('>loadingService');
      expect(objectPriority('service', 'preparing')).toBe('>preparingService');
      expect(objectPriority('service', 'postPreparing')).toBe('>postPreparingService');
      expect(CoreGenerator.WRITING_OBJECTS).toBe('>writingObjects');
      expect(CoreGenerator.POST_WRITING_OBJECTS).toBe('>postWritingObjects');
    });

    it('fails when the generator does not implement the getter of the object', async () => {
      await expect(
        helpers.run(
          class extends CoreGenerator {
            constructor(args: any, options: any, features: any) {
              super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service' }] });
            }

            get [objectPriority('service', 'loading')]() {
              return { loading() {} };
            }
          },
        ),
      ).rejects.toThrow(/declares the custom object service without a service getter/);
    });

    it('fails when the getter of the object does not give an array', async () => {
      await expect(
        helpers.run(
          class extends CoreGenerator {
            constructor(args: any, options: any, features: any) {
              super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service' }] });
            }

            get service() {
              return {};
            }

            get [objectPriority('service', 'loading')]() {
              return { loading() {} };
            }
          },
        ),
      ).rejects.toThrow(/The service getter of the generator .* must give an array of objects/);
    });

    describe('with a default reading a property another generator sets later', () => {
      let label: string;

      const createGenerator = (preparing: (service: any) => void, compose?: string) =>
        class extends CoreGenerator {
          constructor(args: any, options: any, features: any) {
            super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service' }] });
          }

          get service() {
            return this.getContextData('test:service', { factory: () => [{}] });
          }

          async beforeQueue() {
            if (compose) {
              await this.composeWith(compose);
            }
          }

          get [objectPriority('service', 'loading')]() {
            return {
              loading({ service: [service] }: any) {
                service.name = 'Book';
              },
            };
          }

          get [objectPriority('service', 'preparing')]() {
            return {
              preparing({ service: [service] }: any) {
                preparing(service);
              },
            };
          }

          get [objectPriority('service', 'postPreparing')]() {
            return {
              postPreparing({ service: [service] }: any) {
                ({ label } = service);
              },
            };
          }
        };

      before(async () => {
        await helpers
          .run(
            createGenerator(
              service => mutateData(service, { __override__: false, label: ({ className }: any) => `${className} label` }),
              'jhipster-foo:second',
            ),
          )
          .withGenerators([
            [
              createGenerator(service => {
                service.className = `${service.name}Service`;
              }),
              { namespace: 'jhipster-foo:second' },
            ],
          ]);
      });

      it('waits for the property and applies the default before the post preparing', () => {
        expect(label).toBe('BookService label');
      });
    });
  });

  describe('objects of the application', () => {
    const objects = {
      OrderCheckout: {
        type: 'service',
        documentation: 'The checkout of a cart.',
        fields: [
          { name: 'placeOrder', type: { $ref: '#/objects/PlaceOrder' }, documentation: 'Places the order of a cart.' },
          { name: 'quote', type: { $ref: '#/objects/CalculateQuote' } },
        ],
      },
      PlaceOrder: {
        type: 'operation',
        annotations: { returns: { $ref: '.jhipster/Order.json' } },
        fields: [
          { name: 'cartId', type: 'Long', validations: { required: true } },
          { name: 'coupon', type: { $ref: '#/objects/Coupon' } },
        ],
      },
      CalculateQuote: {
        type: 'operation',
        annotations: { get: true, returns: [{ $ref: '#/objects/Quote' }] },
        fields: [{ name: 'cartId', type: 'Long', validations: { required: true } }],
      },
      Quote: {
        type: 'record',
        fields: [
          { name: 'total', type: 'BigDecimal' },
          { name: 'lines', type: [{ $ref: '#/objects/QuoteLine' }] },
          { name: 'tags', type: ['String'] },
          { name: 'parent', type: { $ref: '#/objects/Quote' } },
        ],
      },
      QuoteLine: { type: 'record', fields: [{ name: 'amount', type: 'BigDecimal' }] },
      DiscountedQuote: {
        type: 'record',
        fields: [
          {
            name: 'quote',
            type: {
              $ref: '#/objects/Quote',
              documentation: 'The quote with a discount.',
              fields: [
                { name: 'discount', type: 'BigDecimal' },
                { name: 'total', type: 'Long' },
              ],
            },
          },
        ],
      },
      Coupon: { type: 'record', fields: [{ name: 'code', type: 'String', validations: { maxlength: 20 } }] },
      // Fields by name instead of a list, refused.
      FieldsByName: { type: 'legacy', fields: { code: { type: 'String' } } },
      FieldWithoutName: { type: 'legacy', fields: [{ name: 'code', type: 'String' }, { type: 'String' }] },
    };
    /** The field of an object by its name. */
    const fieldOf = (object: { fields?: { name: string; type: any }[] }, name: string) => object.fields?.find(field => field.name === name);
    let services: any[];
    let writtenServices: string[];
    let generator: BaseApplicationGenerator;
    let order: any;

    class ServiceGenerator extends BaseApplicationGenerator {
      constructor(args: any, options: any, features: any) {
        super(args, options, { ...features, queueCommandTasks: false, customObjects: [{ name: 'service', before: 'default' }] });
      }

      async beforeQueue() {
        await this.dependsOnBootstrap('app');
      }

      declare readonly customObjectNames: readonly ['service'];

      get service(): { name: string }[] {
        return this.findObjects('service');
      }

      get [BaseApplicationGenerator.WRITING_OBJECTS]() {
        return this.asWritingObjectsTaskGroup({
          writeServices({ service }) {
            // The objects come with the type of their getter.
            writtenServices = service.map(({ name }) => name);
            // @ts-expect-error the type of the getter
            const wrong: number = service[0].name;
            return wrong;
          },
        });
      }

      get [objectPriority('service', 'preparing')]() {
        return {
          preparing(this: BaseApplicationGenerator, { service }: any) {
            services = service;
            generator = this;
          },
        };
      }

      get [BaseApplicationGenerator.DEFAULT]() {
        return {
          default({ entities }: any) {
            order = entities.find((entity: any) => entity.name === 'Order');
          },
        };
      }
    }

    before(async () => {
      await helpers
        .run(ServiceGenerator)
        .withJHipsterGenerators({ useDefaultMocks: true })
        .withFiles({
          '.yo-rc.json': { 'generator-jhipster': { baseName: 'shop', skipUserManagement: true, entities: ['Order'] }, objects },
          '.jhipster/Order.json': { name: 'Order', fields: [{ fieldName: 'total', fieldType: 'BigDecimal' }] },
        });
    });

    it('gives the objects of the type of the custom object', () => {
      expect(services.map(service => service.name)).toEqual(['OrderCheckout']);
      expect(generator.findObjects('record').map(record => record.name)).toEqual(['Coupon', 'DiscountedQuote', 'Quote', 'QuoteLine']);
    });

    it('gives the objects to the writing objects priority, with their type', () => {
      expect(writtenServices).toEqual(['OrderCheckout']);
    });

    it('gives the configuration of an object as declared', () => {
      expect(generator.getObjectConfig('PlaceOrder')).toEqual(objects.PlaceOrder);
      expect(generator.getObjectConfig('Unknown')).toBeUndefined();
    });

    it('embeds the referenced objects, the same instance wherever they are referenced', () => {
      const [checkout] = services;
      const placeOrder = generator.getObject('PlaceOrder');
      expect(fieldOf(checkout, 'placeOrder')!.type).toBe(placeOrder);
      expect(fieldOf(placeOrder, 'coupon')!.type).toBe(generator.getObject('Coupon'));
      expect(fieldOf(checkout, 'quote')!.type.annotations.returns).toEqual([generator.getObject('Quote')]);
      expect(fieldOf(checkout, 'quote')!.type.annotations.returns[0]).toBe(generator.getObject('Quote'));
    });

    it('embeds the referenced entities, the entities the application prepares', () => {
      expect(generator.getObject('PlaceOrder').annotations!.returns).toBe(order);
      expect(order.entityClass).toBe('Order');
    });

    it('keeps the lists and the types of the JDL', () => {
      const quote = generator.getObject('Quote');
      expect(fieldOf(quote, 'lines')!.type).toEqual([generator.getObject('QuoteLine')]);
      expect(fieldOf(quote, 'lines')!.type[0]).toBe(generator.getObject('QuoteLine'));
      expect(fieldOf(quote, 'tags')!.type).toEqual(['String']);
      expect(fieldOf(quote, 'total')!.type).toBe('BigDecimal');
    });

    it('keeps the fields in the order they are declared', () => {
      expect(generator.getObject('Quote').fields!.map(field => field.name)).toEqual(['total', 'lines', 'tags', 'parent']);
    });

    it('embeds an object referencing itself', () => {
      const quote = generator.getObject('Quote');
      expect(fieldOf(quote, 'parent')!.type).toBe(quote);
    });

    it('merges the fields next to a reference over a copy of the referenced object', () => {
      const quote = generator.getObject('Quote');
      const discounted = fieldOf(generator.getObject('DiscountedQuote'), 'quote')!.type;
      expect(discounted).not.toBe(quote);
      expect(discounted.name).toBe('Quote');
      expect(discounted.documentation).toBe('The quote with a discount.');
      // Merged by their name, in the order of the referenced object, the new ones at the end.
      expect(discounted.fields.map((field: { name: string }) => field.name)).toEqual(['total', 'lines', 'tags', 'parent', 'discount']);
      expect(fieldOf(discounted, 'total')!.type).toBe('Long');
      expect(fieldOf(discounted, 'discount')!.type).toBe('BigDecimal');
      // The objects the referenced one references are kept, and the referenced object is not changed.
      expect(fieldOf(discounted, 'lines')!.type[0]).toBe(generator.getObject('QuoteLine'));
      expect(fieldOf(discounted, 'parent')!.type).toBe(quote);
      expect(quote.documentation).toBeUndefined();
      expect(fieldOf(quote, 'total')!.type).toBe('BigDecimal');
      expect(fieldOf(quote, 'discount')).toBeUndefined();
    });

    it('fails for an object not declared', () => {
      expect(() => generator.getObject('Unknown')).toThrow(/The object Unknown is not declared/);
    });

    it('fails for an object with fields by name instead of a list', () => {
      expect(() => generator.getObject('FieldsByName')).toThrow(/The fields of the object FieldsByName .* must be a list/);
    });

    it('fails for an object with a field without its name', () => {
      expect(() => generator.getObject('FieldWithoutName')).toThrow(/The fields of the object FieldWithoutName .* with their name/);
    });

    it('fails to declare an object whose name is not a name of the JDL', () => {
      expect(() => generator.setObjectConfig('1Quote', { type: 'record' })).toThrow(/The object 1Quote cannot be declared/);
      expect(generator.getObjectConfig('1Quote')).toBeUndefined();
    });

    it('declares an object whose name starts with an underscore', () => {
      generator.setObjectConfig('_1Quote', { type: 'record' });
      expect(generator.getObjectConfig('_1Quote')).toEqual({ type: 'record' });
    });
  });
});
