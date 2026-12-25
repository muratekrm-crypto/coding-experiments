/**
 * What people wear and how they look, in every clip: cloth stays on the body, hems hang, hands are outside of what they are not in,
 * and a closed lid has no eye in front of it. Reads the pack as the game does.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { materials } from '../../src/data/index';
import { createCast } from '../../src/render/people/cast';
import { Puppet } from '../../src/render/people/puppet';
import { readPack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';
import { describeOnce } from '../lib/once.mjs';

const pack = readPack(readFileSync(join(ROOT, 'public/packs/people.wasm')));
const { position, normal, mat, joints, weights, index } = pack.blocks;
const { meshes, rig, people, clips } = pack.meta;
const cast = createCast(pack);
const puppet = new Puppet(cast);
const names = Object.keys(people);
const FOUR = [0, 1, 2, 3];
const SIDES = ['l', 'r'];
/** What is worn round the trunk, and what of it hangs. */
const ROUND = new Set(['boilersuit', 'dungarees', 'shirt', 'pinafore', 'jumper', 'jacket', 'cape', 'coat', 'cardigan', 'apron', 'dress']);
const HANGS = new Set(['pinafore', 'jacket', 'cape', 'coat', 'cardigan', 'apron', 'dress', 'skirt']);
const EVERY = 3;
/** On one knee a hem lies on the floor; with a broom, or with cartons, the feet stand far apart. */
const KNEELS = new Set(['reach_low', 'basket_stand', 'carton_put']);
/** Metres that a hem gets wider in a stride. */
const WIDER = 0.15;
/** Hands that are meant to go in somewhere, and metres that a palm may sink into cloth. */
const POCKETS = new Set(['idle_pocket', 'pay']);
const INSIDE = 0.025;

const numberOf = (joint) => rig.joints.indexOf(joint);
const ARMS = new Set(rig.joints.map((name, k) => (/^(upperarm|lowerarm|hand|fingers|thumb|elbow|shoulder)/.test(name) ? k : -1)));

const matrices = new Float32Array(puppet.rows * 12);
/** Poses somebody in a frame of a clip, with the lids that far down. */
function pose(id, clip, frame, lids = 0) {
  puppet.begin(cast.figures[id]);
  puppet.play(cast.clips[clip], frame, 1, null, false);
  puppet.settle();
  puppet.keepFeet();
  puppet.keepTouch();
  puppet.keepGoals();
  puppet.moveFace(lids, lids, 0, 0, 0, 0);
  puppet.finish(matrices, 0);
}
const matrixOf = (joint) => new Matrix4().set(...matrices.subarray(joint * 12, joint * 12 + 12), 0, 0, 0, 1);
const placeOf = (joint) => new Vector3(...rig.at[joint]).applyMatrix4(matrixOf(joint));

/** Where a vertex is now. */
function placeNow(k, target) {
  let [x, y, z] = [0, 0, 0];
  const [px, py, pz] = [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]];
  for (const n of FOUR) {
    const much = weights[k * 4 + n] / 255;
    if (much === 0) continue;
    const at = joints[k * 4 + n] * 12;
    x += much * (matrices[at] * px + matrices[at + 1] * py + matrices[at + 2] * pz + matrices[at + 3]);
    y += much * (matrices[at + 4] * px + matrices[at + 5] * py + matrices[at + 6] * pz + matrices[at + 7]);
    z += much * (matrices[at + 8] * px + matrices[at + 9] * py + matrices[at + 10] * pz + matrices[at + 11]);
  }
  return target.set(x, y, z);
}

const closest = new Vector3();
function fromSegment(point, a, b) {
  const [ax, ay, az] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const part = Math.min(1, Math.max(0, ((point.x - a.x) * ax + (point.y - a.y) * ay + (point.z - a.z) * az) / (ax * ax + ay * ay + az * az)));
  return closest.set(a.x + ax * part, a.y + ay * part, a.z + az * part).distanceTo(point);
}

/** The vertices of what somebody wears. `onArm` is how much of it goes with an arm. */
function wornBy(id, set) {
  return people[id].parts.filter(({ part }) => set.has(part)).map(({ part, shape }) => {
    const [first, count] = meshes[shape].lods[0].v;
    return { part, points: Array.from({ length: count }, (_, k) => ({ k: first + k, onArm: FOUR.reduce((sum, n) => sum + (ARMS.has(joints[(first + k) * 4 + n]) ? weights[(first + k) * 4 + n] / 255 : 0), 0) })) };
  });
}

const framesOf = ({ frames }) => Array.from({ length: Math.ceil(frames / EVERY) }, (_, k) => k * EVERY);
const chest = numberOf('spine_03');
const NEEDS = ['public/packs/people.wasm', 'src/render/people', 'src/data', 'tests/art/people-wear.test.mjs'];

describeOnce('what people wear', NEEDS, () => {
  it.each(names)('stays below the shoulders of %s unless an arm is in it', (id) => {
    const worn = wornBy(id, ROUND);
    // The rest pose of this body is that of the average one, stretched: what is under the shoulder there is under it here.
    const shoulder = rig.at[numberOf('upperarm_l')][1];
    const wrong = {};
    const point = new Vector3();
    for (const [name, clip] of Object.entries(clips)) {
      for (const frame of framesOf(clip)) {
        pose(id, name, frame);
        const arms = SIDES.map((side) => ['upperarm', 'lowerarm', 'hand'].map((joint) => placeOf(numberOf(`${joint}_${side}`))));
        const back = matrixOf(chest).invert();
        for (const { part, points } of worn) {
          for (const { k } of points) {
            if (position[k * 3 + 1] > shoulder - 0.06) continue;
            placeNow(k, point);
            const far = Math.min(...arms.map(([a, b, c]) => Math.min(fromSegment(point, a, b), fromSegment(point, b, c))));
            // Seen by the chest and by the room: whoever bends down has the hem high up behind.
            const over = point.y - Math.max(arms[0][0].y, arms[1][0].y);
            const high = Math.min(over, point.applyMatrix4(back).y - shoulder);
            if (high > 0.03 && far > 0.15) wrong[`${part} in ${name}`] = Math.max(wrong[`${part} in ${name}`] ?? 0, Math.round(high * 1000) / 1000);
          }
        }
      }
    }
    expect(wrong).toEqual({});
  });

  it.each(names)('hangs round %s no wider than it was cut', (id) => {
    const worn = wornBy(id, HANGS).map(({ part, points }) => {
      const low = Math.min(...points.map(({ k }) => position[k * 3 + 1]));
      const hem = points.filter(({ k, onArm }) => position[k * 3 + 1] < low + 0.06 && onArm < 0.05);
      return { part, hem, usual: 0 };
    });
    const middle = numberOf('pelvis');
    const point = new Vector3();
    const widest = (hem) => {
      const { x, z } = placeOf(middle);
      return Math.max(...hem.map(({ k }) => { placeNow(k, point); return Math.hypot(point.x - x, point.z - z); }));
    };
    pose(id, 'idle_1', 0);
    for (const one of worn) one.usual = widest(one.hem);
    const wrong = {};
    for (const [name, clip] of Object.entries(clips)) {
      if (KNEELS.has(name)) continue;
      for (const frame of framesOf(clip)) {
        pose(id, name, frame);
        for (const { part, hem, usual } of worn) {
          const more = widest(hem) - usual;
          if (more > WIDER) wrong[`${part} in ${name}`] = Math.max(wrong[`${part} in ${name}`] ?? 0, Math.round(more * 1000) / 1000);
        }
      }
    }
    expect(wrong).toEqual({});
  });

  it.each(names)('has the hands of %s on the outside', (id) => {
    const worn = wornBy(id, ROUND).map(({ part, points }) => ({ part, points: points.filter(({ onArm }) => onArm < 0.3) }));
    const wrong = {};
    const point = new Vector3();
    for (const [name, clip] of Object.entries(clips)) {
      if (POCKETS.has(name)) continue;
      for (const frame of framesOf(clip)) {
        pose(id, name, frame);
        for (const side of SIDES) {
          // It leans on the knee, with a skirt in between.
          if (side === 'l' && name === 'reach_low') continue;
          const hand = numberOf(`hand_${side}`);
          const [wrist, fingers] = [placeOf(hand), placeOf(numberOf(`fingers_01_${side}`))];
          const palm = wrist.lerp(fingers, 0.7);
          for (const { part, points } of worn) {
            // A folded hem looks inwards too: only where all that is near looks away from the hand, the hand is inside.
            const near = points.map(({ k }) => ({ k, far: placeNow(k, point).distanceTo(palm) }));
            const least = Math.min(...near.map(({ far }) => far));
            if (least > 0.12) continue;
            const inside = Math.min(...near.filter(({ far }) => far < least + 0.03).map(({ k }) => {
              const main = FOUR.reduce((best, n) => (weights[k * 4 + n] > weights[k * 4 + best] ? n : best), 0);
              const out = new Vector3(normal[k * 4], normal[k * 4 + 1], normal[k * 4 + 2]).normalize().transformDirection(matrixOf(joints[k * 4 + main]));
              return placeNow(k, point).sub(palm).dot(out);
            }));
            if (inside > INSIDE) wrong[`${part} in ${name}, ${side}`] = Math.max(wrong[`${part} in ${name}, ${side}`] ?? 0, Math.round(inside * 1000) / 1000);
          }
        }
      }
    }
    expect(wrong).toEqual({});
  });
});

describeOnce('closed eyes', NEEDS, () => {
  it.each(names)('has lids for %s that cover them, from wherever one looks', (id) => {
    const eye = new Set(['eye', 'paper'].map((name) => materials.get(name).number));
    const { shape } = people[id].parts.find(({ part }) => part === 'head');
    const { v: [first, count], i: [from, corners] } = meshes[shape].lods[0];
    pose(id, 'idle_1', 0, 1);
    const places = Array.from({ length: count }, (_, k) => placeNow(first + k, new Vector3()));
    const isEye = Array.from({ length: count }, (_, k) => eye.has(mat[(first + k) * 4]));
    const cover = [];
    for (let k = from; k < from + corners; k += 3) {
      const three = [index[k], index[k + 1], index[k + 2]];
      if (three.some((n) => isEye[n])) continue;
      const [a, b, c] = three.map((n) => places[n]);
      if (a.z > placeOf(numberOf('head')).z) cover.push([a, b, c]);
    }
    const seen = [];
    for (const [across, up] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.5], [0, -0.5]]) {
      const way = new Vector3(across, up, 1).normalize();
      places.forEach((at, k) => {
        if (isEye[k] && !cover.some((three) => hits(at, way, three))) seen.push(`${across} ${up}: ${at.toArray().map((n) => n.toFixed(3))}`);
      });
    }
    expect(seen).toEqual([]);
  });
});

describeOnce('faces under a lamp', NEEDS, () => {
  const SKINS = ['skin_blush', 'skin_sand', 'skin_oak', 'skin_clay', 'skin_cocoa'];
  /** Normals are whole numbers of 16 bits. */
  const ONE = 32767;
  /** From above, as one sees somebody who looks at their goods. */
  const ABOVE = new Vector3(0, Math.sin(0.7), Math.cos(0.7));
  const shapeOf = (id, wanted) => meshes[people[id].parts.find(({ part }) => part === wanted).shape];

  it.each(names)('has the mouth of %s below the nose: no back of it shows from above', (id) => {
    for (const { v: [first], i: [from, corners] } of shapeOf(id, 'mouth').lods) {
      let least = 1;
      for (let k = from; k < from + corners; k += 3) {
        const [a, b, c] = [0, 1, 2].map((n) => new Vector3().fromArray(position, (first + index[k + n]) * 3));
        least = Math.min(least, b.sub(a).cross(c.sub(a)).normalize().dot(ABOVE));
      }
      expect(least).toBeGreaterThan(0);
    }
  });

  it.each(names)('has open lids for %s that do not look up at the lamp', (id) => {
    const lids = new Set(SIDES.map((side) => numberOf(`lid_${side}`)));
    const inks = new Set(SKINS.map((name) => materials.get(name).number));
    const { v: [first, count] } = shapeOf(id, 'head').lods[0];
    const up = [];
    for (let k = first; k < first + count; k++) if (lids.has(joints[k * 4]) && inks.has(mat[k * 4])) up.push(normal[k * 4 + 1] / ONE);
    expect(up.length).toBeGreaterThan(0);
    expect(up.reduce((sum, y) => sum + y, 0) / up.length).toBeLessThan(0.5);
  });
});

/** Whether somebody who looks from `way` has this triangle before a point. */
function hits(at, way, [a, b, c]) {
  const [one, two] = [b.clone().sub(a), c.clone().sub(a)];
  const across = way.clone().cross(two);
  const size = one.dot(across);
  if (Math.abs(size) < 1e-12) return false;
  const rest = at.clone().sub(a);
  const u = rest.dot(across) / size;
  if (u < -1e-3 || u > 1.001) return false;
  const over = rest.cross(one);
  const v = way.dot(over) / size;
  return v >= -1e-3 && u + v <= 1.001 && two.dot(over) / size > 0;
}
