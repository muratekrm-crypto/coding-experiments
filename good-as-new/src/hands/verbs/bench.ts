/**
 * The bench of the hands on the car one sees (`CarView`): every bolt its models have, whatever gives under a
 * load, what is hard, and where bolts and parts are put down. The hands move stand-ins; as long as they
 * have a bolt, the one of the car goes where its stand-in is, and otherwise the car shows it by itself.
 */
import { Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { BoltId, BoltSpec, CarSpec, SlotId } from '../../sim/index.ts';
import type { CarModels, CarView } from '../../world/car/view.ts';
import type { Mould } from '../../world/render/model.ts';
import type { Stage } from '../../world/render/stage.ts';
import { CLOTH, Mounted, goneIn } from '../bay.ts';
import type { Bench, BoltPart, Grip, Mount, Spot } from '../bay.ts';
import type { Bolt } from '../bolts.ts';
import { DISH_RADIUS } from '../dish.ts';
import type { Side } from '../limb.ts';
import { whereverIStand } from '../stand.ts';
import { TOWEL, dishShape } from '../things.ts';
import { clothOver, highest } from '../tray.ts';
import { finish, gripFor } from './grip.ts';
import type { Found, Search } from './grip.ts';
import { Layers, above, placesOf } from './metal.ts';
import { STANDS } from './places.ts';
import type { Stand } from './places.ts';

/** Bolts a spanner goes on. Clips, screws and what has a thread of its own are other work. */
export const spanned = ({ head, size }: BoltSpec): boolean => (head === 'bolt' || head === 'nut') && size >= 8;

/** Millimetres of ring for each millimetre of spanner, half of it: how thick the head is that a ring sits on (`bolts.ts`). */
const RING = 0.0066 / 13;
/** Metres a bolt comes up while it goes from tight to loose, as the car shows it (`assembly.ts`). */
const COMES = { nut: 0.009, least: 0.006, most: 0.02, share: 0.85 } as const;
const SIDES: readonly Side[] = ['right', 'left'];

type Grips = { [side in Side]?: Grip };

/** One bolt of the car as the hands know it. */
class CarSpot implements Spot {
  readonly id: BoltId;
  readonly size: number;
  readonly kind: string;
  readonly mount: Mount;
  readonly #find: (side: Side) => Search<Found | null>;
  readonly #found = new Map<Side, { readonly found: Found | null; readonly changes: number }>();
  readonly #metal: Layers;
  #grips: Grips | null = null;
  #changes = -1;

  constructor(id: BoltId, size: number, mount: Mount, metal: Layers, find: (side: Side) => Search<Found | null>) {
    [this.id, this.size, this.mount, this.#metal, this.#find] = [id, size, mount, metal, find];
    this.kind = `spanner ${size}`;
  }

  /** What has room keeps it, whatever comes off around it. The rest is worth another look when something has changed. */
  #stale(side: Side): boolean {
    const known = this.#found.get(side);
    return known === undefined || (known.changes !== this.#metal.changes && (known.found === null || known.found.through > 0));
  }

  get stale(): boolean {
    return SIDES.some((side) => this.#stale(side));
  }

  /** From another place everything is different. */
  forget(): void {
    this.#found.clear();
    this.#grips = null;
  }

  /** Works out what isn't known yet, bit by bit. */
  *look(): Search<void> {
    for (const side of SIDES) {
      if (!this.#stale(side)) continue;
      const { changes } = this.#metal;
      const found = yield* this.#find(side);
      // Something has come off in between, or somebody stands somewhere else.
      if (changes !== this.#metal.changes) return;
      this.#found.set(side, { found, changes });
      this.#grips = null;
    }
  }

  /** The hand that has it much easier gets it. Where both do about as well, either may. */
  get grips(): Grips {
    if (this.#grips !== null && this.#changes === this.#metal.changes) return this.#grips;
    finish(this.look());
    const [right, left] = SIDES.map((side) => this.#found.get(side)?.found ?? null) as [Found | null, Found | null];
    const [r, l] = [right?.cost ?? Infinity, left?.cost ?? Infinity];
    this.#changes = this.#metal.changes;
    return (this.#grips = {
      ...(right !== null && r <= l + EITHER ? { right: right.grip } : {}),
      ...(left !== null && l < r + EITHER ? { left: left.grip } : {}),
    });
  }
}
/** So much worse may the other hand be at it and still do it, before one changes hands. */
const EITHER = 0.35;

interface Laying {
  readonly dish: Vector3;
  readonly cloth: Vector3;
  readonly spin: number;
  readonly shape: BufferGeometry;
}

export interface CarBenchOptions {
  readonly stage: Stage;
  readonly view: CarView;
  readonly models: CarModels;
  readonly spec: CarSpec;
  /** Whether a part is where it belongs. */
  readonly fitted: (slot: SlotId) => boolean;
}

export class CarBench implements Bench {
  readonly bolts: readonly BoltPart[];
  readonly spots: ReadonlyMap<BoltId, CarSpot>;
  readonly mounts: Readonly<Record<Mount, Mounted>>;
  readonly tris: Layers;
  readonly dish: Mesh;
  readonly cloth: Mesh;
  /** What goes round while an engine runs, by the name of its node. */
  readonly turning = new Map<string, Object3D>();
  readonly view: CarView;
  readonly #fitted: (slot: SlotId) => boolean;
  /** What of the car the mounts move. */
  readonly #moved: readonly (readonly [Mounted, Object3D])[];
  /** Bolts the hands have, and the objects of the car that follow them. */
  readonly #taken = new Map<Bolt, Object3D>();
  readonly #root: Matrix4;
  readonly #laid: ReadonlyMap<string, Laying>;

  constructor({ stage, view, models, spec, fitted }: CarBenchOptions) {
    [this.view, this.#fitted] = [view, fitted];
    view.root.updateWorldMatrix(true, true);
    this.#root = view.root.matrixWorld.clone();
    this.tris = new Layers(models, this.#root);
    this.mounts = { engine: new Mounted('engine'), radiator: new Mounted('radiator'), body: new Mounted('body') };
    const engine = view.root.getObjectByName('engine');
    this.#moved = [[this.mounts.engine, engine], [this.mounts.radiator, view.part('radiator')]].filter((pair): pair is [Mounted, Object3D] => pair[1] instanceof Object3D);

    const own = stage.materials.set();
    this.spots = new Map();
    this.bolts = [models.bay, models.body].flatMap((mould) => this.#boltsOf(mould, spec, own));
    for (const { spot } of this.bolts) (this.spots as Map<BoltId, CarSpot>).set(spot.id, spot as CarSpot);

    this.dish = new Mesh(dishShape(), own);
    this.dish.name = 'dish';
    this.cloth = new Mesh<BufferGeometry>(undefined, own);
    this.cloth.name = 'cloth';
    for (const each of [this.dish, this.cloth]) stage.join(each);
    this.#laid = new Map(STANDS.map((stand) => [stand.id, this.#layFor(stand)]));
    this.lay(STANDS[0]!);
    whereverIStand(() => {
      this.#search = null;
      for (const spot of this.spots.values()) spot.forget();
    });
  }

  #boltsOf(mould: Mould, spec: CarSpec, material: Mesh['material']): BoltPart[] {
    const { nodes } = mould.pack;
    const places = placesOf(mould);
    return nodes.flatMap((node, i): BoltPart[] => {
      if (!node.name.startsWith('bolt:') || node.mesh === null) return [];
      const id = node.name.slice('bolt:'.length);
      const bolt = spec.bolts[id];
      const slot = above(nodes, i, 'slot:');
      const part = slot === null ? null : this.view.part(slot);
      if (bolt === undefined || part === null || !spanned(bolt)) return [];
      const geometry = mould.geometry(node.mesh);
      const { min, max } = geometry.boundingBox!;
      // Where it belongs, on the part it hangs on and wherever that is just now.
      const hole = new Object3D();
      hole.name = `${id} hole`;
      new Matrix4().multiplyMatrices(placeOf(places, nodes, slot!).invert(), places[i]!).decompose(hole.position, hole.quaternion, new Vector3());
      part.add(hole);
      const object = new Object3D();
      object.name = id;
      const [wide, long] = [(max.x - min.x) / 2, Math.max(0, -min.y)];
      const stands = new Matrix4().multiplyMatrices(this.#root, places[i]!);
      const [at, out] = [new Vector3(0, Math.max(max.y / 2, RING * bolt.size + 0.0004), 0).applyMatrix4(stands), new Vector3(0, 1, 0).transformDirection(stands)];
      const mount: Mount = hangsOn(nodes, i, 'engine') ? 'engine' : slot === 'radiator' ? 'radiator' : 'body';
      const spot = new CarSpot(id, bolt.size, mount, this.tris, (side) => gripFor({ at, out, size: bolt.size }, side, this.tris));
      const comes = bolt.head === 'nut' ? COMES.nut : Math.min(COMES.most, Math.max(COMES.least, long * COMES.share));
      return [{ spot, hole, object, nut: bolt.head === 'nut', head: max.y, wide, long, thick: bolt.size * 0.00031, comes, ...goneIn(material, hole, stands, wide, long) }];
    });
  }

  /** Where dish and cloth lie for whoever stands there. The cloth takes a while to fall over whatever is under it, so all of them are asked for while the car comes in. */
  #layFor({ dish: [x, z], cloth: { at: [a, b], turn } }: Stand): Laying {
    const down = (along: number, deep: number) => new Vector3(along, 0, deep).applyMatrix4(this.#root).setY(0);
    const dish = down(x, z);
    dish.y = highest(this.tris, dish.x, dish.z, DISH_RADIUS) + 0.0018;
    const facing = new Quaternion().setFromRotationMatrix(this.#root);
    const spin = 2 * Math.atan2(facing.y, facing.w) + (turn * Math.PI) / 180;
    const cloth = down(a, b);
    return { dish, cloth, spin, shape: clothOver(this.tris, cloth, spin, CLOTH, TOWEL) };
  }

  /** Dish and cloth go where whoever stands there puts them, with all that is in them. */
  lay(stand: Stand): void {
    const { dish, cloth, spin, shape } = this.#laid.get(stand.id)!;
    this.dish.position.copy(dish);
    this.cloth.position.copy(cloth);
    this.cloth.rotation.y = spin;
    this.cloth.geometry = shape;
    for (const each of [this.dish, this.cloth]) each.updateMatrixWorld();
  }

  /** Looks for grips for so many milliseconds, those first that somebody may want next. */
  prepare(most: number, wanted: (bolt: BoltPart) => boolean): void {
    const until = performance.now() + most;
    while (performance.now() < until) {
      if (this.#search === null) {
        const next = this.bolts.find((bolt) => (bolt.spot as CarSpot).stale && wanted(bolt));
        if (next === undefined) return;
        this.#search = (next.spot as CarSpot).look();
      }
      if (this.#search.next().done === true) this.#search = null;
    }
  }
  #search: Search<void> | null = null;

  /** Something may have come off or gone on. */
  read(): void {
    this.tris.has(this.#fitted);
  }

  /**
   * Which bolts are in the hands now. The car lets go of these and moves them no more, and has the others
   * back where they belong. Called once a frame, after the hands have moved.
   */
  hold(bolts: readonly Bolt[]): void {
    for (const [bolt, object] of this.#taken) {
      if (bolts.includes(bolt)) continue;
      this.view.put(bolt.spot.id, object);
      this.#taken.delete(bolt);
    }
    for (const bolt of bolts) {
      let object = this.#taken.get(bolt);
      if (object === undefined || object.parent === null) this.#taken.set(bolt, (object = this.view.take(bolt.spot.id)));
      const { position, quaternion } = bolt.part.object;
      object.position.copy(position);
      object.quaternion.copy(quaternion);
      object.updateMatrixWorld();
    }
  }

  /** After the car has moved by itself (`view.update`): what the hands do to it comes on top. */
  show(): void {
    for (const [{ object: { position, quaternion } }, node] of this.#moved) {
      if (position.lengthSq() === 0) continue;
      node.position.add(position);
      node.quaternion.premultiply(quaternion);
      node.updateMatrixWorld(true);
    }
  }
}

function placeOf(places: readonly Matrix4[], nodes: Mould['pack']['nodes'], slot: SlotId): Matrix4 {
  return places[nodes.findIndex(({ name }) => name === `slot:${slot}`)]!.clone();
}

function hangsOn(nodes: Mould['pack']['nodes'], at: number, name: string): boolean {
  for (let i = at; i >= 0; i = nodes[i]!.parent) if (nodes[i]!.name === name) return true;
  return false;
}
