/** Needles and lamps on a board that has them all. The cabin that brings them comes later. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferGeometry, Mesh, Object3D } from 'three';
import { signals } from '../../src/sim/index.ts';
import type { Signals } from '../../src/sim/index.ts';
import { Gauges } from '../../src/world/car/gauges.ts';
import type { Rig } from '../../src/world/car/rig.ts';
import type { SceneMaterial } from '../../src/world/render/materials.ts';
import { arrive, machine } from '../../tools/sim/lab.ts';
import { table } from './lab.ts';

const DIALS = ['temp', 'charge', 'oil', 'fuel', 'speed'] as const;
const still = signals(machine(arrive(1)));

function board() {
  const nodes = new Map(DIALS.map((dial) => [`needle:${dial}`, new Object3D()]));
  const { stage } = table();
  const gauges = new Gauges({ node: (name: string) => nodes.get(name) ?? null } as unknown as Rig, stage.materials);
  const show = (needles: Partial<Signals['needles']>, dt: number, fresh = false, more: Partial<Signals> = {}) =>
    gauges.update({ ...still, ...more, needles: { ...still.needles, ...needles } }, dt, fresh);
  /** Degrees from the middle of the scale. */
  const angle = (dial: string) => {
    const { z, w } = (nodes.get(`needle:${dial}`) as Object3D).quaternion;
    return (360 / Math.PI) * Math.atan2(z, w);
  };
  return { gauges, show, angle };
}

test('a light needle swings past its mark, the one for the heat creeps, and both arrive', () => {
  const { show, angle } = board();
  show({}, 0, true);
  const most = { charge: -90, temp: -90 };
  let early = 0;
  for (let i = 0; i < 60 * 8; i++) {
    show({ charge: 0.5, temp: 0.5 }, 1 / 60);
    for (const dial of ['charge', 'temp'] as const) most[dial] = Math.max(most[dial], angle(dial));
    if (i === 12) early = angle('charge') - angle('temp');
  }
  assert.ok(early > 20, `after a fifth of a second the light one is only ${early.toFixed(1)}° ahead`);
  assert.ok(most.charge > 5, `swings only ${most.charge.toFixed(1)}° past its mark`);
  assert.ok(most.temp < 1, `the slow one overshoots by ${most.temp.toFixed(1)}°`);
  for (const dial of ['charge', 'temp']) assert.ok(Math.abs(angle(dial)) < 0.1, `${dial} stops at ${angle(dial)}°`);
});

test('after loading a needle is where it belongs at once, and no needle leaves its scale', () => {
  const { show, angle } = board();
  show({ fuel: 0.75 }, 0, true);
  assert.ok(Math.abs(angle('fuel') - 22.5) < 0.01);
  for (let i = 0; i < 90; i++) {
    show({ charge: i % 30 < 15 ? 1 : 0 }, 1 / 60);
    assert.ok(Math.abs(angle('charge')) < 47, `${angle('charge')}°`);
  }
});

test('a warning lamp glows when the signals say so, and what a model lacks is named', () => {
  const { gauges, show } = board();
  assert.deepEqual(gauges.missing, ['glow:charge', 'glow:oil', 'glow:hand']);
  // A real one only takes the number and never says it again.
  const material = { glow: 0 } as SceneMaterial;
  const mesh = new Mesh(new BufferGeometry(), material);
  gauges.adopt('oil', mesh, material);
  assert.deepEqual(gauges.missing, ['glow:charge', 'glow:hand']);
  show({}, 0, true, { lamps: { ...still.lamps, oil: 1 } });
  assert.ok(mesh.visible, 'it is dark');
  assert.equal(material.glow, 4);
  show({}, 0, true, { lamps: { ...still.lamps, oil: 0 } });
  assert.equal(mesh.visible, false);
});

test('the lamps of the body follow the switch, the pedal and the stalk, each its own', () => {
  const { gauges, show } = board();
  const names = ['head_l', 'head_r', 'tail_l', 'tail_r', 'plate', 'brake_l', 'brake_r', 'turn_fl', 'turn_rl', 'turn_fr', 'turn_rr', 'turn', 'taxi'];
  const meshes = new Map(names.map((name) => {
    const [slot, material] = [new Object3D(), { glow: 0 } as SceneMaterial];
    const mesh = new Mesh(new BufferGeometry(), material);
    slot.name = `slot:lamp_${name}`;
    slot.add(mesh);
    assert.ok(gauges.adopt(name, mesh, material), `${name} is no lamp`);
    return [name, mesh];
  }));
  assert.equal(gauges.adopt('disco', new Mesh(new BufferGeometry(), { glow: 0 } as SceneMaterial), { glow: 0 } as SceneMaterial), false);
  const lit = (lamps: Partial<Signals['lamps']> = {}): string[] => {
    show({}, 0, true, { lamps: { ...still.lamps, ...lamps } });
    return names.filter((name) => meshes.get(name)!.visible);
  };
  assert.deepEqual(lit(), []);
  assert.deepEqual(lit({ head: 1 }), ['head_l', 'head_r', 'tail_l', 'tail_r', 'plate']);
  assert.equal(gauges.lit('lamp_head_l'), 1);
  gauges.say('brake', 1);
  assert.deepEqual(lit(), ['brake_l', 'brake_r']);
  assert.equal(gauges.lit('lamp_brake_l'), 0, 'a brake light is no beam');
  gauges.say('brake', 0);
  gauges.say('turn_l', 1);
  assert.deepEqual(lit(), ['turn_fl', 'turn_rl', 'turn']);
  gauges.say('turn_l', 0);
  gauges.say('turn_r', 1);
  assert.deepEqual(lit(), ['turn_fr', 'turn_rr', 'turn']);
  gauges.say('turn_r', 0);
  gauges.say('taxi', 1);
  assert.deepEqual(lit(), ['taxi']);
});
