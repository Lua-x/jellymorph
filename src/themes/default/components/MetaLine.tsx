import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { FactId } from '@/domain/layout';
import type { MediaItem } from '@/domain/types';
import { AgeRating } from './AgeRating';
import { FormatLabels } from './FormatLabels';
import { Icon } from './icons';
import { episodeCode, ratingText, runtimeText, yearText } from './meta';
import styles from './MetaLine.module.css';

/** The facts this line can show, in its own order (used when no arrangement is passed). */
const META_FACTS: readonly FactId[] = [
  'year',
  'runtime',
  'officialRating',
  'communityRating',
  'videoQuality',
];

/**
 * Year · runtime · age rating · community rating · formats in one compact line. `facts`
 * (phase 14) chooses which of them show and in which order; the episode code always leads.
 */
export function MetaLine({
  item,
  facts = META_FACTS,
}: {
  item: MediaItem;
  facts?: readonly FactId[];
}) {
  const { t, i18n } = useTranslation('content');
  const rating = ratingText(i18n.language, item.communityRating);
  const parts: Partial<Record<FactId, ReactNode>> = {
    year: yearText(t, item),
    runtime:
      item.kind === 'series'
        ? item.childCount
          ? t('meta.seasons', { count: item.childCount })
          : null
        : runtimeText(t, item.runtimeMinutes),
    officialRating: item.officialRating && (
      <AgeRating rating={item.officialRating} className={styles.badge} />
    ),
    communityRating: rating && (
      <span className={styles.rating}>
        <Icon name="star" filled />
        <span className="visually-hidden">{t('meta.rating')}</span>
        {rating}
      </span>
    ),
    videoQuality: item.formats.length > 0 && (
      <FormatLabels formats={item.formats} className={styles.badge} />
    ),
  };
  const shown = facts.filter((id) => Boolean(parts[id]));
  const code = item.kind === 'episode' ? episodeCode(t, item) : null;

  return (
    <p className={styles.meta}>
      {code && <span>{code}</span>}
      {shown.map((id) => {
        const part = parts[id];
        return typeof part === 'string' ? (
          <span key={id}>{part}</span>
        ) : (
          <Fragment key={id}>{part}</Fragment>
        );
      })}
    </p>
  );
}
