import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { fetchRandomTitles } from '@/api/items';
import type { Library, MediaItem, QueryResult } from '@/domain/types';
import { useUserSettings } from '@/settings/user-settings';
import { queryKeys } from './query-keys';
import { toQueryResult } from './query-result';
import { useFeatured } from './useHome';
import { useActiveSession } from './useSession';
import { useLibraries } from './useUser';

/** As many titles as a wheel can show with readable names. */
const WHEEL_SIZE = 24;

export interface PickerWheel {
  /** The titles whose names are on the wheel: a random part of all that can come up. */
  titles: MediaItem[];
  /** How many titles can come up. */
  total: number;
}

/** Everything a PickerPage needs: the libraries taking part, the titles on the wheel, the draw. */
export interface PickerModel {
  /** Libraries that can take part, in the user's order; collections hold titles of the others. */
  libraries: QueryResult<Library[]>;
  /** Ids of the libraries that take part; empty while all of them do. */
  chosen: readonly string[];
  setChosen: (libraryIds: readonly string[]) => void;
  /** Leaves out what the user has watched; kept with their settings, so it stays that way. */
  unwatchedOnly: boolean;
  setUnwatchedOnly: (unwatchedOnly: boolean) => void;
  /** Refreshing while other titles are on their way. */
  wheel: QueryResult<PickerWheel>;
  /** The drawn title; null before the first draw and after another choice. */
  picked: MediaItem | null;
  /** One of the titles of the day, for the picture behind the page before the first draw. */
  featured: MediaItem | null;
  /**
   * Puts other titles on the wheel and draws one of them, never the same one twice in a row.
   * Returns its position, or null when no title is left. Call it in a transition together with
   * the state that turns the wheel, then both change at once.
   */
  draw: () => number | null;
}

/** Random titles as if the libraries lay in one pot: every title has the same chance. */
export function drawTitles<T extends { id: string }>(
  libraries: readonly { items: readonly T[]; total: number }[],
  count: number,
): T[] {
  const pot = libraries.map(({ items, total }) => ({ items: [...items], total }));
  // By id, because two libraries on the same folder have the same titles.
  const drawn = new Map<string, T>();
  while (drawn.size < count) {
    let ticket = Math.random() * pot.reduce((sum, { total }) => sum + total, 0);
    const library = pot.find(({ total }) => (ticket -= total) < 0);
    if (!library) break;
    const title = library.items.shift();
    library.total = title ? library.total - 1 : 0;
    if (title) drawn.set(title.id, title);
  }
  return [...drawn.values()];
}

/** The picker wheel. The choice and the drawn title are in the URL, so going back finds them. */
export function usePicker(heroItemCount: number): PickerModel {
  const { api, key } = useActiveSession();
  // The home page's titles, so their pictures are in every cache already.
  const featured = useFeatured(heroItemCount);
  const [params, setParams] = useSearchParams();
  const unwatchedOnly = useUserSettings((state) => state.values?.pickerUnwatched ?? false);
  const all = useLibraries();
  const libraries: QueryResult<Library[]> =
    all.status === 'success'
      ? { ...all, data: all.data.filter((library) => library.kind !== 'collections') }
      : all;
  const available = libraries.status === 'success' ? libraries.data : [];
  const wanted = params.getAll('library');
  const chosen = available.map((library) => library.id).filter((id) => wanted.includes(id));
  const participants =
    chosen.length > 0 ? available.filter((library) => chosen.includes(library.id)) : available;

  const round = Number(params.get('round')) || 0;
  const titlesOf = (round: number) => ({
    queryKey: queryKeys.picker(
      key,
      participants.map((library) => library.id),
      unwatchedOnly,
      round,
    ),
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<PickerWheel> => {
      const pages = await Promise.all(
        participants.map((library) =>
          fetchRandomTitles(api, library, WHEEL_SIZE, unwatchedOnly, signal),
        ),
      );
      return {
        titles: drawTitles(pages, WHEEL_SIZE),
        total: pages.reduce((sum, page) => sum + page.total, 0),
      };
    },
    // Every request brings other titles, so nothing may reload a round.
    staleTime: 'static' as const,
  });
  const query = useQuery({
    ...titlesOf(round),
    enabled: libraries.status === 'success',
    placeholderData: keepPreviousData,
  });
  // Loaded ahead, so the wheel turns at once.
  const next = useQuery({ ...titlesOf(round + 1), enabled: query.isSuccess });
  const picked = query.data?.titles.find((title) => title.id === params.get('pick')) ?? null;

  const write = (libraryIds: readonly string[], pick: string | null, round: number) => {
    const search = new URLSearchParams(libraryIds.map((id) => ['library', id]));
    if (pick) search.set('pick', pick);
    if (round > 0) search.set('round', String(round));
    setParams(search, { replace: true });
  };

  return {
    libraries,
    chosen,
    setChosen: (libraryIds) => {
      write(libraryIds, null, round);
    },
    unwatchedOnly,
    setUnwatchedOnly: (unwatchedOnly) => {
      useUserSettings.getState().update({ pickerUnwatched: unwatchedOnly });
      write(chosen, null, round);
    },
    wheel: libraries.status === 'success' ? toQueryResult(query) : libraries,
    picked,
    featured: featured.status === 'success' ? (featured.data[0] ?? null) : null,
    draw: () => {
      // The next round is missing without a connection and on a very quick second spin.
      if (!next.data) void next.refetch();
      const titles = (next.data ?? query.data)?.titles ?? [];
      const others = titles.length > 1 ? titles.filter(({ id }) => id !== picked?.id) : titles;
      const title = others[Math.floor(Math.random() * others.length)];
      write(chosen, title?.id ?? null, next.data ? round + 1 : round);
      return title ? titles.indexOf(title) : null;
    },
  };
}
