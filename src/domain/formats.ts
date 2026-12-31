/**
 * What a file offers in picture and sound as short labels ("4K", "Dolby Vision", "Dolby Atmos"),
 * read from the streams Jellyfin probed. They are proper names, the same in every language.
 */
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import type { VideoRangeType } from '@jellyfin/sdk/lib/generated-client/models/video-range-type';

/** Label, smallest width, smallest height: one is enough (wide films are low, 4:3 ones narrow). */
const RESOLUTIONS: readonly (readonly [string, number, number])[] = [
  ['8K', 7000, 4000],
  ['4K', 3200, 2000],
  ['HD', 1800, 1000],
  // Everything below 1080p; a picture without a known size gets no label.
  ['SD', 1, 1],
];

/** Dolby Vision with an HDR10 or HLG fallback in the same file only names the better one. */
const RANGES: Partial<Record<VideoRangeType, readonly string[]>> = {
  HDR10: ['HDR10'],
  HDR10Plus: ['HDR10+'],
  HLG: ['HLG'],
  DOVI: ['Dolby Vision'],
  DOVIWithHDR10: ['Dolby Vision'],
  DOVIWithHLG: ['Dolby Vision'],
  DOVIWithSDR: ['Dolby Vision'],
  DOVIWithEL: ['Dolby Vision'],
  DOVIWithHDR10Plus: ['Dolby Vision', 'HDR10+'],
  DOVIWithELHDR10Plus: ['Dolby Vision', 'HDR10+'],
};

/**
 * Every label there can be, in the one order they always show, on the pages and in the settings:
 * picture before sound, and the best of each first.
 */
export const FORMATS: readonly string[] = [
  ...RESOLUTIONS.map(([label]) => label),
  'Dolby Vision',
  'HDR10+',
  'HDR10',
  'HLG',
  'HDR',
  'Dolby Atmos',
  'DTS:X',
  '7.1',
  '6.1',
  '5.1',
];

/** The administrator's picture for a label. */
export interface FormatLogo {
  /** The whole file as a data URL. */
  src: string;
  /** Width divided by height. */
  ratio: number;
}

/** Logos by label; labels without one stay text. */
export type FormatLogos = Readonly<Record<string, FormatLogo | undefined>>;

const nameKey = (name: string) =>
  name
    .toLowerCase()
    .replaceAll('+', 'plus')
    .replace(/[^a-z0-9]/g, '');

/** The label a file is meant for, by its name: "dolby-vision.svg", "HDR10+.png". */
export function formatOfFile(fileName: string): string | null {
  const key = nameKey(fileName.replace(/\.[^.]*$/, ''));
  return FORMATS.find((format) => nameKey(format) === key) ?? null;
}

const LOGO_SOURCE = /^data:image\/(svg\+xml|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** From the JSON text kept in DisplayPreferences; whatever is no logo is left out. */
export function logosFromJson(text: string | null | undefined): FormatLogos {
  const logos: Record<string, FormatLogo> = {};
  let stored: unknown = null;
  try {
    stored = JSON.parse(text ?? 'null');
  } catch {
    // Broken text counts as "nothing set", like the arrangement.
  }
  if (typeof stored !== 'object' || stored === null) return logos;
  for (const format of FORMATS) {
    const logo = (stored as Record<string, Partial<FormatLogo> | null | undefined>)[format];
    if (typeof logo?.src !== 'string' || !LOGO_SOURCE.test(logo.src)) continue;
    if (typeof logo.ratio !== 'number' || !(logo.ratio > 0)) continue;
    logos[format] = { src: logo.src, ratio: logo.ratio };
  }
  return logos;
}

/** Resolution and dynamic range. */
export function pictureFormats(streams: readonly MediaStream[]): string[] {
  const video = streams.find((stream) => stream.Type === 'Video');
  if (!video) return [];
  const size = RESOLUTIONS.find(
    ([, width, height]) => (video.Width ?? 0) >= width || (video.Height ?? 0) >= height,
  );
  // Unknown kinds, such as a broken Dolby Vision header, still say whether the picture is HDR.
  const range = RANGES[video.VideoRangeType ?? 'Unknown'] ?? [];
  const fallback = range.length === 0 && video.VideoRange === 'HDR' ? ['HDR'] : range;
  return [...(size ? [size[0]] : []), ...fallback];
}

/** The best sound of all tracks: a spatial format, otherwise the number of channels. */
export function soundFormats(streams: readonly MediaStream[]): string[] {
  const audio = streams.filter((stream) => stream.Type === 'Audio');
  const spatial = [
    ...(audio.some((stream) => stream.AudioSpatialFormat === 'DolbyAtmos') ? ['Dolby Atmos'] : []),
    ...(audio.some((stream) => stream.AudioSpatialFormat === 'DTSX') ? ['DTS:X'] : []),
  ];
  if (spatial.length > 0) return spatial;
  const channels = Math.max(0, ...audio.map((stream) => stream.Channels ?? 0));
  if (channels >= 8) return ['7.1'];
  if (channels === 7) return ['6.1'];
  return channels === 6 ? ['5.1'] : [];
}

/** What a file offers, in the order of FORMATS. */
export function formatsOf(streams: readonly MediaStream[]): string[] {
  const found = [...pictureFormats(streams), ...soundFormats(streams)];
  return FORMATS.filter((format) => found.includes(format));
}
