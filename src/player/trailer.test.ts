import { expect, it, vi } from 'vitest';
import type { Api } from '@jellyfin/sdk/lib/api';
import { startTrailerPreview } from './trailer';

const load = vi.hoisted(() => ({ finish: vi.fn(), destroy: vi.fn() }));
vi.mock('@/api/items', () => ({ fetchLocalTrailerId: () => Promise.resolve('trailer') }));
vi.mock('./capabilities', () => ({ getCapabilities: () => Promise.resolve({}) }));
vi.mock('./device-profile', () => ({ buildDeviceProfile: () => ({}) }));
vi.mock('./playback-info', () => ({
  requestPlayback: () => Promise.resolve({ protocol: 'file', method: 'directPlay', url: 'x' }),
}));
vi.mock('./engines', () => ({
  createEngine: () =>
    Promise.resolve({
      load: () =>
        new Promise<void>((resolve) => {
          load.finish.mockImplementation(resolve);
        }),
      destroy: load.destroy,
    }),
}));

it('does not start a trailer that was cancelled while it loaded', async () => {
  const controller = new AbortController();
  const video = document.createElement('video');
  const play = vi.spyOn(video, 'play').mockResolvedValue();
  const started = startTrailerPreview({
    api: {} as Api,
    userId: 'u',
    deviceId: 'd',
    itemId: 'i',
    video,
    signal: controller.signal,
  });
  await vi.waitFor(() => {
    expect(video.muted).toBe(true);
  });
  controller.abort();
  load.finish();
  expect(await started).toBeNull();
  expect(play).not.toHaveBeenCalled();
  expect(load.destroy).toHaveBeenCalledOnce();
});
