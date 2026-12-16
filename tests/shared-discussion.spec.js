import { expect, test } from '@playwright/test';

test('two browsers exchange comments on the same server and retain their own comments', async ({ browser, baseURL }) => {
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  try {
    const [first, second] = await Promise.all(contexts.map(context => context.newPage()));
    for (const page of [first, second]) {
      await page.goto('/');
      await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    }
    await first.getByRole('textbox', { name: 'Comment', exact: true }).fill('What did you think of the ending?');
    await first.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(first.getByText('What did you think of the ending?', { exact: true })).toBeVisible();

    await second.reload();
    await second.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    const comment = second.getByRole('article').filter({ hasText: 'What did you think of the ending?' });
    await expect(comment.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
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
