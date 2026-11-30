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
import { extname } from 'node:path';

import { passthrough } from '@yeoman/transform';
import { isFileStateDeleted, isFileStateModified } from 'mem-fs-editor/state';

import { mutateDefaults } from '../../../../lib/utils/index.ts';
import { JavaApplicationGenerator } from '../../../java/generator.ts';
import { addJavaAnnotation } from '../../../java/support/add-java-annotation.ts';
import type { Application as LanguagesApplication } from '../../../languages/index.ts';

import { GRAALVM_REACHABILITY_METADATA, NETTY_COMMON_REACHABILITY_METADATA } from './internal/constants.ts';
import { mavenDefinition } from './internal/maven-definition.ts';

export default class GraalvmGenerator extends JavaApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('java');
      await this.dependsOnJHipster('jhipster:java-simple-application:build-tool');
    }
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      loading({ applicationDefaults }) {
        applicationDefaults({
          graalvmReachabilityMetadata:
            this.useVersionPlaceholders ? 'GRAALVM_REACHABILITY_METADATA_VERSION' : GRAALVM_REACHABILITY_METADATA,
        });
      },
      load({ application }) {
        this.loadJavaDependenciesFromGradleCatalog(application.javaDependencies);
      },
      packageJson({ application }) {
        const { buildToolGradle, packageJsonScripts } = application;
        const scripts =
          buildToolGradle ?
            {
              'native-package': './gradlew nativeCompile -Pnative -Pprod -x test -x integrationTest',
              'native-package-dev': './gradlew nativeCompile -Pnative -Pdev -x test -x integrationTest',
              'native-start': './build/native/nativeCompile/native-executable --spring.profiles.active=e2e,secret-samples,prod',
            }
          : {
              'native-package': './mvnw package -B -ntp -Pnative,prod -DskipTests',
              'native-package-dev': './mvnw package -B -ntp -Pnative,dev,webapp -DskipTests',
              'native-start': './target/native-executable --spring.profiles.active=e2e,secret-samples,prod',
            };
        mutateDefaults(packageJsonScripts, {
          'native-e2e': 'concurrently -k -s first -n application,e2e -c red,blue npm:native-start npm:e2e:headless',
          ...scripts,
        });
      },
    });
  }

  get [JavaApplicationGenerator.PREPARING]() {
    return this.delegateTasksToBlueprint(() => this.preparing);
  }

  get default() {
    return this.asDefaultTaskGroup({
      // workaround for https://github.com/spring-projects/spring-boot/issues/32195
      disabledInAotModeAnnotation({ application }) {
        this.queueTransformStream(
          {
            name: 'adding @DisabledInAotMode annotations',
            filter: file =>
              !isFileStateDeleted(file) &&
              isFileStateModified(file) &&
              file.path.startsWith(this.destinationPath(application.srcTestJava)) &&
              extname(file.path) === '.java',
            refresh: false,
          },
          passthrough(file => {
            const contents = file.contents.toString('utf8');
            if (/@(MockBean|SpyBean)/.test(contents) || (application.reactive && /@AuthenticationIntegrationTest/.test(contents))) {
              file.contents = Buffer.from(
                addJavaAnnotation(contents, { package: 'org.springframework.test.context.aot', annotation: 'DisabledInAotMode' }),
              );
            }
          }),
        );
      },
    });
  }

  get [JavaApplicationGenerator.DEFAULT]() {
    return this.delegateTasksToBlueprint(() => this.default);
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writingTemplateTask({ application }) {
        await this.writeFiles({
          sections: {
            common: [{ templates: ['README.md.jhi.native'] }],
            gradle: [
              {
                condition: ctx => ctx.buildToolGradle,
                templates: ['gradle/native.gradle'],
              },
            ],
          },
          context: { ...application, nettyCommonReachabilityMetadata: NETTY_COMMON_REACHABILITY_METADATA },
        });
      },
    });
  }

  get [JavaApplicationGenerator.WRITING]() {
    return this.delegateTasksToBlueprint(() => this.writing);
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      customizeGradle({ application, source }) {
        const { buildToolGradle, javaDependencies } = application;
        if (!buildToolGradle) return;

        source.addGradleDependencyCatalogPlugin!({
          addToBuild: true,
          pluginName: 'graalvm',
          id: 'org.graalvm.buildtools.native',
          version: javaDependencies.nativeBuildTools,
        });

        source.applyFromGradle!({ script: 'gradle/native.gradle' });
      },

      customizeMaven({ application, source }) {
        const { buildToolMaven, reactive, databaseTypeSql, javaDependencies, graalvmReachabilityMetadata } = application;
        if (!buildToolMaven) return;
        const { nativeLanguageDefinition, languagesDefinition } = application as unknown as LanguagesApplication;

        source.addMavenDefinition!(
          mavenDefinition({
            graalvmReachabilityMetadata,
            reactive,
            nativeBuildToolsVersion: javaDependencies.nativeBuildTools,
            databaseTypeSql,
            userLanguage: nativeLanguageDefinition.languageTag,
            languages: languagesDefinition?.map(def => def.languageTag) ?? [nativeLanguageDefinition.languageTag],
            hibernate7: true,
          }),
        );
      },
    });
  }

  get [JavaApplicationGenerator.POST_WRITING]() {
    return this.delegateTasksToBlueprint(() => this.postWriting);
  }
}
