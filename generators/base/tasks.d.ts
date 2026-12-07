import type { Control, Source as BaseSource } from './types.ts';

export type SimpleTask<G = any, Param = any> = (this: G, params: Param) => void | Promise<void>;

export type TaskParamWithControl = {
  control: Control;
};

export type TaskParamWithSource<S extends BaseSource> = TaskParamWithControl & {
  source: S;
};

export type TaskTypes<S extends BaseSource = BaseSource> = {
  InitializingTaskParam: TaskParamWithControl;
  PromptingTaskParam: TaskParamWithControl;
  ConfiguringTaskParam: TaskParamWithControl;
  ComposingTaskParam: TaskParamWithControl;
  LoadingTaskParam: TaskParamWithControl;
  ComposingBootstrapTaskParam: TaskParamWithControl;
  PreparingTaskParam: TaskParamWithSource<S>;
  PostPreparingTaskParam: TaskParamWithSource<S>;
  DefaultTaskParam: TaskParamWithControl;
  /** The phases of a custom object (`loadingService`, `preparingService`, `postPreparingService`), its objects aside. */
  CustomObjectTaskParam: TaskParamWithControl;
  WritingTaskParam: TaskParamWithControl & { configChanges?: Record<string, { newValue: any; oldValue: any }> };
  PostWritingTaskParam: TaskParamWithSource<S>;
  PreConflictsTaskParam: TaskParamWithControl;
  InstallTaskParam: TaskParamWithControl;
  PostInstallTaskParam: TaskParamWithControl;
  EndTaskParam: TaskParamWithControl;
};
