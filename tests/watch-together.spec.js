import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const password = 'watch-together-test';

function provision(name) {
  const username = `${name}-${randomUUID().slice(0, 10)}`;
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
from web_server import app
from accounts import provision_user
import sys
with app.app_context():
    provision_user(sys.argv[1], sys.argv[2], sys.argv[3])
`, username.toLowerCase(), name, password], { env: { ...process.env, PYTHONPATH: '.deps:backend', FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE } });
  return username;
}

async function signIn(page, username) {
  await page.locator('header').getByRole('button', { name: 'Sign in', exact: true }).click();
  const form = page.getByRole('region', { name: 'Floppy sign-in' });
  await form.getByLabel('Username', { exact: true }).fill(username);
  await form.getByLabel('Password', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
}

test('two browsers see viewer names and share playback while keeping their own sound', async ({ browser, baseURL }) => {
  const hostUser = provision('Sam');
  const guestUser = provision('Jordan');
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  const [host, guest] = await Promise.all(contexts.map(context => context.newPage()));
  const player = page => page.locator('video');
  const controls = page => page.locator('.player-controls');
  const currentTime = page => player(page).evaluate(video => video.currentTime);
  const isPlaying = page => player(page).evaluate(video => !video.paused && video.readyState >= 2);
  const openPanel = async page => {
    await page.mouse.move(100, 100);
    await controls(page).getByRole('button', { name: 'Watch together', exact: true }).click();
    return page.getByRole('dialog', { name: 'Watch together', exact: true });
  };

  try {
    await host.goto('/');
    await signIn(host, hostUser);
    await host.getByRole('button', { name: 'Watch', exact: true }).click();
    await expect.poll(() => isPlaying(host)).toBe(true);
    await controls(host).getByRole('button', { name: 'Pause', exact: true }).click();
    const buttonLabels = await controls(host).getByRole('button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
    expect(buttonLabels.indexOf('Watch together') + 1).toBe(buttonLabels.indexOf('Subtitle and accessibility settings'));
    const hostPanel = await openPanel(host);
    await hostPanel.getByRole('button', { name: 'Start watch together' }).click();
    await expect(hostPanel.getByText('Sam (you)', { exact: true })).toBeVisible();
    await expect(hostPanel.getByRole('textbox')).toHaveCount(0);
    await contexts[0].grantPermissions(['clipboard-read', 'clipboard-write']);
    await hostPanel.getByRole('button', { name: 'Copy invite link' }).click();
    const inviteLink = await host.evaluate(() => navigator.clipboard.readText());
    expect(inviteLink).toBe(host.url());
    await guest.goto('/');
    await signIn(guest, guestUser);
    await guest.goto(inviteLink);
    await expect(guest.locator('header').getByRole('button', { name: 'Account menu' })).toBeVisible();
    const guestPanel = await openPanel(guest);
    await expect(guestPanel.getByText('Jordan (you)', { exact: true })).toBeVisible();
    await expect(hostPanel.getByText('Jordan', { exact: true })).toBeVisible();
    await expect.poll(() => isPlaying(guest)).toBe(false);

    await hostPanel.getByRole('button', { name: 'Close watch together' }).click();
    await guestPanel.getByRole('button', { name: 'Close watch together' }).click();
    await controls(guest).getByRole('button', { name: 'Mute', exact: true }).click();
    await expect.poll(() => player(guest).evaluate(video => video.muted)).toBe(true);
    await expect.poll(() => player(host).evaluate(video => video.muted)).toBe(false);
    await controls(host).getByRole('button', { name: 'Play', exact: true }).click();
    await expect.poll(() => isPlaying(guest)).toBe(true);
    await expect.poll(() => currentTime(guest)).toBeGreaterThan(1);

    await guest.mouse.move(115, 115);
    await controls(guest).getByRole('button', { name: 'Pause', exact: true }).click();
    await expect.poll(() => isPlaying(host)).toBe(false);
    const pausedAt = await currentTime(guest);
    await guest.keyboard.press('ArrowRight');
    await expect.poll(() => currentTime(host)).toBeCloseTo(pausedAt + 10, 0);

    const failPoll = route => route.abort();
    await guest.route('**/api/watch-together/rooms/*/events?*', failPoll);
    await expect(guest.getByText('Reconnecting to watch together…')).toBeVisible();
    await controls(host).getByRole('button', { name: 'Play', exact: true }).click();
    await guest.unroute('**/api/watch-together/rooms/*/events?*', failPoll);
    await expect.poll(() => isPlaying(guest)).toBe(true);
    await expect.poll(async () => {
      const [a, b] = await Promise.all([currentTime(host), currentTime(guest)]);
      return Math.abs(a - b);
    }).toBeLessThan(1);

    const leaving = await openPanel(guest);
    await leaving.getByRole('button', { name: 'Leave room' }).click();
    const roster = await openPanel(host);
    await expect(roster.getByText('Jordan', { exact: true })).toHaveCount(0);
    await roster.getByRole('button', { name: 'Leave room' }).click();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('a guest can watch but must register before using Watch Together', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Watch', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate(element => !element.paused && element.readyState >= 2)).toBe(true);
  const controls = page.locator('.player-controls');
  await controls.getByRole('button', { name: 'Watch together', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in to your account', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Watch together', exact: true })).toHaveCount(0);
  await expect.poll(() => video.evaluate(element => !element.paused && element.readyState >= 2)).toBe(true);
});
