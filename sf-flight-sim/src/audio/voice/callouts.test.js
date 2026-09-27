import { describe, it, expect } from 'vitest';
import { createCallouts, calloutInput, sinkRateLimit, PRIORITY } from './callouts.js';
import { probeTerrain } from './lookahead.js';

const base = (o = {}) => ({
  ra: 1500,
  vsFpm: -700,
  onGround: false,
  gearDown: true,
  throttle: 0.05,
  iasKt: 140,
  roll: 0,
  tti: Infinity,
  ttiKind: null,
  crashed: false,
  ...o,
});

/** Flies a stabilised approach from `from` ft to the ground at `fpm`, 10 Hz updates. */
function approach(c, { from = 1500, fpm = 700, throttle = 0.05, gearDown = true, t0 = 0 } = {}) {
  const said = [];
  let t = t0;
  for (let ra = from; ra >= 0; ra -= (fpm / 60) * 0.1) {
    t += 0.1;
    for (const it of c.update(base({ ra, vsFpm: -fpm, throttle, gearDown }), t)) said.push([Math.round(ra), it.text]);
  }
  for (const it of c.update(base({ ra: 0, vsFpm: 0, onGround: true }), t + 0.1)) said.push([0, it.text]);
  return said;
}

describe('altitude callouts (737)', () => {
  it('calls every altitude once, in order, at the right heights', () => {
    const c = createCallouts('boeing');
    c.reset(1500);
    const said = approach(c);
    expect(said.map((s) => s[1])).toEqual(['one thousand', 'five hundred', 'minimums', 'one hundred', 'fifty', 'forty', 'thirty', 'twenty', 'ten']);
    const at = Object.fromEntries(said.map(([ra, text]) => [text, ra]));
    expect(at['one thousand']).toBeLessThanOrEqual(1000);
    expect(at['one thousand']).toBeGreaterThan(985);
    expect(at['minimums']).toBeLessThanOrEqual(200);
    expect(at['minimums']).toBeGreaterThan(185);
    expect(at['ten']).toBeLessThanOrEqual(10);
  });

  it('no callouts when climbing, level, with the gear up, on the ground, or for the C172', () => {
    const c = createCallouts('boeing');
    c.reset(0);
    let out = [];
    for (let ra = 0; ra < 2000; ra += 20) out = out.concat(c.update(base({ ra, vsFpm: 1500 }), ra / 20));
    expect(out).toEqual([]);
    for (let i = 0; i < 50; i++) out = out.concat(c.update(base({ ra: 1000, vsFpm: 0 }), 100 + i));
    expect(out).toEqual([]);
    const up = createCallouts('boeing');
    up.reset(1500);
    expect(approach(up, { gearDown: false, fpm: 200 }).filter(([, t]) => !/gear/.test(t))).toEqual([]);
    const c172 = createCallouts(null);
    c172.reset(1500);
    expect(approach(c172)).toEqual([]);
  });

  it('spawning at 1300 ft on final arms only the thresholds below', () => {
    const c = createCallouts('boeing');
    c.reset(1300);
    expect(approach(c, { from: 1300 })[0][1]).toBe('one thousand');
    const low = createCallouts('boeing');
    low.reset(700);
    expect(approach(low, { from: 700 })[0][1]).toBe('five hundred');
  });

  it('a bounce re-arms the low callouts; a go-around re-arms everything', () => {
    const c = createCallouts('boeing');
    c.reset(1500);
    approach(c);
    let said = [];
    for (let ra = 0; ra <= 30; ra += 1) said = said.concat(c.update(base({ ra, vsFpm: 400 }), 200 + ra * 0.1));
    for (let ra = 30; ra >= 0; ra -= 1) said = said.concat(c.update(base({ ra, vsFpm: -400 }), 210 + (30 - ra) * 0.1));
    expect(said.map((s) => s.text)).toEqual(['ten']);
    // go around to 1500 and land again
    for (let ra = 0; ra <= 1500; ra += 25) c.update(base({ ra, vsFpm: 1500 }), 300 + ra / 25);
    expect(approach(c, { t0: 500 }).length).toBe(9);
  });

  it('fast descent through several thresholds in one update → only the lowest is spoken', () => {
    const c = createCallouts('boeing');
    c.reset(100);
    c.update(base({ ra: 60, vsFpm: -900 }), 1);
    const out = c.update(base({ ra: 28, vsFpm: -900 }), 1.1);
    expect(out.map((o) => o.text)).toEqual(['thirty']);
    expect(out[0].supersede).toBe(true);
  });

  it('"retard" from 20 ft only while thrust is above idle (737 only), repeating', () => {
    const c = createCallouts('boeing');
    c.reset(1500);
    const said = approach(c, { throttle: 0.5 });
    const texts = said.map((s) => s[1]);
    expect(texts).toContain('retard');
    expect(texts).not.toContain('twenty');
    expect(texts).not.toContain('ten');
    expect(texts.filter((x) => x === 'retard').length).toBeGreaterThanOrEqual(2);
    const f = createCallouts('betty');
    f.reset(1500);
    expect(approach(f, { throttle: 0.5 }).map((s) => s[1])).not.toContain('retard');
    const up = createCallouts('boeing');
    up.reset(1500);
    expect(approach(up, { throttle: 0.5, gearDown: false }).map((s) => s[1])).not.toContain('retard');
  });
});

describe('GPWS warnings', () => {
  it('pull up when impact is imminent, terrain caution earlier, repeating while it persists', () => {
    const c = createCallouts('boeing');
    c.reset(3000);
    const caution = c.update(base({ ra: 2000, vsFpm: -500, tti: 10, ttiKind: 'terrain' }), 1);
    expect(caution.map((o) => o.text)).toEqual(['terrain, terrain']);
    expect(caution[0].priority).toBe(PRIORITY.terrain);
    expect(c.warningActive).toBe(true);
    const pull = c.update(base({ ra: 1500, vsFpm: -500, tti: 5 }), 2);
    expect(pull.map((o) => o.text)).toEqual(['pull up']);
    expect(pull[0].interrupt).toBe(true);
    expect(c.update(base({ ra: 1400, vsFpm: -500, tti: 4.5 }), 2.5)).toEqual([]); // < 1.6 s later
    expect(c.update(base({ ra: 1300, vsFpm: -500, tti: 4 }), 3.7).map((o) => o.text)).toEqual(['pull up']);
    expect(c.update(base({ ra: 1300, vsFpm: 0, tti: Infinity }), 4).length).toBe(0);
    expect(c.warningActive).toBe(false);
    expect(c.update(base({ ra: 2000, vsFpm: -500, tti: 9, ttiKind: 'obstacle' }), 9)[0].text).toBe('obstacle, obstacle');
  });

  it('sink rate / pull up from the mode-1 envelope', () => {
    const c = createCallouts('boeing');
    c.reset(3000);
    expect(sinkRateLimit(1000)).toBe(2600);
    const clean = (o) => base({ gearDown: false, ...o });
    expect(c.update(clean({ ra: 1000, vsFpm: -2000 }), 1)).toEqual([]);
    expect(c.update(clean({ ra: 1000, vsFpm: -2900 }), 2).map((o) => o.text)).toEqual(['sink rate']);
    expect(c.update(clean({ ra: 900, vsFpm: -4000 }), 3).map((o) => o.text)).toEqual(['pull up']);
  });

  it('too low gear and bank angle (737), inhibited on the ground', () => {
    const c = createCallouts('boeing');
    c.reset(3000);
    expect(c.update(base({ ra: 400, vsFpm: -600, gearDown: false, iasKt: 150 }), 1).map((o) => o.text)).toEqual(['too low, gear']);
    const b = createCallouts('boeing');
    b.reset(3000);
    expect(b.update(base({ ra: 2000, vsFpm: 0, roll: 40 }), 1).map((o) => o.text)).toEqual(['bank angle, bank angle']);
    expect(b.update(base({ ra: 2000, vsFpm: 0, roll: 40 }), 2)).toEqual([]);
    expect(b.update(base({ ra: 2000, vsFpm: 0, roll: 42 }), 5.1).length).toBe(1);
    b.update(base({ ra: 2000, vsFpm: 0, roll: 10 }), 6);
    expect(b.update(base({ ra: 2000, vsFpm: 0, roll: 38 }), 6.2).length).toBe(1);
    const g = createCallouts('boeing');
    g.reset(0);
    expect(g.update(base({ ra: 0, onGround: true, roll: 40, tti: 1, vsFpm: -5000 }), 1)).toEqual([]);
  });

  it('fighter: no bank-angle or sink-rate nagging, pull up only when impact is close', () => {
    const f = createCallouts('betty');
    f.reset(3000);
    expect(f.update(base({ ra: 1500, roll: 80, vsFpm: -6000, gearDown: false }), 1)).toEqual([]);
    expect(f.update(base({ ra: 1500, vsFpm: -6000, tti: 8, gearDown: false }), 2)).toEqual([]);
    expect(f.update(base({ ra: 800, vsFpm: -6000, tti: 3.5, gearDown: false }), 3).map((o) => o.text)).toEqual(['pull up']);
  });

  it('calloutInput converts units', () => {
    const ci = calloutInput({ agl: 304.8, vs: -5.08, onGround: false, gearPosition: 1, throttle: 0.3, ias: 72.02, roll: 12, crashed: false }, { tti: 7, kind: 'terrain' });
    expect(ci.ra).toBeCloseTo(1000, 6);
    expect(ci.vsFpm).toBeCloseTo(-1000, 6);
    expect(ci.iasKt).toBeCloseTo(140, 0);
    expect(ci.gearDown).toBe(true);
    expect(ci.tti).toBe(7);
  });
});

describe('terrain look-ahead', () => {
  const flatWorld = (h = 0, type = 'ground') => ({
    groundAt: (x, z, out) => Object.assign(out, { height: h, type, friction: 0.8 }),
    collide: () => null,
  });

  it('predicts time to impact along the velocity vector', () => {
    const st = { position: { x: 0, y: 500, z: 0 }, velocity: { x: 0, y: -50, z: -100 } };
    const r = probeTerrain(flatWorld(0), st, { clearance: 5 });
    expect(r.kind).toBe('terrain');
    expect(r.tti).toBeCloseTo(10, 0);
    const level = probeTerrain(flatWorld(0), { position: { x: 0, y: 500, z: 0 }, velocity: { x: 0, y: 0, z: -100 } });
    expect(level.tti).toBe(Infinity);
  });

  it('landing configuration ignores the runway, the Bay and flat ground — not hills', () => {
    const st = { position: { x: 0, y: 50, z: 0 }, velocity: { x: 0, y: -4, z: -70 } };
    expect(probeTerrain(flatWorld(0, 'water'), st, { landing: true }).tti).toBe(Infinity);
    expect(probeTerrain(flatWorld(0, 'runway'), st, { landing: true }).tti).toBe(Infinity);
    expect(probeTerrain(flatWorld(0, 'ground'), st, { landing: true }).tti).toBe(Infinity);
    expect(probeTerrain(flatWorld(0, 'water'), st, { landing: false }).tti).toBeLessThan(14);
    // a 150 m ridge 600 m ahead is still a hazard with the gear down
    const ridge = { groundAt: (x, z, out) => Object.assign(out, { height: z < -600 ? 150 : 0, type: 'ground' }) };
    const level = { position: { x: 0, y: 120, z: 0 }, velocity: { x: 0, y: -2, z: -70 } };
    expect(probeTerrain(ridge, level, { landing: true }).tti).toBeLessThan(10);
  });

  it('reports obstacles in the flight path', () => {
    const world = { groundAt: (x, z, out) => Object.assign(out, { height: 0, type: 'ground' }), collide: (x, y, z) => (z < -600 ? { name: 'building', label: 'Salesforce Tower' } : null) };
    const r = probeTerrain(world, { position: { x: 0, y: 200, z: 0 }, velocity: { x: 0, y: 0, z: -150 } });
    expect(r.kind).toBe('obstacle');
    expect(r.tti).toBeCloseTo(4.5, 0);
    expect(probeTerrain(null, { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } }).tti).toBe(Infinity);
  });
});
