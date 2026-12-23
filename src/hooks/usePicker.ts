import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { fetchRandomTitles } from '@/api/items';
import type { Library, MediaItem, QueryResult } from '@/domain/types';
import { queryKeys } from './query-keys';
import { toQueryResult } from './query-result';
import { useActiveSession } from './useSession';
import { useLibraries } from './useUser';

/** As many titles as a wheel can show with readable names. */
const WHEEL_SIZE = 12;

/** Everything a PickerPage needs: the libraries taking part, the titles on the wheel, the draw. */
export interface PickerModel {
  /** Libraries that can take part, in the user's order; collections hold titles of the others. */
  libraries: QueryResult<Library[]>;
  /** Ids of the libraries that take part; empty while all of them do. */
  chosen: readonly string[];
  setChosen: (libraryIds: readonly string[]) => void;
  /** The titles on the wheel; refreshing while others are on their way. */
  titles: QueryResult<MediaItem[]>;
  /** The drawn title; null before the first draw and once other titles are on the wheel. */
  picked: MediaItem | null;
  /** Draws a title, never the same one twice in a row, and returns its position on the wheel. */
  draw: () => number;
  /** Puts other random titles on the wheel. */
  refill: () => void;
}

/** One title after the other from every library in turn, so each of them gets its share. */
export function takeTurns<T extends { id: string }>(
  libraries: readonly (readonly T[])[],
  count: number,
): T[] {
  const turns = Array.from({ length: count }, (_, turn) =>
    libraries.flatMap((titles) => titles.slice(turn, turn + 1)),
  );
  // Two libraries on the same folder have the same titles.
  return [...new Map(turns.flat().map((title) => [title.id, title])).values()].slice(0, count);
}

/** The picker wheel. The choice and the drawn title are in the URL, so going back finds them. */
export function usePicker(): PickerModel {
  const { api, key } = useActiveSession();
  const [params, setParams] = useSearchParams();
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

  const query = useQuery({
    queryKey: queryKeys.picker(
      key,
      participants.map((library) => library.id),
    ),
    queryFn: async ({ signal }) =>
      takeTurns(
        await Promise.all(
          participants.map((library) => fetchRandomTitles(api, library, WHEEL_SIZE, signal)),
        ),
        Math.max(WHEEL_SIZE, participants.length),
      ),
    enabled: libraries.status === 'success',
    // Every request brings other titles, so nothing but `refill` may reload the wheel.
    staleTime: 'static',
    placeholderData: keepPreviousData,
  });
  const titles = libraries.status === 'success' ? toQueryResult(query) : libraries;
  const wheel = titles.status === 'success' ? titles.data : [];
  const picked = wheel.find((title) => title.id === params.get('pick')) ?? null;

  const write = (libraryIds: readonly string[], pick?: string) => {
    const next = new URLSearchParams(libraryIds.map((id) => ['library', id]));
    if (pick) next.set('pick', pick);
    setParams(next, { replace: true });
  };

  return {
    libraries,
    chosen,
    setChosen: write,
    titles,
    picked,
    draw: () => {
      const others = wheel.length > 1 ? wheel.filter((title) => title !== picked) : wheel;
      const title = others[Math.floor(Math.random() * others.length)];
      if (!title) return 0;
      write(chosen, title.id);
      return wheel.indexOf(title);
    },
    refill: () => {
      write(chosen);
      void query.refetch();
    },
  };
}
