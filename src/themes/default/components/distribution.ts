import type { TFunction } from 'i18next';
import type { LayoutDistribution } from '@/settings/model';

/** How far a change for everybody has got, in words; null as long as nothing was saved. */
export function distributionText(
  t: TFunction<'settings'>,
  { state, written, failed, total }: LayoutDistribution,
): string | null {
  if (state === 'idle') return null;
  if (state === 'saving') return t('layout.saving', { done: written, total });
  if (state === 'saved') return t('layout.saved', { count: written });
  return total > 0 ? t('layout.partly', { written, total, failed }) : t('layout.failed');
}
