// The rolling lights over a zone (job M7-14, D543; JUICE-010, JUICE-011). "A colour wave rolls once across the new zone"
// and "a gloss wipe across the whole zone" are for the player to see: neither starts while something stands before the
// view, the wave waits until its zone is in sight, and both roll out from where the player stands then.

import { describe, expect, it } from 'vitest';
import { FEEDBACK_TIMES } from '../../src/content/feedback.ts';
import { ZONES } from '../../src/content/zones.ts';
import { ROLL_CALM, ROLL_LIT, ROLL_NEAR, ROLL_SLOW, SHEEN_WAVE, SHEEN_ZONE, SIGHT_MIN, SIGHT_RAYS, Sheens, WAVE_LIGHT, ZONE_GLOSS, rollBand, rollFront, rollPace, rollPower, rollSecs } from '../../src/render/sheen.ts';
import { zoneAhead } from '../../src/render/sight.ts';
import { DU, DV, R_MAJOR, R_TUBE, TILES, TU, TU_SHIFT, V_MAX, surfDist, surfaceFrame, surfacePoint } from '../../src/sim/geom.ts';
import { FLASH_SWING } from '../../tools/flash.ts';
import { worldFor } from './helpers.ts';

const world = worldFor();
const mid = (t: number): [number, number] => [((t & (TU - 1)) * 8 + 4) * DU, -V_MAX + ((t >> TU_SHIFT) * 8 + 4) * DV];

/** A round of rays of which `met` found `zone`. */
function look(sh: Sheens, zone: number, met: number): void {
  for (let i = 0; i < SIGHT_RAYS; i++) sh.sight(i < met ? zone : 1);
}

/** The nearest and the farthest of a zone's tiles from (u, v), metres. */
function reach(zone: number, u: number, v: number): [number, number] {
  let r0 = Infinity;
  let r1 = 0;
  for (let t = 0; t < TILES; t++) {
    if (world.tileZone[t] !== zone) continue;
    const [tu, tv] = mid(t);
    const d = surfDist(u, v, tu, tv);
    r0 = Math.min(r0, d);
    r1 = Math.max(r1, d);
  }
  return [r0, r1];
}

describe('the lights that roll over a zone', () => {
  it('wait while something stands before the view: a certificate is bought behind the Supply Locker, and its wave rolls once that is closed', () => {
    for (const kind of [SHEEN_WAVE, SHEEN_ZONE]) {
      const sh = new Sheens();
      sh.held = true;
      sh.roll(kind, 2);
      // nobody looks for the zone meanwhile
      expect(sh.looksFor()).toBe(-1);
      look(sh, 2, SIGHT_RAYS);
      for (let i = 0; i < 600; i++) sh.update(1 / 60, 0, 0, world.tileZone);
      expect(sh.active()).toMatchObject({ wave: 0, zone: 0, toRoll: 1 });
      expect(sh.fired.wave + sh.fired.zone).toBe(0);
      sh.held = false;
      sh.update(1 / 60, 0, 0, world.tileZone);
      expect(sh.active()).toMatchObject({ wave: kind === SHEEN_WAVE ? 1 : 0, zone: kind === SHEEN_ZONE ? 1 : 0, toRoll: 0 });
      // once
      for (let i = 0; i < 600; i++) sh.update(1 / 60, 0, 0, world.tileZone);
      expect(sh.active()).toMatchObject({ wave: 0, zone: 0, toRoll: 0 });
      expect(sh.fired.wave + sh.fired.zone).toBe(1);
    }
  });

  it('a wave waits until its zone fills an eighth of the picture; the gloss over a finished zone, which the player stands in or hears of, does not', () => {
    const sh = new Sheens();
    sh.roll(SHEEN_WAVE, 5);
    expect(sh.looksFor()).toBe(0);
    look(sh, 5, SIGHT_MIN - 1);
    sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 0, toRoll: 1 });
    // another zone in sight is not its own
    look(sh, 6, SIGHT_RAYS);
    sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 0, toRoll: 1 });
    look(sh, 5, SIGHT_MIN);
    sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 1, toRoll: 0 });
    // and nothing is looked for any more
    expect(sh.looksFor()).toBe(-1);
    const gloss = new Sheens();
    gloss.roll(SHEEN_ZONE, 5);
    gloss.update(1 / 60, 0, 0, world.tileZone);
    expect(gloss.active()).toMatchObject({ zone: 1, toRoll: 0 });
  });

  it('two zones certified at once: one wave after the other, each when its own zone is in sight, neither lost', () => {
    const sh = new Sheens();
    sh.roll(SHEEN_WAVE, 2);
    sh.roll(SHEEN_WAVE, 3);
    look(sh, 3, SIGHT_RAYS);
    sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 1, toRoll: 1 });
    look(sh, 2, SIGHT_RAYS);
    sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 1, toRoll: 1 });
    for (let i = 0; i < 600; i++) sh.update(1 / 60, 0, 0, world.tileZone);
    expect(sh.active()).toMatchObject({ wave: 0, toRoll: 0 });
    expect(sh.fired.wave).toBe(2);
  });

  it('roll out from where the player stands when they start, not from where the certificate was bought', () => {
    const at: [number, number] = mid(world.tileZone.indexOf(6));
    const sh = new Sheens();
    sh.held = true;
    sh.roll(SHEEN_WAVE, 6);
    sh.update(1 / 60, 0, 0, world.tileZone);
    sh.held = false;
    look(sh, 6, SIGHT_RAYS);
    sh.update(1 / 60, at[0], at[1], world.tileZone);
    const a = sh.uSheen.value[0];
    expect(a.x).toBeCloseTo(at[0] / DU, 6);
    expect(a.y).toBeCloseTo((at[1] + V_MAX) / DV, 6);
  });

  it('start at a pace the eye can follow round the player, wherever the zone lies and however wide it is, and leave what they pass lit for a third of a second', () => {
    for (const z of ZONES.slice(1)) {
      const first = world.tileZone.indexOf(z.id);
      const [u, v] = mid(first);
      const [r0, r1] = reach(z.id, u, v);
      const secs = rollSecs(FEEDBACK_TIMES.wave, r0, r1);
      expect(secs).toBeGreaterThanOrEqual(FEEDBACK_TIMES.wave);
      expect(secs).toBeLessThan(6);
      const power = rollPower(r0, r1, secs);
      const start = rollFront(r0, r1, power, 0);
      expect(start).toBeLessThanOrEqual(r0);
      // twelve metres in its first 0.8 s: over the crown the ground is out of sight at fourteen
      expect(rollFront(r0, r1, power, ROLL_SLOW / secs) - start).toBeCloseTo(ROLL_NEAR, 6);
      let was = start;
      for (let t = 1 / 60; t < secs; t += 1 / 60) {
        const x = t / secs;
        const at = rollFront(r0, r1, power, x);
        expect(at).toBeGreaterThanOrEqual(was);
        was = at;
        // the pace is the front's own slope, so the band's width over it is how long a point stays lit
        const e = 1e-5;
        const slope = (rollFront(r0, r1, power, x + e) - rollFront(r0, r1, power, x - e)) / (Math.min(1, x + e) - (x - e));
        expect(rollPace(r0, r1, power, x) / slope).toBeCloseTo(1, 2);
        const band = Math.max(rollBand(at), (ROLL_LIT * rollPace(r0, r1, power, x)) / secs);
        expect((band * secs) / rollPace(r0, r1, power, x)).toBeGreaterThanOrEqual(ROLL_LIT - 1e-9);
      }
      // to the farthest tile and past it by the band
      expect(rollFront(r0, r1, power, 1)).toBeGreaterThanOrEqual(r1 + rollBand(r1));
    }
    // and a zone no wider than a room is crossed evenly
    expect(rollPower(0, 5, 2.4)).toBe(1);
  });

  it('with reduced flashing keep under the swing that counts as a flash', () => {
    // butter light and the gloss's warm white, as luminance, at their brightest
    const luma = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(luma([1, 0.78, 0.36]) * WAVE_LIGHT * ROLL_CALM).toBeLessThan(FLASH_SWING);
    expect(luma([1, 0.95, 0.84]) * ZONE_GLOSS * ROLL_CALM).toBeLessThan(FLASH_SWING);
  });
});

describe('the zone a look meets', () => {
  const from = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, y: 0, z: 0 };
  const f = new Float64Array(9);
  const p = new Float64Array(3);
  /** The eye 1.7 m over (u, v), looking along `yaw` and `pitch`. */
  const stand = (u: number, v: number, yaw: number, pitch: number): void => {
    surfacePoint(u, v, 1.7, p);
    [from.x, from.y, from.z] = p;
    surfaceFrame(u, v, f);
    const c = Math.cos(pitch);
    const a = [0, 1, 2].map((i) => c * (Math.cos(yaw) * f[i] + Math.sin(yaw) * f[3 + i]) + Math.sin(pitch) * f[6 + i]);
    [dir.x, dir.y, dir.z] = a;
  };

  it('is the one under the player when they look down, whichever zone they stand in', () => {
    for (const z of ZONES) {
      let n = 0;
      for (let t = world.tileZone.indexOf(z.id); t < TILES && n < 40; t += 7) {
        if (world.tileZone[t] !== z.id) continue;
        n++;
        stand(...mid(t), 1.1, -Math.PI / 2);
        expect(zoneAhead(from, dir, world.tileZone)).toBe(z.id);
      }
      expect(n).toBeGreaterThan(10);
    }
  });

  it('is nothing in the air over the horizon, and never one that the donut itself hides', () => {
    stand(0, 0, 0.4, 0.5);
    expect(zoneAhead(from, dir, world.tileZone)).toBe(0);
    // every ray's end is the first meeting: from there on back to the eye the way is clear
    for (let k = 0; k < 200; k++) {
      stand(k * 0.31, Math.sin(k) * 1.2, k * 1.7, -0.02 - (k % 9) * 0.06);
      const z = zoneAhead(from, dir, world.tileZone);
      if (z === 0) continue;
      expect(z).toBeGreaterThanOrEqual(1);
      expect(z).toBeLessThanOrEqual(10);
      let t = 0;
      let d = 1;
      while (d > 0.05 + t * 0.001 && t < 1000) {
        d = Math.hypot(Math.hypot(from.x + dir.x * t, from.z + dir.z * t) - R_MAJOR, from.y + dir.y * t) - R_TUBE;
        t += Math.max(0.02, d * 0.5);
        expect(d).toBeGreaterThan(-0.05);
      }
    }
  });
});
