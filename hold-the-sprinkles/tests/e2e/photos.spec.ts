// The menus' photographs (job M7-29; src/render/photos.ts, photoshots.ts, src/ui/photos.ts): everything the Supply
// Locker sells, everything the donut gives back and what the handbook's pages are about, photographed from the game's
// own models. What is held here:
// every picture is there, whole and unlike the others; a picture is the same whatever the player has set and wherever
// they stand; the booth leaves nothing behind in the game or on the graphics card; the menus show the drawn icon until
// the picture is there, and nothing moves when it comes; a lost context costs none; and the booth never works while
// the player does. (In `?test=1` pages it waits to be asked: h.photograph.)
//
// HTS_PHOTO_SHOTS=<folder> also writes every photograph there.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CATALOG } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { HANDBOOK } from '../../src/content/handbook.ts';
import { PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { PAGE_PHOTO, fromStart } from '../../src/ui/handbookdata.ts';
import { PROD_URL, expect, test } from './fixtures.ts';
import { photograph } from './layoutkit.ts';
import { ALL_CERTS, own } from './stage.ts';

const OUT = process.env.HTS_PHOTO_SHOTS;
const ALL = [...CATALOG.filter((r) => !r.planned).map((r) => r.id), ...FINDS.map((f) => `find.${f.id}`), ...Object.values(PAGE_PHOTO).filter((id) => id.startsWith('page.'))];
/** A picture's side in pixels: those pasted into the handbook, where they are shown largest, have twice as many. */
const sideOf = (id: string): number => (Object.values(PAGE_PHOTO).includes(id) ? 384 : 192);

/** A fresh shift, the clock frozen, nothing in front of it. */
async function shift(page: Page, preset = 'test'): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    window.__hts!.overlay('none');
  });
}

/** The pictures' own pixels, `side` x `side`, as the page has them. */
const pixels = (page: Page, ids: readonly string[]): Promise<number[][]> =>
  page.evaluate(async (ids) => {
    const taken = window.__hts!.photos().taken;
    const out: number[][] = [];
    for (const id of ids) {
      const map = await createImageBitmap(await (await fetch(taken[id])).blob(), { premultiplyAlpha: 'none' });
      const g = new OffscreenCanvas(map.width, map.height).getContext('2d')!;
      g.drawImage(map, 0, 0);
      out.push(Array.from(g.getImageData(0, 0, map.width, map.height).data));
    }
    return out;
  }, ids);

test.describe('the photographs', () => {
  // a small window: the frames between the pictures are drawn by the processor here
  test.use({ viewport: { width: 480, height: 300 } });

  test('everything the Supply Locker sells, every find and every page of the handbook has one: whole, on a clear ground, unlike all the others, 6 MB in all', async ({ page }) => {
    await shift(page);
    expect(await photograph(page)).toBe(ALL.length);
    const got = await page.evaluate(async (names) => {
      const taken = window.__hts!.photos().taken;
      const out: { id: string; side: number[]; bytes: number; cover: number; rim: number; small: number[]; file: string }[] = [];
      for (const [id, url] of Object.entries(taken)) {
        const blob = await (await fetch(url)).blob();
        const map = await createImageBitmap(blob);
        const [w, h] = [map.width, map.height];
        const read = (sw: number, sh: number): Uint8ClampedArray => {
          const g = new OffscreenCanvas(sw, sh).getContext('2d')!;
          g.imageSmoothingQuality = 'high';
          g.drawImage(map, 0, 0, sw, sh);
          return g.getImageData(0, 0, sw, sh).data;
        };
        const d = read(w, h);
        let solid = 0;
        let rim = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const a = d[(y * w + x) * 4 + 3];
            if (a > 250) solid++;
            if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) rim = Math.max(rim, a);
          }
        }
        // its likeness: 24 x 24, colour as it lies on the page (straight colour times cover)
        const s = read(24, 24);
        const small: number[] = [];
        for (let i = 0; i < s.length; i += 4) for (let c = 0; c < 3; c++) small.push(255 + ((s[i + c] - 255) * s[i + 3]) / 255);
        let file = '';
        if (names) for (const c of new Uint8Array(await blob.arrayBuffer())) file += String.fromCharCode(c);
        out.push({ id, side: [w, h], bytes: blob.size, cover: solid / (w * h), rim, small, file: btoa(file) });
      }
      return out;
    }, OUT !== undefined);
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      for (const p of got) writeFileSync(`${OUT}/${p.id}.png`, Buffer.from(p.file, 'base64'));
    }
    expect(got.map((p) => p.id).toSorted()).toEqual(ALL.toSorted());
    for (const p of got) {
      expect(p.side, p.id).toEqual([sideOf(p.id), sideOf(p.id)]);
      // there is something in it, and ground around it: nothing runs out of the picture
      expect(p.cover, `${p.id}: how much of it the thing covers`).toBeGreaterThan(0.02);
      expect(p.cover, `${p.id}: how much of it the thing covers`).toBeLessThan(0.8);
      expect(p.rim, `${p.id}: the darkest at the picture's edge`).toBeLessThanOrEqual(4);
    }
    // any two of them can be told apart
    let near = { pair: '', d: Infinity };
    for (let i = 0; i < got.length; i++) {
      for (let k = i + 1; k < got.length; k++) {
        const d = Math.sqrt(got[i].small.reduce((sum, x, n) => sum + (x - got[k].small[n]) ** 2, 0) / got[i].small.length);
        if (d < near.d) near = { pair: `${got[i].id} and ${got[k].id}`, d };
      }
    }
    expect(near.d, near.pair).toBeGreaterThan(6);
    const bytes = got.reduce((sum, p) => sum + p.bytes, 0);
    test.info().annotations.push({ type: 'measured', description: `${got.length} pictures, ${(bytes / 1e6).toFixed(2)} MB; the nearest two: ${near.pair}, ${near.d.toFixed(1)} of 255 apart` });
    expect(bytes).toBeLessThan(6_000_000);
  });

  test('a photograph is the same on Low and on High, at lunch and at closing time, from the far side of the donut and with the colour-blind patterns on', async ({ page }) => {
    const ids = ['crew.posts', 'ride.unlock', 'carry.intake', 'paper.premium', 'find.paperclip', 'find.marble'];
    await shift(page, 'low');
    await photograph(page, ids);
    const first = await pixels(page, ids);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.preset('high');
      h.daylight(3);
      h.teleport(3, 2);
      h.settings({ colourBlind: true, bloom: 150, brightness: 130 });
      h.advance(0.2, 10);
    });
    await photograph(page, ids);
    const second = await pixels(page, ids);
    for (const [k, id] of ids.entries()) {
      let most = 0;
      for (let i = 0; i < first[k].length; i++) most = Math.max(most, Math.abs(first[k][i] - second[k][i]));
      expect(most, `${id}: the largest difference of a channel, of 255`).toBeLessThanOrEqual(2);
    }
  });

  test('taking them changes nothing of the game or of its picture, and leaves nothing on the graphics card', async ({ page }) => {
    await shift(page);
    await page.evaluate(() => {
      window.__hts!.look(0.4, -0.5);
      window.__hts!.advance(1, 10);
    });
    // the clock stands still: what the page shows now it shows again, unless something has been changed
    const look = async (): Promise<{ hash: string; held: number[]; frame: Buffer }> => {
      const [hash, textures, geometries] = await page.evaluate(() => {
        const h = window.__hts!;
        h.draw();
        const r = h.render();
        return [h.hash(), r.textures, r.geometries] as const;
      });
      return { hash, held: [textures, geometries], frame: await page.screenshot() };
    };
    const before = await look();
    expect(await photograph(page, ['tweezers.multi', 'crew.posts', 'carry.intake', 'find.marble'])).toBe(4);
    const after = await look();
    expect(after.hash).toBe(before.hash);
    expect(after.held).toEqual(before.held);
    expect(after.frame.equals(before.frame), 'the same picture to the byte').toBe(true);
  });

  test('those that show pieces of what is on the plate are taken again when another is served, and only those; back on the donut they are as they were', async ({ page }) => {
    await shift(page);
    await photograph(page);
    const taken = (): Promise<Record<string, string>> => page.evaluate(() => window.__hts!.photos().taken);
    /** The same shift on another plate, and what the booth takes for it by itself. */
    const serve = (plate: number): Promise<void> =>
      page.evaluate(async (plate) => {
        const h = window.__hts!;
        h.plate(plate);
        h.overlay('none');
        while (h.photos().left > 0) {
          h.draw();
          await new Promise((r) => setTimeout(r, 5));
        }
      }, plate);
    /** How many channels of each picture differ from the page's first ones, and how many by more than a tenth. (All of them are too much to hand over: they are kept, and looked at, in the page.) */
    const apart = (): Promise<Record<string, [number, number]>> =>
      page.evaluate(async () => {
        const w = window as Window & { __first?: Record<string, Uint8ClampedArray> };
        const now: Record<string, Uint8ClampedArray> = {};
        for (const [id, url] of Object.entries(window.__hts!.photos().taken)) {
          const map = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none' });
          const g = new OffscreenCanvas(map.width, map.height).getContext('2d', { willReadFrequently: true })!;
          g.drawImage(map, 0, 0);
          now[id] = g.getImageData(0, 0, map.width, map.height).data;
          map.close();
        }
        const first = (w.__first ??= now);
        return Object.fromEntries(Object.entries(now).map(([id, a]) => [id, [a.filter((x, i) => x !== first[id][i]).length, a.filter((x, i) => Math.abs(x - first[id][i]) > 25).length]]));
      });
    const donut = await taken();
    await apart();
    const again = (now: Record<string, string>, was: Record<string, string>): string[] => Object.keys(now).filter((id) => now[id] !== was[id]).toSorted();
    await serve(PLATE_BAGEL);
    const bagel = await taken();
    const ids = again(bagel, donut);
    const other = await apart();
    console.log(`[photos] taken again for the second order: ${ids.map((id) => `${id} ${other[id].join('/')}`).join(', ')}`);
    expect(Object.keys(bagel).toSorted(), 'none is lost').toEqual(ALL.toSorted());
    expect(ids).toEqual(expect.arrayContaining(['tweezers.multi', 'carry.tub', 'crew.ants']));
    expect(ids.length).toBeLessThan(ALL.length / 4);
    for (const id of ids) expect(other[id][1], `${id}: is another picture`).toBeGreaterThan(100);
    await serve(PLATE_DONUT);
    expect(again(await taken(), bagel)).toEqual(ids);
    expect(Object.entries(await apart()).filter(([, [n]]) => n > 0)).toEqual([]);
  });

  test('a lost picture costs none of them: those taken stay, those on their way are taken again when it is back', async ({ page }) => {
    await shift(page);
    await photograph(page, ['tweezers.speed']);
    const [first] = await pixels(page, ['tweezers.speed']);
    const ids = ['brush.unlock', 'vac.unlock', 'crew.posts', 'find.key'];
    // lost as a driver reset loses it, in the middle of the work
    await page.evaluate(async (ids) => {
      const h = window.__hts!;
      const view = document.getElementById('view') as HTMLCanvasElement;
      const loser = view.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
      h.photograph(ids);
      // (two are on their way back from the graphics card, the rest have not been drawn)
      for (let i = 0; i < 3; i++) h.draw();
      await new Promise<void>((done) => {
        view.addEventListener('webglcontextlost', () => setTimeout(done, 0), { once: true });
        loser.loseContext();
      });
      for (let i = 0; i < 20; i++) {
        h.draw();
        await new Promise((r) => setTimeout(r, 20));
      }
      if (h.photos().left < 2) throw new Error('hardly anything was left to take when the picture was lost');
      loser.restoreContext();
      while (h.photos().left > 0) {
        h.draw();
        await new Promise((r) => setTimeout(r, 5));
      }
    }, ids);
    expect((await pixels(page, ['tweezers.speed']))[0]).toEqual(first);
    // and what was taken after it is a picture, not a blank
    for (const [k, px] of (await pixels(page, ids)).entries()) {
      expect(px.filter((a, i) => i % 4 === 3 && a > 250).length / sideOf(ids[k]) ** 2, ids[k]).toBeGreaterThan(0.02);
    }
  });
});

test.describe('in the menus', () => {
  test('the drawn icon stands until the picture is there, and nothing moves when it comes; a find still out there has none', async ({ page }) => {
    await shift(page);
    await page.evaluate((code) => {
      const h = window.__hts!;
      new Function('h', code)(h);
      h.overlay('none');
      for (const k of [0, 2]) {
        h.uncoverFind(k);
        const [u, v] = h.findsView(k).lies!;
        h.teleport(u + 1.2 / (170 + 57 * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.3, 10);
        if (!h.command({ t: 'takeFind', find: k })) throw new Error(`find ${k} not picked up`);
        h.advance(7, 4, { drawEvery: 1000 });
      }
      h.screen('catalog');
      h.advance(0.2, 10);
    }, own([ALL_CERTS], { tutorial: false }));
    const rows = (): Promise<{ id: string; box: number[]; icon: boolean; photo: number }[]> =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.catalog .cat-row')]
          .filter((r) => r.offsetParent !== null)
          .map((r) => {
            const b = r.getBoundingClientRect();
            const img = r.querySelector<HTMLImageElement>('.cat-pic img.photo');
            return { id: r.dataset.item!, box: [b.x, b.y, b.width, b.height], icon: r.querySelector('.cat-pic .icon') !== null, photo: img?.naturalWidth ?? 0 };
          }),
      );
    const before = await rows();
    expect(before.length).toBeGreaterThan(10);
    expect(before.every((r) => r.icon && r.photo === 0)).toBe(true);
    await photograph(page, ['tweezers.', 'brush.', 'find.birthdayCandle', 'find.raisin']);
    const after = await rows();
    expect(after.map((r) => [r.id, r.box])).toEqual(before.map((r) => [r.id, r.box]));
    const has = (id: string): boolean => /^(tweezers|brush)\./.test(id);
    expect(after.map((r) => [r.id, r.photo, r.icon])).toEqual(after.map((r) => [r.id, has(r.id) ? sideOf(r.id) : 0, !has(r.id)]));
    // the Lost & Found: what is on the shelf has its photograph, the rest keeps its secret
    await page.evaluate(() => {
      const h = window.__hts!;
      h.screen('lostfound');
      h.advance(0.2, 10);
    });
    const tags = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.lostfound .lf-tag')].map((t) => ({ find: Number(t.dataset.find), taken: t.classList.contains('taken'), photo: t.querySelector<HTMLImageElement>('.lf-pic img.photo')?.naturalWidth ?? 0, place: t.querySelector('.lf-pic') !== null })),
    );
    expect(tags.length).toBe(FINDS.length);
    for (const t of tags) expect([t.find, t.taken, t.photo, t.place]).toEqual([t.find, [0, 2].includes(t.find), [0, 2].includes(t.find) ? 192 : 0, [0, 2].includes(t.find)]);
  });

  test('each page of the handbook but the controls has a print pasted in, blank until its picture is there; the words keep their places', async ({ page }) => {
    await shift(page);
    const pages = (): Promise<{ id: string; prints: number; photo: number; words: number[][] }[]> =>
      page.evaluate(() => {
        const h = window.__hts!;
        h.overlay('none');
        h.screen('handbook');
        return h.handbook().issued.map((id) => {
          h.handbookTurn(id);
          const sheet = document.querySelector('.hb-sheet')!;
          return {
            id,
            prints: sheet.querySelectorAll('.hb-pic').length,
            photo: sheet.querySelector<HTMLImageElement>('.hb-pic img.photo')?.naturalWidth ?? 0,
            words: [...sheet.querySelectorAll('.hb-line, .hb-rule')].map((e) => {
              const b = e.getBoundingClientRect();
              return [b.x, b.y, b.width, b.height];
            }),
          };
        });
      });
    const before = await pages();
    expect(before.map((p) => p.id)).toEqual(HANDBOOK.filter(fromStart).map((p) => p.id));
    expect(before.map((p) => [p.id, p.prints, p.photo])).toEqual(before.map((p) => [p.id, p.id === 'controls' ? 0 : 1, 0]));
    await photograph(page, ['page.locker', 'tweezers.snap']);
    const after = await pages();
    expect(after.map((p) => [p.id, p.photo, p.words])).toEqual(before.map((p) => [p.id, ['locker', 'job'].includes(p.id) ? 384 : 0, p.words]));
  });
});

test.describe('in the shipped game', () => {
  test.use({ viewport: { width: 640, height: 400 } });
  const taken = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __reads: number }).__reads / 2);
  /** Counts what is read back through a buffer: two of them a photograph, and nothing else in the game does it. */
  const counting = (device: string): void => {
    const w = window as unknown as { __reads: number };
    w.__reads = 0;
    const gl = WebGL2RenderingContext.prototype;
    const read = gl.readPixels as (...a: unknown[]) => void;
    gl.readPixels = function (this: WebGL2RenderingContext, ...a: unknown[]) {
      if (typeof a[6] === 'number') w.__reads++;
      return read.apply(this, a);
    } as typeof gl.readPixels;
    if (!device) return;
    const ask = gl.getParameter;
    gl.getParameter = function (this: WebGL2RenderingContext, what: number) {
      return what === 37446 ? device : ask.call(this, what);
    };
  };
  /** From the title into the first shift, its cold open cut short by a click: at work, at the Pass. */
  const start = async (page: Page): Promise<void> => {
    await page.click('.title-btn.new');
    await expect(page.locator('#hud, .hud').first()).toHaveClass(/cold-open/);
    await page.mouse.click(320, 200);
    await expect(page.locator('#hud, .hud').first()).not.toHaveClass(/cold-open/);
  };
  /** The locker's rows that can be seen now: how many, and how many of them show a photograph. */
  const seen = (page: Page): Promise<[number, number]> =>
    page.evaluate(() => {
      const rows = [...document.querySelectorAll<HTMLElement>('.catalog .cat-row')].filter((r) => {
        const b = r.querySelector('.cat-pic')!.getBoundingClientRect();
        return b.height > 0 && b.bottom > 0 && b.top < window.innerHeight;
      });
      return [rows.length, rows.filter((r) => (r.querySelector<HTMLImageElement>('img.photo')?.naturalWidth ?? 0) > 0).length];
    });
  const allSeen = async (page: Page): Promise<number> => {
    let n = 0;
    await expect
      .poll(
        async () => {
          const [all, there] = await seen(page);
          n = all;
          return all > 0 && there === all;
        },
        { timeout: 60_000 },
      )
      .toBe(true);
    return n;
  };

  test('behind the title they are taken by themselves, at work none, in the open locker the ones it shows first', async ({ page }) => {
    await page.addInitScript(counting, 'ANGLE (A graphics card, D3D11)');
    await page.goto(PROD_URL);
    await expect.poll(() => taken(page), { timeout: 90_000 }).toBeGreaterThan(3);
    await start(page);
    await page.waitForTimeout(500);
    const at = await taken(page);
    await page.waitForTimeout(4000);
    expect(await taken(page), 'at work the booth is closed').toBe(at);
    await page.keyboard.press('Tab');
    await page.click('.menu-tab[data-branch=paperwork]');
    // (at the start that page has one row; some fifty things stand before it in the booth's list)
    expect(await allSeen(page)).toBeGreaterThan(0);
    expect(await taken(page)).toBeLessThan(at + 30);
  });

  test('where the processor draws, only what a menu shows is taken, and only then', async ({ page }) => {
    await page.addInitScript(counting, '');
    await page.goto(PROD_URL);
    await expect(page.locator('.title-btn.new')).toBeVisible();
    await page.waitForTimeout(6000);
    expect(await taken(page)).toBe(0);
    await start(page);
    await page.keyboard.press('Tab');
    const rows = await allSeen(page);
    await page.waitForTimeout(3000);
    expect(await taken(page)).toBeLessThanOrEqual(rows + 1);
  });
});
