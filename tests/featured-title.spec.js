import { test, expect } from '@playwright/test';

test('featured Watch opens the locally available film', async ({ page }) => {
  const mediaUrl = '/media/hls/local-video-0123456789abcdef01234567-0123456789ab/720p/stream.mp4';
  await page.route('**/api/catalog?include=library', route => route.fulfill({
    json: [{
      id: 'local-video-0123456789abcdef01234567',
      kind: 'video',
      title: 'Big Buck Bunny',
      demo: false,
      adaptive: null,
      renditions: { '720p': { file: mediaUrl, bytes: 100, playlist: '' } },
    }],
  }));
  await page.route(`**${mediaUrl}`, route => route.abort());

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Big Buck Bunny', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect(page.locator('video')).toHaveAttribute('src', mediaUrl);
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
});

test('featured Watch links to the publisher when the film is unavailable locally', async ({ page }) => {
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [] }));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Watch', exact: true }))
    .toHaveAttribute('href', 'https://studio.blender.org/projects/big-buck-bunny/');
  await page.getByRole('button', { name: 'More info' }).click();
  await expect(page.getByRole('button', { name: 'Back to Home' })).toBeVisible();
});

test('viewers can switch subtitle language while captions are on', async ({ page }) => {
  const id = 'local-video-0123456789abcdef01234567';
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [{
    id, kind: 'video', title: 'Big Buck Bunny', demo: false, adaptive: null,
    renditions: { '720p': { file: '/sample.mp4', bytes: 100, playlist: '' } },
    captionTracks: [
      { language: 'en', label: 'English', url: `/media/captions/${id}/en.vtt` },
      { language: 'pt', label: 'Português', url: `/media/captions/${id}/pt.vtt` },
    ],
  }] }));
  await page.route('**/sample.mp4', route => route.abort());
  await page.route('**/media/captions/**/*.vtt', route => route.fulfill({
    contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nCaption\n',
  }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await page.getByRole('button', { name: 'Playback settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Playback settings' }).getByText('Subtitles')).toHaveCount(0);
  await page.getByRole('button', { name: 'Subtitle and accessibility settings' }).click();
  const panel = page.getByRole('dialog', { name: 'Language and accessibility' });
  await panel.getByRole('switch', { name: 'Subtitles', exact: true }).click();
  await expect(panel.getByRole('switch', { name: 'Subtitles', exact: true })).toBeChecked();
  await panel.getByLabel('Subtitle language').selectOption('pt');
  await expect(panel.getByLabel('Subtitle language')).toHaveValue('pt');
  await expect(page.locator('video track')).toHaveAttribute('srclang', 'pt');
  await expect.poll(() => page.locator('video track').evaluate(track => track.track.mode)).toBe('hidden');
});

test('player skips ten seconds with arrow keys, within the video bounds', async ({ page }) => {
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [{
    id: 'local-video-0123456789abcdef01234567', kind: 'video', title: 'Big Buck Bunny',
    demo: false, adaptive: null, renditions: { '720p': { file: '/sample.mp4', bytes: 100, playlist: '' } },
  }] }));
  await page.route('**/sample.mp4', route => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await video.evaluate(element => {
    let position = 15;
    Object.defineProperty(element, 'duration', { configurable: true, get: () => 30 });
    Object.defineProperty(element, 'currentTime', { configurable: true, get: () => position, set: value => { position = value; } });
  });
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBe(25);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBe(30);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBe(20);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBe(0);
  await page.getByLabel('Volume').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBe(0);
});
