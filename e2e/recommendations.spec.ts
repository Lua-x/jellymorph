import { expect, test, type Locator, type Page } from './fixtures';
import { chooseTheme, demoItems, expectNoA11yViolations, signInAs, unwatched } from './helpers';

/** The home page's recommendations and the thumbs they learn from (phase 23). */

test.use({ everyHomeArea: false });

const THEMES = [
  ['Classic', 'default'],
  ['Neon Grid', 'neon-grid'],
  ['Crimson', 'crimson'],
  ['Glass', 'glass'],
  ['Horizon', 'horizon'],
  ['Constellation', 'constellation'],
  ['Cobalt', 'cobalt'],
  ['Onyx', 'onyx'],
  ['Moon', 'moon'],
] as const;

const PICKS = /^(Für dich|Weil (du|dir) „.+“ (gesehen hast|gefällt)|Entdecken)$/;

interface HomeRow {
  name: string;
  /** Links of the row's cards, in order. */
  titles: string[];
}

/** The rows of the home page once the recommendations are there. */
async function homeRows(page: Page): Promise<HomeRow[]> {
  const read = () =>
    page.locator('main section[aria-labelledby]').evaluateAll((sections) =>
      sections.map((section) => ({
        name:
          document.getElementById(section.getAttribute('aria-labelledby') ?? '')?.firstChild
            ?.textContent ?? '',
        titles: [
          ...new Set(
            [...section.querySelectorAll('li a[href*="/item/"]')].map(
              (link) => new URL((link as HTMLAnchorElement).href).pathname,
            ),
          ),
        ],
      })),
    );
  let rows: HomeRow[] = [];
  await expect
    .poll(async () => {
      const before = JSON.stringify(rows);
      rows = await read();
      const discover = rows.find(({ name }) => name === 'Entdecken');
      return (discover?.titles.length ?? 0) > 0 && JSON.stringify(rows) === before;
    })
    .toBe(true);
  return rows;
}

const recommended = (rows: HomeRow[]) =>
  rows.filter(({ name }) => PICKS.test(name)).flatMap(({ titles }) => titles);

const like = (page: Page) => page.getByRole('button', { name: 'Gefällt mir', exact: true });
const dislike = (page: Page) => page.getByRole('button', { name: 'Gefällt mir nicht' });

/** Presses a thumb and waits until the server has it: opening another page would cut it off. */
async function rate(page: Page, thumb: Locator) {
  await Promise.all([page.waitForResponse(/\/Rating/), thumb.click()]);
}

for (const [name, id] of THEMES) {
  test(`${name}: a home page about what to watch next, and thumbs`, async ({ page, isMobile }) => {
    await signInAs(page, 'Alex');
    if (id !== 'default') await chooseTheme(page, name, id);
    await page.goto('/');
    const rows = (await homeRows(page)).map((row) => row.name);
    const kinds = rows.map((row) => (row.startsWith('Weil ') ? 'Weil …' : row));
    // The tiles below Cobalt's and Constellation's stage and Onyx's ranking belong to the theme;
    // on phones the tiles are the only way to the libraries.
    const tiles = id === 'constellation' ? 'Bibliotheken und Sammlungen' : 'Bibliotheken';
    const extra = [
      ...(isMobile || id === 'cobalt' || id === 'constellation' ? [tiles] : []),
      ...(id === 'onyx' ? ['Am besten bewertet'] : []),
    ];
    expect([...new Set(kinds)].sort()).toEqual(
      ['Weiterschauen', 'Nächste Folgen', 'Für dich', 'Weil …', 'Entdecken', ...extra].sort(),
    );

    const [episode] = await demoItems(page, 'Episode');
    await page.goto(`/item/${episode?.Id ?? ''}`);
    await expect(page.getByRole('button', { name: /^Favorit$|^Aus Favoriten/ })).toBeVisible();
    await expect(like(page)).toHaveCount(0);
    for (const [item] of [await demoItems(page, 'Series'), await demoItems(page, 'Movie')]) {
      await page.goto(`/item/${item?.Id ?? ''}`);
      await expect(dislike(page)).toBeVisible();
      await like(page).click();
      await expect(like(page)).toHaveAttribute('aria-pressed', 'true');
    }
    await expectNoA11yViolations(page);
  });
}

test('nothing is recommended twice, and nothing that was started or watched', async ({ page }) => {
  await signInAs(page, 'Alex');
  const titles = recommended(await homeRows(page));
  expect(titles.length).toBeGreaterThan(20);
  expect(new Set(titles).size).toBe(titles.length);
  const movies = await demoItems(page, 'Movie');
  const seen = movies.filter((movie) => !unwatched(movie)).map(({ Id }) => `/item/${Id}`);
  expect(titles.filter((title) => seen.includes(title))).toEqual([]);
});

test('after a film, the home page says what goes with it', async ({ page }) => {
  await signInAs(page, 'Alex');
  const forYou = (await homeRows(page)).find(({ name }) => name === 'Für dich')?.titles ?? [];
  const movie = (await demoItems(page, 'Movie')).find(({ Id }) => forYou.includes(`/item/${Id}`));
  if (!movie) throw new Error('no film in "Für dich"');
  await page.locator(`main a[href$="/item/${movie.Id}"]`).first().click();
  await expect(page.getByRole('heading', { level: 1, name: movie.Name })).toBeVisible();
  await page.getByRole('button', { name: 'Abspielen', exact: true }).click();
  // The demo clip takes a minute: watch its end only.
  const video = page.locator('video');
  await expect(video).toHaveJSProperty('paused', false);
  await video.evaluate((element: HTMLVideoElement) => {
    element.currentTime = 57;
  });
  await expect(page).toHaveURL(new RegExp(`/item/${movie.Id}$`), { timeout: 15_000 });
  await page.goBack();
  await expect
    .poll(async () => (await homeRows(page)).find((row) => row.name.startsWith('Weil'))?.name)
    .toBe(`Weil du „${movie.Name}“ gesehen hast`);
});

test('a thumbs down takes a title off the home page until it is taken back', async ({ page }) => {
  await signInAs(page, 'Alex');
  const before = await homeRows(page);
  const [title = ''] = before.find(({ name }) => name === 'Für dich')?.titles ?? [];

  await page.locator(`main a[href$="${title}"]`).first().click();
  await expect(dislike(page)).toHaveAttribute('aria-pressed', 'false');
  await rate(page, dislike(page));
  await expect(dislike(page)).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect
    .poll(async () => recommended(await homeRows(page)).includes(title), { timeout: 10_000 })
    .toBe(false);

  // Kept on the server: a fresh start knows it, and the detail page shows it.
  await page.goto(title);
  await expect(dislike(page)).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/');
  expect(recommended(await homeRows(page))).not.toContain(title);

  // Only one of the two at a time; pressing the active one takes the rating back.
  await page.goto(title);
  await rate(page, like(page));
  await expect(like(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(dislike(page)).toHaveAttribute('aria-pressed', 'false');
  await rate(page, like(page));
  await expect(like(page)).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/');
  await expect.poll(async () => await homeRows(page), { timeout: 10_000 }).toEqual(before);
});
