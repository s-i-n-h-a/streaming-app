import { expect, test } from '@playwright/test';

async function mockAccount(page, positions = {}) {
  await page.route('**/api/account', route => route.fulfill({ json: { account: { id: 'test-account', name: 'Alex' } } }));
  await page.route('**/api/viewer', route => route.fulfill({ json: { library: [], positions, activity: [], preferences: {} } }));
  await page.route('**/api/viewer/*', route => route.fulfill({ status: 204 }));
  await page.route('**/api/viewer/recommendations', route => route.fulfill({ json: [] }));
}

test('See all has a larger label, a chevron, and a lime hover color', async ({ page }) => {
  await mockAccount(page, { 'vid-01': { time: 12, duration: 30 } });
  await page.goto('/');
  const shelfHeading = page.getByRole('heading', { name: 'Continue watching', exact: true });
  const seeAll = shelfHeading.locator('..').getByRole('button', { name: 'See all', exact: true });
  await expect(seeAll).toHaveCSS('font-size', '16px');
  await expect(seeAll).toContainText('›');
  await seeAll.hover();
  await expect(seeAll).toHaveCSS('color', 'rgb(205, 241, 0)');
  await seeAll.click();
  await expect(page.getByRole('heading', { name: 'Continue watching', level: 1 })).toBeVisible();
  const back = page.getByRole('button', { name: 'Back', exact: true });
  await back.hover();
  await expect(back).toHaveCSS('color', 'rgb(205, 241, 0)');
  await expect(back).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('the navigation shows a bloom on an opaque background while scrolling', async ({ page }) => {
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(header).toHaveCSS('background-image', 'none');
  await page.evaluate(() => window.scrollTo(0, 500));
  await expect(header).toHaveCSS('background-color', 'rgb(0, 51, 57)');
  await expect(header).toHaveCSS('background-image', /radial-gradient/);
  await expect(header).toHaveCSS('backdrop-filter', 'none');
  await expect(header.getByRole('button', { name: 'Movies', exact: true })).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(header).toHaveCSS('background-image', 'none');
});

test('catalogue section headings have no divider and genre controls match Search titles', async ({ page }) => {
  await mockAccount(page);
  await page.goto('/');
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  const searchFrame = page.getByRole('searchbox', { name: 'Search titles' }).locator('..');
  for (const section of ['Movies', 'Series', 'My Library']) {
    await nav.getByRole('button', { name: section, exact: true }).click();
    const heading = page.getByRole('heading', { name: section, level: 1, exact: true });
    await expect(heading.locator('..')).toHaveCSS('border-bottom-width', '0px');
    if (section === 'My Library') continue;
    const genres = page.getByRole('combobox', { name: 'Filter by genre' });
    const frame = genres.locator('..');
    for (const property of ['height', 'border-radius', 'border-color', 'background-color']) {
      const expected = await searchFrame.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property);
      await expect(frame).toHaveCSS(property, expected);
    }
    await expect(genres).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await genres.hover();
    await expect(frame).toHaveCSS('border-color', 'rgb(205, 241, 0)');
  }

  await nav.getByRole('button', { name: 'Series', exact: true }).click();
  const genres = page.getByRole('combobox', { name: 'Filter by genre' });
  await genres.selectOption('Action');
  await expect(page.getByText('No titles found')).toBeVisible();
  await genres.selectOption('Animation');
  await page.getByRole('button', { name: 'View Caminandes' }).first().click();
  await expect(page.locator('main').getByText('Series', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('link', { name: 'Artwork credits' })).toHaveCount(0);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Artwork credits' })).toBeVisible();
});

test('responsive catalogue and account layouts fit the viewport with unboxed Hyperbloom mobile navigation', async ({ page }) => {
  await mockAccount(page, { 'vid-01': { time: 12, duration: 600 } });
  await page.route('**/api/collections', route => route.fulfill({ json: [{
    id: 'my-favorites', name: 'Favorites', description: 'Titles to watch again', items: ['vid-02'], isMine: true, ownerKnown: true,
  }] }));
  await page.route('**/api/account/logout', route => route.fulfill({ status: 204 }));
  const fitViewport = () => expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.goto('/');
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 500 ? 640 : 900 });
    const mobile = width < 1024;
    for (const section of ['Movies', 'Series', 'My Library']) {
      if (mobile) await page.getByRole('button', { name: 'Open navigation menu' }).click();
      const nav = page.getByRole('navigation', { name: mobile ? 'Mobile navigation' : 'Primary navigation' });
      await nav.getByRole('button', { name: section, exact: true }).click();
      await expect(page.getByRole('heading', { name: section, level: 1, exact: true })).toBeVisible();
      await fitViewport();
    }
    const collection = page.getByRole('button', { name: 'Favorites', exact: true });
    await expect(collection).toBeVisible();
    await expect(collection.locator('img')).toHaveCount(0);
    expect((await collection.boundingBox()).height).toBeLessThan(110);

    if (mobile) {
      await page.getByRole('button', { name: 'Open navigation menu' }).click();
      const menu = page.getByRole('dialog', { name: 'Site menu' });
      await expect(menu).toHaveCSS('background-image', /radial-gradient/);
      const active = menu.getByRole('button', { name: 'My Library', exact: true });
      await expect(active).toHaveAttribute('aria-current', 'page');
      await expect(active).toHaveCSS('border-bottom-width', '0px');
      await expect(active).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(active.locator('span')).toHaveCSS('color', 'rgb(205, 241, 0)');
      await menu.getByRole('button', { name: 'Close navigation' }).click();
    }

    await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByText('Signed in as Alex', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out of Floppy', exact: true })).toBeVisible();
    await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
    await fitViewport();
  }
});

test('continue watching cards have headroom for their hover lift', async ({ page }) => {
  await mockAccount(page, { 'vid-01': { time: 12, duration: 600 } });
  await page.goto('/');
  const heading = page.getByRole('heading', { name: 'Continue watching', exact: true });
  const row = heading.locator('..').locator('..').locator('div.overflow-x-auto').first();
  const card = row.getByRole('article').first();
  const before = await card.boundingBox();
  await card.hover();
  const after = await card.boundingBox();
  const rowBox = await row.boundingBox();
  expect(after.y).toBeLessThan(before.y);
  expect(after.y).toBeGreaterThanOrEqual(rowBox.y);
});
