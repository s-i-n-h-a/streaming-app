import { expect, test } from '@playwright/test';

const name = 'Recommended for you';
const shelf = page => page.getByRole('heading', { name, level: 2 }).locator('../..');

test('playing a movie changes the recommendations and keeps their order after reload and See all', async ({ page, request }) => {
  const response = await request.get('/api/catalog?include=library');
  const catalogue = await response.json();
  await page.route('**/api/catalog?include=library', route => route.fulfill({
    json: [...catalogue, {
      id: 'local-video-0123456789abcdef01234567', kind: 'video', demo: false, title: 'Motion Study', genre: 'Animation',
    }],
  }));
  await page.goto('/');
  await expect(shelf(page).getByRole('article').first()).toContainText('Big Buck Bunny');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect.poll(() => page.locator('video').evaluate(video => video.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Back to Home' }).click();

  await expect(shelf(page).getByRole('article').first()).toContainText('Caminandes');
  await expect(shelf(page).getByRole('button', { name: 'View Big Buck Bunny', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(shelf(page).getByRole('article').first()).toContainText('Caminandes');
  await shelf(page).getByRole('button', { name: 'See all' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText('Caminandes');
  await expect(page.getByRole('button', { name: 'View Big Buck Bunny', exact: true })).toHaveCount(0);
});

test('recent viewing gets more weight and watched titles are excluded', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('viewing-activity', JSON.stringify([
      { id: 'vid-01', title: 'Big Buck Bunny', genre: 'Animation', category: 'Film', episode: null, playedAt: '2026-01-01T10:00:00Z' },
      { id: 'vid-02', title: 'Sintel', genre: 'Fantasy', category: 'Film', episode: null, playedAt: '2026-01-02T10:00:00Z' },
    ]));
  });
  await page.goto('/');
  await expect(shelf(page).getByRole('article').first()).toContainText('Spring');
  await expect(shelf(page).getByRole('article').nth(1)).toContainText('Caminandes');
  await expect(shelf(page).getByRole('button', { name: /View (Big Buck Bunny|Sintel)/ })).toHaveCount(0);
});
