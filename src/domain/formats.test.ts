import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import { describe, expect, it } from 'vitest';
import {
  FORMATS,
  formatOfFile,
  formatsOf,
  logosFromJson,
  pictureFormats,
  soundFormats,
} from './formats';

const video = (stream: MediaStream): MediaStream[] => [{ Type: 'Video', ...stream }];
const audio = (...streams: MediaStream[]): MediaStream[] =>
  streams.map((stream) => ({ Type: 'Audio', ...stream }));

describe('pictureFormats', () => {
  it('names the resolution by width or height, so cropped and 4:3 pictures count too', () => {
    const size = (Width: number, Height: number) => pictureFormats(video({ Width, Height }));
    expect(size(3840, 2160)).toEqual(['4K']);
    expect(size(3840, 1600)).toEqual(['4K']);
    expect(size(2880, 2160)).toEqual(['4K']);
    expect(size(1920, 800)).toEqual(['HD']);
    expect(size(1440, 1080)).toEqual(['HD']);
    expect(size(1280, 720)).toEqual(['SD']);
    expect(size(720, 576)).toEqual(['SD']);
    expect(size(0, 0)).toEqual([]);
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

describe('formatsOf', () => {
  it('always shows the labels in the same order: picture before sound, the best first', () => {
    expect(
      formatsOf([
        ...audio({ Channels: 8 }, { AudioSpatialFormat: 'DolbyAtmos' }),
        ...video({ Width: 3840, VideoRangeType: 'DOVIWithELHDR10Plus' }),
      ]),
    ).toEqual(['4K', 'Dolby Vision', 'HDR10+', 'Dolby Atmos']);
    expect(FORMATS.join(' ')).toBe(
      '8K 4K HD SD Dolby Vision HDR10+ HDR10 HLG HDR Dolby Atmos DTS:X 7.1 6.1 5.1',
    );
  });
});

describe('formatOfFile', () => {
  it.each([
    ['dolby-vision.svg', 'Dolby Vision'],
    ['Dolby Atmos.PNG', 'Dolby Atmos'],
    ['dts-x.svg', 'DTS:X'],
    ['hdr10plus.svg', 'HDR10+'],
    ['HDR10+.svg', 'HDR10+'],
    ['hdr10.svg', 'HDR10'],
    ['4k.webp', '4K'],
    ['hd.svg', 'HD'],
    ['hdr.svg', 'HDR'],
    ['7.1.svg', '7.1'],
    ['holiday.png', null],
    ['.svg', null],
  ])('%s is for %s', (file, format) => {
    expect(formatOfFile(file)).toBe(format);
  });

  it('tells every label apart', () => {
    expect(FORMATS.map((format) => formatOfFile(`${format}.svg`))).toEqual(FORMATS);
  });
});

describe('logosFromJson', () => {
  const logo = { src: 'data:image/svg+xml;base64,PHN2Zy8+', ratio: 6.7 };

  it('reads what was stored', () => {
    expect(logosFromJson(JSON.stringify({ 'Dolby Vision': logo }))).toEqual({
      'Dolby Vision': logo,
    });
  });

  it('leaves out whatever is no logo', () => {
    const stored = {
      'Dolby Vision': { ...logo, src: 'https://example.org/logo.svg' },
      'Dolby Atmos': { ...logo, src: 'data:text/html;base64,PGI+' },
      HDR10: { ...logo, ratio: 0 },
      HLG: { src: logo.src },
      '4K': null,
      Unknown: logo,
    };
    expect(logosFromJson(JSON.stringify(stored))).toEqual({});
    expect(logosFromJson('{broken')).toEqual({});
    expect(logosFromJson('null')).toEqual({});
    expect(logosFromJson(undefined)).toEqual({});
  });
});
