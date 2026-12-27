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
import { basename } from 'node:path';

import ts from 'typescript';

import { clientFrameworkTypes } from '../../lib/jhipster/index.ts';
import { CLIENT_MAIN_SRC_DIR } from '../generator-constants.ts';

import Generator from './index.ts';

import { checkEnforcements, shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import {
  buildClientSamples,
  createTestHelpers,
  entitiesClientSamples as entities,
  entitiesWithEmbeddedRelationship,
  runResult,
} from '#testing';

const helpers = createTestHelpers({
  importMeta: import.meta,
});

const generator = basename(import.meta.dirname);

const { VUE: clientFramework } = clientFrameworkTypes;
const commonConfig = { clientFramework, nativeLanguage: 'en', languages: ['fr', 'en'] };

const testSamples = buildClientSamples(commonConfig);

const clientAdminFiles = (clientSrcDir: string) => [
  `${clientSrcDir}app/admin/configuration/configuration.component.spec.ts`,
  `${clientSrcDir}app/admin/configuration/configuration.vue`,
  `${clientSrcDir}app/admin/configuration/configuration.service.ts`,

  `${clientSrcDir}app/admin/health/health.component.spec.ts`,
  `${clientSrcDir}app/admin/health/health.vue`,
  `${clientSrcDir}app/admin/health/health-modal.vue`,
  `${clientSrcDir}app/admin/health/health-modal.component.spec.ts`,
  `${clientSrcDir}app/admin/health/health.service.ts`,
  `${clientSrcDir}app/admin/health/health.service.spec.ts`,
  `${clientSrcDir}app/admin/logs/logs.component.spec.ts`,
  `${clientSrcDir}app/admin/logs/logs.service.ts`,
  `${clientSrcDir}app/admin/metrics/metrics.component.spec.ts`,
  `${clientSrcDir}app/admin/metrics/metrics-modal.component.spec.ts`,
  `${clientSrcDir}app/admin/metrics/metrics.vue`,
  `${clientSrcDir}app/admin/metrics/metrics-modal.vue`,
  `${clientSrcDir}app/admin/metrics/metrics.service.ts`,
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
      ).rejects.toThrow('Composite primary keys are not supported by the Vue client yet (entity OrderLine).');
    });
  });

  describe('migration', () => {
    describe('clientBundler option', () => {
      describe('webpack application', () => {
        before(async () => {
          await helpers
            .runJHipster()
            .withJHipsterConfig({ jhipsterVersion: '9.3.0', microfrontend: true, clientBundler: 'webpack', devServerPort: 9060 })
            .commitFiles()
            .withSharedApplication({ getWebappTranslation: () => 'translations' })
            .withSkipWritingPriorities()
            .withMockedJHipsterGenerators();
        });

        it('should remove clientBundler and devServerPort', () => {
          runResult.assertJHipsterConfigContent({
            clientBundler: undefined,
            devServerPort: undefined,
          });
        });
      });

      describe('rsbuild application', () => {
        before(async () => {
          await helpers
            .runJHipster()
            .withJHipsterConfig({ jhipsterVersion: '9.3.0', microfrontend: true, clientBundler: 'rsbuild', devServerPort: 3001 })
            .commitFiles()
            .withSharedApplication({ getWebappTranslation: () => 'translations' })
            .withSkipWritingPriorities()
            .withMockedJHipsterGenerators();
        });

        it('should keep clientBundler and devServerPort', () => {
          runResult.assertJHipsterConfigContent({
            clientBundler: 'rsbuild',
            devServerPort: 3001,
          });
        });
      });
    });
  });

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
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withMockedSource()
          .withSharedApplication({ gatewayServicesApiAvailable: sampleConfig.applicationType === 'gateway' })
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
              `${clientSrcDir}app/router/admin.ts`,
              "  const JhiConfigurationComponent = () => import('@/admin/configuration/configuration.vue');\n" +
                "  const JhiHealthComponent = () => import('@/admin/health/health.vue');\n" +
                "  const JhiLogsComponent = () => import('@/admin/logs/logs.vue');\n" +
                "  const JhiMetricsComponent = () => import('@/admin/metrics/metrics.vue');",
            );
            assertion(
              `${clientSrcDir}app/router/admin.ts`,
              `
    {
      path: '/admin/health',
      name: 'JhiHealthComponent',
      component: JhiHealthComponent,
      meta: { authorities: [Authority.ADMIN] }
    },
    {
      path: '/admin/logs',
      name: 'JhiLogsComponent',
      component: JhiLogsComponent,
      meta: { authorities: [Authority.ADMIN] }
    },
    {
      path: '/admin/metrics',
      name: 'JhiMetricsComponent',
      component: JhiMetricsComponent,
      meta: { authorities: [Authority.ADMIN] }
    },
    {
      path: '/admin/configuration',
      name: 'JhiConfigurationComponent',
      component: JhiConfigurationComponent,
      meta: { authorities: [Authority.ADMIN] }
    },`,
            );
            if (enableTranslation) {
              assertion(
                `${clientSrcDir}app/layouts/navbar/navbar.vue`,
                '<b-dropdown-item to="/admin/metrics" active-class="active">\n' +
                  '            <font-awesome-icon icon="gauge-high" />\n' +
                  "            <span>{{ t$('global.menu.admin.metrics') }}</span>\n" +
                  '          </b-dropdown-item>\n' +
                  '          <b-dropdown-item to="/admin/health" active-class="active">\n' +
                  '            <font-awesome-icon icon="heart" />\n' +
                  "            <span>{{ t$('global.menu.admin.health') }}</span>\n" +
                  '          </b-dropdown-item>\n' +
                  '          <b-dropdown-item to="/admin/configuration" active-class="active">\n' +
                  '            <font-awesome-icon icon="gears" />\n' +
                  "            <span>{{ t$('global.menu.admin.configuration') }}</span>\n" +
                  '          </b-dropdown-item>\n' +
                  '          <b-dropdown-item to="/admin/logs" active-class="active">\n' +
                  '            <font-awesome-icon icon="list-check" />\n' +
                  "            <span>{{ t$('global.menu.admin.logs') }}</span>\n" +
                  '          </b-dropdown-item>',
              );
            }
          });
        }
      });
    });
  });

  describe('vite microfrontend', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ ...commonConfig, applicationType: 'microservice', clientBundler: 'vite', enableTranslation: true }, entities)
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should share application modules by absolute path', () => {
      runResult.assertFileContent('module-federation.config.ts', 'import: fileURLToPath(new URL(`./');
    });
  });

  describe('entity authorities', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework, skipServer: true }, [
          { name: 'Plain', fields: [{ fieldName: 'name', fieldType: 'String' }] },
          {
            name: 'Guarded',
            annotations: { entityAuthority: 'ROLE_EDITOR', entityReadAuthority: 'ROLE_VIEWER' },
            fields: [{ fieldName: 'name', fieldType: 'String' }],
          },
          { name: 'Open', annotations: { entityAuthority: '' }, fields: [{ fieldName: 'name', fieldType: 'String' }] },
          { name: 'Viewed', annotations: { entityReadAuthority: 'ROLE_VIEWER' }, fields: [{ fieldName: 'name', fieldType: 'String' }] },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should prepare the authorities of the routes of an entity, the ones reading it with the ones writing it', () => {
      expect(runResult.entities!.Guarded).toMatchObject({
        entityVueAuthorities: "'ROLE_EDITOR'",
        entityVueReadAuthorities: "'ROLE_EDITOR', 'ROLE_VIEWER'",
      });
    });

    it('should prepare ROLE_USER for the routes of an entity without authorities', () => {
      expect(runResult.entities!.Plain).toMatchObject({ entityVueAuthorities: "'ROLE_USER'", entityVueReadAuthorities: "'ROLE_USER'" });
    });

    it('should prepare the reading authorities alone for the routes reading an entity declaring only them', () => {
      expect(runResult.entities!.Viewed).toMatchObject({
        entityVueAuthorities: "'ROLE_USER'",
        entityVueReadAuthorities: "'ROLE_VIEWER'",
      });
    });

    it('should prepare no authorities for the routes of an entity declaring empty ones', () => {
      expect(runResult.entities!.Open).toMatchObject({ entityVueAuthorities: '', entityVueReadAuthorities: '' });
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
      runResult.assertFile(`${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity.model.ts`);
    });

    it('should not generate ui files for the embedded entity', () => {
      runResult.assertNoFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity.service.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/embedded-entity/embedded-entity-update.vue`,
      ]);
    });

    it('should not use the embedded entity service at the update component', () => {
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded-update.vue`,
        'embedded-entity.service',
      );
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded-update.component.spec.ts`,
        'embeddedEntityService',
      );
    });

    it('should not render the embedded relationship at list and detail components', () => {
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded.vue`,
        'embeddedRelationship',
      );
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/relationship-with-embedded/relationship-with-embedded-details.vue`,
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
      runResult.assertFile(`${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.model.ts`);
      runResult.assertNoFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.component.spec.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-details.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-details.component.spec.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-update.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only-update.component.spec.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.service.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/model-only/model-only.service.spec.ts`,
      ]);
    });

    it('should generate the pages of the entity with rest layer', () => {
      runResult.assertFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/with-rest/with-rest.model.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/with-rest/with-rest.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/with-rest/with-rest.service.ts`,
      ]);
    });

    it('should add only the entity with rest layer to the client', () => {
      expect(runResult.sourceCallsArg.addEntitiesToClient).toEqual([
        { application: 'Application[jhipster]', entities: ['Entity[UserManagement]', 'Entity[Authority]', 'Entity[WithRest]'] },
      ]);
    });
  });

  describe('with some entities of the application written, as jhipster entities does', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework }, [
          { name: 'One', changelogDate: '20200101000100', fields: [] },
          { name: 'Two', changelogDate: '20200101000200', fields: [] },
        ])
        .withOptions({ entities: ['Two'], skipPriorities: ['writing', 'postWriting'] })
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should write the pages of the entity', () => {
      runResult.assertFile(`${CLIENT_MAIN_SRC_DIR}app/entities/two/two.vue`);
    });

    it('should leave the files that list every entity to their needles', () => {
      runResult.assertNoFile([
        `${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/entities-menu.vue`,
        `${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`,
      ]);
    });
  });

  describe('with Vue reserved entity names', () => {
    const extractScriptBlocks = (filePath: string, content: string): { virtualPath: string; script: string }[] => {
      if (filePath.endsWith('.ts')) {
        return [{ virtualPath: filePath, script: content }];
      }
      if (!filePath.endsWith('.vue')) return [];
      const blocks: { virtualPath: string; script: string }[] = [];
      let index = 0;
      for (const match of content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
        blocks.push({ virtualPath: `${filePath}#script${index++}.ts`, script: match[1] });
      }
      return blocks;
    };

    const assertCleanVueEntityAst = (files: Record<string, { contents?: string | null }>) => {
      for (const [filePath, file] of Object.entries(files)) {
        const content = file.contents;
        if (!content) continue;
        for (const { virtualPath, script } of extractScriptBlocks(filePath, content)) {
          const transpiled = ts.transpileModule(script, {
            fileName: virtualPath,
            reportDiagnostics: true,
            compilerOptions: { target: ts.ScriptTarget.ES2022 },
          });
          expect(transpiled.diagnostics ?? [], `Syntax diagnostics in ${virtualPath}`).toHaveLength(0);

          const sourceFile = ts.createSourceFile(virtualPath, script, ts.ScriptTarget.ES2022, true);
          const importedNames = new Set<string>();
          const topLevelDecls = new Set<string>();

          const recordDecl = (name: string) => {
            expect(importedNames.has(name), `Top-level declaration '${name}' shadows import in ${virtualPath}`).toBe(false);
            expect(topLevelDecls.has(name), `Duplicate top-level declaration '${name}' in ${virtualPath}`).toBe(false);
            topLevelDecls.add(name);
          };

          for (const stmt of sourceFile.statements) {
            if (ts.isImportDeclaration(stmt) && stmt.importClause) {
              if (stmt.importClause.name) {
                const name = stmt.importClause.name.text;
                expect(importedNames.has(name), `Duplicate import '${name}' in ${virtualPath}`).toBe(false);
                importedNames.add(name);
              }
              const bindings = stmt.importClause.namedBindings;
              if (bindings && ts.isNamespaceImport(bindings)) {
                expect(importedNames.has(bindings.name.text), `Duplicate namespace import '${bindings.name.text}' in ${virtualPath}`).toBe(
                  false,
                );
                importedNames.add(bindings.name.text);
              } else if (bindings && ts.isNamedImports(bindings)) {
                for (const spec of bindings.elements) {
                  expect(importedNames.has(spec.name.text), `Duplicate named import '${spec.name.text}' in ${virtualPath}`).toBe(false);
                  importedNames.add(spec.name.text);
                }
              }
            } else if (ts.isClassDeclaration(stmt) && stmt.name) {
              recordDecl(stmt.name.text);
            } else if (ts.isFunctionDeclaration(stmt) && stmt.name) {
              recordDecl(stmt.name.text);
            } else if (ts.isVariableStatement(stmt)) {
              for (const decl of stmt.declarationList.declarations) {
                if (ts.isIdentifier(decl.name)) {
                  recordDecl(decl.name.text);
                }
              }
            }
          }
        }
      }
    };

    const collectVueRouteNames = (files: Record<string, { contents?: string | null }>): string[] => {
      const names: string[] = [];
      for (const [filePath, file] of Object.entries(files)) {
        const content = file.contents;
        if (!content || !filePath.endsWith('.ts')) continue;
        const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.ES2022, true);
        const visit = (node: ts.Node) => {
          if (ts.isObjectLiteralExpression(node)) {
            let hasPath = false;
            let routeName: string | undefined;
            for (const prop of node.properties) {
              if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
                if (prop.name.text === 'path') {
                  hasPath = true;
                } else if (prop.name.text === 'name' && ts.isStringLiteral(prop.initializer)) {
                  routeName = prop.initializer.text;
                }
              }
            }
            if (hasPath && routeName) {
              names.push(routeName);
            }
          }
          ts.forEachChild(node, visit);
        };
        visit(sourceFile);
      }
      return names;
    };

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig(commonConfig, [
          { name: 'Home', fields: [{ fieldName: 'welcome', fieldType: 'String' }] },
          { name: 'Login', fields: [{ fieldName: 'provider', fieldType: 'String' }] },
          { name: 'Forbidden', fields: [{ fieldName: 'reason', fieldType: 'String' }] },
          { name: 'Settings', fields: [{ fieldName: 'option', fieldType: 'String' }] },
          { name: 'Alert', fields: [{ fieldName: 'message', fieldType: 'String' }] },
          { name: 'Entity', fields: [{ fieldName: 'kind', fieldType: 'String' }] },
          { name: 'Input', fields: [{ fieldName: 'value', fieldType: 'String' }] },
          { name: 'Document', fields: [{ fieldName: 'title', fieldType: 'String' }] },
          { name: 'Navigator', fields: [{ fieldName: 'agent', fieldType: 'String' }] },
          { name: 'Window', fields: [{ fieldName: 'width', fieldType: 'Integer' }] },
          {
            name: 'Data',
            angularJSSuffix: 'utils',
            fields: [{ fieldName: 'payload', fieldType: 'byte[]', fieldTypeBlobContent: 'any' }],
          },
          {
            name: 'OrderItem',
            fields: [{ fieldName: 'quantity', fieldType: 'Integer' }],
            relationships: [{ relationshipName: 'alert', otherEntityName: 'Alert', relationshipType: 'many-to-one' }],
          },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should generate valid TypeScript and Vue script AST without duplicate imports or declarations', () => {
      const entityFiles = runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/entities/**`);
      expect(Object.keys(entityFiles).length).toBeGreaterThan(0);
      assertCleanVueEntityAst(entityFiles);
    });

    it('should avoid duplicate Vue Router route names across static and entity routes', () => {
      const routeFiles = {
        ...runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/router/**`),
        ...runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`),
      };
      const routeNames = collectVueRouteNames(routeFiles);
      expect(routeNames).toContain('Home');
      expect(routeNames).toContain('Login');
      expect(routeNames).toContain('Settings');
      expect(routeNames).toContain('HomeJhi');
      expect(routeNames).toContain('LoginJhi');
      expect(routeNames).toContain('SettingsJhi');
      expect(routeNames).toContain('AlertJhi');
      expect(new Set(routeNames).size).toBe(routeNames.length);
    });

    it('should alias Vue table loop variable when suffixed entity name collides with dataUtils', () => {
      const vueListFile = `${CLIENT_MAIN_SRC_DIR}app/entities/data-utils/data-utils.vue`;
      runResult.assertFileContent(vueListFile, /v-for="dataUtilsItem in dataUtilses"/);
      runResult.assertFileContent(vueListFile, /dataUtils\.openFile\(dataUtilsItem\.payloadContentType, dataUtilsItem\.payload\)/);
      runResult.assertNoFileContent(vueListFile, /v-for="dataUtils in/);
    });

    it('should migrate legacy unsuffixed service keys in entities.vue on entity regeneration', async () => {
      await helpers
        .runJHipster(generator)
        .withFiles({
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`]: `// jhipster-needle-add-entity-to-router-import - JHipster will import entities to the router here
export default [
  // jhipster-needle-add-entity-to-router - JHipster will add entities to the router here
];`,
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities-menu.vue`]: `<template><!-- jhipster-needle-add-entity-to-menu - JHipster will add entities to the menu here --></template>`,
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`]: `<template></template>
<script lang="ts">
import { defineComponent, provide } from 'vue';
import FooCustomService, { fooServiceKey } from './foo-custom/foo-custom.service';
// jhipster-needle-add-entity-service-to-entities-component-import - JHipster will import entities services here

export default defineComponent({
  setup() {
    provide(fooServiceKey, () => new FooCustomService());
    // jhipster-needle-add-entity-service-to-entities-component - JHipster will import entities services here
  },
});
</script>`,
        })
        .withJHipsterConfig({ ...commonConfig, skipServer: true }, [
          { name: 'Foo', angularJSSuffix: 'custom', fields: [{ fieldName: 'name', fieldType: 'String' }] },
        ])
        .withOptions({ entities: ['Foo'], skipPriorities: ['writing', 'postWriting'] })
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);

      const entitiesVue = runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`);
      const content = Object.values(entitiesVue)[0]?.contents ?? '';
      expect(content).toContain("import FooCustomService, { fooCustomServiceKey } from './foo-custom/foo-custom.service';");
      expect(content).toContain('provide(fooCustomServiceKey, () => new FooCustomService());');
      expect(content).not.toContain('fooServiceKey');
      expect(content.match(/FooCustomService/g)).toHaveLength(2);
    });

    it('should not skip importing FooService when superfooServiceKey is already present in entities.vue', async () => {
      await helpers
        .runJHipster(generator)
        .withFiles({
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities.routes.ts`]: `// jhipster-needle-add-entity-to-router-import - JHipster will import entities to the router here
export default [
  // jhipster-needle-add-entity-to-router - JHipster will add entities to the router here
];`,
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities-menu.vue`]: `<template><!-- jhipster-needle-add-entity-to-menu - JHipster will add entities to the menu here --></template>`,
          [`${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`]: `<template></template>
<script lang="ts">
import { defineComponent, provide } from 'vue';
import SuperfooService, { superfooServiceKey } from './superfoo/superfoo.service';
// jhipster-needle-add-entity-service-to-entities-component-import - JHipster will import entities services here

export default defineComponent({
  setup() {
    provide(superfooServiceKey, () => new SuperfooService());
    // jhipster-needle-add-entity-service-to-entities-component - JHipster will import entities services here
  },
});
</script>`,
        })
        .withJHipsterConfig({ ...commonConfig, skipServer: true }, [{ name: 'Foo', fields: [{ fieldName: 'name', fieldType: 'String' }] }])
        .withOptions({ entities: ['Foo'], skipPriorities: ['writing', 'postWriting'] })
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);

      const entitiesVue = runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/entities/entities.vue`);
      const content = Object.values(entitiesVue)[0]?.contents ?? '';
      expect(content).toContain("import FooService, { fooServiceKey } from './foo/foo.service';");
      expect(content).toContain('provide(fooServiceKey, () => new FooService());');
    });

    it('should alias Vue table loop variable when suffixed entity name collides with prepareRemove', async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ ...commonConfig, skipServer: true }, [
          { name: 'Prepare', angularJSSuffix: 'remove', fields: [{ fieldName: 'name', fieldType: 'String' }] },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);

      const vueListFile = `${CLIENT_MAIN_SRC_DIR}app/entities/prepare-remove/prepare-remove.vue`;
      runResult.assertFileContent(vueListFile, /v-for="prepareRemoveItem in prepareRemoves"/);
      runResult.assertFileContent(vueListFile, /@click="prepareRemove\(prepareRemoveItem\)"/);
    });

    it('should alias Vue collection binding when suffixed entity plural collides with dataUtils', async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ ...commonConfig, skipServer: true }, [
          {
            name: 'Data',
            angularJSSuffix: 'util',
            fields: [{ fieldName: 'content', fieldType: 'byte[]', fieldTypeBlobContent: 'any' }],
          },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);

      const vueListFile = `${CLIENT_MAIN_SRC_DIR}app/entities/data-util/data-util.vue`;
      const vueSpecFile = `${CLIENT_MAIN_SRC_DIR}app/entities/data-util/data-util.component.spec.ts`;
      runResult.assertFileContent(vueListFile, /const dataUtils = useDataUtils\(\);/);
      runResult.assertFileContent(vueListFile, /items: dataUtilsList/);
      runResult.assertFileContent(vueListFile, /v-for="dataUtil in dataUtilsList"/);
      runResult.assertFileContent(vueListFile, /defineExpose\(\{\s*dataUtilsList,/);
      runResult.assertFileContent(vueSpecFile, /expect\(comp\.dataUtilsList\[0\]\)/);
      runResult.assertFileContent(vueSpecFile, /expect\(wrapper\.vm\.dataUtilsList\)\.toEqual\(\[\]\);/);
    });

    it('should use the aliased collection name in Vue component tests when plural collides with totalItems', async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ ...commonConfig, searchEngine: 'elasticsearch' }, [
          {
            name: 'Total',
            angularJSSuffix: 'item',
            pagination: 'pagination',
            searchEngine: 'elasticsearch',
            fields: [{ fieldName: 'amount', fieldType: 'Integer' }],
          },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);

      const vueListFile = `${CLIENT_MAIN_SRC_DIR}app/entities/total-item/total-item.vue`;
      const vueSpecFile = `${CLIENT_MAIN_SRC_DIR}app/entities/total-item/total-item.component.spec.ts`;
      runResult.assertFileContent(vueListFile, /items: totalItemsList/);
      runResult.assertFileContent(vueListFile, /'totalItems'|totalItems\s*\}/);
      runResult.assertFileContent(vueListFile, /:total-rows="totalItems"/);
      runResult.assertFileContent(vueListFile, /defineExpose\(\{\s*totalItemsList,/);
      runResult.assertFileContent(vueSpecFile, /expect\(comp\.totalItemsList\[0\]\)/);
      runResult.assertFileContent(vueSpecFile, /expect\(wrapper\.vm\.totalItemsList\)\.toContainEqual\(/);
      runResult.assertFileContent(vueSpecFile, /expect\(wrapper\.vm\.totalItemsList\)\.toEqual\(\[\]\);/);
    });
  });
});
