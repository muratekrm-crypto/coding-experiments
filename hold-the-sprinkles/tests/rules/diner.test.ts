// The diner complete (docs/SPEC.md, "The diner": "a coffee mug the size of a silo, a napkin dispenser, and the
// giant customer at Table 7 as a soft silhouette who sometimes lifts the mug"; M6-18). The customer's clock
// (render/customer.ts): rare, slow lifts of the mug; none with reduced motion; the mug off the table while the
// drip has it; the figure leaning in while the giant hand is out. The pose: arms that never stretch, a mug
// that never goes through the table. The layout: the mug is the small moment's mug, and nothing at Table 7
// stands in the window seen from the Pass. And the giant's skin under every light (rig.ts SKIN, skinOn: the
// sum glsl.ts skinLight computes): warm and never grey or mauve, where the old hand went mauve at closing.

import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { SPAWN } from '../../src/content/pass.ts';
import { CustomerClock, DISPENSER, FADE, FIGURE, MUG, SEAT, SIP, SIP_LENGTH, leftArm, poseAt, rightShoulder, seatFrame, worldOf } from '../../src/render/customer.ts';
import { STAGE_LIGHT, hexLinear, type Light } from '../../src/render/daylight.ts';
import { MUG_H, MUG_R } from '../../src/render/moments.ts';
import { SHELL, WINDOW, toWorld } from '../../src/render/diner.ts';
import { KEY_DIR, SKIN, lightOn, skinOn } from '../../src/render/rig.ts';
import { toneMap } from '../../src/render/tone.ts';
import { R_MAJOR, R_TUBE, surfacePoint } from '../../src/sim/geom.ts';

const DT = 1 / 60;
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Run a clock for `secs` seconds of frames, with what is going on each frame; returns the lift every frame. */
function run(c: CustomerClock, secs: number, mugAway = false, leaning = false, still = false): number[] {
  const out: number[] = [];
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) {
    c.update(DT, mugAway, leaning, still);
    out.push(c.lift);
  }
  return out;
}

/** The times (seconds) at which lifts began, from a trace of the lift. */
function starts(trace: number[]): number[] {
  const s: number[] = [];
  for (let i = 1; i < trace.length; i++) if (trace[i] > 0 && trace[i - 1] === 0) s.push((i + 1) * DT);
  return s;
}

describe('the customer at Table 7: when they lift the mug', () => {
  it('lifts it rarely: first after 40 s of a shift, then once every 80 to 130 s between lifts, the same rhythm every shift', () => {
    const c = new CustomerClock();
    const a = starts(run(c, 1800));
    expect(a[0]).toBeCloseTo(SIP.first, 1);
    expect(a.length).toBeGreaterThanOrEqual(12);
    for (let i = 1; i < a.length; i++) {
      const gap = a[i] - a[i - 1] - SIP_LENGTH;
      expect(gap, `gap ${i}`).toBeGreaterThanOrEqual(SIP.gap[0] - DT * 2);
      expect(gap, `gap ${i}`).toBeLessThanOrEqual(SIP.gap[1] + DT * 2);
    }
    expect(c.sips).toBe(a.length);
    // a shift drawn again: the same lifts at the same times
    c.reset();
    c.sips = 0;
    expect(starts(run(c, 1800))).toEqual(a);
  });

  it('lifts it slowly: three seconds up, held, three and a half down, with no step bigger than a frame of a smooth ease', () => {
    const c = new CustomerClock();
    c.sipNow();
    const t = run(c, SIP_LENGTH + 1);
    const up = t.findIndex((k) => k >= 1) * DT;
    expect(up).toBeGreaterThanOrEqual(SIP.up - 2 * DT);
    const top = t.filter((k) => k === 1).length * DT;
    expect(top).toBeGreaterThanOrEqual(SIP.hold - 2 * DT);
    expect(t[t.length - 1]).toBe(0);
    let most = 0;
    for (let i = 1; i < t.length; i++) most = Math.max(most, Math.abs(t[i] - t[i - 1]));
    // a smooth ease over 3 s moves at most 1.5 / 3 of the way a second: 0.0083 a frame
    expect(most).toBeLessThan(0.0085);
  });

  it('sits still with reduced motion: no lift at all, however long, and a lift under way stops at once', () => {
    const c = new CustomerClock();
    const t = run(c, 900, false, false, true);
    expect(Math.max(...t)).toBe(0);
    expect(c.sips).toBe(0);
    c.reset();
    c.sipNow();
    run(c, 2);
    expect(c.lift).toBeGreaterThan(0);
    run(c, DT, false, false, true);
    expect(c.lift).toBe(0);
  });

  it('gives the mug to the drip: off the table and the arm out with it while the moment has it, back after, no lift meanwhile', () => {
    const c = new CustomerClock();
    run(c, 30);
    // the drip comes at 30 s and keeps the mug past the first lift's time
    const during = run(c, 20, true);
    expect(c.mug).toBe(0);
    expect(c.out).toBe(1);
    expect(Math.max(...during)).toBe(0);
    // it went in half a second, the arm out in 1.2
    const c2 = new CustomerClock();
    run(c2, FADE.mug, true);
    expect(c2.mug).toBeCloseTo(0, 6);
    run(c2, FADE.reach - FADE.mug, true);
    expect(c2.out).toBeCloseTo(1, 6);
    // back after the moment, and the lift that was due comes once it is back
    run(c, FADE.reach);
    expect(c.mug).toBe(1);
    expect(c.out).toBe(0);
    const after = starts(run(c, 10));
    expect(after.length).toBe(1);
  });

  it('leans in while the giant hand is out for the plate: the figure goes in 1.5 s, comes back after, and lifts nothing meanwhile', () => {
    const c = new CustomerClock();
    run(c, 39);
    const t = run(c, 10, false, true);
    expect(c.figure).toBe(0);
    expect(Math.max(...t)).toBe(0);
    run(c, FADE.figure);
    expect(c.figure).toBe(1);
  });
});

describe('the customer at Table 7: the pose', () => {
  const sh = rightShoulder();
  it('never stretches an arm: shoulder to elbow and elbow to wrist keep their lengths, lifting or reaching out', () => {
    for (let i = 0; i <= 20; i++) {
      for (const out of [0, 0.5, 1]) {
        const p = poseAt(i / 20, out);
        expect(dist(sh, p.elbow), `upper ${i} ${out}`).toBeCloseTo(FIGURE.upper, 3);
        expect(dist(p.elbow, p.wrist), `fore ${i} ${out}`).toBeCloseTo(FIGURE.fore, 3);
      }
    }
    const l = leftArm();
    expect(dist(l.shoulder, l.elbow)).toBeCloseTo(FIGURE.upper, 3);
    expect(dist(l.elbow, l.wrist)).toBeCloseTo(FIGURE.fore, 3);
  });

  it('holds the mug by its handle all through a lift, and never puts it through the table', () => {
    const tableY = seatFrame().o[1];
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const p = poseAt(k);
      // the hand's end at the handle (on the mug's side, half way up) once the hand has reached it
      const handle = [0, 1, 2].map((j) => p.mugAt[j] + p.mugAxis[j] * MUG.height * 0.55 + p.mugSide[j] * (MUG.radius + 16));
      if (k >= 0.25) expect(dist(p.tip, handle), `grip ${k}`).toBeLessThan(1);
      // the foot's rim, all round, on or above the table
      const t = [p.mugAxis[1] * p.mugSide[2] - p.mugAxis[2] * p.mugSide[1], p.mugAxis[2] * p.mugSide[0] - p.mugAxis[0] * p.mugSide[2], p.mugAxis[0] * p.mugSide[1] - p.mugAxis[1] * p.mugSide[0]];
      for (let a = 0; a < 16; a++) {
        const c = Math.cos((a * Math.PI) / 8);
        const s = Math.sin((a * Math.PI) / 8);
        const y = p.mugAt[1] + (p.mugSide[1] * c + t[1] * s) * MUG.radius;
        expect(y, `foot ${k} ${a}`).toBeGreaterThanOrEqual(tableY - 1e-6);
      }
    }
  });
});

describe('Table 7: what stands there', () => {
  it('has the small moment\'s mug on it (one mug), a silo in the diner\'s scale, and a dispenser beside it', () => {
    expect(MUG.radius).toBe(MUG_R);
    expect(MUG.height).toBe(MUG_H);
    // the dispenser stands clear of the mug and of the resting right hand, on the table
    const gap = Math.hypot(DISPENSER.at[0] - MUG.at[0], DISPENSER.at[1] - MUG.at[1]) - MUG.radius - Math.hypot(...DISPENSER.half);
    expect(gap).toBeGreaterThan(0);
    // across the room, beyond the plate and the counter's near edge
    expect(SEAT.dist - FIGURE.torso.r[0]).toBeGreaterThan(R_MAJOR + R_TUBE + 300);
  });

  it('stands to the left of the window seen from the Pass: nothing of it is in front of the window\'s panes', () => {
    const eye = [0, 0, 0];
    surfacePoint(SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE, 1.7, eye);
    const az = (p: readonly number[]): number => Math.atan2(p[2] - eye[2], p[0] - eye[0]);
    // the left pane's outer edge, where the plan has it (diner.ts WINDOW)
    const leftEdge = az(toWorld([Math.max(...WINDOW.panes) + WINDOW.half, WINDOW.sill, SHELL.w1]));
    const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    const l = leftArm();
    const spots = [
      worldOf([FIGURE.head.c[0], FIGURE.head.r[1], FIGURE.head.c[2]]),
      worldOf([FIGURE.head.c[0], -FIGURE.head.r[1], FIGURE.head.c[2]]),
      worldOf([FIGURE.torso.c[0], -FIGURE.torso.r[1], FIGURE.torso.c[2]]),
      l.shoulder,
      l.elbow,
      l.wrist,
      l.tip,
      worldOf([DISPENSER.at[0] + DISPENSER.half[0], DISPENSER.at[1] - DISPENSER.half[1], 0]),
      worldOf([DISPENSER.at[0] + DISPENSER.half[0], DISPENSER.at[1] + DISPENSER.half[1], 0]),
    ];
    // the window's left edge is at a larger angle round (atan2(z, x)) than anything of Table 7, less the
    // figure's widest radius (an arm's) seen from here
    for (const p of spots) {
      const margin = FIGURE.upperR / dist(eye, p);
      expect(wrap(leftEdge - az(p)), `${p.map((x) => x.toFixed(0)).join(', ')}`).toBeGreaterThan(margin);
    }
  });
});

/** CIE L*a*b* (D65) of a linear RGB colour, as tests/rules/look.test.ts. */
function lab(c: readonly number[]): [number, number, number] {
  const [r, g, b] = c;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Normals all round: twelve ways round, five heights, and straight up and down. */
const NORMALS: [number, number, number][] = [];
for (let a = 0; a < 12; a++) {
  for (const y of [-0.6, -0.3, 0, 0.4, 0.8]) {
    const v = [Math.cos((a * Math.PI) / 6), y, Math.sin((a * Math.PI) / 6)];
    const l = Math.hypot(...v);
    NORMALS.push([v[0] / l, v[1] / l, v[2] / l]);
  }
}
NORMALS.push([0, 1, 0], [0, -1, 0]);
/**
 * How far the giant hands are from the eye: the drip's a few metres to a couple of hundred; the ending's at the
 * plate's rim, about 500 m from the Pass across the hole, its sleeve going on up from there.
 */
const METRES = [20, 150, 300, 500, 700];

/** Hue (degrees) and chroma of a colour as the screen shows it (exposed, then the tone curve). */
function seen(c: readonly number[]): { h: number; c: number; l: number } {
  const [L, a, b] = lab(toneMap(c));
  return { h: (Math.atan2(b, a) * 180) / Math.PI, c: Math.hypot(a, b), l: L };
}

/**
 * The old hand: its colour lit as anything else is, hazed at 0.45 of the glaze's haze (render/ending.ts before M6-18),
 * which was three to four times as thick then, and cooler (src/content/daylight.ts before M7-20: OLD_HAZE).
 */
function oldHand(l: Light, n: readonly [number, number, number], metres: number): [number, number, number] {
  const a = hexLinear('#C99B7E');
  const lit = lightOn(l, n);
  const fog = 1 - Math.exp(-metres * 0.45 * l.fogDensity);
  return [0, 1, 2].map((i) => a[i] * lit[i] * (1 - fog) + l.fog[i] * fog * l.exposure) as [number, number, number];
}

const OLD_HAZE = { morning: { fog: hexLinear('#DCE5F0').map((x) => x * 0.78), fogDensity: 0.0026 }, closing: { fog: hexLinear('#A08CC0').map((x) => x * 0.62), fogDensity: 0.0022 } } as const;

describe('the giant\'s skin under every light', () => {
  const albedo = hexLinear(SKIN.albedo);
  const key = (() => {
    const l = Math.hypot(...KEY_DIR);
    return KEY_DIR.map((x) => x / l);
  })();
  it('reads as skin in every time of day, every way it faces, near or across the room: warm, never grey or mauve', () => {
    for (let s = 0; s < STAGE_LIGHT.length; s++) {
      const l = STAGE_LIGHT[s];
      let lo = 999;
      let hi = -999;
      let grey = 999;
      for (const n of NORMALS) {
        for (const m of METRES) {
          const v = seen(skinOn(l, n, m, albedo));
          const id = `${DAYLIGHT[s].id}, facing ${n.map((x) => x.toFixed(2)).join(' ')}, ${m} m`;
          // a hue between red (0) and yellow-orange (70): skin's, with the light's warmth or coolness in it
          expect(v.h, id).toBeGreaterThan(0);
          expect(v.h, id).toBeLessThan(70);
          // a colour, not a grey: chroma over 7 (the old hand fell to 1 in the morning), over 12 where the lamps light it
          expect(v.c, id).toBeGreaterThan(n[0] * key[0] + n[1] * key[1] + n[2] * key[2] > 0 ? 12 : 7);
          lo = Math.min(lo, v.h);
          hi = Math.max(hi, v.h);
          grey = Math.min(grey, v.c);
        }
      }
      console.log(`skin at ${DAYLIGHT[s].id}: hue ${lo.toFixed(0)} to ${hi.toFixed(0)} degrees, chroma ${grey.toFixed(1)} or more`);
    }
  });

  it('where the old hand went mauve under the closing light and grey in the morning (the check fails it)', () => {
    let mauve = 0;
    let grey = 0;
    const then = (l: Light, haze: { fog: readonly number[]; fogDensity: number }): Light => ({ ...l, fog: [haze.fog[0], haze.fog[1], haze.fog[2]], fogDensity: haze.fogDensity });
    const closing = then(STAGE_LIGHT[DAYLIGHT.findIndex((d) => d.id === 'closing')], OLD_HAZE.closing);
    const morning = then(STAGE_LIGHT[0], OLD_HAZE.morning);
    for (const n of NORMALS) {
      for (const m of METRES) {
        const c = seen(oldHand(closing, n, m));
        if (c.h <= 0) mauve++;
        if (seen(oldHand(morning, n, m)).c <= 7) grey++;
      }
    }
    console.log(`the old hand: ${mauve} of ${NORMALS.length * METRES.length} views mauve at closing, ${grey} grey in the morning`);
    expect(mauve).toBeGreaterThan(0);
    expect(grey).toBeGreaterThan(0);
  });
});
