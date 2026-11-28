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
import type { EditorMetadata } from '../../../base-core/api.ts';
import { type PropertiesFileLines, editPropertiesFileCallback } from '../../../base-core/support/index.ts';
import BaseSimpleApplicationGenerator from '../../index.ts';
import type { Application, Config, Options } from '../../types.ts';

import type { Source } from './types.ts';

/** sonar-project.properties is formatted with prettier when committing, its edits must keep this metadata. */
export const SONAR_PROPERTIES_METADATA: EditorMetadata = { prettier: true };

/**
 * The sonar-project.properties of the root of the project, and the source API the other generators add their properties
 * with: a generator not running, like a blueprint replacing it with nothing, leaves the file and the API out.
 */
export default class SonarGenerator extends BaseSimpleApplicationGenerator<Application, Config, Options, Source> {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('base-simple-application');
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      sourceApi({ source }) {
        source.ignoreSonarRule = ({ ruleId, ruleKey, resourceKey, comment }) => {
          this.editFile(
            'sonar-project.properties',
            { metadata: SONAR_PROPERTIES_METADATA },
            editPropertiesFileCallback([
              {
                key: 'sonar.issue.ignore.multicriteria',
                value: ruleId,
                valueSep: ', ',
              },
              {
                key: `sonar.issue.ignore.multicriteria.${ruleId}.resourceKey`,
                value: resourceKey,
                comment,
              },
              {
                key: `sonar.issue.ignore.multicriteria.${ruleId}.ruleKey`,
                value: ruleKey,
              },
            ]),
          );
        };
        source.addSonarProperties = properties => {
          // Adds new properties before the sonar.issue.ignore.multicriteria key
          this.editFile(
            'sonar-project.properties',
            { metadata: SONAR_PROPERTIES_METADATA },
            editPropertiesFileCallback((lines, newValueCallback) => {
              let multicriteriaIndex = lines.findIndex(line => Array.isArray(line) && line[0] === 'sonar.issue.ignore.multicriteria');
              if (lines[multicriteriaIndex - 1] === '') {
                multicriteriaIndex--;
              }
              const indexToInsert = multicriteriaIndex === -1 ? lines.length : multicriteriaIndex;
              for (const { key, value, valueSep, comment } of properties) {
                const existingLine = lines.find(line => Array.isArray(line) && line[0] === key) as [string, string] | undefined;
                if (existingLine) {
                  existingLine[1] = newValueCallback(value, existingLine[1], valueSep);
                } else {
                  const itemsToAdd: PropertiesFileLines = [[key, newValueCallback(value)]];
                  if (comment) {
                    itemsToAdd.unshift(comment);
                  }
                  lines.splice(indexToInsert, 0, ...itemsToAdd);
                }
              }
              return lines;
            }),
          );
        };
      },
    });
  }

  get [BaseSimpleApplicationGenerator.PREPARING]() {
    return this.delegateTasksToBlueprint(() => this.preparing);
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writing({ application }) {
        await this.writeFiles({
          blocks: [{ templates: [{ file: 'sonar-project.properties', metadata: SONAR_PROPERTIES_METADATA }] }],
          context: application,
        });
      },
    });
  }

  get [BaseSimpleApplicationGenerator.WRITING]() {
    return this.delegateTasksToBlueprint(() => this.writing);
  }
}
