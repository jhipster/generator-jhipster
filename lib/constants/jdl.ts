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

export const ALPHANUMERIC_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;
export const ALPHANUMERIC_DASH_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/;
export const ALPHANUMERIC_UNDERSCORE_PATTERN = /^[A-Za-z]\w*$/;
export const LANGUAGE_PATTERN = /^[a-z]+(-[A-Za-z0-9]+)*$/;
export const NUMERIC_PATTERN = /^\d$/;
/** What follows a name in an identifier, which may start with a digit or an underscore. */
export const NAME_SUFFIX_PATTERN = /^\w+$/;
/** The name of a project, as npm accepts it but in any case, since Java applications use uppercase letters. */
export const PROJECT_NAME_PATTERN = /^[\w.-]+$/;
/** The name of an application its users read: words of any language, without what quotes, tags nor expressions of a code need. */
export const APPLICATION_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,'’&()+!_-]*$/u;
/** A whole package name. Uppercase letters are discouraged, but valid. */
export const QUALIFIED_PACKAGE_NAME_PATTERN = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/;
export const PACKAGE_FOLDER_PATTERN = /^[A-Za-z_]\w*(\/[A-Za-z_]\w*)*\/?$/;
/** A folder relative to the project, without spaces nor special characters. */
export const RELATIVE_FOLDER_PATTERN = /^[\w.@-]+(\/[\w.@-]+)*\/?$/;
export const PACKAGE_NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;
export const NPM_PACKAGE_NAME_PATTERN = /^(@[a-z0-9-][a-z0-9-._]*\/)?[a-z0-9-][a-z0-9-._]*$/;
export const NON_WHITESPACE_PATTERN = /^\S+$/;
/** A URL scheme, as RFC 3986 defines it, in lowercase: a letter, then letters, digits, `+`, `-` and `.`. */
export const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*$/;
export const JHI_PREFIX_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9-_]*$/;
export const ALPHABETIC_LOWER_PATTERN = /^[a-z]+$/;
export const ALPHABETIC_DASH_LOWER_PATTERN = /^[a-z][a-z-]*$/;
export const PATH_PATTERN = /^"([^/]+).*"$/;
export const ALPHABETIC_PATTERN = /^[A-Za-z]+$/;
export const ALPHANUMERIC_SPACE_PATTERN = /^"?[A-Za-z][A-Za-z0-9- ]*"?$/;
export const REPONAME_PATTERN = /^"((?:https?:\/\/)?(?:[\w-]+\.)+[\w-]+(?:[:/?#][\w\-.~:/?#[\]@!$&'()*+,;=]*)?|[a-zA-Z0-9]+)"$/;
export const KUBERNETES_STORAGE_CLASS_NAME_PATTERN = /^"[A-Za-z]*"$/;
