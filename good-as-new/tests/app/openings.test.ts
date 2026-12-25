/** What opens on a car can be taken hold of wherever it is by now, and is out of everybody's way once the car has gone. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Mesh, Object3D, Ray, Vector3 } from 'three';
import { openings } from '../../src/world/scenes/shop/openings.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';

const DT = 1 / 60;

/** A car with a bonnet and a door, which turn as far as they are told, and everything they are told to. */
function yard() {
  const root = new Object3D();
  const hinge = (name: string, at: [number, number, number], sheet: [number, number, number], middle: [number, number, number]) => {
    const node = new Object3D();
    node.name = `door:${name}`;
    node.position.set(...at);
    const mesh = new Mesh(new BoxGeometry(...sheet));
    mesh.position.set(...middle);
    node.add(mesh);
    root.add(node);
    return node;
  };
  const nodes = { bonnet: hinge('bonnet', [0, 0.91, -0.69], [1.3, 0.04, 1.2], [0, 0, -0.6]), fr: hinge('fr', [0.82, 0.6, -0.55], [0.06, 1, 0.8], [0, 0, 0.4]) };
  const goals = { bonnet: 0, fr: 0 };
  const shares = { bonnet: 0, fr: 0 };
  type Name = keyof typeof goals;
  const view = {
    root, doors: Object.keys(goals),
    open: (name: Name, share: number) => { goals[name] = share; },
    isOpen: (name: Name) => shares[name],
  };
  const heard: string[] = [];
  const says = (name: string) => () => { heard.push(name); };
  const gates = new Map<string, unknown>();
  const things = new Things();
  const player = { rig: { dock: null as object | null } };
  const cars: { bay: object | null } = { bay: { rolls: { going: null }, view } };
  const shop = {
    cars, things, player, hands: { lid: { go: (up: boolean) => view.open('bonnet', up ? 1 : 0) } }, stage: { touch() {} }, note: says('note'), done: says('done'),
    ground: { gate: (name: string, gate: unknown) => (gate === null ? gates.delete(name) : gates.set(name, gate)) },
    foley: {
      bonnet: { latch: says('latch'), lift: says('lift'), stay: says('stay'), drop: says('drop') },
      carDoor: { open: says('open'), swing: says('swing'), shut: says('shut') },
    },
  };
  const part = openings(shop as unknown as Shop);
  const goes = (seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      for (const name of ['bonnet', 'fr'] as const) shares[name] += Math.max(-DT, Math.min(DT, goals[name] - shares[name]));
      for (const name of ['bonnet', 'fr'] as const) if (Math.abs(shares[name] - goals[name]) < 1e-6) shares[name] = goals[name];
      nodes.bonnet.rotation.x = shares.bonnet;
      nodes.fr.rotation.y = shares.fr;
      root.updateMatrixWorld(true);
      part.step!(DT);
    }
  };
  const under = (from: [number, number, number], to: [number, number, number]) => {
    const at = new Vector3(...from);
    return things.under(new Ray(at, new Vector3(...to).sub(at).normalize()));
  };
  goes(DT);
  return { heard, gates, player, cars, goes, under, things };
}

test('a bonnet is where its sheet is, and what lies under it is not the bonnet', () => {
  const { heard, goes, under, things, player } = yard();
  const eye: [number, number, number] = [0, 1.6, -2.4];
  const engine: [number, number, number] = [0, 0.75, -1];
  const shut = under(eye, engine);
  assert.equal(shut?.name, 'bonnet');
  shut!.use(new Ray());
  goes(1.2);
  assert.equal(under(eye, engine), null, 'one looks in under it');
  assert.equal(under(eye, things.middle('bonnet')!.toArray())?.name, 'bonnet');
  assert.deepEqual([heard[0], heard.at(-1), heard.filter((one) => one === 'stay').length], ['latch', 'done', 1]);
  player.rig.dock = {};
  assert.equal(under(eye, things.middle('bonnet')!.toArray()), null, 'nobody shuts it on their own head');
});

test('a door that stands open is in the way until it is shut or the car goes', () => {
  const { gates, goes, things, cars, heard } = yard();
  things.get('door_fr')!.use(new Ray());
  goes(1.2);
  assert.deepEqual([...gates.keys()], ['car door fr']);
  things.get('door_fr')!.use(new Ray());
  goes(1.2);
  assert.equal(gates.size, 0);
  assert.ok(heard.includes('shut'));
  things.get('door_fr')!.use(new Ray());
  goes(1.2);
  cars.bay = null;
  goes(DT);
  assert.deepEqual([gates.size, things.names], [0, []]);
});
