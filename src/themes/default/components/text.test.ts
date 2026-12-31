import i18next from 'i18next';
import { afterEach, expect, it, vi } from 'vitest';
import { initI18n } from '@/i18n';
import { serverProblemText } from './text';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('says that a page on HTTPS needs a server on HTTPS', async () => {
  await initI18n('de');
  const t = i18next.getFixedT('de', 'auth');
  const text = () => serverProblemText(t, { reason: 'unreachable' }, '10.10');
  expect(text()).not.toContain('HTTPS');
  vi.stubGlobal('location', { protocol: 'https:' });
  expect(text()).toContain('HTTPS');
});
