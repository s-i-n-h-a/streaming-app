import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const prepareFixture = `
import json
import sys
from pathlib import Path
import media_library
import prepare_media

root = Path(sys.argv[1])
source_file = root / 'Audio languages.mp4'
ffmpeg = prepare_media.ffmpeg_executable()
prepare_media.run(ffmpeg, '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=25',
    '-f', 'lavfi', '-i', 'sine=frequency=440', '-f', 'lavfi', '-i', 'sine=frequency=880',
    '-map', '0:v', '-map', '1:a', '-map', '2:a', '-metadata:s:a:0', 'language=eng',
    '-metadata:s:a:1', 'language=por', '-t', '12', '-c:v', 'libx264', '-c:a', 'aac', source_file)
source = media_library.source_from_file('video', source_file)
prepare_media.PROCESSED = media_library.PROCESSED = root
prepare_media.prepare(ffmpeg, source)
print(json.dumps(media_library.describe(source)))
`;

test('alternate audio plays and stays selected after switching video quality', async ({ page }) => {
  const fixture = mkdtempSync(path.join(tmpdir(), 'floppy-audio-'));
  try {
    const output = execFileSync(process.env.PYTHON || 'python3', ['-c', prepareFixture, fixture], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PYTHONPATH: [path.resolve('.deps'), path.resolve('backend'), process.env.PYTHONPATH]
          .filter(Boolean).join(path.delimiter),
      },
    });
    const entry = JSON.parse(output.trim().split('\n').at(-1));
    expect(entry.alternateAudio).toBe(true);
    await page.route('**/api/catalog?include=library', route => route.fulfill({ json: [entry] }));
    await page.route('**/media/hls/**', route => {
      const asset = new URL(route.request().url()).pathname.split('/media/hls/')[1];
      const contentType = asset.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' :
        asset.endsWith('.ts') ? 'video/mp2t' : 'video/mp4';
      return route.fulfill({ path: path.join(fixture, asset), contentType });
    });

    await page.goto('/');
    await page.getByPlaceholder('Search titles').fill(entry.title);
    await page.getByRole('button', { name: `View ${entry.title}` }).click();
    await page.getByRole('button', { name: 'Watch', exact: true }).click();
    const video = page.locator('video');
    await expect.poll(() => video.evaluate(element => element.currentTime), { timeout: 15000 }).toBeGreaterThan(0);
    const openLanguage = page.getByRole('button', { name: 'Subtitle and accessibility settings' });
    await openLanguage.click();
    const audio = page.getByRole('combobox', { name: 'Audio language', exact: true });
    await expect(audio.locator('option')).toHaveText(['English', 'Português']);
    const alternateSegment = page.waitForResponse(response => response.ok() &&
      /\/audio-1\/segment_\d+\.ts$/.test(response.url()));
    await audio.selectOption({ label: 'Português' });
    await alternateSegment;
    await expect(audio).toHaveValue('1');

    await page.getByRole('button', { name: 'Playback settings', exact: true }).click();
    await page.getByLabel('Video quality').selectOption('360p');
    await expect.poll(() => video.evaluate(element => element.videoHeight), { timeout: 15000 }).toBe(360);
    await openLanguage.click();
    await expect(audio).toHaveValue('1');
    await expect(page.getByText('Segmented playback is unavailable', { exact: false })).toHaveCount(0);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
