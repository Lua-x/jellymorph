/**
 * Domain types shared between the headless layers and the themes.
 * Themes only ever see these types, never SDK DTOs.
 */

export type AppErrorKind =
  | 'network'
  | 'timeout'
  | 'auth'
  | 'forbidden'
  | 'notFound'
  | 'server'
  | 'unsupported'
  | 'aborted'
  | 'unknown';

export interface AppError {
  kind: AppErrorKind;
  /** HTTP status, when the error came from a response. */
  status?: number;
  /** Technical detail for logs; never shown as UI text. */
  detail?: string;
}

/** Loading state handed to themes, independent of the data library. */
export type QueryResult<T> =
  | { status: 'pending' }
  | { status: 'error'; error: AppError; retry: () => void }
  | { status: 'success'; data: T; isRefreshing: boolean };

/** A Jellyfin server as shown to the user. */
export interface ServerSummary {
  id: string;
  name: string;
  url: string;
  version: string;
}

/** Why a server address could not be used. */
export type ServerProblem =
  | { reason: 'invalidAddress' }
  | { reason: 'unreachable' }
  | { reason: 'notJellyfin' }
  | { reason: 'setupIncomplete' }
  | { reason: 'unsupportedVersion'; version: string };

/** A user that can be picked on the profile screen. */
export interface Profile {
  id: string;
  name: string;
  imageUrl: string | null;
  hasPassword: boolean;
  /** A token for this user is stored on this device, so no password is needed. */
  remembered: boolean;
}

/**
 * A server image. `url` already identifies the exact image version (tag); the UI adds the size
 * it needs (see ui/JellyImage). `blurHash` is the placeholder shown while it loads.
 */
export interface ImageRef {
  url: string;
  blurHash: string | null;
  /** Width / height, when the server knows it. */
  aspectRatio: number | null;
}

export type LibraryKind = 'movies' | 'shows' | 'collections' | 'videos' | 'mixed';

export interface Library {
  id: string;
  name: string;
  kind: LibraryKind;
  image: ImageRef | null;
}

/** The signed-in user. */
export interface CurrentUser {
  id: string;
  name: string;
  imageUrl: string | null;
  isAdministrator: boolean;
  /** Libraries the user excluded from "Latest" in their Jellyfin settings. */
  latestExcludes: string[];
  /** Playback settings from the Jellyfin user configuration, shared with other clients. */
  playback: PlaybackPreferences;
}

export type SubtitleMode = 'default' | 'always' | 'onlyForced' | 'none' | 'smart';

export interface PlaybackPreferences {
  /** ISO 639-2 code, null = no preference. */
  audioLanguage: string | null;
  subtitleLanguage: string | null;
  subtitleMode: SubtitleMode;
  nextEpisodeAutoplay: boolean;
}

/** A language for audio and subtitle preferences. */
export interface LanguageOption {
  /** ISO 639-2, as Jellyfin stores it. */
  code: string;
  /** ISO 639-1, for names in the UI language (Intl.DisplayNames). */
  twoLetterCode: string | null;
  /** Name as the server reports it (English). */
  name: string;
}

export type ItemKind =
  | 'movie'
  | 'series'
  | 'season'
  | 'episode'
  | 'collection'
  | 'video'
  | 'folder'
  | 'person'
  | 'other';

export interface UserItemData {
  played: boolean;
  favorite: boolean;
  /** Thumbs up, thumbs down, or null without a rating (since 1.11). */
  liked: boolean | null;
  /** Watched share 0..1 of a started item, null when not started. */
  progress: number | null;
  positionTicks: number;
  /** Unwatched episodes of a series or season. */
  unplayedCount: number | null;
}

export interface EpisodeInfo {
  seriesId: string;
  seriesName: string;
  seasonId: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeNumberEnd: number | null;
}

/** A playable or browsable item as shown on cards, rows and in lists. */
export interface MediaItem {
  id: string;
  kind: ItemKind;
  name: string;
  year: number | null;
  /** Last year of a series run, null while it is continuing. */
  endYear: number | null;
  runtimeMinutes: number | null;
  officialRating: string | null;
  communityRating: number | null;
  criticRating: number | null;
  genres: string[];
  overview: string | null;
  tagline: string | null;
  premiereDate: string | null;
  /**
   * False for items Jellyfin knows without a file, such as upcoming episodes (LocationType
   * "Virtual"): they have a page but nothing to play.
   */
  available: boolean;
  images: {
    primary: ImageRef | null;
    backdrop: ImageRef | null;
    thumb: ImageRef | null;
    logo: ImageRef | null;
  };
  userData: UserItemData;
  episode: EpisodeInfo | null;
  /** Seasons of a series, items of a collection. */
  childCount: number | null;
  /**
   * What the file offers, e.g. ["4K", "Dolby Vision", "Dolby Atmos"] (domain/formats.ts). Filled
   * on detail pages and for the featured titles; empty on cards, whose lists leave it out.
   */
  formats: string[];
}

export type PersonRole = 'actor' | 'director' | 'writer' | 'producer' | 'other';

export interface CastMember {
  id: string;
  name: string;
  /** Character for actors, job for crew. */
  role: string | null;
  kind: PersonRole;
  image: ImageRef | null;
}

export interface MediaTrack {
  index: number;
  title: string;
  language: string | null;
  codec: string | null;
  isDefault: boolean;
  isForced: boolean;
  /** A separate subtitle file next to the video (only those can be deleted). */
  isExternal: boolean;
}

/** Everything the detail pages show about one item. */
export interface ItemDetail extends MediaItem {
  backdrops: ImageRef[];
  cast: CastMember[];
  studios: string[];
  audioTracks: MediaTrack[];
  subtitleTracks: MediaTrack[];
  /** The picture part of `formats` as one text, e.g. "4K · HDR10" (for plugin themes). */
  videoLabel: string | null;
  localTrailerCount: number;
  seriesStatus: 'continuing' | 'ended' | null;
  /** The signed-in user may delete the item (and its files) on the server. */
  canDelete: boolean;
}

export interface Season {
  id: string;
  name: string;
  number: number | null;
  image: ImageRef | null;
  episodeCount: number | null;
  unplayedCount: number | null;
  played: boolean;
}

export interface Genre {
  id: string;
  name: string;
  image: ImageRef | null;
}

export type HomeSectionKind =
  | 'resume'
  | 'nextUp'
  | 'forYou'
  | 'because'
  | 'discover'
  | 'latest'
  | 'favorites'
  | 'collections'
  | 'topRated'
  | 'upcoming';

/**
 * An area of the home page, in the order the user sees them (phase 14: arranged in the
 * settings). Rows load independently; empty rows are left out by the hook. The hero and the
 * library tiles carry no data of their own (HomePageProps has it), only their place. Wording
 * ("Continue watching", "New in Movies") is up to the theme.
 */
export type HomeSection =
  | { id: 'hero'; kind: 'hero' }
  | { id: 'libraries'; kind: 'libraries' }
  | {
      id: string;
      kind: HomeSectionKind;
      /** Set for "latest" sections. */
      library: Library | null;
      /** Set for "because" sections: the title they start from, watched or liked by the user. */
      because?: { name: string; liked: boolean };
      items: QueryResult<MediaItem[]>;
      /** Link to the full list, when there is one. */
      seeAll: string | null;
    }
  | { id: string; kind: 'genres'; genres: QueryResult<Genre[]> };

/** A home area that is a row of titles (everything but hero, library tiles and genres). */
export type HomeRow = Extract<HomeSection, { kind: HomeSectionKind }>;

export type SearchGroupKind = 'movies' | 'shows' | 'episodes' | 'collections' | 'people';

export interface SearchGroup {
  kind: SearchGroupKind;
  items: MediaItem[];
}

export type FavoriteGroupKind = 'movies' | 'shows' | 'episodes' | 'collections' | 'videos';

export interface FavoriteGroup {
  kind: FavoriteGroupKind;
  items: MediaItem[];
}

// --- Administration (phase 13) ----------------------------------------------------------------

/** The fields of the metadata editor. Dates as `yyyy-mm-dd`, empty text means "not set". */
export interface MetadataDraft {
  name: string;
  originalTitle: string;
  sortName: string;
  overview: string;
  tagline: string;
  genres: string[];
  tags: string[];
  studios: string[];
  year: number | null;
  premiereDate: string | null;
  endDate: string | null;
  officialRating: string;
  communityRating: number | null;
  criticRating: number | null;
  providerIds: Record<string, string>;
  /** Jellyfin no longer changes the metadata on its own. */
  locked: boolean;
}

/** An external ID the server's metadata providers know (TheMovieDb, IMDb …). */
export interface ExternalIdField {
  key: string;
  name: string;
  /** What the ID refers to (Movie, Series, BoxSet …); tells apart two IDs of one provider. */
  mediaType: string | null;
}

export interface MetadataEditorData {
  draft: MetadataDraft;
  /** Age ratings the server knows, for the select. */
  ratings: string[];
  externalIds: ExternalIdField[];
}

export interface IdentifyQuery {
  name: string;
  year: number | null;
  providerIds: Record<string, string>;
}

export interface IdentifyResult {
  id: string;
  name: string;
  year: number | null;
  overview: string | null;
  imageUrl: string | null;
  provider: string | null;
}

/** jellyfin-web's refresh modes: new and changed files, missing metadata, or everything. */
export type RefreshMode = 'scan' | 'missing' | 'all';

export type EditableImageType = 'Primary' | 'Backdrop' | 'Logo' | 'Thumb' | 'Banner' | 'Art';

export interface ItemImageEntry {
  type: EditableImageType;
  index: number;
  url: string;
  width: number | null;
  height: number | null;
}

export interface RemoteImage {
  url: string;
  thumbnailUrl: string;
  provider: string | null;
  width: number | null;
  height: number | null;
  language: string | null;
  rating: number | null;
}

export interface RemoteImageList {
  images: RemoteImage[];
  providers: string[];
}

export interface RemoteSubtitle {
  id: string;
  name: string;
  provider: string | null;
  format: string | null;
  downloads: number | null;
  rating: number | null;
  hashMatch: boolean;
  forced: boolean;
  hearingImpaired: boolean;
}
