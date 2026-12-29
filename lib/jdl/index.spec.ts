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

import { describe, expect, it } from 'expect-node';

// The importer `generator-jhipster/jdl` exports, with the parser and the JHipster definitions of `lib/jdl-config`.
import { createJDLRuntime, getDefaultJDLDefinitions } from '../jdl-config/jdl-runtime.ts';
import { buildJDLApplicationConfig } from '../jdl-config/jhipster-jdl-config.ts';

import { convertEntitiesToJDL } from './converters/json-to-jdl-entity-converter.ts';
import { type JDLDefinitions, parseJDL } from './core/parsing/index.ts';
import { createImporterFromContent } from './index.ts';

const defaults = getDefaultJDLDefinitions();
/** The JHipster entity options, and one more. */
const entity: JDLDefinitions['entity'] = {
  configs: { ...defaults.entity.configs, audited: { description: 'Audited entities', jdl: { type: 'unary' } } },
};
const importerConfiguration = { applicationName: 'jhipster', databaseType: 'sql' };

describe('jdl - generator-jhipster/jdl', () => {
  it('parses a jdl with the JHipster definitions', () => {
    const { ast, diagnostics } = parseJDL('entity A\ndto A with mapstruct', createJDLRuntime());
    expect(diagnostics).toEqual([]);
    expect(ast?.entities.map(({ name }) => name)).toEqual(['A']);
  });

  it('parses a jdl with definitions of a tool', () => {
    const content = 'entity A\naudited A';
    expect(parseJDL(content, createJDLRuntime()).diagnostics.map(({ ruleId }) => ruleId)).toEqual(['syntax']);
    expect(parseJDL(content, createJDLRuntime({ entity })).diagnostics).toEqual([]);
  });

  it('imports a jdl with definitions, the JHipster ones completing the others', () => {
    const content = 'entity A\naudited A\ndto A with mapstruct';
    expect(() => createImporterFromContent(content, importerConfiguration).import()).toThrow(/audited/);
    const { exportedEntities } = createImporterFromContent(content, importerConfiguration, { entity }).import();
    expect(exportedEntities.map(({ name, dto }) => ({ name, dto }))).toEqual([{ name: 'A', dto: 'mapstruct' }]);
  });

  it('imports a jdl with the application options of a generator', () => {
    // The application options are the ones of the generator only.
    const application = buildJDLApplicationConfig({
      baseName: { description: 'Application name', jdl: { type: 'string', tokenType: 'NAME' }, scope: 'storage' },
      myOption: { description: 'My option', jdl: { type: 'boolean', tokenType: 'BOOLEAN' }, scope: 'storage' },
    });
    const content = 'application {\n  config {\n    baseName jhipster\n    myOption true\n  }\n}';
    expect(() => createImporterFromContent(content).import()).toThrow(/myOption/);
    const { exportedApplications } = createImporterFromContent(content, undefined, application).import();
    expect(exportedApplications[0]['generator-jhipster']).toMatchObject({ baseName: 'jhipster', myOption: true });
  });

  it('exports the id a relationship shows only in place of the default label of the entity', () => {
    const relationshipsOf = (annotation: string) => {
      const content = `${annotation}
entity Client { name String }
entity Order
relationship ManyToOne { Order{agent(id)} to Client, Order{payer(name)} to Client, Order{client} to Client }`;
      const { exportedEntities } = createImporterFromContent(content, importerConfiguration).import();
      return convertEntitiesToJDL(new Map(exportedEntities.map(jsonEntity => [jsonEntity.name, jsonEntity]))).toString();
    };
    const labelled = relationshipsOf('@DefaultLabel(name)');
    expect(labelled).toContain('@DefaultLabel("name")');
    expect(['Order{agent(id)}', 'Order{payer(name)}', 'Order{client}'].filter(side => labelled.includes(side))).toHaveLength(3);
    expect(relationshipsOf('')).toContain('Order{agent} to Client');
  });
});
