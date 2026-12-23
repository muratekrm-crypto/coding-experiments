import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { build, root, safeInline } from '../tools/build.mjs';
import { openGame, openPage, playwright, serve } from '../tools/lib/browser.mjs';

const chromium = playwright()?.chromium;
const noBrowser = chromium && existsSync(chromium.executablePath()) ? false : 'no Playwright with Chromium on this machine';

let dir = '';
let file = '';
let html = '';

// A build of its own: the one in dist/ may be older than the source.
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'lying-map-'));
  ({ file } = await build({ out: dir }));
  html = await readFile(file, 'utf8');
});
after(() => rm(dir, { recursive: true, force: true }));

test('the build is one file that names no other', () => {
  const code = html.replace(/\/\*[^]*?\*\//g, ''); // licences may say where they come from
  const addresses = [...code.matchAll(/https?:\/\/[^\s"'`)\\]*/g)].map((m) => m[0]);
  assert.deepEqual(addresses.filter((a) => !a.startsWith('http://www.w3.org/')), []);
  assert.doesNotMatch(html, /<script[^>]*\ssrc=|<link[^>]*rel="?stylesheet|@import|sourceMappingURL/);
  assert.equal(html.match(/<\/script/gi)?.length, 1);
  assert.ok(html.length < 4 * 1024 * 1024, 'the page has a budget of 4 MB');
});

test('the head says what it is', () => {
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<title>The Lying Map<\/title>\s*<meta name="claude:search" content="[^"]+\. [^"]+\.">/);
});

test('text that would end the script is made harmless and keeps its meaning', () => {
  const nasty = 'const s = "</script><!--</SCRIPT>"; const t = `</script>`; const r = /<!--/u; return [s, t, r.test("<!--")]';
  const safe = safeInline(nasty);
  assert.doesNotMatch(safe, /<\/script|<!--/i);
  assert.deepEqual(new Function(safe)(), ['</script><!--</SCRIPT>', '</script>', true]);
});

/** How many different colours the window shows, and the one in its corner. */
async function colours(page: any): Promise<{ count: number; corner: number[] }> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (src: string) => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const pen = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
    pen.drawImage(picture, 0, 0);
    const { data } = pen.getImageData(0, 0, picture.width, picture.height);
    return { count: new Set(new Uint32Array(data.buffer)).size, corner: [...data.slice(0, 3)] };
  }, `data:image/png;base64,${png}`);
}

test('it runs from disk, draws, fills the window and follows its size', { skip: noBrowser }, async () => {
  const { page, close, errors, requests } = await openGame({ file, width: 640, height: 360, scale: 3 });
  try {
    const look = () => page.evaluate(() => {
      const canvas = document.querySelector('canvas')!;
      const box = canvas.getBoundingClientRect();
      const { scrollWidth, scrollHeight } = document.documentElement;
      return [canvas.width, canvas.height, box.width, box.height, scrollWidth, scrollHeight];
    });
    assert.deepEqual(await look(), [1280, 720, 640, 360, 640, 360], 'device pixels are capped at 2');
    const seen = await colours(page);
    assert.deepEqual(seen.corner, [0xf3, 0xea, 0xd3]);
    assert.ok(seen.count > 2, 'nothing is drawn on the paper');
    await page.setViewportSize({ width: 400, height: 700 });
    await page.waitForFunction(() => document.querySelector('canvas')!.width === 800);
    assert.deepEqual(await look(), [800, 1400, 400, 700, 400, 700]);

    const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    assert.equal(await page.evaluate('game.version'), version);
    assert.deepEqual(await page.evaluate('game.errors()'), []);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests.filter((r: string) => !/^(file|data|blob):/.test(r)), []);
  } finally {
    await close();
  }
});

test('it runs in a sandboxed frame without storage', { skip: noBrowser }, async () => {
  await writeFile(join(dir, 'frame.html'), '<!DOCTYPE html><iframe sandbox="allow-scripts" src="index.html" width="600" height="400"></iframe>');
  const server = await serve(dir);
  const { page, close, errors, requests } = await openPage({ url: `${server.url}frame.html` });
  try {
    const frame = page.frames()[1];
    await frame.waitForFunction(() => 'game' in window);
    const storage = await frame.evaluate(() => {
      try {
        return typeof localStorage;
      } catch {
        return 'refused';
      }
    });
    assert.equal(storage, 'refused', 'or this test proves nothing');
    assert.deepEqual(await frame.evaluate('game.errors()'), []);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests.filter((r: string) => !r.startsWith(server.url) && !r.startsWith('data:')), []);
  } finally {
    await close();
    await server.close();
  }
});
