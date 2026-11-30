import type { CommandTypeMap } from '../../lib/command/index.ts';
import type {
  Application as CommonApplication,
  Config as CommonConfig,
  Features as CommonFeatures,
  Options as CommonOptions,
  Source as CommonSource,
} from '../common/types.ts';
import type {
  Config as JavascriptConfig,
  Options as JavascriptOptions,
  Source as JavascriptSource,
} from '../javascript-simple-application/types.ts';
import type { Application as I18nApplication } from '../languages/generators/i18n-bootstrap/types.d.ts';

import type { ClientAddedApplicationProperties } from './application.ts';
import type command from './command.ts';
import type { Entity } from './entity.ts';

type Command = CommandTypeMap<typeof command>;

export type { Entity, Field, Relationship } from './entity.ts';

export type { CommonFeatures as Features };

export type Config = JavascriptConfig & CommonConfig & Command['Config'];

export type Options = JavascriptOptions & CommonOptions & Command['Options'];

export type Application<E extends Entity = Entity> = Command['Application'] &
  CommonApplication<E> &
  ClientAddedApplicationProperties &
  I18nApplication;

/** An item of a menu: the route it links to, its Font Awesome icon (asterisk by default), and its text, translated with translationKey. */
export type ClientMenuItem = {
  route: string;
  translationKey?: string;
  name?: string;
  icon?: string;
  /**
   * The condition the item is shown with, an expression of the template of the client framework, which writes it as its
   * conditional (`@if` in Angular, `{condition && ...}` in React, `v-if` in Vue). The navbar of each one has its own names:
   * the account is `accountRef` (Angular), `isAuthenticated` (React) and `authenticated` (Vue) in the account menu.
   */
  if?: string;
};

/**
 * An item of the account menu: shown with an authenticated account only (true), without one only (false), or always, the
 * client framework writing its own condition, with the one of `if` when it has both.
 */
export type ClientAccountMenuItem = ClientMenuItem & {
  authenticated?: boolean;
};

/** A route of the administration, loaded lazily from modulePath. */
export type ClientAdminRoute = {
  route: string;
  modulePath: string;
  pageTitle?: string;
  title?: string;
  moduleName?: string;
  component?: boolean;
};

export type ClientResources = {
  /**
   * resources added to root file.
   */
  resource: string;
  /**
   * comment to add before resources content.
   */
  comment?: string;
};

type EntityTranslationKey = { translationKey: string; translationValue: string; language: string };

export type Source = JavascriptSource &
  CommonSource & {
    /**
     * Add style to css file.
     */
    addClientStyle?: (args: { style: string; comment?: string }) => void;
    /**
     * Add entities to client.
     */
    addEntitiesToClient: <const E extends Entity, const A extends Application<E>>(param: { application: A; entities: E[] }) => void;
    /**
     * Add external resources to root file(index.html).
     */
    addExternalResourceToRoot?(resources: ClientResources): void;
    /**
     * Register a Font Awesome icon, like circle-info. Optional: a client framework implements it when it registers its icons.
     */
    addIconImport?(args: { icon: string }): void;
    /**
     * Add a route to the administration. Optional: a client framework implements it when it has the administration routes.
     */
    addAdminRoute?(args: ClientAdminRoute): void;
    /**
     * Add an item to the administration menu, and register its icon. Optional, like the other menu methods.
     */
    addItemToAdminMenu?(args: ClientMenuItem): void;
    /**
     * Add an item at the end of the account menu, and register its icon: shown with an authenticated account only
     * (`authenticated: true`), without one only (`authenticated: false`), or always.
     * Optional: a client framework implements it when its account menu has the add-element-to-account-menu needle.
     */
    addItemToAccountMenu?(args: ClientAccountMenuItem): void;
    /**
     * Add webpack config.
     *
     * @deprecated webpack is not supported by any client framework anymore.
     */
    addWebpackConfig?(args: { config: string }): void;
    addEntityTranslationKey: (arg: EntityTranslationKey | EntityTranslationKey[]) => void;
  };
