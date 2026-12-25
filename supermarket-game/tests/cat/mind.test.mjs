/** What the cat wants: seldom anything, never the same twice in a row, and always the ear before the head. */
import { describe, expect, it } from 'vitest';
import { EARS, EYES, NECK } from '../../src/render/cat/body.ts';
import { AGAIN, createMind } from '../../src/render/cat/mind.ts';
import { createRng } from '../../src/shared/rng.ts';
import { createCatOnTable, pack } from './workshop.mjs';
import { openStreet } from './street.mjs';

const STEP = 1 / 15;
const SLOW = 1 / 4;
const ALONE = { player: null, sights: [], dark: 0, isCalm: false, isWide: true };

/** A cat that writes down what it does and when. */
function watch(seed = 3) {
  const { body } = createCatOnTable(seed);
  const log = [];
  let now = 0;
  const { play, prick, blink } = body;
  body.play = (name) => {
    const does = play(name);
    if (does) log.push({ at: now, what: name });
    return does;
  };
  body.prick = (ear, ...rest) => (log.push({ at: now, what: `ear ${ear}` }), prick(ear, ...rest));
  body.blink = (slow) => (log.push({ at: now, what: slow ? 'slow blink' : 'blink' }), blink(slow));
  const mind = createMind(body, createRng(seed, 'mind'));
  return {
    body, mind, log, get now() { return now; },
    /** `step`: seconds from one picture to the next. Where only its wishes count they may be far apart. */
    run(seconds, around = ALONE, each = undefined, step = STEP) {
      for (let i = Math.round(seconds / step); i > 0; i--) {
        now += step;
        mind.step(step, typeof around === 'function' ? around(now) : { ...ALONE, ...around });
        body.step(step);
        each?.();
      }
    },
  };
}
const ACTS = new Set(Object.keys(pack.meta.clips));
const actsOf = (log) => log.filter(({ what }) => ACTS.has(what));

describe('by itself', () => {
  it('does nothing twice within a minute, nothing by the clock, and for most of the time nothing at all', () => {
    const all = new Set();
    for (const seed of [3, 4]) {
      const cat = watch(seed);
      let busy = 0;
      cat.run(1200, ALONE, () => (busy += cat.body.clip ? SLOW : 0), SLOW);
      const acts = actsOf(cat.log);
      const last = new Map();
      for (const { at, what } of acts) {
        expect(at - (last.get(what) ?? -AGAIN), what).toBeGreaterThanOrEqual(60);
        last.set(what, at);
        all.add(what);
      }
      const pauses = acts.slice(1).map(({ at }, i) => at - acts[i].at);
      expect(new Set(pauses.map((pause) => pause.toFixed(1))).size).toBeGreaterThan(pauses.length * 0.8);
      expect(Math.max(...pauses)).toBeGreaterThan(40);
      expect(busy / 1200).toBeLessThan(0.3);
      expect(acts.length).toBeGreaterThan(12);
    }
    for (const what of ['wash', 'yawn', 'scratch', 'settle', 'curl_up']) expect(all).toContain(what);
  });

  it('only sleeps or watches after dark, and lies nowhere that is too narrow', () => {
    const night = watch(5);
    night.run(900, { dark: 1 }, undefined, SLOW);
    for (const { what } of actsOf(night.log)) expect(['settle', 'rest', 'rise', 'curl_up', 'uncurl']).toContain(what);
    const narrow = watch(6);
    narrow.run(700, { isWide: false }, undefined, SLOW);
    for (const { what } of actsOf(narrow.log)) expect(['wash', 'yawn', 'scratch', 'smack']).toContain(what);
  });

  it('is the same cat with the same seed', () => {
    const [one, other] = [watch(8), watch(8)];
    for (const cat of [one, other]) cat.run(120, ALONE, undefined, SLOW);
    expect(one.log).toEqual(other.log);
  });
});

describe('what it hears and sees', () => {
  const yaw = ({ body }) => (Math.atan2(body.gaze.way[0], body.gaze.way[2]) * 180) / Math.PI;

  it('turns an ear first, and its head after that', () => {
    const cat = watch(3);
    cat.run(1);
    cat.body.look([0, 0.28, 3]);
    cat.log.length = 0;
    const from = cat.now;
    const before = yaw(cat);
    let turned = null;
    cat.mind.tap([1.2, 0.3, 0.8]);
    cat.run(2.5, ALONE, () => (turned ??= yaw(cat) > before + 20 ? cat.now : null));
    const ear = cat.log.find(({ what }) => what === 'ear l');
    expect(ear.at - from).toBeLessThan(0.3);
    expect(turned - ear.at).toBeGreaterThan(0.4);
  });

  it('follows whoever walks by, and a gull, with head, ears and eyes within what a neck can do', () => {
    const cat = watch(4);
    const seen = { aside: 0, eyes: 0 };
    let looked = 0;
    const by = (now) => ({ ...ALONE, sights: [{ id: 'body 7', at: [2.5 - (now % 9) * 0.6, 1.2, 1.6], worth: 0.55 }] });
    cat.run(40, by, () => {
      if (cat.mind.focus === 'body 7') looked++;
      const { layout, turns } = cat.body.skeleton;
      const facing = (Math.atan2(turns[cat.body.skeleton.index('chest')][2], turns[cat.body.skeleton.index('chest')][8]) * 180) / Math.PI;
      const aside = Math.abs(cat.body.row[layout.at.head + 1] - facing);
      seen.aside = Math.max(seen.aside, Math.min(aside, 360 - aside));
      for (const ear of ['ear_l', 'ear_r']) expect(Math.abs(cat.body.row[layout.at[ear] + 1])).toBeLessThan(EARS.aside + 25);
    });
    expect(looked).toBeGreaterThan(20);
    expect(seen.aside).toBeLessThan(NECK.aside + 12);
    expect(EYES.aside).toBeLessThan(20);
  });

  it('answers whoever looks at it for three seconds with a slow blink, and not again at once', () => {
    const cat = watch(3);
    const eye = [0.3, 0.5, 1.4];
    const to = cat.body.gaze.from.map((value, k) => value - eye[k]);
    const way = to.map((value) => value / Math.hypot(...to));
    const slow = () => cat.log.filter(({ what }) => what === 'slow blink').map(({ at }) => at);
    cat.run(2.6, { player: { eye, way, holds: null } });
    expect(slow()).toEqual([]);
    cat.run(4, { player: { eye, way, holds: null } });
    expect(slow()).toHaveLength(1);
    cat.run(14, { player: { eye, way, holds: null } });
    expect(slow()).toHaveLength(1);
    const other = watch(3);
    other.run(20, { player: { eye, way: [0, 0, 1], holds: null } });
    expect(other.log.filter(({ what }) => what === 'slow blink')).toEqual([]);
  });
});

describe('what one hears of it', () => {
  const HEARD = { paw: 'cat_paw', paws: 'cat_paw', land: 'cat_land', lick: 'cat_tongue', scratch: 'cat_scratch', shake: 'cat_shake' };

  it('is one sound for every paw, lick and scratch, in the picture it happens in', async () => {
    const lab = await openStreet();
    const { cat } = lab.app.ctx.test;
    cat.still(true);
    lab.place(1.2, 3.4, { x: 1.6, y: 0.2, z: 2.4 });
    for (const [name, { notes, seconds }] of Object.entries(pack.meta.clips)) {
      cat.put({ x: 1.6, y: 0, z: 2.4, heading: 0, isWide: true }, { rise: 'loaf', curl_up: 'loaf', stretch: 'loaf', uncurl: 'curl' }[name] ?? 'sit');
      lab.frame(0);
      lab.heard.length = 0;
      expect(cat.play(name), name).toBe(true);
      lab.wait(seconds + 0.2);
      const wanted = notes.map(([, note]) => HEARD[note]).filter(Boolean);
      expect(lab.heard.map(({ id }) => id).filter((id) => id.startsWith('cat_') && id !== 'cat_mrrp'), name).toEqual(wanted);
      if (name === 'jump_up') expect(lab.heard.map(({ id }) => id)).toContain('cat_mrrp');
    }
  });

  it('is nothing from across the street, but that it lands', async () => {
    const lab = await openStreet();
    const { cat } = lab.app.ctx.test;
    cat.still(true);
    lab.place(1.6, 3, { x: 1.6, y: 0.5, z: 11 });
    for (const [name, wanted] of [['wash', []], ['jump_down', ['cat_land']]]) {
      cat.put({ x: 1.6, y: 0.49, z: 11.58, heading: 0, isWide: true }, 'sit');
      lab.frame(0);
      lab.heard.length = 0;
      expect(cat.play(name)).toBe(true);
      lab.wait(pack.meta.clips[name].seconds);
      expect(lab.heard.map(({ id }) => id).filter((id) => id.startsWith('cat_'))).toEqual(wanted);
    }
  });
});
