/**
 * Settings of the signed-in user (docs/architecture.md §10). Local storage per server and user
 * is written at once; the sync (hooks/useSettingsSync) mirrors changes to the server. The last
 * values are also kept as device appearance for the screens before the next sign-in.
 */
import { create } from 'zustand';
import { readJson, writeJson } from '@/lib/storage';
import { parseUserSettings, type UserSettings } from './schema';
import { useDeviceSettings } from './store';

export type SyncState = 'idle' | 'loading' | 'saving' | 'saved' | 'error';

interface UserSettingsState {
  /** `serverId:userId` the values belong to; null while nobody is signed in. */
  owner: string | null;
  values: UserSettings | null;
  /**
   * Settings changed here that have not reached the server yet (offline, failed save, page
   * closed during the save delay). Only these win over the server's values and are sent to it,
   * so two devices never undo each other's changes.
   */
  changed: readonly (keyof UserSettings)[];
  sync: SyncState;
  /** Increases with every local change that still has to reach the server. */
  revision: number;
  /** Loads the stored values of a user (or `defaults` on the first visit). */
  activate: (owner: string, defaults: UserSettings) => void;
  deactivate: () => void;
  /** Values from the server; they win over local ones except for unsent changes. */
  applyFromServer: (values: Partial<UserSettings>) => void;
  update: (patch: Partial<UserSettings>) => void;
  /** The server confirmed the values of `revision`. */
  markSynced: (revision: number) => void;
  setSync: (sync: SyncState) => void;
}

const storageKey = (owner: string) => `jellymorph.user.${owner}`;

export function ownerOf(key: { serverId: string; userId: string }): string {
  return `${key.serverId}:${key.userId}`;
}

const keysOf = (values: Partial<UserSettings>) => Object.keys(values) as (keyof UserSettings)[];

function readStored(owner: string): {
  values: Partial<UserSettings>;
  changed: (keyof UserSettings)[];
} {
  const raw = readJson('local', storageKey(owner));
  if (typeof raw === 'object' && raw !== null && 'values' in raw) {
    const record = raw as { values: unknown; changed?: unknown; pending?: unknown };
    const values = parseUserSettings(record.values);
    // Up to 1.11.1 only `pending` was kept, for all settings together.
    const isChanged = (key: string) =>
      Array.isArray(record.changed) ? record.changed.includes(key) : record.pending === true;
    return { values, changed: keysOf(values).filter(isChanged) };
  }
  return { values: parseUserSettings(raw), changed: [] };
}

function remember(
  owner: string,
  values: UserSettings,
  changed: readonly (keyof UserSettings)[],
): void {
  writeJson('local', storageKey(owner), { values, changed });
  const device = useDeviceSettings.getState();
  device.setAppearance({
    theme: values.theme,
    colorScheme: values.colorScheme,
    motion: values.motion,
  });
  if (device.language !== values.language) device.setLanguage(values.language);
}

export const useUserSettings = create<UserSettingsState>()((set, get) => ({
  owner: null,
  values: null,
  changed: [],
  sync: 'idle',
  revision: 0,

  activate: (owner, defaults) => {
    if (get().owner === owner && get().values) return;
    const stored = readStored(owner);
    const values = { ...defaults, ...stored.values };
    set({ owner, values, changed: stored.changed, sync: 'idle', revision: 0 });
    remember(owner, values, stored.changed);
  },

  deactivate: () => {
    set({ owner: null, values: null, changed: [], sync: 'idle', revision: 0 });
  },

  applyFromServer: (patch) => {
    const { owner, values, changed } = get();
    if (!owner || !values) return;
    const own = Object.fromEntries(changed.map((key) => [key, values[key]]));
    const next = { ...values, ...parseUserSettings(patch), ...own };
    set({ values: next });
    remember(owner, next, changed);
  },

  update: (patch) => {
    const { owner, values, changed, revision } = get();
    if (!owner || !values) return;
    const parsed = parseUserSettings(patch);
    const next = { ...values, ...parsed };
    const nextChanged = [...new Set([...changed, ...keysOf(parsed)])];
    set({ values: next, changed: nextChanged, revision: revision + 1 });
    remember(owner, next, nextChanged);
  },

  markSynced: (revision) => {
    const { owner, values } = get();
    if (!owner || !values || get().revision !== revision) return;
    set({ changed: [] });
    remember(owner, values, []);
  },

  setSync: (sync) => {
    set({ sync });
  },
}));
