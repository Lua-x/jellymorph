import {
  startTransition,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { ImageRef, MediaItem } from '@/domain/types';
import { isPlayable, useMediaActions } from '@/hooks/useMediaActions';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { linkTo } from '@/navigation/paths';
import { AppLink } from '@/ui/AppLink';
import { JellyImage } from '@/ui/JellyImage';
import { useThemeOptions } from '../../context';
import type { PickerPageProps } from '../../contract';
import { Button } from './Button';
import hero from './Hero.module.css';
import { Icon } from './icons';
import library from './LibraryPage.module.css';
import { MetaLine } from './MetaLine';
import styles from './PickerPage.module.css';
import search from './SearchPage.module.css';
import { EmptyState, ErrorState, LoadingState } from './States';

/** Full turns per spin. */
const TURNS = 5;

/** ← and → lead straight from the wheel to the result and back: the libraries may be closer. */
function onArrow(event: KeyboardEvent<HTMLElement>) {
  const hub = event.currentTarget.querySelector<HTMLElement>('[data-autofocus]');
  const play = event.currentTarget.querySelector<HTMLElement>('section :is(button, a)');
  const next =
    event.key === 'ArrowRight' && event.target === hub
      ? play
      : event.key === 'ArrowLeft' && event.target === play
        ? hub
        : null;
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/** The drawn title with what it takes to decide: poster, facts, overview, play. */
function Result({ item }: { item: MediaItem }) {
  const { t } = useTranslation('content');
  const actions = useMediaActions();
  const { detailPresentation } = useThemeOptions();
  const reduced = useReducedMotion();
  const headingId = useId();
  const ref = useRef<HTMLElement>(null);
  const image = item.images.primary ?? item.images.thumb;

  // On phones the result is below the wheel.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [reduced]);

  return (
    <section ref={ref} className={styles.result} aria-labelledby={headingId}>
      {image && (
        <div className={styles.poster}>
          <JellyImage image={image} sizes="(min-width: 64rem) 18vw, 30vw" maxWidth={720} priority />
        </div>
      )}
      <div className={styles.about}>
        <h2 id={headingId} className={styles.title}>
          {item.name}
        </h2>
        <MetaLine item={item} />
        {item.overview && <p className={hero.overview}>{item.overview}</p>}
      </div>
      <div className={`${hero.actions} ${styles.actions}`}>
        {isPlayable(item) && (
          <Button
            size="lg"
            icon={<Icon name="play" filled />}
            onFocus={actions.preparePlayback}
            onPointerEnter={actions.preparePlayback}
            onClick={() => {
              actions.play(item, 'ask');
            }}
          >
            {t('actions.play')}
          </Button>
        )}
        <AppLink
          to={linkTo(item)}
          overlay={detailPresentation === 'modal'}
          className={hero.detailsLink}
        >
          <Icon name="info" />
          {t('actions.details')}
        </AppLink>
      </div>
    </section>
  );
}

export function PickerPage({ picker }: PickerPageProps) {
  const { t } = useTranslation('content');
  const reduced = useReducedMotion();
  const { libraries, chosen, unwatchedOnly, wheel, picked } = picker;
  // `target`: the title the wheel turns to, null while it stands. `stop`: where inside its
  // segment the pointer ends up (0 to 1). `before`: the picture behind the page until then.
  const [spin, setSpin] = useState<{
    turns: number;
    target: number | null;
    stop: number;
    before: ImageRef | null;
  }>({ turns: 0, target: null, stop: 0.5, before: null });
  const spinning = spin.target !== null;
  const result = spinning ? null : picked;
  const backdrop = (picked ?? picker.featured)?.images.backdrop ?? null;
  // It goes dark while the wheel turns; the next one already loads.
  const backdrops =
    spinning && spin.before?.url !== backdrop?.url ? [spin.before, backdrop] : [backdrop];

  const { titles, total } = wheel.status === 'success' ? wheel.data : { titles: [], total: 0 };
  const ready = wheel.status === 'success' && !wheel.isRefreshing && !spinning;
  const segment = 360 / titles.length;
  const onTop = spin.target ?? (picked ? titles.indexOf(picked) : null);
  const angle = 360 * TURNS * spin.turns - (onTop === null ? 0 : (onTop + spin.stop) * segment);

  const draw = () => {
    if (!ready) return;
    startTransition(() => {
      const target = picker.draw();
      setSpin({
        turns: spin.turns + 1,
        target: reduced ? null : target,
        stop: 0.15 + Math.random() * 0.7,
        before: backdrop,
      });
    });
  };
  const stand = () => {
    setSpin({ ...spin, target: null });
  };

  return (
    <div className={`${search.page} ${styles.page}`}>
      {backdrops.map(
        (image) =>
          image && (
            <div
              key={image.url}
              className={styles.backdrop}
              data-backdrop
              data-shown={!spinning}
              aria-hidden="true"
            >
              <JellyImage image={image} sizes="100vw" className={styles.picture} />
            </div>
          ),
      )}
      <h1 className={search.pageTitle}>{t('picker.title')}</h1>
      <fieldset className={library.group} disabled={spinning}>
        <legend>{t('picker.libraries')}</legend>
        <div className={library.chips}>
          <button
            type="button"
            className={library.chip}
            aria-pressed={chosen.length === 0}
            onClick={() => {
              picker.setChosen([]);
            }}
          >
            {t('picker.all')}
          </button>
          {(libraries.status === 'success' ? libraries.data : []).map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={library.chip}
              aria-pressed={chosen.includes(id)}
              onClick={() => {
                picker.setChosen(
                  chosen.includes(id) ? chosen.filter((entry) => entry !== id) : [...chosen, id],
                );
              }}
            >
              {name}
            </button>
          ))}
          <button
            type="button"
            className={library.chip}
            aria-pressed={unwatchedOnly}
            onClick={() => {
              picker.setUnwatchedOnly(!unwatchedOnly);
            }}
          >
            <Icon name="eyeOff" />
            {t('picker.unwatchedOnly')}
          </button>
        </div>
      </fieldset>

      {wheel.status === 'error' ? (
        <ErrorState variant="section" error={wheel.error} onRetry={wheel.retry} />
      ) : wheel.status === 'success' && titles.length === 0 ? (
        unwatchedOnly ? (
          <EmptyState title={t('picker.allWatched')} message={t('picker.allWatchedHint')} />
        ) : (
          <EmptyState title={t('library.empty')} />
        )
      ) : (
        <div role="presentation" className={styles.stage} onKeyDown={onArrow}>
          <div className={styles.machine}>
            <div className={styles.frame} data-refreshing={!ready && !spinning}>
              {wheel.status === 'pending' ? (
                <LoadingState variant="inline" />
              ) : (
                <>
                  <ul
                    className={styles.wheel}
                    aria-label={t('picker.wheel')}
                    data-spinning={spinning}
                    data-landed={result !== null}
                    style={
                      {
                        '--segment': `${String(segment)}deg`,
                        '--picked': onTop,
                        transform: `rotate(${String(angle)}deg)`,
                      } as CSSProperties
                    }
                    onTransitionEnd={stand}
                    onTransitionCancel={stand}
                  >
                    {titles.map((title, index) => (
                      <li
                        key={title.id}
                        data-picked={title === result}
                        style={{
                          transform: `rotate(${String((index + 0.5) * segment - 90)}deg)`,
                        }}
                      >
                        {title.name}
                      </li>
                    ))}
                  </ul>
                  <span className={styles.pointer} aria-hidden="true" />
                  <Button
                    className={styles.hub}
                    aria-disabled={!ready}
                    data-autofocus
                    onClick={draw}
                  >
                    {t('picker.spin')}
                  </Button>
                </>
              )}
            </div>
            {total > 0 && <p className={library.count}>{t('picker.total', { count: total })}</p>}
          </div>
          {result ? (
            <Result key={result.id} item={result} />
          ) : (
            <div className={styles.waiting}>
              {spinning ? (
                <EmptyState title={t('picker.spinning')} />
              ) : (
                <EmptyState title={t('picker.undecided')} message={t('picker.hint')} />
              )}
            </div>
          )}
        </div>
      )}
      <p className="visually-hidden" role="status">
        {result && t('picker.result', { name: result.name })}
      </p>
    </div>
  );
}
