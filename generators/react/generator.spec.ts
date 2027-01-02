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
import { basename } from 'node:path';

import { clientFrameworkTypes } from '../../lib/jhipster/index.ts';
import { asPostWritingTask } from '../base-application/support/task-type-inference.ts';
import type { Application as ClientApplication, Entity as ClientEntity } from '../client/index.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import Generator from './index.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import {
  basicHelpers,
  buildClientSamples,
  defaultHelpers as helpers,
  entitiesClientSamples as entities,
  entitiesWithEmbeddedRelationship,
  runResult,
} from '#testing';

const generator = basename(import.meta.dirname);

const { REACT: clientFramework } = clientFrameworkTypes;
const commonConfig = { clientFramework, nativeLanguage: 'en', languages: ['fr', 'en'] };

const testSamples = buildClientSamples(commonConfig);

const clientAdminFiles = (clientSrcDir: string) => [
  `${clientSrcDir}app/modules/administration/configuration/configuration.tsx`,
  `${clientSrcDir}app/modules/administration/health/health.tsx`,
  `${clientSrcDir}app/modules/administration/health/health-modal.tsx`,
  `${clientSrcDir}app/modules/administration/metrics/metrics-details-modal.tsx`,
  `${clientSrcDir}app/modules/administration/metrics/metrics.tsx`,
  `${clientSrcDir}app/modules/administration/logs/logs.tsx`,
];

describe(`generator - ${clientFramework}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('backend type', () => {
    const run = (config: Record<string, unknown>) =>
      helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators()
        .withMockedSource()
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withJHipsterConfig({ clientFramework, ...config });

    it('should compose with client:spring-boot for Spring Boot', async () => {
      await run({});
      expect(runResult.getComposedGenerators()).toContain('jhipster:client:spring-boot');
    });

    it('should not compose with client:spring-boot for another backend', async () => {
      await run({ backendType: 'Other' });
      expect(runResult.getComposedGenerators()).not.toContain('jhipster:client:spring-boot');
    });
  });
  checkEnforcements({ client: true }, generator);

  it('samples matrix should match snapshot', () => {
    expect(testSamples).toMatchSnapshot();
  });

  Object.entries(testSamples).forEach(([name, sampleConfig]) => {
    const { clientRootDir = '' } = sampleConfig;

    describe(name, () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig(sampleConfig, entities)
          .withSharedApplication({
            gatewayServicesApiAvailable: sampleConfig.applicationType === 'gateway',
            getWebappTranslation: () => 'translations',
          })
          .withMockedSource()
          .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
      });

      it('should match generated files snapshot', () => {
        expect(runResult.getStateSnapshot()).toMatchSnapshot();
      });

      it('should match application snapshot', () => {
        const { application } = runResult;
        expect(application).toMatchSnapshot({
          addLanguageCallbacks: expect.any(Array),
          customizeTemplatePaths: expect.any(Array),
          dockerComposeFiles: expect.any(Object),
          dockerContainers: expect.any(Object),
          entities: expect.any(Array),
          initialUsers: expect.any(Array),
          languages: expect.any(Array),
          javaNodeBuildPaths: expect.any(Array),
          jhipsterPackageJson: expect.any(Object),
          nodeDependencies: expect.any(Object),
          prettierExtensions: expect.any(Array),
          prettierFolders: expect.any(Array),
          supportedLanguages: expect.any(Array),
          ...(application?.generateBuiltInUserEntity ?
            {
              user: expect.any(Object),
            }
          : {}),
          ...(application?.generateBuiltInAuthorityEntity ?
            {
              authority: expect.any(Object),
            }
          : {}),
          ...(application?.generateUserManagement ?
            {
              userManagement: expect.any(Object),
            }
          : {}),
          ...(application?.enableTranslation ?
            {
              languagesToGenerateDefinition: expect.any(Array),
            }
          : {}),
        });
      });

      it('should match source calls snapshot', () => {
        expect(runResult.sourceCallsArg).toMatchSnapshot();
      });
      it('contains correct clientFramework', () => {
        runResult.assertFileContent('.yo-rc.json', new RegExp(`"clientFramework": "${clientFramework}"`));
      });
      it('should not contain version placeholders at package.json', () => {
        runResult.assertNoFileContent(`${clientRootDir}package.json`, /VERSION_MANAGED_BY_CLIENT_COMMON/);
        runResult.assertNoFileContent(`${clientRootDir}package.json`, /VERSION_MANAGED_BY_CLIENT_ANGULAR/);
        runResult.assertNoFileContent(`${clientRootDir}package.json`, /VERSION_MANAGED_BY_CLIENT_REACT/);
        runResult.assertNoFileContent(`${clientRootDir}package.json`, /VERSION_MANAGED_BY_CLIENT_VUE/);
      });
      if (sampleConfig.applicationType === 'microservice') {
        it('should share application modules by absolute path', () => {
          runResult.assertFileContent(`${clientRootDir}module-federation.config.ts`, 'import: fileURLToPath(new URL(`./');
        });
        it('should not share the locale reducer, so the microfrontend registers its own translations', () => {
          runResult.assertNoFileContent(`${clientRootDir}module-federation.config.ts`, "'app/shared/reducers/locale'");
        });
        it('should share application modules in the dev server and the build - snapshot', () => {
          expect(runResult.getSnapshot('**/module-federation.config.ts')).toMatchSnapshot();
        });
      }

      describe('withAdminUi', () => {
        const { applicationType, withAdminUi, enableTranslation } = sampleConfig;
        const clientSrcDir = `${clientRootDir}${clientRootDir ? 'src/' : CLIENT_MAIN_SRC_DIR}`;
        const generateAdminUi = withAdminUi;
        const adminUiComponents = generateAdminUi ? 'should generate admin ui components' : 'should not generate admin ui components';

        it(adminUiComponents, () => {
          const assertion = (file: string | string[]) => (generateAdminUi ? runResult.assertFile(file) : runResult.assertNoFile(file));
          assertion(clientAdminFiles(clientSrcDir));
        });

        if (applicationType !== 'microservice') {
          const adminUiRoutingTitle = generateAdminUi ? 'should generate admin related code' : 'should not generate admin related code';
          const assertion = (file: string, content: string) =>
            generateAdminUi ? runResult.assertFileContent(file, content) : runResult.assertNoFileContent(file, content);

          it(adminUiRoutingTitle, () => {
            assertion(
              `${clientSrcDir}app/modules/administration/administration.reducer.ts`,
              'logs: {\n' +
                '    loggers: [] as Log[],\n' +
                '  },\n' +
                '  health: [] as HealthCheck[],\n' +
                '  metrics: [] as MetricsSection[],\n' +
                '  configuration: [] as ConfigurationSection[],',
            );

            if (enableTranslation) {
              assertion(
                `${clientSrcDir}app/shared/layout/menus/admin.tsx`,
                '    <MenuItem icon="gauge-high" to="/admin/metrics">\n' +
                  '      <Translate contentKey="global.menu.admin.metrics">Metrics</Translate>\n' +
                  '    </MenuItem>\n' +
                  '    <MenuItem icon="heart" to="/admin/health">\n' +
                  '      <Translate contentKey="global.menu.admin.health">Health</Translate>\n' +
                  '    </MenuItem>\n' +
                  '    <MenuItem icon="gears" to="/admin/configuration">\n' +
                  '      <Translate contentKey="global.menu.admin.configuration">Configuration</Translate>\n' +
                  '    </MenuItem>\n' +
                  '    <MenuItem icon="list-check" to="/admin/logs">\n' +
                  '      <Translate contentKey="global.menu.admin.logs">Logs</Translate>\n' +
                  '    </MenuItem>',
              );
            }
          });
        }
      });
    });
  });

  describe('with a composite primary key', () => {
    it('should reject it', async () => {
      await expect(
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators()
          .withMockedSource()
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withJHipsterConfig({ clientFramework }, [
            {
              name: 'OrderLine',
              changelogDate: '20160926101210',
              fields: [
                { fieldName: 'orderId', fieldType: 'Long', options: { id: true } },
                { fieldName: 'lineNumber', fieldType: 'Integer', options: { id: true } },
              ],
            },
          ]),
      ).rejects.toThrow('Composite primary keys are not supported by the React client yet (entity OrderLine).');
    });
  });

  describe('migration', () => {
    describe('webpack application', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ clientFramework, jhipsterVersion: '9.2.0', clientBundler: 'webpack', devServerPort: 9060 })
          .commitFiles()
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withSkipWritingPriorities()
          .withMockedJHipsterGenerators();
      });

      it('should remove clientBundler and reset devServerPort', () => {
        runResult.assertJHipsterConfigContent({
          clientBundler: undefined,
          devServerPort: 9000,
        });
      });
    });
  });

  describe('entity with a relationship to an embedded entity', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework, databaseType: 'mongodb' }, entitiesWithEmbeddedRelationship)
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should generate the embedded entity model', () => {
      runResult.assertFile(`${CLIENT_MAIN_SRC_DIR}app/shared/model/embedded-entity.model.ts`);
    });

    it('should not generate ui files for the embedded entity', () => {
      runResult.assertNoFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity.reducer.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity-update.tsx`,
      ]);
    });

    it('should not use the embedded entity reducer at the update component', () => {
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded-update.tsx`,
        'embedded-entity.reducer',
      );
    });

    it('should not render the embedded relationship at list and detail components', () => {
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded.tsx`,
        'embeddedRelationship',
      );
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded-detail.tsx`,
        'embeddedRelationship',
      );
    });
  });

  describe('entity without rest layer', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework }, [
          { name: 'WithRest', changelogDate: '20220129000100', fields: [{ fieldName: 'name', fieldType: 'String' }] },
          {
            name: 'ModelOnly',
            changelogDate: '20220129000200',
            // An entity option the server generator declares.
            ...{ entityRestLayer: false },
            fields: [{ fieldName: 'name', fieldType: 'String' }],
          },
        ])
        // The server bootstrap tells which entities have the client model only, like the application does.
        .withTask('composing', async function () {
          await this.dependsOnBootstrap('server');
        })
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should generate the client model only', () => {
      runResult.assertFile(`${CLIENT_MAIN_SRC_DIR}app/shared/model/model-only.model.ts`);
      runResult.assertNoFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-detail.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-update.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-delete-dialog.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.reducer.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/index.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-reducer.spec.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.spec.tsx`,
      ]);
    });

    it('should generate the pages of the entity with rest layer', () => {
      runResult.assertFile([
        `${CLIENT_MAIN_SRC_DIR}app/shared/model/with-rest.model.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/with-rest/with-rest.tsx`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/with-rest/with-rest.reducer.ts`,
      ]);
    });

    it('should add only the entity with rest layer to the client', () => {
      expect(runResult.sourceCallsArg.addEntitiesToClient).toEqual([
        { application: 'Application[jhipster]', entities: ['Entity[UserManagement]', 'Entity[Authority]', 'Entity[WithRest]'] },
      ]);
    });
  });

  describe('entity with quotes in validation patterns', () => {
    before(async () => {
      // Prettier is required: an invalid string literal fails to parse.
      await basicHelpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework, skipServer: true }, [
          {
            name: 'Alumni',
            fields: [
              {
                fieldName: 'firstName',
                fieldType: 'String',
                fieldValidateRules: ['pattern'],
                fieldValidateRulesPattern: "(^[a-z ,.'-]+$)",
              },
              {
                fieldName: 'lastName',
                fieldType: 'String',
                fieldValidateRules: ['pattern'],
                fieldValidateRulesPattern: String.raw`(^[a-z ,.\'-]+$)`,
              },
              { fieldName: 'path', fieldType: 'String', fieldValidateRules: ['pattern'], fieldValidateRulesPattern: String.raw`^/a\/b$` },
              {
                fieldName: 'code',
                fieldType: 'String',
                fieldValidateRules: ['pattern'],
                fieldValidateRulesPattern: String.raw`^[0-9/.\-]*$`,
              },
            ],
          },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should give the pattern to new RegExp as a valid string literal', () => {
      const updateFile = `${CLIENT_MAIN_SRC_DIR}app/entities/alumni/alumni-update.tsx`;
      runResult.assertFileContent(updateFile, String.raw`value: new RegExp("(^[a-z ,.'-]+$)"), // NOSONAR`);
      runResult.assertFileContent(updateFile, String.raw`pattern: "(^[a-z ,.'-]+$)"`);
      runResult.assertFileContent(updateFile, String.raw`value: new RegExp("(^[a-z ,.\\'-]+$)"), // NOSONAR`);
      runResult.assertFileContent(updateFile, String.raw`pattern: "(^[a-z ,.\\'-]+$)"`);
      runResult.assertFileContent(updateFile, String.raw`value: new RegExp("^/a\\/b$"), // NOSONAR`);
      runResult.assertFileContent(updateFile, String.raw`pattern: "^/a\\/b$"`);
      runResult.assertFileContent(updateFile, String.raw`value: new RegExp("^[0-9/.\\-]*$"), // NOSONAR`);
    });
  });

  describe('entity authorities', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedSource()
        .withJHipsterConfig({ clientFramework, skipServer: true }, [
          { name: 'Plain', fields: [{ fieldName: 'name', fieldType: 'String' }] },
          {
            name: 'Guarded',
            annotations: { entityAuthority: 'ROLE_EDITOR', entityReadAuthority: 'ROLE_VIEWER' },
            fields: [{ fieldName: 'name', fieldType: 'String' }],
          },
          { name: 'Open', annotations: { entityAuthority: '' }, fields: [{ fieldName: 'name', fieldType: 'String' }] },
          { name: 'Viewed', annotations: { entityReadAuthority: 'ROLE_VIEWER' }, fields: [{ fieldName: 'name', fieldType: 'String' }] },
        ]);
    });

    it('should prepare the authorities of the routes of an entity, the ones reading it with the ones writing it', () => {
      expect(runResult.entities!.Guarded).toMatchObject({
        entityReactAuthorities: "'ROLE_EDITOR'",
        entityReactReadAuthorities: "'ROLE_EDITOR', 'ROLE_VIEWER'",
        entityReactRoutesAuthorities: "'ROLE_EDITOR', 'ROLE_VIEWER'",
      });
    });

    it('should prepare ROLE_USER for the routes of an entity without authorities', () => {
      expect(runResult.entities!.Plain).toMatchObject({
        entityReactAuthorities: "'ROLE_USER'",
        entityReactReadAuthorities: "'ROLE_USER'",
      });
    });

    it('should prepare the reading authorities alone for the routes reading an entity declaring only them', () => {
      expect(runResult.entities!.Viewed).toMatchObject({
        entityReactAuthorities: "'ROLE_USER'",
        entityReactReadAuthorities: "'ROLE_VIEWER'",
        entityReactRoutesAuthorities: "'ROLE_USER', 'ROLE_VIEWER'",
      });
    });

    it('should prepare no authorities for the routes of an entity declaring empty ones', () => {
      expect(runResult.entities!.Open).toMatchObject({ entityReactAuthorities: undefined, entityReactReadAuthorities: undefined });
    });
  });

  describe('oauth2 login url', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework, skipServer: true, authenticationType: 'oauth2' })
        .withMockedGenerators(['jhipster:common']);
    });

    it('should navigate to the sign-in route by path', () => {
      // react-router's navigate() treats a protocol-relative url as a path.
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/shared/util/url-utils.ts`, "export const getLoginUrl = () => '/sign-in';");
    });
  });

  describe('addClientStyle needle api', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({
          clientFramework: 'react',
          skipServer: true,
        })
        .withTask(
          'postWriting',
          asPostWritingTask(({ source }) => {
            source.addClientStyle!({ style: '@import without-comment' });
            source.addClientStyle!({ style: '@import with-comment', comment: 'my comment' });
          }),
        );
    });

    it('Assert app.scss is updated', () => {
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/app.scss`, '@import without-comment');
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/app.scss`, '@import with-comment');
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/app.scss`,
        '* ==========================================================================\n' +
          'my comment\n' +
          '========================================================================== */\n',
      );
    });
  });

  describe('addEntitiesToClient needle api', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({
          clientFramework: 'react',
          enableTranslation: false,
        })
        .withTask(
          'postWriting',
          asPostWritingTask<ClientEntity, ClientApplication>(({ application, source }) => {
            source.addEntitiesToClient({
              application,
              entities: [
                {
                  entityAngularName: 'entityName',
                  entityPage: 'entityPage',
                  entityUrl: 'entityUrl',
                  entityInstance: 'entityInstance',
                  entityFolderName: 'entityFolderName',
                  entityFileName: 'entityFileName',
                  entityNameHumanized: 'Router Name',
                } as ClientEntity,
              ],
            });
          }),
        );
    });

    it('Assert entity is added to module', () => {
      const indexModulePath = `${CLIENT_MAIN_SRC_DIR}app/entities/routes.tsx`;
      const indexReducerPath = `${CLIENT_MAIN_SRC_DIR}app/entities/reducers.ts`;

      runResult.assertFileContent(indexModulePath, "import entityName from './entityFolderName';");
      runResult.assertFileContent(indexModulePath, '<Route path="/entityUrl/*" element={<entityName />} />');

      runResult.assertFileContent(indexReducerPath, "import entityInstance from 'app/entities/entityFolderName/entityFileName.reducer';");
      runResult.assertFileContent(indexReducerPath, 'entityInstance,');
    });

    it('Assert entity is added to menu', () => {
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/menu.tsx`,
        /<MenuItem icon="asterisk" to="\/entityPage">\n( *)Router Name\n( *)<\/MenuItem>/,
      );
    });
  });

  describe('runtime dependencies', () => {
    for (const enableTranslation of [true, false]) {
      describe(`with enableTranslation ${enableTranslation}`, () => {
        before(async () => {
          await helpers
            .runJHipster(generator)
            .withJHipsterConfig({ ...commonConfig, skipServer: true, enableTranslation })
            .withSharedApplication({ getWebappTranslation: () => 'translations' })
            .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
        });

        it('should list the libraries imported by application code as dependencies', () => {
          const { dependencies = {}, devDependencies = {} } = runResult.fs.readJSON(`${runResult.cwd}/package.json`) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
          };
          const { nodeDependencies } = runResult.application!;
          expect(dependencies['react-infinite-scroll-component']).toBe(nodeDependencies['react-infinite-scroll-component']);
          expect(dependencies.deepmerge).toBe(enableTranslation ? nodeDependencies.deepmerge : undefined);
          expect(devDependencies['react-infinite-scroll-component']).toBeUndefined();
          expect(devDependencies.deepmerge).toBeUndefined();
        });
      });
    }
  });

  describe('microfrontend translations', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ ...commonConfig, applicationType: 'microservice', enableTranslation: true })
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should keep the translations registered by the host when registering its own - snapshot', () => {
      expect(runResult.getSnapshot('**/app/shared/reducers/locale*.ts')).toMatchSnapshot();
    });
  });

  describe('with the documentation of the fields', () => {
    const documentations = [
      ['plain', 'The plain name', 'The plain name'],
      ['quoted', `The "short" name, it's short`, `The "short" name, it's short`],
      ['braces', String.raw`like \d{4}`, String.raw`{"like \\d{4}"}`],
      ['signs', 'a < b & c > d', '{"a < b & c > d"}'],
      ['lines', String.raw`one\ntwo`, String.raw`{"one\ntwo"}`],
    ];

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework, enableTranslation: false, skipServer: true }, [
          {
            name: 'Documented',
            changelogDate: '20200101000000',
            fields: [
              ...documentations.map(([fieldName, documentation]) => ({ fieldName, fieldType: 'String', documentation })),
              { fieldName: 'none', fieldType: 'String' },
            ],
          } as any,
        ])
        .withMockedSource()
        .withSkipWritingPriorities()
        .withMockedGenerators(['jhipster:common']);
    });

    it('should escape what the template would read as code', () => {
      const { fields } = runResult.entities!.Documented as any;
      const prepared = fields
        .filter(({ fieldName }: any) => fieldName !== 'id')
        .map(({ fieldName, reactFieldDocumentation }: any) => [fieldName, reactFieldDocumentation]);
      expect(prepared).toEqual([...documentations.map(([fieldName, , expected]) => [fieldName, expected]), ['none', undefined]]);
    });
  });
});
