import { expect, test, type Page } from './fixtures';
import { demoItems, expectNoA11yViolations, layoutAnimations, signInAs } from './helpers';

/** The picker wheel (phase 20): choose libraries, spin, watch what comes up. */

const wheel = (page: Page) => page.getByRole('list', { name: 'Titel auf dem Rad' });
const spin = (page: Page) => page.getByRole('button', { name: 'Drehen' });
const result = (page: Page) =>
  page.locator('main').getByRole('region').getByRole('heading', { level: 2 });
const chip = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Auf dem Rad' }).getByRole('button', { name, exact: true });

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
  const onWheel = await titles(page);
  expect(onWheel).toHaveLength(12);

  await spin(page).click();
  await expect(page.getByText('Das Rad dreht sich …')).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await expect(result(page)).toBeInViewport({ timeout: 10_000 });
  // The turned wheel must not make the page wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
  const picked = (await result(page).textContent()) ?? '';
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

test('only the chosen libraries take part', async ({ page }) => {
  const movies = new Set((await demoItems(page, 'Movie')).map((movie) => movie.Name));
  await page.goto('/picker');
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Sammlungen')).toHaveCount(0);

  await chip(page, 'Filme').click();
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await titles(page)).every((name) => movies.has(name))).toBe(true);

  // Half of the wheel each.
  await chip(page, 'Serien').click();
  await expect
    .poll(async () => (await titles(page)).filter((name) => movies.has(name)).length)
    .toBe(6);

  await page.reload();
  await expect(chip(page, 'Serien')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Anime')).toHaveAttribute('aria-pressed', 'false');
  await chip(page, 'Serien').click();
  await chip(page, 'Filme').click();
  await expect(chip(page, 'Alle')).toHaveAttribute('aria-pressed', 'true');
});

test('reduced motion shows the title at once, and other titles start over', async ({ page }) => {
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

  await page.getByRole('button', { name: 'Andere Titel' }).click();
  await expect(page.getByRole('heading', { name: 'Unentschlossen?' })).toBeVisible();
  await expect.poll(() => titles(page)).not.toEqual(first);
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
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Andere Titel' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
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
