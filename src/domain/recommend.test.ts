import { describe, expect, it } from 'vitest';
import { recommend, type Recommendations, type TasteTitle } from './recommend';

const NOW = Date.parse('2026-12-31T20:00:00Z');
const DAY = '2026-12-31';

type Change = Partial<Omit<TasteTitle, 'userData'>> & Partial<TasteTitle['userData']>;

function title(name: string, genre: string, change: Change = {}): TasteTitle {
  const { played = false, favorite = false, liked = null, ...rest } = change;
  return {
    id: name,
    name,
    year: 2010,
    genres: [genre],
    tags: [],
    studios: [],
    collection: null,
    officialRating: null,
    communityRating: 7,
    watched: 0,
    lastPlayed: null,
    userData: { played, favorite, liked, progress: null, positionTicks: 0, unplayedCount: null },
    ...rest,
  };
}

const NAMES = ['Anker', 'Birke', 'Chor', 'Distel', 'Echo', 'Fackel', 'Ginster', 'Hafen'];

/** Eight films each about space, cowboys and weddings; `changes` by title. */
function library(changes: Record<string, Change> = {}): TasteTitle[] {
  return ['Weltraum', 'Western', 'Hochzeit'].flatMap((genre) =>
    NAMES.map((name) => title(`${genre} ${name}`, genre, changes[`${genre} ${name}`])),
  );
}

const everything = ({ forYou, because, discover }: Recommendations) => [
  ...forYou,
  ...because.flatMap(({ ids }) => ids),
  ...discover,
];
const seen = { played: true, lastPlayed: '2026-12-30T20:00:00Z' };

describe('recommend', () => {
  it('only offers something to discover while nothing is known about the user', () => {
    const { forYou, because, discover } = recommend(library(), DAY, NOW);
    expect(forYou).toEqual([]);
    expect(because).toEqual([]);
    expect(discover).toHaveLength(20);
  });

  it('starts from what was watched and puts similar titles first', () => {
    const result = recommend(library({ 'Western Echo': seen }), DAY, NOW);
    expect(result.because).toHaveLength(1);
    expect(result.because[0]?.title.name).toBe('Western Echo');
    expect(result.because[0]?.ids.every((id) => id.startsWith('Western'))).toBe(true);
    expect(result.forYou[0]).toMatch(/^Western/);
    expect(everything(result)).not.toContain('Western Echo');
  });

  it('takes the title watched last as the first reason, before liked and older ones', () => {
    const changes = {
      'Western Echo': seen,
      'Hochzeit Chor': { liked: true, played: true, lastPlayed: '2026-12-01T20:00:00Z' },
    };
    for (const day of [DAY, '2027-01-01', '2027-01-02', '2027-01-03']) {
      const { because } = recommend(library(changes), day, NOW);
      expect(because.map(({ title }) => title.name)).toEqual(['Western Echo', 'Hochzeit Chor']);
    }
  });

  it('shows every title in one row only', () => {
    const ids = everything(
      recommend(library({ 'Western Echo': seen, 'Hochzeit Chor': { liked: true } }), DAY, NOW),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('never recommends a title with a thumbs down, nor its closest relatives', () => {
    const rated = library({ 'Weltraum Anker': { liked: false }, 'Western Echo': seen });
    expect(
      everything(recommend(rated, DAY, NOW)).filter((id) => id.startsWith('Weltraum')),
    ).toEqual([]);
    // Liking a relative brings the others back, but not the disliked title itself.
    const both = library({ 'Weltraum Anker': { liked: false }, 'Weltraum Birke': { liked: true } });
    const again = everything(recommend(both, DAY, NOW));
    expect(again).toContain('Weltraum Chor');
    expect(again).not.toContain('Weltraum Anker');
  });

  it('takes a favorite nobody has watched yet as taste, but not as "watched"', () => {
    const { forYou, because } = recommend(
      library({ 'Hochzeit Hafen': { favorite: true } }),
      DAY,
      NOW,
    );
    expect(forYou[0]).toMatch(/^Hochzeit/);
    expect(because).toEqual([]);
  });

  it('offers the next part of a film series, not the ones after it', () => {
    const parts: [string, number][] = [
      ['Kaltfront', 2010],
      ['Kaltfront 2', 2012],
      ['Kaltfront: Endspiel', 2014],
    ];
    const ids = everything(
      recommend(
        [
          ...library(),
          ...parts.map(([name, year], index) =>
            title(name, 'Western', { year, ...(index === 0 ? seen : {}) }),
          ),
        ],
        DAY,
        NOW,
      ),
    );
    expect(ids).toContain('Kaltfront 2');
    expect(ids).not.toContain('Kaltfront: Endspiel');
  });

  it('keeps films for children and films for adults apart', () => {
    const { because } = recommend(
      [
        title('Pfotenpost', 'Abenteuer', { ...seen, officialRating: 'FSK-0' }),
        ...NAMES.map((name) => title(`Kind ${name}`, 'Abenteuer', { officialRating: 'FSK-6' })),
        ...NAMES.map((name) =>
          title(`Erwachsen ${name}`, 'Abenteuer', { officialRating: 'DE-18' }),
        ),
        ...library(),
      ],
      DAY,
      NOW,
    );
    expect(because[0]?.ids.every((id) => id.startsWith('Kind'))).toBe(true);
  });

  it('never puts pornographic titles on the home page', () => {
    const ids = everything(
      recommend(
        [
          ...library(),
          title('Rot', 'Western', { officialRating: 'XXX' }),
          title('Blau', 'Western', { tags: ['Hentai'] }),
        ],
        DAY,
        NOW,
      ),
    );
    expect(ids).toHaveLength(20);
    expect(ids).not.toContain('Rot');
    expect(ids).not.toContain('Blau');
  });

  it('stays the same all day and changes with the day', () => {
    const titles = library({ 'Western Echo': seen });
    expect(recommend(titles, DAY, NOW)).toEqual(recommend([...titles], DAY, NOW));
    expect(recommend(titles, '2027-01-01', NOW).discover).not.toEqual(
      recommend(titles, DAY, NOW).discover,
    );
  });

  it('offers something to watch again where everything has been watched', () => {
    const watched = library().map((entry) => ({
      ...entry,
      userData: { ...entry.userData, played: true },
    }));
    const { forYou, discover } = recommend(watched, DAY, NOW);
    expect(forYou).toEqual([]);
    expect(discover).toHaveLength(20);
  });
});
