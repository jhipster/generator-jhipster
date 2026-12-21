import type CoreGenerator from './index.ts';
import type { BuildScriptOption } from './internal/build-script-data.ts';

export type EditFileCallback<Generator = CoreGenerator> = (this: Generator, content: string, filePath: string) => string;

export type EditFileOptions = {
  create?: boolean;
  ignoreNonExisting?: boolean | string;
  assertModified?: boolean;
  autoCrlf?: boolean;
  /** Metadata attached to the file, merged over the generator's `editorMetadata`. */
  metadata?: EditorMetadata;
};

/**
 * Metadata attached to the files written through the generator write helpers.
 * Available as `file.editorMetadata` to the `jhipster:bootstrap` commit transforms.
 */
export type EditorMetadata = {
  /** Git repository root of the project the file belongs to, used to look up git attributes. */
  gitRoot?: string;
  /** Remove the `jhipster-needle-` lines from the file when committing. */
  removeNeedles?: boolean;
  /** Format the file with prettier when committing, even if its extension is not one prettier formats by default. */
  prettier?: boolean;
  /** A write once file (`override` false): written from its template when it does not exist, written back as it is otherwise. */
  writeOnce?: boolean;
  /** The multi-step template (`.jhi`) and fragment (`.jhi.*`) files merged into the file. */
  mergedFiles?: string[];
  /** The namespace of the generator that wrote the file. */
  namespace?: string;
  /** The legacy folder removed with the file, see `removeFolder`: the commit removes it once left empty. */
  legacyFolder?: string;
};

export type CascadedEditFileCallback<Generator = CoreGenerator> = (
  ...callbacks: EditFileCallback<Generator>[]
) => CascadedEditFileCallback<Generator>;

type DataCallback<Type, DataType, Generator = CoreGenerator> = Type | ((this: Generator, data: DataType) => Type);

export type WriteFileTemplate<DataType, Generator = CoreGenerator> =
  | string
  | ((this: Generator, data: DataType) => string)
  | {
      condition?: DataCallback<boolean | undefined, DataType, Generator>;
      /** source file */
      sourceFile?: DataCallback<string, DataType, Generator>;
      /** destination file */
      destinationFile?: DataCallback<string, DataType, Generator>;
      /** @deprecated, use sourceFile instead */
      file?: DataCallback<string, DataType, Generator>;
      /** @deprecated, use destinationFile instead */
      renameTo?: string | ((this: Generator, data: DataType) => string);
      /** transforms (files processing) to be applied */
      transform?: boolean | (() => string)[];
      /** binary files skips ejs render, ejs extension and file transform */
      binary?: boolean;
      /**
       * The kind of a file that runs when the project is built, like `pom.xml`, `build.gradle` or a shell script: a value of the
       * properties the template names with characters that could close a literal of it and append code fails the rendering,
       * except the paths of `allow`. By default the kind of the destination file, when it is a known build script; `false`
       * renders the file unchecked.
       */
      buildScript?: BuildScriptOption | false;
      /** ejs options. Refer to https://ejs.co/#docs */
      options?: Record<string, object>;
      /** Metadata attached to the file, merged over the generator's `editorMetadata`. */
      metadata?: EditorMetadata;
      override?: DataCallback<boolean, DataType, Generator>;
    };

export type WriteFileBlock<DataType, Generator = CoreGenerator> = {
  /** relative path where sources are placed */
  from?: ((this: Generator, data: DataType) => string) | string;
  /** relative path were the files should be written, fallbacks to from/path */
  to?: ((this: Generator, data: DataType) => string) | string;
  path?: ((this: Generator, data: DataType) => string) | string;
  /** generate destinationFile based on sourceFile */
  renameTo?: (this: Generator, data: DataType, filePath: string) => string;
  /** condition to enable writing the block */
  condition?: DataCallback<boolean | undefined, DataType, Generator>;
  /** transforms (files processing) to be applied */
  transform?: boolean | (() => string)[];
  /** The files of the block are build scripts of this kind, see the `buildScript` of a template. */
  buildScript?: BuildScriptOption | false;
  templates: WriteFileTemplate<DataType, Generator>[];
};

export type WriteFileSection<DataType, Generator = CoreGenerator> = Record<string, WriteFileBlock<DataType, Generator>[]>;

export type WriteFileOptions<DataType, Generator = CoreGenerator> = {
  /** transforms (files processing) to be applied */
  transform?: EditFileCallback<Generator>[];
  /** context to be used as template data */
  context?: DataType;
  /** config passed to render methods */
  renderOptions?: Record<string, object>;
  /**
   * path(s) to look for templates.
   * Single absolute path or relative path(s) between the templates folder and template path.
   */
  rootTemplatesPath?: string | string[];

  /** @experimental Customize templates sourceFile and destinationFile */
  customizeTemplatePath?: (file: {
    sourceFile: string;
    resolvedSourceFile: string;
    destinationFile: string;
  }) => undefined | { sourceFile: string; resolvedSourceFile: string; destinationFile: string };
} & (
  | {
      sections: WriteFileSection<DataType, Generator> & { _?: { transform?: (() => string)[] } };
    }
  | {
      /** templates to be written */
      templates: WriteFileTemplate<DataType, Generator>[];
    }
  | {
      /** blocks to be written */
      blocks: WriteFileBlock<DataType, Generator>[];
    }
);

export type ValidationResult = {
  debug?: unknown;
  info?: string | string[];
  warning?: string | string[];
  error?: string | string[];
};

export type WriteContext = {
  /** Customize templates sourceFile and destinationFile */
  customizeTemplatePaths: ((
    this: CoreGenerator,
    file: {
      namespace: string;
      sourceFile: string;
      resolvedSourceFile: string;
      destinationFile: string;
      templatesRoots: string[];
    },
    context: any,
  ) => undefined | { sourceFile: string; resolvedSourceFile: string; destinationFile: string; templatesRoots: string[] })[];
};
