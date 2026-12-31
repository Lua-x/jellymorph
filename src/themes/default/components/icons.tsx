import type { NavIcon } from '@/navigation/nav-model';

/** Classic icon set: 24px grid, 1.75px strokes, drawn for this project. */
type IconName =
  | NavIcon
  | 'server'
  | 'user'
  | 'plus'
  | 'close'
  | 'eye'
  | 'eyeOff'
  | 'lock'
  | 'link'
  | 'switch'
  | 'logout'
  | 'chevronDown'
  | 'more'
  | 'edit'
  | 'image'
  | 'upload'
  | 'trash'
  | 'chevronRight'
  | 'alert'
  | 'check'
  | 'info'
  | 'refresh'
  | 'language'
  | 'heart'
  | 'thumbUp'
  | 'thumbDown'
  | 'chevronLeft'
  | 'filter'
  | 'arrowUp'
  | 'arrowDown'
  | 'star'
  | 'play'
  | 'pause'
  | 'volume'
  | 'volumeMuted'
  | 'fullscreen'
  | 'fullscreenExit'
  | 'pictureInPicture'
  | 'sliders'
  | 'subtitles'
  | 'rewind'
  | 'forward'
  | 'chapters'
  | 'skipNext'
  | 'arrowLeft'
  | 'grip';

const HEART =
  'M12 20s-7.5-4.6-9.2-9.4C1.6 7.2 3.8 4 7 4c2.1 0 3.5 1.1 5 3 1.5-1.9 2.9-3 5-3 3.2 0 5.4 3.2 4.2 6.6C19.5 15.4 12 20 12 20z';

const paths: Record<IconName, string> = {
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  favorites: HEART,
  // A die showing five.
  picker:
    'M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM8.5 8a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM15.5 8a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM12 11.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM8.5 15a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM15.5 15a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1z',
  heart: HEART,
  thumbUp:
    'M7 10.5V20H4.5A1.5 1.5 0 0 1 3 18.5V12a1.5 1.5 0 0 1 1.5-1.5zM7 10.5l3.6-6.9c.2-.4.6-.6 1-.6 1.3 0 2.4 1.1 2.4 2.4V9h4.9a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.7 20H7z',
  thumbDown:
    'M7 13.5V4H4.5A1.5 1.5 0 0 0 3 5.5V12a1.5 1.5 0 0 0 1.5 1.5zM7 13.5l3.6 6.9c.2.4.6.6 1 .6 1.3 0 2.4-1.1 2.4-2.4V15h4.9a2 2 0 0 0 2-2.3l-1.2-7A2 2 0 0 0 17.7 4H7z',
  chevronLeft: 'M15 6l-6 6 6 6',
  filter: 'M4 6h16M7 12h10M10 18h4',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  // Six dots: something to grab and drag.
  grip: 'M9 5.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM15 5.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM9 11.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM15 11.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM9 17.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1zM15 17.5a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1z',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  play: 'M8 5.5v13l10-6.5z',
  pause: 'M7 5h3.2v14H7zM13.8 5H17v14h-3.2z',
  volume: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  volumeMuted: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 9.5l5 5M21 9.5l-5 5',
  fullscreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  fullscreenExit: 'M9 4v5H4M15 4v5h5M15 20v-5h5M9 20v-5H4',
  pictureInPicture:
    'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12.5 12.5H18V17h-5.5z',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  subtitles:
    'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM7 15h4M14 15h3M7 11h2M12 11h5',
  rewind: 'M11.5 6.5 6 12l5.5 5.5M18 6.5 12.5 12l5.5 5.5',
  forward: 'M12.5 6.5 18 12l-5.5 5.5M6 6.5l5.5 5.5L6 17.5',
  chapters: 'M4 6h16M4 12h16M4 18h9',
  skipNext: 'M6 5.5v13l9-6.5zM18 5v14',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  home: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  movies:
    'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4',
  shows:
    'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 21h8M10 9.5v4l3.5-2z',
  collections: 'M6 8h12M8 4h8M4 12a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
  videos:
    'M4 7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 10l4-2.5v9L16 14',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff:
    'M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.5 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  switch: 'M7 7h11l-3-3M17 17H6l3 3',
  logout: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10',
  chevronDown: 'M6 9l6 6 6-6',
  more: 'M4.5 12h1M11.5 12h1M18.5 12h1',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  chevronRight: 'M9 6l6 6-6 6',
  alert: 'M12 4 2.8 19.5h18.4zM12 10v4M12 17h.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  language:
    'M4 5h8M8 3v2M5.5 5c.8 3 2.8 5.5 5.5 7M10.5 5c-.8 3-3 6-6.5 7.5M13 21l4-9 4 9M14.3 18h5.4',
};

export function Icon({
  name,
  className,
  filled = false,
}: {
  name: IconName;
  className?: string;
  /** Fill the shape (e.g. an active favorite heart). */
  filled?: boolean;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}
