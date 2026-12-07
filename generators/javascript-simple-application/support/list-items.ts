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
import { createNeedleCallback } from '../../base-core/support/needles.ts';

/**
 * Adds an item to a list, like a value of an array or an argument of a call, before each line of its needle, at the indentation
 * of the needle and followed by a comma, the item before it getting its comma when it has none. The item is not added again to a
 * list that has it, with its comma or not, the list starting at the line its bracket opens.
 */
export const addListItem = ({ needle, item }: { needle: string; item: string }) => {
  const needleName = needle.startsWith('jhipster-needle-') ? needle : `jhipster-needle-${needle}`;
  const itemLine = new RegExp(String.raw`^\s*${item.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)},?$`, 'm');
  return createNeedleCallback({
    needle: needleName,
    contentToAdd: content => {
      let result = content;
      // From the last needle to the first, so the offsets of the ones before stay.
      for (const match of [...content.matchAll(new RegExp(String.raw`^(\s*)(//\s*${needleName}\b.*)$`, 'gm'))].reverse()) {
        const [needleLine, indent, comment] = match;
        const before = result.slice(0, match.index);
        const list = before.slice(Math.max(before.lastIndexOf('[\n'), before.lastIndexOf('(\n'), before.lastIndexOf('{\n')));
        if (itemLine.test(list)) continue;
        // The last item of the list, before the needle, is followed by the new one.
        const lines = before.split('\n');
        for (let index = lines.length - 1; index >= 0; index--) {
          const line = lines[index].trim();
          if (line === '' || line.startsWith('//')) continue;
          if (!/[,[({]$/.test(line)) {
            lines[index] = lines[index].replace(/(\S)(\s*)$/, '$1,$2');
          }
          break;
        }
        result = `${lines.join('\n')}${indent}${item},\n${indent}${comment}${result.slice(match.index + needleLine.length)}`;
      }
      return result;
    },
  });
};
