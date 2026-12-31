/**
 * Per-user settings that follow the user to every device (docs/architecture.md §10). They are
 * stored in Jellyfin's DisplayPreferences as flat CustomPrefs keys with a schema version.
 * Unknown or invalid values (e.g. a theme from a newer version) are ignored, never applied.
 */
import { isThemeId, type ThemeId } from '@/config/theme-ids';
import { layoutFromJson, layoutToJson, parseLayout, type Layout } from '@/domain/layout';
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '@/i18n';

export type ColorSchemePreference = 'auto' | 'dark' | 'light';
export type MotionPreference = 'system' | 'reduced' | 'full';
/** How the app is operated; 'auto' detects TVs by their browser. */
export type DeviceMode = 'auto' | 'desktop' | 'tv';

export interface UserSettings {
  theme: ThemeId;
  colorScheme: ColorSchemePreference;
  language: Language;
  motion: MotionPreference;
  /**
   * The muted trailer in the hero. Off by default since 1.4.1: it reads the trailer file, which
   * wakes a sleeping disk. Stored under a new key, so the old default (on) is not carried over.
   */
  trailerPreview: boolean;
  /** Interface sounds of themes that have them (off by default). */
  uiSounds: boolean;
  /** The picker wheel leaves out what has been watched. */
  pickerUnwatched: boolean;
  /** The user's own arrangement of lists (phase 14); lists not in it follow the defaults. */
  layout: Layout;
}

export const COLOR_SCHEME_PREFERENCES = ['auto', 'dark', 'light'] as const;
export const MOTION_PREFERENCES = ['system', 'reduced', 'full'] as const;
export const DEVICE_MODES = ['auto', 'desktop', 'tv'] as const;

export function defaultUserSettings(theme: ThemeId): UserSettings {
  return {
    theme,
    colorScheme: 'auto',
    language: DEFAULT_LANGUAGE,
    motion: 'system',
    trailerPreview: false,
    uiSounds: false,
    pickerUnwatched: false,
    layout: {},
  };
}

const includes = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value);

/** The valid fields of an unknown object; everything else is dropped. */
export function parseUserSettings(raw: unknown): Partial<UserSettings> {
  if (typeof raw !== 'object' || raw === null) return {};
  const value = raw as Record<string, unknown>;
  const result: Partial<UserSettings> = {};
  if (isThemeId(value.theme)) result.theme = value.theme;
  if (includes(COLOR_SCHEME_PREFERENCES, value.colorScheme)) result.colorScheme = value.colorScheme;
  if (isLanguage(value.language)) result.language = value.language;
  if (includes(MOTION_PREFERENCES, value.motion)) result.motion = value.motion;
  if (typeof value.trailerPreview === 'boolean') result.trailerPreview = value.trailerPreview;
  if (typeof value.uiSounds === 'boolean') result.uiSounds = value.uiSounds;
  if (typeof value.pickerUnwatched === 'boolean') result.pickerUnwatched = value.pickerUnwatched;
  if (typeof value.layout === 'object' && value.layout !== null)
    result.layout = parseLayout(value.layout);
  return result;
}

const PREFIX = 'jellymorph.';
export const SCHEMA_VERSION = 1;

/** Flat string keys for DisplayPreferences.CustomPrefs; with `only`, just these settings. */
export function toCustomPrefs(
  settings: UserSettings,
  only?: readonly (keyof UserSettings)[],
): Record<string, string> {
  const prefs = {
    [`${PREFIX}version`]: String(SCHEMA_VERSION),
    [`${PREFIX}theme`]: settings.theme,
    [`${PREFIX}colorScheme`]: settings.colorScheme,
    [`${PREFIX}language`]: settings.language,
    [`${PREFIX}motion`]: settings.motion,
    [`${PREFIX}trailerPreview`]: String(settings.trailerPreview),
    [`${PREFIX}uiSounds`]: String(settings.uiSounds),
    [`${PREFIX}pickerUnwatched`]: String(settings.pickerUnwatched),
    [`${PREFIX}layout`]: layoutToJson(settings.layout),
  };
  if (!only) return prefs;
  const keys = new Set(['version', ...only].map((key) => PREFIX + key));
  return Object.fromEntries(Object.entries(prefs).filter(([key]) => keys.has(key)));
}

/**
 * Reads our keys from CustomPrefs. Returns null when the server has none yet (first sign-in) or
 * they were written by a newer, incompatible schema.
 */
export function fromCustomPrefs(
  prefs: Record<string, string | null | undefined> | null | undefined,
): Partial<UserSettings> | null {
  const version = Number(prefs?.[`${PREFIX}version`]);
  if (!prefs || !Number.isInteger(version) || version < 1 || version > SCHEMA_VERSION) return null;
  const flag = (key: string) => {
    const raw = prefs[`${PREFIX}${key}`];
    return raw === 'true' ? true : raw === 'false' ? false : undefined;
  };
  return parseUserSettings({
    theme: prefs[`${PREFIX}theme`],
    colorScheme: prefs[`${PREFIX}colorScheme`],
    language: prefs[`${PREFIX}language`],
    motion: prefs[`${PREFIX}motion`],
    // jellymorph.trailerAutoplay (up to 1.4.0, on by default) is deliberately not read.
    trailerPreview: flag('trailerPreview'),
    uiSounds: flag('uiSounds'),
    pickerUnwatched: flag('pickerUnwatched'),
    // Saved before arrangements existed: no value, so the defaults stay.
    layout: prefs[`${PREFIX}layout`] == null ? undefined : layoutFromJson(prefs[`${PREFIX}layout`]),
  });
}
