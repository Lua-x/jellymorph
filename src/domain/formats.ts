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
  ['1080p', 1800, 1000],
  ['720p', 1200, 700],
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
