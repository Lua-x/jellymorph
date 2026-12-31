import { expect, test } from './fixtures';

/**
 * The first start of a container with a volume at /config: one device enters the server, the
 * container keeps it. The container is played here; scripts/test-container.ts tests the real one.
 */
test('the server is entered once and counts for every device', async ({ page }) => {
  let chosen = false;
  let sent: string[] = [];
  await page.route('**/config.js', async (route) => {
    if (chosen) return route.fallback();
    await route.fulfill({
      contentType: 'text/javascript',
      body: 'window.__APP_CONFIG__ = { setup: true, defaultTheme: "default", appTitle: "Jellymorph" };',
    });
  });
  await page.route('**/setup/server', async (route) => {
    sent = (route.request().postData() ?? '').split('\n');
    await route.fulfill({ status: 201 });
  });
  await page.route('**/setup/status', async (route) => {
    chosen = sent.includes('http://192.168.1.10:8096/');
    const state = chosen ? 'ok' : 'unreachable';
    await route.fulfill({ json: { id: Number(sent[0]), state, version: '' } });
  });

  // Whatever page is opened first, the server comes before it.
  await page.goto('/search');
  await expect(page.getByText('gilt danach für alle Geräte')).toBeVisible();
  const address = page.getByLabel('Server-Adresse');
  await address.fill('localhost');
  await address.press('Enter');
  await expect(page.getByText('klappt „localhost“ hier nicht')).toBeVisible();

  await address.fill('192.168.1.10');
  await address.press('Enter');
  // The page starts over with the server (here the demo server) and asks who is there.
  await expect(page.getByRole('heading', { name: 'Profil auswählen' })).toBeVisible();
});
