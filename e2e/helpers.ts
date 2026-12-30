import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PROFILE_PAGE_HEADING = 'Profil auswählen';

/** Opens the app in demo mode and waits until the first screen is interactive. */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('.boot-splash')).toHaveCount(0, { timeout: 15_000 });
}

export async function signInAs(page: Page, name: string, password?: string): Promise<void> {
  await openApp(page);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  if (password !== undefined) {
    await page.getByLabel('Passwort', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  }
  await expectSignedIn(page, name);
}

/** The user menu button names the signed-in user once the app shell is shown. */
export async function expectSignedIn(page: Page, name: string, timeout = 10_000): Promise<void> {
  await expect(page.getByRole('button', { name: `${name} – Benutzermenü` })).toBeVisible({
    timeout,
  });
}

export async function openUserMenu(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Benutzermenü/ }).click();
}

/**
 * Waits until all short animations (entrances, fades) are done. Ambient motion is ignored: loops
 * and slow movements of five seconds or more (a picture settling, a carousel's time indicator).
 */
export async function waitForAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((animation) => {
        const timing = animation.effect?.getComputedTiming();
        return timing?.iterations !== Infinity && Number(timing?.duration ?? 0) < 5000;
      })
      .every((animation) => animation.playState === 'finished'),
  );
}

/** Waits for the pictures in the window; those outside it only load when they are scrolled into view. */
export async function waitForVisibleImages(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    [...document.images].every((image) => {
      if (image.complete) return true;
      const { top, right, bottom, left } = image.getBoundingClientRect();
      return bottom < 0 || top > window.innerHeight || right < 0 || left > window.innerWidth;
    }),
  );
}

/** Fails with the list of WCAG A/AA violations, if any. */
export async function expectNoA11yViolations(page: Page): Promise<void> {
  // Mid-animation text is semi-transparent and would fail the contrast check.
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
  expect(violations).toEqual([]);
}

export interface DemoItem {
  Id: string;
  Name: string;
  Type: string;
  SeriesId?: string;
  MediaStreams?: { Type: string; Codec: string; IsDefault: boolean }[];
  UserData?: { PlaybackPositionTicks: number; Played: boolean };
}

/** Asks the demo server (running in the page) for titles, like the app would. */
export async function demoItems(
  page: Page,
  type: 'Movie' | 'Series' | 'Episode',
): Promise<DemoItem[]> {
  return page.evaluate(async (itemType) => {
    const sessions = JSON.parse(localStorage.getItem('jellymorph.sessions') ?? '[]') as {
      accessToken: string;
    }[];
    const token = sessions[0]?.accessToken ?? '';
    const response = await fetch(
      `/demo-server/Items?includeItemTypes=${itemType}&recursive=true&sortBy=SortName&ApiKey=${token}`,
    );
    return ((await response.json()) as { Items: DemoItem[] }).Items;
  }, type);
}

/** H.264 with AAC sound and no default subtitles: plays directly in Chromium. */
export function directPlayable(item: DemoItem): boolean {
  const streams = item.MediaStreams ?? [];
  return (
    streams[0]?.Codec === 'h264' &&
    streams.some(
      (stream) => stream.Type === 'Audio' && stream.IsDefault && stream.Codec === 'aac',
    ) &&
    !streams.some((stream) => stream.Type === 'Subtitle' && stream.IsDefault)
  );
}

export const unwatched = (item: DemoItem) =>
  item.UserData?.PlaybackPositionTicks === 0 && !item.UserData.Played;

/** Picks a theme in the settings and waits until the whole app runs in it. */
export async function chooseTheme(page: Page, name: string, id: string): Promise<void> {
  await openUserMenu(page);
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await page
    .getByRole('radiogroup', { name: 'Theme' })
    .getByRole('radio', { name: new RegExp(name) })
    .click();
  await page.getByRole('button', { name: `${name} übernehmen` }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', id);
}

/**
 * Every keyframe or transition in the loaded style sheets that animates something other than
 * transform, opacity or filter (architecture §7.7). Visit the pages first so their styles load.
 */
export async function layoutAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const allowed = new Set(['transform', 'opacity', 'filter', 'translate', 'scale', 'rotate']);
    const found: string[] = [];
    const visit = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSKeyframesRule) {
          for (const frame of rule.cssRules) {
            const style = (frame as CSSKeyframeRule).style;
            for (let index = 0; index < style.length; index += 1) {
              const property = style.item(index);
              if (!allowed.has(property)) found.push(`@keyframes ${rule.name}: ${property}`);
            }
          }
        } else if (rule instanceof CSSStyleRule) {
          const properties = rule.style.transitionProperty;
          if (properties && rule.style.transitionDuration !== '0s') {
            for (const property of properties.split(',').map((value) => value.trim())) {
              if (property && !allowed.has(property) && property !== 'none')
                found.push(`${rule.selectorText}: transition ${property}`);
            }
          }
        }
        if ('cssRules' in rule && !(rule instanceof CSSKeyframesRule)) {
          visit((rule as CSSGroupingRule).cssRules);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules);
      } catch {
        // Cross-origin sheets (fonts) cannot be read and contain no animations.
      }
    }
    return found;
  });
}
