/** The hands of the player in Node: the real game, the real skeleton from the pack, and no graphics card. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PerspectiveCamera, Scene } from 'three';
import { createFeet } from '../../src/render/feet.ts';
import { createHands } from '../../src/render/hands/hands.ts';
import { playPlainly } from '../../src/render/hands/plain.ts';
import { createRig } from '../../src/render/hands/rig.ts';
import { readPack } from '../../tools/lib/pack.mjs';
import { startLab } from '../game/lab.ts';
import { materialsFor } from '../render/workshop.ts';

export const pack = readPack(readFileSync(join(import.meta.dirname, '../../public/packs/hands.wasm')));
export const rigOf = () => createRig(pack.meta, pack.blocks.position);

/** `isPlain`: they also do by themselves what the events of the simulation ask for. `others`: modules that come after them. */
export async function openHands({ preset = 'slice', isPlain = false, fov = 58, others = [] } = {}) {
  const eye = new PerspectiveCamera(fov, 16 / 9, 0.05, 160);
  const shown = { right: false, left: false };
  const rig = rigOf();
  const drawn = { write: () => undefined, show: (side, isOn) => void (shown[side] = isOn), triangles: 0 };
  const shade = { on: () => undefined, touch: () => undefined };
  const all = createHands({ rig, eye, drawn, shade });
  const world = new Scene();
  const view = { eye, world, materials: materialsFor(), feet: createFeet(world), hands: all.offer, furniture: { get: () => undefined }, doors: { get: () => undefined } };
  const lab = await startLab(preset, [{
    id: 'hands',
    reset: all.reset,
    event(ctx, event) {
      if (isPlain) playPlainly(seen(ctx), all.offer, event);
    },
    frame(ctx, dt) {
      const { player } = ctx;
      eye.position.copy(player.eye);
      eye.rotation.set(player.pose.pitch, player.pose.heading + Math.PI, 0, 'YXZ');
      eye.updateMatrixWorld();
      all.frame(seen(ctx), dt);
    },
  }, ...others]);
  const seen = (ctx) => Object.assign(Object.create(ctx), { view });
  lab.frame();
  const { offer: hands, limbs, arms } = all;

  return {
    lab, hands, limbs, arms, rig, eye, shown, view,
    /** A point as far away as the eye sees it: to the right, up, ahead. */
    ahead(right, up, far) {
      const { x, y, z } = eye.position.clone().set(right, up, -far).applyMatrix4(eye.matrixWorld);
      return { x, y, z };
    },
  };
}
