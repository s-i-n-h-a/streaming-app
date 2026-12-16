import { expect, test } from '@playwright/test';

async function expectPageTitle(page, name) {
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveText(name);
  await expect(heading).toHaveCSS('font-family', /^"Brush Blitz"/);
  const otherHeadings = await page.locator('h2, h3, h4, h5, h6').evaluateAll(headings =>
    headings.some(heading => getComputedStyle(heading).fontFamily.startsWith('"Brush Blitz"')));
  expect(otherHeadings).toBe(false);
}

test('the catalogue has one page heading in Home, search, details, and collections', async ({ page }) => {
  await page.route('**/api/account', route => route.fulfill({ json: { account: { id: 'test-account', name: 'Alex' } } }));
  await page.route('**/api/viewer', route => route.fulfill({ json: { library: [], positions: {}, activity: [], preferences: {} } }));
  await page.route('**/api/viewer/*', route => route.fulfill({ status: 204 }));
  await page.route('**/api/viewer/recommendations', route => route.fulfill({ json: [] }));
  await page.route('**/api/collections', route => route.fulfill({
    json: [{ id: 'public-films', name: 'Public films', description: '', items: ['vid-01'], isMine: false, ownerKnown: true }],
  }));
  await page.goto('/');
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
  await expectPageTitle(page, 'Big Buck Bunny');
  await page.getByRole('searchbox', { name: 'Search titles' }).fill('Sintel');
  await expectPageTitle(page, 'Search results for “Sintel”');
  await page.getByRole('button', { name: 'View Sintel', exact: true }).click();
  await expectPageTitle(page, 'Sintel');
  await expect(page.getByRole('heading', { name: 'Sintel', level: 1 })).toBeFocused();

  await page.goto('/?explore=1&collection=public-films');
  await expect(page).toHaveURL(/collection=public-films/);
  await expect(page.getByRole('heading', { name: 'Public films', level: 2 })).toBeVisible();
  await expectPageTitle(page, 'Explore collections');
  await expect(page.getByRole('heading', { name: 'In this collection', level: 3 })).toBeVisible();

  await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByText('Signed in as Alex', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit plan' })).toHaveCount(0);
});

test('keyboard users can skip navigation and close the mobile menu with focus restored', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Site menu' });
  await expect(dialog.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.getByRole('main').evaluate(main => main.focus());
  await expect(dialog.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(menu).toBeFocused();
});

test('the keyboard can close the video player and return to Watch', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  const watch = page.getByRole('button', { name: 'Watch', exact: true });
  await watch.focus();
  await page.keyboard.press('Enter');
  const player = page.getByRole('dialog', { name: 'Big Buck Bunny' });
  await expect(player.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
  await page.getByRole('main').evaluate(main => main.focus());
  await expect(player.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
  const settings = player.getByRole('button', { name: 'Playback settings', exact: true });
  await settings.focus();
  await page.keyboard.press('Enter');
  await expect(player.getByRole('button', { name: 'Close settings' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(player).toHaveCount(0);
  await expect(watch).toBeFocused();
});

test('the seek slider exposes the elapsed time and duration and moves one second per arrow press', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const seek = page.getByRole('slider', { name: 'Playback position' });
  await expect(seek).toBeEnabled();
  await page.locator('video').evaluate(video => video.pause());
  await seek.focus();
  await page.keyboard.press('Home');
  await expect(seek).toHaveAttribute('aria-valuetext', /^0 seconds of /);
  await page.keyboard.press('ArrowRight');
  await expect(seek).toHaveAttribute('aria-valuetext', /^1 second of /);
  await page.keyboard.press('ArrowRight');
  await expect(seek).toHaveAttribute('aria-valuetext', /^2 seconds of /);
});

test('language settings keep audio and subtitle controls without audio descriptions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny', exact: true }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await page.getByRole('button', { name: 'Subtitle and accessibility settings' }).click();
  const panel = page.getByRole('dialog', { name: 'Language and accessibility' });
  await expect(panel.getByRole('combobox', { name: 'Audio language', exact: true })).toBeVisible();
  await expect(panel.getByRole('combobox', { name: 'Subtitle language', exact: true })).toBeVisible();
  await expect(panel.getByText('Audio descriptions', { exact: true })).toHaveCount(0);
});
