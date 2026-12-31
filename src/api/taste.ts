import type { Api } from '@jellyfin/sdk/lib/api';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { userData } from '@/domain/map';
import type { TasteTitle } from '@/domain/recommend';

/**
 * Every film and series with what the user thinks of it, for domain/recommend.ts: about 1.5 KB per
 * title, without pictures and people. A series has no date of its own; its last watched episodes
 * tell it.
 *
 * shortcut: only the newest 5000 titles take part; load the rest in pages once a library is larger.
 */
export async function fetchTasteTitles(api: Api, signal?: AbortSignal): Promise<TasteTitle[]> {
  const library = getLibraryApi(api);
  const [titles, episodes] = await Promise.all([
    library.getItems(
      {
        includeItemTypes: ['Movie', 'Series'],
        recursive: true,
        // Before Jellyfin 12, a series only has a watched share together with its episode count.
        fields: ['Genres', 'Tags', 'Studios', 'ProviderIds', 'RecursiveItemCount'],
        enableImages: false,
        sortBy: ['DateCreated'],
        sortOrder: ['Descending'],
        limit: 5000,
      },
      { signal },
    ),
    library.getItems(
      {
        includeItemTypes: ['Episode'],
        recursive: true,
        isPlayed: true,
        enableImages: false,
        sortBy: ['DatePlayed'],
        sortOrder: ['Descending'],
        limit: 200,
      },
      { signal },
    ),
  ]);
  const lastPlayed = new Map<string, string>();
  for (const { SeriesId, UserData } of episodes.data.Items ?? [])
    if (SeriesId && UserData?.LastPlayedDate && !lastPlayed.has(SeriesId))
      lastPlayed.set(SeriesId, UserData.LastPlayedDate);

  return (titles.data.Items ?? []).map((dto) => {
    const id = dto.Id ?? '';
    const collection = dto.ProviderIds?.TmdbCollection;
    return {
      id,
      name: dto.Name ?? '',
      year: dto.ProductionYear ?? null,
      genres: dto.Genres ?? [],
      tags: dto.Tags ?? [],
      studios: (dto.Studios ?? []).flatMap((studio) => studio.Name ?? []),
      // Some libraries hold the film's own id there.
      collection: collection && collection !== dto.ProviderIds?.Tmdb ? collection : null,
      officialRating: dto.OfficialRating ?? null,
      communityRating: dto.CommunityRating ?? null,
      watched: dto.Type === 'Series' ? (dto.UserData?.PlayedPercentage ?? 0) / 100 : 0,
      lastPlayed: dto.UserData?.LastPlayedDate ?? lastPlayed.get(id) ?? null,
      userData: userData(dto),
    };
  });
}
