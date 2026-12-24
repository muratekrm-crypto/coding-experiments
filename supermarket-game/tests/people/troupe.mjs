/** People in Node: the pack, a scene of src/render/people/scenes.ts or a simulation, and what is drawn of them, as numbers. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { Actor } from '../../src/render/people/actor';
import { loosenBelongings } from '../../src/render/people/belongings';
import { createCast, loosenEyes } from '../../src/render/people/cast';
import { createKit } from '../../src/render/people/kit';
import { createScene } from '../../src/render/people/scenes';
import { counterAt, thingAt } from '../../src/render/people/things';
import { materials } from '../../src/data/index';
import { readPack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

export const pack = readPack(readFileSync(join(ROOT, 'public/packs/people.wasm')));
loosenEyes(pack, [materials.get('eye').number, materials.get('paper').number]);
loosenBelongings(pack);
export const cast = createCast(pack);
export const kit = createKit(cast);
export const FPS = 60;

const { joints, at } = cast.rig;
/** Points under heel and ball of the foot in the rest pose, with the joints they hang on. */
const soles = Object.fromEntries(['l', 'r'].map((side) => {
  const [foot, ball] = [`foot_${side}`, `ball_${side}`].map((name) => joints.indexOf(name));
  return [side, [[foot, new Vector3(...at[foot]).add(new Vector3(0, 0.004 - at[foot][1], -0.052))], [ball, new Vector3(...at[ball]).setY(0)]]];
}));

/** A scene that plays: `advance` moves it on and calls `see(actor, matrices, id)` for everybody in every picture. */
export function rehearse(name, options = {}, { fps = FPS } = {}) {
  const scene = createScene(name, options);
  return perform({ bodies: () => [...scene.bodies.values()], plans: () => ({}), next: (tick) => scene.lead(tick), thingAt: () => null, counterAt: () => null, scene }, fps);
}

/** The same for a simulation: `sim.tick()` is called ten times a second. */
export function follow(sim, { fps = FPS } = {}) {
  return perform({ bodies: () => Object.values(sim.state.bodies), plans: () => sim.state.walking.walks, next: () => sim.tick(), thingAt: (point) => thingAt(sim.state.shop, point), counterAt: (point) => counterAt(sim.state, point), scene: null }, fps);
}

function perform({ bodies, plans, next: lead, thingAt: find, counterAt: stands, scene }, fps) {
  const actors = new Map();
  const matrices = new Float32Array(kit.puppet.rows * 12);
  let [tick, rest] = [0, 0];
  const around = { tick: 0, others: [], slotAt: () => null, gazeOf: () => null, thingAt: find, counterAt: stands };
  const next = () => {
    tick++;
    lead(tick);
    around.tick = tick;
    around.others = bodies().map(({ id, x, z, eye, gait }) => ({ id, x, z, eye, squeezes: gait === 'squeeze' }));
    for (const body of bodies()) {
      const actor = actors.get(body.id);
      if (actor) actor.tick(tick, body, plans()[body.id] ?? null, around);
      else {
        const made = new Actor(kit, () => 0, body.look in cast.people ? body.look : 'halloran', body, 1);
        made.reset(tick, body);
        actors.set(body.id, made);
      }
    }
    for (const id of actors.keys()) if (!around.others.some((one) => one.id === id)) actors.delete(id);
  };
  next();
  return {
    scene, actors, matrices,
    get tick() {
      return tick;
    },
    /** The world goes on and nobody looks. */
    skip(ticks) {
      for (let k = 0; k < ticks; k++) next();
    },
    advance(seconds, see) {
      for (let k = Math.round(seconds * fps); k > 0; k--) {
        rest += 1 / fps;
        while (rest > 0.1 - 1e-9) {
          rest = Math.max(0, rest - 0.1);
          next();
        }
        for (const [id, actor] of actors) {
          actor.move(tick, rest / 0.1);
          actor.pose(matrices, 0);
          see?.(actor, matrices, id);
        }
      }
    },
  };
}

/** Where a point of the rest pose is now, in the room. */
export function placeOf({ place }, matrices, joint, point) {
  return point.clone().applyMatrix4(new Matrix4().set(...matrices.subarray(joint * 12, joint * 12 + 12), 0, 0, 0, 1)).applyMatrix4(place);
}

/** Watches one body: how far the point that carries a foot wanders while the foot stands, and how deep or high it is. */
export function watchFeet() {
  const now = new Map();
  const found = { drift: 0, deepest: 0, highest: 0, steps: 0 };
  return {
    found,
    see(actor, matrices) {
      for (const side of ['l', 'r']) {
        const key = `${actor.manner.seed} ${side}`;
        const foot = actor.feet[side];
        if (foot.isUp || foot.swings) {
          if (now.has(key)) found.steps++;
          now.delete(key);
          continue;
        }
        const points = soles[side].map(([joint, point]) => placeOf(actor, matrices, joint, point));
        const lowest = Math.min(points[0].y, points[1].y);
        found.deepest = Math.min(found.deepest, lowest);
        found.highest = Math.max(found.highest, lowest);
        const known = now.get(key) ?? now.set(key, [null, null]).get(key);
        points.forEach((point, k) => {
          // Heel and ball both carry while the foot is flat; whichever is up may move.
          if (point.y > lowest + 0.004) known[k] = null;
          else if (!known[k]) known[k] = point;
          else found.drift = Math.max(found.drift, Math.hypot(point.x - known[k].x, point.z - known[k].z));
        });
      }
    },
  };
}
