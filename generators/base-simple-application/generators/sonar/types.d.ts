import type { PropertiesFileKeyUpdate } from '../../../base-core/support/index.ts';
import type { Source as BaseSimpleApplicationSource } from '../../types.ts';

export type SonarRule = {
  /** Custom rule ID */
  ruleId: string;
  /** SonarQube rule key */
  ruleKey: string;
  /** SonarQube resource pattern */
  resourceKey: string;
  comment?: string;
};

export type Source = BaseSimpleApplicationSource & {
  ignoreSonarRule?: (rule: SonarRule) => void;
  addSonarProperties?: (properties: PropertiesFileKeyUpdate[]) => void;
};
