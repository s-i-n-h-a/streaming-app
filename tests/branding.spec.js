import { expect, test } from '@playwright/test';

test('Floppy branding appears in the header and browser tab', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Floppy');
  const home = page.getByRole('link', { name: 'Floppy home' });
  await expect(home).toBeVisible();
  await expect(home).toHaveText('Floppy');
  await expect(home).toHaveCSS('color', 'rgb(205, 241, 0)');

  const logo = home.locator('img');
  await expect.poll(() => logo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  await expect(logo).toHaveAttribute('src', icon);
});
