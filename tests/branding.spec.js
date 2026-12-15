import { expect, test } from '@playwright/test';

test('Floppy branding appears in the header and browser tab', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Floppy');
  const home = page.getByRole('link', { name: 'Floppy home' });
  await expect(home).toBeVisible();

  const logo = home.locator('img').first();
  await expect.poll(() => logo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await expect(logo).toHaveCSS('height', '28px');
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  await expect(logo).toHaveAttribute('src', icon);

  const wordmark = home.locator('img[src$="FLOPPY.png"]');
  await expect(wordmark).toBeVisible();
  await expect.poll(() => wordmark.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  const box = await wordmark.boundingBox();
  expect(box.width / box.height).toBeGreaterThan(4);
});

test('page titles use Brush Blitz and interface copy uses DM Sans', async ({ page }) => {
  await page.goto('/');

  const title = page.locator('main h1').first();
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS('font-family', /^"Brush Blitz"/);
  await expect.poll(() => page.evaluate(async () => (await document.fonts.load('48px "Brush Blitz"')).length)).toBeGreaterThan(0);

  await expect(page.locator('body')).toHaveCSS('font-family', /^"DM Sans"/);
  await expect(page.locator('main h2').first()).toHaveCSS('font-family', /^"DM Sans"/);
});

test('footer shows the Floppy wordmark and links to detailed artwork credits', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('img', { name: 'Floppy' })).toBeVisible();
  await expect(footer).toContainText('Blender Foundation');
  await expect(footer).not.toContainText('Local streaming prototype');
  const credits = footer.getByRole('link', { name: 'Artwork credits' });
  await expect(credits).toHaveAttribute('href', '/artwork/credits.html');
  const [creditsPage] = await Promise.all([page.waitForEvent('popup'), credits.click()]);
  await expect(creditsPage.getByRole('heading', { name: 'Artwork credits' })).toBeVisible();
  await expect(creditsPage.getByRole('main')).toContainText('CC BY');
  const back = creditsPage.getByRole('link', { name: 'Back to catalogue' });
  await back.hover();
  await expect(back).toHaveCSS('color', 'rgb(205, 241, 0)');
});
