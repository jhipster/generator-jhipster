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

import { getEntityAuthorities } from './entity.ts';

describe('generator - base-application - support - entity', () => {
  describe('getEntityAuthorities', () => {
    it('should read the writing authorities with the reading ones', () => {
      expect(getEntityAuthorities({ entityAuthority: 'ROLE_EDITOR,ROLE_ADMIN', entityReadAuthority: 'ROLE_VIEWER' })).toEqual({
        authorities: ['ROLE_EDITOR', 'ROLE_ADMIN'],
        readAuthorities: ['ROLE_EDITOR', 'ROLE_ADMIN', 'ROLE_VIEWER'],
      });
    });

    it('should read the writing authorities alone', () => {
      expect(getEntityAuthorities({ entityAuthority: 'ROLE_USER' })).toEqual({
        authorities: ['ROLE_USER'],
        readAuthorities: ['ROLE_USER'],
      });
    });

    it('should ask for no authority writing with empty writing ones, the reading ones kept', () => {
      expect(getEntityAuthorities({ entityAuthority: '', entityReadAuthority: 'ROLE_VIEWER' })).toEqual({
        authorities: [],
        readAuthorities: ['ROLE_VIEWER'],
      });
    });

    it('should read with the default writing ones alone', () => {
      expect(getEntityAuthorities({ entityAuthority: 'ROLE_USER', entityAuthorityFromDefault: true })).toEqual({
        authorities: ['ROLE_USER'],
        readAuthorities: ['ROLE_USER'],
      });
    });

    it('should keep the reading to the declared reading ones with default writing ones', () => {
      expect(
        getEntityAuthorities({ entityAuthority: 'ROLE_USER', entityAuthorityFromDefault: true, entityReadAuthority: 'ROLE_VIEWER' }),
      ).toEqual({
        authorities: ['ROLE_USER'],
        readAuthorities: ['ROLE_VIEWER'],
      });
    });

    it('should read with the declared writing ones equal to the default', () => {
      expect(
        getEntityAuthorities({ entityAuthority: 'ROLE_USER', entityAuthorityFromDefault: false, entityReadAuthority: 'ROLE_VIEWER' }),
      ).toEqual({
        authorities: ['ROLE_USER'],
        readAuthorities: ['ROLE_USER', 'ROLE_VIEWER'],
      });
    });

    it('should ask for no authority with empty writing ones alone', () => {
      expect(getEntityAuthorities({ entityAuthority: '' })).toEqual({ authorities: [], readAuthorities: [] });
    });

    it('should ask for no authority reading with empty reading ones', () => {
      expect(getEntityAuthorities({ entityAuthority: 'ROLE_EDITOR', entityReadAuthority: '' })).toEqual({
        authorities: ['ROLE_EDITOR'],
        readAuthorities: [],
      });
    });
  });
});
