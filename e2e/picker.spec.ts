import { expect, test, type Page } from './fixtures';
import { demoItems, expectNoA11yViolations, layoutAnimations, signInAs } from './helpers';

/** The picker wheel (phase 20): choose libraries, spin, watch what comes up. */

const wheel = (page: Page) => page.getByRole('list', { name: 'Titel auf dem Rad' });
const spin = (page: Page) => page.getByRole('button', { name: 'Drehen' });
const result = (page: Page) =>
  page.locator('main').getByRole('region').getByRole('heading', { level: 2 });
const chip = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Auf dem Rad' }).getByRole('button', { name, exact: true });

/** How many titles can come up, as the page says. */
async function total(page: Page): Promise<number> {
  const text = await page.getByText(/^[\d.]+ Titel (kann|können) drankommen\.$/).textContent();
  return Number(text?.replace(/\D/g, ''));
}

async function titles(page: Page): Promise<string[]> {
  await expect(wheel(page).getByRole('listitem').first()).toBeVisible();
  return wheel(page).getByRole('listitem').allTextContents();
}

/** The title whose segment is under the pointer, measured on the screen. */
async function underPointer(page: Page): Promise<string | null> {
  return wheel(page).evaluate((list) => {
    const center = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    const hub = center(list);
    const offsets = [...list.children].map((label) => {
      const { x, y } = center(label);
      return { name: label.textContent, off: Math.abs(Math.atan2(x - hub.x, hub.y - y)) };
    });
    return offsets.sort((a, b) => a.off - b.off)[0]?.name ?? null;
  });
}

test.beforeEach(async ({ page }) => {
  await signInAs(page, 'Alex');
});

test('the wheel stops at a title, and going back finds it again', async ({ page }) => {
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('link', { name: 'Zufall' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Was schauen wir heute?' }),
  ).toBeVisible();
  expect(await titles(page)).toHaveLength(24);

  await spin(page).click();
  await expect(page.getByText('Das Rad dreht sich …')).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await expect(result(page)).toBeInViewport({ timeout: 10_000 });
  // The turned wheel must not make the page wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
  const picked = (await result(page).textContent()) ?? '';
  const onWheel = await titles(page);
  expect(onWheel).toHaveLength(24);
  expect(onWheel).toContain(picked);
  expect(await underPointer(page)).toBe(picked);
  await expect(page.getByRole('status').filter({ hasText: `Ausgewählt: ${picked}` })).toHaveCount(
    1,
  );

  await page.getByRole('link', { name: 'Details' }).click();
  await expect(page.getByRole('heading', { level: 1, name: picked })).toBeVisible();
  await page.goBack();
  await expect(result(page)).toHaveText(picked);
  expect(await titles(page)).toEqual(onWheel);
  expect(await underPointer(page)).toBe(picked);

  await page.getByRole('button', { name: 'Abspielen' }).click();
  await expect(page).toHaveURL(/\/play\//);
});

test('the picture of the drawn title lies behind the page', async ({ page }) => {
  // The id of the title whose picture is there, and whether it can be seen.
  const pictures = () =>
    page.locator('[data-backdrop]').evaluateAll((layers) =>
      layers.map((layer) => ({
        id: /Items\/(\w+)\//.exec(layer.querySelector('img')?.src ?? '')?.[1],
        shown: Number(getComputedStyle(layer).opacity) > 0.3,
      })),
    );
  const featured = page.getByRole('region', { name: 'Empfohlen' }).getByRole('link').first();
  const before = (await featured.getAttribute('href'))?.split('/').at(-1);
  await page.goto('/picker');
  await titles(page);
  // One of the home page's titles until something is drawn.
  await expect.poll(pictures).toEqual([{ id: before, shown: true }]);

  await spin(page).click();
  await expect.poll(async () => (await pictures()).some(({ shown }) => shown)).toBe(false);
  await expect(result(page)).toBeInViewport({ timeout: 10_000 });
  const picked = new URL(page.url()).searchParams.get('pick');
  await expect.poll(pictures).toEqual([{ id: picked, shown: true }]);
});

test('only the chosen libraries take part', async ({ page }) => {
  const movies = new Set((await demoItems(page, 'Movie')).map((movie) => movie.Name));
  await page.goto('/picker');
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Sammlungen')).toHaveCount(0);

  await chip(page, 'Filme').click();
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await titles(page)).every((name) => movies.has(name))).toBe(true);
  // Not only the ones on the wheel can come up, but all of them.
  expect(await total(page)).toBe(movies.size);

  await chip(page, 'Serien').click();
  await expect.poll(() => total(page)).toBeGreaterThan(movies.size);
  const both = await total(page);
  await chip(page, 'Filme').click();
  await expect.poll(() => total(page)).toBe(both - movies.size);
  expect((await titles(page)).filter((name) => movies.has(name))).toEqual([]);

  await page.reload();
  await expect(chip(page, 'Serien')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Anime')).toHaveAttribute('aria-pressed', 'false');
  await chip(page, 'Serien').click();
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'true');
});

test('what has been watched stays out, also next time', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const movies = await demoItems(page, 'Movie');
  const watched = new Set(
    movies.filter(({ UserData }) => UserData?.Played).map(({ Name }) => Name),
  );
  await page.goto('/picker');
  await expect(chip(page, 'Nur Ungesehenes')).toHaveAttribute('aria-pressed', 'false');
  await chip(page, 'Filme').click();
  await expect.poll(() => total(page)).toBe(movies.length);

  await chip(page, 'Nur Ungesehenes').click();
  await expect.poll(() => total(page)).toBe(movies.length - watched.size);
  for (let round = 0; round < 6; round += 1) {
    expect((await titles(page)).filter((name) => watched.has(name))).toEqual([]);
    await spin(page).click();
  }

  // A setting of the user, unlike the libraries.
  await page.goto('/picker');
  await expect(chip(page, 'Nur Ungesehenes')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Filme')).toHaveAttribute('aria-pressed', 'false');
});

test('a small library shrinks with every title watched, until none is left', async ({ page }) => {
  test.slow();
  await page.goto('/picker');
  await chip(page, 'Anime').click();
  await chip(page, 'Nur Ungesehenes').click();
  await expect.poll(() => total(page)).toBeLessThan(24);
  const all = await titles(page);
  expect(all).toHaveLength(await total(page));

  const land = async () => {
    await spin(page).click();
    await expect(page.getByText('Das Rad dreht sich …')).toBeVisible();
    // Fewer titles than before must not end the spin early.
    await page.waitForTimeout(800);
    await expect(page.getByText('Das Rad dreht sich …')).toBeVisible();
    await expect(result(page)).toBeInViewport({ timeout: 10_000 });
    return (await result(page).textContent()) ?? '';
  };
  const first = await land();
  await page.getByRole('link', { name: 'Details' }).click();
  await page.getByRole('button', { name: 'Als gesehen markieren' }).click();
  await expect(page.getByRole('button', { name: 'Als ungesehen markieren' })).toBeVisible();
  await page.goBack();
  await expect(result(page)).toHaveText(first);

  expect(await land()).not.toBe(first);
  const second = await land();
  expect(await underPointer(page)).toBe(second);
  expect((await titles(page)).sort()).toEqual(all.filter((name) => name !== first).sort());

  await page.evaluate(async (names) => {
    const [session] = JSON.parse(localStorage.getItem('jellymorph.sessions') ?? '[]') as {
      accessToken: string;
    }[];
    const query = `ApiKey=${session?.accessToken ?? ''}`;
    const response = await fetch(
      `/demo-server/Items?includeItemTypes=Series&recursive=true&${query}`,
    );
    const { Items } = (await response.json()) as { Items: { Id: string; Name: string }[] };
    for (const { Id, Name } of Items)
      if (names.includes(Name))
        await fetch(`/demo-server/UserPlayedItems/${Id}?${query}`, { method: 'POST' });
  }, all);
  await page.reload();
  await expect(page.getByText('Alles schon gesehen')).toBeVisible();
  await chip(page, 'Nur Ungesehenes').click();
  await expect.poll(() => titles(page)).toHaveLength(all.length);
});

test('reduced motion shows the title at once, and another choice starts over', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/picker');
  const first = await titles(page);
  let last = '';
  // Again always means another title.
  for (let round = 0; round < 5; round += 1) {
    await spin(page).click();
    await expect(result(page)).not.toHaveText(last, { timeout: 1_000 });
    last = (await result(page).textContent()) ?? '';
    expect(await underPointer(page)).toBe(last);
  }
  await expectNoA11yViolations(page);

  // Every spin draws from all titles: others are on the wheel as soon as they have loaded.
  await expect(async () => {
    await spin(page).click();
    expect(await titles(page)).not.toEqual(first);
  }).toPass();

  await chip(page, 'Filme').click();
  await expect(page.getByRole('heading', { name: 'Unentschlossen?' })).toBeVisible();
});

test('works with the arrow keys alone @desktop-only', async ({ page }) => {
  // On a TV the libraries are closer to the wheel than the result is.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => {
    localStorage.setItem('jellymorph.settings', JSON.stringify({ deviceMode: 'tv' }));
  });
  await page.goto('/picker');
  await titles(page);
  await page.keyboard.press('ArrowDown');
  await expect(spin(page)).toBeFocused();
  await page.keyboard.press('Enter');
  const play = page.getByRole('button', { name: 'Abspielen' });
  await expect(play).toBeVisible({ timeout: 10_000 });
  await expect(spin(page)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(play).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(spin(page)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(
    page
      .getByRole('group', { name: 'Auf dem Rad' })
      .getByRole('button')
      .and(page.locator(':focus')),
  ).toHaveCount(1);
  expect(await layoutAnimations(page)).toEqual([]);
});
