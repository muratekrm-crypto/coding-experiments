/** Coming and going: everybody appears and leaves, and what was drawn of them goes with them. */
import { Matrix4, PerspectiveCamera, Scene, ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createCrowd } from '../../src/render/people/crowd';
import { floorAt } from '../../src/render/people/module';
import { counterAt, thingAt } from '../../src/render/people/things';
import { createShapes } from '../../src/render/solids/shapes';
import { startPreset } from '../../src/test/presets';
import { cast, kit, pack } from './troupe.mjs';

const LOOKS = ['fenwick', 'halloran', 'a stranger', 'another one'];

/** Counts what is there, and draws nothing. */
function stage() {
  const there = { shades: 0, baskets: 0, units: 0 };
  const counted = (what, more) => () => {
    there[what]++;
    return { ...more, remove: () => there[what]-- };
  };
  const eye = new PerspectiveCamera(70, 16 / 9);
  eye.position.set(6, 1.6, 0);
  eye.updateMatrixWorld();
  const view = {
    materials: { get: () => new ShaderMaterial() }, world: new Scene(), casters: new Scene(), passes: new Set(), marks: new Set(), touch() {}, eye, look: {},
    feet: { add: counted('shades', { set() {} }) }, solids: { add: counted('baskets', { moveTo() {}, move() {} }) }, goods: { unit: counted('units', { moveTo() {}, shade() {} }) },
  };
  const shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
  shapes.add(pack);
  /** By the first index: what belongs to which shape. */
  const names = new Map(shapes.names.flatMap((name) => shapes.get(name).lods.map(({ solid }) => [solid.first * 4, name])));
  /** The shapes that are drawn from here: in the picture, or for the shadows in the street. */
  const listed = (pass) => {
    for (const hook of view.passes) hook(eye, pass, 1);
    const [scene, list] = pass === 'eye' ? [view.world, 'people solid'] : [view.casters, 'people shadow'];
    const { _multiDrawStarts: starts, _multiDrawCount: count } = scene.children.find(({ name }) => name === list);
    return Array.from({ length: count }, (_, k) => names.get(starts[k])).toSorted();
  };
  return { there, view, listed, crowd: createCrowd(view, kit, shapes, floorAt) };
}

function walkers() {
  const sim = startPreset('slice', { bot: true, visitors: 0 });
  const ids = [0, 1].map((k) => sim.do({ type: 'body.place', body: { look: LOOKS[k], x: -6 + k * 1.2, z: 1.6 + k * 0.6, heading: Math.PI / 2 } }).id);
  for (const id of ids) sim.do({ type: 'body.walk', id, goal: { to: 'point', x: 14, z: 1.6 + 0.6 * (id % 2) } });
  return { sim, ids };
}

describe('the place where somebody is drawn', () => {
  it.each(['in sight', 'behind the back of the player'])('is known before the first picture, and stays with the body: %s', (where) => {
    const { sim, ids: [id] } = walkers();
    const { crowd, view: { eye } } = stage();
    const look = () => {
      const { x, z } = sim.state.bodies[id];
      eye.position.set(x, 1.6, where === 'in sight' ? z + 6 : z - 1.7);
      eye.updateMatrixWorld();
    };
    const around = { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: () => null, counterAt: () => null };
    let farthest = 0;
    const isNear = (metres) => {
      const { x, z } = crowd.actors.get(id).drawn;
      const body = sim.state.bodies[id];
      farthest = Math.max(farthest, Math.hypot(x - body.x, z - body.z));
      expect(farthest).toBeLessThan(metres);
    };
    crowd.tick(sim.state.tick, Object.values(sim.state.bodies), sim.state.walking.walks, around);
    isNear(1e-6);
    for (let k = 0; k < 40; k++) {
      sim.tick();
      crowd.tick(sim.state.tick, Object.values(sim.state.bodies), sim.state.walking.walks, around);
      look();
      crowd.frame(sim.state.tick, 0.5);
      // 0.15 s at the pace of a quick walk.
      isNear(0.27);
    }
  });
});

describe('somebody whose eyes one has', () => {
  it.each(Object.keys(cast.people))('%s: all of the head is on the list, with what is worn on it and round the neck, and nothing else', (who) => {
    for (const { part, shape } of cast.people[who].parts) {
      const isOnHead = /^(head|mouth|hair|hair_bare|beard|hat|spectacles|bows|pencil|spoon|scarf|bowtie|cloth_over)$/.test(part);
      const isBelow = /^(hands|legs|trousers|skirt|shoe|boot|coat|cape|jacket|cardigan|dress|apron|handbag|shoulderbag|satchel|kitbag|briefcase|umbrella|stick|newspaper|toolbelt)$/.test(part);
      if (isOnHead || isBelow) expect(cast.onHead.has(shape), `${part} (${shape})`).toBe(isOnHead);
    }
  });

  it('has no head in the picture, but still throws the shadow of one, and gets it back', () => {
    const { sim, ids: [one, other] } = walkers();
    const { crowd, listed, view: { eye } } = stage();
    eye.position.set(-5.4, 1.6, 8);
    eye.updateMatrixWorld();
    const around = { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: () => null, counterAt: () => null };
    crowd.tick(sim.state.tick, Object.values(sim.state.bodies), sim.state.walking.walks, around);
    crowd.frame(sim.state.tick, 0.5);
    const heads = (names) => names.filter((name) => cast.onHead.has(name));
    const passes = () => ['eye', 'outside'].map(listed);
    const usual = passes();
    const both = heads(usual[0]);
    expect(both.length).toBeGreaterThan(8);
    expect(heads(usual[1])).toHaveLength(both.length);
    crowd.lend(one);
    const [seen, shadows] = passes();
    const { who } = crowd.actors.get(other);
    expect(heads(seen).filter((name) => !cast.people[who].parts.some(({ shape }) => shape === name))).toEqual([]);
    expect(heads(seen).length).toBeGreaterThan(3);
    expect(usual[0].length - seen.length).toBe(both.length - heads(seen).length);
    expect(shadows).toEqual(usual[1]);
    crowd.lend(other);
    expect(heads(listed('eye')).length).toBe(both.length - heads(seen).length);
    crowd.lend(null);
    expect(passes()).toEqual(usual);
  });

  it('is without it from the first picture on when they come into it only now', () => {
    const { sim, ids: [one] } = walkers();
    const { crowd, listed, view: { eye } } = stage();
    eye.position.set(-5.4, 1.6, 8);
    eye.updateMatrixWorld();
    crowd.lend(one);
    crowd.tick(sim.state.tick, [sim.state.bodies[one]], sim.state.walking.walks, { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: () => null, counterAt: () => null });
    crowd.frame(sim.state.tick, 0.5);
    const seen = listed('eye');
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.filter((name) => cast.onHead.has(name))).toEqual([]);
  });
});

describe('a world that goes on without pictures', () => {
  it.each([1, 3, 99])('is shown as it is when somebody looks again, with a picture after every %i ticks before that', (seldom) => {
    const { sim, ids } = walkers();
    const { crowd, view: { eye } } = stage();
    // From across the street: who is out of sight moves less often.
    eye.position.set(0, 1.6, 10);
    eye.updateMatrixWorld();
    const around = { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: () => null, counterAt: () => null };
    const go = () => {
      sim.tick();
      crowd.tick(sim.state.tick, Object.values(sim.state.bodies), sim.state.walking.walks, around);
    };
    go();
    crowd.frame(sim.state.tick, 0);
    for (let k = 1; k < 48; k++) {
      go();
      if (k % seldom === 0) crowd.frame(sim.state.tick, 0);
    }
    crowd.frame(sim.state.tick, 0.5);
    for (const id of ids) {
      const { root, feet } = crowd.actors.get(id);
      const { x, z, speed } = sim.state.bodies[id];
      expect(speed).toBeGreaterThan(0.5);
      expect(Math.hypot(root.x - x, root.z - z)).toBeLessThan(0.3);
      expect(feet.mode).toBe('walk');
      for (const foot of [feet.l, feet.r]) expect(Math.hypot(foot.x - root.x, foot.z - root.z)).toBeLessThan(0.62);
    }
  });
});

describe('fifty people who come, take something and go within four minutes', () => {
  const sim = startPreset('slice', { bot: true, visitors: 0 });
  const { state } = sim;
  for (const id of Object.keys(state.bodies)) delete state.bodies[id];
  const { there, view, crowd } = stage();
  const around = { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: (at) => thingAt(state.shop, at), counterAt: (at) => counterAt(state, at) };
  const slots = Object.values(state.shop.furniture).flatMap((piece) => piece.slots.flatMap((row, level) => row.map((_, k) => `${piece.id}:${level}:${k}`)));
  const found = { most: 0, wrong: 0, broken: 0, away: 0, seen: 0, units: 0 };
  const leaves = new Map();
  const socket = new Matrix4();
  let count = 0;
  const picture = (alpha) => {
    crowd.frame(state.tick, alpha);
    for (const [id, actor] of crowd.actors) {
      const { x, z } = state.bodies[id];
      crowd.socket(id, 'crown', socket);
      const [, , , , , , , , , , , , cx, cy, cz] = socket.elements;
      if (!Number.isFinite(cx + cy + cz)) found.broken++;
      // Not above the ground, not in it, and where the simulation has it.
      const tall = cy - floorAt(x, z);
      if (tall < 0.75 || tall > 2.05) found.away++;
      if (Math.hypot(actor.root.x * actor.size - x, actor.root.z * actor.size - z) > 0.6) found.away++;
    }
  };
  for (let tick = 0; tick < 4 * 600; tick++) {
    if (tick % 40 === 0 && tick < 2100) {
      const { id } = sim.do({ type: 'body.place', body: { look: LOOKS[count % 4], x: -1 + (count % 5), z: 2.2, heading: 0, hands: { left: count % 3 ? { kind: 'basket', goods: [] } : null, right: null } } });
      leaves.set(id, tick + 250 + ((count * 37) % 200));
      found.seen++;
      count++;
    }
    for (const [id, end] of leaves) {
      const body = state.bodies[id];
      if (tick > end || tick > 2380) {
        sim.do({ type: 'body.remove', id });
        leaves.delete(id);
      } else if ((tick + id * 7) % 60 === 0) sim.do({ type: 'body.walk', id, goal: { to: 'slot', slot: slots[(count + id * 3 + tick) % slots.length] } });
      else if ((tick + id * 7) % 60 === 55 && body.hands.left) sim.do({ type: 'slot.take', slot: slots[(id + tick) % slots.length], by: id, into: 'basket' });
    }
    sim.tick();
    around.others = Object.values(state.bodies).map(({ id, x, z, eye, gait }) => ({ id, x, z, eye, squeezes: gait === 'squeeze' }));
    around.tick = state.tick;
    crowd.tick(state.tick, Object.values(state.bodies), state.walking.walks, around);
    if (tick % 2) picture(0.5);
    found.most = Math.max(found.most, crowd.actors.size);
    found.units = Math.max(found.units, there.units);
    if (crowd.actors.size !== Object.keys(state.bodies).length || there.shades !== 2 * crowd.actors.size) found.wrong++;
  }

  it('shows everybody who is there, and nobody else', () => {
    expect(found.seen).toBeGreaterThan(45);
    expect(found.most).toBeGreaterThan(5);
    expect(found.units).toBeGreaterThan(3);
    expect(found.wrong).toBe(0);
  });

  it('has them on the ground, where the simulation has them', () => {
    expect(found.broken).toBe(0);
    expect(found.away).toBe(0);
  });

  it('leaves nothing behind', () => {
    expect(crowd.actors.size).toBe(0);
    expect(there).toEqual({ shades: 0, baskets: 0, units: 0 });
    crowd.dispose();
    expect(view.world.children).toHaveLength(0);
    expect(view.passes.size).toBe(0);
  });
});
