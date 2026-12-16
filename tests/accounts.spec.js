import { expect, test } from '@playwright/test';

test('a one-time code keeps Alex’s comment and saved title across browsers without sign-up', async ({ browser, baseURL }) => {
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  try {
    const [first, second] = await Promise.all(contexts.map(context => context.newPage()));
    const comment = 'A comment from Alex ' + crypto.randomUUID();
    await first.goto('/');
    await first.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await first.getByRole('button', { name: 'Save to library' }).click();
    await first.getByRole('button', { name: 'Done', exact: true }).click();
    await first.getByRole('textbox', { name: 'Comment', exact: true }).fill(comment);
    await first.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(first.getByText(comment, { exact: true })).toBeVisible();

    await first.getByRole('button', { name: 'Account settings' }).click();
    await expect(first.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await expect(first.getByRole('button', { name: /on another browser/ })).toHaveCount(0);
    const device = await first.evaluate(() => ({
      discussionToken: localStorage.getItem('discussion-browser-token'),
      savedTitles: JSON.parse(localStorage.getItem('saved-library') ?? '[]'),
    }));
    const link = await first.request.post('/api/profile/link', { data: { name: 'Alex', ...device } });
    expect(link.ok()).toBe(true);
    const { code } = await link.json();
    const connected = await second.request.post('/api/profile/connect', { data: { code } });
    expect(connected.ok()).toBe(true);
    await second.goto('/');
    await second.reload();
    await second.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
    await expect(second.getByRole('button', { name: 'Saved to library' })).toBeVisible();
    const original = second.getByRole('article').filter({ hasText: comment });
    await expect(original.getByText('Alex', { exact: true })).toBeVisible();
    await original.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(second.getByText(comment, { exact: true })).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
