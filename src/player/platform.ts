/**
 * Operating system integration (docs/architecture.md §9.12): Media Session for hardware keys,
 * headsets and lock screens, and a screen wake lock while a video plays. The desktop app's shell
 * has its own connection to the system's media controls (desktop/src/SystemMedia.h).
 */
import type { MediaItem } from '@/domain/types';
import { sizedImageUrl } from '@/ui/image-url';

import { connectNativePlayer, isDesktopApp } from './desktop';

export interface MediaSessionHandlers {
  play: () => void;
  pause: () => void;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  stop: () => void;
  next: (() => void) | null;
}

function artwork(item: MediaItem): MediaImage[] {
  const image = item.images.primary ?? item.images.thumb ?? item.images.backdrop;
  if (!image) return [];
  return [256, 512].map((size) => ({
    src: sizedImageUrl(image.url, size),
    sizes: `${String(size)}x${String(Math.round(size / (image.aspectRatio ?? 1)))}`,
  }));
}

/** The handlers the shell's media controls call; null while nothing plays. */
let desktopHandlers: MediaSessionHandlers | null = null;
let desktopListening = false;

function showInDesktopShell(
  title: string,
  subtitle: string,
  artwork: string,
  handlers: MediaSessionHandlers | null,
): void {
  desktopHandlers = handlers;
  void connectNativePlayer().then((player) => {
    if (!desktopListening) {
      desktopListening = true;
      player.mediaAction.connect((action) => {
        const actions: Record<string, (() => void) | null | undefined> = {
          play: desktopHandlers?.play,
          pause: desktopHandlers?.pause,
          stop: desktopHandlers?.stop,
          next: desktopHandlers?.next,
        };
        actions[action]?.();
      });
    }
    player.setMediaInfo(title, subtitle, artwork, Boolean(handlers?.next));
  });
}

export function setMediaSession(item: MediaItem, handlers: MediaSessionHandlers): void {
  const subtitle = item.episode?.seriesName ?? (item.year ? String(item.year) : '');
  const images = artwork(item);
  if (isDesktopApp) showInDesktopShell(item.name, subtitle, images[0]?.src ?? '', handlers);
  if (!('mediaSession' in navigator)) return;
  const session = navigator.mediaSession;
  try {
    session.metadata = new MediaMetadata({ title: item.name, artist: subtitle, artwork: images });
  } catch {
    // MediaMetadata can be missing in embedded browsers.
  }
  const actions: [MediaSessionAction, MediaSessionActionHandler | null][] = [
    ['play', handlers.play],
    ['pause', handlers.pause],
    [
      'seekbackward',
      (details) => {
        handlers.seekBy(-(details.seekOffset ?? 10));
      },
    ],
    [
      'seekforward',
      (details) => {
        handlers.seekBy(details.seekOffset ?? 10);
      },
    ],
    [
      'seekto',
      (details) => {
        if (details.seekTime !== undefined) handlers.seekTo(details.seekTime);
      },
    ],
    ['stop', handlers.stop],
    ['nexttrack', handlers.next],
  ];
  for (const [action, handler] of actions) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Not every browser knows every action.
    }
  }
}

export function updateMediaSessionPosition(duration: number, position: number, rate: number): void {
  if (!('mediaSession' in navigator) || !Number.isFinite(duration) || duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration,
      position: Math.min(Math.max(0, position), duration),
      playbackRate: rate,
    });
  } catch {
    // Invalid states are ignored by design.
  }
}

export function clearMediaSession(): void {
  if (isDesktopApp) showInDesktopShell('', '', '', null);
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = null;
  for (const action of [
    'play',
    'pause',
    'seekbackward',
    'seekforward',
    'seekto',
    'stop',
    'nexttrack',
  ] as const) {
    try {
      navigator.mediaSession.setActionHandler(action, null);
    } catch {
      // See above.
    }
  }
}

/** Keeps the screen on while playing; re-acquired when the tab becomes visible again. */
export class ScreenWakeLock {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  constructor(signal: AbortSignal) {
    document.addEventListener(
      'visibilitychange',
      () => {
        if (this.wanted && document.visibilityState === 'visible') void this.acquire();
      },
      { signal },
    );
  }

  set(wanted: boolean): void {
    this.wanted = wanted;
    if (wanted) void this.acquire();
    else this.release();
  }

  private async acquire(): Promise<void> {
    if (this.sentinel || !('wakeLock' in navigator) || document.visibilityState !== 'visible')
      return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
      if (!this.wanted) this.release();
    } catch {
      // Denied (battery saver, permissions policy): the screen may dim, playback continues.
    }
  }

  release(): void {
    void this.sentinel?.release().catch(() => undefined);
    this.sentinel = null;
  }
}
