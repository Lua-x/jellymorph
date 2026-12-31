import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  changeLayoutDefaults,
  distributeLayoutDefaults,
  fetchLayoutDefaults,
  type LayoutDefaults as StoredDefaults,
} from '@/api/layout-defaults';
import {
  effectiveLayout,
  visibleIds,
  type DetailActionId,
  type FactId,
  type Layout,
  type LayoutDefaults,
} from '@/domain/layout';
import type { QueryResult } from '@/domain/types';
import { readString, writeString } from '@/lib/storage';
import type { LayoutDistribution } from '@/settings/model';
import { useUserSettings } from '@/settings/user-settings';
import { queryKeys } from './query-keys';
import { toQueryResult } from './query-result';
import { useIsAdmin } from './useAdminAccess';
import { useActiveSession } from './useSession';

/*
 * The arrangement in force (phase 14): the user's own lists, else the administrator's default
 * for everybody, else the theme's own order. See domain/layout.ts.
 */

const layoutDefaultsKey = (key: { serverId: string; userId: string }) =>
  [...queryKeys.user(key), 'layoutDefaults'] as const;

/** What an administrator set for everybody, as copied to this user. */
export function useLayoutDefaults(): QueryResult<StoredDefaults> {
  const { api, key } = useActiveSession();
  return toQueryResult(
    useQuery({
      queryKey: layoutDefaultsKey(key),
      queryFn: ({ signal }) => fetchLayoutDefaults(api, key.userId, signal),
      staleTime: 5 * 60_000,
    }),
  );
}

/** The user's own arrangement (settings, synced with the server). */
export function useOwnLayout(): Layout {
  return useUserSettings((state) => state.values?.layout) ?? EMPTY;
}

const EMPTY: Layout = {};

export function useEffectiveLayout(): Layout {
  const own = useOwnLayout();
  const defaults = useLayoutDefaults();
  return effectiveLayout(own, defaults.status === 'success' ? defaults.data.layout : EMPTY);
}

export interface DetailLayout {
  /** Buttons to show, in order. */
  actions: readonly DetailActionId[];
  /** Facts to show, in order (only those the theme shows at all). */
  facts: readonly FactId[];
}

/** Buttons and facts of detail pages for a theme's defaults. */
export function useDetailLayout(defaults: LayoutDefaults): DetailLayout {
  const layout = useEffectiveLayout();
  return {
    actions: visibleIds(defaults.detailActions, layout.detailActions) as DetailActionId[],
    facts: visibleIds(defaults.facts, layout.facts) as FactId[],
  };
}

const IDLE: LayoutDistribution = { state: 'idle', written: 0, failed: 0, total: 0 };

/** Saves changes to the default for everybody and reports how far the copies have got. */
export function useChangeDefaults() {
  const { api, key } = useActiveSession();
  const client = useQueryClient();
  const [distribution, setDistribution] = useState(IDLE);
  return {
    distribution,
    clear: () => {
      setDistribution(IDLE);
    },
    /** Resolves with false when nothing was saved. */
    save: async (
      change: (current: StoredDefaults) => Partial<StoredDefaults>,
    ): Promise<boolean> => {
      setDistribution({ ...IDLE, state: 'saving' });
      try {
        const result = await changeLayoutDefaults(api, key.userId, change, (progress) => {
          setDistribution({ state: 'saving', ...progress });
        });
        await client.invalidateQueries({ queryKey: layoutDefaultsKey(key) });
        setDistribution({ state: result.failed > 0 ? 'error' : 'saved', ...result });
        return true;
      } catch (error) {
        console.warn('The default for everybody could not be saved', error);
        setDistribution({ ...IDLE, state: 'error' });
        return false;
      }
    },
  };
}

const UPKEEP_FLAG = 'jellymorph.layoutDefaultsChecked';

/**
 * Users created after the administrator saved the default have no copy yet. Whenever an
 * administrator opens Jellymorph (once per browser session and server), outdated or missing
 * copies are refreshed in the background.
 */
export function useLayoutDefaultsUpkeep(): void {
  const { api, key } = useActiveSession();
  const isAdmin = useIsAdmin();
  const defaults = useLayoutDefaults();
  const current = defaults.status === 'success' ? defaults.data : null;
  const serverId = key.serverId;

  useEffect(() => {
    if (!isAdmin || !current?.version) return;
    const flag = `${UPKEEP_FLAG}.${serverId}`;
    if (readString('session', flag) === current.version) return;
    writeString('session', flag, current.version);
    distributeLayoutDefaults(api, current, { onlyOutdated: true }).catch((error: unknown) => {
      console.warn('The default for everybody could not be checked for all users', error);
    });
  }, [api, current, isAdmin, serverId]);
}
