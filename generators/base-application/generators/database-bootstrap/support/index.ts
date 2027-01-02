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
export { default as prepareSqlApplicationProperties } from './application-properties.ts';
export { default as getDatabaseUrl, getJdbcUrl, getR2dbcUrl } from './database-url.ts';
export {
  type DatabaseData,
  type DatabaseDataSpec,
  default as databaseData,
  getDBCExtraOption,
  type getData,
  getDatabaseData,
} from './database-data.ts';
export * from './database-type.ts';
export * from './naming.ts';
export * from './prepare-entity.ts';
export * from './prepare-field.ts';
export * from './prepare-relationship.ts';
export * from './string.ts';
