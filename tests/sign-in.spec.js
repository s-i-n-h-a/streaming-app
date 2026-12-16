import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

test('a username shares comments and library across browsers', async ({ browser, baseURL }) => {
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
      await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
      const form = page.getByRole('region', { name: 'Floppy sign-in' });
      await page.getByLabel('Username', { exact: true }).fill(name);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await form.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
      await expect(page.getByText('Signed in as Alex', { exact: false })).toBeVisible();
    }
    await first.goto('/');
    await first.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(first.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
    await expect(first.getByLabel('Username', { exact: true })).toBeVisible();
    await expect(first.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(first.getByLabel('Display name')).toHaveCount(0);
    await expect(first.getByText('Not logged in', { exact: true })).toHaveCount(0);
    await expect(first.getByText('Your family', { exact: true })).toHaveCount(0);
    await first.getByRole('button', { name: 'Close account dialog' }).click();
    await first.getByRole('button', { name: 'Home', exact: true }).click();
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await first.evaluate(() => localStorage.setItem('saved-library', JSON.stringify(['vid-01'])));
    const text = 'Alex wrote this after signing in ' + name;
    await expect(first.getByText('To comment, please sign up.', { exact: true })).toBeVisible();
    await expect(first.getByRole('textbox', { name: 'Comment', exact: true })).toHaveCount(0);
    await expect(first.getByRole('button', { name: 'Sign up', exact: true })).toHaveCount(0);
    await signIn(first);
    await expect(first.getByRole('checkbox', { name: /bring this browser/i })).toHaveCount(0);
    await first.getByRole('button', { name: 'Home', exact: true }).click();
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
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
    await second.getByRole('button', { name: 'Home', exact: true }).click();
    await second.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await expect(second.getByRole('button', { name: 'Saved to library' })).toBeVisible();
    const comment = second.getByRole('article').filter({ hasText: text });
    await expect(comment.getByText('Alex', { exact: true })).toBeVisible();
    await comment.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(second.getByText(text, { exact: true })).toHaveCount(0);

    await second.getByRole('button', { name: 'Account menu' }).click();
    await expect(second.getByText('Signed in as Alex', { exact: true })).toBeVisible();
    await expect(second.getByRole('button', { name: 'Sign out of Floppy', exact: true })).toBeVisible();
    await expect(second.getByText('Profile & family', { exact: true })).toHaveCount(0);
    await first.reload();
    await first.getByRole('button', { name: 'Account menu' }).click();
    await expect(first.getByText('Signed in as Alex', { exact: false })).toBeVisible();
    await second.getByRole('button', { name: 'Sign out of Floppy' }).click();
    await expect(second.locator('header').getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(second.getByText('Devices', { exact: true })).toHaveCount(0);
    await expect(second.getByText('Privacy & preferences', { exact: false })).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('a guest can register and then post a comment', async ({ page }) => {
  const username = 'signup-' + randomUUID().slice(0, 10);
  await page.goto('/');
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  const discussion = page.getByRole('region', { name: 'Discussion' });
  await expect(discussion.getByText('To comment, please sign up.', { exact: true })).toBeVisible();
  await expect(discussion.getByRole('textbox', { name: 'Comment', exact: true })).toHaveCount(0);
  await expect(discussion.getByText('No comments yet. Start the conversation.', { exact: true })).toHaveCount(0);
  await expect(discussion.getByRole('button', { name: 'Sign up', exact: true })).toHaveCount(0);
  await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await expect(page.getByText('Your family', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Register a new account', exact: true })).toBeVisible();
  await page.getByLabel('Display name').fill('Jordan');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByText('Signed in as Jordan', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out of Floppy', exact: true })).toBeVisible();
  await expect(page.getByText('Profile & family', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('A new viewer can join the conversation.');
  await page.getByRole('button', { name: 'Post comment', exact: true }).click();
  await expect(page.getByText('A new viewer can join the conversation.', { exact: true })).toBeVisible();
  await expect(discussion.getByRole('article').filter({ hasText: 'A new viewer can join the conversation.' }).getByText('Jordan', { exact: true })).toBeVisible();
});

test('demo account menu shows only its name and sign-out action', async ({ page }) => {
  execFileSync(process.env.PYTHON || 'python3', ['-c', 'from demo_setup import setup_demo_family; setup_demo_family(); setup_demo_family()'], {
    env: { ...process.env, PYTHONPATH: '.deps:backend', FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE },
  });
  await page.goto('/');
  await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('alex@example.com', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Your family' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  const form = page.getByRole('region', { name: 'Floppy sign-in' });
  await page.getByLabel('Username', { exact: true }).fill('alex');
  await page.getByLabel('Password', { exact: true }).fill('floppy1234');
  await form.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByText('Signed in as Alex', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out of Floppy', exact: true })).toBeVisible();
  await expect(page.getByText('Mia', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Leo', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Profile & family', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Devices', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Privacy & preferences', { exact: false })).toHaveCount(0);
});
