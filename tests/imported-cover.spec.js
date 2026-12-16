import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const fixture = `
import shutil, sys
from pathlib import Path
from media_library import COVERS, MEDIA, PROCESSED, DEMOS, prepared_generation, cover_revision, source_from_file
from prepare_media import ffmpeg_executable, prepare_covers
name, action = sys.argv[1:]
source = MEDIA / 'library' / 'videos' / (name + '.mp4')
cover = COVERS / (name + '.jpg')
demo = PROCESSED / prepared_generation(DEMOS['video'])
if action == 'add':
    source.parent.mkdir(parents=True, exist_ok=True)
    COVERS.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(demo / '720p' / 'stream.mp4', source)
    shutil.copytree(demo, PROCESSED / source_from_file('video', source).generation())
    shutil.copyfile('public/artwork/sintel.jpg', cover)
    prepare_covers(ffmpeg_executable())
else:
    if source.exists():
        shutil.rmtree(PROCESSED / source_from_file('video', source).generation(), ignore_errors=True)
        source.unlink()
    if cover.exists():
        shutil.rmtree(PROCESSED / 'covers' / cover_revision(cover), ignore_errors=True)
        cover.unlink()
`;

test('a real imported cover serves both prepared WebP sizes to the browser', async ({ browser, baseURL, request }) => {
  const name = 'Cover verification ' + randomUUID().replaceAll('-', '');
  const prepare = action => execFileSync(process.env.PYTHON || 'python3', ['-c', fixture, name, action], {
    env: { ...process.env, PYTHONPATH: '.deps:backend' },
  });
  const contexts = [];
  try {
    prepare('add');
    const result = await request.get('/api/catalog?include=library');
    const entry = (await result.json()).find(item => item.title === name);
    expect(entry?.coverImages).toBeTruthy();
    const images = await Promise.all(['low', 'standard'].map(size => request.get(entry.coverImages[size])));
    const original = await request.get(entry.coverImage);
    for (const response of images) {
      expect(response.headers()['content-type']).toContain('image/webp');
      expect((await response.body()).length).toBeLessThan((await original.body()).length);
    }

    for (const [size, saveData, width] of [['low', true, 240], ['standard', false, 960]]) {
      const context = await browser.newContext({ baseURL });
      contexts.push(context);
      await context.addInitScript(flag => Object.defineProperty(navigator, 'connection', {
        configurable: true, value: { saveData: flag, effectiveType: '4g', downlink: 10 },
      }), saveData);
      const page = await context.newPage();
      await page.goto('/');
      await page.getByPlaceholder('Search titles').fill(name);
      const poster = page.getByRole('article').filter({ has: page.getByRole('button', { name: 'View ' + name }) }).locator('img');
      await expect(poster).toHaveAttribute('src', entry.coverImages[size]);
      await expect.poll(() => poster.evaluate(img => img.naturalWidth)).toBe(width);
    }
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    prepare('remove');
  }
});
