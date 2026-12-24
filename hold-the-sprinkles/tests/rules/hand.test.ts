// The tools in the hand (docs/SPEC.md, "In the hand"; M6-5): "Each tool has its own silhouette, colour
// accent and sound so that the player knows what they are holding without reading." The outlines and the
// size each tool takes on screen are measured on the hand's own scene, posed as the renderer poses it and
// filled into a mask of the 1280 x 800 view (handshape.ts); the accents are read from the models' colours.
// The sounds are checked in tests/sound/tools.test.ts.

import { Box3, BufferGeometry, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FORK_ACCENT, TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { linearRgb } from '../../src/render/build.ts';
import { PLUCK_GRAB, PLUCK_RISE, pluckRise } from '../../src/render/fx.ts';
import { ARM } from '../../src/render/handtools.ts';
import { FORK_SHOWN, HandRig, MASK_H, MASK_W, poseHand, shapeOverlap, silhouette } from './handshape.ts';

/** Every model the hand shows on foot: the five hand tools and the fork (the Glazier puts them away). */
const SHOWN: [string, number][] = [
  ['tweezers', TOOL_TWEEZERS],
  ['brush', TOOL_BRUSH],
  ['scraper', TOOL_SCRAPER],
  ['vac', TOOL_VAC],
  ['remote', TOOL_FAN],
  ['fork', FORK_SHOWN],
];

/** Straight up from the glaze where the rig stands. */
const UP = new Vector3(0, 0, 1);

/** Mask pixels to view pixels. */
const PX = 1280 / MASK_W;

describe('the tools in the hand', () => {
  const sil = new Map(SHOWN.map(([n, k]) => [n, silhouette(poseHand(k))]));

  it('holds each tool at a size that leaves the work in view, and keeps the reticle clear', () => {
    for (const [n] of SHOWN) {
      const s = sil.get(n)!;
      expect(s.cover, `${n} covers ${(s.cover * 100).toFixed(2)}% of the view`).toBeGreaterThan(0.01);
      expect(s.cover, `${n} covers ${(s.cover * 100).toFixed(2)}% of the view`).toBeLessThanOrEqual(0.04);
      // nothing within 50 px of the reticle
      const r = 50 / PX;
      for (let y = 0; y < MASK_H; y++) {
        for (let x = 0; x < MASK_W; x++) {
          if (!s.mask[y * MASK_W + x]) continue;
          expect(Math.hypot(x + 0.5 - MASK_W / 2, y + 0.5 - MASK_H / 2), `${n} reaches the reticle`).toBeGreaterThan(r);
        }
      }
      // all of it in the lower right quarter's side of the view: below the middle, right of the reticle's left
      expect(s.box[1] * PX, `${n}'s top`).toBeGreaterThan(400);
      expect(s.box[0] * PX, `${n}'s left`).toBeGreaterThan(600);
    }
    // the tweezers read large at the default field of view (PROGRESS.md's open problem): now about two thirds of
    // what they were, 1.9% of the view and some 300 px from end to end (2.55% and 430 px before)
    const tw = sil.get('tweezers')!;
    expect(tw.cover).toBeLessThanOrEqual(0.02);
    expect((tw.box[2] - tw.box[0]) * PX).toBeLessThanOrEqual(320);
  });

  it('gives each tool its own outline: laid one on another at their middles, no two overlap by more than 55%', () => {
    const rows: string[] = [];
    for (let i = 0; i < SHOWN.length; i++) {
      for (let j = i + 1; j < SHOWN.length; j++) {
        const a = SHOWN[i][0];
        const b = SHOWN[j][0];
        const o = shapeOverlap(sil.get(a)!, sil.get(b)!);
        rows.push(`${a}/${b} ${o.toFixed(2)}`);
        expect(o, `${a} and ${b}`).toBeLessThanOrEqual(0.55);
      }
    }
    expect(rows.length).toBe(15);
  });

  it("paints each tool's model in its accent from the tool table, and in no other tool's", () => {
    const accents: [string, string][] = [
      ['brush', TOOLS[TOOL_BRUSH].accent],
      ['scraper', TOOLS[TOOL_SCRAPER].accent],
      ['vac', TOOLS[TOOL_VAC].accent],
      ['remote', TOOLS[TOOL_FAN].accent],
      ['fork', FORK_ACCENT],
    ];
    const colours = (shown: number): Set<string> => {
      const out = new Set<string>();
      poseHand(shown).scene.traverseVisible((o) => {
        if (!(o instanceof Mesh)) return;
        const c = (o.geometry as BufferGeometry).getAttribute('color');
        for (let i = 0; i < c.count; i++) out.add([c.getX(i), c.getY(i), c.getZ(i)].map((x) => x.toFixed(4)).join());
      });
      return out;
    };
    const key = (hex: string): string => linearRgb(hex).map((x) => x.toFixed(4)).join();
    for (const [n, k] of SHOWN) {
      const has = colours(k);
      for (const [m, hex] of accents) expect(has.has(key(hex)), `${n} in ${m}'s ${hex}`).toBe(m === n);
    }
    // the tweezers' accent is chrome: they are steel, with no colour of any other tool's
    expect(colours(TOOL_TWEEZERS).has(key(TOOLS[TOOL_TWEEZERS].accent))).toBe(true);
    // every accent is a different colour
    expect(new Set([...TOOLS.map((t) => t.accent), FORK_ACCENT]).size).toBe(TOOLS.length + 1);
  });

  it('plays each use short and snappy, and lets the tool rest still but for a slow breath', () => {
    // how far apart two poses hold the tool: of each mesh, the point 15 cm along it (near the working end)
    const apart = (a: number[], b: number[]): number => {
      let most = 0;
      for (let k = 0; k < a.length; k += 16) {
        const d = [0, 1, 2].map((i) => (b[k + i] - a[k + i]) * 0.15 + (b[k + 12 + i] - a[k + 12 + i]));
        most = Math.max(most, Math.hypot(d[0], d[1], d[2]));
      }
      return most;
    };
    // at rest, over four seconds, a tool drifts by a couple of millimetres at most
    const drift = (shown: number): number => {
      const r = new HandRig(shown);
      const a = r.pose();
      let most = 0;
      for (let i = 0; i < 40; i++) most = Math.max(most, apart(a, r.step(0.1).pose()));
      return most;
    };
    for (const [n, k] of SHOWN) {
      if (k === TOOL_SCRAPER) continue; // the blade stands on the glaze, the pole follows it
      expect(drift(k), n).toBeLessThan(0.003);
    }
    // a use moves the tool visibly and is over within a quarter of a second
    const moves = (shown: number, act: (r: HandRig) => void, peak: number): { at: number; after: number } => {
      const r = new HandRig(shown, { calm: false });
      r.motion.speed = 0;
      const rest = r.pose();
      act(r);
      const at = apart(rest, r.step(peak).pose());
      const after = apart(rest, r.step(0.25 - peak).pose());
      return { at, after };
    };
    const pluck = moves(TOOL_TWEEZERS, (r) => void r.hand.pluck(3, 2.2, 0.1, 0.02, UP, false), 0.05);
    const stroke = moves(TOOL_BRUSH, (r) => r.hand.stroke(1), 0.07);
    const click = moves(TOOL_FAN, (r) => r.hand.click(), 0.07);
    for (const [n, m] of [
      ['pluck', pluck],
      ['stroke', stroke],
      ['click', click],
    ] as const) {
      expect(m.at, `${n} at its peak`).toBeGreaterThan(0.008);
      expect(m.after, `${n} after a quarter second`).toBeLessThan(0.003);
    }
  });

  it("the tweezers' tips go to the piece as the eye sees it, come up with it, and are back before the next click; the brush's dab lands in its ring", () => {
    // where a point of the world lies in the hand's own picture (its camera sees as wide as the main one here)
    const seen = (r: HandRig, p: Vector3): [number, number] => {
      const q = p.clone().applyMatrix4(r.cam.clone().invert());
      return [q.x / -q.z, q.y / -q.z];
    };
    // the middle between the two tips: a point at the far end of each blade
    const tip = (r: HandRig): Vector3 => {
      r.hand.scene.updateMatrixWorld(true);
      const arms: Mesh[] = [];
      r.hand.scene.traverseVisible((o) => {
        if (o instanceof Mesh) arms.push(o);
      });
      const end = (m: Mesh): Vector3 => new Vector3(ARM, 0, 0).applyMatrix4(m.matrixWorld);
      return end(arms[0]).add(end(arms[1])).multiplyScalar(0.5);
    };
    const off = (r: HandRig, p: Vector3): number => {
      const a = seen(r, tip(r));
      const b = seen(r, p);
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    for (const rate of [1, 3, 5, 8, 14]) {
      const r = new HandRig(TOOL_TWEEZERS);
      const piece = new Vector3(2.3, 0.12, 0.02);
      const rest = off(r, piece);
      const held = r.hand.pluck(rate, piece.x, piece.y, piece.z, UP, false);
      const out = Math.min(0.18, Math.max(0.07, 0.55 / rate));
      expect(held).toBeGreaterThan(0);
      expect(held).toBeLessThan(out / 2);
      const n = 60;
      let near = 0;
      for (let i = 1; i <= n; i++) {
        const t = (out * i) / n;
        r.hand.update(out / n, r.cam, r.motion);
        if (t < held * PLUCK_GRAB || t > held) continue;
        // on it, and up with it: under half a degree off, all the while they have it
        near++;
        expect(off(r, piece.clone().addScaledVector(UP, PLUCK_RISE * pluckRise(t, held))), `at ${rate}/s, ${(t * 1000).toFixed(0)} ms`).toBeLessThan(0.01);
      }
      expect(near).toBeGreaterThan(5);
      // back where they rest, well before the next pluck can come
      expect(Math.abs(off(r, piece) - rest)).toBeLessThan(0.004);
      expect(out).toBeLessThan(1 / rate);
    }
    const b = new HandRig(TOOL_BRUSH);
    const mid = (r: HandRig): Vector3 => {
      r.hand.scene.updateMatrixWorld(true);
      const box = new Box3().setFromObject(r.hand.scene.children.find((c) => c.visible)!);
      return box.getCenter(new Vector3());
    };
    const before = seen(b, mid(b));
    b.hand.stroke(6);
    b.step(0.12);
    b.hand.stroke(6);
    b.step(0.04);
    const after = seen(b, mid(b));
    const ringAt = seen(b, b.motion.aim);
    expect(Math.hypot(after[0] - ringAt[0], after[1] - ringAt[1])).toBeLessThan(0.6 * Math.hypot(before[0] - ringAt[0], before[1] - ringAt[1]));
  });

  it('with reduced motion keeps only what tells the player something', () => {
    // the tweezers pinch on a pluck, but the tool does not jab: the blades turn, the tweezers stay put
    const tw = new HandRig(TOOL_TWEEZERS, { calm: true });
    const rest = tw.pose();
    const restMask = silhouette(tw.hand);
    expect(tw.hand.pluck(3, 2.2, 0.1, 0.02, UP, true)).toBe(0);
    tw.step(0.04);
    const pinched = tw.pose();
    // the group's own matrix: the joint (the third mesh) is not turned by the pinch
    expect(pinched.slice(32, 48)).toEqual(rest.slice(32, 48));
    expect(silhouette(tw.hand).cover).toBeLessThan(restMask.cover);
    // the remote clicks without moving; its window and the antenna's ball light
    const rm = new HandRig(TOOL_FAN, { calm: true });
    const before = rm.pose();
    rm.hand.click();
    rm.step(0.07);
    const lit = rm.pose();
    expect(lit.slice(0, 16)).toEqual(before.slice(0, 16));
    // the vac starts to pull without a kick or a hum; its lamp lights
    const vac = new HandRig(TOOL_VAC, { calm: true });
    const still = vac.pose();
    vac.motion.pulling = 1;
    vac.step(0.5);
    expect(vac.pose().slice(0, 16)).toEqual(still.slice(0, 16));
    // the loaded scraper leans in (it says the blade is loaded), without the judder
    const sc = new HandRig(TOOL_SCRAPER, { calm: true });
    const upright = sc.pose();
    sc.motion.loaded = 1;
    sc.step(0.3);
    const leaned = sc.pose();
    sc.step(0.13);
    expect(sc.pose()).toEqual(leaned);
    expect(leaned).not.toEqual(upright);
  });
});
