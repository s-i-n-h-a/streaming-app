import { expect, test } from '@playwright/test';

async function openDemo(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  return page.getByRole('dialog', { name: 'Big Buck Bunny' });
}

test('fullscreen keeps playback running and reveals controls when the pointer moves', async ({ page }) => {
  const player = await openDemo(page);
  const video = player.locator('video');
  const goBack = player.getByRole('button', { name: 'Go back' });
  const title = player.getByText('Big Buck Bunny', { exact: true });
  const header = goBack.locator('..');
  await expect(header).toHaveCSS('background-image', /radial-gradient/);
  const [exitBox, titleBox] = await Promise.all([goBack.boundingBox(), title.boundingBox()]);
  expect(titleBox.x - (exitBox.x + exitBox.width)).toBeGreaterThanOrEqual(24);
  await goBack.hover();
  await expect(goBack).toHaveCSS('color', 'rgb(205, 241, 0)');

  await player.getByRole('button', { name: 'Enter fullscreen' }).click();
  await expect.poll(() => video.evaluate(element => document.fullscreenElement?.contains(element))).toBe(true);
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBeGreaterThan(0);
  await page.mouse.move(350, 240);
  const controls = player.locator('.player-controls');
  await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
  await expect(header).toHaveCSS('opacity', '0');
  expect(await video.evaluate(element => element.paused)).toBe(false);

  await page.mouse.move(350, 240);
  await expect(controls).toHaveCSS('opacity', '1');
  await expect(header).toHaveCSS('opacity', '1');
  const fullscreenExit = player.getByRole('button', { name: 'Exit fullscreen' });
  await fullscreenExit.hover();
  await expect(fullscreenExit).toHaveCSS('color', 'rgb(205, 241, 0)');
  await fullscreenExit.click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await expect(player.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
  await goBack.click();
  await expect(player).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Big Buck Bunny', level: 1 })).toBeVisible();
});

test('the playback prompt expires and can also be dismissed immediately', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error('Autoplay blocked for this test'));
  });
  const player = await openDemo(page);
  const notice = player.getByRole('status').filter({ hasText: 'Press play to start playback.' });
  await expect(notice).toBeVisible();
  await expect(notice).toHaveCount(0, { timeout: 6500 });

  await player.getByRole('button', { name: 'Play', exact: true }).first().click();
  await expect(notice).toBeVisible();
  await player.getByRole('button', { name: 'Dismiss' }).click();
  await expect(notice).toHaveCount(0);
});
