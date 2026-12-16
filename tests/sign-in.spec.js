import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

test('a username shares its picture, comments and library without importing browser data', async ({ browser, baseURL }) => {
  const name = 'alex-' + randomUUID().slice(0, 10);
  const password = 'test-password-for-alex';
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
from web_server import app
from accounts import provision_user
import sys
with app.app_context():
    provision_user(sys.argv[1], 'Alex', sys.argv[2])
`, name, password], { env: { ...process.env, PYTHONPATH: '.deps:backend', FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE } });

  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  try {
    const [first, second] = await Promise.all(contexts.map(context => context.newPage()));
    async function signIn(page) {
      await page.getByRole('button', { name: 'Account settings' }).click();
      await page.getByLabel('Username', { exact: true }).fill(name);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page.getByText('Signed in as Alex', { exact: false })).toBeVisible();
    }
    await first.goto('/');
    await first.getByRole('button', { name: 'Account settings' }).click();
    await expect(first.getByText('Not logged in', { exact: true })).toBeVisible();
    await first.getByRole('button', { name: 'Home', exact: true }).click();
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await first.evaluate(() => localStorage.setItem('saved-library', JSON.stringify(['vid-01'])));
    const guestComment = 'Guest comment ' + name;
    const text = 'Alex wrote this after signing in ' + name;
    await first.getByRole('textbox', { name: 'Comment', exact: true }).fill(guestComment);
    await first.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(first.getByText(guestComment, { exact: true })).toBeVisible();
    await signIn(first);
    await expect(first.getByRole('checkbox', { name: /bring this browser/i })).toHaveCount(0);
    await first.getByLabel('Choose profile picture', { exact: true }).setInputFiles('public/artwork/sintel.jpg');
    const picture = first.getByRole('img', { name: 'Your profile picture', exact: true });
    await expect(picture).toBeVisible();
    const pictureUrl = await picture.getAttribute('src');
    await first.getByRole('button', { name: 'Home', exact: true }).click();
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    const browserComment = first.getByRole('article').filter({ hasText: guestComment });
    await expect(browserComment.getByText(guestComment, { exact: true })).toBeVisible();
    await expect(browserComment.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
    await expect(first.getByRole('button', { name: 'Save to library' })).toBeVisible();
    await first.getByRole('textbox', { name: 'Comment', exact: true }).fill(text);
    await first.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(first.getByText(text, { exact: true })).toBeVisible();
    const saved = first.waitForResponse(response => response.url().endsWith('/api/viewer/library') && response.status() === 204);
    await first.getByRole('button', { name: 'Save to library' }).click();
    await saved;
    await first.getByRole('button', { name: 'Done', exact: true }).click();

    await second.goto('/');
    await signIn(second);
    await expect(second.getByRole('img', { name: 'Your profile picture', exact: true })).toHaveAttribute('src', pictureUrl);
    await expect.poll(() => second.getByRole('img', { name: 'Your profile picture', exact: true }).evaluate(image => image.naturalWidth)).toBe(256);
    await second.getByRole('button', { name: 'Home', exact: true }).click();
    await second.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await expect(second.getByRole('button', { name: 'Saved to library' })).toBeVisible();
    const comment = second.getByRole('article').filter({ hasText: text });
    await expect(comment.locator('img')).toHaveAttribute('src', pictureUrl);
    await comment.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(second.getByText(text, { exact: true })).toHaveCount(0);

    await second.getByRole('button', { name: 'Account settings' }).click();
    await second.getByRole('button', { name: 'Remove profile picture' }).click();
    await expect(second.getByRole('img', { name: 'Your profile picture', exact: true })).toHaveCount(0);
    await first.reload();
    await first.getByRole('button', { name: 'Account settings' }).click();
    await expect(first.getByText('Signed in as Alex', { exact: false })).toBeVisible();
    await expect(first.getByRole('img', { name: 'Your profile picture', exact: true })).toHaveCount(0);
    await second.getByRole('button', { name: 'Sign out of Floppy' }).click();
    await expect(second.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('demo setup gives Alex server-owned family profiles', async ({ page }) => {
  execFileSync(process.env.PYTHON || 'python3', ['-c', 'from demo_setup import setup_demo_family; setup_demo_family(); setup_demo_family()'], {
    env: { ...process.env, PYTHONPATH: '.deps:backend', FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Account settings' }).click();
  await expect(page.getByText('alex@example.com', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Your family' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit plan' })).toHaveCount(0);
  await page.getByLabel('Username', { exact: true }).fill('alex');
  await page.getByLabel('Password', { exact: true }).fill('floppy1234');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const family = page.getByRole('region', { name: 'Your family' });
  await expect(page.getByText('Signed in as Alex', { exact: false })).toBeVisible();
  await expect(family.getByRole('listitem')).toHaveCount(2);
  await expect(family.getByText('Mia', { exact: true })).toBeVisible();
  await expect(family.getByText('Leo', { exact: true })).toBeVisible();
  await expect(page.getByText('alex@example.com', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Family ·/ })).toBeVisible();
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByRole('heading', { name: 'Membership', level: 1 })).toBeVisible();
});
