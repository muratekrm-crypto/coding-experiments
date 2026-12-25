// No shader is left to compile while the player is at work (D467). The title's first frames compile what they draw, and
// the game compiles the rest behind the title (renderer.ts, compileAhead): one left to its first showing would hold the
// picture up then, for as long as the graphics driver takes, at the first pluck, the first gust, the first fly.
// Here every program the page links is counted, and every one that three.js asks where its uniforms are, which it does at
// a program's first use and which waits for the driver as well. Once the page says that all are compiled, none is linked
// and none is asked any more, whatever comes on screen: a new shift with its cold open, the reference player's shift at every stage of it with the player's
// hands at work, the ending with the whole party and the receipt, another donut. Nothing is painted meanwhile (that
// takes a processor long, and links nothing). A new kind of thing in the scene that is made only when it is first needed
// fails here: make it, or a mesh with its material, when the renderer is made.
// The last test counts what each shader asks of the machine, on either plate: the browser of these tests gives more than
// a graphics chip does, and would not say.

import type { Page } from '@playwright/test';
import { COLD_OPEN } from '../../src/content/coldopen.ts';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { PLATE_BAGEL } from '../../src/content/plates.ts';
import { expect, test } from './fixtures.ts';
import { noPainting } from './paint.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

/** In the page: the programs linked so far, and those asked for their uniforms, each as its vertex shader's inputs. */
interface Linked {
  __links: string[];
  __asked: string[];
}

const links = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as Linked).__links);
const asked = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as Linked).__asked);
/** Every shader compiled, as the renderer says. */
const compiled = (page: Page): Promise<unknown> => page.waitForFunction(() => window.__hts!.compiled(), null, { timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await noPainting(page, { fromTheStart: true });
  await page.addInitScript(() => {
    const w = window as unknown as Linked;
    w.__links = [];
    w.__asked = [];
    const gl = WebGL2RenderingContext.prototype;
    const { attachShader, linkProgram, getProgramParameter } = gl;
    const inputs = new WeakMap<WebGLProgram, string>();
    gl.attachShader = function (program, shader) {
      const its = (this.getShaderSource(shader) ?? '').match(/^in [^;]+/gm);
      if (its && !inputs.has(program)) inputs.set(program, its.join(', '));
      attachShader.call(this, program, shader);
    };
    gl.linkProgram = function (program) {
      w.__links.push(inputs.get(program) ?? '');
      linkProgram.call(this, program);
    };
    // three.js asks how many uniforms a program has before it asks for each: a program without any is asked that too
    const known = new WeakSet<WebGLProgram>();
    gl.getProgramParameter = function (program, name) {
      if (name === this.ACTIVE_UNIFORMS && !known.has(program)) {
        w.__asked.push(inputs.get(program) ?? '');
        known.add(program);
      }
      return getProgramParameter.call(this, program, name) as unknown;
    };
  });
});

for (const preset of ['test', 'high'] as const) {
  test(`every shader is compiled behind the title: the cold open, every stage of a shift, the ending and its party compile none (${preset} preset)`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto(`./?test=1&coldopen&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await compiled(page);
    const ahead = await links(page);
    expect(ahead.length, 'programs linked behind the title').toBeGreaterThan(15);
    let q = (await asked(page)).length;
    expect(q, 'of them, asked for their uniforms there too').toBe(ahead.length);
    /** What was linked or asked since, and where. */
    const late: string[] = [];
    let n = ahead.length;
    const none = async (where: string): Promise<void> => {
      const all = await links(page);
      for (const what of all.slice(n)) late.push(`${where}: ${what}`);
      n = all.length;
      const used = await asked(page);
      for (const what of used.slice(q)) late.push(`${where}, asked: ${what}`);
      q = used.length;
    };

    // a new shift, with its cold open
    await page.evaluate(() => window.__hts!.freeze(true));
    await page.click('.title-btn.new');
    await page.waitForFunction(() => window.__hts!.mode() === 'play');
    await page.evaluate((s) => window.__hts!.advance(s, 10), COLD_OPEN.end + 2);
    await none('the cold open');

    // the shift, a minute of it at each stage
    for (const name of ['5min', '30min', '2h', '3h', '4h', 'lastCall'] as const) {
      await page.evaluate((name) => {
        window.__hts!.fixture(name);
        window.__hts!.drive(60, { fps: 10 });
      }, name);
      await none(`from ${name} on`);
    }

    // the last one, the bell, the ending with every decoration up, and the receipt
    await page.evaluate((code) => new Function('h', code)(window.__hts!), LAST_ONE);
    await page.evaluate((mc) => window.__hts!.grant(mc), partyMc(PARTY.length - 1));
    await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
    await none('the last one');
    await page.evaluate(() => window.__hts!.command({ t: 'bell' }));
    await page.evaluate((s) => window.__hts!.advance(s, 10), ENDING_SHOW.receipt + 5);
    expect(await page.evaluate(() => (window.__hts!.state() as { ending: number }).ending), 'seconds since the bell').toBeGreaterThan(ENDING_SHOW.receipt);
    await none('the ending');
    expect(late).toEqual([]);
  });
}

test('a picture lost and back: every shader is compiled again, and none is left to play', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await compiled(page);
  await page.evaluate(() => window.__hts!.freeze(true));
  const first = new Set(await links(page));
  const canvas = page.locator('#view');
  await canvas.evaluate(
    (c: HTMLCanvasElement) =>
      new Promise<void>((resolve) => {
        const ext = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
        c.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 50), { once: true });
        c.addEventListener('webglcontextrestored', () => setTimeout(resolve, 0), { once: true });
        ext.loseContext();
      }),
  );
  await compiled(page);
  const n = (await links(page)).length;
  const q = (await asked(page)).length;
  expect(n, 'programs linked, the lost ones and those made again').toBeGreaterThanOrEqual(2 * first.size);
  await page.evaluate(() => {
    window.__hts!.fixture('4h');
    window.__hts!.drive(60, { fps: 10 });
  });
  expect((await links(page)).slice(n)).toEqual([]);
  expect((await asked(page)).slice(q)).toEqual([]);
});

/**
 * The least a machine with WebGL 2 gives a shader, by the standard: the textures it may read, the rows of four numbers it
 * may be told, the inputs of a corner. Most graphics chips give 16 textures and not one more, the software that draws
 * these tests 32: a shader with a 17th would pass every other test and draw nothing for the player.
 */
const SURE = { textures: 16, rows: 224, inputs: 16 };

test('no shader asks for more than a machine with WebGL 2 is sure to give, on the donut and on the bagel', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __programs: [WebGL2RenderingContext, WebGLProgram][] };
    w.__programs = [];
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram } = gl;
    gl.linkProgram = function (program) {
      w.__programs.push([this, program]);
      linkProgram.call(this, program);
    };
  });
  await page.goto('./?test=1&fresh&preset=high');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await compiled(page);
  const donut = (await links(page)).length;
  await page.evaluate((plate) => window.__hts!.plate(plate), PLATE_BAGEL);
  await compiled(page);
  expect((await links(page)).length, "programs, the bagel's own included").toBeGreaterThan(donut);
  const asks = await page.evaluate(() => {
    const G = WebGL2RenderingContext;
    // how many rows a number of each kind takes, and how much of a row; what is none of these is a texture
    const rows = new Map<number, [number, 4 | 3 | 2 | 1]>([
      [G.FLOAT, [1, 1]], [G.INT, [1, 1]], [G.BOOL, [1, 1]], [G.UNSIGNED_INT, [1, 1]], [G.FLOAT_VEC2, [1, 2]], [G.INT_VEC2, [1, 2]],
      [G.FLOAT_VEC3, [1, 3]], [G.INT_VEC3, [1, 3]], [G.FLOAT_VEC4, [1, 4]], [G.INT_VEC4, [1, 4]], [G.FLOAT_MAT3, [3, 3]], [G.FLOAT_MAT4, [4, 4]],
    ]);
    return (window as unknown as { __programs: [WebGL2RenderingContext, WebGLProgram][] }).__programs.map(([gl, program], i) => {
      const wide = { 4: 0, 3: 0, 2: 0, 1: 0 };
      const textures: string[] = [];
      for (let k = 0; k < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number); k++) {
        const u = gl.getActiveUniform(program, k)!;
        const its = rows.get(u.type);
        if (its) wide[its[1]] += its[0] * u.size;
        else for (let n = 0; n < u.size; n++) textures.push(u.name);
      }
      // as the standard packs them, at the worst: single numbers go beside the threes, pairs have rows of their own
      const told = wide[4] + wide[3] + wide[2] + Math.max(0, wide[1] - wide[3]);
      return { i, textures, rows: told, inputs: gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) as number };
    });
  });
  const most = asks.reduce((a, b) => (b.textures.length > a.textures.length ? b : a));
  expect(most.textures.length, 'textures of the shader that reads most').toBeGreaterThan(8);
  const over = asks.filter((x) => x.textures.length > SURE.textures || x.rows > SURE.rows || x.inputs > SURE.inputs);
  expect(over.map((x) => `${x.i < donut ? 'donut' : 'bagel'}: ${x.textures.length} textures (${x.textures.join(' ')}), ${x.rows} rows, ${x.inputs} inputs`)).toEqual([]);
});
