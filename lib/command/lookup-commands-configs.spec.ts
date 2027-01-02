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

import { type ImportState, createImporterFromContent } from '../jdl/jdl-importer.ts';
import { getDefaultJDLApplicationConfig } from '../jdl-config/jhipster-jdl-config.ts';
import { getJHipsterStore } from '../resolver/lookups.ts';

import { lookupBlueprintsConfigs, lookupCommandsConfigs } from './lookup-commands-configs.ts';
import { resolveCommand } from './resolve-command.ts';
import type { JHipsterCommandDefinition } from './types.ts';

// Only the application definitions: the round-trip below goes through `application { config { … } }`, where the
// deployment options - declared by the generators `deployment` imports - are not valid.
const applicationJdlOptions = Object.keys(getDefaultJDLApplicationConfig().optionsTypes);
const jhipsterConfigsWithJDL = Object.fromEntries(
  Object.entries(lookupCommandsConfigs({ filter: config => Boolean(config.jdl) })).filter(([name]) => applicationJdlOptions.includes(name)),
);

describe('jdl options', () => {
  const jdlConfigs = Object.entries(jhipsterConfigsWithJDL);

  it('jdl configs names should match snapshot', () => {
    expect(jdlConfigs.map(([name]) => name)).toMatchInlineSnapshot(`
[
  "jhipsterVersion",
  "jhiPrefix",
  "entitySuffix",
  "dtoSuffix",
  "testFrameworks",
  "serviceDiscoveryType",
  "blueprints",
  "nodePackageManager",
  "creationTimestamp",
  "blueprint",
  "removeNeedles",
  "buildTool",
  "clientFramework",
  "clientBundler",
  "microfrontend",
  "microfrontends",
  "clientTestFramework",
  "withAdminUi",
  "clientTheme",
  "clientThemeVariant",
  "restDomainPrefix",
  "skipClient",
  "skipServer",
  "websocket",
  "authenticationType",
  "skipUserManagement",
  "skipUserRegistration",
  "applicationType",
  "serverPort",
  "gatewayServerPort",
  "jwtSecretKey",
  "oauth2AppSchemes",
  "enableGradleDevelocity",
  "gradleDevelocityHost",
  "packageName",
  "graalvmSupport",
  "languages",
  "enableTranslation",
  "nativeLanguage",
  "incrementalChangelog",
  "liquibaseChangelogs",
  "baseName",
  "applicationName",
  "enableSwaggerCodegen",
  "searchEngine",
  "databaseType",
  "devDatabaseType",
  "prodDatabaseType",
  "cacheProvider",
  "enableHibernateCache",
  "reactive",
  "rememberMeKey",
  "feignClient",
  "syncUserWithIdp",
  "databaseMigration",
  "messageBroker",
  "routes",
]
`);
  });

  // Options without enumerable choices (free-form names / lists); manually tested elsewhere.
  const freeFormOptions = [
    'routes',
    'clientTheme',
    'microfrontends',
    'languages',
    'nativeLanguage',
    'packageName',
    'creationTimestamp',
    'rememberMeKey',
    'gradleDevelocityHost',
    'jhiPrefix',
    'entitySuffix',
    'dtoSuffix',
    'restDomainPrefix',
    'testFrameworks',
    'gatewayServerPort',
    'serverPort',
    'jwtSecretKey',
    'baseName',
    'applicationName',
    'blueprints',
    'blueprint',
    'jhipsterVersion',
    'oauth2AppSchemes',
  ];

  const getChoices = (config: (typeof jdlConfigs)[number][1]): (string | boolean)[] | undefined => {
    const choices = config.choices?.map(choice => (typeof choice === 'string' ? choice : choice.value));
    return !choices && config.cli?.type === Boolean ? [true, false] : choices;
  };

  // A throw while registering the describes would silently truncate the suite, assert the free-form list instead.
  it('should have choices for every jdl option not listed as free-form', () => {
    const optionsWithoutChoices = jdlConfigs.filter(([_optionName, config]) => !getChoices(config)).map(([optionName]) => optionName);
    expect(optionsWithoutChoices.filter(optionName => !freeFormOptions.includes(optionName))).toEqual([]);
    expect(freeFormOptions.filter(optionName => !optionsWithoutChoices.includes(optionName))).toEqual([]);
  });

  describe('jdl - applicationName', () => {
    const importName = (name: string) =>
      createImporterFromContent(`application { config { applicationName "${name}" } }`).import().exportedApplicationsWithEntities.jhipster
        .config.applicationName;

    it('should set words of any language', () => {
      for (const name of ["Clínica d'Ávila & Filhos", '診療所 2', 'Shop (Test), Inc.']) {
        expect(importName(name)).toBe(name);
      }
    });
    it('should refuse what a code would read', () => {
      for (const name of ['a <b>', '{{ a }}', '$a', 'a: b', ' a']) {
        expect(() => importName(name)).toThrow('applicationName');
      }
    });
  });

  describe('jdl - oauth2AppSchemes', () => {
    it('should set the url schemes', () => {
      const state = createImporterFromContent('application { config { oauth2AppSchemes [exp, myapp] } }').import();
      expect(state.exportedApplicationsWithEntities.jhipster.config.oauth2AppSchemes).toEqual(['exp', 'myapp']);
    });
    it('should not accept a value that is not a url scheme', () => {
      expect(() => createImporterFromContent('application { config { oauth2AppSchemes [MyApp] } }')).toThrow(
        /The oauth2AppSchemes property name must match: .*, got MyApp/,
      );
    });
  });

  for (const [optionName, config] of jdlConfigs) {
    const choices = getChoices(config);
    const isBoolean = config.cli?.type === Boolean;
    const isArray = config.cli?.type === Array;
    if (!choices) {
      continue;
    }

    describe(`jdl - ${optionName}`, () => {
      choices.forEach(optionValue => {
        if (isArray) {
          optionValue = `[${optionValue}]`;
        }
        describe(`with ${optionValue} value`, () => {
          let state: ImportState;

          before(() => {
            // A microfrontend needs a client framework.
            const extraConfig = optionName === 'microfrontend' && optionValue === true ? ' clientFramework angular' : '';
            const importer = createImporterFromContent(`application { config { ${optionName} ${optionValue}${extraConfig} } }`);
            state = importer.import();
          });

          it('should set expected value', () => {
            expect(state.exportedApplicationsWithEntities.jhipster.config[optionName]).toBe(optionValue);
          });
        });
      });

      if (isBoolean) {
        it('should not accept unknown value when creating importer', () => {
          expect(() => createImporterFromContent(`application { config { ${optionName} unknown } }`)).toThrow(/, but found: "unknown"/);
        });
      } else if (optionName === 'applicationType') {
        it('should accept another value when importing', () => {
          const state = createImporterFromContent(`application { config { ${optionName} other } }`).import();
          expect(state.exportedApplicationsWithEntities.jhipster.config[optionName]).toBe('other');
        });
      } else {
        it('should not accept unknown value when importing', () => {
          expect(() =>
            createImporterFromContent(`application { config { ${optionName} ${isArray ? `[unknown]` : 'unknown'} } }`).import(),
          ).toThrow(/The value 'unknown' is not allowed for the option '(.*)'/);
        });
      }
    });
  }
});

describe('lookupBlueprintsConfigs', () => {
  const option = (type: any, scope = 'storage') => ({ cli: { type }, scope });
  const lookup = (commands: Record<string, any>) => {
    const metas = Object.fromEntries(
      Object.entries(commands as Record<string, JHipsterCommandDefinition>).map(([namespace, command]) => [
        namespace,
        { namespace, resolved: `/${namespace.replace(':', '/')}/index.js`, requireSibling: () => ({ default: command }) },
      ]),
    ) as any;
    return { getGeneratorsMeta: () => metas, getGeneratorMeta: (namespace: string) => metas[namespace] };
  };
  const cliConfigs = (env: ReturnType<typeof lookup>, blueprintNamespaces: string[]) =>
    resolveCommand(
      { command: 'app' },
      { blueprintNamespaces, getGeneratorMeta: namespace => env.getGeneratorMeta(namespace) ?? getJHipsterStore().getMeta(namespace) },
    )!.configs;

  it('should take the definition of an imported command, as the command line', () => {
    const env = lookup({
      'jhipster-foo:alpha': { configs: { fooPort: option(Number) } },
      'jhipster-foo:server': { configs: { fooPort: option(Array) }, import: [':alpha'] },
    });
    expect(lookupBlueprintsConfigs(env, ['jhipster-foo']).fooPort).toBe(cliConfigs(env, ['jhipster-foo']).fooPort);
  });

  it('should take the definition of the command line for an option of several blueprints', () => {
    const env = lookup({
      'jhipster-foo:server': { configs: { fooPort: option(Number) } },
      'jhipster-bar:server': { configs: { fooPort: option(Array) } },
    });
    for (const namespaces of [
      ['jhipster-foo', 'jhipster-bar'],
      ['jhipster-bar', 'jhipster-foo'],
    ]) {
      const { fooPort } = lookupBlueprintsConfigs(env, namespaces);
      expect(fooPort).toBe(cliConfigs(env, namespaces).fooPort);
      expect(fooPort).toBe(env.getGeneratorMeta(`${namespaces[1]}:server`).requireSibling().default.configs.fooPort);
    }
  });

  it('should have the options of the commands the app command does not import', () => {
    const env = lookup({ 'jhipster-foo:other': { configs: { otherPort: option(Number), context: option(Number, 'context') } } });
    expect(Object.keys(lookupBlueprintsConfigs(env, ['jhipster-foo'], { filter: ({ scope }) => scope === 'storage' }))).toEqual([
      'otherPort',
    ]);
  });

  it('should take the last blueprint for an option of commands the app command does not import', () => {
    const foo = option(Number);
    const bar = option(Array);
    const env = lookup({ 'jhipster-foo:other': { configs: { otherPort: foo } }, 'jhipster-bar:other': { configs: { otherPort: bar } } });
    expect(lookupBlueprintsConfigs(env, ['jhipster-foo', 'jhipster-bar']).otherPort).toBe(bar);
    expect(lookupBlueprintsConfigs(env, ['jhipster-bar', 'jhipster-foo']).otherPort).toBe(foo);
  });

  it('should take the last definition the filter accepts', () => {
    const stored = option(Array);
    const env = lookup({
      'jhipster-foo:server': { configs: { fooPort: stored } },
      'jhipster-bar:server': { configs: { fooPort: option(Number, 'blueprint') } },
    });
    const filter = ({ scope }: { scope: string }) => scope === 'storage';
    expect(lookupBlueprintsConfigs(env, ['jhipster-foo', 'jhipster-bar'], { filter }).fooPort).toBe(stored);
  });

  it('should have none without blueprints', () => {
    expect(lookupBlueprintsConfigs(lookup({ 'jhipster-foo:app': { configs: { fooPort: option(Number) } } }), [])).toEqual({});
  });
});
