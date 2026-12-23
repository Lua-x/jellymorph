/**
 * The desktop app (docs/desktop.md): its shell marks the page with `window.__jellymorphNative` and
 * offers mpv as the object `player` on Qt's QWebChannel (desktop/src/MpvPlayer.h).
 */

/** A signal of a Qt object on the QWebChannel. */
interface QtSignal<Args extends unknown[]> {
  connect: (handler: (...args: Args) => void) => void;
  disconnect: (handler: (...args: Args) => void) => void;
}

/** The shell's mpv as the page sees it; every call is a message, so nothing returns. */
export interface NativePlayer {
  load: (url: string, startSeconds: number) => void;
  stop: () => void;
  setPaused: (paused: boolean) => void;
  seek: (seconds: number) => void;
  /** 0–100 */
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  setSpeed: (speed: number) => void;
  /** mpv's track id; 0 switches the kind off. */
  setAudioTrack: (id: number) => void;
  setSubtitleTrack: (id: number) => void;
  addSubtitle: (url: string, title: string, language: string) => void;
  /** What the system's media controls show; an empty title removes it. */
  setMediaInfo: (title: string, subtitle: string, artwork: string, canGoNext: boolean) => void;
  propertyChanged: QtSignal<[name: string, value: unknown]>;
  playerEvent: QtSignal<[name: string, data: Record<string, unknown>]>;
  /** A media key or the system's media controls: play, pause, stop or next. */
  mediaAction: QtSignal<[action: string]>;
}

interface QtGlobals {
  QWebChannel?: new (transport: unknown, ready: () => void) => { objects: Record<string, unknown> };
  qt?: { webChannelTransport?: unknown };
}

/** Inside the desktop app videos play in mpv below the page instead of in a <video> element. */
export const isDesktopApp = typeof window !== 'undefined' && window.__jellymorphNative?.api === 1;

let connection: Promise<NativePlayer> | null = null;

/** Connects to the shell's mpv, once per page. */
export function connectNativePlayer(): Promise<NativePlayer> {
  connection ??= (async () => {
    // Qt's client for the channel, served by the shell (desktop/src/AppScheme.cpp).
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/qwebchannel.js';
      script.onload = () => {
        resolve();
      };
      script.onerror = () => {
        reject(new Error('qwebchannel.js could not be loaded'));
      };
      document.head.append(script);
    });
    const { QWebChannel, qt } = window as Window & QtGlobals;
    const transport = qt?.webChannelTransport;
    if (!QWebChannel || !transport) throw new Error('The page has no QWebChannel');
    return new Promise<NativePlayer>((resolve, reject) => {
      const channel = new QWebChannel(transport, () => {
        const player = channel.objects.player as NativePlayer | undefined;
        if (player) resolve(player);
        else reject(new Error('The shell offers no player'));
      });
    });
  })();
  return connection;
}
