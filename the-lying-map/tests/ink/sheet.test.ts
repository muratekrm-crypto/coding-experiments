import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import * as esbuild from 'esbuild';
import { firstSet, pack, pictureNames, pictures, random, SpriteSheets, type Sheet2D } from '../../src/ink/index.ts';
import { root } from '../../tools/build.mjs';
import { playwright } from '../../tools/lib/browser.mjs';
import { notebook } from './paper.ts';

const chromium = playwright()?.chromium;
const noBrowser = chromium && existsSync(chromium.executablePath()) ? false : 'no Playwright with Chromium on this machine';

/** A canvas to plan with, not to paint on */
const blank = (width: number, height: number) => ({ width, height, getContext: () => notebook().ctx }) as unknown as Sheet2D;

test('packing lays nothing over anything else and stays on the sheet', () => {
  const r = random(3);
  const sizes = Array.from({ length: 300 }, () => ({ width: r.whole(8, 300), height: r.whole(8, 300) }));
  const { places, sheets } = pack(sizes, 1024);
  places.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + sizes[i].width <= sheets[a.sheet].width && a.y + sizes[i].height <= sheets[a.sheet].height);
    places.slice(0, i).forEach((b, j) => {
      if (a.sheet !== b.sheet) return;
      assert.ok(a.x + sizes[i].width <= b.x || b.x + sizes[j].width <= a.x || a.y + sizes[i].height <= b.y || b.y + sizes[j].height <= a.y, `${i} lies over ${j}`);
    });
  });
  const area = sizes.reduce((sum, s) => sum + s.width * s.height, 0);
  assert.ok(area > 0.8 * sheets.reduce((sum, s) => sum + s.width * s.height, 0), 'too much is left empty');
  assert.throws(() => pack([{ width: 1025, height: 10 }], 1024), /does not fit/);
});

for (const scale of [40, 170, 340]) {
  test(`at ${scale} pixels to a cell every picture has three frames with a gutter round each`, () => {
    const gutter = 8;
    const set = new SpriteSheets({ scale, canvas: blank, gutter });
    assert.equal(set.sprites.length, firstSet().length);
    const frames = set.sprites.flatMap((s) => {
      assert.equal(s.frames.length, 3, s.name);
      return s.frames.map((f) => ({ ...f, name: s.name, sheet: s.sheet, w: s.width, h: s.height }));
    });
    frames.forEach((a, i) => {
      const { width, height } = set.sheets[a.sheet];
      assert.ok(width <= 2048 && height <= 2048);
      assert.ok(a.x >= gutter / 2 && a.y >= gutter / 2 && a.x + a.w <= width - gutter / 2 && a.y + a.h <= height - gutter / 2, a.name);
      for (const b of frames.slice(0, i)) {
        if (a.sheet !== b.sheet) continue;
        const free = Math.max(b.x - a.x - a.w, a.x - b.x - b.w, b.y - a.y - a.h, a.y - b.y - b.h);
        assert.ok(free >= gutter, `${free} pixels between ${a.name} and ${b.name}`);
      }
    });
    for (const name of pictureNames) {
      const s = set.get(name);
      const [left, top, right, bottom] = pictures[name].box;
      assert.ok(Math.abs(s.wide - (right - left) / 100) < 4 / scale && Math.abs(s.high - (bottom - top) / 100) < 4 / scale, name);
      assert.ok(Math.abs(s.anchor.x * s.wide + left / 100) < 3 / scale && Math.abs(s.anchor.y * s.high + top / 100) < 3 / scale, name);
    }
  });
}

test('variants go round', () => {
  const set = new SpriteSheets({ scale: 40, canvas: blank, wanted: [{ name: 'oak', seed: 1 }, { name: 'oak', seed: 2, finer: 2 }] });
  assert.equal(set.variants('oak'), 2);
  assert.equal(set.get('oak', 2), set.get('oak'));
  assert.equal(set.get('oak', -1), set.get('oak', 1));
  assert.ok(Math.abs(set.get('oak', 1).wide - set.get('oak').wide) < 0.1, 'finer is not larger');
  assert.ok(set.get('oak', 1).width > 1.8 * set.get('oak').width);
  assert.throws(() => set.get('pine'), /pine/);
});

test('painted for real: every frame is there, its own, and leaves the gutter clean', { skip: noBrowser }, async () => {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: "export * from './src/ink/index.ts';", resolveDir: root }, bundle: true, write: false, format: 'iife', globalName: 'ink', target: 'es2022',
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: outputFiles[0].text });
    const found = await page.evaluate(() => {
      const { SpriteSheets } = (window as any).ink as typeof import('../../src/ink/index.ts');
      const set = new SpriteSheets({ scale: 60 });
      let slices = 1;
      while (!set.next(1)) slices++;
      const whole = new SpriteSheets({ scale: 60 }).finish();
      const faults: string[] = [];
      const pixels = set.sheets.map((s) => (s.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, s.width, s.height));
      whole.sheets.forEach((s, i) => {
        const other = (s.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, s.width, s.height).data;
        if (other.some((v, j) => v !== pixels[i].data[j])) faults.push(`sheet ${i} is not the same in one go as in slices`);
      });
      const rims: Record<string, number> = {};
      for (const s of set.sprites) {
        const { data, width } = pixels[s.sheet];
        const looks = s.frames.map(({ x, y }) => {
          let ink = 0;
          let sum = 0;
          let light = 0;
          let rim = 0;
          for (let j = 0; j < s.height; j++) {
            for (let i = 0; i < s.width; i++) {
              const p = ((y + j) * width + x + i) * 4;
              const a = data[p + 3];
              if (!a) continue;
              ink++;
              sum = (sum * 31 + data[p] * 7 + data[p + 1] * 3 + data[p + 2] + a) % 1_000_003;
              // half covered pixels: the rim that shows when the ground is another colour
              if (a > 60 && a < 200) {
                light += 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2];
                rim++;
              }
              // Wiped away, so that whatever is left at the end lies in a gutter.
              data[p + 3] = 0;
            }
          }
          if (ink < 12) faults.push(`${s.name} is empty`);
          rims[s.name] = light / Math.max(1, rim);
          return sum;
        });
        if (new Set(looks).size !== looks.length) faults.push(`two frames of ${s.name} are the same`);
      }
      pixels.forEach(({ data }, i) => {
        for (let p = 3; p < data.length; p += 4) {
          if (!data[p]) continue;
          faults.push(`something is painted in the gutter of sheet ${i}`);
          break;
        }
      });
      return { faults, slices, rims };
    });
    assert.deepEqual(found.faults, []);
    assert.ok(found.slices > 40, `${found.slices} slices`);
    // Paper has a lightness of 233. Dark things must not carry it about with them.
    for (const name of ['oak', 'spruce', 'letterbox', 'millWheel', 'cottageStone', 'log']) assert.ok(found.rims[name] < 150, `${name} has a pale rim: ${found.rims[name].toFixed(0)}`);
  } finally {
    await browser.close();
  }
});
