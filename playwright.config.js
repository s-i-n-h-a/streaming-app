import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const testData = mkdtempSync(path.join(tmpdir(), 'floppy-playwright-'));
process.on('exit', () => rmSync(testData, { recursive: true, force: true }));
process.env.FLOPPY_TEST_DATABASE ??= path.join(testData, 'collections.sqlite3');
const port = 5017;
const python = process.env.PYTHON || 'python3';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `${python} -m flask --app backend/web_server.py run --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/api/catalog`,
    timeout: 30_000,
    env: {
      FLOPPY_DATABASE: process.env.FLOPPY_TEST_DATABASE,
      PYTHONPATH: [path.resolve('.deps'), path.resolve('backend'), process.env.PYTHONPATH]
        .filter(Boolean).join(path.delimiter),
    },
  },
});
