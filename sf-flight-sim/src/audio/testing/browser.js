// Node helper: opens headless Chromium with the project served from disk (no dev server needed)
// and loads the offline render harness. Used by render.test.js and ad-hoc calibration scripts.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CANDIDATES = [process.env.AUDIO_TEST_CHROME, '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].filter(Boolean);

const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };

/** @returns {Promise<{browser, page, run(spec, analysis): Promise<object>, close(): Promise<void>}>} */
export async function openHarness() {
  const { chromium } = await import('playwright');
  const executablePath = CANDIDATES.find((p) => existsSync(p));
  // no background Google-service traffic from the test browser (offline rendering needs no network)
  const args = ['--disable-background-networking', '--disable-component-update', '--no-first-run', '--disable-sync', '--disable-default-apps'];
  const browser = await chromium.launch(executablePath ? { executablePath, args } : { args });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[harness pageerror]', e.message));
  await page.route('http://audio.test/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') {
      return route.fulfill({ body: '<!doctype html><meta charset="utf-8"><title>audio harness</title>', contentType: 'text/html' });
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[path.extname(file)] ?? 'application/octet-stream' });
  });
  await page.goto('http://audio.test/');
  // A string, not a function: test runners (Vitest SSR) rewrite `import()` inside functions.
  await page.evaluate("import('/src/audio/testing/harness.js').then((m) => { window.__H = m; })");
  return {
    browser,
    page,
    run: (spec, analysis) => page.evaluate(([s, a]) => window.__H.renderAndAnalyze(s, a), [spec, analysis]),
    close: () => browser.close(),
  };
}
