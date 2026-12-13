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

import type { JDLApplicationOptionTypeValue, JDLRuntime } from '../parsing/index.ts';
import logger from '../utils/objects/logger.ts';

import BooleanJDLApplicationConfigurationOption from './boolean-jdl-application-configuration-option.ts';
import IntegerJDLApplicationConfigurationOption from './integer-jdl-application-configuration-option.ts';
import type JDLApplicationConfigurationOption from './jdl-application-configuration-option.ts';
import JDLApplicationConfiguration from './jdl-application-configuration.ts';
import ListJDLApplicationConfigurationOption from './list-jdl-application-configuration-option.ts';
import StringJDLApplicationConfigurationOption from './string-jdl-application-configuration-option.ts';

export default function createApplicationConfigurationFromObject(
  configurationObject: Record<string, any> = {},
  runtime: JDLRuntime,
): JDLApplicationConfiguration {
  const configuration = new JDLApplicationConfiguration();
  Object.keys(configurationObject).forEach(optionName => {
    const optionValue = configurationObject[optionName];
    if (!runtime.applicationDefinition.doesOptionExist(optionName)) {
      logger.debug(`Unrecognized application option name and value: '${optionName}' and '${optionValue}'.`);
      return;
    }
    if (
      (Array.isArray(optionValue) || typeof optionValue === 'string') &&
      !runtime.applicationDefinition.doesOptionValueExist(optionName, optionValue)
    ) {
      throw new Error(`The value '${optionValue}' is not allowed for the option '${optionName}'.`);
    }
    configuration.setOption(createApplicationJDLConfigurationOption(optionName, optionValue, runtime));
  });
  return configuration;
}

export function createApplicationNamespaceConfigurationFromObject(
  parsedNamespaceConfigs: Record<string, Record<string, boolean | number | string[] | string>> = {},
  runtime: JDLRuntime,
): JDLApplicationConfiguration[] {
  return Object.entries(parsedNamespaceConfigs).map(([namespace, parsedConfig]) => {
    const configuration = new JDLApplicationConfiguration(namespace);
    for (const [optionName, optionValue] of Object.entries(parsedConfig)) {
      configuration.setOption(createUnknownJDLConfigurationOption(optionName, optionValue, runtime));
    }
    return configuration;
  });
}

function createUnknownJDLConfigurationOption(
  name: string,
  value: boolean | number | string[] | string,
  runtime: JDLRuntime,
): JDLApplicationConfigurationOption<any> {
  let type: JDLApplicationOptionTypeValue;
  const integer = typeof value === 'string' ? Number.parseInt(value, 10) : value;
  if (typeof value === 'boolean') {
    type = 'boolean';
  } else if (typeof integer === 'number' && Number.isSafeInteger(integer) && String(integer) === String(value)) {
    // A value is an integer only when it reads back the same: `007`, a decimal and a number too big for an integer are not.
    value = integer;
    type = 'integer';
  } else if (Array.isArray(value)) {
    type = 'list';
  } else if (typeof value === 'string' || typeof value === 'number') {
    // Any other string or number is written as a string in quotes, so that it comes back as it is.
    return new StringJDLApplicationConfigurationOption(name, String(value), true);
  } else {
    throw new TypeError(`Unknown value type for option ${name}`);
  }
  return createJDLConfigurationOption(type, name, value, runtime);
}

function createApplicationJDLConfigurationOption(
  name: string,
  value: boolean | number | string[] | string,
  runtime: JDLRuntime,
): JDLApplicationConfigurationOption<any> {
  const type = runtime.applicationDefinition.getTypeForOption(name);
  return createJDLConfigurationOption(type, name, value, runtime);
}

function createJDLConfigurationOption(
  type: JDLApplicationOptionTypeValue,
  name: string,
  value: boolean | number | string[] | string,
  runtime: JDLRuntime,
): JDLApplicationConfigurationOption<any> {
  switch (type) {
    case 'string':
      return new StringJDLApplicationConfigurationOption(name, value as string, runtime.applicationDefinition.shouldTheValueBeQuoted(name));
    case 'integer':
      return new IntegerJDLApplicationConfigurationOption(name, value as number);
    case 'boolean':
      return new BooleanJDLApplicationConfigurationOption(name, value as boolean);
    case 'list':
      return new ListJDLApplicationConfigurationOption(name, value as string[]);
    case 'quotedList':
      return new ListJDLApplicationConfigurationOption(name, value as string[], true);
    /* istanbul ignore next */
    default:
      // It should not happen! This is a developer error.
      // If this is the case then an option's type isn't one of the cases
      // If there's a new option type, then you should handle it in the switch.
      // If there's no new option type, then you may have made a mistake.
      throw new Error(`Unrecognized option type: ${type}.`);
  }
}
