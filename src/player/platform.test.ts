import { describe, expect, it, vi } from 'vitest';
import { toMediaItem } from '@/domain/map';
import { fakeNativePlayer, flushNative } from '@/test/native-player';
import { clearMediaSession, setMediaSession, type MediaSessionHandlers } from './platform';

const native = vi.hoisted((): { player: unknown } => ({ player: null }));
vi.mock('./desktop', () => ({
  isDesktopApp: true,
  connectNativePlayer: () => Promise.resolve(native.player),
}));

const mpv = fakeNativePlayer();
native.player = mpv.player;

const episode = toMediaItem(
  {
    Id: 'ep1',
    Name: 'Die Rückkehr',
    Type: 'Episode',
    SeriesId: 'series1',
    SeriesName: 'Nordlicht',
    ImageTags: { Primary: 'p1' },
  },
  (id, type, tag) => `http://server/Items/${id}/Images/${type}?tag=${tag}`,
);

function handlers(next: boolean): MediaSessionHandlers {
  return {
    play: vi.fn(),
    pause: vi.fn(),
    seekBy: vi.fn(),
    seekTo: vi.fn(),
    stop: vi.fn(),
    next: next ? vi.fn() : null,
  };
}

describe('the desktop app’s system media controls', () => {
  it('show the title and pass their actions to the player', async () => {
    const player = handlers(true);
    setMediaSession(episode, player);
    await flushNative();
    expect(mpv.sent('setMediaInfo').at(-1)).toEqual([
      'Die Rückkehr',
      'Nordlicht',
      'http://server/Items/ep1/Images/Primary?tag=p1&maxWidth=256&quality=85',
      true,
    ]);
    for (const action of ['play', 'pause', 'stop', 'next', 'unknown']) mpv.mediaAction(action);
    expect(player.play).toHaveBeenCalledOnce();
    expect(player.pause).toHaveBeenCalledOnce();
    expect(player.stop).toHaveBeenCalledOnce();
    expect(player.next).toHaveBeenCalledOnce();
  });

  it('end with the playback', async () => {
    const player = handlers(false);
    setMediaSession(episode, player);
    clearMediaSession();
    await flushNative();
    expect(mpv.sent('setMediaInfo').slice(-2)).toEqual([
      ['Die Rückkehr', 'Nordlicht', expect.any(String), false],
      ['', '', '', false],
    ]);
    mpv.mediaAction('pause');
    expect(player.pause).not.toHaveBeenCalled();
  });
});
