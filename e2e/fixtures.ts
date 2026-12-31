import { expect, test as base } from '@playwright/test';
import { DEMO_USERS } from '../src/mocks/fixtures';

export { expect };
export type { Locator, Page } from '@playwright/test';

/** What an administrator saved for everybody before 1.11: no home area hidden. */
const EVERYTHING = {
  'jellymorph.layout': JSON.stringify({ home: { order: null, hidden: [] } }),
  'jellymorph.layoutVersion': '2026-01-01T00:00:00.000Z',
};
const STORED_PREFERENCES = JSON.stringify({
  displayPreferences: Object.fromEntries(
    DEMO_USERS.map(({ id }) => [
      `${id}:jellymorph-defaults:jellymorph`,
      { Id: 'jellymorph-defaults', Client: 'jellymorph', CustomPrefs: EVERYTHING },
    ]),
  ),
});

/**
 * `test` for the functional specs: fails a test when the browser reports a Content Security
 * Policy violation. `vite preview` sends no CSP; the container run (E2E_BASE_URL, see
 * scripts/test-container.ts) does, so the same tests prove that the policy fits the app.
 *
 * Since 1.11 the home page starts with a few areas only. The specs look at every one of them, so
 * they find an old default for everybody; `test.use({ everyHomeArea: false })` leaves it out.
 */
export const test = base.extend<{ cspGuard: undefined; everyHomeArea: boolean }>({
  everyHomeArea: [true, { option: true }],
  context: async ({ context, everyHomeArea }, use) => {
    if (everyHomeArea)
      await context.addInitScript((stored) => {
        const key = 'jellymorph.demo.preferences';
        if (localStorage.getItem(key) === null) localStorage.setItem(key, stored);
      }, STORED_PREFERENCES);
    await use(context);
  },
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
          violations.push(message.text());
        }
      });
      await use(undefined);
      expect(violations, 'Content Security Policy violations').toEqual([]);
    },
    { auto: true },
  ],
});
