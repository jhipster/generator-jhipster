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
import { mutateDefaults } from '../../../../lib/utils/index.ts';
import type { Source as CommonSource } from '../../../common/types.d.ts';
import { JavaApplicationGenerator } from '../../generator.ts';

const WAIT_TIMEOUT = 3 * 60000;

export default class ServerGenerator extends JavaApplicationGenerator {
  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('java');
    }
  }

  get postPreparing() {
    return this.asPostPreparingTaskGroup({
      // The scripts of the root package.json, written by javascript-simple-application: a script already set, by a blueprint, is kept.
      packageJsonBackendScripts({ application }) {
        const javaCommonLog = `-Dlogging.level.ROOT=OFF -Dlogging.level.tech.jhipster=OFF -Dlogging.level.${application.packageName}=OFF`;
        const javaTestLog =
          '-Dlogging.level.org.springframework=OFF -Dlogging.level.org.springframework.web=OFF -Dlogging.level.org.springframework.security=OFF';
        const { buildTool, nodePackageManager } = application;
        const mavenExcludeWebapp = application.skipClient ? '' : ` -Dskip.installnode${nodePackageManager} -Dskip.${nodePackageManager}`;
        const gradleExcludeWebapp = application.skipClient ? '' : '-x webapp -x webapp_test';

        mutateDefaults(
          application.packageJsonScripts,
          buildTool === 'maven' ?
            {
              'app:start': './mvnw -ntp --batch-mode',
              'backend:info': './mvnw --version',
              'backend:doc:test': './mvnw -ntp javadoc:javadoc --batch-mode',
              'backend:nohttp:test': './mvnw -ntp checkstyle:check --batch-mode',
              'backend:start': `./mvnw${mavenExcludeWebapp} -ntp --batch-mode`,
              'java:jar': './mvnw -ntp verify -DskipTests --batch-mode',
              'java:war': './mvnw -ntp verify -DskipTests --batch-mode -Pwar',
              'java:docker': './mvnw -ntp verify -DskipTests -Pprod jib:dockerBuild',
              'backend:unit:test': `./mvnw -ntp${mavenExcludeWebapp} verify --batch-mode ${javaCommonLog} ${javaTestLog}`,
              // The plugins of the prod profile, the one of the tests and of the e2e package, are downloaded running them.
              'backend:build-cache': `./mvnw dependency:go-offline -ntp -Pprod && npm run backend:doc:test && npm run backend:nohttp:test && npm run ci:e2e:package${mavenExcludeWebapp ? ` --${mavenExcludeWebapp}` : ''}`,
              'backend:debug':
                './mvnw -Dspring-boot.run.jvmArguments="-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:8000"',
            }
          : {},
          buildTool === 'gradle' ?
            {
              'app:start': './gradlew',
              'backend:info': './gradlew -v',
              'backend:doc:test': `./gradlew javadoc ${gradleExcludeWebapp}`,
              'backend:nohttp:test': `./gradlew checkstyleNohttp checkstyleMain spotlessCheck ${gradleExcludeWebapp}`,
              'backend:start': `./gradlew ${gradleExcludeWebapp}`,
              'java:jar': './gradlew bootJar -x test -x integrationTest',
              'java:war': './gradlew bootWar -Pwar -x test -x integrationTest',
              'java:docker': './gradlew bootJar -Pprod jibDockerBuild',
              'backend:unit:test': `./gradlew test integrationTest ${gradleExcludeWebapp} ${javaCommonLog} ${javaTestLog}`,
              'backend:build-cache': `npm run backend:info && npm run backend:nohttp:test && npm run ci:e2e:package${gradleExcludeWebapp ? ` -- ${gradleExcludeWebapp}` : ''}`,
            }
          : {},
          {
            'java:jar:dev': 'npm run java:jar -- -Pdev,webapp',
            'java:jar:prod': 'npm run java:jar -- -Pprod',
            'java:war:dev': 'npm run java:war -- -Pdev,webapp',
            'java:war:prod': 'npm run java:war -- -Pprod',
            'java:docker:dev': 'npm run java:docker -- -Pdev,webapp',
            'java:docker:prod': 'npm run java:docker -- -Pprod',
            // Builds the Docker image of the application: docker-compose suggests it to the applications whose package.json has it.
            'docker:build': 'npm run java:docker',
            // TODO v10: remove, java:docker builds the image of the architecture of the Docker daemon.
            'java:docker:arm64': 'npm run java:docker',
            'ci:backend:test':
              'npm run backend:info && npm run backend:doc:test && npm run backend:nohttp:test && npm run backend:unit:test -- -P$npm_package_config_default_environment',
            'ci:e2e:package':
              'npm run java:$npm_package_config_packaging:$npm_package_config_default_environment -- -Pe2e -Denforcer.skip=true',
            'preci:e2e:server:start': 'npm run services:db:await --if-present && npm run services:others:await --if-present',
            'ci:e2e:server:start': `java -jar ${application.javaPackagingDestDir}e2e.$npm_package_config_packaging --spring.profiles.active=e2e,secret-samples,$npm_package_config_default_environment${application.e2eTls ? ',tls,tls-samples' : ''} ${javaCommonLog} ${javaTestLog} --logging.level.org.springframework.web=ERROR`,
          },
        );
      },
      packageJsonE2eScripts({ application }) {
        let applicationWaitTimeout = WAIT_TIMEOUT * (application.applicationTypeGateway ? 2 : 1);
        applicationWaitTimeout = application.authenticationTypeOauth2 ? applicationWaitTimeout * 2 : applicationWaitTimeout;
        // With e2eTls, `ci:e2e:run` sets E2E_SERVER_PROTOCOL to https, the packaged server being started with its tls
        // profile; the server of the development flows keeps http. wait-on does not verify the certificate, which is
        // self-signed.
        // eslint-disable-next-line no-template-curly-in-string
        const protocol = application.e2eTls ? '${E2E_SERVER_PROTOCOL:-http}' : 'http';
        const applicationEndpoint =
          application.applicationTypeMicroservice ?
            `http-get://${application.loopbackAddress}:${application.gatewayServerPort}/${application.endpointPrefix}/management/health/readiness`
          : `${protocol}-get://${application.loopbackAddress}:$npm_package_config_backend_port/management/health`;
        mutateDefaults(application.packageJsonScripts, {
          'ci:server:await': `echo "Waiting for server at port $npm_package_config_backend_port to start" && wait-on -t ${applicationWaitTimeout} ${applicationEndpoint} && echo "Server at port $npm_package_config_backend_port started"`,
        });
      },
    });
  }

  get [JavaApplicationGenerator.POST_PREPARING]() {
    return this.delegateTasksToBlueprint(() => this.postPreparing);
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      packageJsonScripts({ application }) {
        const packageJsonConfigStorage = this.packageJson.createStorage('config').createProxy();
        packageJsonConfigStorage.backend_port = application.gatewayServerPort || application.serverPort;
        packageJsonConfigStorage.packaging = application.defaultPackaging;
      },
      sonar({ application, source }) {
        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'S7027-dto',
          ruleKey: 'javaarchitecture:S7027',
          resourceKey: `${application.javaPackageSrcDir}service/dto/**/*`,
          comment: 'Rule java:S7027 is ignored for dtos',
        });

        (source as CommonSource).ignoreSonarRule?.({
          ruleId: 'UndocumentedApi',
          ruleKey: 'squid:UndocumentedApi',
          resourceKey: `${application.javaPackageSrcDir}**/*`,
          comment:
            'Rule java:S1176 is ignored, as we want to follow "clean code" guidelines and classes, methods and arguments names should be self-explanatory',
        });
      },
    });
  }

  get [JavaApplicationGenerator.POST_WRITING]() {
    return this.delegateTasksToBlueprint(() => this.postWriting);
  }
}
