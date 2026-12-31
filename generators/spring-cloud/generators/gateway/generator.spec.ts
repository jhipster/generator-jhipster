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
import { before, describe, expect, it } from 'expect-node';
import { basename, resolve } from 'node:path';

import Generator from './index.ts';

import { shouldSupportFeatures, testBlueprintSupport } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

const generator = `${basename(resolve(import.meta.dirname, '../../'))}:${basename(import.meta.dirname)}`;

describe(`generator - ${generator}`, () => {
  shouldSupportFeatures(Generator);
  describe('blueprint support', () => testBlueprintSupport(generator));

  describe('with defaults options', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java:bootstrap', 'jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig();
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.getComposedGenerators()).toMatchInlineSnapshot(`
[
  "jhipster:java-simple-application:maven",
]
`);
    });
  });

  describe('with serviceDiscovery option', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java:bootstrap', 'jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({ serviceDiscoveryType: 'consul' });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.getComposedGenerators()).toMatchInlineSnapshot(`
[
  "jhipster:java-simple-application:maven",
]
`);
    });
  });

  describe('routes of an imperative gateway', () => {
    const warningsWith = async (config: Record<string, unknown>) => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java:bootstrap', 'jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication(config)
        .withJHipsterConfig(config);
      return (result.env.adapter.log as any).warn.mock.calls.map(({ arguments: [message] }: { arguments: string[] }) => message);
    };
    const noRoute = expect.stringContaining('The gateway has no route to other services');

    it('should warn without routes', async () => {
      expect(await warningsWith({ reactive: false })).toContainEqual(noRoute);
    });

    it('should not warn with routes', async () => {
      expect(await warningsWith({ reactive: false, routes: ['store:localhost:8081'] })).not.toContainEqual(noRoute);
    });

    it('should not warn when the gateway is reactive', async () => {
      expect(await warningsWith({ reactive: true })).not.toContainEqual(noRoute);
    });
  });

  describe('with imperative and serviceDiscovery options', () => {
    it('should throw error', async () => {
      await expect(
        helpers
          .runJHipster(generator)
          .withMockedJHipsterGenerators({ except: ['jhipster:java:bootstrap', 'jhipster:java-simple-application:build-tool'] })
          .withMockedSource()
          .withSharedApplication({ serviceDiscoveryAny: true })
          .withJHipsterConfig({ reactive: false, serviceDiscoveryType: 'eureka' }),
      ).rejects.toThrow('Spring Cloud Gateway MVC does not create the routes of a service discovery (eureka)');
    });
  });

  describe('with imperative option', () => {
    before(async () => {
      await helpers
        .runJHipster(generator)
        .withMockedJHipsterGenerators({ except: ['jhipster:java:bootstrap', 'jhipster:java-simple-application:build-tool'] })
        .withMockedSource()
        .withSharedApplication({})
        .withJHipsterConfig({ reactive: false });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });

    it('should compose with generators - snapshot', () => {
      expect(result.getComposedGenerators()).toMatchInlineSnapshot(`
[
  "jhipster:java-simple-application:maven",
]
`);
    });
  });
});
