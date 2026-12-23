/**
 * node tools/demo.mjs render --do demo/render.steps.mjs
 * Plays the render demo with a real mouse and keys, takes a picture at every stage (shots/render/) and checks what can be measured.
 * PART=desk,hands,things,light,paper,clippings,modes,twice,speed,robust for some of the parts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { crop, read } from '../tools/lib/png.mjs';
import { difference } from '../tools/lib/measure.mjs';

const dir = path.resolve(import.meta.dirname, '../shots/render'), only = process.env.PART?.split(',');
const does = p => !only || only.includes(p), round = v => Math.round(v * 100) / 100;

/** Where to press for the things on the desk; the middle of a held thing; a place beside everything. */
const AT = { tin: [540, 440], letter: [1000, 860], pad: [790, 700], glove: [1430, 420], pouch: [1320, 850], ring: [480, 850], bell: [1070, 440], compass: [845, 345] };
const MIDDLE = [960, 560], BESIDE = [200, 960];

// ───────────────────────────────────────────────────────────── measures

/** Share of px that differ by more than `limit` of 255, in percent. */
const differs = (a, b, limit = 0) => difference(a, b, limit).changed;
const LIN = v => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
/** Contrast between the darkest hundredth of an area and its middle tone, as it is counted for text (1 to 21). */
function ink(pic, box) {
  const c = crop(pic, ...box), lum = new Float64Array(c.w * c.h);
  for (let i = 0; i < lum.length; i++) lum[i] = LIN(c.data[i * 4]) * .2126 + LIN(c.data[i * 4 + 1]) * .7152 + LIN(c.data[i * 4 + 2]) * .0722;
  lum.sort(); const at = f => lum[Math.floor(f * (lum.length - 1))] + .05; return at(.5) / at(.01);
}
/**
 * What certain marks change in the picture: the same place with them and without. Lightness (0 to 100) of cells of 5 px, about one engraved line;
 * the mean of the tenth that changes most. Below 1 nobody sees it. (To compare with the surroundings instead is not enough: print beside it hides the marks from the measure, not from the eye.)
 */
function marks(a, b, [x, y, w, h], q = 5) {
  const cells = pic => { const c = crop(pic, x, y, w, h), out = []; for (let j = 0; j + q <= h; j += q) for (let i = 0; i + q <= w; i += q) { let s = 0; for (let n = 0; n < q * q; n++) { const o = ((j + (n / q | 0)) * w + i + n % q) * 4; s += LIN(c.data[o]) * .2126 + LIN(c.data[o + 1]) * .7152 + LIN(c.data[o + 2]) * .0722; } s /= q * q; out.push(s > .008856 ? 116 * Math.cbrt(s) - 16 : 903.3 * s); } return out; };
  const p = cells(a), d = cells(b).map((v, i) => Math.abs(v - p[i])).sort((m, n) => n - m), n = Math.ceil(d.length / 10); return d.slice(0, n).reduce((s, v) => s + v, 0) / n;
}
/** How far a px strays at most from the mean of its neighbourhood, in steps of 255. A line across the sheet makes 60 and more. */
function stray(pic, box, r = 7) {
  const c = crop(pic, ...box), g = (x, y) => c.data[(y * c.w + x) * 4 + 1]; let most = 0;
  for (let y = r; y < c.h - r; y++) for (let x = r; x < c.w - r; x++) {
    let sum = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) sum += g(x + i, y + j);
    most = Math.max(most, Math.abs(g(x, y) - sum / (2 * r + 1) ** 2));
  }
  return most;
}
/** px that could be called red: hue within 15° of 0, and not grey. */
function reds(pic) {
  let n = 0; for (let i = 0; i < pic.data.length; i += 4) { const [r, g, b] = pic.data.subarray(i, i + 3), hi = Math.max(r, g, b), lo = Math.min(r, g, b); if (hi === r && hi - lo > 40 && Math.abs(g - b) / (hi - lo) < .25) n++; } return n;
}

export default async (page, shot) => {
  fs.mkdirSync(dir, { recursive: true }); const bad = [], taken = [];
  const check = (ok, what) => { if (!ok) bad.push(what); console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); };

  // ─────────────────────────────────────────────────────────── the hand of the player

  const step = ms => page.evaluate(ms => __huc.step(ms, false), ms);
  /** Lets everything come to rest; gives the time it took. */
  const rest = async (most = 6000) => { let ms = 0; while (!(await page.evaluate(() => __huc.idle())) && ms < most) { await step(50); ms += 50; } return ms; };
  const picture = async name => { const f = path.join(dir, `${name}.png`); await page.evaluate(() => __huc.ready()); await shot(f); taken.push(f); return read(f); };
  const move = async ([x, y]) => { await page.mouse.move(x, y); await step(16); };
  const press = async (at, o) => { await move(at); await page.mouse.down(o); await step(16); await page.mouse.up(o); };
  const click = async (at, o) => { await press(at, o); return rest(); };
  const key = async k => { await page.keyboard.press(k); return rest(); };
  /** The pointer goes out of the way. */
  const away = async () => { await move(BESIDE); await rest(); };
  /** Drags in even steps, one per frame. `hold`: waits that long before letting go, so that nothing runs on. */
  const drag = async ([x, y], [dx, dy], { frames = 20, hold = 0, up = true } = {}) => {
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= frames; i++) { await page.mouse.move(x + dx * i / frames, y + dy * i / frames); await step(1000 / 60); }
    if (hold) await step(hold); if (up) await page.mouse.up();
  };
  /** The same picture without something that a switch of the held thing takes away. */
  const without = async flag => {
    const set = v => page.evaluate(([f, v]) => __huc.demo.hold.held.at(-1).set(f, v), [flag, v]); await set(false); const p = await picture('39-without'); await set(true); await page.evaluate(() => __huc.ready()); return p;
  };
  const front = async () => { await page.evaluate(() => { const { hold } = __huc.demo; hold.show(hold.held[0], 'front', true); }); await rest(); };
  const fresh = async () => { await page.reload(); await page.waitForFunction(() => window.__huc?.demo); await step(50); await page.evaluate(() => __huc.ready()); };

  // ─────────────────────────────────────────────────────────── looking into the running demo

  /** What is in the hand, and what has happened since the last call. */
  const state = () => page.evaluate(() => {
    const { hold, log } = __huc.demo, held = hold.held.map(t => ({ id: t.id.slice(5), yaw: t.pose.yaw, scale: t.pose.scale, side: hold.side(t), flags: { ...t.flags }, open: Object.fromEntries([...t.moves.values()].map(m => [m.name, m.at])) }));
    return { held, top: held.at(-1), log: log.splice(0).map(e => ({ type: e.type, thing: e.thing.slice(5), move: e.move, open: e.open, ms: e.ms, mat: e.mat, force: e.force })) };
  });
  const under = at => page.evaluate(([x, y]) => { const h = __huc.demo.stage.pick(x, y); return h && { thing: h.thing?.id.slice(5), part: h.part, face: h.face, region: h.region }; }, at);
  /** A spot where this thing is really met, also while it is inside another one. */
  const spotOf = id => page.evaluate(id => {
    const { stage, hold } = __huc.demo, all = hold.held.flatMap(t => [t, ...[...t.slots.values()].map(s => s.thing)]), [x, y, w, h] = all.find(t => t?.id === `demo.${id}`).box(), met = (i, j) => stage.pick(i, j)?.thing?.id === `demo.${id}`;
    for (let j = y; j < y + h; j += 3) for (let i = x; i < x + w; i += 3) if ([[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => met(i + a, j + b))) return [i, j]; return null;
  }, id);
  /** Box on the screen of a region of the held thing. */
  const boxOf = region => page.evaluate(region => {
    const { stage, hold, frame } = __huc.demo, [x, y, w, h] = hold.held.at(-1).box();
    for (let j = 0; j < h; j += 6) for (let i = 0; i < w; i += 6) if (stage.pick(x + i, y + j)?.region === region) return frame(x + i, y + j, { margin: 0, least: [8, 8], most: [900, 900] }); return null;
  }, region);
  /** Names of all regions that can be seen on the held thing. */
  const regions = () => page.evaluate(() => {
    const { stage, hold } = __huc.demo, [x, y, w, h] = hold.held.at(-1).box(), seen = new Set(); for (let j = 0; j < h; j += 6) for (let i = 0; i < w; i += 6) { const q = stage.pick(x + i, y + j, { layers: ['held'] }); if (q) seen.add(q.region); } return [...seen];
  });

  await fresh();

  if (does('desk')) {
    // ───────────────────────────────────────────────────────── every spot of every thing has a name
    await picture('01-desk');
    const found = await page.evaluate(() => {
      const { stage } = __huc.demo, seen = {}, t = performance.now(); let n = 0, none = 0;
      for (let y = 200; y < 960; y += 12) for (let x = 330; x < 1590; x += 12) { const h = stage.pick(x, y, { layers: ['papers'] }); n++; if (!h) continue; if (!h.region) none++; (seen[h.thing.id.slice(5)] ??= new Set()).add(h.region); }
      return { ms: (performance.now() - t) / n, none, seen: Object.fromEntries(Object.entries(seen).map(([id, s]) => [id, [...s]])) };
    });
    for (const [id, names] of Object.entries(found.seen)) console.log(`      ${id}: ${names.join(', ')}`);
    check(Object.keys(found.seen).length === 8 && !found.none, `8 things found, ${Object.values(found.seen).flat().length} regions, ${found.none} spots without a name`);
    check(found.ms < 1.5, `finding what lies under the pointer takes ${round(found.ms)} ms`);

    // The head is turned to the side: the desk goes by, the pointer still finds the same things.
    const was = await Promise.all([AT.glove, AT.pouch, AT.letter].map(under)); await page.evaluate(() => { const { stage } = __huc.demo; stage.view.x = 500; stage.invalidate(); });
    const now = await Promise.all([AT.glove, AT.pouch, AT.letter].map(([x, y]) => under([x - 500, y]))); await picture('02-looking-aside');
    check(JSON.stringify(was.map(h => [h.thing, h.region])) === JSON.stringify(now.map(h => [h?.thing, h?.region])), `the head turned by 500 px: ${now.map(h => `${h?.thing} ${h?.region}`).join(', ')}`);
  }

  if (does('hands')) {
    await fresh(); let s;

    // ───────────────────────────────────────────────────────── into the hand
    await move(AT.tin); await page.mouse.down(); await step(16); s = await state();
    check(s.log[0]?.type === 'lift' && s.log[0].mat === 'tin', 'it lifts in the first frame');
    await page.mouse.up(); const up = await rest(); s = await state();
    check(s.top?.id === 'tin' && s.top.side === 'front', `the tin is in the hand after ${up} ms`); await picture('03-tin');

    // ───────────────────────────────────────────────────────── turning
    await drag(MIDDLE, [205, 0], { frames: 12, hold: 100 }); await picture('04-turning'); await rest(); s = await state();
    check(s.top.side === 'left', `turned by 82°, it comes to rest on its left side (${round(s.top.yaw)}°)`);
    await key('f'); s = await state(); check(s.top.side === 'back' || s.top.side === 'front', `F shows the ${s.top.side}`);
    await front(); await drag(MIDDLE, [260, 60], { frames: 8 }); const on = await rest(); s = await state();
    check(on > 200 && Math.abs(s.top.yaw) > 110, `let go in full swing it runs on for ${on} ms, to ${round(s.top.yaw)}°`); await front();
    await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight'); s = await state();
    check(s.top.side === 'left' || s.top.side === 'right', 'three strokes of an arrow key turn it by a quarter'); await front(); await state();

    // ───────────────────────────────────────────────────────── the lid
    const lid = () => page.evaluate(() => { const f = __huc.demo.hold.held[0].parts.get('lid').faces[0], v = f.position.clone(); f.updateWorldMatrix(true, false); v.set(0, 120, 0).applyMatrix4(f.matrixWorld); return [v.x, v.y, v.z]; });
    await away(); const shut = await lid(); await move([960, 640]); await rest(); const stirred = await lid(), by = Math.hypot(...stirred.map((v, i) => v - shut[i]));
    check(by >= 1.5 && by <= 5, `the lid stirs by ${round(by)} px under the pointer`);
    await press([960, 640]); await step(130); await picture('05-lid'); await rest(); s = await state(); const first = s.log.find(e => e.type === 'worked');
    check(s.top.open.lid === 1 && first, `a click opens the lid in ${round(first?.ms ?? 0)} ms`); await away(); await picture('06-open');
    await key('e'); s = await state(); check(s.top.open.lid === 0, 'E shuts it'); await key('e'); s = await state(); const again = s.log.find(e => e.type === 'worked');
    check(again?.ms <= first.ms * .4, `the second opening takes ${round(again?.ms ?? 0)} ms`);
    await key('e'); await page.keyboard.press('e'); await step(16); await page.mouse.down(); await page.mouse.up(); s = await state(); check(s.top?.open.lid === 1, 'a click ends a movement at once'); await rest();

    // ───────────────────────────────────────────────────────── out of the tin, side by side, back into it
    await press(await spotOf('card')); await step(110); await picture('07-card-comes'); await rest(); s = await state();
    check(s.held.length === 2 && s.top.id === 'card' && s.log.some(e => e.type === 'out'), 'the card comes out and lies beside the tin');
    await key('f'); s = await state(); check(s.top.side === 'back' && s.held[0].side === 'front', 'F turns the card alone'); await picture('08-side-by-side');
    await key('Escape'); s = await state(); check(s.held.length === 1, 'Esc puts down what was taken last'); await click(BESIDE); s = await state();
    check(!s.held.length && s.log.some(e => e.type === 'put' && e.force > 0), 'a click beside it puts down the tin');
    const way = await page.evaluate(() => {
      const box = id => [...__huc.demo.stage.layers.papers.items].find(t => t.id === id).box(), c = box('demo.card'), t = box('demo.tin'), from = [c[0] + c[2] / 2, c[1] + c[3] / 2]; return { from, by: [t[0] + t[2] / 2 - from[0], t[1] + t[3] * .75 - from[1]] };
    });
    await drag(way.from, way.by, { frames: 14, up: false }); await picture('09-carried'); await page.mouse.up(); await rest(); s = await state();
    check(s.log.some(e => e.type === 'in' && e.thing === 'card'), 'carried back, the card goes into the open tin');

    // ───────────────────────────────────────────────────────── closer, and down again
    await click(AT.bell); await key('ArrowUp'); await key('ArrowUp'); await press([1000, 640]); await step(120); await picture('10-bell'); s = await state();
    check(s.log.some(e => e.type === 'work' && e.move === 'ring'), 'the bell rings'); await rest();
    await move(MIDDLE); await page.mouse.wheel(0, -300); await rest(); const near = (await state()).top.scale; await page.mouse.wheel(0, 900); await rest(); const far = (await state()).top.scale;
    check(near > far * 1.3, `the wheel brings it closer: ${round(near)} instead of ${round(far)}`);
    await click(MIDDLE, { button: 'right' }); s = await state(); check(!s.held.length, 'the right button puts it down');
  }

  if (does('things')) {
    await fresh(); let s;
    await click(AT.letter); await press(MIDDLE); await step(190); await picture('11-unfolding'); await rest(); await away(); s = await state();
    check(s.top?.open.letter === 1, 'the letter unfolds'); await picture('12-letter'); await key('e'); await key('Escape');

    await click(AT.pouch); await state(); await key('e'); s = await state();
    check(s.log.filter(e => e.type === 'worked').map(e => e.move).join() === 'button,flap', 'the pouch: first the button, then the flap'); await away(); await picture('13-pouch');
    await press(await spotOf('key')); await step(120); await picture('14-key-comes'); await rest(); s = await state();
    check(s.held.length === 2 && s.top.id === 'key', 'the key comes out of its pocket'); await picture('15-pouch-and-key'); await key('Escape'); await key('Escape');

    await click(AT.glove); await drag(MIDDLE, [130, 40], { hold: 100 }); await picture('16-glove'); await key('Escape');
    await click(AT.ring); await away(); const inside = await regions(); check(['names', 'date', 'ever'].every(r => inside.includes(r)), `inside the ring one finds ${inside.join(', ')}`); await picture('17-ring'); await key('Escape');

    // ───────────────────────────────────────────────────────── the compass: a seal that tears, a lid that lifts off, glass, a card that turns, a drawer
    await click(AT.compass); await away(); s = await state(); check(s.top.flags.torn === false, 'the compass box is sealed'); await picture('18-compass');
    await page.keyboard.press('e'); await step(230); await picture('19-lid-lifts'); await rest(); await away(); s = await state();
    check(s.top.open.lid === 1 && s.top.flags.torn === true, 'its lid lifts off, and the seal tears'); await picture('20-compass-open');
    const mid = await page.evaluate(() => { const f = __huc.demo.hold.held[0].parts.get('rose').faces[0]; f.updateWorldMatrix(true, false); return [f.matrixWorld.elements[12], -f.matrixWorld.elements[13]]; });
    const card = [mid[0] + 50, mid[1] + 30], at = await under(card); check(at.part === 'rose' && at.region === 'card', `one points through the glass: ${at.part}, ${at.region}`);
    await click(card); s = await state(); check(s.top.open.rose === 1, 'a click turns the card by one stop');
    await click([mid[0], mid[1] + 172]); s = await state(); check(s.top.open.drawer === 1, 'the drawer slides out');
    await press(await spotOf('stub')); await rest(); s = await state(); check(s.top.id === 'stub', 'there is a pencil in it'); await picture('21-drawer');
    await key('Escape'); await key('f'); s = await state(); check(s.top.side === 'back' && (await regions()).includes('owner'), 'turned over, the lid shows a table and a name'); await picture('22-inside-the-lid');
  }

  if (does('light')) {
    // ───────────────────────────────────────────────────────── a scratched name that only a low lamp shows
    await fresh(); await click(AT.tin); await key('e'); await away(); const box = await boxOf('scratches');
    const high = marks(await picture('30-lamp-high'), await without('scratched'), box); await key('l'); const low = marks(await picture('31-lamp-low'), await without('scratched'), box);
    check(high < 1, `under the high lamp the scratched name changes the picture by ${round(high)} of 100 steps of lightness`); check(low > 20, `under the low lamp by ${round(low)}`);

    // ───────────────────────────────────────────────────────── the lamp in the hand
    const lamp = () => page.evaluate(() => { const { stage, lamp } = __huc.demo; return { at: lamp.at, x: stage.lamp.x, y: stage.lamp.y, z: stage.lamp.z }; }); let l = await lamp();
    await drag([l.x - 20, l.y - 10], [700, 330], { up: false }); check((await lamp()).at === 'hand', 'the lamp is in the hand'); await page.mouse.up(); await rest(); await picture('32-lamp-moved');
    l = await lamp(); check(l.at === 'down' && l.z < 300, `it stays where it was left, ${round(l.z)} px high`); await key('l'); l = await lamp(); check(l.z > 600, `L sends it home again, ${round(l.z)} px high`);
  }

  if (does('paper')) {
    // ───────────────────────────────────────────────────────── a page of the paper kit: type, handwriting, and what has pressed through from the sheet above
    await fresh(); await click(AT.pad); await away(); const box = {}, pressed = ['sheet.1', 'sheet.2', 'sheet.3', 'sheet.4'];
    const type = { maker: ['print of 22 px', 7], advertisement: ['print of 17 px', 6], list: ['handwriting of 26 px', 4] }; for (const r of [...Object.keys(type), ...pressed]) box[r] = await boxOf(r);
    const [x, y] = await page.evaluate(() => __huc.demo.hold.held[0].box().map(Math.round)), blank = [[x + 260, y + 160, 150, 32], [x + 290, y + 208, 120, 32], [x + 24, y + 256, 380, 28]];
    const views = {}, view = async (lamp, name) => { views[lamp] = [await picture(name), await without('pressed')]; }; await view('high', '33-paper-high'); await key('l'); await view('low', '34-paper-low');
    await page.evaluate(([x, y]) => __huc.demo.lamp.down(x, y), [x - 80, y + 400]); await rest(); await view('low, close by', '35-paper-close');
    for (const [lamp, [pic, none]] of Object.entries(views)) {
      const seen = lamp === 'low, close by' ? ['list'] : Object.keys(type); // there the cord of the lamp hangs over the head of the page
      check(seen.every(r => ink(pic, box[r]) > type[r][1]), `lamp ${lamp}: ${seen.map(r => `${type[r][0]} ${round(ink(pic, box[r]))}:1`).join(', ')}`);
      const s = Math.max(...blank.map(b => stray(pic, b))); check(s < 14, `lamp ${lamp}: no line crosses the blank sheet (a px strays by ${round(s)} of 255 at most)`);
      const seenBy = pressed.map(r => marks(pic, none, box[r])), dark = pressed.map(r => ink(pic, box[r])), all = seenBy.map(round).join(', ');
      if (lamp === 'high') check(seenBy.every(m => m < 1), `lamp high: pressed writing cannot be seen, line by line ${all} of 100`); else check(seenBy.every(m => m > 10) && dark.every(d => d > 3), `lamp ${lamp}: pressed writing can be read, ${all} of 100, ${dark.map(round).join(', ')} to 1`);
    }
  }

  if (does('clippings')) {
    // ───────────────────────────────────────────────────────── cut out what is on the screen, change everything, draw it again from its recipe
    await fresh(); await click(AT.tin); await key('e'); await key('l'); await away(); const screen = await picture('40-before-cutting');
    // The bytes of a clipping go to the graphics memory at once. The test takes a copy on the way there.
    const spy = 'const { stage } = __huc.demo, keep = stage.plates.print; let bytes, size; stage.plates.print = function (d, w, h, ...a) { bytes = d; size = [w, h]; return keep.call(this, d, w, h, ...a); };';
    const cut = await page.evaluate(`(() => { ${spy} const box = __huc.demo.frame(960, 420), { recipe, print } = __huc.demo.snap(box); stage.plates.print = keep; print.drop(); return { box, recipe, bytes: [...bytes] }; })()`);
    const [, , w, h] = cut.box, then = { w, h, data: Uint8Array.from(cut.bytes) }, letters = JSON.stringify(cut.recipe).length, off = differs(crop(screen, ...cut.box), then, 2);
    check(off < .5, `a clipping of ${w} × ${h} px is what the screen shows (${round(off)} % of its px differ)`); check(letters < 1200, `its recipe has ${letters} letters`);
    await key('Escape'); await key('l'); await drag(AT.glove, [-500, 200]); await rest();
    const redraw = o => page.evaluate(`(async () => { ${spy} const print = await __huc.demo.develop(${JSON.stringify(cut.recipe)}, ${JSON.stringify(o)}); stage.plates.print = keep; print.drop(); return { size, bytes: [...bytes] }; })()`);
    const same = await redraw({}), twice = await redraw({ ratio: 2 }), small = await redraw({ w: 160 }), d = difference(then, { w, h, data: Uint8Array.from(same.bytes) }, 0), most = Math.round(d.max * 2.55);
    // A recipe rounds to a thousandth of a px: that can be measured but not seen.
    check(most <= 3 && d.changed < .5, `drawn again from the recipe it is the same picture: ${round(d.changed)} % of its px differ, by ${most} of 255 at most`);
    check(twice.size[0] === w * 2 && small.size[0] === 160, `also at twice the density (${twice.size.join(' × ')}) and small (${small.size.join(' × ')})`);
    await page.keyboard.down('Shift'); for (const at of [[930, 620], AT.bell, [1320, 720], AT.compass]) await click(at); await page.keyboard.up('Shift'); await picture('41-clippings');
    check((await page.evaluate(() => __huc.demo.cut.length)) === 4, 'four clippings lie on the wood');
  }

  if (does('modes')) {
    // ───────────────────────────────────────────────────────── the mode in which things go from side to side
    await fresh(); await page.evaluate(() => { __huc.demo.hold.mode = 'flip'; }); await click(AT.glove);
    await drag(MIDDLE, [150, 0], { up: false }); await picture('50-flip'); await page.mouse.up(); await rest(); let s = await state(); check(s.top.side === 'back', 'a pull to the side turns the glove over');
    await drag(MIDDLE, [-30, 0]); await rest(); s = await state(); check(s.top.side === 'back', 'a short pull does not'); await key('Escape'); await click(AT.tin);
    const seen = []; for (const k of ['Right', 'Right', 'Right', 'Right', 'Down', 'Up', 'Up']) { await key(`Arrow${k}`); seen.push((await state()).top.side); }
    check(seen.join() === 'left,back,right,front,top,front,bottom', `the arrow keys go round the tin: ${seen.join(', ')}`);
  }

  if (does('twice')) {
    // ───────────────────────────────────────────────────────── the same steps give the same pixels
    const play = async () => {
      await fresh(); await press(AT.tin); await step(100); const a = await picture('60-again'); await rest(); await drag(MIDDLE, [240, 70], { frames: 9 }); await step(150); const b = await picture('60-again');
      await rest(); await key('l'); await key('e'); const c = await picture('60-again'); await key('Escape'); await press(AT.compass); await step(180); return [a, b, c, await picture('60-again')];
    };
    const a = await play(), b = await play(), d = a.map((p, i) => differs(p, b[i])); check(d.every(v => v === 0), `played twice: ${d.map(round).join(', ')} % of the px differ`);
  }

  if (does('speed')) {
    // ───────────────────────────────────────────────────────── script time alone: the graphics of a test machine are done by software and say nothing
    const busy = async (name, start) => {
      await start(); const t = await page.evaluate(() => {
        const gl = __huc.demo.stage.renderer.getContext(), px = new Uint8Array(4), out = [];
        for (let i = 0; i < 24; i++) { const t = performance.now(); __huc.step(1000 / 60); out.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return out.sort((a, b) => a - b);
      }); await rest(); check(t[12] < 4, `${name}: ${round(t[12])} ms of script per frame, one in ten above ${round(t[21])}`);
    };
    await fresh(); await click(AT.glove); await busy('a glove turns', () => drag(MIDDLE, [330, 60], { frames: 8 })); await key('Escape');
    await click(AT.letter); await busy('a letter unfolds', () => page.keyboard.press('e')); await key('Escape');
    await click(AT.compass); await key('e'); await busy('an open compass turns', () => drag(MIDDLE, [330, 60], { frames: 8 })); await key('Escape'); await busy('the lamp comes down', () => page.keyboard.press('l'));
    const m = await page.evaluate(() => { const { stage } = __huc.demo, { drawn, bytes, workers } = stage.plates.stats, { calls, triangles } = stage.renderer.info.render; return { drawn, bytes, workers, calls, triangles }; });
    check(m.bytes < 250e6, `${m.drawn} plates, ${Math.round(m.bytes / 1e6)} MB, ${m.workers} workers, ${m.calls} calls and ${m.triangles} triangles in a frame`);
  }

  if (does('robust')) {
    // ───────────────────────────────────────────────────────── graphics memory lost, no workers to be had: the picture is the same
    await fresh(); const before = await picture('70-before');
    await page.evaluate(async () => {
      const { stage } = __huc.demo, x = stage.renderer.getContext().getExtension('WEBGL_lose_context'), on = n => new Promise(r => stage.canvas.addEventListener(n, r, { once: true }));
      const gone = on('webglcontextlost'); x.loseContext(); await gone; await new Promise(r => setTimeout(r, 100)); const back = on('webglcontextrestored'); x.restoreContext(); await back;
    });
    await step(50); check(differs(before, await picture('71-after')) === 0, 'the graphics memory was lost: everything is drawn again');
    await page.addInitScript(() => {
      const how = sessionStorage.getItem('worker'), Real = window.Worker; if (!how) return;
      window.Worker = class extends Real { constructor(url, o) { if (how === 'none' || !String(url).startsWith('blob:')) throw new DOMException('not here', 'SecurityError'); super(url, o); } };
    });
    for (const [how, what] of [['blob', 'workers start only from a blob: address'], ['none', 'no worker starts, the page draws']]) {
      await page.evaluate(h => sessionStorage.setItem('worker', h), how); await fresh(); const n = await page.evaluate(() => __huc.demo.stage.plates.stats.workers);
      check(differs(before, await picture('71-after')) === 0 && (how === 'none') === !n, `${what}: the same picture (${n} workers)`);
    }
    await page.evaluate(() => sessionStorage.removeItem('worker'));
  }

  // ─────────────────────────────────────────────────────────── in everything that was seen: no red, no mistakes
  const red = [...new Set(taken)].map(f => [reds(read(f)), path.basename(f)]).sort((a, b) => b[0] - a[0])[0]; check(red[0] < 30, `px of red in the worst picture: ${red[0]}${red[0] ? ` (${red[1]})` : ''}`);
  const errors = await page.evaluate(() => __huc.errors); check(!errors.length, `errors: ${errors.join('; ') || 'none'}`);
  if (bad.length) { console.log(`FAILED\n  ${bad.join('\n  ')}`); throw new Error(`${bad.length} checks failed`); }
  console.log(`all checks passed; ${new Set(taken).size} pictures in ${dir}`);
};
