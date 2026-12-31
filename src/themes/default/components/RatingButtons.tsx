import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaItem } from '@/domain/types';
import { useMediaActions } from '@/hooks/useMediaActions';
import { Icon } from './icons';

export interface RatingButtonProps {
  'aria-label': string;
  'aria-pressed': boolean;
  icon: ReactNode;
  onClick: () => void;
}

/**
 * Thumbs up and thumbs down for films and series; the home page's recommendations follow them.
 * Pressing the active one takes the rating back. Themes only draw the buttons.
 */
export function RatingButtons({
  item,
  renderButton,
}: {
  item: Pick<MediaItem, 'id' | 'kind' | 'userData'>;
  renderButton: (props: RatingButtonProps) => ReactNode;
}) {
  const { t } = useTranslation('content');
  const { rate } = useMediaActions();
  if (item.kind !== 'movie' && item.kind !== 'series') return null;
  return [true, false].map((up) => {
    const active = item.userData.liked === up;
    return (
      <Fragment key={String(up)}>
        {renderButton({
          'aria-label': t(up ? 'actions.like' : 'actions.dislike'),
          'aria-pressed': active,
          icon: <Icon name={up ? 'thumbUp' : 'thumbDown'} filled={active} />,
          onClick: () => {
            rate(item, active ? null : up);
          },
        })}
      </Fragment>
    );
  });
}
