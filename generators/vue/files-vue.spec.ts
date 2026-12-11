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
import { describe, exnode, expect, it } from 'expect-node';

import { entitiesFiles, writeEntitiesFiles } from './files-vue.ts';

describe('generator - vue - files', () => {
  describe('writeEntitiesFiles', () => {
    it('should write the entities files with every client entity of the application, not only the entities of the run', async () => {
      const writeFiles = exnode.fn();
      const vueEntities = [{ name: 'One' }, { name: 'Two' }];

      await writeEntitiesFiles.call({ writeFiles } as any, { application: { vueEntities }, entities: [{ name: 'Two' }] } as any);

      expect(writeFiles).toHaveBeenCalledTimes(1);
      expect(writeFiles).toHaveBeenCalledWith({ sections: entitiesFiles, context: expect.objectContaining({ entities: vueEntities }) });
    });
  });
});
