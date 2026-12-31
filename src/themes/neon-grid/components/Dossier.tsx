import { Fragment, useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DetailActionId, FactId } from '@/domain/layout';
import type { CastMember, ItemDetail, MediaItem } from '@/domain/types';
import type { DetailLayout } from '@/hooks/useLayout';
import { isPlayable, useMediaActions } from '@/hooks/useMediaActions';
import { paths } from '@/navigation/paths';
import { AppLink } from '@/ui/AppLink';
import { JellyImage } from '@/ui/JellyImage';
import { formatClock } from '@/ui/time';
import { ItemAdmin } from '../../default/components/admin/ItemAdmin';
import { Icon } from '../../default/components/icons';
import { DataFields, FieldGrid } from './DataFields';
import styles from './Dossier.module.css';
import { arrangeFields, type DataField } from './itemFields';
import { NeonButton } from './NeonButton';
import { ScrambleText } from './ScrambleText';
import { ExpandableText, ShortList, TrackList } from '../../default/components/Expandable';
import { RatingButtons } from '../../default/components/RatingButtons';
import { ScrollArrows } from '../../default/components/ScrollArrows';
import row from './Row.module.css';

/** "Play", or "Resume from …" plus "Start over" for a started video. */
export function PlayActions({
  item,
}: {
  item: Pick<MediaItem, 'id' | 'kind' | 'userData' | 'available'>;
}) {
  const { t } = useTranslation('content');
  const actions = useMediaActions();
  if (!isPlayable(item) || item.kind === 'series') return null;
  const position = item.userData.positionTicks / 10_000_000;
  const resumable = position >= 1 && !item.userData.played;
  const prepare = { onFocus: actions.preparePlayback, onPointerEnter: actions.preparePlayback };
  return resumable ? (
    <>
      <NeonButton
        size="lg"
        icon={<Icon name="play" filled />}
        {...prepare}
        onClick={() => {
          actions.play(item, 'resume');
        }}
      >
        {t('actions.resumeFrom', { time: formatClock(position) })}
      </NeonButton>
      <NeonButton
        variant="secondary"
        size="lg"
        icon={<Icon name="refresh" />}
        {...prepare}
        onClick={() => {
          actions.play(item, 'beginning');
        }}
      >
        {t('actions.restart')}
      </NeonButton>
    </>
  ) : (
    <NeonButton
      size="lg"
      icon={<Icon name="play" filled />}
      {...prepare}
      onClick={() => {
        actions.play(item, 'beginning');
      }}
    >
      {t('actions.play')}
    </NeonButton>
  );
}

/** Technical and credit fields shown below the summary. */
function useDetailFields(item: ItemDetail, facts: readonly FactId[]): DataField[] {
  const { t } = useTranslation('content');
  const { t: tNeon } = useTranslation('theme-neon-grid');
  const directors = item.cast.filter((member) => member.kind === 'director').map((m) => m.name);
  const fields: (DataField | null)[] = [
    item.genres.length > 0
      ? {
          key: 'genres',
          fact: 'genres',
          label: tNeon('data.genres'),
          value: item.genres.join(' · '),
        }
      : null,
    item.seriesStatus
      ? {
          key: 'status',
          label: tNeon('data.status'),
          value:
            item.seriesStatus === 'continuing' ? tNeon('data.continuing') : tNeon('data.ended'),
        }
      : null,
    directors.length > 0
      ? {
          key: 'director',
          fact: 'directors',
          label: t('detail.director', { count: directors.length }),
          value: <ShortList entries={directors} />,
        }
      : null,
    item.audioTracks.length > 0
      ? {
          key: 'audio',
          fact: 'audio',
          label: t('detail.audio'),
          value: <TrackList tracks={item.audioTracks} />,
        }
      : null,
    item.audioTracks.length > 0 || item.subtitleTracks.length > 0
      ? {
          key: 'subtitles',
          fact: 'subtitles',
          label: t('detail.subtitles'),
          value:
            item.subtitleTracks.length > 0 ? (
              <TrackList tracks={item.subtitleTracks} />
            ) : (
              t('detail.none')
            ),
        }
      : null,
    item.studios.length > 0
      ? {
          key: 'studios',
          fact: 'studios',
          label: t('detail.studios'),
          value: <ShortList entries={item.studios} />,
        }
      : null,
  ];
  return arrangeFields(
    fields.filter((field): field is DataField => field !== null),
    facts,
  );
}

/**
 * Detail header as a dossier: backdrop with scanlines, the poster in a HUD frame, the title,
 * data fields, summary and actions. `children` adds actions (e.g. the next episode). Buttons and
 * facts follow `layout` (phase 14).
 */
export function DossierHeader({
  item,
  layout,
  children,
}: {
  item: ItemDetail;
  layout: DetailLayout;
  children?: ReactNode;
}) {
  const { t } = useTranslation('content');
  const actions = useMediaActions();
  const backdrop = item.backdrops[0] ?? item.images.backdrop;
  const extra = useDetailFields(item, layout.facts);
  const buttons: Record<DetailActionId, ReactNode> = {
    play: (
      <>
        <PlayActions item={item} />
        {children}
      </>
    ),
    trailer: item.localTrailerCount > 0 && (
      <NeonButton
        variant="secondary"
        size="lg"
        icon={<Icon name="videos" />}
        onFocus={actions.preparePlayback}
        onPointerEnter={actions.preparePlayback}
        onClick={() => {
          actions.playTrailer(item);
        }}
      >
        {t('actions.trailer')}
      </NeonButton>
    ),
    favorite: (
      <NeonButton
        variant="ghost"
        size="lg"
        icon={<Icon name="heart" filled={item.userData.favorite} />}
        aria-pressed={item.userData.favorite}
        onClick={() => {
          actions.toggleFavorite(item);
        }}
      >
        {item.userData.favorite ? t('actions.unfavorite') : t('actions.favorite')}
      </NeonButton>
    ),
    rating: (
      <RatingButtons
        item={item}
        renderButton={(props) => <NeonButton variant="ghost" size="lg" {...props} />}
      />
    ),
    played: (
      <NeonButton
        variant="ghost"
        size="lg"
        icon={<Icon name="check" />}
        aria-pressed={item.userData.played}
        onClick={() => {
          actions.togglePlayed(item);
        }}
      >
        {item.userData.played ? t('actions.markUnplayed') : t('actions.markPlayed')}
      </NeonButton>
    ),
    edit: (
      <ItemAdmin
        item={item}
        renderTrigger={({ label, buttonProps }) => (
          <NeonButton variant="ghost" size="lg" icon={<Icon name="edit" />} {...buttonProps}>
            {label}
          </NeonButton>
        )}
      />
    ),
  };

  return (
    <div className={styles.header}>
      <div className={styles.backdrop} aria-hidden="true">
        <JellyImage image={backdrop} sizes="100vw" priority />
        <span className={styles.scanlines} />
        <div className={styles.scrim} />
      </div>
      <div className={styles.layout}>
        <div
          className={item.kind === 'episode' ? `${styles.poster} ${styles.wide}` : styles.poster}
        >
          <span className={styles.posterImage}>
            <JellyImage
              image={item.images.primary}
              sizes="(min-width: 64rem) 18rem, 40vw"
              maxWidth={960}
              priority
              fallback={<span className={styles.posterFallback} />}
            />
          </span>
        </div>
        <div className={styles.info}>
          {item.kind === 'episode' && item.episode && (
            <AppLink to={paths.item(item.episode.seriesId)} className={styles.parentLink}>
              <Icon name="chevronLeft" />
              {item.episode.seriesName}
            </AppLink>
          )}
          {item.images.logo && item.kind !== 'episode' ? (
            <h1 className={styles.logo}>
              <JellyImage
                image={item.images.logo}
                sizes="(min-width: 64rem) 30rem, 80vw"
                maxWidth={960}
                fit="contain"
                priority
              />
              <span className="visually-hidden">{item.name}</span>
            </h1>
          ) : (
            <h1 className={styles.title}>
              <ScrambleText text={item.name} />
            </h1>
          )}
          <DataFields item={item} compact facts={layout.facts} />
          {layout.facts.includes('tagline') && item.tagline && (
            <p className={styles.tagline}>{item.tagline}</p>
          )}
          {item.overview && (
            <ExpandableText text={item.overview} classes={{ text: styles.overview }} />
          )}
          <div className={styles.actions}>
            {layout.actions.map((id) => (
              <Fragment key={id}>{buttons[id]}</Fragment>
            ))}
          </div>
        </div>
      </div>
      {extra.length > 0 && (
        <div className={styles.facts}>
          <FieldGrid fields={extra} />
        </div>
      )}
    </div>
  );
}

/** Cast as a row of operator cards linking to their filmography. */
export function CastList({ cast }: { cast: CastMember[] }) {
  const { t } = useTranslation('content');
  const headingId = useId();
  const people = cast.filter((member) => member.kind === 'actor').slice(0, 20);
  if (people.length === 0) return null;
  return (
    <section className={styles.cast} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.sectionTitle}>
        {t('detail.cast')}
      </h2>
      <ScrollArrows classes={row} count={people.length}>
        <ul className={styles.castList}>
          {people.map((person) => (
            <li key={`${person.id}-${person.role ?? ''}`}>
              <AppLink to={paths.person(person.id)} className={styles.person}>
                <span className={styles.personImage}>
                  <JellyImage
                    image={person.image}
                    sizes="8rem"
                    maxWidth={360}
                    fallback={
                      <span className={styles.personFallback}>
                        <Icon name="user" />
                      </span>
                    }
                  />
                </span>
                <span className={styles.personName}>{person.name}</span>
                {person.role && <span className={styles.personRole}>{person.role}</span>}
              </AppLink>
            </li>
          ))}
        </ul>
      </ScrollArrows>
    </section>
  );
}

export function DossierSkeleton() {
  return (
    <div className={styles.header} aria-busy="true">
      <div className={`${styles.backdrop} ${styles.skeletonBackdrop}`} />
      <div className={styles.layout}>
        <div className={`${styles.poster} ${styles.skeletonBlock}`} />
        <div className={styles.info}>
          <span className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLine} />
          <span className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
        </div>
      </div>
    </div>
  );
}
