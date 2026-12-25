/** A car with its picture, without a graphics card: everything but the last step to the screen. */
import '../../src/world/render/still.ts';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry, Object3D } from 'three';
import { cars } from '../../src/content/cars/index.ts';
import { signals, STEP, stepCar } from '../../src/sim/index.ts';
import type { Act, CarRun, CarSpec, Game, GameEvent } from '../../src/sim/index.ts';
import { drive } from '../../src/sim/car/driver.ts';
import { machine } from '../../tools/sim/lab.ts';
import type { Batch } from '../../src/world/car/batch.ts';
import { coarser, only, simplifying } from '../../src/world/car/coarse.ts';
import { making } from '../../src/world/car/making.ts';
import { atOnce } from '../../src/world/car/steps.ts';
import type { Steps } from '../../src/world/car/steps.ts';
import { CarView } from '../../src/world/car/view.ts';
import type { CarModels } from '../../src/world/car/view.ts';
import { Book } from '../../src/world/render/book.ts';
import type { Copy } from '../../src/world/render/detail.ts';
import { Materials } from '../../src/world/render/materials.ts';
import { Models } from '../../src/world/render/model.ts';
import type { Mould } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Pack } from '../../src/world/render/pack.ts';
import { QUALITY } from '../../src/world/render/quality.ts';
import { CASTS } from '../../src/world/render/shadows.ts';
import { sharedUniforms } from '../../src/world/render/shared.ts';
import type { Stage } from '../../src/world/render/stage.ts';

await simplifying;
export const spec = cars.cars.keklik as CarSpec;

const read = (name: string) => parsePack(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url)));
export const packs = { body: await read('keklik_body'), bay: await read('keklik_bay'), cabin: await read('keklik_cabin') };
/** Cars made from the same packs share what belongs to their model. These get copies, so they are another model. */
const richer = { body: { ...packs.body }, bay: { ...packs.bay } };

/** What a view needs of the stage. */
export function table(): { stage: Stage; scene: Scene; of: (pack: Pack) => Mould } {
  const book = new Book();
  const materials = new Materials(book, sharedUniforms(book), QUALITY.high);
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1.6, 0.03, 60);
  camera.position.set(0.05, 1.5, -2.95);
  camera.lookAt(0, 0.68, -1.4);
  camera.updateMatrixWorld();
  const join = (object: Object3D) => {
    object.traverse((child) => child.layers.enable(CASTS));
    scene.add(object);
  };
  const stage = { book, materials, scene, camera, quality: 'high', renderer: { domElement: { height: 600 } }, join } as unknown as Stage;
  const models = new Models(materials, book);
  return { stage, scene, of: (pack) => models.of(pack) };
}

export interface Seen {
  view: CarView;
  stage: Stage;
  scene: Scene;
}

/** Copies as the packs of the final models bring them: at most 2 and 6 mm off, each with corners of its own. */
export function copies(geometry: BufferGeometry): Copy[] {
  if ((geometry.index?.count ?? 0) < 450) return [];
  return coarser(geometry, false).slice(-2).map(({ index, error }) => ({ geometry: only(geometry, index), error }));
}

function withCopies(mould: Mould): Mould {
  const levels = mould.levels.bind(mould);
  const known = new Map<string, Copy[]>();
  mould.levels = (node) => {
    const [finest] = levels(node);
    const all = known.get(node.name) ?? (finest === undefined ? [] : [finest, ...copies(finest.geometry)]);
    known.set(node.name, all);
    return all;
  };
  return mould;
}

/**
 * `without` leaves nodes out of the models, as if nobody had made them yet. `rich` gives every part
 * the coarser copies that the final models will have. `wears`: the dress of its owner.
 * `inside`: with everything one sees when one gets in. `batches`: what the view draws with, and what
 * nobody but a test ever asks for.
 */
export function look(without: readonly string[] = [], rich = false, wears: readonly string[] = [], inside = false): Seen & { batches: readonly Batch[] } {
  return atOnce(lookInSteps(without, rich, wears, inside));
}

/** The same, for whoever wants to do something else in between. */
export function* lookInSteps(without: readonly string[] = [], rich = false, wears: readonly string[] = [], inside = false): Steps<Seen & { batches: readonly Batch[] }> {
  const { stage, scene, of } = table();
  const less = (pack: Pack): Pack => (without.length === 0 ? pack : { ...pack, nodes: pack.nodes.map((node) => (without.includes(node.name) ? { ...node, name: `no ${node.name}` } : node)) });
  const { body: ofBody, bay: ofBay } = rich ? richer : packs;
  const [body, bay] = [of(less(ofBody)), of(less(ofBay))];
  const models: CarModels = { ...(rich ? { body: withCopies(body), bay: withCopies(bay) } : { body, bay }), ...(inside && { cabin: of(less(packs.cabin)) }) };
  const all = yield* making(stage, spec, models, wears);
  const view = new CarView(stage, spec, models, { wears }, all);
  view.open('bonnet', 1, true);
  return { view, stage, scene, batches: all.made.batches };
}

/** One frame, as the game does it: the machine, the picture, and what three.js does before it draws. */
export function frame({ view, scene }: Seen, run: CarRun, dt = 1 / 60): void {
  for (let i = 0; i < Math.round(dt / STEP); i++) {
    drive(run, STEP);
    stepCar(run, STEP);
  }
  view.update(run.car, signals(run), dt);
  scene.updateMatrixWorld(false);
}

/** Where everything on the car is, as numbers to compare. What isn't drawn isn't there. */
export function picture({ view, scene }: Seen): Map<string, readonly number[]> {
  scene.updateMatrixWorld(false);
  const all = new Map<string, readonly number[]>();
  const walk = (object: Object3D) => {
    if (!object.visible) return;
    if (/^(slot|bolt):/.test(object.name) && view.sees(object.name.slice(5))) all.set(object.name, [...object.matrixWorld.elements]);
    for (const child of object.children) walk(child);
  };
  walk(view.root);
  return all;
}

/** Hands that also move what one sees: off goes to the floor, on goes home. */
export function hands(game: Game, { view, scene }: Seen): { heard: GameEvent[]; follow(): void } {
  const heard: GameEvent[] = [];
  const drain = game.drain.bind(game);
  game.drain = () => {
    const events = drain();
    heard.push(...events);
    return events;
  };
  return {
    heard,
    follow: () => {
      game.drain();
      for (const event of heard.splice(0)) {
        if (event.type === 'part.off' && view.part(event.slot) !== null) {
          const part = view.take(event.slot);
          scene.add(part);
          part.position.set(1, 0, -3);
        } else if (event.type === 'part.on' && view.part(event.slot) !== null) view.put(event.slot, view.part(event.slot) as Object3D);
        if ('car' in event) view.react(event);
      }
    },
  };
}

/** Does one act and lets the picture live on for a while, with the engine off. */
export function act(game: Game, seen: Seen, one: Act, after: { follow(): void }, seconds = 3.5): void {
  game.dispatch({ ...one, car: 'car', by: 'me' });
  after.follow();
  const run = machine(game);
  for (let t = 0; t < seconds; t += 1 / 30) seen.view.update(run.car, signals(run), 1 / 30);
}

/** The biggest step between two pictures, and whose it is. */
export function apart(a: Map<string, readonly number[]>, b: Map<string, readonly number[]>): { most: number; who: string } {
  let [most, who] = [0, ''];
  for (const name of new Set([...a.keys(), ...b.keys()])) {
    const [one, other] = [a.get(name), b.get(name)];
    if (one === undefined || other === undefined) return { most: Infinity, who: `${name} is only in ${one === undefined ? 'the second' : 'the first'}` };
    one.forEach((x, i) => {
      const step = Math.abs(x - (other[i] as number));
      if (step > most) [most, who] = [step, name];
    });
  }
  return { most, who };
}

/** Everything about the vertices that can change: shape, dirt, colour. One list for each mesh. */
export function paint({ scene }: Seen): Map<string, readonly number[]> {
  const all = new Map<string, readonly number[]>();
  scene.traverse((object) => {
    const { geometry } = object as unknown as { geometry?: { attributes: Record<string, BufferAttribute> } };
    if (geometry === undefined || !/ set( soft)?$/.test(object.name)) return;
    for (const name of ['position', 'mat', 'mask']) all.set(`${object.name} ${name}`, [...(geometry.attributes[name] as BufferAttribute).array]);
  });
  return all;
}

export const worldOf = (object: Object3D | null): Vector3 => {
  if (object === null) throw new Error('There is no such part in the models');
  return object.getWorldPosition(new Vector3());
};
