import { expect, test, type Page } from './fixtures';
import { chooseTheme, demoItems, signInAs } from './helpers';

/**
 * Real libraries bring long texts and many entries (phase 12): descriptions with HTML line
 * breaks, a dozen tracks, ten libraries. Every theme keeps them readable.
 */

const THEMES = [
  { name: 'Classic', id: 'default' },
  { name: 'Neon Grid', id: 'neon-grid' },
  { name: 'Crimson', id: 'crimson' },
  { name: 'Glass', id: 'glass' },
  { name: 'Horizon', id: 'horizon' },
  { name: 'Constellation', id: 'constellation' },
  { name: 'Cobalt', id: 'cobalt' },
  { name: 'Onyx', id: 'onyx' },
  { name: 'Moon', id: 'moon' },
] as const;

async function useTheme(page: Page, theme: (typeof THEMES)[number]) {
  await signInAs(page, 'Alex');
  if (theme.id !== 'default') await chooseTheme(page, theme.name, theme.id);
}

/** Something wider than the screen makes phones zoom the whole page out (innerWidth grows). */
async function expectToFitTheScreen(page: Page) {
  const width = page.viewportSize()?.width ?? 0;
  expect(await page.evaluate(() => window.innerWidth)).toBe(width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
}

for (const theme of THEMES) {
  test(`${theme.name}: long descriptions and track lists are shortened`, async ({ page }) => {
    await useTheme(page, theme);
    const movie = (await demoItems(page, 'Movie')).find((item) => item.Name === 'Kupferherz');
    if (!movie) throw new Error('Kupferherz is missing in the demo');
    await page.goto(`/item/${movie.Id}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Kupferherz' })).toBeVisible();

    // The HTML of the metadata arrives as text with paragraphs, entities decoded.
    const main = page.locator('main');
    await expect(main).not.toContainText('<br>');
    await expect(main).toContainText('Restaurierung & Neuveröffentlichung');

    // Its age rating does not say its country, so the one chosen on the server decides: FSK blue.
    await expect(main.getByText('16', { exact: true }).first()).toHaveCSS(
      'background-color',
      'rgb(0, 164, 225)',
    );

    const more = page.getByRole('button', { name: 'Mehr anzeigen' }).first();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await more.click();
    const less = page.getByRole('button', { name: 'Weniger anzeigen' }).first();
    await expect(less).toHaveAttribute('aria-expanded', 'true');

    if (theme.id === 'horizon') await page.getByRole('tab', { name: 'Details' }).click();
    // Seven sound tracks: three shown, four behind the button; six subtitles: three and three.
    const audio = page.getByRole('button', { name: '+ 4 weitere' });
    await audio.scrollIntoViewIfNeeded();
    await expect(page.getByText('English - Kommentar - AAC Stereo')).toHaveCount(0);
    await audio.click();
    await expect(page.getByText('English - Kommentar - AAC Stereo')).toBeVisible();
    await expect(page.getByRole('button', { name: '+ 3 weitere' })).toBeVisible();
  });
}

for (const theme of THEMES) {
  test(`${theme.name}: titles name their picture and sound formats`, async ({ page }) => {
    await useTheme(page, theme);
    // The stage: its titles change every day, but all of them have a file. (Crimson's stage has
    // no facts at all.)
    if (theme.id !== 'crimson') {
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Empfohlen' })).toContainText(/4K|HD/);
    }

    const film = (await demoItems(page, 'Movie')).find((item) => item.Name === 'Echotal');
    if (!film) throw new Error('Echotal is missing in the demo');
    await page.goto(`/item/${film.Id}`);
    await expect(page.locator('main')).toContainText(
      /4K( \/ )?Dolby Vision( \/ )?HDR10\+( \/ )?Dolby Atmos/,
    );
    await expectToFitTheScreen(page);

    // A series has no file of its own: the episode that "Play" starts speaks for it.
    const series = (await demoItems(page, 'Series')).find((item) => item.Name === 'Hafenviertel');
    if (!series) throw new Error('Hafenviertel is missing in the demo');
    await page.goto(`/item/${series.Id}`);
    await expect(page.locator('main')).toContainText(/(HD|4K)( \/ )?(HDR10( \/ )?)?5\.1/);
    await expectToFitTheScreen(page);
  });
}

// Constellation and Onyx have a vertical panel on desktop instead of a bar.
const TOP_BARS = THEMES.filter((theme) => theme.id !== 'constellation' && theme.id !== 'onyx');

for (const theme of TOP_BARS) {
  test(`${theme.name}: libraries that do not fit move into "Mehr" @desktop-only`, async ({
    page,
  }) => {
    await useTheme(page, theme);
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' }).first();
    await expect(nav.getByRole('link', { name: 'Filme', exact: true })).toBeVisible();
    const list = nav.locator('ul').first();
    const overflows = () =>
      list.evaluate(
        (element) =>
          element.scrollWidth - element.clientWidth > 1 ||
          document.documentElement.scrollWidth > window.innerWidth,
      );

    // Tablets in portrait, down to the width where the phone layout takes over.
    const desktop = page.viewportSize();
    for (const width of [768, 650]) {
      await page.setViewportSize({ width, height: 1024 });
      await expect.poll(overflows, `${String(width)} px`).toBe(false);
    }
    if (desktop) await page.setViewportSize(desktop);

    // Much wider links stand in for many libraries or long names. Set through the CSSOM: the
    // container's Content Security Policy blocks injected style sheets.
    await page.evaluate(() => {
      for (const link of document.querySelectorAll<HTMLElement>('header nav a')) {
        link.style.setProperty('padding-inline', '4.5rem', 'important');
      }
    });
    const more = nav.getByRole('button', { name: 'Mehr' });
    await expect(more).toBeVisible();
    await expect.poll(overflows).toBe(false);
    // The libraries fold away before home and favorites do.
    await expect(nav.getByRole('link', { name: 'Favoriten' })).toBeVisible();

    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    const menu = page.locator(`[id="${(await more.getAttribute('aria-controls')) ?? ''}"]`);
    const folded = await menu.getByRole('link').allTextContents();
    expect(folded.length).toBeGreaterThan(0);
    for (const name of folded) {
      expect(['Filme', 'Serien', 'Anime', 'Sammlungen', 'Zufall']).toContain(name.trim());
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();

    await more.click();
    const target = folded[0]?.trim() ?? '';
    await menu.getByRole('link', { name: target }).click();
    await expect(page.getByRole('heading', { level: 1, name: target })).toBeVisible();
    await expect(menu).toBeHidden();
  });
}

/** Themes whose stage shows the titles of the day one after the other. */
const STAGES = THEMES.filter(({ id }) => !['default', 'neon-grid', 'crimson'].includes(id));

for (const theme of STAGES) {
  test(`${theme.name}: the stage keeps its height when the title changes`, async ({ page }) => {
    // The titles of this day need different amounts of room.
    await page.clock.setFixedTime(new Date('2026-12-24T15:00:00'));
    await useTheme(page, theme);
    await page.goto('/');
    const stage = page.getByRole('region', { name: 'Empfohlen' });
    await expect(stage.locator('button[aria-current="true"]')).toBeVisible();
    const heights = await stage.evaluate(async (element) => {
      await document.fonts.ready;
      const chooser = element
        .querySelector('button[aria-current="true"]')
        ?.closest('ol, [role="group"]');
      const measured: number[] = [];
      for (const button of chooser?.querySelectorAll('button') ?? []) {
        button.click();
        await new Promise((resolve) => setTimeout(resolve, 100));
        measured.push(Math.round(element.getBoundingClientRect().height));
      }
      return measured;
    });
    expect(heights).toHaveLength(6);
    expect(heights).toEqual(heights.map(() => heights[0]));
  });
}

for (const theme of THEMES) {
  test(`${theme.name}: home and series pages fit the width of the screen`, async ({ page }) => {
    await useTheme(page, theme);
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Weiterschauen', exact: true })).toBeVisible();
    await page.waitForTimeout(800);
    await expectToFitTheScreen(page);
    const series = (await demoItems(page, 'Episode'))[0]?.SeriesId;
    if (!series) throw new Error('No series in the demo');
    await page.goto(`/item/${series}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(800);
    await expectToFitTheScreen(page);
  });
}

for (const theme of THEMES) {
  test(`${theme.name}: a mouse can page through every sideways row @desktop-only`, async ({
    page,
  }) => {
    await useTheme(page, theme);
    const series = (await demoItems(page, 'Series')).find((item) => item.Name === 'Hafenviertel');
    if (!series) throw new Error('Hafenviertel is missing in the demo');
    let found = 0;
    // The series page so narrow that the cast of the demo does not fit either.
    for (const [path, width] of [
      ['/', 800],
      [`/item/${series.Id}`, 640],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      await page.waitForLoadState('networkidle');
      // Every list that goes on outside the window, marked so it can be found again.
      const rows = await page.locator('main :is(ul, ol)').evaluateAll(
        (lists) =>
          lists
            .filter((list) => getComputedStyle(list).overflowX === 'auto')
            .filter((list) => list.scrollWidth > list.clientWidth + 4)
            .map((list, index) => {
              list.setAttribute('data-sideways', String(index));
              return list;
            }).length,
      );
      found += rows;
      for (let index = 0; index < rows; index += 1) {
        const list = page.locator(`[data-sideways="${String(index)}"]`);
        const arrow = list.locator('..').getByRole('button', { name: 'Weiterblättern' });
        const before = await list.evaluate((element) => element.scrollLeft);
        await arrow.hover();
        await expect(arrow).toHaveCSS('opacity', '1');
        await arrow.click();
        await expect
          .poll(() => list.evaluate((element) => element.scrollLeft))
          .toBeGreaterThan(before);
      }
    }
    expect(found).toBeGreaterThan(0);
  });
}
