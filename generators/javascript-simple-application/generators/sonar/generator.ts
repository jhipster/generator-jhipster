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
import { JavascriptSimpleApplicationGenerator } from '../../generator.ts';

/**
 * Sonar for an application analysed by the npm scanner, like a client without a backend: the sonar-project.properties of
 * base-simple-application:sonar, and the scanner in the package.json of the root.
 */
export default class SonarGenerator extends JavascriptSimpleApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    await this.dependsOnBootstrap('javascript-simple-application');
    if (!this.delegateToBlueprint) {
      await this.dependsOnJHipster('jhipster:base-simple-application:sonar');
    }
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addScanner({ application }) {
        this.packageJson.merge({
          scripts: {
            // The command of sonarqube-scanner, which reads the sonar-project.properties of the root.
            'sonar:scanner': 'sonar-scanner-npm',
          },
          devDependencies: {
            'sonarqube-scanner': application.nodeDependencies['sonarqube-scanner'],
          },
        });
      },
    });
  }

  get [JavascriptSimpleApplicationGenerator.POST_WRITING]() {
    return this.postWriting;
  }
}
