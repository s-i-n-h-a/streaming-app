import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

async function signUpFromDiscussion(page, name) {
  await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await page.getByLabel('Display name').fill(name);
  await page.getByLabel('Username', { exact: true }).fill(`chat-${randomUUID().slice(0, 10)}`);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByText(`Signed in as ${name}`, { exact: true })).toBeVisible();
  await page.locator('header').getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
}

test('two browsers exchange comments on the same server and retain their own comments', async ({ browser, baseURL }) => {
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  try {
    const [first, second] = await Promise.all(contexts.map(context => context.newPage()));
    for (const page of [first, second]) {
      await page.goto('/');
      await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    }
    await expect(first.getByText('To comment, please sign up.', { exact: true })).toBeVisible();
    await expect(first.getByRole('textbox', { name: 'Comment', exact: true })).toHaveCount(0);
    await signUpFromDiscussion(first, 'Sam');
    await first.getByRole('textbox', { name: 'Comment', exact: true }).fill('What did you think of the ending?');
    await first.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(first.getByText('What did you think of the ending?', { exact: true })).toBeVisible();

    await second.reload();
    await second.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    const comment = second.getByRole('article').filter({ hasText: 'What did you think of the ending?' });
    await expect(comment.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
    await expect(comment.getByRole('button', { name: 'Reply', exact: true })).toHaveCount(0);
    await signUpFromDiscussion(second, 'Jordan');
    await comment.getByRole('button', { name: 'Reply', exact: true }).click();
    await second.getByRole('textbox', { name: 'Reply', exact: true }).fill('The last scene made me laugh.');
    await second.getByRole('button', { name: 'Post reply', exact: true }).click();
    await expect(second.getByText('The last scene made me laugh.', { exact: true })).toBeVisible();

    await first.reload();
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await expect(first.getByText('The last scene made me laugh.', { exact: true })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
