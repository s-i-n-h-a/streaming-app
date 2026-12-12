import { test, expect } from '@playwright/test';

test('Big Buck Bunny displays English and Portuguese captions during playback', async ({ page, request }) => {
  const response = await request.get('/api/catalog?include=library');
  const entries = await response.json();
  const bunny = entries.find(entry => entry.title.toLowerCase() === 'big buck bunny' && !entry.demo);
  test.skip(!bunny?.captionTracks?.some(track => track.language === 'en') ||
    !bunny?.captionTracks?.some(track => track.language === 'pt'),
  'Requires the locally prepared Big Buck Bunny video and both subtitle files.');

  await page.goto('/');
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => element.readyState), { timeout: 30000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Subtitle and accessibility settings' }).click();
  const panel = page.getByRole('dialog', { name: 'Language and accessibility' });
  await panel.getByRole('switch', { name: 'Subtitles', exact: true }).click();
  await video.evaluate(element => { element.pause(); element.currentTime = 36.5; });
  await expect(page.getByLabel('Captions')).toHaveText('[Snoring]', { timeout: 30000 });
  await expect(page.getByLabel('Captions')).toBeVisible();
  await panel.getByLabel('Subtitle language').selectOption('pt');
  await expect(page.getByLabel('Captions')).toHaveText('[Ressonar]', { timeout: 30000 });
  await panel.getByRole('switch', { name: 'Subtitles', exact: true }).click();
  await expect(page.getByLabel('Captions')).toHaveCount(0);
});

test('captions appear above the player controls and follow playback', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Color and Motion' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => element.readyState), { timeout: 30000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Subtitle and accessibility settings' }).click();
  await page.getByRole('dialog', { name: 'Language and accessibility' })
    .getByRole('switch', { name: 'Subtitles', exact: true }).click();
  await video.evaluate(element => { element.pause(); element.currentTime = 3; });
  const captions = page.getByLabel('Captions');
  await expect(captions).toHaveText('[A steady tone plays.]', { timeout: 30000 });
  await expect(captions).toBeVisible();
  const [captionBox, controlsBox] = await Promise.all([
    captions.boundingBox(), page.getByLabel('Playback position').boundingBox(),
  ]);
  expect(captionBox.y + captionBox.height).toBeLessThan(controlsBox.y);
  await video.evaluate(element => { element.currentTime = 15; });
  await expect(captions).toHaveText('[The steady tone continues.]', { timeout: 30000 });
});
