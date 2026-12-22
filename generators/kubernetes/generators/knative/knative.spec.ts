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

import { before, describe, expect, fn, it } from 'expect-node';

import { defaultHelpers as helpers, runResult } from '#testing';

const GENERATOR_KUBERNETES_KNATIVE = 'kubernetes:knative';

const expectedFiles = {
  eurekaregistry: ['./knative/registry-knative/jhipster-registry.yml', './knative/registry-knative/application-configmap.yml'],
  consulregistry: [
    './knative/registry-knative/consul.yml',
    './knative/registry-knative/consul-config-loader.yml',
    './knative/registry-knative/application-configmap.yml',
  ],
  jhgate: ['./knative/jhgate-knative/jhgate-mysql.yml', './knative/jhgate-knative/jhgate-service.yml'],
  jhgateingress: ['./knative/jhgate-knative/jhgate-ingress.yml'],
  customnamespace: ['./knative/namespace.yml'],
  msmysql: ['./knative/msmysql-knative/msmysql-service.yml', './knative/msmysql-knative/msmysql-mysql.yml'],
  mspsql: [
    './knative/mspsql-knative/mspsql-service.yml',
    './knative/mspsql-knative/mspsql-postgresql.yml',
    './knative/mspsql-knative/mspsql-elasticsearch.yml',
  ],
  msmongodb: ['./knative/msmongodb-knative/msmongodb-service.yml', './knative/msmongodb-knative/msmongodb-mongodb.yml'],
  msmariadb: ['./knative/msmariadb-knative/msmariadb-service.yml', './knative/msmariadb-knative/msmariadb-mariadb.yml'],
  msmssqldb: ['./knative/msmssqldb-knative/msmssqldb-service.yml', './knative/msmssqldb-knative/msmssqldb-mssql.yml'],
  prometheusmonit: [
    './knative/monitoring-knative/jhipster-prometheus-crd.yml',
    './knative/monitoring-knative/jhipster-prometheus-cr.yml',
    './knative/monitoring-knative/jhipster-grafana.yml',
    './knative/monitoring-knative/jhipster-grafana-dashboard.yml',
  ],
  jhgategateway: [
    './knative/jhgate-knative/jhgate-gateway.yml',
    './knative/jhgate-knative/jhgate-destination-rule.yml',
    './knative/jhgate-knative/jhgate-virtual-service.yml',
  ],
  applyScript: ['./knative/kubectl-knative-apply.sh'],
};

const helmExpectedFiles = {
  csvcfiles: [
    './knative/csvc-knative/Chart.yaml',
    './knative/csvc-knative/requirements.yml',
    './knative/csvc-knative/values.yml',
    './knative/csvc-knative/templates/_helpers.tpl',
  ],
  eurekaregistry: ['./knative/csvc-knative/templates/jhipster-registry.yml', './knative/csvc-knative/templates/application-configmap.yml'],
  consulregistry: [
    './knative/csvc-knative/templates/consul.yml',
    './knative/csvc-knative/templates/consul-config-loader.yml',
    './knative/csvc-knative/templates/application-configmap.yml',
  ],
  jhgate: [
    './knative/jhgate-knative/templates/jhgate-service.yml',
    './knative/jhgate-knative/Chart.yaml',
    './knative/jhgate-knative/requirements.yml',
    './knative/jhgate-knative/values.yml',
    './knative/jhgate-knative/templates/_helpers.tpl',
  ],
  customnamespace: ['./knative/namespace.yml'],
  msmysql: [
    './knative/msmysql-knative/Chart.yaml',
    './knative/msmysql-knative/requirements.yml',
    './knative/msmysql-knative/values.yml',
    './knative/msmysql-knative/templates/_helpers.tpl',
    './knative/msmysql-knative/templates/msmysql-service.yml',
  ],
  mspsql: [
    './knative/mspsql-knative/Chart.yaml',
    './knative/mspsql-knative/requirements.yml',
    './knative/mspsql-knative/values.yml',
    './knative/mspsql-knative/templates/_helpers.tpl',
    './knative/mspsql-knative/templates/mspsql-service.yml',
  ],
  msmongodb: [
    './knative/msmongodb-knative/Chart.yaml',
    './knative/msmongodb-knative/requirements.yml',
    './knative/msmongodb-knative/values.yml',
    './knative/msmongodb-knative/templates/_helpers.tpl',
    './knative/msmongodb-knative/templates/msmongodb-service.yml',
  ],
  msmariadb: [
    './knative/msmariadb-knative/Chart.yaml',
    './knative/msmariadb-knative/requirements.yml',
    './knative/msmariadb-knative/values.yml',
    './knative/msmariadb-knative/templates/_helpers.tpl',
    './knative/msmariadb-knative/templates/msmariadb-service.yml',
  ],
  kafka: ['./knative/samplekafka-knative/templates/samplekafka-service.yml'],
  jhgategateway: [
    './knative/jhgate-knative/templates/jhgate-gateway.yml',
    './knative/jhgate-knative/templates/jhgate-destination-rule.yml',
    './knative/jhgate-knative/templates/jhgate-virtual-service.yml',
  ],
  applyScript: ['./knative/helm-knative-apply.sh', './knative/helm-knative-upgrade.sh'],
};

describe('generator - Knative', () => {
  describe('Using K8s generator type', () => {
    describe('only gateway', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            adminPassword: 'meetup',
            dockerRepositoryName: 'jhipsterrepository',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'jhipsternamespace',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files and content', () => {
        runResult.assertFile(expectedFiles.consulregistry);
        runResult.assertFileContent('./knative/registry-knative/consul.yml', /-bootstrap-expect=3/);
      });
      it('creates expected gateway files and content', () => {
        runResult.assertFile(expectedFiles.jhgate);
        // runResult.assertFileContent('./knative/jhgate-knative/jhgate-service.yml', /image: jhipsterrepository\/jhgate/);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('gateway and mysql microservice', () => {
      before(async () => {
        const chosenApps = ['01-gateway', '02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(expectedFiles.jhgate);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(expectedFiles.msmysql);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('mysql microservice with custom namespace', () => {
      before(async () => {
        const chosenApps = ['02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'mynamespace',
            jhipsterConsole: true,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(expectedFiles.msmysql);
      });
      it('creates expected namespace file', () => {
        runResult.assertFile(expectedFiles.customnamespace);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('gateway and ingress', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            kubernetesServiceType: 'Ingress',
            ingressDomain: 'example.com',
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(expectedFiles.jhgate);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('MySQL and PostgreSQL microservices without gateway', () => {
      before(async () => {
        const chosenApps = ['02-mysql', '03-psql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it("doesn't creates gateway files", () => {
        runResult.assertNoFile(expectedFiles.jhgate);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(expectedFiles.msmysql);
      });
      it('creates expected psql files', () => {
        runResult.assertFile(expectedFiles.mspsql);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('reactive postgresql microservice', () => {
      before(async () => {
        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspaceApplicationAtFolder('reactive-psql', {
            applicationType: 'microservice',
            baseName: 'msreactivepsql',
            prodDatabaseType: 'postgresql',
            reactive: true,
            serverPort: 8081,
          })
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps: ['reactive-psql'],
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match service snapshot', () => {
        expect(runResult.getSnapshot('**/msreactivepsql-service.yml')).toMatchSnapshot();
      });
      it('sets the r2dbc username and no jdbc datasource', () => {
        runResult.assertFileContent('./knative/msreactivepsql-knative/msreactivepsql-service.yml', /SPRING_R2DBC_USERNAME/);
        runResult.assertNoFileContent('./knative/msreactivepsql-knative/msreactivepsql-service.yml', /SPRING_DATASOURCE_/);
      });
    });

    describe('neo4j microservice', () => {
      before(async () => {
        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspaceApplicationAtFolder('neo4j', {
            applicationType: 'microservice',
            baseName: 'msneo4j',
            databaseType: 'neo4j',
            serverPort: 8081,
          })
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps: ['neo4j'],
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('deploys neo4j with the application', () => {
        runResult.assertFile('./knative/msneo4j-knative/msneo4j-neo4j.yml');
      });
      it('sets the uri of the neo4j service', () => {
        runResult.assertFileContent(
          './knative/msneo4j-knative/msneo4j-service.yml',
          '- name: SPRING_NEO4J_URI\n          value: bolt://msneo4j-neo4j.default.svc.cluster.local:7687\n',
        );
      });
    });

    describe('neo4j microservice with helm', () => {
      before(async () => {
        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspaceApplicationAtFolder('neo4j', {
            applicationType: 'microservice',
            baseName: 'msneo4j',
            databaseType: 'neo4j',
            serverPort: 8081,
          })
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps: ['neo4j'],
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('deploys neo4j with the application, as no chart is required for it', () => {
        runResult.assertFile('./knative/msneo4j-knative/templates/msneo4j-neo4j.yml');
      });
    });

    describe('gateway, mysql, psql, mongodb, mariadb, mssql microservices', () => {
      before(async () => {
        const chosenApps = ['01-gateway', '02-mysql', '03-psql', '04-mongo', '07-mariadb', '11-mssql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(expectedFiles.jhgate);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(expectedFiles.msmysql);
      });
      it('creates expected psql files', () => {
        runResult.assertFile(expectedFiles.mspsql);
      });
      it('creates expected mongodb files', () => {
        runResult.assertFile(expectedFiles.msmongodb);
      });
      it('creates expected mariadb files', () => {
        runResult.assertFile(expectedFiles.msmariadb);
      });
      it('creates expected mssql files', () => {
        runResult.assertFile(expectedFiles.msmssqldb);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('mysql microservice with custom namespace and jhipster prometheus monitoring', () => {
      before(async () => {
        const chosenApps = ['02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'mynamespace',
            monitoring: 'prometheus',
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(expectedFiles.msmysql);
      });
      it('creates expected prometheus files', () => {
        runResult.assertFile(expectedFiles.prometheusmonit);
      });
      it('creates expected namespace file', () => {
        runResult.assertFile(expectedFiles.customnamespace);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });

    describe('gateway with istio routing files', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            ingressDomain: 'example.com',
            clusteredDbApps: [],
            generatorType: 'k8s',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(expectedFiles.consulregistry);
      });
      it('creates expected service gateway files', () => {
        runResult.assertFile(expectedFiles.jhgate);
      });
      it('pins each app to one Consul server with a destination rule', () => {
        runResult.assertFileContent('./knative/registry-knative/consul-destination-rule.yml', /useSourceIp: true/);
      });
      it('creates expected routing gateway and istio files', () => {
        runResult.assertFile(expectedFiles.jhgategateway);
      });
      it('create the apply script', () => {
        runResult.assertFile(expectedFiles.applyScript);
      });
    });
  });

  describe('Using Helm generator type', () => {
    describe('only gateway', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            adminPassword: 'meetup',
            dockerRepositoryName: 'jhipsterrepository',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'jhipsternamespace',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files and content', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected gateway files and content', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
        runResult.assertFileContent('./knative/jhgate-knative/requirements.yml', /name: mysql/);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('gateway and mysql microservice', () => {
      before(async () => {
        const chosenApps = ['01-gateway', '02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(helmExpectedFiles.msmysql);
        runResult.assertFileContent('./knative/msmysql-knative/requirements.yml', /name: mysql/);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('mysql microservice with custom namespace', () => {
      before(async () => {
        const chosenApps = ['02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'mynamespace',
            jhipsterConsole: true,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(helmExpectedFiles.msmysql);
        runResult.assertFileContent('./knative/msmysql-knative/requirements.yml', /name: mysql/);
      });
      it('creates expected namespace file', () => {
        runResult.assertFile(helmExpectedFiles.customnamespace);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('gateway and ingress', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            ingressType: 'gke',
            ingressDomain: 'example.com',
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected ingress files', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
        runResult.assertFileContent('./knative/jhgate-knative/requirements.yml', /name: mysql/);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('MySQL and PostgreSQL microservices without gateway', () => {
      before(async () => {
        const chosenApps = ['02-mysql', '03-psql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it("doesn't creates gateway files", () => {
        runResult.assertNoFile(helmExpectedFiles.jhgate);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(helmExpectedFiles.msmysql);
        runResult.assertFileContent('./knative/msmysql-knative/requirements.yml', /name: mysql/);
      });
      it('creates expected psql files', () => {
        runResult.assertFile(helmExpectedFiles.mspsql);
        runResult.assertFileContent('./knative/mspsql-knative/requirements.yml', /name: postgresql/);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('gateway, mysql, psql, mongodb, mariadb microservices', () => {
      before(async () => {
        const chosenApps = ['01-gateway', '02-mysql', '03-psql', '04-mongo', '07-mariadb'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            kubernetesServiceType: 'LoadBalancer',
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected gateway files', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(helmExpectedFiles.msmysql);
        runResult.assertFileContent('./knative/msmysql-knative/requirements.yml', /name: mysql/);
      });
      it('creates expected psql files', () => {
        runResult.assertFile(helmExpectedFiles.mspsql);
        runResult.assertFileContent('./knative/mspsql-knative/requirements.yml', /name: postgresql/);
      });
      it('creates expected mongodb files', () => {
        runResult.assertFile(helmExpectedFiles.msmongodb);
        runResult.assertFileContent('./knative/msmongodb-knative/requirements.yml', /name: mongodb-replicaset/);
      });
      it('creates expected mariadb files', () => {
        runResult.assertFile(helmExpectedFiles.msmariadb);
        runResult.assertFileContent('./knative/msmariadb-knative/requirements.yml', /name: mariadb/);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('mssql microservice', () => {
      before(async () => {
        const chosenApps = ['11-mssql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            jhipsterConsole: false,
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: false,
          });
      });
      it('should match service snapshot', () => {
        expect(runResult.getSnapshot('**/msmssqldb-service.yml')).toMatchSnapshot();
      });
    });

    describe('mysql microservice with custom namespace and jhipster prometheus monitoring', () => {
      before(async () => {
        const chosenApps = ['02-mysql'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'mynamespace',
            monitoring: 'prometheus',
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
      });
      it('creates expected mysql files', () => {
        runResult.assertFile(helmExpectedFiles.msmysql);
        runResult.assertFileContent('./knative/msmysql-knative/requirements.yml', /name: mysql/);
      });
      it('creates expected prometheus files', () => {
        runResult.assertFile(helmExpectedFiles.csvcfiles);
        runResult.assertFileContent('./knative/csvc-knative/requirements.yml', /name: prometheus/);
        runResult.assertFileContent('./knative/csvc-knative/requirements.yml', /name: grafana/);
      });
      it('creates expected namespace file', () => {
        runResult.assertFile(helmExpectedFiles.customnamespace);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });

    describe('gateway with istio routing files', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
          .withOptions({
            askAnswered: true,
          })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            ingressDomain: 'example.com',
            clusteredDbApps: [],
            generatorType: 'helm',
            istio: true,
          });
      });
      it('should match files snapshot', () => {
        expect(runResult.getSnapshot()).toMatchSnapshot();
      });
      it('creates expected registry files', () => {
        runResult.assertFile(helmExpectedFiles.consulregistry);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('creates expected service gateway files', () => {
        runResult.assertFile(helmExpectedFiles.jhgate);
        runResult.assertFile(helmExpectedFiles.csvcfiles);
      });
      it('pins each app to one Consul server with a destination rule', () => {
        runResult.assertFileContent('./knative/csvc-knative/templates/consul-destination-rule.yml', /useSourceIp: true/);
      });
      it('creates expected routing gateway and istio files', () => {
        runResult.assertFile(helmExpectedFiles.jhgategateway);
      });
      it('create the apply script', () => {
        runResult.assertFile(helmExpectedFiles.applyScript);
      });
    });
  });
  describe('knative check', () => {
    const chosenApps = ['01-gateway'];
    const knativeCommand = 'kubectl api-resources --api-group=serving.knative.dev --output=name --request-timeout=5s';
    let spawnStub: ReturnType<typeof fn>;
    const spawnCalls = (prefix: string) =>
      spawnStub.mock.calls
        .map(([method, command, options]) => ({ method, command, options }))
        .filter(({ command }) => command.startsWith(prefix));
    const warnings = (text: string) =>
      (runResult.env.adapter.log as any).warn.mock.calls
        .map(({ arguments: [message] }: { arguments: [string] }) => message)
        .filter((message: string) => message.includes(text));
    const runWithKubectl = async (kubectl: () => unknown, { generatorType = 'k8s' } = {}) => {
      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      spawnStub = fn((method: string, command: string) => {
        if (method === 'spawnCommand' && command === knativeCommand) {
          return kubectl();
        }
        if (method === 'spawnCommand' && command.startsWith('helm ')) {
          return Promise.resolve({ exitCode: 0, stdout: 'v3.16.1+g5a5449d', stderr: '' });
        }
        const result = { exitCode: 0, stdout: '', stderr: '' };
        return method.endsWith('Sync') ? result : Promise.resolve(result);
      });
      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES_KNATIVE)
        .withSpawnMock({ stub: spawnStub })
        .withOptions({ skipChecks: false })
        .withAnswers({
          deploymentApplicationType: 'microservice',
          directoryPath: '../',
          chosenApps,
          adminPassword: 'meetup',
          dockerRepositoryName: 'jhipsterrepository',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'jhipsternamespace',
          jhipsterConsole: false,
          clusteredDbApps: [],
          generatorType,
          istio: true,
          ingressDomain: 'example.com',
        });
    };

    describe('with Knative Serving installed', () => {
      before(async () => {
        await runWithKubectl(() =>
          Promise.resolve({ exitCode: 0, stdout: 'configurations.serving.knative.dev\nroutes.serving.knative.dev\n', stderr: '' }),
        );
      });
      it('asks the API discovery for Knative Serving with a timeout, without a shell pipeline', () => {
        expect(spawnCalls('kubectl api-resources')).toEqual([
          { method: 'spawnCommand', command: knativeCommand, options: { reject: false, stdio: 'pipe' } },
        ]);
      });
      it('does not check helm for the k8s generator type', () => {
        expect(spawnCalls('helm ')).toEqual([]);
      });
      it('does not warn', () => {
        expect(warnings('Knative Serving')).toEqual([]);
      });
    });

    describe('with Knative Serving missing', () => {
      before(async () => {
        await runWithKubectl(() => Promise.resolve({ exitCode: 0, stdout: '', stderr: '' }));
      });
      it('warns that Knative Serving is missing and where to install it', () => {
        expect(warnings('Knative Serving')).toEqual([
          'Knative Serving is not installed in your current Kubernetes cluster.\nMake sure you have Knative and Istio installed. Read https://knative.dev/docs/install/\n',
        ]);
      });
    });

    describe('with an unreachable cluster', () => {
      before(async () => {
        await runWithKubectl(() =>
          Promise.resolve({
            exitCode: 1,
            stdout: '',
            stderr: 'Unable to connect to the server: context deadline exceeded',
            shortMessage: 'Command failed with exit code 1: kubectl api-resources',
          }),
        );
      });
      it('warns that Knative Serving could not be checked', () => {
        expect(warnings('Knative Serving')).toEqual([
          'Unable to check whether Knative Serving is installed: kubectl could not query your current Kubernetes cluster.\nMake sure the current kubectl context is the cluster you deploy to, with Knative and Istio installed. Read https://knative.dev/docs/install/\n',
        ]);
      });
    });

    describe('with the helm generator type', () => {
      before(async () => {
        await runWithKubectl(() => Promise.resolve({ exitCode: 0, stdout: 'services.serving.knative.dev\n', stderr: '' }), {
          generatorType: 'helm',
        });
      });
      it('checks helm', () => {
        expect(spawnCalls('helm ')).toEqual([
          { method: 'spawnCommand', command: 'helm version --short', options: { reject: false, stdio: 'pipe' } },
        ]);
      });
      it('does not warn', () => {
        expect(warnings('helm')).toEqual([]);
      });
    });
  });
});
