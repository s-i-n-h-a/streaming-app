import { test, expect } from '@playwright/test';

async function mockConnection(page, { effectiveType = '4g', downlink = 10, saveData = false } = {}) {
  await page.addInitScript(settings => {
    const connection = new EventTarget();
    Object.assign(connection, settings);
    Object.defineProperty(navigator, 'connection', { configurable: true, value: connection });
    window.setTestConnection = values => {
      Object.assign(connection, values);
      connection.dispatchEvent(new Event('change'));
    };
  }, { effectiveType, downlink, saveData });
}

const bunnyArt = page => page.locator('img[src*="/artwork/optimized/big-buck-bunny-"]').first();

test('keeps loaded artwork when the connection improves and uses the new quality for newly displayed artwork', async ({ page }) => {
  await mockConnection(page, { effectiveType: '2g', downlink: 0.3 });
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [] }));
  await page.goto('/');
  const image = bunnyArt(page);
  await expect(image).toHaveAttribute('src', /big-buck-bunny-low\.webp$/);
  await expect.poll(() => image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
  await page.evaluate(() => window.setTestConnection({ effectiveType: '4g', downlink: 10 }));
  await expect(image).toHaveAttribute('src', /big-buck-bunny-low\.webp$/);
  await page.getByRole('button', { name: 'More info' }).click();
  await expect(bunnyArt(page)).toHaveAttribute('src', /big-buck-bunny-standard\.webp$/);
});

test('a slower connection leaves loaded artwork unchanged and affects newly displayed artwork', async ({ page }) => {
  await mockConnection(page);
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [] }));
  await page.goto('/');
  const image = bunnyArt(page);
  await expect(image).toHaveAttribute('src', /big-buck-bunny-standard\.webp$/);
  await expect.poll(() => image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
  await page.evaluate(() => window.setTestConnection({ effectiveType: '2g', downlink: 0.3 }));
  await expect(image).toHaveAttribute('src', /big-buck-bunny-standard\.webp$/);
  await page.getByRole('button', { name: 'More info' }).click();
  await expect(bunnyArt(page)).toHaveAttribute('src', /big-buck-bunny-low\.webp$/);
});

test('data saver chooses compressed artwork and local covers use their variants', async ({ page }) => {
  await mockConnection(page, { saveData: true });
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [{
    id: 'local-video-0123456789abcdef01234567', kind: 'video', title: 'Local Film',
    demo: false, adaptive: null, renditions: {}, coverImage: '/original.jpg',
    coverImages: { low: '/artwork/optimized/sintel-low.webp', standard: '/artwork/optimized/sintel-standard.webp' },
  }] }));
  await page.goto('/');
  await expect(bunnyArt(page)).toHaveAttribute('src', /-low\.webp$/);
  const localCard = page.getByRole('article').filter({ has: page.getByRole('button', { name: 'View Local Film' }) }).first();
  await expect(localCard.locator('img')).toHaveAttribute('src', /sintel-low\.webp$/);
  await expect.poll(() => localCard.locator('img').evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
});

test('uses standard-quality artwork when network information is unavailable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined }));
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [] }));
  await page.goto('/');
  await expect(bunnyArt(page)).toHaveAttribute('src', /-standard\.webp$/);
});
