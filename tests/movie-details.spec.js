import { expect, test } from '@playwright/test';

test('the hero artwork blends into the page at desktop and mobile widths', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('heading', { name: 'Big Buck Bunny', level: 1 }).locator('xpath=ancestor::section[1]');
  const artwork = hero.locator('img');
  await expect.poll(() => artwork.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await hero.boundingBox();
    const bottom = Math.round(box.y + box.height);
    const band = await page.screenshot({
      clip: { x: 0, y: bottom - 2, width, height: 4 },
      scale: 'css',
    });
    const largestColorChange = await page.evaluate(async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return Math.max(...[0.15, 0.5, 0.85].map(position => {
        const { data } = context.getImageData(Math.round(position * image.width), 0, 1, image.height);
        const last = (image.height - 1) * 4;
        return Math.max(...[0, 1, 2].map(channel => Math.abs(data[channel] - data[last + channel])));
      }));
    }, band.toString('base64'));
    expect(largestColorChange).toBeLessThanOrEqual(5);
  }
});

test('the hero uses interface type, a one-line tagline, and a text-style More info button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Movie of the week', { exact: true })).toHaveCSS('font-family', /^"DM Sans"/);
  const tagline = page.getByText('A gentle rabbit takes on three forest bullies.', { exact: true });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => tagline.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    })).toBe(1);
    const hero = page.getByRole('heading', { name: 'Big Buck Bunny', level: 1 }).locator('xpath=ancestor::section[1]');
    const heroBox = await hero.boundingBox();
    const actionBox = await page.getByRole('button', { name: 'More info' }).boundingBox();
    expect(heroBox.y + heroBox.height - actionBox.y - actionBox.height).toBeGreaterThanOrEqual(80);
  }
  const moreInfo = page.getByRole('button', { name: 'More info' });
  await expect(moreInfo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(moreInfo).toHaveCSS('text-decoration-line', 'underline');
  await moreInfo.click();
  await expect(page.getByRole('button', { name: 'Back to Home' })).toBeVisible();
});

test('the hero identifies the featured movie and its details show metadata and a fuller synopsis', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Movie of the week', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Big Buck Bunny', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Movies', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search titles' }).fill('Sintel');
  const sintel = page.getByRole('article').filter({ has: page.getByRole('button', { name: 'View Sintel', exact: true }) }).first();
  await expect(sintel.getByText('2010 · Fantasy · 15 min')).toBeVisible();
  await sintel.getByRole('button', { name: 'View Sintel' }).click();
  const heading = page.getByRole('heading', { name: 'Sintel', level: 1 });
  await expect(heading).toBeVisible();
  const detail = page.locator('.movie-detail-hero').filter({ has: heading });
  await expect(detail).toHaveCSS('border-top-width', '0px');
  await expect(detail).toHaveCSS('box-shadow', 'none');
  await expect(detail).toHaveCSS('border-top-left-radius', '28px');
  await expect(page.getByText('To comment, please sign up.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign up', exact: true })).toHaveCount(0);
  await expect(page.getByText('No comments yet. Start the conversation.', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Comment', exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Discussion' })).toBeVisible();
  await expect(page.getByText('2010 · Fantasy · 15 min')).toBeVisible();
  await expect(page.getByText(/Sintel nurses an injured baby dragon.*Her search takes her across harsh landscapes/)).toBeVisible();
});

test('an imported movie displays its supplied metadata and runtime', async ({ page }) => {
  await page.route('**/api/catalog?include=library', route => route.fulfill({
    json: [{
      id: 'local-video-0123456789abcdef01234567', kind: 'video', demo: false, title: 'The Lighthouse',
      year: 2024, genre: 'Drama', durationSeconds: 240, description: 'A lighthouse keeper waits out a storm.',
    }],
  }));
  await page.goto('/');
  await page.getByPlaceholder('Search titles').fill('The Lighthouse');
  await expect(page.getByText('2024 · Drama · 4 min')).toBeVisible();
  await page.getByRole('button', { name: 'View The Lighthouse' }).click();
  await expect(page.getByText('A lighthouse keeper waits out a storm.')).toBeVisible();
});
