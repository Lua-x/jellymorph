import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { Icon } from './icons';
import rowStyles from './Row.module.css';

/**
 * Arrows under the pointer for a list (`ul` or `ol`) that scrolls sideways and is not a `Row`,
 * such as episodes or the cast: without them a mouse cannot reach the entries outside the window.
 * `classes` is the theme's Row.module.css, so the arrows look like those of its rows; its
 * `viewport` also takes the list out to the window edge.
 */
export function ScrollArrows({
  classes = rowStyles,
  className,
  count,
  children,
}: {
  classes?: Readonly<Record<string, string>>;
  className?: string | undefined;
  /** Number of entries, so the arrows follow changes. */
  count: number;
  children: ReactNode;
}) {
  const { t } = useTranslation('content');
  const viewportRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const reduced = useReducedMotion();

  useEffect(() => {
    const list = viewportRef.current?.querySelector('ul, ol');
    if (!list) return;
    const update = () => {
      setEdges({
        start: list.scrollLeft <= 4,
        end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 4,
      });
    };
    update();
    list.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [count]);

  const arrow = (direction: 1 | -1) => (
    <button
      type="button"
      className={`${classes.arrow ?? ''} ${(direction < 0 ? classes.previous : classes.next) ?? ''}`}
      tabIndex={-1}
      aria-label={t(direction < 0 ? 'actions.scrollLeft' : 'actions.scrollRight')}
      onClick={() => {
        const list = viewportRef.current?.querySelector('ul, ol');
        list?.scrollBy({
          left: direction * list.clientWidth * 0.85,
          behavior: reduced ? 'auto' : 'smooth',
        });
      }}
    >
      <Icon name={direction < 0 ? 'chevronLeft' : 'chevronRight'} />
    </button>
  );

  return (
    <div ref={viewportRef} className={[classes.viewport, className].filter(Boolean).join(' ')}>
      {!edges.start && arrow(-1)}
      {children}
      {!edges.end && arrow(1)}
    </div>
  );
}
