import { expect, test } from '@playwright/test';

const name = 'Recommended for you';
const shelf = page => page.getByRole('heading', { name, level: 2 }).locator('../..');

test('personalized recommendations load from the signed-in viewer account', async ({ page }) => {
  let watched = false;
  const viewer = { library: [], positions: {}, activity: [], preferences: {} };
  await page.route('**/api/account', route => route.fulfill({ json: { account: { id: 'test-account', name: 'Alex' } } }));
  await page.route('**/api/viewer', route => route.fulfill({ json: viewer }));
  await page.route('**/api/viewer/*', route => route.fulfill({ status: 204 }));
  await page.route('**/api/viewer/history', route => {
    watched = true;
    viewer.activity = [route.request().postDataJSON()];
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/viewer/recommendations', route => route.fulfill({
    json: watched ? ['vid-03', 'vid-02'] : ['vid-01', 'vid-02'],
  }));
  await page.goto('/');
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
  await expect(shelf(page).getByRole('article').first()).toContainText('Big Buck Bunny');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect.poll(() => page.locator('video').evaluate(video => video.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(shelf(page).getByRole('article').first()).toContainText('Caminandes');
  await page.reload();
  await expect(shelf(page).getByRole('article').first()).toContainText('Caminandes');
  await shelf(page).getByRole('button', { name: 'See all' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText('Caminandes');
});

test('guest activity does not create personalized recommendations', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('viewing-activity', JSON.stringify([
      { id: 'vid-01', title: 'Big Buck Bunny', genre: 'Animation', category: 'Film', episode: null, playedAt: '2026-01-01T10:00:00Z' },
      { id: 'vid-02', title: 'Sintel', genre: 'Fantasy', category: 'Film', episode: null, playedAt: '2026-01-02T10:00:00Z' },
    ]));
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0);
});
