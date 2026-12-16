import { test, expect } from '@playwright/test';

async function playWithConnection(page, downloadBytesPerSecond) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 30,
    downloadThroughput: downloadBytesPerSecond,
    uploadThroughput: 1_000_000,
  });

  const completedSegments = [];
  page.on('response', response => {
    const match = response.url().match(/\/media\/hls\/[^/]+\/(360p|480p|720p|1080p)\/segment_\d+\.ts/);
    if (match && response.ok()) completedSegments.push(match[1]);
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const player = page.locator('video');
  await expect(player).toBeVisible();
  await page.getByRole('button', { name: 'Playback settings' }).click();
  await expect(page.getByLabel('Video quality')).toHaveValue('auto');
  await expect(page.getByRole('dialog', { name: 'Playback settings' }).getByText(/Playing at \d+p/)).toHaveCount(0);
  return { player, completedSegments };
}

test('Auto uses a lower rendition on a slow connection and playback advances', async ({ page }) => {
  const { player, completedSegments } = await playWithConnection(page, 105_000);
  await expect.poll(() => completedSegments.filter(level => level === '360p').length, { timeout: 90_000 })
    .toBeGreaterThanOrEqual(2);
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 30_000 }).toBeGreaterThan(3);
  await expect(page.getByText('Segmented playback is unavailable', { exact: false })).toHaveCount(0);
});

test('Auto can select a higher rendition on a fast connection', async ({ page }) => {
  const { player, completedSegments } = await playWithConnection(page, 10_000_000);
  await expect.poll(() => completedSegments.some(level => level === '1080p' || level === '720p'), { timeout: 45_000 }).toBe(true);
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 20_000 }).toBeGreaterThan(1);
  await expect(page.getByText('Segmented playback is unavailable', { exact: false })).toHaveCount(0);
});

test('switching quality preserves the playback position and paused state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const player = page.locator('video');
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 30_000 }).toBeGreaterThan(2);
  await player.evaluate(video => video.pause());
  const position = await player.evaluate(video => video.currentTime);
  await page.getByRole('button', { name: 'Playback settings' }).click();
  const quality = page.getByLabel('Video quality');
  await quality.selectOption('360p');
  await expect(quality).toHaveValue('360p');
  await expect.poll(() => player.evaluate(video => video.videoHeight), { timeout: 30_000 }).toBe(360);
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 30_000 }).toBeGreaterThan(position - 1);
  expect(await player.evaluate(video => video.currentTime)).toBeLessThan(position + 1);
  expect(await player.evaluate(video => video.paused)).toBe(true);
  await quality.selectOption('auto');
  await expect(quality).toHaveValue('auto');
  await expect.poll(() => player.evaluate(video => video.readyState), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 30_000 }).toBeGreaterThan(position - 1);
  expect(await player.evaluate(video => video.paused)).toBe(true);
});

test('failed adaptive playlist falls back to the compressed file and continues playback', async ({ page }) => {
  await page.route('**/media/hls/*/master.m3u8', route => route.abort('failed'));
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const player = page.locator('video');
  await expect(page.getByText('Segmented playback is unavailable. Switched to the compressed file.'))
    .toBeVisible({ timeout: 60000 });
  await expect(player).toHaveAttribute('src', /\/(720p|1080p)\/stream\.mp4$/);
  await expect.poll(() => player.evaluate(video => video.currentTime), { timeout: 30000 }).toBeGreaterThan(1);
});
