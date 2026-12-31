import { isBuiltInThemeId, isThemeId, type ThemeId } from './theme-ids';

export interface AppConfig {
  /** Server address to pre-fill (JELLYFIN_URL). */
  jellyfinUrl: string | null;
  /** The server address is fixed and cannot be changed in the UI (LOCK_SERVER). */
  lockServer: boolean;
  /** Same-origin path the container proxies to Jellyfin, e.g. '/jellyfin' (JELLYFIN_PROXY_TARGET). */
  proxyPath: string | null;
  /** Theme for users without a saved choice (DEFAULT_THEME). */
  defaultTheme: ThemeId;
  /** Browser title (APP_TITLE). */
  appTitle: string;
  /** Run against the built-in mock server instead of a real Jellyfin server (DEMO_MODE). */
  demoMode: boolean;
  /**
   * No server chosen yet: the container keeps the one entered next, for every device (a volume at
   * /config, docker/entrypoint.sh).
   */
  setup: boolean;
  /**
   * Own style sheets in the mounted folder /custom (phase 14), found by the container at start:
   * custom.css for every theme, <theme>.css for one theme.
   */
  customCss: CustomCss;
  /**
   * Plugin themes (phase 17): folder names in /custom/themes, listed by the container only with
   * THEME_PLUGINS=true. Their theme.json is read at start (plugin-api/themes.ts).
   */
  themePlugins: readonly string[];
}

export interface CustomCss {
  all: boolean;
  themes: readonly ThemeId[];
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  jellyfinUrl: null,
  lockServer: false,
  proxyPath: null,
  defaultTheme: 'default',
  appTitle: 'Jellymorph',
  demoMode: false,
  setup: false,
  customCss: { all: false, themes: [] },
  themePlugins: [],
};

export interface ParsedAppConfig {
  config: AppConfig;
  warnings: string[];
}

const MAX_TITLE_LENGTH = 100;

function readBoolean(value: unknown, name: string, warnings: string[]): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  warnings.push(`${name} must be true or false; using the default.`);
  return undefined;
}

function readUrl(value: unknown, name: string, warnings: string[]): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    warnings.push(`${name} must be a string; ignoring it.`);
    return null;
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new TypeError('protocol');
    return url.toString().replace(/\/+$/, '');
  } catch {
    warnings.push(`${name} is not a valid http(s) URL; ignoring it.`);
    return null;
  }
}

function readPath(value: unknown, name: string, warnings: string[]): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\/[\w\-./]*$/.test(value.trim())) {
    warnings.push(`${name} must be an absolute path such as /jellyfin; ignoring it.`);
    return null;
  }
  const path = value.trim().replace(/\/+$/, '');
  return path === '' ? null : path;
}

function readCustomCss(value: unknown, warnings: string[]): CustomCss {
  if (value === undefined || value === null) return DEFAULT_APP_CONFIG.customCss;
  if (typeof value !== 'object') {
    warnings.push('customCss must be an object; ignoring it.');
    return DEFAULT_APP_CONFIG.customCss;
  }
  const record = value as Record<string, unknown>;
  const themes = Array.isArray(record.themes) ? record.themes.filter(isBuiltInThemeId) : [];
  return { all: record.all === true, themes: [...new Set(themes)] };
}

function readThemePlugins(value: unknown, warnings: string[]): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    warnings.push('themePlugins must be a list; ignoring it.');
    return [];
  }
  const ids = value.filter((id): id is string => isThemeId(id) && !isBuiltInThemeId(id));
  if (ids.length !== value.length) {
    warnings.push('themePlugins: ignoring names that are not valid plugin theme ids.');
  }
  return [...new Set(ids)];
}

/** Validates the untrusted runtime configuration. Never throws; invalid values fall back to defaults. */
export function parseAppConfig(raw: unknown): ParsedAppConfig {
  const warnings: string[] = [];
  if (typeof raw !== 'object' || raw === null) {
    warnings.push('window.__APP_CONFIG__ is missing; using defaults.');
    return { config: { ...DEFAULT_APP_CONFIG }, warnings };
  }
  const source = raw as Record<string, unknown>;

  const jellyfinUrl = readUrl(source.jellyfinUrl, 'jellyfinUrl', warnings);
  const proxyPath = readPath(source.proxyPath, 'proxyPath', warnings);
  let lockServer = readBoolean(source.lockServer, 'lockServer', warnings) ?? false;
  if (lockServer && !jellyfinUrl && !proxyPath) {
    warnings.push('lockServer requires jellyfinUrl; the server address stays editable.');
    lockServer = false;
  }

  const themePlugins = readThemePlugins(source.themePlugins, warnings);
  let defaultTheme: ThemeId = DEFAULT_APP_CONFIG.defaultTheme;
  if (
    isBuiltInThemeId(source.defaultTheme) ||
    (isThemeId(source.defaultTheme) && themePlugins.includes(source.defaultTheme))
  ) {
    defaultTheme = source.defaultTheme;
  } else if (source.defaultTheme !== undefined && source.defaultTheme !== '') {
    warnings.push('defaultTheme is not a known theme id; using "default".');
  }

  let appTitle = DEFAULT_APP_CONFIG.appTitle;
  if (typeof source.appTitle === 'string' && source.appTitle.trim() !== '') {
    appTitle = source.appTitle.trim().slice(0, MAX_TITLE_LENGTH);
  }

  return {
    config: {
      jellyfinUrl,
      lockServer,
      proxyPath,
      defaultTheme,
      appTitle,
      demoMode: readBoolean(source.demoMode, 'demoMode', warnings) ?? false,
      setup: readBoolean(source.setup, 'setup', warnings) ?? false,
      customCss: readCustomCss(source.customCss, warnings),
      themePlugins,
    },
    warnings,
  };
}

/** Path under which the demo mode serves its mock Jellyfin server. */
export const DEMO_SERVER_PATH = '/demo-server';

/**
 * The server address the deployment pins, if any. When set, the server selection is hidden.
 * Order: demo mode, same-origin proxy, locked JELLYFIN_URL.
 */
export function getFixedServerUrl(config: AppConfig, origin: string): string | null {
  if (config.demoMode) return `${origin}${DEMO_SERVER_PATH}`;
  if (config.proxyPath) return `${origin}${config.proxyPath}`;
  if (config.lockServer) return config.jellyfinUrl;
  return null;
}
