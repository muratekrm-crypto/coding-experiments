// Painting only what somebody looks at (job M7-12).
//
// Here a processor paints, and a frame costs it up to two seconds at High; the first of a page some ten more, while the frosting's
// program is compiled. Most browser tests read the page and the game (its words, its layout, its state, the renderer's counters)
// and look at a picture once or never. So the WebGL calls that paint can be turned off: each draw call is still made, with
// nothing to draw in it (its count of vertices is 0), and clearing and copying the whole picture are left out. Everything else
// goes on as ever: the game's frames, three.js with its sorting, its programs and its uniforms, every texture sent.
//
// When the test takes a picture, the last frame is painted then, once more and in full (the renderer's drawPicture, from the scene
// as that frame set it up: no frame of the game is added). Why that is the picture it would have been: a frame of this renderer
// begins with a cleared target and takes nothing painted from the frame before it; its targets are the post pass's, painted
// afresh in every frame, and the few pictures the game draws for itself and keeps (the room, table 7, the shadows on the glaze),
// which the renderer's repaint draws again: a new one belongs there too; and all that lasts from frame to frame (textures,
// buffers, whatever is eased by drawn time) is kept by calls that are still made. paint.spec.ts holds the two together, pixel
// for pixel.

import type { BrowserContext, Locator, Page } from '@playwright/test';

interface Painter {
  __noPaint: boolean;
  /** Draw calls made with painting on. */
  __painted: number;
  /** Calls that would have painted, since the page last painted. */
  __unseen: number;
}

/**
 * Before the page's scripts: the calls that paint can be turned off (window.__noPaint). `fromTheStart`: the page paints nothing
 * until told to. `leaveOut`: the draw calls are not made at all then, as allocation.spec.ts has measured from the first
 * (job M7-10): a frame's time and bytes read differently with empty calls, and its limits were set without them.
 */
export async function noPainting(where: Page | BrowserContext, { fromTheStart = false, leaveOut = false } = {}): Promise<void> {
  await where.addInitScript(([off, leaveOut]) => {
    const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => void>;
    const w = window as unknown as Painter;
    w.__noPaint = off;
    w.__painted = 0;
    w.__unseen = 0;
    // where each call has its count of vertices
    for (const [k, count] of [['drawArrays', 2], ['drawElements', 1], ['drawArraysInstanced', 2], ['drawElementsInstanced', 1], ['drawRangeElements', 3], ['clear', -1], ['blitFramebuffer', -1]] as const) {
      const call = gl[k];
      gl[k] = function (...a: unknown[]): void {
        if (w.__noPaint) {
          w.__unseen++;
          if (leaveOut || count < 0) return;
          a[count] = 0;
        } else if (count >= 0) w.__painted++;
        call.apply(this, a);
      };
    }
  }, [fromTheStart, leaveOut]);
}

/**
 * Paint what the page shows now, whole: with the test hooks its last frame over again; without them (the production build, a page
 * still opening) the next frame the page draws by itself. A page that has drawn nothing
 * since it last painted still shows that frame, and is left as it is. Returns whether painting was off.
 */
async function paintNow(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const w = window as unknown as Painter;
    if (!w.__noPaint) return false;
    if (w.__unseen === 0) return true;
    w.__noPaint = false;
    w.__unseen = 0;
    if (window.__hts?.ready) {
      window.__hts.repaint();
      return true;
    }
    const frame = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
    const was = w.__painted;
    // (a page that has stopped drawing meanwhile is as it is)
    for (const until = performance.now() + 5000; w.__painted === was && performance.now() < until; ) await frame();
    await frame();
    return true;
  });
}

/**
 * On a page that paints only when it is looked at: every frame painted from here on (`on`), or no longer. For a measure that takes a
 * picture of each frame, and for what times the painting itself. The next frame drawn is painted; the last one is not.
 */
export async function painting(page: Page, on: boolean): Promise<void> {
  if (process.env.HTS_PAINT === 'always') return;
  await page.evaluate((on) => {
    const w = window as unknown as Painter;
    if (w.__noPaint === undefined) throw new Error('this page paints every frame: its spec does not use paint.ts');
    w.__noPaint = !on;
  }, on);
}

/** From here on the page paints only for its screenshots, the whole page's or a part's. */
export async function paintWhenLookedAt(page: Page): Promise<void> {
  await noPainting(page.context(), { fromTheStart: true });
  const looked = async <T>(p: Page, shoot: () => Promise<T>): Promise<T> => {
    const was = await paintNow(p);
    try {
      return await shoot();
    } finally {
      if (was) await painting(p, false);
    }
  };
  const wrap = (p: Page): void => {
    const shot = p.screenshot.bind(p);
    p.screenshot = (o) => looked(p, () => shot(o));
    const locator = p.locator.bind(p);
    p.locator = (...a): Locator => {
      const l = locator(...a);
      const part = l.screenshot.bind(l);
      l.screenshot = (o) => looked(p, () => part(o));
      return l;
    };
  };
  wrap(page);
  page.context().on('page', wrap);
}
