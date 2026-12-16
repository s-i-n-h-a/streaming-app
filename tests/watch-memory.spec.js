import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

test('watch position persists and resumes for a signed-in viewer', async ({ page }) => {
  const username = `resume-${randomUUID().slice(0, 10)}`;
  const password = 'resume-test-password';
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
from web_server import app
from accounts import provision_user
import sys
with app.app_context():
    provision_user(sys.argv[1], 'Resume Viewer', sys.argv[2])
`, username, password], { env: { ...process.env, PYTHONPATH: '.deps:backend', FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE } });

  await page.goto('/');
  await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
  const form = page.getByRole('region', { name: 'Floppy sign-in' });
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => element.duration)).toBeGreaterThan(0);
  await video.evaluate(element => { element.currentTime = 12; });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect.poll(() => page.locator('video').evaluate(element => element.currentTime)).toBeGreaterThan(11);
});

test('guest watch history is neither saved nor restored', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('saved-library', JSON.stringify(['vid-01']));
    localStorage.setItem('watch-positions', JSON.stringify({ 'vid-01': { time: 60, duration: 120 } }));
    localStorage.setItem('viewing-activity', JSON.stringify([
      { id: 'vid-01', title: 'Big Buck Bunny', genre: 'Animation', category: 'Film', episode: null, playedAt: new Date().toISOString() },
    ]));
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Continue watching', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => element.duration)).toBeGreaterThan(0);
  await video.evaluate(element => { element.currentTime = 12; });
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('watch-positions')))).toEqual({
    'vid-01': { time: 60, duration: 120 },
  });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Continue watching', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'View Big Buck Bunny' }).first().click();
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  await expect.poll(() => page.locator('video').evaluate(element => element.currentTime)).toBeLessThan(3);
});
