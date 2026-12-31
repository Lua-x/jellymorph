import { expect, test, type Page } from './fixtures';
import {
  chooseTheme,
  demoItems,
  expectNoA11yViolations,
  expectSignedIn,
  openUserMenu,
  signInAs,
} from './helpers';

/**
 * Logos in place of the format labels (phase 22): administrators choose the files, every user
 * sees them. The shapes here are made up; Jellymorph brings no logos along.
 */

const shape = (name: string, width: number) => ({
  name,
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="20"><rect width="${String(width)}" height="20" rx="8"/></svg>`,
  ),
});

async function openSettings(page: Page) {
  await openUserMenu(page);
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Anordnung' })).toBeVisible();
}

const section = (page: Page) => page.getByRole('heading', { level: 2, name: 'Format-Logos' });
const logo = (page: Page, name: string) => page.locator('main').getByRole('img', { name });

/** The demo title in 4K with Dolby Vision, HDR10+ and Dolby Atmos. */
async function openMovie(page: Page) {
  const movie = (await demoItems(page, 'Movie')).find(({ Name }) => Name === 'Echotal');
  await page.goto(`/item/${movie?.Id ?? ''}`);
  await expect(page.locator('main').getByText('4K', { exact: true })).toBeVisible();
}

test("an administrator's logos take the place of the labels for every user", async ({ page }) => {
  await signInAs(page, 'Alex');
  await openSettings(page);
  await expect(section(page)).toBeVisible();
  await page
    .locator('input[type="file"]')
    .setInputFiles([
      shape('dolby-vision.svg', 120),
      shape('Dolby Atmos.svg', 40),
      shape('urlaub.svg', 40),
      { name: 'hdr10.png', mimeType: 'image/png', buffer: Buffer.from('no picture') },
    ]);
  await expect(page.getByText('Für 4 Benutzer gespeichert.')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Nicht übernommen: urlaub.svg, hdr10.png.');
  await expect(logo(page, 'Dolby Vision')).toBeVisible();
  await section(page).scrollIntoViewIfNeeded();
  await expectNoA11yViolations(page);
  // Nothing usable chosen: nothing is saved, and the page does not claim otherwise.
  await page.locator('input[type="file"]').setInputFiles([shape('urlaub.svg', 40)]);
  await expect(page.getByRole('alert')).toContainText('Nicht übernommen: urlaub.svg.');
  await expect(page.getByText('Für 4 Benutzer gespeichert.')).toHaveCount(0);

  await openMovie(page);
  await expect(logo(page, 'Dolby Vision')).toBeVisible();
  await expect(logo(page, 'Dolby Atmos')).toBeVisible();
  // The file's own proportions, and labels without a logo stay text.
  const box = await logo(page, 'Dolby Vision').boundingBox();
  expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(6, 1);
  await expect(page.locator('main').getByText('HDR10+', { exact: true })).toBeVisible();
  await expect(page.locator('main').getByText('Dolby Vision', { exact: true })).toHaveCount(0);
  await expectNoA11yViolations(page);

  await openUserMenu(page);
  await page.getByRole('button', { name: 'Profil wechseln' }).click();
  await page.getByRole('button', { name: /^Mika/ }).click();
  await page.getByLabel('Passwort', { exact: true }).fill('demo');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expectSignedIn(page, 'Mika');
  await openMovie(page);
  await expect(logo(page, 'Dolby Vision')).toBeVisible();
  // Only administrators choose them.
  await openSettings(page);
  await expect(section(page)).toHaveCount(0);
});

test('logos and the default arrangement leave each other alone, and a removed logo turns back into text', async ({
  page,
}) => {
  await signInAs(page, 'Alex');
  await openSettings(page);
  await page
    .locator('input[type="file"]')
    .setInputFiles([shape('dolby-vision.svg', 120), shape('dolby-atmos.svg', 40)]);
  await expect(page.getByText('Für 4 Benutzer gespeichert.')).toBeVisible();

  await page.getByRole('radio', { name: 'Alle (Vorgabe)' }).click();
  const genres = page
    .getByRole('list', { name: 'Startseite', exact: true })
    .getByRole('button', { name: '„Genres“ anzeigen' });
  await genres.click();
  await page.getByRole('button', { name: 'Für alle speichern' }).click();
  await expect(page.getByText('Für 4 Benutzer gespeichert.')).toHaveCount(2);

  const remove = page.getByRole('button', { name: 'Logo für Dolby Vision entfernen' });
  await remove.click();
  await expect(remove).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Logos auswählen' })).toBeFocused();
  await page.reload();
  await expect(logo(page, 'Dolby Atmos')).toBeVisible();
  await expect(genres).toHaveAttribute('aria-pressed', 'false');

  await openMovie(page);
  await expect(page.locator('main').getByText('Dolby Vision', { exact: true })).toBeVisible();
  await expect(logo(page, 'Dolby Vision')).toHaveCount(0);
  await expect(logo(page, 'Dolby Atmos')).toBeVisible();
});

// The other themes hand the box around their labels to the shared component; these two do not.
test('Neon Grid and Moon show the logos in frames of their own', async ({ page }) => {
  await signInAs(page, 'Alex');
  await openSettings(page);
  await page.locator('input[type="file"]').setInputFiles([shape('dolby-atmos.svg', 40)]);
  await expect(page.getByText('Für 4 Benutzer gespeichert.')).toBeVisible();
  for (const [name, id] of [
    ['Neon Grid', 'neon-grid'],
    ['Moon', 'moon'],
  ] as const) {
    await chooseTheme(page, name, id);
    await openMovie(page);
    await expect(logo(page, 'Dolby Atmos')).toBeVisible();
    await expectNoA11yViolations(page);
  }
});
