import { expect, test } from '@playwright/test';

test('the subtitle suggestion matches the player panel and can turn on captions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => ({ getTracks: () => [{ stop() {} }] }),
    });
    window.AudioContext = class {
      createAnalyser() {
        return { getFloatTimeDomainData: samples => samples.fill(0.1) };
      }
      createMediaStreamSource() { return { connect() {} }; }
      async resume() {}
      async close() {}
    };
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await page.getByRole('button', { name: 'Subtitle and accessibility settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Language and accessibility' });
  const settingsBackground = await settings.evaluate(element => getComputedStyle(element).backgroundImage);
  await expect(settings).toHaveCSS('backdrop-filter', 'none');
  await expect(settings).toHaveCSS('background-image', /radial-gradient/);
  await settings.getByRole('switch', { name: 'Noise-based subtitle suggestions' }).click();
  await page.keyboard.press('Escape');

  const suggestion = page.getByRole('region', { name: 'Subtitle suggestion' });
  await expect(suggestion).toBeVisible();
  await expect(suggestion).toHaveCSS('background-image', settingsBackground);
  await expect(suggestion).toHaveCSS('backdrop-filter', 'none');
  await expect(suggestion.getByRole('heading', { name: 'Subtitle suggestion' })).toHaveCSS('font-family', /^"DM Sans"/);
  await expect(suggestion.getByRole('button', { name: 'Not now' })).toBeVisible();
  await expect(suggestion.getByRole('status')).toContainText('background noise');
  const enable = suggestion.getByRole('button', { name: 'Turn on subtitles' });
  await expect(enable).toHaveCSS('background-color', 'rgb(205, 241, 0)');
  await enable.click();
  await expect(suggestion).toHaveCount(0);
  await page.locator('video').evaluate(video => { video.pause(); video.currentTime = 36.5; });
  await expect(page.getByLabel('Captions')).toHaveText('[Snoring]');
});
