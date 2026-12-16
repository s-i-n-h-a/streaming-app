import { expect, test } from '@playwright/test';

test('Floppy only lists videos on the web and gates saved titles to accounts', async ({ page, request }) => {
  const response = await request.get('/api/catalog?include=library');
  expect(response.ok()).toBe(true);
  const titles = await response.json();
  expect(titles).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'demo-video' })]));
  expect(titles.every(title => title.kind === 'video')).toBe(true);
  expect((await request.get('/media/audio/best')).status()).toBe(404);

  await page.addInitScript(() => {
    localStorage.setItem('saved-library', JSON.stringify(['aud-01', 'vid-03']));
    localStorage.setItem('watch-positions', JSON.stringify({ 'vid-01': { time: 12, duration: 30 } }));
    localStorage.setItem('viewing-activity', JSON.stringify([
      { id: 'vid-01', title: 'Big Buck Bunny', genre: 'Animation', category: 'Film', episode: null, playedAt: new Date().toISOString() },
    ]));
  });
  await page.route('**/api/catalog?include=library', route => route.fulfill({
    json: [...titles, { id: 'local-audio-0123456789abcdef01234567', title: 'Imported Podcast', kind: 'audio', demo: false }],
  }));
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Podcasts' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Preserve This Podcast|plain\.txt podcast|Sound Check|Imported Podcast/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Continue watching', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Recommended for you', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { name: 'My Library', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close account dialog' }).click();
  await page.getByRole('button', { name: 'More info' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close account dialog' }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  const mobile = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(mobile.getByRole('button', { name: 'Movies' })).toBeVisible();
  await expect(mobile.getByRole('button', { name: 'Podcasts' })).toHaveCount(0);
});

test('the sign in button matches the search field and opens the sign-in view', async ({ page }) => {
  await page.goto('/');
  const account = page.locator('header').getByRole('button', { name: 'Sign in', exact: true });
  const searchFrame = page.getByPlaceholder('Search titles').locator('..');
  await expect(searchFrame).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(account).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  for (const property of ['background-color', 'background-image', 'border-color', 'border-radius', 'height']) {
    const searchStyle = await searchFrame.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);
    await expect(account).toHaveCSS(property, searchStyle);
  }
  await searchFrame.hover();
  await expect(searchFrame).toHaveCSS('border-color', 'rgb(205, 241, 0)');
  await account.hover();
  await expect(account).toHaveCSS('border-color', 'rgb(205, 241, 0)');
  await account.click();
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Display name')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Register a new account', exact: true })).toBeVisible();
  await expect(page.getByLabel('Display name')).toBeVisible();
  await page.getByRole('button', { name: 'Close account dialog' }).click();
  await account.click();
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await expect(page.getByLabel('Display name')).toHaveCount(0);
});

test('keeps only one The Daily Dweebs when a local imported copy exists', async ({ page }) => {
  await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [{
    id: 'local-video-3f2c361ec375ce51b1035c50',
    kind: 'video',
    title: 'The Daily Dweebs',
    demo: false,
    adaptive: null,
    renditions: { '1080p': { file: '/sample-1080.mp4', bytes: 100, playlist: '' } },
  }] }));
  await page.route('**/sample-1080.mp4', route => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Movies', exact: true }).click();
  await expect(page.getByRole('button', { name: 'View The Daily Dweebs' })).toHaveCount(1);
});
