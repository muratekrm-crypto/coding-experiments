/** The pack of people as it lies in public/packs, and what the game makes of it (docs/architecture.md, 7.3). Needs no Python. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { grains, materials, palette } from '../../src/data/index';
import { kinds } from '../../src/data/kinds';
import { createCast } from '../../src/render/people/cast';
import { dress, outfits } from '../../src/render/people/looks';
import { createPoser } from '../../src/render/people/pose';
import { readPack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const json = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
const RECIPES = 'src/data/specs/people';
const pack = readPack(readFileSync(join(ROOT, 'public/packs/people.wasm')));
const { position, normal, mat, joints, weights, index } = pack.blocks;
const { meshes, rig, people, clips, mouths, fps } = pack.meta;
const cast = createCast(pack);
const poser = createPoser(cast);
const names = Object.keys(people);
/** Children do not come up to every board, and nobody gives them a broom. */
const adults = names.filter((name) => people[name].kind !== 'schoolchild');
const AXES = [0, 1, 2];
const FOUR = [0, 1, 2, 3];

const matrixOf = (rows) => new Matrix4().set(...rows, 0, 0, 0, 1);
const restOf = (joint, x = 0, y = 0, z = 0) => new Vector3(...rig.at[joint]).add(new Vector3(x, y, z));

/** Poses somebody. The function that comes back takes a point of the rest pose along with a joint. */
function pose(person, clip, seconds, shift) {
  const target = new Float32Array(poser.joints * 12);
  poser.pose(cast.figures[person], cast.clips[clip], seconds, target, 0, shift);
  return (joint, point) => point.clone().applyMatrix4(matrixOf(target.subarray(joint * 12, joint * 12 + 12)));
}

it('has everybody who has a recipe, in the size the recipe says', () => {
  const recipes = readdirSync(join(ROOT, RECIPES)).map((file) => file.replace('.json', '')).filter((name) => name !== 'skeleton' && name !== 'builds');
  expect(names.toSorted()).toEqual(recipes.toSorted());
  for (const id of recipes) {
    const { name, height, eyes } = json(`${RECIPES}/${id}.json`);
    expect(people[id].name).toBe(name);
    expect(Math.abs(people[id].height - height), id).toBeLessThan(0.011);
    expect(Math.abs(people[id].eyes - eyes), id).toBeLessThan(0.011);
  }
});

it('has at least five strangers for every kind of people that come in', () => {
  for (const { id } of kinds.all) expect(names.filter((name) => people[name].kind === id).length, id).toBeGreaterThan(4);
  for (const id of names) expect(kinds.has(people[id].kind ?? 'commuter'), id).toBe(true);
});

describe.each(names)('%s', (id) => {
  const { parts, idle, walk, mouth, vary = [], held } = people[id];

  it('keeps to the budget, near and far, whatever it has on', () => {
    const ways = outfits(vary).map((choice) => dress({ parts, vary }, choice));
    const triangles = (level) => Math.max(...ways.map((worn) => parts.reduce((sum, { shape }, part) => sum + (worn[part] ? meshes[shape].lods[level].i[1] / 3 : 0), 0)));
    expect(triangles(0)).toBeLessThanOrEqual(7000);
    expect(triangles(1)).toBeLessThanOrEqual(2500);
  });

  it('wears inks, patterns, clips and a mouth that exist', () => {
    const changes = vary.flat(2);
    for (const [part, how] of changes) if (Array.isArray(how)) expect(how.length, parts[part].part).toBe(parts[part].inks.length);
    const dyed = changes.filter(([, how]) => Array.isArray(how)).map(([part, inks, pattern]) => ({ shape: parts[part].shape, inks, pattern }));
    for (const { shape, inks, pattern } of [...parts, ...dyed]) {
      expect(inks.filter((ink) => ink && !(ink in palette)), shape).toEqual([]);
      if (pattern) expect(materials.get(pattern).number, shape).toBeGreaterThan(0);
    }
    expect([idle, walk].every((clip) => clip in clips) && mouths.includes(mouth)).toBe(true);
  });

  it('has choices that differ, and always what it holds', () => {
    for (const choices of vary) {
      expect(choices[0]).toEqual([]);
      expect(new Set(choices.map((choice) => JSON.stringify(choice))).size).toBe(choices.length);
    }
    if (!held) return;
    expect(parts.filter(({ part }) => part === held.part)).toHaveLength(1);
    expect(vary.flat(2).filter(([part, how]) => parts[part].part === held.part && !Array.isArray(how))).toEqual([]);
  });

  it.each(['idle_1', idle])('stands on its soles in %s', (clip) => {
    const place = pose(id, clip, 0);
    let lowest = 1;
    for (const { shape } of parts.filter(({ part }) => part === 'shoe' || part === 'boot')) {
      const [first, count] = meshes[shape].lods[0].v;
      for (let k = first; k < first + count; k++) {
        const point = new Vector3(...position.subarray(k * 3, k * 3 + 3));
        const sum = FOUR.reduce((to, n) => to.addScaledVector(place(joints[k * 4 + n], point), weights[k * 4 + n] / 255), new Vector3());
        lowest = Math.min(lowest, sum.y);
      }
    }
    expect(Math.abs(lowest)).toBeLessThan(0.006);
  });

  it.each(Object.keys(clips).filter((clip) => clips[clip].contacts))('keeps its feet where they are in %s', (clip) => {
    for (const side of ['l', 'r']) expect(slip(id, clips[clip], clip, side), side).toBeLessThan(0.01);
  });
});

/** Where a body that walks, stops or turns has come to at a frame of a clip. */
function wayOf(id, { speed = 0, root }, frame) {
  const { legs } = cast.figures[id];
  if (root === undefined) return new Matrix4().makeTranslation(0, 0, (speed * legs * frame) / fps);
  const [from, to] = [Math.floor(frame), Math.ceil(frame)];
  const [x, z, turn] = AXES.map((k) => cast.roots[(root + from) * 3 + k] * (1 - frame + from) + cast.roots[(root + to) * 3 + k] * (frame - from));
  return new Matrix4().makeRotationY(turn).setPosition(x * legs, 0, z * legs);
}

/** The most that the point which carries the weight wanders over the floor while it should stand, in metres. */
function slip(id, clip, name, side) {
  const [foot, ball] = [`foot_${side}`, `ball_${side}`].map((joint) => rig.joints.indexOf(joint));
  const [heel, toe] = [restOf(foot, 0, -0.086, -0.052), restOf(ball, 0, -0.026, 0)];
  let most = 0;
  for (const [first, last] of clip.contacts[side]) {
    const tracks = [[], []];
    for (let frame = first; frame <= last; frame += 0.5) {
      const place = pose(id, name, (clip.loop ? frame % clip.frames : frame) / fps);
      const way = wayOf(id, clip, frame);
      const [back, front] = [place(foot, heel).applyMatrix4(way), place(ball, toe).applyMatrix4(way)];
      // The foot rolls: it stands on the heel until the ball is down, and on the ball once the heel is up.
      if (back.y < front.y + 0.004) tracks[0].push(back);
      if (front.y < back.y + 0.004) tracks[1].push(front);
    }
    for (const track of tracks) {
      const middle = track.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(Math.max(1, track.length));
      for (const point of track) most = Math.max(most, Math.hypot(point.x - middle.x, point.z - middle.z));
    }
  }
  return most;
}

/** Borders of a surface that go round no more than five corners and are wider than two fingers: triangles that are missing. */
function holesIn({ v: [first], i: [from, corners] }) {
  const places = new Map();
  const at = (k) => {
    const place = AXES.map((axis) => position[(first + index[k]) * 3 + axis]);
    const key = place.map((x) => Math.round(x * 10000)).join();
    places.set(key, place);
    return key;
  };
  const edges = new Map();
  for (let k = from; k < from + corners; k += 3) {
    const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
    for (const [x, y] of [[a, b], [b, c], [c, a]]) if (x !== y) edges.set([x, y].toSorted().join(' '), (edges.get([x, y].toSorted().join(' ')) ?? 0) + 1);
  }
  const next = new Map();
  for (const [key, times] of edges) {
    if (times !== 1) continue;
    const [a, b] = key.split(' ');
    for (const [x, y] of [[a, b], [b, a]]) next.set(x, [...(next.get(x) ?? []), y]);
  }
  const filled = Array.from({ length: corners / 3 }, (_, n) => [0, 1, 2].map((corner) => at(from + n * 3 + corner)));
  const holes = [];
  while (next.size > 0) {
    const round = [next.keys().next().value];
    for (const x of round) {
      for (const y of next.get(x) ?? []) if (!round.includes(y)) round.push(y);
      next.delete(x);
    }
    const [wide, high, deep] = AXES.map((axis) => { const all = round.map((x) => places.get(x)[axis]); return Math.max(...all) - Math.min(...all); });
    // The end of a trouser leg in a boot is flat, and nobody sees it. A patch or a button lies open on the cloth.
    const near = new Set(filled.filter((three) => three.some((key) => round.includes(key))).flat());
    const isPatch = filled.every((three) => three.every((key) => near.has(key)) || !three.some((key) => near.has(key)));
    if (round.length <= 5 && !isPatch && Math.max(wide, deep) > 0.02 && high > 0.002) holes.push(places.get(round[0]).map((x) => Number(x.toFixed(3))));
  }
  return holes;
}

it('has no holes in what people wear', () => {
  const holes = {};
  for (const [name, { lods: [near] }] of Object.entries(meshes)) {
    if (/^(boilersuit|shirt|pinafore|jumper|jacket|cape|coat|cardigan|dress|skirt|trousers|dungarees|legs)\./.test(name) || /\.(hat|hair|hair_bare)$/.test(name)) {
      const found = holesIn(near);
      if (found.length > 0) holes[name] = found;
    }
  }
  expect(holes).toEqual({});
});

it('poses people exactly as the workshop does', () => {
  const proofs = json('tests/art/people.json');
  expect(proofs.length).toBeGreaterThan(9);
  for (const { person, clip, frame, shift, matrices } of proofs) {
    const place = pose(person, clip, frame / fps, new Vector3(...shift));
    let most = 0;
    matrices.forEach((rows, joint) => {
      const second = rig.helpers[joint - rig.parents.length]?.[1] ?? joint;
      const wanted = matrixOf(rows);
      for (const reach of [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1]]) {
        const point = restOf(second, ...reach);
        most = Math.max(most, place(joint, point).distanceTo(point.applyMatrix4(wanted)));
      }
    });
    expect(most, `${person} in ${clip}`).toBeLessThan(0.0015);
  }
});

it.each(names)('never throws a hand or a foot of %s, and turns no arm over at once', (id) => {
  const numberOf = (joint) => rig.joints.indexOf(joint);
  const ends = ['hand_l', 'hand_r', 'foot_l', 'foot_r'].map(numberOf);
  const arms = ['l', 'r'].flatMap((side) => ['upperarm', 'lowerarm', 'hand'].map((joint) => numberOf(`${joint}_${side}`)));
  const wrong = [];
  for (const [name, { frames, loop }] of Object.entries(clips)) {
    if (name === 'sweep' && !adults.includes(id)) continue;
    let before;
    for (let frame = 0; frame < frames + (loop ? 1 : 0); frame++) {
      const place = pose(id, name, (frame % frames) / fps);
      const now = {
        ends: ends.map((joint) => place(joint, restOf(joint))),
        axes: arms.flatMap((joint) => AXES.map((k) => place(joint, restOf(joint).setComponent(k, rig.at[joint][k] + 1)).sub(place(joint, restOf(joint))))),
      };
      const speed = before ? Math.max(...now.ends.map((point, k) => point.distanceTo(before.ends[k]))) * fps : 0;
      const turn = before ? Math.max(...now.axes.map((axis, k) => axis.angleTo(before.axes[k]))) * 180 / Math.PI : 0;
      if (speed > 6) wrong.push(`${name}, frame ${frame}: ${speed.toFixed(1)} m/s`);
      if (turn > 45) wrong.push(`${name}, frame ${frame}: ${turn.toFixed(0)}° in one frame`);
      before = now;
    }
  }
  expect(wrong).toEqual([]);
});

it.each(names)('folds the arms of %s before the chest, one before the other', (id) => {
  const place = pose(id, 'wait_folded', 1);
  const at = (joint) => { const k = rig.joints.indexOf(joint); return place(k, restOf(k)); };
  const [left, right] = ['l', 'r'].map((side) => [at(`lowerarm_${side}`), at(`hand_${side}`)]);
  expect(Math.min(left[0].x, -right[0].x)).toBeGreaterThan(0.09 * cast.figures[id].legs + 0.05);
  const along = ([elbow, wrist], part) => elbow.clone().lerp(wrist, part);
  const parts = Array.from({ length: 11 }, (_, k) => k / 10);
  const apart = Math.min(...parts.flatMap((a) => parts.map((b) => along(left, a).distanceTo(along(right, b)))));
  const [thick] = cast.figures[id].scale[rig.joints.indexOf('lowerarm_l')].toArray();
  expect(apart).toBeGreaterThan(0.078 * thick);
});

it('has clips that close, with marks and mouths inside them', () => {
  const hand = rig.joints.indexOf('hand_r');
  for (const [name, { frames, loop, about, marks = [], mouth = [], goals = [], touch = [] }] of Object.entries(clips)) {
    expect(about.length, name).toBeGreaterThan(5);
    for (const [frame] of [...marks, ...mouth]) expect(frame >= 0 && frame < frames, name).toBe(true);
    for (const [, field] of mouth) expect(mouths, name).toContain(field);
    for (const { frames: [from, there, until, back] } of goals) {
      const neverLeaves = loop && there < 0 && until >= frames;
      expect(from < there && there <= until && until < back && (neverLeaves || (from >= 0 && back < frames)), name).toBe(true);
    }
    for (const { joint, first, last } of touch) expect(rig.joints.includes(joint) && first < last && last < frames, name).toBe(true);
    if (!loop) continue;
    // The step from the end to the beginning is no longer than the others.
    const places = Array.from({ length: frames + 1 }, (_, k) => pose(names[0], name, (k % frames) / fps)(hand, restOf(hand)));
    const steps = places.slice(1).map((point, k) => point.distanceTo(places[k]));
    expect(steps.at(-1), name).toBeLessThan(Math.max(0.004, 1.5 * Math.max(...steps.slice(0, -1))));
  }
});

it.each(['reach_high', 'reach_middle', 'reach_low', 'take_bag'])('takes a hand to the same place in the room, whoever plays %s', (clip) => {
  const [frame] = clips[clip].marks.find(([, what]) => what === 'grab');
  const grips = adults.map((id) => {
    pose(id, clip, frame / fps);
    return new Vector3().setFromMatrixPosition(poser.socket('grip_r', new Matrix4()));
  });
  const same = grips[adults.indexOf('fenwick')];
  // For the top board short arms end where they end: tiptoes and shoulders are the business of hands.ts.
  grips.forEach((grip, k) => expect(grip.distanceTo(same), adults[k]).toBeLessThan(clip === 'reach_high' && people[adults[k]].eyes < 1.55 ? 0.15 : 0.03));
});

it('sweeps with both hands on one straight stick and the brush on the floor, whoever sweeps', () => {
  const grip = (side) => new Vector3().setFromMatrixPosition(poser.socket(`grip_${side}`, new Matrix4()));
  for (const id of adults) {
    for (let frame = 0; frame < 19; frame++) {
      pose(id, 'sweep', frame / fps);
      const [upper, lower] = [grip('l'), grip('r')];
      expect(upper.distanceTo(lower), id).toBeCloseTo(0.25, 2);
      expect(Math.abs(upper.addScaledVector(lower.sub(upper).normalize(), 1.15).y), `${id}, frame ${frame}`).toBeLessThan(0.012);
    }
  }
});

it('has every range in place, and vertices as the shader wants them', () => {
  const numbers = new Set(materials.all.map(({ number }) => number));
  const wrong = [];
  let [points, corners] = [0, 0];
  for (const [name, { lods }] of Object.entries(meshes)) {
    expect(lods.length, name).toBe(2);
    lods.forEach(({ v, i, glass = 0 }, level) => {
      expect([v[0], i[0], glass % 3], name).toEqual([points, corners, 0]);
      points += v[1];
      corners += i[1];
      const most = level === 0 ? rig.joints.length : rig.core;
      for (let k = v[0]; k < points; k++) {
        const at = k * 4;
        if (Math.abs(Math.hypot(normal[at], normal[at + 1], normal[at + 2]) / 32767 - 1) > 0.01 || normal[at + 3] < 0) wrong.push(`${name}: normal ${k - v[0]}`);
        if (FOUR.reduce((sum, n) => sum + weights[at + n], 0) !== 255) wrong.push(`${name}: weights ${k - v[0]}`);
        if (FOUR.some((n) => joints[at + n] >= most)) wrong.push(`${name}: joints ${k - v[0]}`);
        if (!numbers.has(mat[at]) || mat[at + 1] > 3) wrong.push(`${name}: material ${k - v[0]}`);
      }
      for (let k = i[0]; k < corners; k++) if (index[k] >= v[1]) wrong.push(`${name}: index ${k - i[0]}`);
    });
  }
  expect(wrong.slice(0, 5)).toEqual([]);
  expect([position.length, index.length]).toEqual([points * 3, corners]);
  expect(grains).toContain('mouth');
});
