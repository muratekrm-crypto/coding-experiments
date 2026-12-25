// Photo mode's camera (src/app/photomode.ts; job S-3): flown some thousands of steps every way there is, from the Pass
// and from the ends of the frosting, it is at every step over the frosting, within its reach of the player, between its
// lowest and its highest, and out of the Pass's furniture; and it goes nowhere by itself.

import { describe, expect, it } from 'vitest';
import { PHOTO, PhotoCamera } from '../../src/app/photomode.ts';
import { PASS_PROPS } from '../../src/content/pass.ts';
import { CAST_PROPS } from '../../src/render/castmap.ts';
import { R_MAJOR, R_TUBE, V_MAX, surfDist, surfaceFrame, surfacePoint } from '../../src/sim/geom.ts';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Open over a player at (u, v), from eyes `h` over the glaze, looking along `yaw` and `pitch`. */
function opened(u: number, v: number, { h = 1.7, yaw = 0, pitch = 0, hfov = 80, riding = false } = {}): PhotoCamera {
  const p = [0, 0, 0];
  const f = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  surfacePoint(u, v, h, p);
  surfaceFrame(u, v, f);
  const [a, b, c] = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
  const cam = new PhotoCamera();
  cam.start({ x: p[0], y: p[1], z: p[2] }, { x: a * f[0] + b * f[3] + c * f[6], y: a * f[1] + b * f[4] + c * f[7], z: a * f[2] + b * f[5] + c * f[8] }, hfov, u, v, riding);
  return cam;
}

/** The pieces of furniture the camera is in: nearer their middle line than their radius, and lower than their top. */
function inside(cam: PhotoCamera): string[] {
  const x = wrap(cam.u) * R_MAJOR;
  const y = cam.v * R_TUBE;
  return PASS_PROPS.filter((p) => {
    const top = CAST_PROPS[p.id].reduce((m, t, i) => (i % 8 === 6 ? Math.max(m, t) : m), 0);
    const [ax, ay] = [-Math.sin(p.facing), Math.cos(p.facing)];
    const k = Math.max(-p.half, Math.min(p.half, (x - p.x) * ax + (y - p.y) * ay));
    return cam.h < top && Math.hypot(x - p.x - ax * k, y - p.y - ay * k) < p.radius;
  }).map((p) => p.id);
}

const DT = 1 / 60;
/** A steady source of numbers from 0 to 1 for the wandering. */
function dice(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe("photo mode's camera (S-3)", () => {
  it('starts where the eyes are, looks where they look, and stays there by itself', () => {
    for (const [u, v, yaw, pitch] of [[0.3, 0.2, 1, -0.2], [6.2, -1.6, -2.5, 0.6], [3, V_MAX, 3, -1.2]]) {
      const cam = opened(u, v, { yaw, pitch, hfov: 95 });
      expect(surfDist(cam.u, cam.v, u, v)).toBeLessThan(1e-6);
      expect(cam.h).toBeCloseTo(1.7, 6);
      expect(wrap(cam.yaw - yaw)).toBeCloseTo(0, 6);
      expect(cam.pitch).toBeCloseTo(pitch, 6);
      expect(cam.hfov).toBe(95);
      cam.fly(0, 0, 0, 1, DT);
      const was = [cam.u, cam.v, cam.h, cam.yaw, cam.pitch, cam.hfov];
      for (let i = 0; i < 600; i++) cam.fly(0, 0, 0, 1, DT);
      expect([cam.u, cam.v, cam.h, cam.yaw, cam.pitch, cam.hfov]).toEqual(was);
    }
  });

  it('keeps to its limits at every step, flown straight out every way from the Pass, the crest and the edge of the frosting', () => {
    let farthest = 0;
    for (const [u, v] of [[0, 0.02], [1, 0], [4, 1.2], [2, V_MAX], [5, -V_MAX]])
      for (const up of [-1, 0, 1])
        for (let way = 0; way < 16; way++) {
          const cam = opened(u, v, { yaw: (way * Math.PI) / 8 });
          for (let i = 0; i < 1500; i++) {
            cam.fly(1, 0, up, 1, DT);
            farthest = Math.max(farthest, cam.away);
            if (cam.away > PHOTO.reach || Math.abs(cam.v) > V_MAX || cam.h < PHOTO.low || cam.h > PHOTO.high || !(cam.u >= 0 && cam.u < 2 * Math.PI))
              throw new Error(`out of its limits: ${JSON.stringify([u, v, up, way, i, cam.u, cam.v, cam.h, cam.away])}`);
          }
        }
    expect(farthest).toBeGreaterThan(PHOTO.reach - 0.01);
  });

  it('is never in the furniture of the Pass, however it wanders among it; over it, it may be', () => {
    const roll = dice(31415926);
    let over = 0;
    for (let run = 0; run < 60; run++) {
      const cam = opened(roll() * 0.02, roll() * 0.03 - 0.01, { yaw: roll() * 6.28 });
      cam.fly(0, 0, 0, 1, DT);
      for (let i = 0; i < 900; i++) {
        if (i % 45 === 0) cam.look(roll() * 6.28, 0);
        cam.fly(1, roll() - 0.5, i % 300 < 30 ? 1 : i % 300 < 60 ? -1 : 0, 1, DT);
        const at = inside(cam);
        if (at.length > 0) throw new Error(`in the ${at.join(', ')} at ${cam.u * R_MAJOR}, ${cam.v * R_TUBE}, ${cam.h}`);
      }
    }
    // from high up, straight over the Pass from one side to the other
    const cam = opened(-5 / R_MAJOR, 0, { yaw: 0 });
    for (let i = 0; i < 300; i++) cam.fly(0, 0, 1, 1, DT);
    const v = cam.v;
    for (let i = 0; i < 120; i++) {
      cam.fly(1, 0, 0, 1, DT);
      if (Math.abs(wrap(cam.u) * R_MAJOR) < 3) over++;
    }
    expect(over).toBeGreaterThan(10);
    expect(cam.v).toBeCloseTo(v, 6);
  });

  it('goes at its own pace whichever way, with the walk speed setting, and not faster on the diagonal', () => {
    const far = (mf: number, ms: number, share: number): number => {
      const cam = opened(1, 0.3, { h: 2 });
      for (let i = 0; i < 60; i++) cam.fly(mf, ms, 0, share, DT);
      return cam.away;
    };
    const pace = PHOTO.pace + 2 * PHOTO.paceByHeight;
    expect(far(1, 0, 1)).toBeCloseTo(pace, 0);
    // (within what the glaze's curve makes of a straight line)
    expect(Math.abs(far(1, 1, 1) / far(1, 0, 1) - 1)).toBeLessThan(0.03);
    expect(far(0.5, 0, 1)).toBeCloseTo(far(1, 0, 1) / 2, 1);
    expect(far(1, 0, 0.5)).toBeCloseTo(far(1, 0, 1) / 2, 1);
  });

  it('zooms between its narrowest and its widest, looks slower through a narrow picture and never faster, and never over its own head', () => {
    const cam = opened(1, 0);
    const turn = (): number => {
      const a = cam.yaw;
      cam.look(0.1, 0);
      return Math.abs(wrap(cam.yaw - a));
    };
    expect(turn()).toBeCloseTo(0.1, 6);
    for (let i = 0; i < 40; i++) cam.zoom(1 / PHOTO.notch);
    expect(cam.hfov).toBe(PHOTO.narrow);
    expect(turn()).toBeLessThan(0.03);
    for (let i = 0; i < 40; i++) cam.zoom(PHOTO.notch);
    expect(cam.hfov).toBe(PHOTO.wide);
    expect(turn()).toBeCloseTo(0.1, 6);
    cam.look(0, 50);
    expect(cam.pitch).toBeGreaterThan(-Math.PI / 2);
    cam.look(0, -100);
    expect(cam.pitch).toBeLessThan(Math.PI / 2);
  });

  it('has the player in the picture only at the wheel, unless left out or with the camera at the very place of the head', () => {
    const foot = opened(1, 0);
    expect([foot.somebody, foot.driver]).toEqual([false, false]);
    const cam = opened(1, 0, { riding: true, h: 1.5 });
    expect([cam.somebody, cam.driver]).toEqual([true, false]);
    for (let i = 0; i < 60; i++) cam.fly(1, 0, 0, 1, DT);
    expect(cam.driver).toBe(true);
    cam.player = false;
    expect(cam.driver).toBe(false);
  });
});
