import '@fontsource-variable/nunito-sans';
import './tokens.css';
import './global.css';
import { THEME_CONTRACT_VERSION, type ThemeModule } from '../contract';
import { classicLayout } from '../default/layout';
import { AppShell } from './components/AppShell';
import { Hero } from './components/Hero';
import { HomePage } from './components/HomePage';
import { ItemDetailPage } from './components/ItemDetailPage';
import { MediaCard } from './components/MediaCard';
import { PlayerOverlay } from './components/PlayerOverlay';
import { Row } from './components/Row';
import { SearchPage } from './components/SearchPage';
import { SeriesPage } from './components/SeriesPage';
import de from './i18n/de.json';
import en from './i18n/en.json';

/**
 * Constellation: a deep blue gradient with a faint starfield, an icon rail that unfolds with
 * focus, banners with peeking neighbours, large glowing tiles for libraries and collections and
 * rounded cards. Sign-in, library, favorites, settings and the states use the Classic components
 * in Constellation colors.
 */
export const theme: ThemeModule = {
  contractVersion: THEME_CONTRACT_VERSION,
  components: {
    AppShell,
    HomePage,
    ItemDetailPage,
    SeriesPage,
    SearchPage,
    PlayerOverlay,
    Hero,
    Row,
    MediaCard,
  },
  options: {
    layout: {
      ...classicLayout,
      facts: [
        'communityRating',
        'year',
        'runtime',
        'officialRating',
        'videoQuality',
        'genres',
        'directors',
        'studios',
        'audio',
        'subtitles',
        'cast',
      ],
      home: [
        'hero',
        'libraries',
        'collections',
        'resume',
        'nextUp',
        'forYou',
        'because',
        'discover',
        'latest',
        'favorites',
        'genres',
      ],
      // The tiles below the stage are the theme's own way in.
      homeHidden: ['latest', 'favorites', 'genres'],
    },
    heroItemCount: 6,
    cardShape: 'landscape',
  },
  texts: { de, en },
};
