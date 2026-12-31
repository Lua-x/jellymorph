import { useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  fetchCollections,
  fetchFavoritesPreview,
  fetchFeatured,
  fetchGenres,
  fetchLatest,
  fetchNextUp,
  fetchResume,
  fetchTopRated,
  fetchUpcoming,
} from '@/api/items';
import { dayKey } from '@/domain/daily';
import { visibleIds, type HomeAreaKind, type LayoutDefaults } from '@/domain/layout';
import type { HomeSection, Library, MediaItem, QueryResult } from '@/domain/types';
import { useMediaQuery } from '@/lib/use-media-query';
import { paths } from '@/navigation/paths';
import { queryKeys } from './query-keys';
import { toQueryResult } from './query-result';
import { useEffectiveLayout } from './useLayout';
import { useRecommendations } from './useRecommendations';
import { useActiveSession } from './useSession';
import { useCurrentUser, useLibraries } from './useUser';

/** Featured items for the hero: the titles of the day, kept for the whole visit. */
export function useFeatured(count: number, enabled = true): QueryResult<MediaItem[]> {
  const { api, key } = useActiveSession();
  // Read once per page, so the hero does not change at midnight while it is shown.
  const [day] = useState(dayKey);
  return toQueryResult(
    useQuery({
      queryKey: queryKeys.featured(key, count, day),
      queryFn: ({ signal }) => fetchFeatured(api, count, day, signal),
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      enabled,
    }),
  );
}

export interface HomeAreas {
  /** Ids of the areas in the theme's order; `latest` becomes one row per library. */
  ids: string[];
  /** Those that wait in the settings until somebody switches them on. */
  off: string[];
  /** Libraries with a "New in …" row: no collections, none the user excluded in Jellyfin. */
  latestLibraries: Library[];
}

/** What a theme's home page offers in this user's libraries. */
export function useHomeAreas({ home, homeHidden = [] }: LayoutDefaults): HomeAreas {
  const libraries = useLibraries();
  const user = useCurrentUser();
  // The bar of a phone has no room for the libraries: there, the tiles are the way to them.
  const phone = useMediaQuery('(max-width: 48rem)');
  const excludes = user.status === 'success' ? user.data.latestExcludes : [];
  const latestLibraries = (libraries.status === 'success' ? libraries.data : []).filter(
    (library) => library.kind !== 'collections' && !excludes.includes(library.id),
  );
  const idsOf = (kinds: readonly HomeAreaKind[]) =>
    kinds.flatMap((kind) =>
      kind === 'latest' ? latestLibraries.map((library) => `latest-${library.id}`) : [kind],
    );
  return {
    ids: idsOf(home),
    off: home.includes('forYou')
      ? idsOf(homeHidden.filter((kind) => !(phone && kind === 'libraries')))
      : [],
    latestLibraries,
  };
}

function isEmpty(result: QueryResult<unknown[]>): boolean {
  return result.status === 'success' && result.data.length === 0;
}

/**
 * The home areas shown, in display order: the theme's, or the arrangement of the user or the
 * administrator. Every row loads on its own, and only if it is shown; rows that turn out empty
 * are dropped, rows still loading stay so themes can show placeholders.
 */
export function useHomeSections(defaults: LayoutDefaults): HomeSection[] {
  const { api, key } = useActiveSession();
  const layout = useEffectiveLayout();
  const { ids, off, latestLibraries } = useHomeAreas(defaults);
  const visible = visibleIds(ids, layout.home, off);
  const shows = (id: string) => visible.includes(id);
  const libraries = useLibraries();
  const resume = useQuery({
    queryKey: queryKeys.resume(key),
    queryFn: ({ signal }) => fetchResume(api, signal),
    enabled: shows('resume'),
  });
  const nextUp = useQuery({
    queryKey: queryKeys.nextUp(key, null),
    queryFn: ({ signal }) => fetchNextUp(api, {}, signal),
    enabled: shows('nextUp'),
  });
  const recommendations = useRecommendations(
    shows('forYou') || shows('because') || shows('discover'),
  );
  const favorites = useQuery({
    queryKey: queryKeys.favoritesPreview(key),
    queryFn: ({ signal }) => fetchFavoritesPreview(api, signal),
    enabled: shows('favorites'),
  });
  const collections = useQuery({
    queryKey: queryKeys.collections(key),
    queryFn: ({ signal }) => fetchCollections(api, signal),
    staleTime: 5 * 60_000,
    enabled: shows('collections'),
  });
  const genres = useQuery({
    queryKey: queryKeys.genres(key),
    queryFn: ({ signal }) => fetchGenres(api, signal),
    staleTime: 30 * 60_000,
    enabled: shows('genres'),
  });
  const topRated = useQuery({
    queryKey: queryKeys.topRated(key),
    queryFn: ({ signal }) => fetchTopRated(api, signal),
    staleTime: 30 * 60_000,
    enabled: shows('topRated'),
  });
  const upcoming = useQuery({
    queryKey: queryKeys.upcoming(key),
    queryFn: ({ signal }) => fetchUpcoming(api, signal),
    staleTime: 30 * 60_000,
    enabled: shows('upcoming'),
  });

  const latest = useQueries({
    queries: latestLibraries.map((library) => ({
      queryKey: queryKeys.latest(key, library.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchLatest(api, library.id, signal),
      staleTime: 60_000,
      enabled: shows(`latest-${library.id}`),
    })),
  });
  const collectionsLibrary =
    libraries.status === 'success'
      ? libraries.data.find((library) => library.kind === 'collections')
      : undefined;

  const sections: HomeSection[] = [
    { id: 'hero', kind: 'hero' },
    { id: 'libraries', kind: 'libraries' },
    { id: 'resume', kind: 'resume', library: null, items: toQueryResult(resume), seeAll: null },
    { id: 'nextUp', kind: 'nextUp', library: null, items: toQueryResult(nextUp), seeAll: null },
    ...recommendations,
    ...latestLibraries.map((library, index): HomeSection => ({
      id: `latest-${library.id}`,
      kind: 'latest',
      library,
      items: latest[index] ? toQueryResult(latest[index]) : { status: 'pending' },
      seeAll: paths.library(library.id),
    })),
    {
      id: 'favorites',
      kind: 'favorites',
      library: null,
      items: toQueryResult(favorites),
      seeAll: paths.favorites,
    },
    {
      id: 'collections',
      kind: 'collections',
      library: collectionsLibrary ?? null,
      items: toQueryResult(collections),
      seeAll: collectionsLibrary ? paths.library(collectionsLibrary.id) : null,
    },
    { id: 'genres', kind: 'genres', genres: toQueryResult(genres) },
    {
      id: 'topRated',
      kind: 'topRated',
      library: null,
      items: toQueryResult(topRated),
      seeAll: null,
    },
    {
      id: 'upcoming',
      kind: 'upcoming',
      library: null,
      items: toQueryResult(upcoming),
      seeAll: null,
    },
  ];
  return (
    visible
      // One area can be several rows ("because").
      .flatMap((id) => sections.filter((section) => section.id === id || section.kind === id))
      .filter((section) => {
        if (section.kind === 'hero' || section.kind === 'libraries') return true;
        return section.kind === 'genres' ? !isEmpty(section.genres) : !isEmpty(section.items);
      })
  );
}

/** "Continue watching" on its own (e.g. for the theme live preview). */
export function useResumeItems(): QueryResult<MediaItem[]> {
  const { api, key } = useActiveSession();
  return toQueryResult(
    useQuery({
      queryKey: queryKeys.resume(key),
      queryFn: ({ signal }) => fetchResume(api, signal),
    }),
  );
}
