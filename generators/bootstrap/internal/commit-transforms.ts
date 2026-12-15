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
import { createYoResolveTransform, forceYoFiles } from '@yeoman/conflicter';
import { createCommitTransform, createFileTransform } from '@yeoman/conflicter/commit';
import type { FileTransform } from 'mem-fs';
import type { MemFsEditorFile } from 'mem-fs-editor';
import { isFileCommitted, isFilePending, isFileStateDeleted, resetFileCommitStates, setFileState } from 'mem-fs-editor/state';

import type { EditorMetadata } from '../../base-core/api.d.ts';
import { createNeedleTransform } from '../../base-core/support/needles.ts';
import type { CommitTransformOptions } from '../../base-core/types.d.ts';
import { autoCrlfTransform, createForceWriteConfigFilesTransform, createSortConfigFilesTransform } from '../support/index.ts';

type FileOptions = Pick<CommitTransformOptions, 'fileTransformOptions'>;

type InternalTransformFactory = (options: FileOptions) => FileTransform<MemFsEditorFile>;

/**
 * The transforms of the commit by key, created with the file transform options the `commitTransformFactory` feature gets.
 * A stream runs once only: each call creates another one.
 */
export const commitTransformFactories = {
  yoResolve: () => createYoResolveTransform(),
  forceYoFiles: () => forceYoFiles(),
  sortConfigFiles: options => createSortConfigFilesTransform(undefined, options),
  forceWriteConfigFiles: () => createForceWriteConfigFilesTransform(),
  // Needles are removed from the files whose project enabled `removeNeedles`, see `editorMetadata` at base-core.
  needles: options => createNeedleTransform({ filter: file => Boolean(file.editorMetadata?.removeNeedles), ...options }),
  autoCrlf: options => autoCrlfTransform(options),
  commit: () => createCommitTransform(),
  // The config files committed in memory only are pending as the others, for the archive or the parent generator.
  pendingConfigFiles: () =>
    createFileTransform<MemFsEditorFile>(
      'pending-config-files',
      file => {
        setFileState(file, file.stateCleared);
        resetFileCommitStates(file);
      },
      { modifiedOnly: false, filter: isFileCommitted },
    ),
} satisfies Record<string, InternalTransformFactory>;

/**
 * Collects the legacy folders of the files the commit removes, the ones of the deletions the conflicter didn't skip.
 */
export const createLegacyFoldersTransform = (legacyFolders: Set<string>, { fileTransformOptions }: FileOptions) =>
  createFileTransform<MemFsEditorFile>(
    'legacy-folders',
    file => {
      const { legacyFolder } = (file.editorMetadata ?? {}) as EditorMetadata;
      if (legacyFolder) {
        legacyFolders.add(legacyFolder);
      }
    },
    {
      ...fileTransformOptions,
      modifiedOnly: false,
      // The config files are already committed.
      filter: file => (isFilePending(file) ? isFileStateDeleted(file) : isFileCommitted(file) && file.stateCleared === 'deleted'),
    },
  );
