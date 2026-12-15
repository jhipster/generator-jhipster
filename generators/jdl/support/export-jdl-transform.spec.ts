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
import { join } from 'node:path';
import { Readable } from 'node:stream';

import type { MemFsEditorFile } from 'mem-fs-editor';

import { exportJDLTransform } from './export-jdl-transform.ts';
import { importJDLTransform } from './import-jdl-transform.ts';

// A directory that does not exist: the transforms read nothing from the disk.
const destinationPath = join(import.meta.dirname, 'not-existing');
const jdlStorePath = join(destinationPath, 'app.jdl');
const yoRcPath = join(destinationPath, '.yo-rc.json');

const toFile = (path: string, contents: string) => ({ path, contents: Buffer.from(contents) }) as MemFsEditorFile;

/** The files after a generation with a jdl store: exported to the jdl store, then imported from it. */
const roundTripFiles = async (yoRc: Record<string, unknown>, entities: Record<string, unknown>[] = []) => {
  const entityFiles = entities.map(entity => toFile(join(destinationPath, '.jhipster', `${entity.name}.json`), JSON.stringify(entity)));
  const exported: MemFsEditorFile[] = await Readable.from([toFile(yoRcPath, JSON.stringify(yoRc)), ...entityFiles])
    .compose(exportJDLTransform({ destinationPath, jdlStorePath }))
    .toArray();
  const imported: MemFsEditorFile[] = await Readable.from(exported)
    .compose(importJDLTransform({ destinationPath, jdlStorePath }))
    .toArray();
  return Object.fromEntries(imported.map(file => [file.path, file.contents!.toString()]));
};

/** The `.yo-rc.json` after a generation with a jdl store. */
const roundTrip = async (yoRc: Record<string, unknown>) => JSON.parse((await roundTripFiles(yoRc))[yoRcPath]);

/** An entity as the import writes it: in the application, with its annotations. */
const asImported = (entity: Record<string, unknown>) => ({ annotations: {}, ...entity, applications: ['jhipster'] });

/** The entities after a generation with a jdl store. */
const roundTripEntities = async (entities: Record<string, unknown>[]) => {
  const files = await roundTripFiles({ 'generator-jhipster': { jdlStore: 'app.jdl', baseName: 'jhipster' } }, entities);
  return entities.map(entity => JSON.parse(files[join(destinationPath, '.jhipster', `${entity.name}.json`)]));
};

describe('generator - jdl - exportJDLTransform', () => {
  const application = { jdlStore: 'app.jdl', baseName: 'jhipster', jhipsterVersion: '9.4.0' };

  it('keeps an application option', async () => {
    expect(await roundTrip({ 'generator-jhipster': application })).toMatchObject({
      'generator-jhipster': { baseName: 'jhipster', jhipsterVersion: '9.4.0' },
    });
  });

  it('keeps the config of a blueprint', async () => {
    const blueprintConfig = { myRecord: 'value', myObject: { nested: true } };
    expect(await roundTrip({ 'generator-jhipster': application, 'generator-jhipster-foo': blueprintConfig })).toMatchObject({
      'generator-jhipster': { baseName: 'jhipster' },
      'generator-jhipster-foo': blueprintConfig,
    });
  });

  describe('keeps the entities', () => {
    it('keeps the skipClient and skipServer options', async () => {
      const entities = [{ name: 'Product', fields: [], relationships: [], skipClient: true, skipServer: true }];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('keeps the value of an enum with spaces', async () => {
      const entities = [
        {
          name: 'Product',
          fields: [{ fieldName: 'status', fieldType: 'Status', fieldValues: 'IN_STOCK (in stock),SOLD_OUT (sold-out),GONE' }],
          relationships: [],
        },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('keeps the value of an enum with quotes and backslashes', async () => {
      const entities = [
        {
          name: 'Product',
          fields: [{ fieldName: 'status', fieldType: 'Status', fieldValues: String.raw`QUOTE (say "hi"),SLASH (a \ b),GONE` }],
          relationships: [],
        },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('keeps the documentation of enum values', async () => {
      const entities = [
        {
          name: 'Product',
          fields: [
            {
              fieldName: 'availability',
              fieldType: 'Availability',
              fieldValues: 'AVAILABLE,BACKORDER,DISCONTINUED',
              fieldTypeDocumentation: 'Availability of a product',
              fieldValuesJavadocs: {
                AVAILABLE: String.raw`Can ship */ now`,
                BACKORDER: String.raw`Waiting *\/ for stock`,
                DISCONTINUED: String.raw`Use C:\legacy`,
              },
            },
          ],
          relationships: [],
        },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('reads the values of an enum written with spaces after the commas', async () => {
      const field = { fieldName: 'status', fieldType: 'Status' };
      const entity = { name: 'Product', relationships: [] };
      const [imported] = await roundTripEntities([
        { ...entity, fields: [{ ...field, fieldValues: 'IN_STOCK, SOLD_OUT (sold out) , GONE' }] },
      ]);
      expect(imported).toEqual(asImported({ ...entity, fields: [{ ...field, fieldValues: 'IN_STOCK,SOLD_OUT (sold out),GONE' }] }));
    });

    it('keeps the options of a field, a repeated one and a string in quotes', async () => {
      const entities = [
        {
          name: 'Product',
          fields: [{ fieldName: 'name', fieldType: 'String', options: { key: ['a', 'b c'], level: 2, flag: true, off: false } }],
          relationships: [],
        },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('keeps the options of a relationship, a repeated one and a string with a space', async () => {
      const entities = [
        {
          name: 'Order',
          fields: [],
          relationships: [
            {
              relationshipSide: 'left',
              relationshipType: 'many-to-one',
              otherEntityName: 'customer',
              relationshipName: 'customer',
              options: { onDelete: 'SET NULL', onUpdate: 'CASCADE', key: ['a', 'b'], level: 2 },
            },
          ],
        },
        { name: 'Customer', fields: [], relationships: [] },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });

    it('keeps the annotations of an entity', async () => {
      const entities = [
        {
          name: 'Product',
          fields: [],
          relationships: [],
          annotations: { changelogDate: '20240101000000', level: 2, flag: true, label: 'a "b"' },
        },
      ];
      expect(await roundTripEntities(entities)).toEqual(entities.map(asImported));
    });
  });
});
