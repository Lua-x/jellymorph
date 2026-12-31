/**
 * Recommendations (phase 23), computed on the device from what the user watched and rated: no
 * other service, no other user. Titles are compared by genres, tags, studios, decade and film
 * series; whatever is rare in the library says more than what every other title has.
 */
import { dailyRandom } from './daily';
import type { UserItemData } from './types';

/** What recommendations need to know about a title. */
export interface TasteTitle {
  id: string;
  name: string;
  year: number | null;
  genres: readonly string[];
  tags: readonly string[];
  studios: readonly string[];
  /** TMDB's id of the film series it belongs to, where the server knows it. */
  collection: string | null;
  officialRating: string | null;
  communityRating: number | null;
  /** How much of a series the user has watched, 0 to 1 (films: `userData.played`). */
  watched: number;
  /** ISO time; null when never watched or unknown. */
  lastPlayed: string | null;
  userData: UserItemData;
}

export interface Because {
  title: TasteTitle;
  ids: string[];
}

export interface Recommendations {
  /** The best matches, varied; empty until something was watched or liked. */
  forYou: string[];
  /** Titles like the one watched last, and like another one the user watched or liked. */
  because: Because[];
  /** The rest that is unwatched: other titles every day, better rated ones more often. */
  discover: string[];
}

const ROW = 20;
/** Fewer titles than this are not worth a row. */
const ROW_MIN = 5;
const BECAUSE_ROWS = 2;
const BECAUSE_MAX = 12;
/** So many of the strongest opinions are compared title by title; all of them form the taste. */
const SEEDS = 100;
/** Closer than this to a title with a thumbs down, and to no liked one: left out as well. */
const TOO_CLOSE = 0.25;
const HALF_LIFE_DAYS = 120;

const EXPLICIT_RATING = /^(x{1,3}|rx.*|ao|hentai)$/i;
const EXPLICIT_WORDS = new Set(['hentai', 'pornography', 'softcore']);

/** Pornographic titles are never put on the home page unasked. */
export function isExplicit({
  officialRating,
  genres,
  tags = [],
}: Pick<TasteTitle, 'officialRating' | 'genres'> & Partial<Pick<TasteTitle, 'tags'>>): boolean {
  return (
    EXPLICIT_RATING.test(officialRating ?? '') ||
    [...genres, ...tags].some((word) => EXPLICIT_WORDS.has(word.toLowerCase()))
  );
}

const AGES: Partial<Record<string, number>> = { G: 0, Y: 0, PG: 8, R: 17, MA: 17 };

/** The age behind "FSK-16", "PG-13" or "TV-MA"; null when there is none. */
function ageOf(rating: string | null): number | null {
  const number = /\d+/.exec(rating ?? '');
  return number ? Number(number[0]) : (AGES[(rating ?? '').replace(/^TV-/, '')] ?? null);
}

/**
 * The film series of every title. Many servers know it only for some films (or give a film its own
 * id there), so the same beginning counts too: "Avengers: Endgame", "Scream 4", "Harry Potter und …".
 */
const PART =
  /:| \(| [-–] | (?:und|and) (?:der|die|das|the) | (?:(?:teil|part|vol|volume|kapitel|chapter)\.? )?\d| (?:i{1,3}|iv|vi{0,3})$/;

function seriesOf(titles: readonly TasteTitle[]): Map<string, string> {
  const beginning = ({ id, name }: TasteTitle) =>
    name
      .toLowerCase()
      .split(PART)
      .map((part) => part.trim())
      .find(Boolean) ?? id;
  const known = new Map<string, string>();
  for (const title of titles) if (title.collection) known.set(beginning(title), title.collection);
  return new Map(
    titles.map((title) => {
      const start = beginning(title);
      return [title.id, title.collection ?? known.get(start) ?? start];
    }),
  );
}

type Vector = Map<string, number>;

function features(title: TasteTitle, series: string): [token: string, weight: number][] {
  const decade = title.year === null ? [] : [Math.floor(title.year / 10)];
  return [
    ...title.genres.map((name): [string, number] => [`genre:${name.toLowerCase()}`, 2]),
    ...title.tags.map((name): [string, number] => [`tag:${name.toLowerCase()}`, 1]),
    ...title.studios.map((name): [string, number] => [`studio:${name.toLowerCase()}`, 0.5]),
    ...decade.map((value): [string, number] => [`decade:${String(value)}`, 0.5]),
    [`series:${series}`, 2],
  ];
}

/** TF-IDF: a unit vector per title, without features no other title shares. */
function vectorsOf(
  titles: readonly TasteTitle[],
  series: ReadonlyMap<string, string>,
): Map<string, Vector> {
  const all = titles.map((title) => new Map(features(title, series.get(title.id) ?? '')));
  const frequency = new Map<string, number>();
  for (const tokens of all)
    for (const token of tokens.keys()) frequency.set(token, (frequency.get(token) ?? 0) + 1);
  return new Map(
    all.map((tokens, index) => {
      const vector: Vector = new Map();
      let square = 0;
      for (const [token, weight] of tokens) {
        const count = frequency.get(token) ?? 0;
        const value = count < 2 ? 0 : weight * Math.log(titles.length / count);
        if (value <= 0) continue;
        vector.set(token, value);
        square += value * value;
      }
      const length = Math.sqrt(square) || 1;
      for (const [token, value] of vector) vector.set(token, value / length);
      return [titles[index]?.id ?? '', vector];
    }),
  );
}

interface Entry {
  title: TasteTitle;
  vector: Vector;
  age: number | null;
}

function similarity(a: Vector, b: Vector): number {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let sum = 0;
  for (const [token, value] of small) sum += value * (large.get(token) ?? 0);
  return sum;
}

/** How alike two titles are, 0 to 1. A film for children is not like one for adults. */
function likeness(a: Entry, b: Entry): number {
  const gap = a.age === null || b.age === null ? 0 : Math.abs(a.age - b.age);
  return similarity(a.vector, b.vector) * (1 - gap / 22);
}

function isWatched({ userData, watched }: TasteTitle): boolean {
  return userData.played || watched > 0;
}

/** What a title says about the user's taste: a rating counts most, long ago counts less. */
function opinion({ userData, watched, lastPlayed }: TasteTitle, now: number): number {
  if (userData.liked === false) return -1.5;
  if (userData.liked === true) return 2;
  const share = userData.played ? 1 : watched;
  const base = (share > 0 ? 0.4 + 0.6 * share : 0) + (userData.favorite ? 1 : 0);
  const days = lastPlayed ? Math.max(0, now - Date.parse(lastPlayed)) / 86_400_000 : HALF_LIFE_DAYS;
  return base * Math.max(0.35, 0.5 ** (days / HALF_LIFE_DAYS));
}

export function recommend(
  titles: readonly TasteTitle[],
  day: string,
  now: number = Date.now(),
): Recommendations {
  const series = seriesOf(titles);
  const vectors = vectorsOf(titles, series);
  const entries = titles.map((title) => ({
    title,
    series: series.get(title.id) ?? '',
    vector: vectors.get(title.id) ?? new Map<string, number>(),
    age: ageOf(title.officialRating),
    luck: dailyRandom(day + title.id)(),
  }));

  // The parts of one film series count together, so seven slashers do not drown everything else.
  const rated = entries
    .map((entry) => ({ ...entry, weight: opinion(entry.title, now) }))
    .filter(({ weight }) => weight !== 0);
  const parts = new Map<string, number>();
  for (const seed of rated) parts.set(seed.series, (parts.get(seed.series) ?? 0) + 1);
  const seeds = rated.map((seed) => ({
    ...seed,
    weight: seed.weight / Math.sqrt(parts.get(seed.series) ?? 1),
  }));
  const strongest = (sign: 1 | -1) =>
    seeds
      .filter(({ weight }) => weight * sign > 0)
      .sort((a, b) => (b.weight - a.weight) * sign)
      .slice(0, SEEDS);
  const liked = strongest(1);
  const disliked = strongest(-1);
  const closest = (to: typeof seeds, entry: Entry) =>
    Math.max(0, ...to.map((seed) => Math.min(1, Math.abs(seed.weight)) * likeness(seed, entry)));

  const taste: Vector = new Map();
  for (const seed of seeds)
    for (const [token, value] of seed.vector)
      taste.set(token, (taste.get(token) ?? 0) + seed.weight * value);
  const tasteLength = Math.hypot(...taste.values()) || 1;

  const wanted = entries.filter(
    ({ title }) => title.userData.liked !== false && !isExplicit(title),
  );
  // What was started is under "Continue watching" already.
  const open = wanted.filter(
    ({ title }) => !isWatched(title) && title.userData.positionTicks === 0,
  );
  // Of a film series only the next part: the earliest one that is still open.
  const next = new Map<string, Entry>();
  for (const entry of open) {
    const other = next.get(entry.series);
    if (!other || (entry.title.year ?? 9999) < (other.title.year ?? 9999))
      next.set(entry.series, entry);
  }
  const candidates = open
    .filter((entry) => next.get(entry.series) === entry)
    .map((entry) => {
      const near = closest(liked, entry);
      const match = similarity(taste, entry.vector) / tasteLength + near;
      const quality = ((entry.title.communityRating ?? 6) - 6) / 40;
      return { ...entry, near, score: match + quality + entry.luck * 0.05 };
    })
    .filter((entry) => closest(disliked, entry) <= Math.max(TOO_CLOSE, entry.near))
    .sort((a, b) => b.score - a.score);

  // A small library fills every row, just with shorter ones.
  const third = Math.ceil(candidates.length / 3);
  const shown = new Set<string>();
  const because: Because[] = [];
  // What was watched last is always the first reason. After that, other titles take their turn
  // every day, the liked and recent ones more often.
  const reasons = seeds
    .filter(({ title, weight }) => weight > 0 && !isExplicit(title))
    .filter(({ title }) => title.userData.liked === true || isWatched(title));
  const watchedAt = ({ title }: Entry) =>
    isWatched(title) && title.lastPlayed ? Date.parse(title.lastPlayed) : 0;
  const latest = Math.max(1, ...reasons.map(watchedAt));
  const starters = reasons
    .map((seed) => ({
      ...seed,
      turn: watchedAt(seed) === latest ? Infinity : seed.weight * (0.5 + seed.luck),
    }))
    .sort((a, b) => b.turn - a.turn);
  for (const seed of starters) {
    if (because.length === BECAUSE_ROWS) break;
    const like = candidates
      .filter(({ title }) => !shown.has(title.id))
      .map((entry) => ({ id: entry.title.id, close: likeness(seed, entry) }))
      .sort((a, b) => b.close - a.close)
      .filter(({ close }, _, [best]) => close > Math.max(0.12, 0.35 * (best?.close ?? 0)))
      .slice(0, Math.max(ROW_MIN, Math.min(BECAUSE_MAX, Math.ceil(third / 2))));
    if (like.length < ROW_MIN) continue;
    for (const { id } of like) shown.add(id);
    because.push({ title: seed.title, ids: like.map(({ id }) => id) });
  }

  // One after the other, each a bit different from the ones before it.
  const forYou: typeof candidates = [];
  const pool =
    liked.length > 0 ? candidates.filter(({ title }) => !shown.has(title.id)).slice(0, 150) : [];
  while (forYou.length < Math.min(ROW, third) && pool.length > 0) {
    let best = 0;
    let bestScore = -Infinity;
    pool.forEach((candidate, index) => {
      const same = Math.max(0, ...forYou.map((one) => similarity(one.vector, candidate.vector)));
      const score = candidate.score - 0.4 * same;
      if (score > bestScore) [best, bestScore] = [index, score];
    });
    forYou.push(...pool.splice(best, 1));
  }
  for (const { title } of forYou) shown.add(title.id);

  // A weighted draw without putting back (Efraimidis and Spirakis).
  const draw = (from: readonly (typeof entries)[number][]) =>
    from
      .map(({ title, luck }) => ({
        title,
        ticket: luck ** (36 / (title.communityRating ?? 6) ** 2),
      }))
      .sort((a, b) => b.ticket - a.ticket);
  const rest = draw(candidates.filter(({ title }) => !shown.has(title.id)));
  // Where hardly anything is left, something to watch again.
  const again = rest.length < ROW_MIN ? draw(wanted.filter(({ title }) => isWatched(title))) : [];

  return {
    forYou: forYou.map(({ title }) => title.id),
    because,
    discover: [...rest, ...again].slice(0, ROW).map(({ title }) => title.id),
  };
}
