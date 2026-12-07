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
import { type MutateDataParam, type MutateDataPropertiesWithRequiredProperties, finalizeDefault } from '../../lib/utils/object.ts';
import { kebabCase, upperFirst } from '../../lib/utils/string-utils.ts';
import packageJson from '../../package.json' with { type: 'json' };
import type { WriteContext } from '../base-core/api.ts';
import { MAIN_DIR, TEST_DIR } from '../generator-constants.ts';
import type { ProjectNameAddedApplicationProperties } from '../project-name/application.ts';

export type BaseSimpleApplicationLoadingAddedApplicationProperties = WriteContext;

/** The properties the bootstrap generator sets, from the generator itself. */
export type BaseSimpleApplicationBootstrapAddedApplicationProperties = {
  /** The version of jhipster, the one the meta of the bootstrap generator tells. */
  jhipsterVersion: string;
};

export type BaseSimpleApplicationPreparingAddedApplicationProperties = {
  documentationArchiveUrl: string;

  jhiPrefix: string;
  jhiPrefixCapitalized: string;
  jhiPrefixDashed: string;

  hipsterName: string;
  hipsterProductName: string;
  hipsterHomePageProductName: string;
  hipsterStackOverflowProductName: string;
  hipsterBugTrackerProductName: string;
  hipsterChatProductName: string;
  hipsterTwitterUsername: string;
  hipsterDocumentationLink: string;
  hipsterTwitterLink: string;
  hipsterProjectLink: string;
  hipsterStackoverflowLink: string;
  hipsterBugTrackerLink: string;
  hipsterChatLink: string;

  projectVersion?: string;
  projectDescription: string;

  nodeDependencies: Record<string, string>;

  jhipsterPackageJson: typeof packageJson;
  commandName?: string;

  backendType: string;
  backendTypeJavaAny: boolean;
  backendTypeSpringBoot: boolean;
  temporaryDir: string;

  /** The folder of the sources of the application: the folders of its Java, resources, webapp and docker files are in it. */
  srcMain: string;
  /** The folder of the tests of the application: the folders of its Java, resources and javascript tests are in it. */
  srcTest: string;
};

export type BaseSimpleApplicationAddedApplicationProperties = BaseSimpleApplicationLoadingAddedApplicationProperties &
  BaseSimpleApplicationBootstrapAddedApplicationProperties &
  BaseSimpleApplicationPreparingAddedApplicationProperties;

export const mutateApplicationLoading = {
  __override__: false,

  customizeTemplatePaths: () => [],
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<BaseSimpleApplicationLoadingAddedApplicationProperties>,
  BaseSimpleApplicationLoadingAddedApplicationProperties
>;

export const mutateApplicationPreparing = {
  __override__: false,

  jhiPrefix: 'jhi',
  jhiPrefixCapitalized: ({ jhiPrefix }) => upperFirst(jhiPrefix),
  jhiPrefixDashed: ({ jhiPrefix }) => kebabCase(jhiPrefix),

  hipsterName: 'Java Hipster',
  hipsterProductName: 'JHipster',
  hipsterHomePageProductName: 'JHipster',
  hipsterStackOverflowProductName: 'JHipster',
  hipsterBugTrackerProductName: 'JHipster',
  hipsterChatProductName: 'JHipster',
  hipsterTwitterUsername: '@jhipster',
  hipsterDocumentationLink: 'https://www.jhipster.tech/',
  hipsterTwitterLink: 'https://twitter.com/jhipster',
  hipsterProjectLink: 'https://github.com/jhipster/generator-jhipster',
  hipsterStackoverflowLink: 'https://stackoverflow.com/tags/jhipster/info',
  hipsterBugTrackerLink: 'https://github.com/jhipster/generator-jhipster/issues?state=open',
  hipsterChatLink: 'https://gitter.im/jhipster/generator-jhipster',

  projectDescription: ({ humanizedBaseName }) => `Description for ${humanizedBaseName}`,
  documentationArchiveUrl: ({ jhipsterVersion, hipsterDocumentationLink }) =>
    `${hipsterDocumentationLink}documentation-archive/v${jhipsterVersion}`,

  nodeDependencies: () => ({}),

  jhipsterPackageJson: packageJson,
  commandName: undefined,

  backendType: finalizeDefault(() => 'Java'),
  backendTypeSpringBoot: ({ backendType }) => backendType === 'Java',
  backendTypeJavaAny: finalizeDefault(
    ({ backendTypeSpringBoot }: BaseSimpleApplicationPreparingAddedApplicationProperties) => backendTypeSpringBoot,
  ),
  temporaryDir: finalizeDefault(() => 'temp/'),

  srcMain: MAIN_DIR,
  srcTest: TEST_DIR,
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<ProjectNameAddedApplicationProperties & BaseSimpleApplicationAddedApplicationProperties>,
  BaseSimpleApplicationPreparingAddedApplicationProperties
>;
