/** The body of the cat: its joints are those of the workshop, and nothing of it is where something else is. */
import { describe, expect, it } from 'vitest';
import { EYES, NECK } from '../../src/render/cat/body.ts';
import { apply, mul, turned } from '../../src/render/cat/turns.ts';
import { BOARD, boardAt, limitsAtBoard } from '../../src/render/street/cat.ts';
import { createCatOnTable, pack } from './workshop.mjs';

const STEP = 1 / 15;
const POSES = Object.keys(pack.meta.poses);
const CLIPS = Object.keys(pack.meta.clips);
/** From which pose each clip may begin. */
const FROM = { rise: 'loaf', curl_up: 'loaf', stretch: 'loaf', uncurl: 'curl' };
const spot = boardAt(3.1);
const DEGREES = 180 / Math.PI;

/** What is solid at the window, written down anew: how deep a point is in it, in metres. */
function deepest(points) {
  const out = { board: 0, frame: 0, glass: 0, ground: 0 };
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    if (y > 0.578 && z < 0.349) out.glass = Math.max(out.glass, 0.349 - z);
    if (y > 0.49 && y <= 0.578 && z < 0.384) out.frame = Math.max(out.frame, 0.384 - z);
    if (Math.abs(x - 3.1) < BOARD.half[0] && z > 0.384 && z < BOARD.z + BOARD.half[1] && y > 0.47 && y < BOARD.top) out.board = Math.max(out.board, BOARD.top - y);
    if (y < 0) out.ground = Math.max(out.ground, -y);
  }
  return out;
}

describe('the joints', () => {
  it('bend like those of the workshop, in every pose', () => {
    const { skeleton } = createCatOnTable();
    const { proof } = pack.blocks;
    const size = proof.length / POSES.length / skeleton.names.length;
    POSES.forEach((name, p) => {
      const row = Float64Array.from(pack.meta.poses[name]);
      skeleton.stand(row);
      skeleton.names.forEach((joint, j) => {
        const from = (p * skeleton.names.length + j) * size;
        const [turn, place, rest] = [skeleton.turns[j], skeleton.places[j], skeleton.rest[j]];
        for (const test of [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1]]) {
          const own = apply(turn, test).map((value, k) => value + place[k]);
          const point = test.map((value, k) => value + rest[k]);
          own.forEach((value, k) => {
            const m = proof.subarray(from + k * 4, from + k * 4 + 4);
            // The line of the tail is found in small steps, by both in their own way.
            expect(Math.abs(m[0] * point[0] + m[1] * point[1] + m[2] * point[2] + m[3] - value), `${name}, ${joint}`).toBeLessThan(joint.startsWith('tail') ? 0.006 : 0.0005);
          });
        }
      });
    });
  });
});

describe('its tail', () => {
  it('bends like a tail and never folds, on every way between two poses', () => {
    const { body, skeleton, joint } = createCatOnTable();
    const links = skeleton.names.filter((name) => name.startsWith('tail'));
    for (const name of CLIPS) {
      body.stay(FROM[name] ?? 'sit');
      expect(body.play(name), name).toBe(true);
      let sharpest = 0;
      for (let t = 0; t < pack.meta.clips[name].seconds; t += STEP) {
        body.step(STEP);
        const at = links.map((link) => [...joint(link)]);
        const ways = at.slice(1).map((to, i) => to.map((value, k) => value - at[i][k]));
        for (let i = 2; i < ways.length; i++) {
          const [a, b] = [ways[i - 2], ways[i]];
          const cosine = a.reduce((sum, value, k) => sum + value * b[k], 0) / Math.hypot(...a) / Math.hypot(...b);
          sharpest = Math.max(sharpest, Math.acos(Math.min(1, Math.max(-1, cosine))) * DEGREES);
        }
      }
      // Round its paws it is 92 degrees from one link to the next but one.
      expect(sharpest, `${name}: from one link to the next but one`).toBeLessThan(108);
    }
  });
});

describe('the cat on its board', () => {
  it('is neither in the board nor in the frame nor in the glass, in any pose and on every way between two', () => {
    const limits = limitsAtBoard(3.1);
    const worst = { board: 0, frame: 0, glass: 0, ground: 0 };
    /** Without the limits: they may bend some fur under its belly and the end of a hair, nothing that one would miss. */
    const raw = {};
    const cat = createCatOnTable();
    let looks = 0;
    const look = (name) => {
      // The far one hangs on the same joints: now and then is enough.
      for (const mesh of ++looks % 5 === 0 ? ['near', 'far'] : ['near']) {
        const before = deepest(cat.points(mesh, spot));
        raw[name] = Math.max(raw[name] ?? 0, before.frame, before.glass, before.board);
        for (const [what, deep] of Object.entries(deepest(cat.points(mesh, spot, limits)))) worst[what] = Math.max(worst[what], deep);
      }
    };
    for (const pose of ['sit', 'loaf', 'curl']) {
      cat.body.stay(pose);
      for (let k = 0; k < 20; k++) {
        cat.body.step(0.4);
        look(pose);
      }
    }
    for (const name of CLIPS) {
      cat.body.stay(FROM[name] ?? 'sit');
      expect(cat.body.play(name), name).toBe(true);
      for (let t = 0; t < pack.meta.clips[name].seconds; t += 0.1) {
        cat.body.step(0.1);
        look(name);
      }
    }
    for (const [what, deep] of Object.entries(worst)) expect(deep, what).toBeLessThan(0.0002);
    for (const pose of ['sit', 'loaf', 'curl']) expect(raw[pose], pose).toBeLessThan(0.022);
    expect(Math.max(...Object.values(raw)), JSON.stringify(raw)).toBeLessThan(0.05);
  });

  it('has its paws on the board when it sits and stands, not above it and not in it', () => {
    const cat = createCatOnTable();
    const { near_joints: joints, near_shares: shares } = pack.blocks;
    for (const pose of ['sit', 'crouch', 'stand']) {
      cat.body.stay(pose);
      cat.body.step(0.01);
      const points = cat.points();
      for (const paw of ['toes_l', 'toes_r', 'tips_l', 'tips_r']) {
        const own = cat.skeleton.index(paw);
        const heights = [...joints.keys()].filter((k) => joints[k] === own && shares[k] > 140).map((k) => points[(k >> 2) * 3 + 1]);
        expect(Math.abs(Math.min(...heights)), `${pose}, ${paw}`).toBeLessThan(0.005);
      }
    }
  });
});

describe('what a neck can do', () => {
  const cat = createCatOnTable(3);
  /** How far the head is turned aside from the chest, and up from level, in degrees. */
  const held = () => {
    const { skeleton } = cat;
    const [head, chest] = ['head', 'chest'].map((name) => skeleton.turns[skeleton.index(name)]);
    const aside = (m) => Math.atan2(m[2], m[8]) * DEGREES;
    const off = aside(head) - aside(chest);
    return { aside: Math.abs(off - 360 * Math.round(off / 360)), up: Math.asin(-head[5]) * DEGREES };
  };
  const eyeAgainstHead = () => {
    const { skeleton } = cat;
    const m = mul(turned(skeleton.turns[skeleton.index('head')]), skeleton.turns[skeleton.index('eye_l')]);
    return Math.acos(Math.min(1, m[8])) * DEGREES;
  };

  it('follows a gull all round, and never turns further than a cat', () => {
    cat.body.stay('sit');
    let far = 0;
    for (let t = 0; t < 20; t += STEP) {
      cat.body.look([6 * Math.sin(t), 5 * Math.sin(t * 0.7), 6 * Math.cos(t)], 1);
      cat.body.prick(t % 2 < 1 ? 'l' : 'r', [Math.sin(-t), 1, Math.cos(-t)], 1);
      cat.body.step(STEP);
      const { aside, up } = held();
      far = Math.max(far, aside);
      expect(aside).toBeLessThanOrEqual(NECK.aside + 1);
      expect(up).toBeLessThanOrEqual(NECK.up + 1);
      expect(up).toBeGreaterThanOrEqual(-NECK.down - 1);
      expect(eyeAgainstHead()).toBeLessThanOrEqual(Math.hypot(EYES.aside, EYES.down) + 1);
    }
    expect(far).toBeGreaterThan(60);
  });

  it('looks where it was told to, with the head first and the eyes for what is left', () => {
    cat.body.stay('sit');
    for (const goal of [[1.5, 0.5, 2], [-2, 0.2, 1.2], [0.2, 1.4, 1.5]]) {
      cat.body.look(goal, 0.8);
      for (let t = 0; t < 1.5; t += STEP) cat.body.step(STEP);
      const { from, way } = cat.body.gaze;
      const to = goal.map((value, k) => value - from[k]);
      const long = Math.hypot(...to);
      expect(to.reduce((sum, value, k) => sum + (value / long) * way[k], 0)).toBeGreaterThan(Math.cos(9 / DEGREES));
    }
  });

  it('never jerks: no joint of its head goes further in a picture than a head can', () => {
    cat.body.stay('sit');
    cat.body.look([0, 0.3, 2], 1);
    for (let t = 0; t < 1; t += 1 / 60) cat.body.step(1 / 60);
    let before = held().aside;
    cat.body.look([-3, 0.3, 0.5], 1);
    for (let t = 0; t < 1; t += 1 / 60) {
      cat.body.step(1 / 60);
      const next = held().aside;
      expect(Math.abs(next - before)).toBeLessThan(9);
      before = next;
    }
  });
});

describe('a hand on its back', () => {
  it('goes from the brow to the tail over the fur, and the back comes up to it', () => {
    const cat = createCatOnTable(5);
    cat.body.stay('sit');
    for (let t = 0; t < 2; t += STEP) cat.body.step(STEP);
    const line = () => {
      const points = cat.points();
      return pack.meta.back.map((i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]]);
    };
    const alone = line();
    expect(alone.length).toBeGreaterThanOrEqual(8);
    // From the front to the back, and never a leap longer than a finger.
    for (let i = 1; i < alone.length; i++) {
      expect(alone[i][2]).toBeLessThan(alone[i - 1][2] + 0.004);
      expect(Math.hypot(...alone[i].map((value, k) => value - alone[i - 1][k]))).toBeLessThan(0.075);
    }
    cat.body.touch({ along: 0.02, firm: 1 });
    for (let t = 0; t < 1; t += STEP) cat.body.step(STEP);
    expect(line()[0][1]).toBeGreaterThan(alone[0][1] + 0.004);
    expect(cat.body.lids).toBeLessThan(0.1);
    cat.body.touch(null);
    for (let t = 0; t < 2; t += STEP) cat.body.step(STEP);
    expect(cat.body.lids).toBeGreaterThan(0.6);
  });
});

describe('the pack', () => {
  it('stays within what the brief gives it', () => {
    expect(pack.meta.near.triangles).toBeLessThanOrEqual(5000);
    expect(pack.meta.far.triangles).toBeLessThanOrEqual(900);
  });
});
