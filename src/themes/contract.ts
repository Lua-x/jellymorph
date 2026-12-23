/**
 * Theme contract, version 1. See docs/architecture.md §7.
 *
 * A theme is a lazily loaded module that provides React components for some or all of the
 * slots below. Missing slots fall back to the default theme. Themes receive data through
 * props and the shared hooks; they never talk to the server themselves.
 *
 * The contract grows with the project phases: phase 1 covers the shell and the sign-in
 * screens, phase 2 adds the content pages, phase 3 the player (PlayerOverlay, ResumePrompt),
 * phase 4 the settings (SettingsPage).
 */
import type { ComponentType, ReactNode } from 'react';
import type { BuiltInThemeId, ThemeId } from '@/config/theme-ids';
import type { LayoutDefaults } from '@/domain/layout';
import type { Language } from '@/i18n';
import type {
  AppError,
  CurrentUser,
  FavoriteGroup,
  HomeSection,
  ItemDetail,
  Library,
  MediaItem,
  QueryResult,
  SearchGroup,
  Season,
} from '@/domain/types';
import type { LoginFlow, ProfileSelectModel } from '@/hooks/auth/types';
import type { DetailLayout } from '@/hooks/useLayout';
import type { LibraryBrowser } from '@/hooks/useLibraryBrowser';
import type { PickerModel } from '@/hooks/usePicker';
import type { NavModel } from '@/navigation/nav-model';
import type { PlayerModel } from '@/player/model';
import type { SettingsModel } from '@/settings/model';

export type { BuiltInThemeId, ThemeId };

export const THEME_CONTRACT_VERSION = 1;

export type ColorScheme = 'dark' | 'light';

interface ThemeManifestBase {
  id: ThemeId;
  /** Preview images per color scheme (asset URLs, only loaded on the settings page). */
  preview: Partial<Record<ColorScheme, string>>;
  /** Supported color schemes; the first one is the default. */
  colorSchemes: readonly [ColorScheme, ...ColorScheme[]];
  /** Optional abilities the settings offer switches for. */
  features?: ThemeFeatures;
  load: () => Promise<ThemeModule>;
}

/** A theme that ships with the app; its name and description are app texts. */
export interface BuiltInThemeManifest extends ThemeManifestBase {
  id: BuiltInThemeId;
  /** Key in the "themes" namespace, e.g. `default.name`. */
  nameKey: `${BuiltInThemeId}.name`;
  descriptionKey: `${BuiltInThemeId}.description`;
  plugin?: undefined;
}

/** A text in English and, where the author wrote it, other languages of the app. */
export type LocalizedText = { en: string } & Partial<Record<Language, string>>;

/**
 * A theme installed in the container's folder /custom/themes (phase 17, docs/themes.md §12).
 * Its texts come from its theme.json; its code loads from the folder only when it is used.
 */
export interface PluginThemeManifest extends ThemeManifestBase {
  plugin: {
    name: LocalizedText;
    description: LocalizedText;
    /** As the author declared them in theme.json, for display only. */
    version: string | null;
    author: string | null;
  };
}

export type ThemeManifest = BuiltInThemeManifest | PluginThemeManifest;

export interface ThemeFeatures {
  /** The theme plays interface sounds when the user turns them on (useUiSounds). */
  uiSounds?: boolean;
}

/** Texts of a theme, registered as i18next namespace `theme-<id>` when the chunk loads. */
export type ThemeTexts = Partial<Record<Language, Record<string, unknown>>>;

export interface ThemeOptions {
  /** How item and series details open: as a page or as a modal above the previous page. */
  detailPresentation: 'page' | 'modal';
  /** Number of featured items the hero receives. */
  heroItemCount: number;
  /**
   * Card shape in grids: 'mixed' follows the content (posters for films and series), 'landscape'
   * uses wide cards everywhere (Classic pages used as fallback honor it too).
   */
  cardShape: 'mixed' | 'landscape';
  /**
   * The theme's own arrangement of the home page, the detail buttons and the facts (phase 14).
   * Users and administrators can change it in the settings; themes then get the result as props.
   */
  layout: LayoutDefaults;
}

export interface ThemeModule {
  contractVersion: typeof THEME_CONTRACT_VERSION;
  components: Partial<ThemeComponents>;
  options?: Partial<ThemeOptions>;
  /** Own wording (both languages ship with the chunk); see docs/themes.md. */
  texts?: ThemeTexts;
}

/** The default theme must implement every slot because it is the fallback for all others. */
export interface CompleteThemeModule extends ThemeModule {
  components: ThemeComponents;
  options: ThemeOptions;
}

export interface ThemeComponents {
  AppShell: ComponentType<AppShellProps>;
  LoginPage: ComponentType<LoginPageProps>;
  ProfileSelect: ComponentType<ProfileSelectProps>;
  HomePage: ComponentType<HomePageProps>;
  LibraryPage: ComponentType<LibraryPageProps>;
  ItemDetailPage: ComponentType<ItemDetailPageProps>;
  SeriesPage: ComponentType<SeriesPageProps>;
  SearchPage: ComponentType<SearchPageProps>;
  FavoritesPage: ComponentType<FavoritesPageProps>;
  PickerPage: ComponentType<PickerPageProps>;
  SettingsPage: ComponentType<SettingsPageProps>;
  PlayerOverlay: ComponentType<PlayerOverlayProps>;
  ResumePrompt: ComponentType<ResumePromptProps>;
  Hero: ComponentType<HeroProps>;
  Row: ComponentType<RowProps>;
  MediaCard: ComponentType<MediaCardProps>;
  Toast: ComponentType<ToastProps>;
  LoadingState: ComponentType<LoadingStateProps>;
  EmptyState: ComponentType<EmptyStateProps>;
  ErrorState: ComponentType<ErrorStateProps>;
}

export type ThemeSlot = keyof ThemeComponents;

/** Every slot at runtime, for the contract test. The type below fails when one is missing. */
export const THEME_SLOTS = [
  'AppShell',
  'LoginPage',
  'ProfileSelect',
  'HomePage',
  'LibraryPage',
  'ItemDetailPage',
  'SeriesPage',
  'SearchPage',
  'FavoritesPage',
  'PickerPage',
  'SettingsPage',
  'PlayerOverlay',
  'ResumePrompt',
  'Hero',
  'Row',
  'MediaCard',
  'Toast',
  'LoadingState',
  'EmptyState',
  'ErrorState',
] as const satisfies readonly ThemeSlot[];

type MissingSlot = Exclude<ThemeSlot, (typeof THEME_SLOTS)[number]>;
// Compile-time check: adding a slot to ThemeComponents without listing it here fails.
export const ALL_SLOTS_LISTED: MissingSlot extends never ? true : false = true;

export interface AppShellProps {
  nav: NavModel;
  children: ReactNode;
}

export interface LoginPageProps {
  flow: LoginFlow;
}

export type ProfileSelectProps = ProfileSelectModel;

/** Where a building block is rendered; 'preview' = the live preview in the settings. */
export type RenderContext = 'page' | 'preview';

/** How a detail page is presented; themes may show details as a modal over the previous page. */
export type Presentation = 'page' | 'modal';

/** Card shapes the data suggests; themes may map them to their own designs. */
export type CardVariant = 'poster' | 'landscape' | 'episode';

export interface HomePageProps {
  user: QueryResult<CurrentUser>;
  hero: QueryResult<MediaItem[]>;
  libraries: QueryResult<Library[]>;
  /** Rows in display order; each one loads independently. */
  sections: readonly HomeSection[];
}

export interface LibraryPageProps {
  browser: LibraryBrowser;
}

export interface ItemDetailPageProps {
  detail: QueryResult<ItemDetail>;
  similar: QueryResult<MediaItem[]>;
  presentation: Presentation;
  onClose: () => void;
  /** Buttons and facts in the arranged order, without the hidden ones (phase 14). */
  layout: DetailLayout;
}

export interface SeriesPageProps {
  series: ItemDetail;
  seasons: QueryResult<Season[]>;
  selectedSeasonId: string | null;
  onSelectSeason: (seasonId: string) => void;
  episodes: QueryResult<MediaItem[]>;
  /** The episode to watch next, null when everything is watched or nothing started. */
  nextUp: QueryResult<MediaItem | null>;
  similar: QueryResult<MediaItem[]>;
  presentation: Presentation;
  onClose: () => void;
  layout: DetailLayout;
}

export interface SearchPageProps {
  term: string;
  onTermChange: (term: string) => void;
  /** null while the term is too short to search. */
  results: QueryResult<SearchGroup[]> | null;
}

export interface FavoritesPageProps {
  groups: QueryResult<FavoriteGroup[]>;
}

/** A wheel that draws a random title from the libraries the user lets take part. */
export interface PickerPageProps {
  picker: PickerModel;
}

/**
 * Theme choice with live preview (`<ThemePreview>` from themes/ThemePreview), color scheme,
 * motion, language, playback and device settings, account actions.
 */
export interface SettingsPageProps {
  settings: SettingsModel;
}

/**
 * Everything drawn on top of the video: controls, timeline, menus, skip and next-episode offers,
 * loading and error states. The video element itself belongs to the app (full screen stage).
 */
export interface PlayerOverlayProps {
  player: PlayerModel;
}

/** Asked before playback when the item has a saved position. */
export interface ResumePromptProps {
  item: MediaItem;
  positionSeconds: number;
  onResume: () => void;
  onRestart: () => void;
  onCancel: () => void;
}

export interface HeroProps {
  items: QueryResult<MediaItem[]>;
  context: RenderContext;
}

export interface RowProps {
  title: string;
  items: QueryResult<MediaItem[]>;
  variant: CardVariant;
  /** Link to the full list. */
  seeAll: string | null;
  context: RenderContext;
}

export interface MediaCardProps {
  item: MediaItem;
  variant: CardVariant;
  context: RenderContext;
}

export interface ToastProps {
  kind: 'info' | 'success' | 'error';
  message: string;
  /** E.g. "Try again" after a failed save. */
  action?: { label: string; onAction: () => void };
  onDismiss: () => void;
}

export interface LoadingStateProps {
  variant?: 'page' | 'section' | 'inline';
  /** Accessible description of what is loading. */
  label?: string;
}

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: { label: string; onAction: () => void };
}

export interface ErrorStateProps {
  error: AppError;
  onRetry?: () => void;
  variant?: 'page' | 'section';
}

/** CSS custom properties every theme must define, for every color scheme it supports. */
export const REQUIRED_TOKENS = [
  '--color-bg',
  '--color-surface',
  '--color-surface-raised',
  '--color-surface-hover',
  '--color-border',
  '--color-text',
  '--color-text-muted',
  '--color-accent',
  '--color-on-accent',
  '--color-accent-text',
  '--color-focus',
  '--color-danger',
  '--color-success',
  '--color-progress',
  '--color-overlay',
  '--font-body',
  '--font-display',
  '--font-mono',
  '--radius-card',
  '--radius-control',
  '--shadow-card',
  '--shadow-overlay',
  '--duration-fast',
  '--duration-base',
  '--duration-slow',
  '--ease-standard',
  '--ease-emphasized',
  '--focus-ring',
] as const;

/** Text/background pairs checked for WCAG AA contrast (4.5:1 for text, 3:1 for the focus color). */
export const CONTRAST_PAIRS = [
  { foreground: '--color-text', background: '--color-bg', minimum: 4.5 },
  { foreground: '--color-text', background: '--color-surface', minimum: 4.5 },
  { foreground: '--color-text', background: '--color-surface-raised', minimum: 4.5 },
  { foreground: '--color-text-muted', background: '--color-bg', minimum: 4.5 },
  { foreground: '--color-text-muted', background: '--color-surface', minimum: 4.5 },
  { foreground: '--color-accent-text', background: '--color-bg', minimum: 4.5 },
  { foreground: '--color-accent-text', background: '--color-surface', minimum: 4.5 },
  { foreground: '--color-on-accent', background: '--color-accent', minimum: 4.5 },
  { foreground: '--color-danger', background: '--color-surface', minimum: 4.5 },
  { foreground: '--color-focus', background: '--color-bg', minimum: 3 },
] as const;
