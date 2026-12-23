import { describe, expect, it, vi } from 'vitest';
import { fakeNativePlayer, flushNative } from '@/test/native-player';
import { createMpvEngine } from './engines/mpv';
import { MpvMedia } from './mpv-media';

const EVENTS = [
  'loadedmetadata',
  'durationchange',
  'timeupdate',
  'play',
  'playing',
  'waiting',
  'pause',
  'seeking',
  'seeked',
  'ended',
  'volumechange',
  'error',
];

async function loaded(trackList: unknown[] = []) {
  const mpv = fakeNativePlayer();
  const media = new MpvMedia(Promise.resolve(mpv.player));
  const events: string[] = [];
  for (const type of EVENTS) {
    media.addEventListener(type, () => {
      events.push(type);
    });
  }
  await flushNative();
  media.load('http://server/stream', 12);
  await flushNative();
  mpv.event('file-loaded', { duration: 60, trackList });
  events.length = 0;
  return { mpv, media, events };
}

describe('MpvMedia', () => {
  it('ignores mpv until it loads, then opens the stream paused at the start', async () => {
    const mpv = fakeNativePlayer();
    const media = new MpvMedia(Promise.resolve(mpv.player));
    const events: string[] = [];
    media.addEventListener('timeupdate', () => events.push('timeupdate'));
    media.addEventListener('loadedmetadata', () => events.push('loadedmetadata'));
    await flushNative();
    mpv.property('time-pos', 99);
    expect(events).toEqual([]);

    media.load('http://server/stream', 12);
    await flushNative();
    expect(mpv.sent('load')).toEqual([['http://server/stream', 12]]);
    expect(media.currentTime).toBe(12);
    expect(media.paused).toBe(true);
    mpv.event('file-loaded', { duration: 60, trackList: [] });
    expect(events).toEqual(['loadedmetadata']);
    expect(media.duration).toBe(60);

    media.dispose();
    await flushNative();
    expect(mpv.listenerCount()).toBe(0);
  });

  it('fires play, playing, waiting and pause like a video element', async () => {
    const { mpv, media, events } = await loaded();
    await media.play();
    expect(media.paused).toBe(false);
    mpv.property('pause', false);
    mpv.property('paused-for-cache', true);
    mpv.property('paused-for-cache', false);
    media.pause();
    mpv.property('pause', true);
    await flushNative();
    expect(events).toEqual(['play', 'playing', 'waiting', 'playing', 'pause']);
    expect(mpv.sent('setPaused')).toEqual([[false], [true]]);
  });

  it('keeps the seek target until mpv has arrived there', async () => {
    const { mpv, media, events } = await loaded();
    media.currentTime = 30;
    mpv.property('time-pos', 12.5);
    expect(media.currentTime).toBe(30);
    mpv.event('playback-restart');
    mpv.property('time-pos', 30.25);
    await flushNative();
    expect(media.currentTime).toBe(30.25);
    expect(events).toEqual(['seeking', 'seeked', 'timeupdate']);
    expect(mpv.sent('seek')).toEqual([[30]]);
  });

  it('ends paused, so the end is not taken for a pause by the user', async () => {
    const { mpv, media, events } = await loaded();
    await media.play();
    events.length = 0;
    mpv.property('eof-reached', true);
    mpv.property('pause', true);
    expect(events).toEqual(['pause', 'ended']);
    expect(media.ended).toBe(true);
    media.currentTime = 0;
    expect(media.ended).toBe(false);
  });

  it("maps the volume to mpv's 0–100 and ignores mpv's echo", async () => {
    const { mpv, media, events } = await loaded();
    media.volume = 0.5;
    await flushNative();
    expect(mpv.sent('setVolume')).toEqual([[50]]);
    mpv.property('volume', 50.000000000000014);
    mpv.property('volume', 80);
    expect(media.volume).toBe(0.8);
    expect(events).toEqual(['volumechange', 'volumechange']);
  });

  it("chooses the file's tracks by FFmpeg's index and loads a subtitle file only once", async () => {
    const url = 'http://server/Videos/1/1/Subtitles/7/0/Stream.srt?ApiKey=t';
    const { mpv, media } = await loaded([
      { id: 1, type: 'video', 'ff-index': 0 },
      { id: 1, type: 'audio', 'ff-index': 1 },
      { id: 2, type: 'audio', 'ff-index': 2 },
      { id: 1, type: 'sub', 'ff-index': 3 },
    ]);
    expect(media.selectAudio(2)).toBe(true);
    expect(media.selectAudio(9)).toBe(false);
    media.selectSubtitle({ index: 3, url: null, label: 'English', language: 'eng' });
    media.selectSubtitle({ index: 7, url, label: 'Deutsch', language: 'ger' });
    await flushNative();
    expect(mpv.sent('setAudioTrack')).toEqual([[2]]);
    expect(mpv.sent('addSubtitle')).toEqual([[url, 'Deutsch', 'ger']]);

    mpv.property('track-list', [
      { id: 1, type: 'sub', 'ff-index': 3 },
      { id: 2, type: 'sub', 'ff-index': 0, external: true, 'external-filename': url },
    ]);
    media.selectSubtitle({ index: 7, url, label: 'Deutsch', language: 'ger' });
    media.selectSubtitle(null);
    await flushNative();
    expect(mpv.sent('addSubtitle')).toHaveLength(1);
    expect(mpv.sent('setSubtitleTrack')).toEqual([[1], [2], [0]]);
  });
});

describe('createMpvEngine', () => {
  it("rejects a stream mpv cannot open and reports later failures with mpv's reason", async () => {
    const mpv = fakeNativePlayer();
    const media = new MpvMedia(Promise.resolve(mpv.player));
    const onFailure = vi.fn();
    const broken = createMpvEngine(media, onFailure);
    const first = broken.load('http://server/broken', 0);
    await flushNative();
    mpv.event('end-file', { reason: 'error', code: -17, error: 'unrecognized file format' });
    await expect(first).rejects.toMatchObject({ failure: 'format' });
    broken.destroy();

    // The controller takes a new engine for every stream.
    const engine = createMpvEngine(media, onFailure);
    const second = engine.load('http://server/stream', 5);
    await flushNative();
    mpv.event('file-loaded', { duration: 60, trackList: [] });
    await second;
    mpv.event('end-file', { reason: 'error', code: -13, error: 'loading failed' });
    expect(onFailure).toHaveBeenCalledOnce();
    expect(onFailure).toHaveBeenCalledWith('network', 'loading failed');

    engine.destroy();
    await flushNative();
    expect(mpv.sent('stop')).toHaveLength(2);
  });
});
