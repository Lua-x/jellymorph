import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import { describe, expect, it } from 'vitest';
import { pictureFormats, soundFormats } from './formats';

const video = (stream: MediaStream): MediaStream[] => [{ Type: 'Video', ...stream }];
const audio = (...streams: MediaStream[]): MediaStream[] =>
  streams.map((stream) => ({ Type: 'Audio', ...stream }));

describe('pictureFormats', () => {
  it('names the resolution by width or height, so cropped and 4:3 pictures count too', () => {
    const size = (Width: number, Height: number) => pictureFormats(video({ Width, Height }));
    expect(size(3840, 2160)).toEqual(['4K']);
    expect(size(3840, 1600)).toEqual(['4K']);
    expect(size(2880, 2160)).toEqual(['4K']);
    expect(size(1920, 800)).toEqual(['1080p']);
    expect(size(1440, 1080)).toEqual(['1080p']);
    expect(size(1280, 720)).toEqual(['720p']);
    expect(size(720, 576)).toEqual([]);
  });

  it.each([
    ['SDR', []],
    ['HDR10', ['HDR10']],
    ['HDR10Plus', ['HDR10+']],
    ['HLG', ['HLG']],
    ['DOVI', ['Dolby Vision']],
    ['DOVIWithHDR10', ['Dolby Vision']],
    ['DOVIWithEL', ['Dolby Vision']],
    ['DOVIWithELHDR10Plus', ['Dolby Vision', 'HDR10+']],
  ] as const)('names the dynamic range %s', (VideoRangeType, expected) => {
    expect(pictureFormats(video({ VideoRangeType }))).toEqual(expected);
  });

  it('falls back to HDR for kinds it does not know', () => {
    expect(pictureFormats(video({ VideoRangeType: 'DOVIInvalid', VideoRange: 'HDR' }))).toEqual([
      'HDR',
    ]);
    expect(pictureFormats(video({ VideoRangeType: 'DOVIInvalid', VideoRange: 'SDR' }))).toEqual([]);
    expect(pictureFormats([])).toEqual([]);
  });
});

describe('soundFormats', () => {
  it('names the spatial format of any track', () => {
    expect(
      soundFormats(
        audio({ Channels: 6, AudioSpatialFormat: 'None' }, { AudioSpatialFormat: 'DolbyAtmos' }),
      ),
    ).toEqual(['Dolby Atmos']);
    expect(soundFormats(audio({ Channels: 8, AudioSpatialFormat: 'DTSX' }))).toEqual(['DTS:X']);
  });

  it('otherwise counts the channels of the best track', () => {
    expect(soundFormats(audio({ Channels: 2 }, { Channels: 8 }))).toEqual(['7.1']);
    expect(soundFormats(audio({ Channels: 6 }, { Channels: 2 }))).toEqual(['5.1']);
    expect(soundFormats(audio({ Channels: 2 }))).toEqual([]);
    expect(soundFormats([])).toEqual([]);
  });
});
