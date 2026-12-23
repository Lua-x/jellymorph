/**
 * mpv in the desktop app as a stand-in for the <video> element (docs/desktop.md §3): it mirrors
 * the properties the shell reports (desktop/src/MpvPlayer.cpp) and fires the media events the
 * controller listens to, so the controller drives both the same way.
 */
import type { NativePlayer } from './desktop';

/** What the controller plays on: the page's <video> element, or mpv in the desktop app. */
export type PlayerMedia = HTMLVideoElement | MpvMedia;

/** An entry of mpv's `track-list`. */
interface MpvTrack {
  id: number;
  type: string;
  external?: boolean;
  /** The stream index FFmpeg gives it, which is the server's stream index. */
  'ff-index'?: number;
  'external-filename'?: string;
}

/** A subtitle mpv renders itself: from the file, or a separate file from the server. */
export interface MpvSubtitle {
  /** The server's stream index. */
  index: number;
  url: string | null;
  label: string;
  language: string | null;
}

export class MpvMedia extends EventTarget {
  /** Why loading or playing failed: mpv's error code (client.h) and its message. */
  error: { code: number; message: string } | null = null;
  private readonly player: Promise<NativePlayer | null>;
  /** Events before the first load belong to an earlier playback. */
  private active = false;
  private time = 0;
  private length = Number.NaN;
  private cachedUntil = 0;
  private isPaused = true;
  private isEnded = false;
  private buffering = false;
  private seekingTo: number | null = null;
  private level = 1;
  private silent = false;
  private speed = 1;
  private tracks: MpvTrack[] = [];

  constructor(player: Promise<NativePlayer>) {
    super();
    this.player = player.then(
      (connected) => {
        connected.propertyChanged.connect(this.onProperty);
        connected.playerEvent.connect(this.onEvent);
        return connected;
      },
      (error: unknown) => {
        console.error('mpv is not available', error);
        return null;
      },
    );
  }

  get currentTime(): number {
    return this.time;
  }

  set currentTime(seconds: number) {
    // Until mpv arrives there, its position would pull the timeline back.
    this.time = seconds;
    this.seekingTo = seconds;
    this.isEnded = false;
    this.send((player) => {
      player.seek(seconds);
    });
    this.emit('seeking');
  }

  get duration(): number {
    return this.length;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  get ended(): boolean {
    return this.isEnded;
  }

  get volume(): number {
    return this.level;
  }

  set volume(volume: number) {
    this.updateVolume(volume, this.silent);
    this.send((player) => {
      player.setVolume(volume * 100);
    });
  }

  get muted(): boolean {
    return this.silent;
  }

  set muted(muted: boolean) {
    this.updateVolume(this.level, muted);
    this.send((player) => {
      player.setMuted(muted);
    });
  }

  get playbackRate(): number {
    return this.speed;
  }

  set playbackRate(rate: number) {
    this.updateSpeed(rate);
    this.send((player) => {
      player.setSpeed(rate);
    });
  }

  /** mpv's cache reaches from the position to the latest packet it has read. */
  get buffered(): TimeRanges {
    const start = this.time;
    const end = Math.max(start, this.cachedUntil);
    return { length: 1, start: () => start, end: () => end };
  }

  play(): Promise<void> {
    if (this.isPaused) {
      this.isPaused = false;
      this.emit('play');
    }
    this.send((player) => {
      player.setPaused(false);
    });
    return Promise.resolve();
  }

  pause(): void {
    this.markPaused();
    this.send((player) => {
      player.setPaused(true);
    });
  }

  /** Opens a stream paused at the start position; fires "loadedmetadata" or "error". */
  load(url: string, startSeconds: number): void {
    this.active = true;
    this.error = null;
    this.time = startSeconds;
    this.length = Number.NaN;
    this.cachedUntil = 0;
    this.isPaused = true;
    this.isEnded = false;
    this.buffering = false;
    this.seekingTo = null;
    this.tracks = [];
    // A new source plays at normal speed, as with <video>.
    this.playbackRate = 1;
    void this.player.then((player) => {
      if (player) {
        player.load(url, startSeconds);
        return;
      }
      this.error = { code: 0, message: 'The desktop app offers no player' };
      this.emit('error');
    });
  }

  stop(): void {
    this.active = false;
    this.send((player) => {
      player.stop();
    });
  }

  /** Switches to an audio track of the file; false when mpv does not know it. */
  selectAudio(index: number): boolean {
    const track = this.tracks.find(
      (candidate) =>
        candidate.type === 'audio' && !candidate.external && candidate['ff-index'] === index,
    );
    if (!track) return false;
    this.send((player) => {
      player.setAudioTrack(track.id);
    });
    return true;
  }

  /** Shows a subtitle; a separate file is loaded once and chosen again later. null hides it. */
  selectSubtitle(subtitle: MpvSubtitle | null): void {
    const url = subtitle?.url ?? null;
    const track = subtitle
      ? this.tracks.find(
          (candidate) =>
            candidate.type === 'sub' &&
            (url
              ? candidate['external-filename'] === url
              : !candidate.external && candidate['ff-index'] === subtitle.index),
        )
      : undefined;
    this.send((player) => {
      if (subtitle && url && !track) {
        player.addSubtitle(url, subtitle.label, subtitle.language ?? '');
      } else {
        player.setSubtitleTrack(track?.id ?? 0);
      }
    });
  }

  /** Stops listening to mpv; the player screen is gone. */
  dispose(): void {
    this.active = false;
    this.send((player) => {
      player.propertyChanged.disconnect(this.onProperty);
      player.playerEvent.disconnect(this.onEvent);
    });
  }

  private readonly onProperty = (name: string, value: unknown): void => {
    if (!this.active) return;
    const number = typeof value === 'number' ? value : null;
    switch (name) {
      case 'time-pos':
        if (number === null || this.seekingTo !== null) return;
        this.time = number;
        this.emit('timeupdate');
        return;
      case 'duration':
        this.length = number ?? Number.NaN;
        this.emit('durationchange');
        return;
      case 'demuxer-cache-time':
        this.cachedUntil = number ?? 0;
        this.emit('progress');
        return;
      case 'eof-reached':
        // keep-open: mpv stays on the last frame and pauses, as <video> does.
        this.isEnded = value === true;
        if (this.isEnded) {
          this.markPaused();
          this.emit('ended');
        }
        return;
      case 'pause':
        if (value === true) {
          this.markPaused();
          return;
        }
        if (this.isPaused) {
          this.isPaused = false;
          this.emit('play');
        }
        if (!this.buffering) this.emit('playing');
        return;
      case 'paused-for-cache':
        this.buffering = value === true;
        if (!this.isPaused) this.emit(this.buffering ? 'waiting' : 'playing');
        return;
      case 'volume':
        if (number !== null) this.updateVolume(number / 100, this.silent);
        return;
      case 'mute':
        this.updateVolume(this.level, value === true);
        return;
      case 'speed':
        if (number !== null) this.updateSpeed(number);
        return;
      case 'track-list':
        if (Array.isArray(value)) this.tracks = value as MpvTrack[];
        return;
      default:
        return;
    }
  };

  private readonly onEvent = (name: string, data: Record<string, unknown>): void => {
    if (!this.active) return;
    if (name === 'file-loaded') {
      if (typeof data.duration === 'number') this.length = data.duration;
      if (Array.isArray(data.trackList)) this.tracks = data.trackList as MpvTrack[];
      this.emit('loadedmetadata');
      this.emit('durationchange');
    } else if (name === 'playback-restart' && this.seekingTo !== null) {
      this.seekingTo = null;
      this.emit('seeked');
    } else if (name === 'end-file' && data.reason === 'error') {
      this.error = {
        code: typeof data.code === 'number' ? data.code : 0,
        message: typeof data.error === 'string' ? data.error : 'mpv error',
      };
      this.emit('error');
    }
  };

  private markPaused(): void {
    if (this.isPaused) return;
    this.isPaused = true;
    this.emit('pause');
  }

  private updateVolume(level: number, silent: boolean): void {
    // mpv answers with its own copy of the value, which must not count as a change.
    if (Math.abs(level - this.level) < 1e-6 && silent === this.silent) return;
    this.level = level;
    this.silent = silent;
    this.emit('volumechange');
  }

  private updateSpeed(rate: number): void {
    if (rate === this.speed) return;
    this.speed = rate;
    this.emit('ratechange');
  }

  private send(command: (player: NativePlayer) => void): void {
    void this.player.then((player) => {
      if (player) command(player);
    });
  }

  private emit(type: string): void {
    this.dispatchEvent(new Event(type));
  }
}
