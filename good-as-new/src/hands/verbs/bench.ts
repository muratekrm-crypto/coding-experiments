/**
 * The bench of the hands on the car one sees (`CarView`): every bolt its models have, whatever gives under a
 * load, what is hard, and where bolts and parts are put down. The hands move stand-ins; as long as they
 * have a bolt, the one of the car goes where its stand-in is, and otherwise the car shows it by itself.
 */
import { Box3, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { BoltId, BoltSpec, CarSpec, SlotId } from '../../sim/index.ts';
import type { CarModels, CarView } from '../../world/car/view.ts';
import { sparser } from '../../world/fx/sparse.ts';
import type { Mould } from '../../world/render/model.ts';
import type { Stage } from '../../world/render/stage.ts';
import { CLOTH, Mounted, goneIn } from '../bay.ts';
import type { Bench, BoltPart, Grip, Mount, Spot } from '../bay.ts';
import type { Bolt } from '../bolts.ts';
import { DISH_RADIUS } from '../dish.ts';
import type { Side } from '../limb.ts';
import { whereverIStand } from '../stand.ts';
import { DRIVER, FINGERS, LONG, PINCH } from '../spanner.ts';
import { TOWEL, dishShape } from '../things.ts';
import { clothOver, highest } from '../tray.ts';
import { finish, gripFor } from './grip.ts';
import type { Found, Search } from './grip.ts';
import { Layers, above, placesOf } from './metal.ts';
import { STANDS } from './places.ts';
import type { Stand } from './places.ts';

/**
 * What it is done with: the size of a spanner, or another tool by its number (`spanner.ts`). A spark plug sits so
 * deep that only a tube gets there, and an oil filter is turned like a lid.
 */
export function toolFor({ head, size }: BoltSpec): number {
  if (head === 'screw' || (head === 'clip' && size > 0)) return DRIVER;
  if (head === 'hand') return FINGERS;
  if (head === 'clip') return PINCH;
  if (head === 'self') return size === 0 ? FINGERS : size + LONG;
  return size;
}

/** How big it sounds, in millimetres of spanner, where nobody has given it a size. */
const SOUNDS = { screw: 8, clip: 7, hand: 16, self: 30, bolt: 13, nut: 13 } as const;
/** A clip lets go of its hose from here on, and never comes off it. */
const SLACK = 0.08;
/** What is its own bolt comes up by so much, and turns so far, as the car shows it (`rig.ts`, `seats.ts`). */
const OWN = { comes: 0.008, winds: 2.6 / (Math.PI * 2) } as const;
/** Between seat and socket on something with a hexagon of its own. */
const COLLAR = 0.011;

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

  constructor(id: BoltId, size: number, kind: string, mount: Mount, metal: Layers, find: (side: Side) => Search<Found | null>) {
    [this.id, this.size, this.kind, this.mount, this.#metal, this.#find] = [id, size, kind, mount, metal, find];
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

  /** Lines of tool, fist and sleeve in the metal, for the hand that has it easiest. Null as long as nobody has looked. */
  get through(): number | null {
    const known = SIDES.map((side) => this.#found.get(side)).filter((one) => one !== undefined);
    return known.length < SIDES.length ? null : Math.min(...known.map(({ found }) => found?.through ?? Infinity));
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

/** One car, as it stands there. */
export interface CarOf {
  readonly view: CarView;
  readonly models: CarModels;
  readonly spec: CarSpec;
  /** Whether a part is where it belongs. */
  readonly fitted: (slot: SlotId) => boolean;
}

export class CarBench implements Bench {
  /** Those of the car that is there just now, and none if there is none. */
  bolts: readonly BoltPart[] = [];
  readonly #spots = new Map<BoltId, CarSpot>();
  readonly mounts: Readonly<Record<Mount, Mounted>>;
  readonly tris = new Layers();
  readonly dish: Mesh;
  readonly cloth: Mesh;
  /** What goes round while an engine runs, by the name of its node. */
  readonly turning = new Map<string, Object3D>();
  /** Metres somebody leans over to see a point, or null if that is no use. Asked when a hand looks for a way to it. */
  leans: (at: Vector3) => Vector3 | null = () => null;
  readonly #material: Mesh['material'];
  readonly #stage: Stage;
  /** Dish and cloth as fine as they are, and whether simpler copies lie there now. */
  readonly #whole = { dish: dishShape(), cloth: null as BufferGeometry | null };
  #spares = false;
  #view: CarView | null = null;
  #fitted: (slot: SlotId) => boolean = () => true;
  /** What of the car the mounts move. */
  #moved: readonly (readonly [Mounted, Object3D])[] = [];
  /** Bolts the hands have, and the objects of the car that follow them. */
  readonly #taken = new Map<Bolt, Object3D>();
  readonly #root = new Matrix4();
  /** How dish and cloth lie on each kind of car, by the name of the stand. Seen from the car, so it is the same wherever that is. */
  readonly #layings = new WeakMap<CarModels, ReadonlyMap<string, Laying>>();
  #laid: ReadonlyMap<string, Laying> = new Map();

  constructor(stage: Stage) {
    this.mounts = { engine: new Mounted('engine'), radiator: new Mounted('radiator'), body: new Mounted('body') };
    this.#stage = stage;
    this.#material = stage.materials.set();
    this.dish = new Mesh(this.#whole.dish, this.#material);
    this.dish.name = 'dish';
    this.cloth = new Mesh<BufferGeometry>(undefined, this.#material);
    this.cloth.name = 'cloth';
    for (const each of [this.dish, this.cloth]) {
      each.visible = false;
      stage.join(each);
    }
    whereverIStand(() => {
      this.#search = null;
      for (const spot of this.#spots.values()) spot.forget();
    });
  }

  get spots(): ReadonlyMap<BoltId, CarSpot> {
    return this.#spots;
  }

  /** From now on it is this car, where it stands now. Whoever leans in there does so at its front (`standAt`). */
  take({ view, models, spec, fitted }: CarOf): void {
    [this.#view, this.#fitted] = [view, fitted];
    view.root.updateWorldMatrix(true, true);
    this.#root.copy(view.root.matrixWorld);
    this.know(models);
    this.#laid = this.#layings.get(models)!;
    this.tris.take(models, this.#root);
    const engine = view.root.getObjectByName('engine');
    this.#moved = [[this.mounts.engine, engine], [this.mounts.radiator, view.part('radiator')]].filter((pair): pair is [Mounted, Object3D] => pair[1] instanceof Object3D);
    this.bolts = [models.bay, models.body].flatMap((mould) => this.#boltsOf(view, mould, spec));
    for (const { spot } of this.bolts) this.#spots.set(spot.id, spot as CarSpot);
    for (const each of [this.dish, this.cloth]) each.visible = true;
  }

  /** The car goes. Everything the hands have had of it is in its place again, and nothing in here knows it any more. Dish and cloth lay on it, so nobody sees them until the next one is there. */
  leave(): void {
    this.hold([]);
    for (const slot of [...this.#fresh.keys()]) this.forget(slot);
    for (const { hole } of this.bolts) hole.removeFromParent();
    this.bolts = [];
    this.#spots.clear();
    this.#own.clear();
    this.#moved = [];
    this.#search = null;
    for (const mount of Object.values(this.mounts)) mount.still();
    this.tris.clear();
    this.#view = null;
    for (const each of [this.dish, this.cloth]) each.visible = false;
  }

  #boltsOf(view: CarView, mould: Mould, spec: CarSpec): BoltPart[] {
    const material = this.#material;
    const { nodes } = mould.pack;
    const places = placesOf(mould);
    return nodes.flatMap((node, i): BoltPart[] => {
      if (!node.name.startsWith('bolt:')) return [];
      const id = node.name.slice('bolt:'.length);
      const bolt = spec.bolts[id];
      const slot = above(nodes, i, 'slot:');
      const part = slot === null ? null : view.part(slot);
      if (bolt === undefined || slot === null || part === null) return [];
      const { head, size } = bolt;
      // One without a shape of its own is a part that is screwed in itself.
      const own = node.mesh === null;
      if (own && head !== 'self' && head !== 'hand') return [];
      const shape = own ? shapeOf(mould, places, slot, places[i]!) : mould.geometry(node.mesh!).boundingBox!;
      if (shape.isEmpty()) return [];
      const place = head === 'clip' && size > 0 ? screwOf(mould.geometry(node.mesh!), shape, places[i]!) : places[i]!;
      // Where it belongs, on the part it hangs on and wherever that is just now.
      const hole = new Object3D();
      hole.name = `${id} hole`;
      const holder = own ? nodes[nodes.findIndex(({ name }) => name === `slot:${slot}`)]!.parent : nodes.findIndex(({ name }) => name === `slot:${slot}`);
      new Matrix4().multiplyMatrices(places[holder]!.clone().invert(), place).decompose(hole.position, hole.quaternion, new Vector3());
      (own ? part.parent! : part).add(hole);
      const object = new Object3D();
      object.name = id;
      const { min, max } = shape;
      const clip = head === 'clip';
      const [wide, long] = clip ? [0.005, 0] : [(max.x - min.x) / 2, Math.max(0, -min.y)];
      const stands = new Matrix4().multiplyMatrices(this.#root, place);
      const tool = toolFor(bolt);
      const sounds = size >= 8 ? size : SOUNDS[head];
      const sits = tool < LONG ? undefined : tool < DRIVER ? COLLAR : clip ? 0.004 : max.y;
      const [at, out] = [new Vector3(0, sits ?? Math.max(max.y / 2, RING * size + 0.0004), 0).applyMatrix4(stands), new Vector3(0, 1, 0).transformDirection(stands)];
      const mount: Mount = hangsOn(nodes, i, 'engine') ? 'engine' : slot === 'radiator' ? 'radiator' : 'body';
      const spot = new CarSpot(id, sounds, `${head} ${tool}`, mount, this.tris, (side) => gripFor({ at, out, tool, by: this.leans(at) ?? undefined }, side, this.tris));
      const comes = own ? OWN.comes : head === 'nut' ? COMES.nut : Math.min(COMES.most, Math.max(COMES.least, long * COMES.share));
      if (own) this.#own.set(id, { slot, inside: new Matrix4().multiplyMatrices(places[i]!.clone().invert(), placeOf(places, nodes, slot)) });
      return [{
        spot, hole, object, nut: head === 'nut', head: max.y, wide, long, thick: own ? Math.min(wide, 0.007 + 0.3 * (wide - 0.007)) : sounds * 0.00031, comes,
        ...(own ? { winds: OWN.winds } : {}), ...(sits === undefined ? {} : { sits }), ...(clip ? { keeps: SLACK } : {}), ...goneIn(material, hole, stands, wide, long),
      }];
    });
  }
  /** Parts that are their own bolts: which they are, and where they are as seen from their thread. */
  readonly #own = new Map<BoltId, { readonly slot: SlotId; readonly inside: Matrix4 }>();

  /**
   * Finds out where dish and cloth lie on such cars, for every stand. The cloth takes a while to fall over whatever
   * is under it, so that is done once for all cars of a kind: best before the first of them is there.
   */
  know(models: CarModels): void {
    if (this.#layings.has(models)) return;
    const whole = new Layers().take(models, new Matrix4());
    const all = new Map(STANDS.map(({ id, dish: [x, z], cloth: { at: [a, b], turn } }): [string, Laying] => {
      const dish = new Vector3(x, highest(whole, x, z, DISH_RADIUS) + 0.0018, z);
      const [cloth, spin] = [new Vector3(a, 0, b), (turn * Math.PI) / 180];
      return [id, { dish, cloth, spin, shape: clothOver(whole, cloth, spin, CLOTH, TOWEL) }];
    }));
    this.#layings.set(models, all);
  }

  /** Dish and cloth go where whoever stands there puts them, with all that is in them. */
  lay(stand: Stand): void {
    const { dish, cloth, spin, shape } = this.#laid.get(stand.id)!;
    const facing = new Quaternion().setFromRotationMatrix(this.#root);
    this.dish.position.copy(dish).applyMatrix4(this.#root);
    this.cloth.position.copy(cloth).applyMatrix4(this.#root);
    this.cloth.rotation.y = 2 * Math.atan2(facing.y, facing.w) + spin;
    this.#whole.cloth = shape;
    this.#dress();
    for (const each of [this.dish, this.cloth]) each.updateMatrixWorld();
  }

  /** Where there are few triangles to spend, dish and cloth get along with a tenth of theirs. */
  #dress(): void {
    const { dish, cloth } = this.#whole;
    this.#spares = this.#stage.quality === 'low';
    this.dish.geometry = this.#spares ? sparser(dish, SPARES.dish) : dish;
    if (cloth !== null) this.cloth.geometry = this.#spares ? sparser(cloth, SPARES.cloth) : cloth;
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
    const view = this.#view;
    if (view === null) return;
    for (const [bolt, object] of this.#taken) {
      if (bolts.includes(bolt)) continue;
      view.put(this.#name(bolt), object);
      this.#taken.delete(bolt);
      const fresh = this.#fresh.get(this.#name(bolt));
      if (fresh !== undefined) fresh.look.visible = false;
    }
    for (const bolt of bolts) {
      // A clip is loosened where it sits.
      if (bolt.part.keeps !== undefined) continue;
      let object = this.#taken.get(bolt);
      if (object === undefined || object.parent === null) this.#taken.set(bolt, (object = view.take(this.#name(bolt))));
      const { position, quaternion } = bolt.part.object;
      const own = this.#own.get(bolt.spot.id);
      if (own === undefined) {
        object.position.copy(position);
        object.quaternion.copy(quaternion);
      } else new Matrix4().compose(position, quaternion, ONE).multiply(own.inside).decompose(object.position, object.quaternion, new Vector3());
      object.updateMatrixWorld();
      const fresh = own === undefined ? undefined : this.#fresh.get(own.slot);
      if (fresh === undefined) continue;
      fresh.lies ||= bolt.where === 'loose';
      [object.visible, fresh.look.visible] = [!fresh.lies, fresh.lies];
      fresh.look.position.copy(object.position);
      fresh.look.quaternion.copy(object.quaternion);
    }
  }
  /** New ones of parts that are their own bolts, and whether they lie in the dish yet in place of the old ones. */
  readonly #fresh = new Map<SlotId, { readonly look: Mesh; lies: boolean }>();

  /** A new one of a cap or a plug has come out of its box. It takes the place of the old one as soon as that is out. */
  unpack(slot: SlotId, look: Mesh): void {
    this.forget(slot);
    look.visible = false;
    this.cloth.parent!.add(look);
    this.#fresh.set(slot, { look, lies: false });
  }

  /** It is in, or has gone back into its box. */
  forget(slot: SlotId): void {
    this.#fresh.get(slot)?.look.removeFromParent();
    this.#fresh.get(slot)?.look.geometry.dispose();
    this.#fresh.delete(slot);
  }

  /** Slots with a new one that isn't in yet. */
  get unpacked(): Iterable<SlotId> {
    return this.#fresh.keys();
  }

  /** What the car calls the thing that moves. */
  #name({ spot: { id } }: Bolt): string {
    return this.#own.get(id)?.slot ?? id;
  }

  /** The part that is this bolt. */
  ownOf(id: BoltId): SlotId | null {
    return this.#own.get(id)?.slot ?? null;
  }

  /** After the car has moved by itself (`view.update`): what the hands do to it comes on top. */
  show(): void {
    if (this.#spares !== (this.#stage.quality === 'low')) this.#dress();
    for (const [{ object: { position, quaternion } }, node] of this.#moved) {
      // It swings for a long time after nobody sees it any more, and has the whole engine on it.
      if (position.lengthSq() < STILL ** 2) continue;
      node.position.add(position);
      node.quaternion.premultiply(quaternion);
      node.updateMatrixWorld(true);
    }
  }
}

const ONE = new Vector3(1, 1, 1);
/** Metres simpler copies may be off, for the simplest quality. */
const SPARES = { dish: 0.0012, cloth: 0.0016 } as const;
/** Metres nobody sees. */
const STILL = 1e-5;

/** How big a part is with everything on it, as seen from `from`. */
function shapeOf(mould: Mould, places: readonly Matrix4[], slot: SlotId, from: Matrix4): Box3 {
  const box = new Box3();
  const inside = from.clone().invert();
  mould.pack.nodes.forEach((node, i) => {
    if (node.mesh !== null && node.draw !== 'decal' && above(mould.pack.nodes, i, 'slot:') === slot) box.union(mould.geometry(node.mesh).boundingBox!.clone().applyMatrix4(inside.clone().multiply(places[i]!)));
  });
  return box;
}

/** The screw of a hose clip: what stands out furthest from its ring, turned so that one can get at it from above. */
function screwOf(geometry: BufferGeometry, { min, max }: Box3, place: Matrix4): Matrix4 {
  const p = geometry.getAttribute('position');
  const [sum, at] = [new Vector3(), new Vector3()];
  let [far, n] = [0, 0];
  for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i)));
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    if (Math.hypot(at.x, at.z) < far * 0.93) continue;
    sum.add(at);
    n++;
  }
  sum.divideScalar(Math.max(1, n));
  const radial = sum.clone().setY(0).normalize();
  const along = new Vector3(0, 1, 0).cross(radial);
  if (along.clone().transformDirection(place).y < 0) along.negate();
  const half = Math.min(0.012, (max.y - min.y) * 0.8);
  sum.addScaledVector(along, half);
  return place.clone().multiply(new Matrix4().makeBasis(radial, along, radial.clone().cross(along)).setPosition(sum));
}

function placeOf(places: readonly Matrix4[], nodes: Mould['pack']['nodes'], slot: SlotId): Matrix4 {
  return places[nodes.findIndex(({ name }) => name === `slot:${slot}`)]!.clone();
}

function hangsOn(nodes: Mould['pack']['nodes'], at: number, name: string): boolean {
  for (let i = at; i >= 0; i = nodes[i]!.parent) if (nodes[i]!.name === name) return true;
  return false;
}
