import { expect, test } from '@playwright/test';

test('watch position persists and resumes a title', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => element.duration)).toBeGreaterThan(0);
  await video.evaluate(element => { element.currentTime = 12; });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('watch-positions') || '{}')['vid-01']?.time)).toBeGreaterThan(11);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect.poll(() => page.locator('video').evaluate(element => element.currentTime)).toBeGreaterThan(11);
});
