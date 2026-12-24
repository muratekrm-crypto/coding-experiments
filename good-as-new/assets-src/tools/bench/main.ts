/**
 * Every tool and every patch in the look of the game: in the hand it was made for, or on the floor.
 *
 *     node tools/shot.mjs --page assets-src/tools/bench/index.html --cam hammer,rod,rod.side --sheet
 *     node tools/shot.mjs --page assets-src/tools/bench/index.html --cam floor --light evening
 *     node tools/shot.mjs --page assets-src/tools/bench/index.html --cam patches.on
 *
 * Cameras: a thing by its name, from the player's eye with the hands of 1.08 closed round it; `.side` from
 * beside it; `piece_<material>` works too. `floor` is the whole pack of tools, `patches.take`, `.piece` and
 * `.on` the shelf, what is torn off it and what became of it, `patches.on.2` the second four of them. Lights are those of the corner.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { Loop } from '../../../src/app/loop.ts';
import { LIGHT_NAMES, buildCorner } from '../../../src/bench/corner.ts';
import type { LightName } from '../../../src/bench/corner.ts';
import { SHOWN } from '../../../src/bench/grips/shown.ts';
import { LOOK, outwards, seen, shoulderOf, turnedTo } from '../../../src/bench/grips/try.ts';
import { armPose, reachBare } from '../../../src/hands/arm.ts';
import { EYE, RIGHT, AHEAD } from '../../../src/hands/bay.ts';
import { Around, closeRound } from '../../../src/hands/closing.ts';
import { GRIPS } from '../../../src/hands/grips.ts';
import type { GripName } from '../../../src/hands/grips.ts';
import { LivingHand } from '../../../src/hands/living.ts';
import { loadModel } from '../../../src/hands/model.ts';
import type { Model as Plain } from '../../../src/hands/model.ts';
import { installTestApi, provide, testing, whenReady } from '../../../src/test/api.ts';
import type { FreeCam } from '../../../src/test/api.ts';
import { counters } from '../../../src/test/three.ts';
import type { Model } from '../../../src/world/render/model.ts';
import { Stage } from '../../../src/world/render/stage.ts';

const PACKS = ['tools', 'materials'] as const;
/** Just above the free floor in front of the car, which slopes to its drain, and the way from the middle of a palm to the wrist. */
const FLOOR = new Vector3(0, 0.012, -4.3);
const PALM = new Vector3(0, -0.03, -0.075);

interface Shelf { readonly plain: Plain; readonly model: Model }

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const [corner, hands] = await Promise.all([buildCorner(stage), loadModel('/assets/packs/hands.wasm'), stage.load()]);
  corner.run(0.4, 0);
  const shelves: Shelf[] = await Promise.all(PACKS.map(async (name) => {
    const [plain, mould] = await Promise.all([loadModel(`/assets/packs/${name}.wasm`), corner.models.load(name)]);
    const model = mould.make();
    model.visible = false;
    stage.join(model);
    return { plain, model };
  }));
  const hand = new LivingHand(hands, 'r', stage.materials.set());
  stage.join(hand.mesh);

  const tops = shelves.map(({ plain }) => plain.pack.nodes.filter(({ parent }) => parent < 0).map(({ name }) => name));
  const home = new Map<Object3D, Matrix4>();
  shelves.forEach(({ model }, i) => tops[i]!.forEach((name) => {
    const object = model.find(name);
    object.updateMatrix();
    home.set(object, object.matrix.clone());
  }));
  let still = () => {};
  const gaps: Record<string, Record<string, number>> = {};

  const only = (shelf: Shelf, wanted: (name: string) => boolean) => {
    for (const { model } of shelves) model.visible = model === shelf.model;
    tops[shelves.indexOf(shelf)]!.forEach((name) => {
      const object = shelf.model.find(name);
      object.visible = wanted(name);
      home.get(object)!.decompose(object.position, object.quaternion, object.scale);
    });
    shelf.model.position.copy(FLOOR);
  };

  /** The row of a kind, or its first, second, third or fourth handful from close up. */
  const patches = (kind: string, handful: string | undefined) => {
    const row = tops[1]!.filter((name) => name.startsWith(kind === 'take' ? 'take:' : kind === '' ? '' : `${kind}_`));
    const some = handful === undefined ? row : row.slice(Number(handful) * 4 - 4, Number(handful) * 4);
    return (name: string) => some.includes(name);
  };

  const lying = (shelf: Shelf, wanted: (name: string) => boolean): FreeCam => {
    hand.mesh.visible = false;
    only(shelf, wanted);
    const at = tops[shelves.indexOf(shelf)]!.filter(wanted).map((name) => shelf.model.find(name).position);
    const [low, high] = [new Vector3(Infinity, 0, Infinity), new Vector3(-Infinity, 0, -Infinity)];
    for (const p of at) [low.min(p), high.max(p)];
    const middle = low.clone().add(high).multiplyScalar(0.5).add(FLOOR);
    const wide = Math.max((high.x - low.x) * 0.62, high.z - low.z) + (at.length > 4 ? 0.25 : 0.05);
    // The pack looks towards +z, so does whoever looks at it.
    return { p: [middle.x, wide * 1.25, middle.z + wide * 0.95], t: [middle.x, 0, middle.z], fov: 40 };
  };

  const inHand = (name: string, beside: boolean): FreeCam => {
    const [shelf, node] = shelves.flatMap((one, i) => [`take:${name}`, name].filter((each) => tops[i]!.includes(each)).map((each) => [one, each] as const))[0]
      ?? (() => { throw new Error(`There is no "${name}", only ${tops.flat().join(', ')}`); })();
    only(shelf, (each) => each === node);
    const { plain, model } = shelf;
    const gripNode = plain.node(`grip:${name}`);
    const how = plain.props(`grip:${name}`).hold as GripName;
    const [grip, { at, fingers, back }] = [GRIPS[how], SHOWN[how]];
    const thing = plain.node(node);
    const handle = thing.matrixWorld.clone().invert().multiply(gripNode.matrixWorld);
    const names = plain.below(node);
    const around = new Around((['set', 'glass'] as const).flatMap((draw) => plain.parts(names, thing, draw)));
    const closed = grip.round.length + grip.tips.length === 0 ? null : closeRound(hand.fingers, hand.pads, around, hand.seat(grip).invert().premultiply(handle), grip);
    if (closed !== null) gaps[name] = Object.fromEntries(Object.entries(closed.gaps).map(([finger, gap]) => [finger, Math.round(gap * 1e4) / 10]));
    hand.mesh.visible = true;
    hand.hold(grip, closed);
    hand.closed = 1;
    hand.settle();
    const middle = new Vector3(...EYE.at).add(seen(at));
    const turned = turnedTo(seen(fingers), seen(back));
    const wrist = middle.clone().sub(PALM.clone().applyQuaternion(turned));
    const pose = armPose();
    reachBare(wrist, turned, shoulderOf('r'), outwards('r'), pose);
    still = () => hand.place(pose, LOOK);
    still();
    const lies = new Matrix4().compose(wrist, turned, new Vector3(1, 1, 1)).multiply(hand.seat()).multiply(handle.clone().invert());
    model.position.set(0, 0, 0);
    const object = model.find(node);
    lies.decompose(object.position, object.quaternion as Quaternion, object.scale);
    if (!beside) return { p: EYE.at, t: EYE.to, fov: EYE.fov };
    const from = middle.clone().addScaledVector(RIGHT, -0.36).addScaledVector(AHEAD, -0.12).add(new Vector3(0, 0.10, 0));
    return { p: from.toArray(), t: middle.toArray(), fov: 36 };
  };

  let shown = 'hammer';
  const cam = (where: string | FreeCam) => {
    let eye: FreeCam;
    if (typeof where === 'string') {
      shown = where;
      const [first, second, third] = where.split('.') as [string, string | undefined, string | undefined];
      if (first === 'floor') eye = lying(shelves[0]!, () => true);
      else if (first === 'patches') eye = lying(shelves[1]!, patches(second ?? '', third));
      else eye = inHand(first, second === 'side');
      if (first !== 'floor' && first !== 'patches') stage.lens.focus = 0.55;
    } else eye = where;
    corner.cam(eye);
    stage.lens.lean = 0.5;
    stage.blink();
  };
  const light = (name: string) => {
    if (!(LIGHT_NAMES as readonly string[]).includes(name)) throw new Error(`There is no light "${name}", only ${LIGHT_NAMES.join(', ')}`);
    corner.light(name as LightName);
  };
  light('morning');
  cam(shown);

  loop.on('sim', (dt) => {
    if (!hand.mesh.visible) return;
    hand.step(dt);
    still();
  });
  loop.on('view', () => {
    corner.update();
    for (const { model } of shelves) if (model.visible) model.refine(stage.camera, stage.renderer.domElement.height, stage.quality);
  });
  loop.on('render', (dt) => stage.draw(dt));
  provide({ state: () => ({ shown, gaps }), look: counters(stage.renderer, loop), cam, light, send: () => [] });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('The bench of the tools has lost its canvas');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the tools');
loop.start();
