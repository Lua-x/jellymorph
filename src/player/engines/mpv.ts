import type { MpvMedia } from '../mpv-media';
import type { EngineFailure, EngineOptions, PlaybackEngine } from './types';

/** mpv's error codes (client.h) for a file that could not be played. */
function failureOf(code: number): EngineFailure {
  switch (code) {
    case -13: // MPV_ERROR_LOADING_FAILED, e.g. the server could not be reached
      return 'network';
    case -16: // MPV_ERROR_NOTHING_TO_PLAY
      return 'decode';
    case -17: // MPV_ERROR_UNKNOWN_FORMAT
      return 'format';
    default:
      return 'unknown';
  }
}

/** The desktop app's mpv: plays files of every format directly, and HLS. */
export function createMpvEngine(
  media: MpvMedia,
  onFailure: EngineOptions['onFailure'],
): PlaybackEngine {
  const lifetime = new AbortController();

  return {
    kind: 'mpv',
    load: (url, startSeconds) =>
      new Promise<void>((resolve, reject) => {
        let loaded = false;
        const { signal } = lifetime;
        media.addEventListener(
          'loadedmetadata',
          () => {
            loaded = true;
            resolve();
          },
          { once: true, signal },
        );
        media.addEventListener(
          'error',
          () => {
            const failure = failureOf(media.error?.code ?? 0);
            const detail = media.error?.message ?? 'mpv error';
            // Errors while loading reject load(); later ones are reported.
            if (loaded) onFailure(failure, detail);
            else reject(Object.assign(new Error(detail), { failure }));
          },
          { signal },
        );
        signal.addEventListener('abort', () => {
          reject(new DOMException('Engine destroyed', 'AbortError'));
        });
        media.load(url, startSeconds);
      }),
    destroy: () => {
      lifetime.abort();
      media.stop();
    },
  };
}
