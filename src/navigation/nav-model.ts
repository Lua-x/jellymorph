export type NavIcon =
  | 'home'
  | 'search'
  | 'favorites'
  | 'picker'
  | 'movies'
  | 'shows'
  | 'collections'
  | 'videos'
  | 'folder';

export interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: NavIcon;
  /** 'main' = always visible (home, search, favorites, picker wheel); 'library' = one per library. */
  group: 'main' | 'library';
}

/** Everything an AppShell needs for navigation and the user menu. */
export interface NavModel {
  appTitle: string;
  items: NavItem[];
  user: { name: string; imageUrl: string | null };
  serverName: string;
  /** Link to the settings page. */
  settings: string;
  /**
   * Jellyfin's own dashboard (server administration) for administrators, opened in a new tab;
   * null for everyone else and in demo mode.
   */
  dashboard: string | null;
  switchProfile: () => void;
  changeServer: (() => void) | null;
  signOut: () => void;
  signingOut: boolean;
}
