import type { NativePlayer } from '@/player/desktop';

/** Lets the commands queued behind the channel connection reach the fake. */
export const flushNative = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/** Stands in for the desktop shell's mpv: records commands, sends properties and events. */
export function fakeNativePlayer() {
  const commands: [name: string, ...args: unknown[]][] = [];
  const properties = new Set<(name: string, value: unknown) => void>();
  const events = new Set<(name: string, data: Record<string, unknown>) => void>();
  const actions = new Set<(action: string) => void>();
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      commands.push([name, ...args]);
    };
  const player: NativePlayer = {
    load: record('load'),
    stop: record('stop'),
    setPaused: record('setPaused'),
    seek: record('seek'),
    setVolume: record('setVolume'),
    setMuted: record('setMuted'),
    setSpeed: record('setSpeed'),
    setAudioTrack: record('setAudioTrack'),
    setSubtitleTrack: record('setSubtitleTrack'),
    addSubtitle: record('addSubtitle'),
    setMediaInfo: record('setMediaInfo'),
    propertyChanged: {
      connect: (handler) => {
        properties.add(handler);
      },
      disconnect: (handler) => {
        properties.delete(handler);
      },
    },
    playerEvent: {
      connect: (handler) => {
        events.add(handler);
      },
      disconnect: (handler) => {
        events.delete(handler);
      },
    },
    mediaAction: {
      connect: (handler) => {
        actions.add(handler);
      },
      disconnect: (handler) => {
        actions.delete(handler);
      },
    },
  };
  return {
    player,
    /** The arguments of every command with this name. */
    sent: (name: string) =>
      commands.filter(([command]) => command === name).map(([, ...args]) => args),
    property: (name: string, value: unknown) => {
      for (const handler of properties) handler(name, value);
    },
    event: (name: string, data: Record<string, unknown> = {}) => {
      for (const handler of events) handler(name, data);
    },
    /** A media key or the system's media controls. */
    mediaAction: (action: string) => {
      for (const handler of actions) handler(action);
    },
    listenerCount: () => properties.size + events.size,
  };
}
