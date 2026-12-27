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
import { buildClientSamples, defaultHelpers as helpers, dryRunHelpers, entitiesClientSamples as entities, runResult } from '#testing';

const generator = basename(import.meta.dirname);

const { ANGULAR: clientFramework } = clientFrameworkTypes;
const commonConfig = { clientFramework, nativeLanguage: 'en', languages: ['fr' as const, 'en' as const] };

const testSamples = buildClientSamples(commonConfig);

const clientAdminFiles = (clientSrcDir: string) => [
  `${clientSrcDir}app/admin/configuration/configuration.html`,
  `${clientSrcDir}app/admin/configuration/configuration.ts`,
  `${clientSrcDir}app/admin/configuration/configuration.service.ts`,
  `${clientSrcDir}app/admin/health/modal/health-modal.html`,
  `${clientSrcDir}app/admin/health/modal/health-modal.ts`,
  `${clientSrcDir}app/admin/health/health.html`,
  `${clientSrcDir}app/admin/health/health.ts`,
  `${clientSrcDir}app/admin/health/health.service.ts`,
  `${clientSrcDir}app/admin/logs/logs.html`,
  `${clientSrcDir}app/admin/logs/logs.ts`,
  `${clientSrcDir}app/admin/logs/logs.service.ts`,
  `${clientSrcDir}app/admin/metrics/metrics-details-modal.ts`,
  `${clientSrcDir}app/admin/metrics/metrics-details-modal.html`,
  `${clientSrcDir}app/admin/metrics/metrics.html`,
  `${clientSrcDir}app/admin/metrics/metrics.ts`,
  `${clientSrcDir}app/admin/metrics/metrics.service.ts`,
  `${clientSrcDir}app/admin/configuration/configuration.spec.ts`,
  `${clientSrcDir}app/admin/configuration/configuration.service.spec.ts`,
  `${clientSrcDir}app/admin/health/modal/health-modal.spec.ts`,
  `${clientSrcDir}app/admin/health/health.spec.ts`,
  `${clientSrcDir}app/admin/health/health.service.spec.ts`,
  `${clientSrcDir}app/admin/logs/logs.spec.ts`,
  `${clientSrcDir}app/admin/logs/logs.service.spec.ts`,
  `${clientSrcDir}app/admin/metrics/metrics.spec.ts`,
  `${clientSrcDir}app/admin/metrics/metrics.service.spec.ts`,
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
          .withSharedApplication({ gatewayServicesApiAvailable: sampleConfig.applicationType === 'gateway' })
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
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

      describe('withAdminUi', () => {
        const { applicationType, withAdminUi, clientRootDir = '' } = sampleConfig;
        const clientSrcDir = `${clientRootDir}${clientRootDir ? 'src/' : CLIENT_MAIN_SRC_DIR}`;
        const generateAdminUi = withAdminUi;
        const adminUiComponents = generateAdminUi ? 'should generate admin ui components' : 'should not generate admin ui components';

        it(adminUiComponents, () => {
          const assertion = (file: string | string[]) => (generateAdminUi ? runResult.assertFile(file) : runResult.assertNoFile(file));
          assertion(clientAdminFiles(clientSrcDir));
        });

        if (applicationType !== 'microservice') {
          const adminUiRoutingTitle = generateAdminUi ? 'should generate admin routing' : 'should not generate admin routing';
          it(adminUiRoutingTitle, () => {
            const assertion = (file: string, content: string) =>
              generateAdminUi ? runResult.assertFileContent(file, content) : runResult.assertNoFileContent(file, content);
            assertion(
              `${clientSrcDir}app/admin/admin.routes.ts`,
              `
  {
    path: 'configuration',
    loadComponent: () => import('./configuration/configuration'),
    title: 'configuration.title',
  },
  {
    path: 'health',
    loadComponent: () => import('./health/health'),
    title: 'health.title',
  },
  {
    path: 'logs',
    loadComponent: () => import('./logs/logs'),
    title: 'logs.title',
  },
  {
    path: 'metrics',
    loadComponent: () => import('./metrics/metrics'),
    title: 'metrics.title',
  },
`,
            );
          });
        }
      });
    });
  });

  describe('migration', () => {
    describe('webpack application', () => {
      before(async () => {
        await helpers
          .runJHipster(generator)
          .withJHipsterConfig({ clientFramework, clientBundler: 'webpack' })
          .commitFiles()
          .withSharedApplication({ getWebappTranslation: () => 'translations' })
          .withSkipWritingPriorities()
          .withMockedJHipsterGenerators();
      });

      it('should remove clientBundler', () => {
        runResult.assertJHipsterConfigContent({
          clientBundler: undefined,
        });
      });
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
        .withSharedApplication({ getWebappTranslation: () => 'translated-value' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should prepare the authorities of the routes of an entity, the ones reading it with the ones writing it', () => {
      expect(runResult.entities!.Guarded).toMatchObject({
        entityAngularAuthorities: "'ROLE_EDITOR'",
        entityAngularReadAuthorities: "'ROLE_EDITOR', 'ROLE_VIEWER'",
      });
    });

    it('should prepare ROLE_USER for the routes of an entity without authorities', () => {
      expect(runResult.entities!.Plain).toMatchObject({
        entityAngularAuthorities: "'ROLE_USER'",
        entityAngularReadAuthorities: "'ROLE_USER'",
      });
    });

    it('should prepare the reading authorities alone for the routes reading an entity declaring only them', () => {
      expect(runResult.entities!.Viewed).toMatchObject({
        entityAngularAuthorities: "'ROLE_USER'",
        entityAngularReadAuthorities: "'ROLE_VIEWER'",
      });
    });

    it('should prepare no authorities for the routes of an entity declaring empty ones', () => {
      expect(runResult.entities!.Open).toMatchObject({ entityAngularAuthorities: undefined, entityAngularReadAuthorities: undefined });
    });
  });

  describe('service worker', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({ clientFramework })
        .withSharedApplication({ getWebappTranslation: () => 'translated-value' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should build the service worker that app.config.ts can enable', () => {
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/app.config.ts`, "provideServiceWorker('ngsw-worker.js'");
      runResult.assertFile('ngsw-config.json');
      runResult.assertJsonFileContent('angular.json', {
        projects: { jhipster: { architect: { build: { configurations: { production: { serviceWorker: 'ngsw-config.json' } } } } } },
      });
    });
  });

  describe('enableTranslation: false', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({
          clientFramework,
          enableTranslation: false,
        })
        .withSharedApplication({ getWebappTranslation: () => 'translated-value' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should add value title in *.routes.ts files', () => {
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/admin/admin.routes.ts`, /title: 'translated-value'/);
    });
  });

  describe('clientTheme: bootswatch theme', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig({
          clientFramework,
          clientTheme: 'flatly',
        })
        .withSharedApplication({ getWebappTranslation: () => 'translated-value' })
        .withMockedSource()
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should disable bootswatch web-font-path before importing the theme (#33691)', () => {
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}content/scss/vendor.scss`,
        /\$web-font-path: false;\n@import 'bootswatch\/dist\/flatly\/bootswatch';/,
      );
    });
  });

  describe('builtIn UserManagementEntity', () => {
    before(async () => {
      await dryRunHelpers
        .runJHipster(generator)
        .withJHipsterConfig(
          {
            clientFramework,
            enableTranslation: false,
          },
          [{ name: 'UserManagement', skipClient: false }],
        )
        .withMockedSource()
        .withMockedGenerators(['jhipster:common'])
        .onGenerator(generator => {
          // As the app generator does: the bootstrap of the backend declares which fields can be sorted.
          const angular = generator as unknown as {
            beforeQueue: () => Promise<void>;
            dependsOnBootstrap: (name: string) => Promise<unknown>;
          };
          const beforeQueue = angular.beforeQueue.bind(angular);
          angular.beforeQueue = async () => {
            await beforeQueue();
            await angular.dependsOnBootstrap('server');
          };
        });
    });

    it('should match snapshot for UserManagement files', () => {
      expect(runResult.getSnapshot('**/entities/admin/user-management/**')).toMatchSnapshot();
    });
  });

  describe('builtIn UserManagementEntity with cassandra', () => {
    before(async () => {
      await dryRunHelpers
        .runJHipster(generator)
        .withJHipsterConfig(
          {
            clientFramework,
            databaseType: 'cassandra',
            enableTranslation: false,
          },
          [{ name: 'UserManagement', skipClient: false }],
        )
        .withMockedSource()
        .withMockedGenerators(['jhipster:common']);
    });

    it('should add authorities to the model as a constants backed collection even though the Authority entity is not generated', () => {
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/admin/user-management/user-management.model.ts`,
        'authorities?: string[] | null;',
      );
      runResult.assertNoFile(`${CLIENT_MAIN_SRC_DIR}app/entities/enumerations/authority.model.ts`);
    });

    it('should not reference audit fields, which are not available with cassandra', () => {
      runResult.assertNoFileContent(`${CLIENT_MAIN_SRC_DIR}app/entities/admin/user-management/user-management.model.ts`, 'createdBy');
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/admin/user-management/detail/user-management-detail.html`,
        /createdBy|createdDate|lastModifiedBy|lastModifiedDate/,
      );
      runResult.assertNoFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/admin/user-management/list/user-management.html`,
        /createdDate|lastModifiedBy|lastModifiedDate/,
      );
    });
  });

  describe('with Angular reserved entity names', () => {
    const assertCleanAngularEntityAst = (files: Record<string, { contents?: string | null }>) => {
      for (const [filePath, file] of Object.entries(files)) {
        const content = file.contents;
        if (!content || !filePath.endsWith('.ts')) continue;

        const transpiled = ts.transpileModule(content, {
          fileName: filePath,
          reportDiagnostics: true,
          compilerOptions: { target: ts.ScriptTarget.ES2022 },
        });
        expect(transpiled.diagnostics ?? [], `Syntax diagnostics in ${filePath}`).toHaveLength(0);

        const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.ES2022, true);
        const importedNames = new Set<string>();
        const topLevelDecls = new Set<string>();

        const recordDecl = (name: string) => {
          expect(importedNames.has(name), `Top-level declaration '${name}' shadows import in ${filePath}`).toBe(false);
          expect(topLevelDecls.has(name), `Duplicate top-level declaration '${name}' in ${filePath}`).toBe(false);
          topLevelDecls.add(name);
        };

        for (const stmt of sourceFile.statements) {
          if (ts.isImportDeclaration(stmt) && stmt.importClause) {
            if (stmt.importClause.name) {
              const name = stmt.importClause.name.text;
              expect(importedNames.has(name), `Duplicate import '${name}' in ${filePath}`).toBe(false);
              importedNames.add(name);
            }
            const bindings = stmt.importClause.namedBindings;
            if (bindings && ts.isNamespaceImport(bindings)) {
              expect(importedNames.has(bindings.name.text), `Duplicate namespace import '${bindings.name.text}' in ${filePath}`).toBe(
                false,
              );
              importedNames.add(bindings.name.text);
            } else if (bindings && ts.isNamedImports(bindings)) {
              for (const spec of bindings.elements) {
                expect(importedNames.has(spec.name.text), `Duplicate named import '${spec.name.text}' in ${filePath}`).toBe(false);
                importedNames.add(spec.name.text);
              }
            }
          } else if (ts.isClassDeclaration(stmt) && stmt.name) {
            recordDecl(stmt.name.text);
            const memberNames = new Set<string>();
            for (const member of stmt.members) {
              if ((ts.isPropertyDeclaration(member) || ts.isMethodDeclaration(member)) && ts.isIdentifier(member.name)) {
                const memberName = member.name.text;
                expect(memberNames.has(memberName), `Duplicate class member '${memberName}' in ${filePath}`).toBe(false);
                memberNames.add(memberName);
              }
            }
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

        const checkBlockDuplicateConsts = (node: ts.Node) => {
          if (ts.isBlock(node)) {
            const blockVars = new Set<string>();
            for (const stmt of node.statements) {
              if (ts.isVariableStatement(stmt)) {
                for (const decl of stmt.declarationList.declarations) {
                  if (ts.isIdentifier(decl.name)) {
                    const name = decl.name.text;
                    expect(blockVars.has(name), `Duplicate block declaration '${name}' in ${filePath}`).toBe(false);
                    blockVars.add(name);
                  }
                }
              }
            }
          }
          ts.forEachChild(node, checkBlockDuplicateConsts);
        };
        checkBlockDuplicateConsts(sourceFile);
      }
    };

    before(async () => {
      await helpers
        .runJHipster(generator)
        .withJHipsterConfig(commonConfig, [
          { name: 'Alert', fields: [{ fieldName: 'message', fieldType: 'String' }] },
          { name: 'Router', fields: [{ fieldName: 'name', fieldType: 'String' }] },
          { name: 'Modal', fields: [{ fieldName: 'title', fieldType: 'String' }] },
          { name: 'Dayjs', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Data', fields: [{ fieldName: 'payload', fieldType: 'String' }] },
          { name: 'DataUtils', fields: [{ fieldName: 'mime', fieldType: 'String' }] },
          { name: 'Component', fields: [{ fieldName: 'tag', fieldType: 'String' }] },
          { name: 'Filter', fields: [{ fieldName: 'criteria', fieldType: 'String' }] },
          { name: 'Link', fields: [{ fieldName: 'href', fieldType: 'String' }] },
          { name: 'Sort', fields: [{ fieldName: 'direction', fieldType: 'String' }] },
          { name: 'Active', angularJSSuffix: 'Modal', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Previous', angularJSSuffix: 'State', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Returned', angularJSSuffix: 'from-service', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'SampleWithRequired', angularJSSuffix: 'data', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Save', angularJSSuffix: 'subject', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Modal', angularJSSuffix: 'Ref', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'Update', angularJSSuffix: 'Form', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          { name: 'BookCopy', fields: [{ fieldName: 'label', fieldType: 'String' }] },
          {
            name: 'Book',
            angularJSSuffix: 'Copies',
            fields: [{ fieldName: 'title', fieldType: 'String' }],
            relationships: [{ relationshipName: 'bookCopy', otherEntityName: 'BookCopy', relationshipType: 'many-to-one' }],
          },
          {
            name: 'OrderItem',
            fields: [{ fieldName: 'quantity', fieldType: 'Integer' }],
            relationships: [
              { relationshipName: 'alert', otherEntityName: 'Alert', relationshipType: 'many-to-one' },
              { relationshipName: 'router', otherEntityName: 'Router', relationshipType: 'many-to-many' },
            ],
          },
          {
            name: 'Alert',
            fields: [{ fieldName: 'message', fieldType: 'String' }],
            relationships: [{ relationshipName: 'alertJhi', otherEntityName: 'Filter', relationshipType: 'many-to-one' }],
          },
        ])
        .withSharedApplication({ getWebappTranslation: () => 'translations' })
        .withMockedGenerators(['jhipster:common', 'jhipster:client:i18n']);
    });

    it('should generate valid TypeScript AST without duplicate imports or class member collisions', () => {
      const entityFiles = runResult.getSnapshot(`**/${CLIENT_MAIN_SRC_DIR}app/entities/**`);
      expect(Object.keys(entityFiles).length).toBeGreaterThan(0);
      assertCleanAngularEntityAst(entityFiles);
    });

    it('should keep suffixed types and non-colliding identifiers in components and relationships', () => {
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/alert-jhi/update/alert-jhi-update.ts`,
        /import \{ IAlertJhi \} from '\.\.\/alert-jhi\.model';/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/order-item/update/order-item-update.ts`,
        /alertJhiService = inject\(AlertJhiService\)/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/order-item/update/order-item-update.ts`,
        /routerJhiService = inject\(RouterJhiService\)/,
      );
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/entities/entity.routes.ts`, /path: 'alert-jhi'/);
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/entities/entity.routes.ts`, /path: 'router-jhi'/);
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/previous-state/detail/previous-state-detail.ts`,
        /readonly previousStateEntity = input<IPreviousState \| null>\(null\);/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/previous-state/previous-state.routes.ts`,
        /previousStateEntity: PreviousStateResolve/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/active-modal/delete/active-modal-delete-dialog.ts`,
        /private readonly ngbActiveModal = inject\(NgbActiveModal\);/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/modal-ref/detail/modal-ref-detail.ts`,
        /delete\(entity: IModalRef\): void/,
      );
      runResult.assertFileContent(`${CLIENT_MAIN_SRC_DIR}app/entities/modal-ref/list/modal-ref.ts`, /delete\(entity: IModalRef\): void/);
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/update-form/update/update-form-update.ts`,
        /updateFormEntity: IUpdateForm \| null = null;/,
      );
      runResult.assertFileContent(
        `${CLIENT_MAIN_SRC_DIR}app/entities/book-copies/update/book-copies-update.ts`,
        /bookCopiesSharedCollection\.update\(bookCopiesCollection =>/,
      );
    });
  });
});
