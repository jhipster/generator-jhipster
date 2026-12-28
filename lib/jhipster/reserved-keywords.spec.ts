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

import { describe, expect, it } from 'expect-node';

import reservedKeywords from './reserved-keywords.ts';

describe('jdl - ReservedKeywords', () => {
  describe('isReserved', () => {
    describe('when passing a nil or empty keyword', () => {
      it('should return false', () => {
        expect(reservedKeywords.isReserved()).toBe(false);
        expect(reservedKeywords.isReserved('', '')).toBe(false);
      });
    });
    describe('when passing a valid keyword', () => {
      it('should return false', () => {
        expect(reservedKeywords.isReserved('ValidKeyword', 'JHIPSTER')).toBe(false);
        expect(reservedKeywords.isReserved('ACCOUNT', 'JAVA')).toBe(false);
      });
    });
    describe('when passing an invalid jhipster keyword, no matter the case', () => {
      it('should return true', () => {
        expect(reservedKeywords.isReserved('Account', 'JHIPSTER')).toBe(true);
        expect(reservedKeywords.isReserved('account', 'jhipster')).toBe(true);
        expect(reservedKeywords.isReserved('ACCOUNT', 'JHIPSTER')).toBe(true);
        expect(reservedKeywords.isReserved('ACCOUNT', 'jhipster')).toBe(true);
      });
    });
    describe('when passing an invalid keyword for different types', () => {
      it('should return true', () => {
        expect(reservedKeywords.isReserved('ACCOUNT', 'jhipster')).toBe(true);
        expect(reservedKeywords.isReserved('SUPER', 'JAVA')).toBe(true);
        expect(reservedKeywords.isReserved('ACCESSIBLE', 'MYSQL')).toBe(true);
        expect(reservedKeywords.isReserved('ANALYSE', 'POSTGRESQL')).toBe(true);
        expect(reservedKeywords.isReserved('ADD', 'CASSANDRA')).toBe(true);
        expect(reservedKeywords.isReserved('ACTIVATE', 'ORACLE')).toBe(true);
        expect(reservedKeywords.isReserved('DOCUMENT', 'MONGODB')).toBe(true);
        expect(reservedKeywords.isReserved('ALL', 'COUCHBASE')).toBe(true);
        expect(reservedKeywords.isReserved('Router', 'ANGULAR')).toBe(true);
        expect(reservedKeywords.isReserved('Settings', 'REACT')).toBe(true);
        expect(reservedKeywords.isReserved('Home', 'VUE')).toBe(true);
      });
    });
    describe('when passing Object.prototype property names as type or keyword', () => {
      it('should return false', () => {
        expect(reservedKeywords.isReserved('foo', 'constructor')).toBe(false);
        expect(reservedKeywords.isReserved('foo', '__proto__')).toBe(false);
        expect(reservedKeywords.isReserved('foo', 'toString')).toBe(false);
        expect(reservedKeywords.isReserved('constructor', 'angular')).toBe(false);
      });
    });
  });
  describe('isReservedClassName', () => {
    describe('when passing a valid entity name', () => {
      it('should return false', () => {
        expect(reservedKeywords.isReservedClassName('document')).toBe(false);
        expect(reservedKeywords.isReservedClassName('region')).toBe(false);
        expect(reservedKeywords.isReservedClassName('Router')).toBe(false);
        expect(reservedKeywords.isReservedClassName('Route')).toBe(false);
        expect(reservedKeywords.isReservedClassName('Alert')).toBe(false);
        expect(reservedKeywords.isReservedClassName('Home')).toBe(false);
      });
    });
    describe('when passing an invalid entity name', () => {
      it('should return true', () => {
        expect(reservedKeywords.isReservedClassName('CONTINUE')).toBe(true);
        expect(reservedKeywords.isReservedClassName('ACCOUNT')).toBe(true);
        expect(reservedKeywords.isReservedClassName('SETTINGS')).toBe(true);
      });
    });
  });
  describe('isReservedClientClassName', () => {
    describe('for angular', () => {
      it('should return true for Angular client reserved words regardless of case', () => {
        expect(reservedKeywords.isReservedClientClassName('Router', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('router', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Component', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Alert', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('DataUtils', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Sort', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Modal', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Dayjs', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Filter', 'angular')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Link', 'angular')).toBe(true);
      });
      it('should return false for safe or other-framework-only entity names', () => {
        expect(reservedKeywords.isReservedClientClassName('BankAccount', 'angular')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('Home', 'angular')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('Settings', 'angular')).toBe(false);
      });
    });
    describe('for react', () => {
      it('should return true for React store and client reserved words', () => {
        expect(reservedKeywords.isReservedClientClassName('Settings', 'react')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Route', 'react')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Authentication', 'react')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Administration', 'react')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Sessions', 'react')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Locale', 'react')).toBe(true);
      });
      it('should return false for safe or unrelated names', () => {
        expect(reservedKeywords.isReservedClientClassName('BankAccount', 'react')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('Router', 'react')).toBe(false);
      });
    });
    describe('for vue', () => {
      it('should return true for Vue route, setup, and DOM global reserved words', () => {
        expect(reservedKeywords.isReservedClientClassName('Home', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Login', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Forbidden', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Settings', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Alert', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Entity', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Input', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Document', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Navigator', 'vue')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Window', 'vue')).toBe(true);
      });
      it('should return false for safe names', () => {
        expect(reservedKeywords.isReservedClientClassName('BankAccount', 'vue')).toBe(false);
      });
    });
    describe('when framework is omitted or unknown', () => {
      it('should check any client framework when omitted and return false for unknown frameworks or prototype keys', () => {
        expect(reservedKeywords.isReservedClientClassName('Router')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Settings')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('Home')).toBe(true);
        expect(reservedKeywords.isReservedClientClassName('BankAccount')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('Router', 'no')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('Router', 'constructor')).toBe(false);
        expect(reservedKeywords.isReservedClientClassName('constructor')).toBe(false);
      });
    });
  });
  describe('isReservedFieldName', () => {
    describe('when passing a valid field name', () => {
      it('should return false', () => {
        expect(reservedKeywords.isReservedFieldName('item')).toBe(false);
        expect(reservedKeywords.isReservedFieldName('mySuperField')).toBe(false);
        expect(reservedKeywords.isReservedFieldName('injectable')).toBe(false);
        expect(reservedKeywords.isReservedFieldName('injectable', 'angular')).toBe(false);
        expect(reservedKeywords.isReservedFieldName('status', 'angular')).toBe(false);
        expect(reservedKeywords.isReservedFieldName('alert', 'vue')).toBe(false);
      });
    });
    describe('when passing an invalid Java or TypeScript field name', () => {
      it('should return true', () => {
        expect(reservedKeywords.isReservedFieldName('private')).toBe(true);
        expect(reservedKeywords.isReservedFieldName('class')).toBe(true);
        expect(reservedKeywords.isReservedFieldName('import')).toBe(true);
      });
    });
  });
});
