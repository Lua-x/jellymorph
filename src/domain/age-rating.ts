/**
 * The colors of the official age labels. Jellyfin stores a rating the way the country chosen for
 * the metadata writes it, with that country in front ("FSK-12", "GB-15", "BR-14"); only American
 * ones go without ("PG-13"). Other sources leave the country out ("16"): then the server's counts.
 */

/** Usable as a style. */
export interface AgeLabel {
  background: string;
  color: string;
}

const WHITE = '#ffffff';
const BLACK = '#000000';

/**
 * By country, then by the rating without signs and spaces ("MA 15+" is MA15). Missing countries
 * have labels in black and white (the USA, the Netherlands) or none we could verify.
 */
export const AGE_LABELS: Partial<Record<string, Partial<Record<string, string>>>> = {
  // FSK, "Gestaltung und technische Spezifikationen", 2022. The USK uses the same colors.
  DE: { 0: WHITE, 6: '#fee800', 12: '#23b14d', 16: '#00a4e1', 18: '#ed1b24' },
  // The symbols of the BBFC since 2019.
  GB: {
    U: '#0ac700',
    PG: '#fbad00',
    12: '#ff7d13',
    '12A': '#ff7d13',
    15: '#fb4f93',
    18: '#dc0a0a',
    R18: '#006ed2',
  },
  // Signalétique jeunesse: a white disc at every age, no sign for everybody's films.
  FR: { 10: WHITE, 12: WHITE, 16: WHITE, 18: WHITE },
  // ICAA, resolution of 16 February 2010, annex II.
  ES: {
    A: '#009e49',
    AI: '#009e49',
    APTA: '#009e49',
    TP: '#009e49',
    7: '#008ed6',
    '7I': '#008ed6',
    12: '#e23d28',
    16: '#002b7f',
    18: '#e8112d',
    X: '#a8007a',
  },
  // Ministero della Cultura, "Loghi e icone di classificazione", 2025.
  IT: { T: WHITE, 6: '#14a558', 10: '#176c8b', 14: '#e95227', 18: '#e21e32' },
  // Canadian Home Video Rating System, 2014.
  CA: { G: '#249f8c', PG: '#01a5d5', '14A': '#f7dd3c', '18A': '#f1983d', R: '#ed1b2f' },
  // Classification (Markings for Films and Computer Games) Determination 2007, schedule 1.
  AU: { G: '#33a02c', PG: '#ffff00', M: '#00a0c6', MA15: '#ff0000', R18: BLACK, X18: BLACK },
  // ClassInd, "Guia prático de audiovisual", 2021.
  BR: {
    L: '#00a651',
    AL: '#00a651',
    10: '#0095da',
    12: '#fbc115',
    14: '#f58220',
    16: '#ec1d25',
    18: BLACK,
  },
};

/** Black or white, whichever reads better: at least 4.5:1 on every color. */
function textOn(background: string): string {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(
    (at) => (parseInt(background.slice(at, at + 2), 16) / 255) ** 2.2,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? BLACK : WHITE;
}

/** "MA 15+" → MA15, "7/i" → 7, and without the "ab", "VM" or "A" before an age. */
const nameOf = (rating: string) =>
  rating.replace(/\/.*|[^A-Z0-9]/g, '').replace(/^(?:AB|VM|A)(?=\d)/, '');

function colorOf(rating: string, serverCountry: string): string | undefined {
  const [, german] = /[FU]SK(.+)$/.exec(rating) ?? [];
  if (german) return AGE_LABELS.DE?.[nameOf(german)];
  const [, country = '', name = ''] = /^([A-Z]{2})[-:](.+)$/.exec(rating) ?? [];
  const labels = AGE_LABELS[country === 'UK' ? 'GB' : country];
  return labels ? labels[nameOf(name)] : AGE_LABELS[serverCountry]?.[nameOf(rating)];
}

/** The colors of a rating's label; undefined when it has none of its own. */
export function ageLabel(rating: string, serverCountry = ''): AgeLabel | undefined {
  const background = colorOf(rating.toUpperCase(), serverCountry.toUpperCase());
  return background ? { background, color: textOn(background) } : undefined;
}
