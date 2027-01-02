/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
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

// A date, with its time, to the minute at least, and its offset.
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?)?(Z|[+-]\d{2}:\d{2})?$/;

/**
 * An ISO 8601 date and time as an instant, complete: one without offset is in UTC, whatever the zone of the machine, and one
 * without time starts its day. Undefined for another text.
 *
 * @example
 * toInstantText('2026-01-01T10:00'); // 2026-01-01T10:00:00Z
 */
export const toInstantText = (text: string): string | undefined => {
  const [, date, time = '00:00', seconds = ':00', offset = 'Z'] = DATE_TIME.exec(text) ?? [];
  const instant = `${date}T${time}${seconds}${offset}`;
  return Number.isNaN(Date.parse(instant)) ? undefined : instant;
};
