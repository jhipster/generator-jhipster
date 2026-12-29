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
import { RECOMMENDED_NODE_VERSION } from '../generator-constants.ts';
import { JAVA_JAVASCRIPT_TEST_DIR, JAVA_WEBAPP_SOURCES_DIR } from '../index.ts';

import type { Application as JavascriptSimpleApplicationApplication } from './types.ts';

export type JavascriptSimpleApplicationLoadingAddedApplicationProperties = {
  /** Root package.json scripts */
  packageJsonScripts: Record<string, string>;
  /** Client package.json scripts */
  clientPackageJsonScripts: Record<string, string>;

  prettierFolders: string[];
  prettierExtensions: string[];
};

export type JavascriptSimpleApplicationPreparingAddedApplicationProperties = {
  skipJhipsterDependencies?: boolean;

  nodeVersion: string;
  nodePackageManager: 'npm' | 'pnpm';
  nodePackageManagerCommand: string;
  /**
   * What comes before the arguments of a script run by another one, with the space before it: npm needs a separator, which pnpm
   * passes to the script as one more argument.
   */
  nodePackageManagerArgsSeparator: '' | ' --';
  nodeWebappBuildTarget: string;

  packageJsonNodeEngine?: boolean | string;

  clientRootDir: string;
  clientSrcDir: string;
  clientTestDir: string;
  clientDistDir: string;
};

export type JavascriptSimpleApplicationAddedApplicationProperties = JavascriptSimpleApplicationLoadingAddedApplicationProperties &
  JavascriptSimpleApplicationPreparingAddedApplicationProperties;

export const mutateApplicationLoading = {
  __override__: false,

  packageJsonScripts: () => ({}),
  clientPackageJsonScripts: () => ({}),

  prettierFolders: () => ['', '.blueprint/**/'],
  prettierExtensions: () => 'md,json,yml,js,cjs,mjs,ts,cts,mts'.split(','),
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<JavascriptSimpleApplicationApplication>,
  JavascriptSimpleApplicationLoadingAddedApplicationProperties
>;

export const mutateApplicationPreparing = {
  __override__: false,

  // A snapshot of main is not on npm, so a package.json that depends on it could not be installed.
  // An explicit --skip-jhipster-dependencies or --no-skip-jhipster-dependencies keeps its value.
  skipJhipsterDependencies: ({ jhipsterVersion }) => (jhipsterVersion.endsWith('-snapshot') ? true : undefined),
  typescriptEslint: finalizeDefault(() => true),
  nodeVersion: RECOMMENDED_NODE_VERSION,
  nodePackageManager: 'npm',
  nodePackageManagerCommand: ({ nodePackageManager }) => nodePackageManager,
  nodePackageManagerArgsSeparator: ({ nodePackageManager }) => (nodePackageManager === 'pnpm' ? '' : ' --'),
  nodeWebappBuildTarget: finalizeDefault(() => 'webapp:build'),

  clientRootDir: finalizeDefault(() => ''),
  clientDistDir: finalizeDefault(() => 'dist/'),
  clientTestDir: ({ clientRootDir }) => (clientRootDir === '' ? JAVA_JAVASCRIPT_TEST_DIR : `${clientRootDir}test/`),
  clientSrcDir: ({ clientRootDir }) => (clientRootDir === '' ? JAVA_WEBAPP_SOURCES_DIR : `${clientRootDir}src/`),
} as const satisfies MutateDataPropertiesWithRequiredProperties<
  MutateDataParam<JavascriptSimpleApplicationApplication>,
  JavascriptSimpleApplicationPreparingAddedApplicationProperties
>;
