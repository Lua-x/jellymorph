import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetMockServer, server, TEST_SERVER_URL } from '@/mocks/node';
import { createApi } from './client';
import { fetchSeriesStartEpisode } from './items';

const list = (items: object[]) =>
  HttpResponse.json({ Items: items, TotalRecordCount: items.length });
const episode = (id: string, season: number) => ({
  Id: id,
  Name: id,
  Type: 'Episode',
  SeriesId: 'series',
  SeasonId: `season-${String(season)}`,
  ParentIndexNumber: season,
  IndexNumber: 1,
});

/** Jellyfin's order: the specials (season 0) first. */
function serveSeasons(seasons: Record<number, object[]>) {
  const numbers = Object.keys(seasons).map(Number);
  server.use(
    http.get('*/Shows/NextUp', () => list([])),
    http.get('*/Shows/series/Seasons', () =>
      list(
        numbers.map((n) => ({
          Id: `season-${String(n)}`,
          Name: `Season ${String(n)}`,
          Type: 'Season',
          IndexNumber: n,
        })),
      ),
    ),
    http.get('*/Shows/series/Episodes', ({ request }) => {
      const { searchParams } = new URL(request.url);
      // Episodes without a file come along unless they are ruled out.
      expect(searchParams.get('isMissing')).toBe('false');
      const seasonId = searchParams.get('seasonId');
      return list(
        numbers
          .filter((n) => seasonId === null || seasonId === `season-${String(n)}`)
          .flatMap((n) => seasons[n] ?? []),
      );
    }),
  );
}

describe('the first episode of a series', () => {
  beforeEach(() => {
    resetMockServer();
  });
  const start = async () =>
    (await fetchSeriesStartEpisode(createApi(TEST_SERVER_URL, 'token'), 'series'))?.id;

  it('is not a special, even one listed inside the first season', async () => {
    serveSeasons({ 0: [episode('special', 0)], 1: [episode('pilot', 0), episode('first', 1)] });
    expect(await start()).toBe('first');
  });

  it('skips seasons without files and starts at a later one', async () => {
    serveSeasons({ 0: [episode('special', 0)], 1: [], 2: [episode('second season', 2)] });
    expect(await start()).toBe('second season');
  });

  it('is a special when there is nothing else', async () => {
    serveSeasons({ 0: [episode('special', 0)] });
    expect(await start()).toBe('special');
  });
});
