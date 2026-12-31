import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { fetchTitles } from '@/api/items';
import { fetchTasteTitles } from '@/api/taste';
import { dayKey } from '@/domain/daily';
import { recommend } from '@/domain/recommend';
import type { HomeRow, MediaItem, QueryResult } from '@/domain/types';
import { queryKeys } from './query-keys';
import { toQueryResult } from './query-result';
import { useActiveSession } from './useSession';

/**
 * The home page's recommendations (phase 23): "for you", up to two rows that start from a title
 * the user watched or liked, and "discover". Calculated here from one list of all titles, so a
 * thumbs up or down shows at once.
 */
export function useRecommendations(enabled: boolean): HomeRow[] {
  const { api, key } = useActiveSession();
  // Read once per page, like the hero's titles of the day.
  const [day] = useState(dayKey);
  const taste = useQuery({
    queryKey: queryKeys.taste(key),
    queryFn: ({ signal }) => fetchTasteTitles(api, signal),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    enabled,
  });
  const picks = useMemo(() => taste.data && recommend(taste.data, day), [taste.data, day]);
  const ids = picks
    ? [...picks.forYou, ...picks.because.flatMap((row) => row.ids), ...picks.discover]
    : [];
  const cards = useQuery({
    queryKey: queryKeys.titles(key, ids),
    queryFn: ({ signal }) => fetchTitles(api, ids, signal),
    enabled: enabled && ids.length > 0,
    placeholderData: keepPreviousData,
  });
  const byId = new Map((cards.data ?? []).map((item) => [item.id, item]));

  const tasteResult = toQueryResult(taste);
  const cardsResult = toQueryResult(cards);
  const items = (row: readonly string[] = []): QueryResult<MediaItem[]> => {
    if (!picks && tasteResult.status !== 'success') return tasteResult;
    if (row.length === 0) return { status: 'success', data: [], isRefreshing: false };
    if (cardsResult.status !== 'success') return cardsResult;
    return { ...cardsResult, data: row.flatMap((id) => byId.get(id) ?? []) };
  };
  const row = { library: null, seeAll: null };
  return [
    { ...row, id: 'forYou', kind: 'forYou', items: items(picks?.forYou) },
    ...(picks?.because ?? []).map(({ title, ids }): HomeRow => ({
      ...row,
      id: `because-${title.id}`,
      kind: 'because',
      because: { name: title.name, liked: title.userData.liked === true },
      items: items(ids),
    })),
    { ...row, id: 'discover', kind: 'discover', items: items(picks?.discover) },
  ];
}
