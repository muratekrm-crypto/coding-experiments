/** The whole cat in Node: the real rules, the real first person with their hands, the real mind and body, and no graphics card. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { createPetting } from '../../src/game/verbs/cat.ts';
import { createCat } from '../../src/render/cat/module.ts';
import { createFeet } from '../../src/render/feet.ts';
import { socketOf } from '../../src/render/hands/grip.ts';
import { createHands } from '../../src/render/hands/hands.ts';
import { createRig } from '../../src/render/hands/rig.ts';
import { readPack } from '../../tools/lib/pack.mjs';
import { SIZE, startLab } from '../game/lab.ts';
import { materialsFor } from '../render/workshop.ts';

const root = join(import.meta.dirname, '../../public');
const { meta, blocks } = readPack(readFileSync(join(root, 'packs/hands.wasm')));

/** `hour`: what the light says. `seed`: of the cat, for a saved shop has none. */
export async function openStreet({ preset = 'slice', hour = 15, seed = 1 } = {}) {
  const eye = new PerspectiveCamera(58, SIZE.width / SIZE.height, 0.05, 160);
  const world = new Scene();
  /** Every sound that was asked for, with the reason. */
  const heard = [];
  const boards = [];
  const movers = [{ id: 'bag', at: new Vector3(0, -99, 0) }, { id: 'gull 0', at: new Vector3(0, -99, 0) }];
  const picture = {
    id: 'view',
    init(ctx) {
      const materials = materialsFor();
      ctx.view = {
        eye, world, materials, marks: new Set(), feet: createFeet(world), street: { movers }, house: { front: { ink: 'sea' } }, moment: { hour }, hour: { lamps: hour > 19 ? 1 : 0 },
        solids: { add: (name, at) => (boards.push({ name, at }), { paint: () => undefined, remove: () => undefined }) },
        doors: { get: () => undefined }, furniture: { get: () => undefined }, fittings: { switchIn: () => undefined }, camera: { use: () => undefined, now: null },
      };
      ctx.test ??= {};
      ctx.audio = { play: (id, options, why) => void heard.push({ id, why, ...options }), listenFrom: () => undefined };
    },
    frame({ player }) {
      eye.position.copy(player.eye);
      eye.rotation.set(player.pose.pitch, player.pose.heading + Math.PI, 0, 'YXZ');
      eye.updateMatrixWorld();
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    },
  };
  const arms = {};
  const rig = createRig(meta, blocks.position);
  /** Elbow and wrist of each arm in the world, as they are drawn. */
  const fore = {};
  let bones = null;
  const { pose } = rig;
  rig.pose = (next, ...rest) => pose((bones = next), ...rest);
  const all = createHands({
    rig, eye, shade: { on: () => undefined, touch: () => undefined },
    drawn: {
      write(side, _, { matrixWorld }, { depth }) {
        fore[side] = [bones.elbow, bones.wrist].map((at) => new Vector3(side === 'left' ? -at.x : at.x, at.y, at.z).multiplyScalar(depth).applyMatrix4(matrixWorld));
      },
      show: (side, isOn) => void (arms[side] = isOn), triangles: 0,
    },
  });
  const hands = { id: 'hands', init: (ctx) => void (ctx.view.hands = all.offer), reset: all.reset, frame: all.frame };
  const cat = createCat();
  const whole = {
    ...cat,
    async init(ctx) {
      const { fetch } = globalThis;
      globalThis.fetch = async (path) => new Response(readFileSync(join(root, path)));
      await cat.init(ctx).finally(() => void (globalThis.fetch = fetch));
    },
  };
  const lab = await startLab(preset, [picture, whole, hands, createPetting()]);
  if (seed !== 1) lab.app.ctx.newGame({ seed });
  lab.run(0.1);
  /** Has the cat somewhere, and comes only then: it never moves while somebody looks. */
  function visit(spot, [x, z]) {
    lab.place(0, -3, { x: 0, y: 1.5, z: -9 });
    lab.cat.settle({ pose: 'sit', ...spot });
    lab.run(0.1);
    lab.place(x, z, { x: spot.x, y: spot.y + 0.22, z: spot.z });
    lab.run(0.4);
  }
  /** Where the middle of a palm is, in the world. */
  function palm(side) {
    const { wrist, hand, shape, depth } = all.limbs[side];
    const at = socketOf(rig, 'palm', shape, new Vector3()).applyQuaternion(hand).add(wrist).multiplyScalar(depth);
    if (side === 'left') at.x *= -1;
    return at.applyMatrix4(eye.matrixWorld).toArray();
  }
  /** Time that only has to pass: a machine that is not quick. */
  function wait(seconds, each) {
    for (let i = Math.round(seconds * 20); i > 0; i--) {
      lab.frame(1 / 20);
      each?.();
    }
  }
  return Object.assign(lab, { heard, fore, palm, wait, visit, arms, movers, boards, eye, get cat() { return lab.app.ctx.view.cat; } });
}
