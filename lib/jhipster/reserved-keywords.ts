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

import { angularReservedKeywords } from '../../generators/angular/support/reserved-keywords.ts';
import { javaReservedKeywords } from '../../generators/java/support/reserved-keywords.ts';
import { typescriptReservedKeywords } from '../../generators/javascript-simple-application/support/reserved-words.ts';
import { reactReservedKeywords } from '../../generators/react/support/reserved-keywords.ts';
import { cassandraReservedKeywords } from '../../generators/spring-boot/generators/data-cassandra/support/reserved-keywords.ts';
import { couchbaseReservedKeywords } from '../../generators/spring-boot/generators/data-couchbase/support/reserved-keywords.ts';
import { neo4jReservedKeywords } from '../../generators/spring-boot/generators/data-neo4j/support/reserved-keywords.ts';
import { mssqlReservedKeywords } from '../../generators/spring-boot/generators/data-relational/support/mssql-reserved-keywords.ts';
import { mysqlReservedKeywords } from '../../generators/spring-boot/generators/data-relational/support/mysql-reserved-keywords.ts';
import { oracleReservedKeywords } from '../../generators/spring-boot/generators/data-relational/support/oracle-reserved-keywords.ts';
import { postgresqlReservedKeywords } from '../../generators/spring-boot/generators/data-relational/support/postgresql-reserved-keywords.ts';
import { vueReservedKeywords } from '../../generators/vue/support/reserved-keywords.ts';

import JHipsterReservedKeywords from './reserved-keywords/jhipster.ts';
import PagingReservedKeywords from './reserved-keywords/paging.ts';

const CLIENT_FRAMEWORK_KEYS = new Set(['ANGULAR', 'REACT', 'VUE']);

const ReservedWords = {
  JHIPSTER: JHipsterReservedKeywords,
  ANGULAR: angularReservedKeywords,
  REACT: reactReservedKeywords,
  VUE: vueReservedKeywords,
  JAVA: javaReservedKeywords,
  TYPESCRIPT: typescriptReservedKeywords,
  MYSQL: mysqlReservedKeywords,
  MARIADB: mysqlReservedKeywords,
  POSTGRESQL: postgresqlReservedKeywords,
  PAGING: PagingReservedKeywords,
  CASSANDRA: cassandraReservedKeywords,
  COUCHBASE: couchbaseReservedKeywords,
  ORACLE: oracleReservedKeywords,
  MONGODB: ['DOCUMENT'],
  MSSQL: mssqlReservedKeywords,
  NEO4J: neo4jReservedKeywords,
} satisfies Record<string, readonly string[]>;

export const keywordsForType = (type: string): readonly string[] | undefined => {
  const key = type.toUpperCase();
  return Object.hasOwn(ReservedWords, key) ? (ReservedWords as Record<string, readonly string[]>)[key] : undefined;
};

export function isReserved(keyword?: string, type?: string) {
  return !!keyword && !!type && Boolean(keywordsForType(type)?.includes(keyword.toUpperCase()));
}

export function isReservedClassName(keyword: string) {
  return isReserved(keyword, 'JHIPSTER') || isReserved(keyword, 'TYPESCRIPT') || isReserved(keyword, 'JAVA');
}

export function isReservedClientClassName(keyword: string, clientFramework?: string): boolean {
  if (clientFramework) {
    const type = clientFramework.toUpperCase();
    return CLIENT_FRAMEWORK_KEYS.has(type) && isReserved(keyword, type);
  }
  return isReserved(keyword, 'ANGULAR') || isReserved(keyword, 'REACT') || isReserved(keyword, 'VUE');
}

export function isReservedTableName(keyword: string, databaseType: string) {
  return databaseType.toUpperCase() === 'SQL' ?
      isReserved(keyword, 'MYSQL') || isReserved(keyword, 'POSTGRESQL') || isReserved(keyword, 'ORACLE') || isReserved(keyword, 'MSSQL')
    : isReserved(keyword, databaseType);
}

export function isReservedPaginationWords(keyword: string) {
  return isReserved(keyword, 'PAGING');
}

export function isReservedFieldName(keyword: string, _clientFramework?: string) {
  return isReserved(keyword, 'TYPESCRIPT') || isReserved(keyword, 'JAVA');
}

export default {
  isReserved,
  isReservedClassName,
  isReservedClientClassName,
  isReservedTableName,
  isReservedFieldName,
  isReservedPaginationWords,
  JHIPSTER: ReservedWords.JHIPSTER,
  ANGULAR: ReservedWords.ANGULAR,
  REACT: ReservedWords.REACT,
  VUE: ReservedWords.VUE,
  JAVA: ReservedWords.JAVA,
  TYPESCRIPT: ReservedWords.TYPESCRIPT,
  MYSQL: ReservedWords.MYSQL,
  POSTGRESQL: ReservedWords.POSTGRESQL,
  CASSANDRA: ReservedWords.CASSANDRA,
  COUCHBASE: ReservedWords.COUCHBASE,
  ORACLE: ReservedWords.ORACLE,
  MONGODB: ReservedWords.MONGODB,
  MSSQL: ReservedWords.MSSQL,
  NEO4J: ReservedWords.NEO4J,
};
