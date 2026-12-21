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
import { join } from 'node:path';

import { createReproducibleBase64Secret, createReproducibleRandomBytes, createReproducibleSecret } from '../../lib/utils/secret.ts';
import { CONTEXT_DATA_APPLICATION_KEY } from '../base-simple-application/support/index.ts';

import type { WorkspacesApplication as KubernetesApplication } from './types.ts';

import { defaultHelpers as helpers, runResult } from '#testing';

const GENERATOR_KUBERNETES = 'kubernetes';

const expectedFiles = {
  eurekaregistry: ['./kubernetes/registry-k8s/jhipster-registry.yml', './kubernetes/registry-k8s/application-configmap.yml'],
  consulregistry: [
    './kubernetes/registry-k8s/consul.yml',
    './kubernetes/registry-k8s/consul-config-loader.yml',
    './kubernetes/registry-k8s/application-configmap.yml',
  ],
  jhgate: [
    './kubernetes/jhgate-k8s/jhgate-deployment.yml',
    './kubernetes/jhgate-k8s/jhgate-mysql.yml',
    './kubernetes/jhgate-k8s/jhgate-service.yml',
  ],
  jhgateingress: ['./kubernetes/jhgate-k8s/jhgate-ingress.yml'],
  customnamespace: ['./kubernetes/namespace.yml'],
  msmysql: [
    './kubernetes/msmysql-k8s/msmysql-deployment.yml',
    './kubernetes/msmysql-k8s/msmysql-mysql.yml',
    './kubernetes/msmysql-k8s/msmysql-service.yml',
  ],
  mspsql: [
    './kubernetes/mspsql-k8s/mspsql-deployment.yml',
    './kubernetes/mspsql-k8s/mspsql-postgresql.yml',
    './kubernetes/mspsql-k8s/mspsql-service.yml',
    './kubernetes/mspsql-k8s/mspsql-elasticsearch.yml',
  ],
  msmongodb: [
    './kubernetes/msmongodb-k8s/msmongodb-deployment.yml',
    './kubernetes/msmongodb-k8s/msmongodb-mongodb.yml',
    './kubernetes/msmongodb-k8s/msmongodb-service.yml',
  ],
  msmariadb: [
    './kubernetes/msmariadb-k8s/msmariadb-deployment.yml',
    './kubernetes/msmariadb-k8s/msmariadb-mariadb.yml',
    './kubernetes/msmariadb-k8s/msmariadb-service.yml',
  ],
  msmssqldb: [
    './kubernetes/msmssqldb-k8s/msmssqldb-deployment.yml',
    './kubernetes/msmssqldb-k8s/msmssqldb-mssql.yml',
    './kubernetes/msmssqldb-k8s/msmssqldb-service.yml',
  ],
  monolith: [
    './kubernetes/samplemysql-k8s/samplemysql-deployment.yml',
    './kubernetes/samplemysql-k8s/samplemysql-mysql.yml',
    './kubernetes/samplemysql-k8s/samplemysql-service.yml',
    './kubernetes/samplemysql-k8s/samplemysql-elasticsearch.yml',
  ],
  kafka: [
    './kubernetes/samplekafka-k8s/samplekafka-deployment.yml',
    './kubernetes/samplekafka-k8s/samplekafka-mysql.yml',
    './kubernetes/samplekafka-k8s/samplekafka-service.yml',
    './kubernetes/messagebroker-k8s/kafka.yml',
  ],
  prometheusmonit: [
    './kubernetes/monitoring-k8s/jhipster-prometheus-crd.yml',
    './kubernetes/monitoring-k8s/jhipster-prometheus-cr.yml',
    './kubernetes/monitoring-k8s/jhipster-grafana.yml',
    './kubernetes/monitoring-k8s/jhipster-grafana-dashboard.yml',
  ],
  jhgategateway: [
    './kubernetes/jhgate-k8s/jhgate-gateway.yml',
    './kubernetes/jhgate-k8s/jhgate-destination-rule.yml',
    './kubernetes/jhgate-k8s/jhgate-virtual-service.yml',
  ],
  applyScript: ['./kubernetes/kubectl-apply.sh'],
  keycloak: [
    './kubernetes/keycloak-k8s/keycloak.yml',
    './kubernetes/keycloak-k8s/keycloak-configmap.yml',
    './kubernetes/keycloak-k8s/keycloak-postgresql.yml',
  ],
  certmanager: ['./kubernetes/cert-manager/letsencrypt-staging-ca-secret.yml', './kubernetes/cert-manager/letsencrypt-staging-issuer.yml'],
};

describe('generator - Kubernetes', () => {
  describe('only gateway', () => {
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          deploymentApplicationType: 'gateway',
          directoryPath: '../',
          chosenApps,
          adminPassword: 'meetup',
          dockerRepositoryName: 'jhipsterrepository',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'jhipsternamespace',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files and content', () => {
      runResult.assertFile(expectedFiles.consulregistry);
      runResult.assertFileContent('./kubernetes/registry-k8s/consul.yml', /-bootstrap-expect=3/);
      runResult.assertNoFile('./kubernetes/registry-k8s/consul-destination-rule.yml');
    });
    it('creates expected gateway files and content', () => {
      runResult.assertFile(expectedFiles.jhgate);
      runResult.assertFileContent('./kubernetes/jhgate-k8s/jhgate-deployment.yml', /image: jhipsterrepository\/jhgate/);
      runResult.assertFileContent('./kubernetes/jhgate-k8s/jhgate-deployment.yml', /jhipsternamespace.svc.cluster/);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('a postgresql microservice with the password of the databases given', () => {
    before(async () => {
      const chosenApps = ['03-psql'];

      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
          dbRandomPassword: 'given-password',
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
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });

    it('should store it instead of generating one', () => {
      runResult.assertJsonFileContent('./kubernetes/.yo-rc.json', { 'generator-jhipster': { dbRandomPassword: 'given-password' } });
    });

    it('should deploy the databases with it', () => {
      runResult.assertFileContent(
        './kubernetes/mspsql-k8s/mspsql-postgresql.yml',
        `postgresql-password: ${Buffer.from('given-password').toString('base64')}`,
      );
    });
  });

  describe('a gateway with the consul gossip key given', () => {
    const consulGossipKey = Buffer.from('given-consul-gossip-key'.padEnd(32, '-')).toString('base64');
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
          consulGossipKey,
        })
        .withAnswers({
          deploymentApplicationType: 'gateway',
          directoryPath: '../',
          chosenApps,
          adminPassword: 'meetup',
          dockerRepositoryName: 'jhipsterrepository',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'jhipsternamespace',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });

    it('should store it instead of generating one', () => {
      runResult.assertJsonFileContent('./kubernetes/.yo-rc.json', { 'generator-jhipster': { consulGossipKey } });
    });

    it('should deploy the consul servers with it', () => {
      runResult.assertFileContent('./kubernetes/registry-k8s/consul.yml', `gossip-key: ${Buffer.from(consulGossipKey).toString('base64')}`);
    });
  });

  describe('with reproducibleSecrets', () => {
    const creationTimestamp = 1577836800000;
    before(async () => {
      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples('01-gateway')
        .withGenerateWorkspaceApplications();
      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withFiles({
          'kubernetes/.yo-rc.json': {
            'generator-jhipster': {
              deploymentType: 'kubernetes',
              appsFolders: ['01-gateway'],
              serviceDiscoveryType: 'consul',
              creationTimestamp,
            },
          },
        })
        .withOptions({ reproducibleSecrets: true });
    });

    it('should derive the secrets from the creation timestamp of the deployment', () => {
      runResult.assertJsonFileContent('./kubernetes/.yo-rc.json', {
        'generator-jhipster': {
          creationTimestamp,
          jwtSecretKey: createReproducibleBase64Secret(creationTimestamp, 'jwtSecretKey'),
          dbRandomPassword: createReproducibleSecret(creationTimestamp, 'dbRandomPassword', 30),
          // The 32 bytes Consul accepts.
          consulGossipKey: createReproducibleRandomBytes(creationTimestamp, 'consulGossipKey')(32).toString('base64'),
        },
      });
    });
  });

  for (const consulGossipKey of ['', 'not-a-key', Buffer.from('too-short').toString('base64')]) {
    describe(`a gateway with the invalid consul gossip key '${consulGossipKey}'`, () => {
      const chosenApps = ['01-gateway'];
      before(async () => {
        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();
      });

      it('should fail with a message showing how to generate one', async () => {
        await expect(
          helpers
            .runJHipsterDeployment(GENERATOR_KUBERNETES)
            .withSpawnMock()
            .withFiles({
              'kubernetes/.yo-rc.json': {
                'generator-jhipster': { deploymentType: 'kubernetes', appsFolders: chosenApps, consulGossipKey },
              },
            }),
        ).rejects.toThrow('consulGossipKey must be a base64 encoded key of 16, 24 or 32 bytes');
      });
    });
  }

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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match deployment snapshot', () => {
      expect(runResult.getSnapshot('**/msreactivepsql-deployment.yml')).toMatchSnapshot();
    });
    it('sets the r2dbc username and no jdbc datasource', () => {
      runResult.assertFileContent('./kubernetes/msreactivepsql-k8s/msreactivepsql-deployment.yml', /SPRING_R2DBC_USERNAME/);
      runResult.assertNoFileContent('./kubernetes/msreactivepsql-k8s/msreactivepsql-deployment.yml', /SPRING_DATASOURCE_/);
    });
  });

  describe('reactive postgresql microservice with a camel case base name', () => {
    before(async () => {
      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspaceApplicationAtFolder('reactive-psql', {
          applicationType: 'microservice',
          baseName: 'myPsqlReactive',
          prodDatabaseType: 'postgresql',
          reactive: true,
          serverPort: 8081,
        })
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should prepare the urls of the database postgresql creates, named after the base name', () => {
      const { kubernetesJdbcUrl, kubernetesDatasourceJdbcUrl, kubernetesR2dbcUrl } = runResult.env
        .getContextMap(join(runResult.cwd, 'reactive-psql'))
        .get(CONTEXT_DATA_APPLICATION_KEY) as KubernetesApplication;
      expect({ kubernetesJdbcUrl, kubernetesDatasourceJdbcUrl, kubernetesR2dbcUrl }).toEqual({
        kubernetesJdbcUrl: 'jdbc:postgresql://mypsqlreactive-postgresql.default.svc.cluster.local:5432/myPsqlReactive',
        kubernetesDatasourceJdbcUrl: 'jdbc:postgresql://mypsqlreactive-postgresql.default.svc.cluster.local:5432/myPsqlReactive',
        kubernetesR2dbcUrl: 'r2dbc:postgresql://mypsqlreactive-postgresql.default.svc.cluster.local:5432/myPsqlReactive',
      });
    });
  });

  describe('reactive mssql microservice', () => {
    before(async () => {
      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspaceApplicationAtFolder('reactive-mssql', {
          applicationType: 'microservice',
          baseName: 'msreactivemssql',
          prodDatabaseType: 'mssql',
          reactive: true,
          serverPort: 8081,
        })
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          deploymentApplicationType: 'microservice',
          directoryPath: '../',
          chosenApps: ['reactive-mssql'],
          dockerRepositoryName: 'jhipster',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'default',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match deployment snapshot', () => {
      expect(runResult.getSnapshot('**/msreactivemssql-deployment.yml')).toMatchSnapshot();
    });
  });

  describe('only gateway with eureka', () => {
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'eureka' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          directoryPath: '../',
          chosenApps,
          adminPassword: 'meetup',
          dockerRepositoryName: 'jhipsterrepository',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'jhipsternamespace',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files and content', () => {
      runResult.assertFile(expectedFiles.eurekaregistry);
      runResult.assertFileContent('./kubernetes/registry-k8s/jhipster-registry.yml', /bWVldHVw/);
    });
    it('should not generate a consul gossip key', () => {
      runResult.assertNoFileContent('./kubernetes/.yo-rc.json', 'consulGossipKey');
    });
    it('creates expected gateway files and content', () => {
      runResult.assertFile(expectedFiles.jhgate);
      runResult.assertFileContent('./kubernetes/jhgate-k8s/jhgate-deployment.yml', /image: jhipsterrepository\/jhgate/);
      runResult.assertFileContent('./kubernetes/jhgate-k8s/jhgate-deployment.yml', /jhipsternamespace.svc.cluster/);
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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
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
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files', () => {
      runResult.assertFile(expectedFiles.consulregistry);
    });
    it('creates expected gateway files', () => {
      runResult.assertFile(expectedFiles.jhgate);
    });
    it('creates expected gateway ingress files', () => {
      runResult.assertFile(expectedFiles.jhgateingress);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('gateway and ingressType gke', () => {
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces({ authenticationType: 'oauth2' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          ingressType: 'gke',
          ingressDomain: 'example.com',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files', () => {
      runResult.assertFile(expectedFiles.consulregistry);
    });
    it('creates expected gateway files', () => {
      runResult.assertFile(expectedFiles.jhgate);
    });
    it('creates expected gateway ingress files', () => {
      runResult.assertFile(expectedFiles.jhgateingress);
    });
    it('create the expected cert-manager files', () => {
      runResult.assertFile(expectedFiles.certmanager);
    });
    it('create the expected keycloak files', () => {
      runResult.assertFile(expectedFiles.keycloak);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('gateway and ingressType nginx', () => {
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces({ authenticationType: 'oauth2' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files', () => {
      runResult.assertFile(expectedFiles.consulregistry);
    });
    it('creates expected gateway files', () => {
      runResult.assertFile(expectedFiles.jhgate);
    });
    it('creates expected gateway ingress files', () => {
      runResult.assertFile(expectedFiles.jhgateingress);
    });
    it('create the expected keycloak files', () => {
      runResult.assertFile(expectedFiles.keycloak);
    });
    it('does not create the cert-manager files', () => {
      runResult.assertNoFile(expectedFiles.certmanager);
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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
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

  describe('mongodb microservice with a clustered database', () => {
    before(async () => {
      const chosenApps = ['04-mongo'];

      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          clusteredDbApps: chosenApps,
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('creates a mongodb statefulset with three replicas', () => {
      runResult.assertFileContent('./kubernetes/msmongodb-k8s/msmongodb-mongodb.yml', /replicas: 3/);
    });
    it('points the application at the three mongodb peers', () => {
      runResult.assertFileContent(
        './kubernetes/msmongodb-k8s/msmongodb-deployment.yml',
        /mongodb:\/\/msmongodb-mongodb-0\.msmongodb-mongodb\.default:27017,msmongodb-mongodb-1\.msmongodb-mongodb\.default:27017,msmongodb-mongodb-2\.msmongodb-mongodb\.default:27017\/msmongodb/,
      );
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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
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

  describe('monolith and an application of a type of a blueprint', () => {
    before(async () => {
      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspaceApplicationAtFolder('mobile', { baseName: 'mobile', applicationType: 'expo' })
        .withWorkspacesSamples('08-monolith')
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          deploymentApplicationType: 'monolith',
          directoryPath: '../',
          chosenApps: ['mobile', '08-monolith'],
          dockerRepositoryName: 'jhipster',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'default',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should deploy the monolith only', () => {
      runResult.assertFile(expectedFiles.monolith);
      expect(Object.keys(runResult.getSnapshot()).filter(file => file.startsWith('kubernetes/') && file.includes('mobile'))).toEqual([]);
      runResult.assertNoFileContent('kubernetes/kubectl-apply.sh', /mobile/);
    });
  });

  describe('monolith application', () => {
    before(async () => {
      const chosenApps = ['08-monolith'];

      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          deploymentApplicationType: 'monolith',
          directoryPath: '../',
          chosenApps,
          dockerRepositoryName: 'jhipster',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'default',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it("doesn't creates registry files", () => {
      runResult.assertNoFile(expectedFiles.eurekaregistry);
      runResult.assertNoFile(expectedFiles.consulregistry);
    });
    it('creates expected default files', () => {
      runResult.assertFile(expectedFiles.monolith);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('Kafka application', () => {
    before(async () => {
      const chosenApps = ['09-kafka'];

      await helpers
        .generateDeploymentWorkspaces()
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
        })
        .withAnswers({
          deploymentApplicationType: 'monolith',
          directoryPath: '../',
          chosenApps,
          dockerRepositoryName: 'jhipster',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'default',
          jhipsterConsole: false,
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it("doesn't creates registry files", () => {
      runResult.assertNoFile(expectedFiles.eurekaregistry);
      runResult.assertNoFile(expectedFiles.consulregistry);
    });
    it('creates expected default files', () => {
      runResult.assertFile(expectedFiles.kafka);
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
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesServiceType: 'LoadBalancer',
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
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

  describe('kubectl check', () => {
    const kubectlCalls = () =>
      runResult
        .spawnStub!.mock.calls.map(({ arguments: [method, command, options] }: { arguments: [string, string, unknown] }) => ({
          method,
          command,
          options,
        }))
        .filter(({ command }: { command: string }) => command.startsWith('kubectl version'));
    const kubectlWarnings = () =>
      (runResult.env.adapter.log as any).warn.mock.calls
        .map(({ arguments: [message] }: { arguments: [string] }) => message)
        .filter((message: string) => message.includes('kubectl'));

    describe('with kubectl installed', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers.runJHipsterDeployment(GENERATOR_KUBERNETES).withSpawnMock().withOptions({ skipChecks: false }).withAnswers({
          deploymentApplicationType: 'microservice',
          directoryPath: '../',
          chosenApps,
          dockerRepositoryName: 'jhipster',
          dockerPushCommand: 'docker push',
          kubernetesNamespace: 'default',
          kubernetesServiceType: 'LoadBalancer',
          clusteredDbApps: [],
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
      });
      it('asks kubectl for its client version only, without failing the generator', () => {
        expect(kubectlCalls()).toEqual([
          { method: 'spawnCommand', command: 'kubectl version --client', options: { reject: false, stdio: 'pipe' } },
        ]);
      });
      it('does not warn', () => {
        expect(kubectlWarnings()).toEqual([]);
      });
    });

    describe('with kubectl missing', () => {
      before(async () => {
        const chosenApps = ['01-gateway'];

        await helpers
          .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
          .withWorkspacesSamples(...chosenApps)
          .withGenerateWorkspaceApplications();

        await helpers
          .runJHipsterDeployment(GENERATOR_KUBERNETES)
          .withSpawnMock((method: string, command: string) =>
            method === 'spawnCommand' && command.startsWith('kubectl version') ?
              Promise.resolve({ exitCode: undefined, stdout: '', stderr: 'spawn kubectl ENOENT' })
            : Promise.resolve({ exitCode: 0, stdout: '', stderr: '' }),
          )
          .withOptions({ skipChecks: false })
          .withAnswers({
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            kubernetesServiceType: 'LoadBalancer',
            clusteredDbApps: [],
            kubernetesUseDynamicStorage: true,
            kubernetesStorageClassName: '',
          });
      });
      it('warns that kubectl is missing and where to install it', () => {
        expect(kubectlWarnings()).toEqual([
          'kubectl is not installed on your computer or does not run.\nMake sure you have kubectl installed. Read https://kubernetes.io/docs/tasks/tools/\n',
        ]);
      });
    });
  });

  describe('istio ingress domain', () => {
    const istioIpCommand =
      'kubectl -n istio-system get svc istio-ingressgateway -o jsonpath={.status.loadBalancer.ingress[0].ip} --request-timeout=5s';
    let spawnStub: ReturnType<typeof fn>;
    let ingressDomainQuestion: { message?: string; answer?: string };
    const runWithIstioIp = async (istioIp: () => unknown) => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      ingressDomainQuestion = {};
      spawnStub = fn((method: string, command: string) => {
        if (method === 'spawnCommandSync' && command.startsWith('kubectl -n istio-system')) {
          return istioIp();
        }
        const result = { exitCode: 0, stdout: '', stderr: '' };
        return method.endsWith('Sync') ? result : Promise.resolve(result);
      });
      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock({ stub: spawnStub })
        .withOptions({ skipChecks: false })
        .withAnswers(
          {
            deploymentApplicationType: 'microservice',
            directoryPath: '../',
            chosenApps,
            dockerRepositoryName: 'jhipster',
            dockerPushCommand: 'docker push',
            kubernetesNamespace: 'default',
            clusteredDbApps: [],
            istio: true,
            kubernetesUseDynamicStorage: true,
            kubernetesStorageClassName: '',
          },
          {
            callback: (answer: any, { question }: { question: any }) => {
              if (question.name === 'ingressDomain') {
                ingressDomainQuestion = { message: question.message, answer };
              }
              return answer;
            },
          },
        );
    };

    describe('with an ingress gateway IP address', () => {
      before(async () => {
        await runWithIstioIp(() => ({ exitCode: 0, stdout: '1.2.3.4', stderr: '' }));
      });
      it('asks kubectl for the IP address without shell quotes and with a timeout', () => {
        expect(
          spawnStub.mock.calls
            .map(([method, command, options]) => ({ method, command, options }))
            .filter(({ command }) => command.startsWith('kubectl -n istio-system')),
        ).toEqual([{ method: 'spawnCommandSync', command: istioIpCommand, options: { stdio: 'pipe' } }]);
      });
      it('defaults the ingress domain to the IP address', () => {
        expect(ingressDomainQuestion.answer).toBe('1.2.3.4.nip.io');
      });
    });

    describe('with an ingress gateway without an IP address yet', () => {
      before(async () => {
        await runWithIstioIp(() => ({ exitCode: 0, stdout: '', stderr: '' }));
      });
      it('does not default the ingress domain to an invalid domain', () => {
        expect(ingressDomainQuestion.answer).toBe('');
      });
      it('tells how to find the IP address', () => {
        expect(ingressDomainQuestion.message).toContain(
          "Unable to determine Istio Ingress IP address. You can find the Istio Ingress IP address by running the command line:\n    kubectl -n istio-system get svc istio-ingressgateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}'\n",
        );
      });
    });
  });

  describe('gateway with istio routing', () => {
    before(async () => {
      const chosenApps = ['01-gateway'];

      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
        .withOptions({
          askAnswered: true,
          // Asks kubectl for the Istio Ingress IP address.
          skipChecks: false,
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
          istio: true,
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files', () => {
      runResult.assertFile(expectedFiles.consulregistry);
    });
    it('creates expected service gateway files', () => {
      runResult.assertFile(expectedFiles.jhgate);
    });
    it('pins each app to one Consul server with a destination rule', () => {
      runResult.assertFileContent('./kubernetes/registry-k8s/consul-destination-rule.yml', /useSourceIp: true/);
    });
    it('creates expected routing gateway and istio files', () => {
      runResult.assertFile(expectedFiles.jhgategateway);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('mysql, psql, mongodb, mariadb, mssql microservices with dynamic storage provisioning', () => {
    before(async () => {
      const chosenApps = ['01-gateway', '02-mysql', '03-psql', '04-mongo', '07-mariadb', '11-mssql'];

      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();

      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withSpawnMock()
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
          kubernetesUseDynamicStorage: true,
          kubernetesStorageClassName: '',
        });
    });
    it('should match files snapshot', () => {
      expect(runResult.getSnapshot()).toMatchSnapshot();
    });
    it('should match spawn calls snapshot', () => {
      expect(runResult.getSpawnArgsUsingDefaultImplementation()).toMatchSnapshot();
    });
    it('creates expected registry files', () => {
      runResult.assertFile(expectedFiles.consulregistry);
    });
    it('creates expected gateway files', () => {
      runResult.assertFile(expectedFiles.jhgate);
    });
    it('creates expected mysql files', () => {
      runResult.assertFile(expectedFiles.msmysql);
      runResult.assertFileContent(expectedFiles.msmysql[1], /PersistentVolumeClaim/);
      runResult.assertFileContent(expectedFiles.msmysql[1], /claimName:/);
    });

    it('creates expected psql files', () => {
      runResult.assertFile(expectedFiles.mspsql);
      runResult.assertFileContent(expectedFiles.mspsql[1], /PersistentVolumeClaim/);
      runResult.assertFileContent(expectedFiles.mspsql[1], /claimName:/);
    });
    it('creates expected mongodb files', () => {
      runResult.assertFile(expectedFiles.msmongodb);
      runResult.assertFileContent(expectedFiles.msmongodb[1], /volumeClaimTemplates:/);
    });
    it('creates expected mariadb files', () => {
      runResult.assertFile(expectedFiles.msmariadb);
      runResult.assertFileContent(expectedFiles.msmariadb[1], /PersistentVolumeClaim/);
      runResult.assertFileContent(expectedFiles.msmariadb[1], /claimName:/);
    });
    it('creates expected mssql files', () => {
      runResult.assertFile(expectedFiles.msmssqldb);
      runResult.assertFileContent(expectedFiles.msmssqldb[1], /PersistentVolumeClaim/);
      runResult.assertFileContent(expectedFiles.msmssqldb[1], /claimName:/);
    });
    it('create the apply script', () => {
      runResult.assertFile(expectedFiles.applyScript);
    });
  });

  describe('with a config holding only the type and the applications', () => {
    const chosenApps = ['01-gateway', '02-mysql'];
    before(async () => {
      await helpers
        .generateDeploymentWorkspaces({ serviceDiscoveryType: 'consul' })
        .withWorkspacesSamples(...chosenApps)
        .withGenerateWorkspaceApplications();
      await helpers
        .runJHipsterDeployment(GENERATOR_KUBERNETES)
        .withFiles({ 'kubernetes/.yo-rc.json': { 'generator-jhipster': { deploymentType: 'kubernetes', appsFolders: chosenApps } } });
    });
    it('should generate with the defaults, without asking', () => {
      expect(runResult.askedQuestions).toEqual([]);
      runResult.assertFile('kubernetes/kubectl-apply.sh');
    });
  });
});
