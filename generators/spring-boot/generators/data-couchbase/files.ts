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
import { asWriteFilesSection, asWritingTask } from '../../../base-application/support/task-type-inference.ts';
import type { InitialUser } from '../../../common/support/initial-users.ts';
import { SERVER_MAIN_RES_DIR, SERVER_MAIN_SRC_DIR, SERVER_TEST_SRC_DIR } from '../../../generator-constants.ts';
import { moveToJavaPackageSrcDir, moveToJavaPackageTestDir } from '../../../java/support/index.ts';
import type { Application as JavaApplication } from '../../../java/types.ts';

export const couchbaseFiles = asWriteFilesSection<JavaApplication>({
  serverJavaConfig: [
    {
      path: `${SERVER_MAIN_SRC_DIR}_package_/`,
      renameTo: moveToJavaPackageSrcDir,
      templates: [
        'repository/JHipsterCouchbaseRepository.java',
        'config/DatabaseConfiguration.java',
        'config/EntityReferencesMappingCouchbaseConverter.java',
      ],
    },
    {
      condition: data => data.authenticationTypeSession && !data.reactive && data.generateUserManagement,
      path: `${SERVER_MAIN_SRC_DIR}_package_/`,
      renameTo: moveToJavaPackageSrcDir,
      templates: ['repository/PersistentTokenRepository_couchbase.java'],
    },
    {
      condition: data => data.searchEngineCouchbase,
      path: `${SERVER_MAIN_SRC_DIR}_package_/`,
      renameTo: moveToJavaPackageSrcDir,
      templates: ['repository/CouchbaseSearchRepository.java'],
    },
    {
      condition: data => data.searchEngineCouchbase,
      path: `${SERVER_TEST_SRC_DIR}_package_/`,
      renameTo: moveToJavaPackageTestDir,
      templates: ['repository/CouchbaseSearchRepositoryTest.java'],
    },
  ],
  serverResource: [
    {
      condition: data => data.generateBuiltInUserEntity,
      path: SERVER_MAIN_RES_DIR,
      templates: ['config/couchmove/changelog/V0__create_collections.n1ql', 'config/couchmove/changelog/V0.2__create_indexes.n1ql'],
    },
    {
      condition: data => data.generateBuiltInUserEntity,
      path: SERVER_MAIN_RES_DIR,
      templates: [
        'config/couchmove/changelog/V0.1__initial_setup/authority/ROLE_ADMIN.json',
        'config/couchmove/changelog/V0.1__initial_setup/authority/ROLE_USER.json',
      ],
    },
  ],
  serverTestFw: [
    {
      path: `${SERVER_TEST_SRC_DIR}_package_/`,
      renameTo: moveToJavaPackageTestDir,
      templates: [
        'config/CouchbaseTestContainer.java',
        'config/EntityReferencesMappingCouchbaseConverterTest.java',
        'repository/JHipsterCouchbaseRepositoryTest.java',
      ],
    },
  ],
});

const couchbaseInitialUserFiles = asWriteFilesSection<JavaApplication & { initialUser: InitialUser }>({
  initialUser: [
    {
      path: SERVER_MAIN_RES_DIR,
      renameTo: ({ initialUser }) => `${SERVER_MAIN_RES_DIR}config/couchmove/changelog/V0.1__initial_setup/user/${initialUser.login}.json`,
      templates: ['config/couchmove/changelog/V0.1__initial_setup/user/_login_.json'],
    },
  ],
});

export const cleanupCouchbaseFilesTask = asWritingTask(function cleanupCouchbaseFilesTask({ application, control }) {
  if (control.isJhipsterVersionLessThan('7.1.1')) {
    this.removeFile(`${application.javaPackageSrcDir}repository/CustomReactiveCouchbaseRepository.java `);
    this.removeFile(`${application.javaPackageSrcDir}config/DatabaseConfigurationIT.java`);
    this.removeFile(`${application.javaPackageSrcDir}repository/N1qlCouchbaseRepository.java`);
    this.removeFile(`${application.javaPackageSrcDir}repository/ReactiveN1qlCouchbaseRepository.java`);
    this.removeFile(`${application.javaPackageSrcDir}repository/CustomN1qlCouchbaseRepository.java`);
    this.removeFile(`${application.javaPackageSrcDir}repository/CustomCouchbaseRepository.java`);
    this.removeFile(`${application.javaPackageSrcDir}repository/SearchCouchbaseRepository.java`);
    this.removeFile(`${application.javaPackageTestDir}repository/CustomCouchbaseRepositoryTest.java`);
  }

  if (control.isJhipsterVersionLessThan('7.6.1')) {
    this.removeFile(`${application.javaPackageTestDir}repository/JHipsterCouchbaseRepositoryTest.java`);
    this.removeFolder(`${application.javaPackageSrcDir}config/couchbase`);
    this.removeFile(`${application.srcMainResources}config/couchmove/changelog/V0__create_indexes.n1ql`);
    this.removeFile(`${application.srcMainResources}config/couchmove/changelog/V0.1__initial_setup/ROLE_ADMIN.json`);
    this.removeFile(`${application.srcMainResources}config/couchmove/changelog/V0.1__initial_setup/ROLE_USER.json`);
    this.removeFile(`${application.srcMainResources}config/couchmove/changelog/V0.1__initial_setup/user__admin.json`);
    this.removeFile(`${application.srcMainResources}config/couchmove/changelog/V0.1__initial_setup/user__user.json`);
  }
});

export default asWritingTask(async function writeCouchbaseFilesTask({ application }) {
  await this.writeFiles({
    sections: couchbaseFiles,
    context: application,
  });
  if (application.generateBuiltInUserEntity) {
    const { initialUsers } = application as unknown as { initialUsers: InitialUser[] };
    // The database creates every user it finds in the folder: the default ones of an older generation too.
    for (const login of ['admin', 'user'].filter(login => initialUsers.every(initialUser => initialUser.login !== login))) {
      this.removeFile(`${SERVER_MAIN_RES_DIR}config/couchmove/changelog/V0.1__initial_setup/user/${login}.json`);
    }
    for (const initialUser of initialUsers) {
      await this.writeFiles({
        sections: couchbaseInitialUserFiles,
        context: { ...application, initialUser },
      });
    }
  }
});
