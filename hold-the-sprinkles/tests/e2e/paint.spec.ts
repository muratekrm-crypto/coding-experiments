// A page that paints only what is looked at (paint.ts) shows the same pictures: the claim most of the browser tests rest on
// (their page paints nothing but the frames their screenshots take). The same moments of a late shift are played on two pages,
// one painting every frame and one only those asked for, and the pictures are held together pixel for pixel.

import { decodePng } from '../../tools/png.ts';
import { BTN_GUST, BTN_USE } from '../../src/sim/index.ts';
import { expect, refusePointerLock, test } from './fixtures.ts';
import { paintWhenLookedAt } from './paint.ts';
import { handOver } from './played.ts';

for (const preset of ['high', 'low'] as const) {
  test(`a picture painted only when it is looked at is the one of a page that painted all along, pixel for pixel (${preset})`, async ({ browser }) => {
    test.setTimeout(600_000);
    const taken: { pics: Buffer[]; hash: string; painted: number }[] = [];
    for (const thin of [false, true]) {
      const context = await browser.newContext({ viewport: { width: 960, height: 600 } });
      await context.addInitScript(refusePointerLock);
      await handOver(context);
      const page = await context.newPage();
      const wrong: string[] = [];
      page.on('pageerror', (e) => wrong.push(e.message));
      if (thin) await paintWhenLookedAt(page);
      // No frame of the page's own before its clock is frozen: what moves by itself (a lamp's blink, the rows of a strip) goes by
      // the time shown since the page opened, and would stand elsewhere on each page, however it paints.
      await page.addInitScript(() => {
        const real = window.requestAnimationFrame.bind(window);
        const held: FrameRequestCallback[] = [];
        window.requestAnimationFrame = (f) => held.push(f);
        (window as unknown as { __letGo: () => void }).__letGo = () => {
          window.requestAnimationFrame = real;
          for (const f of held.splice(0)) real(f);
        };
      });
      await page.goto(`./?test=1&fresh&preset=${preset}`);
      // (asked by a timer: Playwright asks in every frame, and there is none)
      await page.waitForFunction(() => window.__hts?.ready === true, undefined, { polling: 50 });
      const pics: Buffer[] = [];
      const shoot = async (): Promise<void> => {
        // the picture alone: what lies over it is the page's own, painted by the browser and moving on its clock
        await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }' });
        pics.push(await page.screenshot({ type: 'png' }));
      };
      // two hours in: the crew at work, the flies out, a few seconds gone by
      await page.evaluate(() => {
        const h = window.__hts!;
        h.freeze(true);
        (window as unknown as { __letGo: () => void }).__letGo();
        h.fixture('2h');
        h.overlay('none');
        h.drive(5, { fps: 5 });
      });
      await shoot();
      // in the middle of things: the tool in use, a gust on its way, pieces in the air
      await page.evaluate(
        ([use, gust]) => {
          const h = window.__hts!;
          const c = h.state().camera as { yaw: number; pitch: number };
          for (let i = 0; i < 16; i++) h.play(1, { mf: 0.4, yaw: c.yaw, aimYaw: c.yaw, aimPitch: c.pitch, buttons: use | (i === 4 ? gust : 0) }, 1 / 60);
        },
        [BTN_USE, BTN_GUST] as const,
      );
      await shoot();
      // another place altogether, seen for the first time, a few frames after getting there
      await page.evaluate(() => {
        const h = window.__hts!;
        h.teleport(2.4, 0.5);
        h.look(1.1, -0.25);
        h.advance(0.2, 20);
      });
      await shoot();
      taken.push({ pics, hash: await page.evaluate(() => window.__hts!.hash()), painted: thin ? await page.evaluate(() => (window as unknown as { __painted: number }).__painted) : 0 });
      expect(wrong).toEqual([]);
      await context.close();
    }
    const [always, thin] = taken;
    expect(thin.hash).toBe(always.hash);
    expect(thin.painted, 'it did paint for its pictures').toBeGreaterThan(0);
    for (let i = 0; i < always.pics.length; i++) {
      const a = decodePng(always.pics[i]);
      const b = decodePng(thin.pics[i]);
      expect([b.width, b.height]).toEqual([a.width, a.height]);
      let differ = 0;
      const seen = new Set<number>();
      for (let p = 0; p < a.rgba.length; p += 4) {
        if (a.rgba[p] !== b.rgba[p] || a.rgba[p + 1] !== b.rgba[p + 1] || a.rgba[p + 2] !== b.rgba[p + 2]) differ++;
        seen.add((a.rgba[p] << 16) | (a.rgba[p + 1] << 8) | a.rgba[p + 2]);
      }
      expect(seen.size, `picture ${i} shows something`).toBeGreaterThan(1000);
      expect(differ, `pixels of picture ${i} that differ`).toBe(0);
    }
  });
}

// What would be wrong in a frame is still said in one that is not painted: every call is made and checked by the browser as ever.
// (One check needs the count of vertices: an index buffer shorter than what is drawn from it. That shows in the frames that
// are painted: every screenshot, the specs that paint everything, and a run with HTS_PAINT=always.)
test('a frame that is not painted still tells of a page error, a console error and a WebGL call gone wrong', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(refusePointerLock);
  const page = await context.newPage();
  const said: string[] = [];
  // (as the tests' own watch listens, fixtures.ts)
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') said.push(m.text());
  });
  page.on('pageerror', (e) => said.push(`page error: ${e.message}`));
  await paintWhenLookedAt(page);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  const after = async (what: () => void): Promise<string> => {
    said.length = 0;
    await page.evaluate(what);
    await page.waitForTimeout(300);
    return said.join('\n');
  };
  expect(await after(() => window.__hts!.advance(0.5, 10)), 'nothing is wrong to begin with').toBe('');
  // something thrown in the middle of a frame, by the page itself
  expect(
    await after(() => {
      requestAnimationFrame(() => {
        throw new Error('thrown in a frame');
      });
    }),
  ).toContain('page error: thrown in a frame');
  expect(await after(() => console.error('said in a frame'))).toContain('said in a frame');
  // the game's own frame, one of its calls spoiled on the way to the browser
  for (const [call, spoil, says] of [
    ['useProgram', 'null program', 'no valid shader program in use'],
    // (the call itself, and every draw that then reads the wrong texture)
    ['bindTexture', 'wrong target', 'Mismatch between texture format and sampler type'],
    ['uniformMatrix4fv', 'short matrix', 'INVALID_VALUE'],
  ] as const) {
    const heard = await after(
      new Function(`
        const gl = WebGL2RenderingContext.prototype;
        const was = gl.${call};
        gl.${call} = function (...a) {
          if (${JSON.stringify(spoil)} === 'null program') a[0] = null;
          if (${JSON.stringify(spoil)} === 'wrong target') a[0] = 1;
          if (${JSON.stringify(spoil)} === 'short matrix') a[2] = new Float32Array(3);
          return was.apply(this, a);
        };
        const c = window.__hts.state().camera;
        window.__hts.look(c.yaw + 0.3, c.pitch);
        window.__hts.advance(0.2, 10);
        gl.${call} = was;
      `) as () => void,
    );
    expect(heard, `${call} with a ${spoil}`).toContain(says);
  }
  expect(await page.evaluate(() => (window as unknown as { __painted: number }).__painted), 'and nothing was painted').toBe(0);
  await context.close();
});
