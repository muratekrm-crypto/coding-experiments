/**
 * What lies about in here and would do, if somebody thought of it: a roll of tape by the vice, an inner tube on the
 * oil drum, soap by the basin. Each is where whoever used it last has left it, and nobody says what it is good for.
 * Whoever takes one along finds it on the cloth beside the engine, until it is used up or the car has gone.
 *
 * And every car keeps what has ever been put on it, turn by turn, for as long as there is this game.
 */
import { Euler, Mesh, Vector3 } from 'three';
import type { Act, Arm } from '../../../hands/elsewhere.ts';
import { PINCH, STRAP } from '../../../hands/holds.ts';
import { Model } from '../../../hands/model.ts';
import { Patching } from '../../../hands/patch/patching.ts';
import { STUFFS } from '../../../hands/patch/stuffs.ts';
import type { CarId, MaterialId } from '../../../sim/index.ts';
import type { Dock } from '../../camera/docks.ts';
import type { Player } from '../../camera/player.ts';
import { Patches } from '../../car/patches.ts';
import type { KeptPatches } from '../../car/patches.ts';
import type { CarView } from '../../car/view.ts';
import { boxOf } from '../../shop/things.ts';
import type { Shop } from '../shop.ts';
import type { Car } from './cars.ts';
import type { Part } from './parts.ts';

/** Where it lies, and by how many degrees it is turned. In metres, like docs/shop.md. */
type Rests = readonly [x: number, y: number, z: number, turn: number];

/** Where each was used last, or where somebody eats. Whoever stands at the nose of a car and looks round sees five of them. */
export const LIES: Readonly<Record<MaterialId, Rests>> = {
  // The bench: beside the vice, among the tools, and where the sandwiches come out of their foil.
  tape: [2.4, 0.855, -1.98, 24],
  wire: [2.36, 0.855, -2.5, -12],
  tie: [2.57, 0.867, -0.75, 71],
  foil: [2.5, 0.862, -3.42, 6],
  // On the drum the inner tube of the tyre that nobody has fetched, and that jar.
  tube: [2.44, 0.851, 1.94, -34],
  honey: [2.63, 0.85, 1.81, 40],
  putty: [2.8, 1.351, 2.12, 83],
  tin: [2.4, 1.236, -5.49, 14],
  egg: [2.8, 1.236, -5.76, 0],
  // Somebody has their table there and chews.
  gum: [2.6, 0.471, 0.76, -52],
  soap: [2.585, 0.83, -4.6, 88],
  // On the boxes under the stairs.
  card: [-2.31, 0.57, -4.24, 12],
  rope: [-2.35, 0.921, -4.62, -8],
  tights: [1.94, 0.751, -7.02, -17],
};

/** Seconds: the fingers close, and the arm is out of the picture with it. */
const [CLOSES, AWAY] = [0.14, 0.34];
/** Metres from which nobody waits for a hand any more, and seconds after which they don't either. */
const [THERE, LATE] = [0.03, 1.1];
/** Metres from one's eyes to what one is about to take, and how little one bends down for it where there is no room. */
const [BENT, HARDLY] = [0.64, 0.05];
/** The shoulder comes along a little. */
const SHOULDER = [0.2, -0.22, 0.26] as const;
/** Degrees: further out than usual, for what is on a table has a table round it. */
const ELBOW = -15;
/** Where it goes to: under one's own chin. */
const TAKEN = new Vector3(0.12, -0.55, -0.25);
const UP = new Vector3(0, 1, 0);

/** Whoever reaches for something bends down to it, the way they look at it already. `null` where a head has no room to move. */
function bends(player: Player, name: string, to: Vector3): Dock | null {
  const { rig, docks } = player;
  const way = to.clone().sub(rig.eye);
  const far = Math.max(HARDLY, way.length() - BENT);
  way.normalize();
  for (const by of [far, HARDLY]) {
    const at = rig.eye.clone().addScaledVector(way, by);
    const dock: Dock = { id: `takes ${name}`, at: at.toArray(), to: to.toArray(), fov: rig.fov, limits: { yaw: 0, pitch: 0 }, settle: 0 };
    player.docks = [...docks, dock];
    if (player.goTo(dock.id)) return dock;
  }
  return null;
}

/** Somebody reaches for it, and takes it along. */
class Fetching implements Act {
  readonly side = 'right';
  readonly stand: Dock;
  readonly stuff: MaterialId;
  readonly #shop: Shop;
  readonly #mesh: Mesh;
  readonly #high: number;
  #time = 0;
  #has: { t: number; from: Vector3 } | null = null;
  /** It is out of the picture. */
  done = false;

  constructor(shop: Shop, stuff: MaterialId, mesh: Mesh, stand: Dock) {
    [this.#shop, this.stuff, this.#mesh, this.stand] = [shop, stuff, mesh, stand];
    this.#high = mesh.geometry.boundingBox!.max.y;
  }

  /** Between somebody's fingers. Whoever walks off now takes it along. */
  get has(): boolean {
    return this.#has !== null;
  }

  step(dt: number, arm: Arm): boolean {
    // Before its first step nobody knows how far that hand has to go.
    const waits = this.#time === 0 || (arm.left > THERE && this.#time < LATE);
    this.#time += dt;
    const { player: { rig }, foley } = this.#shop;
    const at = this.#mesh.position.clone().addScaledVector(UP, this.#high * 0.7);
    const right = new Vector3(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
    const ahead = new Vector3(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw));
    const back = UP.clone().addScaledVector(ahead, -0.35).normalize();
    if (this.#has === null) {
      arm.puts({ where: 'fetches', at, part: PINCH, back, hold: STRAP, closed: 0.1, shoulder: SHOULDER, elbow: ELBOW });
      if (waits) return true;
      this.#has = { t: 0, from: at };
      foley.cloth(0.2, at.toArray());
    }
    this.#has.t += dt;
    const share = Math.min(1, Math.max(0, (this.#has.t - CLOSES) / AWAY)) ** 2;
    const to = rig.eye.clone().addScaledVector(right, TAKEN.x).addScaledVector(UP, TAKEN.y).addScaledVector(ahead, -TAKEN.z);
    const now = this.#has.from.clone().lerp(to, share);
    this.#mesh.position.copy(now).addScaledVector(UP, -this.#high * 0.7);
    this.#mesh.updateMatrix();
    const [aside, high, forward] = SHOULDER;
    arm.puts({ where: 'fetches', at: now, part: PINCH, back, hold: STRAP, closed: 1, shoulder: [aside, high - 0.1 * share, forward * (1 - 0.6 * share)], elbow: ELBOW });
    this.done = share === 1;
    return !this.done;
  }
}

/** What a save knows of all this. */
interface Kept {
  readonly cars: Readonly<Record<CarId, KeptPatches>>;
  readonly cloth: readonly MaterialId[];
  /** On which day the last one was used up. Somebody buys another one, sooner or later. */
  readonly used: Readonly<Record<MaterialId, number>>;
}

export async function patches(shop: Shop): Promise<Part> {
  const { stage, things, cars, player, models } = shop;
  const pack = new Model((await models.load('materials')).pack);
  const { verbs, parts, senses } = shop.hands;
  const on = new Map<CarId, { readonly view: CarView; readonly patches: Patches }>();
  const kept = new Map<CarId, KeptPatches>();
  const used = new Map<MaterialId, number>();
  const of = (id: CarId | null): Patches | null => (id === null ? null : on.get(id)?.patches ?? null);
  /** Laid down again as soon as there is a car to lay it on. */
  let cloth: readonly MaterialId[] = [];
  /** Whom the hands know. */
  let at: Car | null = null;

  const patching = new Patching({
    verbs, stage, pack, parts, head: senses.head, patches: () => of(shop.hands.on?.id ?? null),
    used: (stuff) => { used.set(stuff, shop.game.state.clock.day); },
  });

  const meshes = new Map<MaterialId, Mesh>();
  let fetching: Fetching | null = null;
  const home = (stuff: MaterialId): void => {
    const [x, y, z, turn] = LIES[stuff]!;
    const mesh = meshes.get(stuff)!;
    mesh.position.set(x, y, z);
    mesh.quaternion.setFromEuler(new Euler(0, (turn * Math.PI) / 180, 0));
    mesh.updateMatrix();
    mesh.updateMatrixWorld(true);
  };
  for (const stuff of Object.keys(LIES)) {
    const geometry = pack.geometry(`take:${stuff}`);
    geometry.computeBoundingBox();
    const mesh = new Mesh(geometry, stage.materials.set());
    mesh.name = `lies about: ${stuff}`;
    mesh.matrixAutoUpdate = false;
    meshes.set(stuff, mesh);
    stage.join(mesh);
    stage.scene.add(mesh);
    home(stuff);
    things.add({
      name: `take_${stuff}`, box: boxOf(mesh),
      // Without a car there is nobody to do it to.
      ready: () => mesh.visible && fetching === null && shop.hands.on !== null && player.rig.dock === null,
      use: () => {
        const dock = bends(player, stuff, mesh.position);
        if (dock === null) takes(stuff);
        else verbs.elsewhere.start(fetching = new Fetching(shop, stuff, mesh, dock));
      },
    });
  }
  const takes = (stuff: MaterialId): void => {
    patching.lay(stuff);
    shop.done();
  };
  /** It has been taken, or somebody has thought better of it. */
  const fetches = (): void => {
    if (fetching === null) return;
    const { stand, stuff, has, done } = fetching;
    const goes = player.rig.dock !== stand;
    if (!goes && !done) return;
    fetching = null;
    if (has) takes(stuff);
    else home(stuff);
    if (!goes) player.leave();
  };

  const leaves = (id: CarId): void => {
    const known = on.get(id);
    if (known === undefined) return;
    kept.set(id, known.patches.keep());
    known.patches.dispose();
    on.delete(id);
  };
  const comes = ({ id, view }: Car): Patches => {
    const known = on.get(id);
    if (known?.view === view) return known.patches;
    leaves(id);
    const own = new Patches(stage, view, shop.game.content.cars[shop.game.state.cars[id]!.model]!, id);
    own.stand(kept.get(id));
    on.set(id, { view, patches: own });
    return own;
  };

  return {
    hear(event) {
      if (!('car' in event)) return;
      of(event.car)?.react(event);
      if (event.car === shop.hands.on?.id) patching.hear(event);
    },
    step(dt) {
      const here = new Set(cars.all.map(({ id }) => id));
      for (const id of [...on.keys()]) if (!here.has(id)) leaves(id);
      for (const car of cars.all) comes(car).show(shop.game.state.cars[car.id]!, car.signals, dt);
      fetches();
      if (shop.hands.on !== at) {
        at = shop.hands.on;
        for (const stuff of at === null ? [] : cloth) patching.lay(stuff);
        if (at !== null) cloth = [];
      }
      const { clock: { day } } = shop.game.state;
      const fetched = new Set(patching.fetched);
      for (const [stuff, mesh] of meshes) {
        if (used.has(stuff) && used.get(stuff)! < day) used.delete(stuff);
        const shows = !fetched.has(stuff) && !used.has(stuff);
        // Nobody sees how it gets back: it was on the cloth, and now it isn't any more.
        if (shows && !mesh.visible) home(stuff);
        mesh.visible = shows;
      }
    },
    keep: (): Kept => ({
      cars: { ...Object.fromEntries(kept), ...Object.fromEntries([...on].map(([id, { patches: own }]) => [id, own.keep()])) },
      cloth: patching.fetched.length > 0 ? patching.fetched : cloth, used: Object.fromEntries(used),
    }),
    stand(from) {
      const { cars: all = {}, cloth: lay = [], used: gone = {} } = (from ?? {}) as Partial<Kept>;
      for (const { patches: own } of on.values()) own.dispose();
      for (const map of [on, kept, used]) map.clear();
      for (const [id, one] of Object.entries(all)) kept.set(id, one);
      for (const [stuff, day] of Object.entries(gone)) used.set(stuff, day);
      patching.clear();
      if (fetching !== null) home(fetching.stuff);
      fetching = null;
      cloth = lay.filter((stuff) => STUFFS[stuff] !== undefined);
      at = null;
    },
  };
}

