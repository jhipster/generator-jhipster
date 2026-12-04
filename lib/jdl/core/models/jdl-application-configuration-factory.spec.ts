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

import { after, before, describe, esmocha, expect, it } from 'esmocha';

import applicationOptions from '../../../jhipster/application-options.ts';
import { createRuntime } from '../runtime.ts';
import logger from '../utils/objects/logger.ts';

import createApplicationConfigurationFromObject from './jdl-application-configuration-factory.ts';
import type JDLApplicationConfiguration from './jdl-application-configuration.ts';

const { OptionNames } = applicationOptions;

const runtime = createRuntime();

describe('jdl - JDLApplicationConfigurationFactory', () => {
  describe('createApplicationConfigurationFromObject', () => {
    describe('when passing no configuration', () => {
      let createdConfiguration: JDLApplicationConfiguration;

      before(() => {
        createdConfiguration = createApplicationConfigurationFromObject(undefined, runtime);
      });

      it('should a configuration without option', () => {
        expect(createdConfiguration).toMatchInlineSnapshot(`
JDLApplicationConfiguration {
  "namespace": undefined,
  "options": {},
}
`);
      });
    });
    describe('when passing a configuration', () => {
      describe('containing a string option', () => {
        let createdConfiguration: JDLApplicationConfiguration;

        before(() => {
          createdConfiguration = createApplicationConfigurationFromObject(
            {
              [OptionNames.BASE_NAME]: 'application',
            },
            runtime,
          );
        });

        it('should create it', () => {
          expect(createdConfiguration).toMatchInlineSnapshot(`
JDLApplicationConfiguration {
  "namespace": undefined,
  "options": {
    "baseName": StringJDLApplicationConfigurationOption {
      "name": "baseName",
      "quoted": false,
      "value": "application",
    },
  },
}
`);
        });
      });
      describe('containing an integer option', () => {
        let createdConfiguration: JDLApplicationConfiguration;

        before(() => {
          createdConfiguration = createApplicationConfigurationFromObject(
            {
              [OptionNames.SERVER_PORT]: 8042,
            },
            runtime,
          );
        });

        it('should create it', () => {
          expect(createdConfiguration).toMatchInlineSnapshot(`
JDLApplicationConfiguration {
  "namespace": undefined,
  "options": {
    "serverPort": IntegerJDLApplicationConfigurationOption {
      "name": "serverPort",
      "value": 8042,
    },
  },
}
`);
        });
      });
      describe('containing a boolean option', () => {
        let createdConfiguration: JDLApplicationConfiguration;

        before(() => {
          createdConfiguration = createApplicationConfigurationFromObject(
            {
              [OptionNames.ENABLE_TRANSLATION]: true,
            },
            runtime,
          );
        });

        it('should create it', () => {
          expect(createdConfiguration).toMatchInlineSnapshot(`
JDLApplicationConfiguration {
  "namespace": undefined,
  "options": {
    "enableTranslation": BooleanJDLApplicationConfigurationOption {
      "name": "enableTranslation",
      "value": true,
    },
  },
}
`);
        });
      });
      describe('containing a list-based option', () => {
        let createdConfiguration: JDLApplicationConfiguration;

        before(() => {
          createdConfiguration = createApplicationConfigurationFromObject(
            {
              [OptionNames.TEST_FRAMEWORKS]: ['gatling'],
            },
            runtime,
          );
        });

        it('should create it', () => {
          expect(createdConfiguration).toMatchInlineSnapshot(`
JDLApplicationConfiguration {
  "namespace": undefined,
  "options": {
    "testFrameworks": ListJDLApplicationConfigurationOption {
      "name": "testFrameworks",
      "quoted": false,
      "value": Set {
        "gatling",
      },
    },
  },
}
`);
        });
      });
    });
    describe('when passing values JHipster does not know', () => {
      let warnSpy: ReturnType<typeof esmocha.spyOn>;
      let createdConfiguration: JDLApplicationConfiguration;

      before(() => {
        warnSpy = esmocha.spyOn(logger, 'warn');
        createdConfiguration = createApplicationConfigurationFromObject(
          {
            [OptionNames.DATABASE_TYPE]: 'postgresql',
            [OptionNames.DEV_DATABASE_TYPE]: 'sql',
            [OptionNames.TEST_FRAMEWORKS]: ['cypress', 'jest'],
          },
          runtime,
        );
      });

      after(() => {
        warnSpy.mockRestore();
      });

      it('should keep them, as a blueprint may provide them', () => {
        expect(createdConfiguration.getOption(OptionNames.DATABASE_TYPE)!.getValue()).toEqual('postgresql');
        expect(createdConfiguration.getOption(OptionNames.TEST_FRAMEWORKS)!.getValue()).toEqual(['cypress', 'jest']);
      });
      it('should warn about each of them', () => {
        expect(warnSpy.mock.calls).toEqual([
          [
            "The value 'postgresql' isn't a JHipster value for the option 'databaseType' (sql, mongodb, cassandra, couchbase, neo4j, no). Ignore this warning if a blueprint provides it.",
          ],
          [
            "The value 'sql' isn't a JHipster value for the option 'devDatabaseType' (h2Disk, h2Memory, mysql, mariadb, postgresql, oracle, mssql, mongodb, cassandra, couchbase, neo4j, no). Ignore this warning if a blueprint provides it.",
          ],
          [
            "The value 'jest' isn't a JHipster value for the option 'testFrameworks' (cypress, playwright, cucumber, gatling). Ignore this warning if a blueprint provides it.",
          ],
        ]);
      });
    });
    describe('when passing values JHipster knows', () => {
      let warnSpy: ReturnType<typeof esmocha.spyOn>;

      before(() => {
        warnSpy = esmocha.spyOn(logger, 'warn');
        createApplicationConfigurationFromObject(
          {
            [OptionNames.DATABASE_TYPE]: 'mongodb',
            [OptionNames.DEV_DATABASE_TYPE]: 'mongodb',
            [OptionNames.PROD_DATABASE_TYPE]: 'mongodb',
            [OptionNames.CLIENT_FRAMEWORK]: 'react',
            [OptionNames.TEST_FRAMEWORKS]: ['cypress', 'gatling'],
          },
          runtime,
        );
      });

      after(() => {
        warnSpy.mockRestore();
      });

      it('should not warn', () => {
        expect(warnSpy).not.toHaveBeenCalled();
      });
    });
  });
});
