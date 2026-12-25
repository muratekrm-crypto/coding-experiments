/**
 * What people have in their hands, on their heads and in their pockets. Some of it comes with the
 * person's pack (a hat that is held, the same hat worn, a notebook in a pocket), the small rest is
 * made here. A clip only says `take`, `put`, `wear`.
 */
import { Box3, Euler, Matrix3, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { all, ball, block, cut, patch, ring, tube, turned } from '../../corner/shape.ts';
import type { P2, Shape } from '../../corner/shape.ts';
import type { Materials } from '../../render/materials.ts';
import type { Mould, ModelOptions } from '../../render/model.ts';
import type { PackNode } from '../../render/pack.ts';
import type { Side } from '../puppet-rig.ts';
import type { Puppet } from '../puppet.ts';

/** Nodes of a pack that are one thing in different places: in the right hand, on him while he doesn't hold it. What hangs on them (`tea.glass`) belongs to them. */
const SEWN = {
  hat: { held: ['hat.held', 'held.hat'], worn: 'hat.worn' },
  cap: { held: ['cap.held', 'held.cap'], worn: 'cap' },
  notebook: { held: ['notebook.held'], worn: 'notebook' },
  pencil: { held: ['pencil.held'], worn: null },
  chalk: { held: ['chalk.held'], worn: 'chalk' },
  tea: { held: ['tea'], worn: null },
  hanky: { held: ['hanky.held'], worn: 'hanky' },
  bouquet: { held: ['bouquet'], worn: null },
  /** What a veil is once it has come off a head. */
  veil: { held: ['veil.held'], worn: null },
} as const satisfies Readonly<Record<string, Sewn>>;
type Sewn = { readonly held: readonly string[]; readonly worn: string | null };
type SewnName = keyof typeof SEWN;
/** Cloth: it hangs from a hand, whichever way that is turned. */
const HANGS: ReadonlySet<ThingName> = new Set(['hanky', 'veil']);
/** Metres below the hand where most of it is. */
const HEAVY = 0.16;

export const THING_NAMES = ['hat', 'cap', 'notebook', 'pencil', 'chalk', 'tea', 'key', 'seed', 'seeds', 'notes', 'rag', 'part',
  'hanky', 'thermos', 'lid', 'newspaper', 'rod', 'broom', 'tray', 'spanner', 'wire', 'watch', 'coin', 'bread', 'apple', 'spoon', 'card', 'bouquet', 'veil'] as const;
export type ThingName = (typeof THING_NAMES)[number];
/** `spun`: how far it has gone round in that hand, degrees. `from`: only up there until this hand is free again. */
type State = { is: 'held'; side: Side; spun?: number } | { is: 'worn'; from?: Side } | { is: 'left'; at: readonly [number, number, number]; yaw: number; tip?: number } | { is: 'gone' };
export type ThingsNow = Partial<Record<ThingName, State>>;

/** Makes a thing that no pack brings along. Its origin lies in the palm, its y runs up through the fist to the thumb, its z to the fingertips of a flat hand, its -x to those of a closed one; a glass stands on its origin. */
export type Maker = (name: ThingName) => Object3D | null;

/**
 * Is this node one that a clip takes into a hand? Then it isn't sewn on. Neither are the crowd's
 * prayer beads: they hang on fingers that never open, and here everybody's do.
 */
const LOOSE: ReadonlySet<string> = new Set(['held.beads', ...Object.values(SEWN).flatMap(({ held, worn }) => [...held, ...(worn === null ? [] : [worn])])]);
export const isLoose = (node: string): boolean => LOOSE.has(node) || LOOSE.has(node.slice(0, Math.max(0, node.lastIndexOf('.'))));

const [TURN, HAND] = [new Euler(), new Quaternion()];

export class Things {
  readonly #puppet: Puppet;
  readonly #make: Maker;
  readonly #dress: ReturnType<Mould['dress']>;
  readonly #nodes = new Map<string, PackNode>();
  readonly #meshes = new Map<string, Object3D>();
  readonly #discs = new Map<BufferGeometry, Disc>();
  readonly #now = new Map<ThingName, State>();
  #swing = 0;
  /** Where a hand has taken it from. */
  readonly #home = new Map<ThingName, State>();

  /** `worn` says which of the loose things he has with him at all. */
  constructor(puppet: Puppet, dress: ModelOptions, worn: (node: string) => boolean, make: Maker = () => null) {
    this.#puppet = puppet;
    this.#make = make;
    this.#dress = puppet.mould.dress(dress);
    for (const node of puppet.mould.pack.nodes) if (isLoose(node.name) && node.mesh !== null) this.#nodes.set(node.name, node);
    for (const [name, { held, worn: on }] of Object.entries(SEWN) as [SewnName, Sewn][]) {
      // A glass of tea belongs to a stool or a tray. It is in a hand when a clip has taken it.
      if (name === 'tea') continue;
      if (held.some((node) => this.#nodes.has(node) && worn(node))) this.hold(name, 'r');
      else if (on !== null && this.#nodes.has(on) && worn(on)) this.wear(name);
    }
  }

  where(thing: ThingName): Side | 'worn' | 'left' | null {
    const now = this.#now.get(thing);
    if (now === undefined || now.is === 'gone') return null;
    return now.is === 'held' ? now.side : now.is;
  }

  /** What this hand holds. */
  in(side: Side): ThingName | null {
    for (const [name, now] of this.#now) if (now.is === 'held' && now.side === side) return name;
    return null;
  }

  /** Where it lies or is held, metres in the world. */
  at(thing: ThingName, to = new Vector3()): Vector3 | null {
    const now = this.#now.get(thing);
    if (now?.is === 'left') return to.set(...now.at);
    if (now?.is === 'held') return this.#puppet.holder(now.side).getWorldPosition(to);
    return null;
  }

  /** What he has put down somewhere, and where. */
  *lying(): Generator<readonly [ThingName, readonly [number, number, number]]> {
    for (const [name, now] of this.#now) if (now.is === 'left') yield [name, now.at];
  }

  hold(thing: ThingName, side: Side): void {
    const before = this.#now.get(thing) ?? { is: 'gone' };
    if (before.is !== 'held') this.#home.set(thing, before);
    this.#go(thing, { is: 'held', side });
  }

  /** A hat goes round in the hand that holds it, by so many degrees, and stays like that. */
  spin(thing: ThingName, by: number): void {
    const now = this.#now.get(thing);
    if (now?.is !== 'held') return;
    now.spun = ((now.spun ?? 0) + by) % 360;
    this.#spun(thing, now);
  }

  /** The middle of something round that is sewn to a hand, and which way its flat side faces, in the world. */
  round(thing: ThingName): { middle: Vector3; axis: Vector3 } | null {
    const now = this.#now.get(thing);
    if (now?.is !== 'held' || !this.#isSewn(thing, 'held')) return null;
    const mesh = this.#shown(thing, now)?.children[0] as Mesh;
    const { middle, axis } = this.#discOf(mesh.geometry);
    return { middle: middle.clone().applyMatrix4(mesh.matrixWorld), axis: axis.clone().transformDirection(mesh.matrixWorld) };
  }

  #discOf(geometry: BufferGeometry): Disc {
    let disc = this.#discs.get(geometry);
    if (disc === undefined) this.#discs.set(geometry, disc = discOf(geometry));
    return disc;
  }

  #spun(thing: ThingName, now: State): void {
    const mesh = this.#shown(thing, now)?.children[0];
    if (now.is !== 'held' || !(mesh instanceof Mesh) || !this.#isSewn(thing, 'held')) return;
    const { middle, axis } = this.#discOf(mesh.geometry);
    mesh.quaternion.setFromAxisAngle(axis, ((now.spun ?? 0) * Math.PI) / 180);
    mesh.position.copy(middle).sub(middle.clone().applyQuaternion(mesh.quaternion));
  }

  /** What hangs on a hand hangs straight down, whatever that hand does, and swings a little after somebody who walks. */
  settle(poses: number, drive: number): void {
    const now = this.#now.get('tray');
    if (now?.is !== 'held') return;
    const mesh = this.#shown('tray', now);
    if (mesh === null || mesh.parent === null) return;
    this.#swing += poses;
    const { yaw } = this.#puppet.moves;
    TURN.set(Math.sin(this.#swing * 0.55) * 0.1 * drive, (yaw * Math.PI) / 180, Math.cos(this.#swing * 0.4) * 0.05 * drive, 'YXZ');
    mesh.parent.updateWorldMatrix(true, false);
    mesh.quaternion.setFromEuler(TURN).premultiply(mesh.parent.getWorldQuaternion(HAND).invert());
    mesh.scale.set(1, 1, 1);
  }

  wear(thing: ThingName): void {
    const now = this.#now.get(thing);
    this.#go(thing, now?.is === 'held' ? { is: 'worn', from: now.side } : { is: 'worn' });
  }

  /** Has it been made for his head as well as for his hand? */
  fits(thing: ThingName): boolean {
    return this.#nodeOf(thing, 'worn') !== undefined;
  }

  /** The hand that has put it on only to be free for something. */
  lent(thing: ThingName): Side | null {
    const now = this.#now.get(thing);
    return now?.is === 'worn' ? now.from ?? null : null;
  }

  hide(thing: ThingName): void {
    this.#go(thing, { is: 'gone' });
  }

  /** Where the heavy end of a cloth is, and where it was one pose ago, in the world. */
  readonly #ends = new Map<ThingName, { now: Vector3; was: Vector3 }>();

  /** Once per pose, when the hands are where they will be drawn: cloth comes a little later than they do. */
  sway(): void {
    for (const [thing, now] of this.#now) {
      const mesh = now.is === 'held' && HANGS.has(thing) ? this.#shown(thing, now) : null;
      if (mesh?.parent === null || mesh === null) {
        this.#ends.delete(thing);
        continue;
      }
      const hand = mesh.parent.getWorldPosition(new Vector3());
      const end = this.#ends.get(thing) ?? { now: hand.clone().setY(hand.y - HEAVY), was: hand.clone().setY(hand.y - HEAVY) };
      const goes = end.now.clone().sub(end.was).multiplyScalar(0.62);
      end.was.copy(end.now);
      const down = end.now.clone().add(goes).sub(hand);
      down.y -= 0.068;
      // Behind a hand that has gone somewhere else at once there is nothing to be dragged.
      if (down.length() > 1) down.set(0, -1, 0);
      end.now.copy(hand).add(down.setLength(HEAVY));
      this.#ends.set(thing, end);
      // Its breadth stays with the hand, as far as that goes together with hanging.
      const turn = mesh.parent.getWorldQuaternion(new Quaternion());
      const up = down.clone().negate().normalize();
      const side = new Vector3(1, 0, 0).applyQuaternion(turn);
      side.addScaledVector(up, -side.dot(up));
      if (side.lengthSq() < 0.01) side.set(0, 0, 1).applyQuaternion(turn).addScaledVector(up, -new Vector3(0, 0, 1).applyQuaternion(turn).dot(up));
      side.normalize();
      mesh.scale.set(1, 1, 1);
      mesh.quaternion.copy(turn.invert()).multiply(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, up, side.clone().cross(up))));
    }
  }

  /** Somebody blows into it, or the wind does: metres it is pushed in one pose. */
  puff(thing: ThingName, push: Vector3): void {
    this.#ends.get(thing)?.was.sub(push);
  }

  /** It stays where it is put, in the world. `tip`: degrees it has fallen over, forwards. */
  leave(thing: ThingName, at: Vector3, yaw = 0, tip = 0): void {
    this.#go(thing, { is: 'left', at: [at.x, at.y, at.z], yaw, ...(tip !== 0 && { tip }) });
  }

  #go(thing: ThingName, now: State): void {
    const before = this.#now.get(thing);
    if (before !== undefined) this.#shown(thing, before)?.removeFromParent();
    this.#now.set(thing, now);
    const mesh = this.#shown(thing, now);
    if (mesh === null) return;
    if (now.is === 'left') {
      // Into the room he stands in: it doesn't come along when he goes.
      (this.#puppet.parent ?? this.#puppet).add(mesh);
      mesh.position.set(...now.at);
      mesh.rotation.set(((now.tip ?? 0) * Math.PI) / 180, (now.yaw * Math.PI) / 180, 0, 'YXZ');
      mesh.scale.set(1, 1, 1);
    } else if (now.is === 'held' && this.#isSewn(thing, 'held')) {
      this.#puppet.bone(`hand_${now.side}`).add(mesh);
      this.#spun(thing, now);
    } else if (now.is === 'held') {
      this.#puppet.holder(now.side).add(mesh);
      // Seen from the wrist both hands have the same axes: what is up in the left one is down in the right one.
      const up = now.side === 'l' ? 1 : -1;
      if (thing === 'tea') mesh.position.set(-ROUND, up * GLASS_FOOT, ROUND);
      else mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(1, up, 1);
    } else this.#puppet.bone(this.#boneOf(this.#nodes.get(SEWN[thing as SewnName].worn as string) as PackNode)).add(mesh);
    mesh.traverse((child) => { child.layers.mask = this.#puppet.mesh.layers.mask; });
  }

  #nodeOf(thing: ThingName, how: 'held' | 'worn'): PackNode | undefined {
    const names = SEWN[thing as SewnName] as Sewn | undefined;
    for (const name of how === 'worn' ? [names?.worn ?? ''] : names?.held ?? []) if (this.#nodes.has(name)) return this.#nodes.get(name);
    return undefined;
  }

  /** Modelled where it is, on the bones: a hat in a hand. A glass is only a glass, and goes into a fist like anything else. */
  #isSewn(thing: ThingName, how: 'held' | 'worn'): boolean {
    return (this.#nodeOf(thing, how)?.skin ?? null) !== null;
  }

  /** The mesh for a thing in this state, made when it is first needed. */
  #shown(thing: ThingName, now: State): Object3D | null {
    if (now.is === 'gone') return null;
    const node = this.#nodeOf(thing, now.is === 'worn' ? 'worn' : 'held');
    if (now.is === 'worn' && node === undefined) return null;
    const sewn = node !== undefined && node.skin !== null;
    const key = `${thing} ${!sewn ? 'loose' : now.is === 'held' ? now.side : now.is}`;
    let mesh = this.#meshes.get(key) ?? null;
    if (mesh !== null) return mesh;
    if (node === undefined) mesh = this.#make(thing);
    else if (!sewn) mesh = this.#whole(node);
    else mesh = now.is === 'left' ? this.#lying(node, this.#nodeOf(thing, 'worn')) : this.#onBone(node, now.is === 'held' ? now.side : 'r');
    if (mesh !== null) this.#meshes.set(key, mesh);
    return mesh;
  }

  #boneOf({ skin }: PackNode): string {
    const { pack } = this.#puppet.mould;
    const joint = pack.skins[skin ?? -1]?.joints[0];
    return joint === undefined ? 'head' : (pack.nodes[joint] as PackNode).name.slice(5);
  }

  /** A thing and whatever hangs on it: the tea in its glass. */
  #whole(node: PackNode): Mesh {
    const { mould } = this.#puppet;
    const { nodes } = mould.pack;
    const mesh = new Mesh(mould.levels(node)[0]?.geometry, this.#dress.of(node));
    for (const child of nodes) {
      if (child.mesh === null || nodes[child.parent] !== node) continue;
      const part = this.#whole(child);
      part.position.fromArray(child.position);
      part.quaternion.fromArray(child.rotation);
      mesh.add(part);
    }
    return mesh;
  }

  /** As it was modelled, on the bone it hangs on; for the other hand as in a mirror. */
  #onBone(node: PackNode, side: Side): Object3D {
    const { rig } = this.#puppet;
    const name = this.#boneOf(node);
    const mirrored = side === 'l' && name === 'hand_r';
    const place = rig.unmoved(rig.joint(mirrored ? 'hand_l' : name).node);
    if (mirrored) place.multiply(new Matrix4().makeScale(-1, 1, 1));
    const holder = new Object3D();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(place);
    holder.add(this.#whole(node));
    return holder;
  }

  /** On its foot, wherever he puts it: as he wears it, or, if he only ever holds it, with that end up at which his first finger is. */
  #lying(held: PackNode, worn: PackNode | undefined): Object3D {
    const mesh = this.#whole(worn ?? held);
    if (worn === undefined) {
      const { rig } = this.#puppet;
      const up = rig.joint('index1_r').rest.at.clone().sub(rig.joint('ring1_r').rest.at);
      const { axis } = discOf(mesh.geometry, 'longest');
      mesh.quaternion.setFromUnitVectors(axis.multiplyScalar(Math.sign(axis.dot(up))), new Vector3(0, 1, 0));
    }
    const box = new Box3();
    const at = mesh.geometry.getAttribute('position');
    const p = new Vector3();
    for (let i = 0; i < at.count; i++) box.expandByPoint(p.fromBufferAttribute(at, i).applyQuaternion(mesh.quaternion));
    mesh.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    const lies = new Object3D();
    lies.add(mesh);
    return lies;
  }

  /** Out of the hand, to where that had it from. */
  putBack(thing: ThingName): void {
    if (this.#now.get(thing)?.is === 'held') this.#go(thing, this.#home.get(thing) ?? { is: 'gone' });
  }

  save(): ThingsNow {
    return Object.fromEntries(this.#now) as ThingsNow;
  }

  load(now: ThingsNow): void {
    for (const thing of THING_NAMES) this.#go(thing, now[thing] ?? { is: 'gone' });
  }

  dispose(): void {
    for (const mesh of this.#meshes.values()) mesh.removeFromParent();
    this.#dress.dispose();
  }
}

/** Something flat and round, as a hat is: its middle, and the way in which it is thinnest. Or longest, if it is a glass. */
interface Disc {
  readonly middle: Vector3;
  readonly axis: Vector3;
}
function discOf(geometry: BufferGeometry, along: 'thinnest' | 'longest' = 'thinnest'): Disc {
  const at = geometry.getAttribute('position');
  const [p, middle] = [new Vector3(), new Vector3()];
  for (let i = 0; i < at.count; i++) middle.add(p.fromBufferAttribute(at, i));
  middle.divideScalar(at.count);
  let [xx, xy, xz, yy, yz, zz] = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < at.count; i++) {
    const { x, y, z } = p.fromBufferAttribute(at, i).sub(middle);
    [xx, xy, xz, yy, yz, zz] = [xx + x * x, xy + x * y, xz + x * z, yy + y * y, yz + y * z, zz + z * z];
  }
  // How it is spread. Whatever goes through that again and again ends up along its most, and inside out along its least.
  const spread = new Matrix3().set(xx, xy, xz, xy, yy, yz, xz, yz, zz);
  if (along === 'thinnest') spread.invert();
  const axis = new Vector3(0.31, 0.53, 0.79);
  for (let i = 0; i < 40; i++) axis.applyMatrix3(spread).normalize();
  return { middle, axis };
}

// ---- The small rest

/** As big as the hands of puppets need it: whoever sees it from the street has to know what it is. */
const TEA_GLASS: readonly P2[] = [[0.002, 0], [0.022, 0.001], [0.0255, 0.008], [0.028, 0.024], [0.0235, 0.049], [0.021, 0.062], [0.0225, 0.079], [0.0245, 0.09], [0.029, 0.106]];
/** Round glass is a lens: the tea in it reaches to the outside, and only above it does one see glass. */
const TEA: readonly P2[] = [[0.002, 0.0065], ...TEA_GLASS.slice(2, 7), [0.002, 0.08]];
/** Between the tips of thumb and first finger, metres from the palm. */
const PINCH = [-0.063, 0.016, 0.037] as const;
/** In the middle of a hand that is closed round something: so far from the palm, and so far to the fingers. */
export const ROUND = 0.032;
/** Seen from the palm: it stands on the little finger, so that one sees the tea above the thumb. */
const GLASS_FOOT = -0.008;
/** How high above its foot a hand takes it from a table. */
export const GLASS_HIGH = 0.045;

function shapeOf(name: ThingName): Shape | null {
  switch (name) {
    case 'key':
      return all(
        cut(ring(0.0105, 14), 0.0024, { round: 0.0008, holes: [ring(0.004, 9)] }).at(0, 0, 0),
        block(0.0046, 0.036, 0.0022, { round: 0.0007, bow: 0 }).at(0, 0.027, 0),
        block(0.0026, 0.02, 0.002, { round: 0.0006, bow: 0 }).at(0.003, 0.031, 0),
      ).of('chrome', 'steel').add(tube([[0.012, -0.007, 0], [0.004, -0.014, 0.002], [-0.004, -0.007, 0.001], [0.004, 0, -0.001]], 0.0011, { segments: 6, steps: 5, loop: true }).of('steel', 'steel'),
        cut([[-0.009, -0.046], [0.013, -0.046], [0.013, -0.016], [-0.009, -0.016]], 0.004, { round: 0.0015, corner: 0.004 }).of('vinyl', 'tomato')).at(...PINCH, 0, 0, 90);
    case 'seed':
      // Bigger than any sunflower makes them, and the white sort: a black one is nothing at all from two metres.
      return ball(0.0095, 10).scale(0.72, 1.6, 0.5).of('paper', 'cream').at(PINCH[0] - 0.012, PINCH[1], PINCH[2], 0, 0, 90);
    case 'seeds':
      // What lies in a palm: a heap, and none of them like another.
      return all(...Array.from({ length: 15 }, (_, i) => {
        const [round, out] = [i * 2.4, 0.0095 * Math.sqrt(i)];
        return ball(0.0095, 8).scale(0.72, 1.6, 0.5).of('paper', i % 4 === 1 ? 'chalk' : 'cream').at(-0.02 - 0.0014 * (15 - i), 0.004 + Math.sin(round) * out * 1.3, 0.004 + Math.cos(round) * out * 1.3, i * 47, i * 83, 90);
      }));
    case 'chalk':
      return turned([[0.001, 0], [0.0055, 0.001], [0.0048, 0.05], [0.001, 0.0515]], { segments: 10 }).of('plaster', 'white').at(PINCH[0] + 0.02, PINCH[1], PINCH[2], 0, 0, 90);
    case 'pencil':
      return all(turned([[0.0012, 0], [0.0038, 0.012], [0.0038, 0.13], [0.001, 0.131]], { segments: 8 }).of('wood_painted', 'mustard'),
        turned([[0.0003, -0.003], [0.0015, 0.001]], { segments: 6 }).of('paper', 'black')).at(PINCH[0] - 0.028, PINCH[1] - 0.012, PINCH[2] + 0.004, 0, 18, -58);
    case 'notebook':
      return all(...[-1, 1].flatMap((side) => [
        block(0.078, 0.0028, 0.112, { round: 0.001, bow: 0.002 }).of('cardboard', 'navy').at(side * 0.039, 0, 0, 0, 0, side * 7),
        block(0.073, 0.005, 0.106, { round: 0.0015, bow: 0.006 }).of('paper', 'paper').at(side * 0.037, 0.0042, 0, 0, 0, side * 6),
        ...Array.from({ length: 5 }, (_, i) => block(0.045 - (i % 3) * 0.009, 0.0003, 0.0011, { round: 0, bow: 0 }).of('paper', 'ink').at(side * 0.034, 0.0098, -0.036 + i * 0.015, 0, 0, side * 6)),
      ])).at(0, 0, -0.012, 0, 90, 90);
    case 'notes':
      return all(...[0, 1, 2].map((i) => patch(4, 6, (v, u) => {
        const [x, y] = [(u - 0.5) * 0.062, (v - 0.5) * 0.13];
        return [x, y, 0.004 * Math.sin(u * 3 + i) + 0.006 * (v - 0.5) ** 2 * 4 + i * 0.0014];
      }).of('paper', i === 1 ? 'blue_pale' : 'plaster_green').at(0.004 * i, 0.045, -0.016, 0, 0, -9 + i * 9)));
    case 'rag':
      return patch(14, 14, (v, u) => {
        const [x, y] = [(u - 0.5) * 2, v];
        const fold = Math.cos(x * 6.5 + v * 1.4) * 0.016 * (0.3 + v);
        return [x * (0.022 + 0.075 * v) + 0.01 * Math.sin(v * 5), 0.03 - y * 0.2 - 0.03 * Math.abs(x) * v, -0.012 + fold + 0.012 * Math.sin(x * 3)];
      }).smooth().of('weave', 'rag_red').wear((p, _n, mask) => { mask[3] = Math.max(0, 0.7 * Math.sin(p[0] * 40 + p[1] * 23)); });
    case 'hanky':
      return patch(10, 10, (v, u) => {
        const x = (u - 0.5) * 2;
        return [x * (0.016 + 0.06 * v) + 0.008 * Math.sin(v * 6), 0.02 - v * 0.15 - 0.025 * Math.abs(x) * v, -0.004 + Math.cos(x * 5.5 + v * 1.2) * 0.013 * (0.3 + v)];
      }).smooth().of('weave', 'white');
    case 'thermos':
      // Its shoulders and the thread for the lid look out of the fist at the top.
      return all(turned([[0.002, 0], [0.033, 0.001], [0.036, 0.008], [0.036, 0.018]], { segments: 22 }).of('chrome', 'steel'),
        turned([[0.0362, 0.018], [0.0366, 0.1], [0.0362, 0.2]], { segments: 22 }).of('vinyl', 'sour_cherry'),
        turned([[0.0362, 0.2], [0.034, 0.212], [0.024, 0.228], [0.021, 0.232], [0.021, 0.252], [0.013, 0.258], [0.001, 0.258]], { segments: 22 }).of('chrome', 'steel')).at(-0.038, -0.13, 0.034);
    case 'lid':
      // A cup with a handle: who drinks from it, and which way that looks, is a matter of manners.
      return all(turned([[0.001, 0.003], [0.025, 0.001], [0.029, 0.007], [0.034, 0.056], [0.0322, 0.057], [0.0275, 0.009], [0.001, 0.007]], { segments: 22 }).of('vinyl', 'cream'),
        tube([[0.03, 0.046, 0], [0.05, 0.043, 0], [0.051, 0.022, 0], [0.028, 0.014, 0]], 0.0036, { segments: 7, steps: 6 }).of('vinyl', 'cream')).at(-ROUND - 0.004, -0.024, ROUND);
    case 'newspaper': {
      // Four pages, the fold in the middle, held at its left edge. The other hand has the other edge.
      const [wide, high] = [0.4, 0.33];
      const sheet = patch(8, 18, (v, u) => {
        const fold = Math.abs(u - 0.5) * 2;
        return [-u * wide, (v - 0.36) * high, 0.012 + 0.03 * fold ** 1.5 - 0.05 + 0.006 * Math.sin(v * 5 + u * 9)];
      }).smooth().of('paper', 'paper');
      const lines = [0.03, 0.53].flatMap((from) => Array.from({ length: 9 }, (_, i) => {
        const head = i === 8;
        const [w, x] = [wide * (head ? 0.4 : 0.42 - (i % 4) * 0.02), -wide * (from + 0.22)];
        const fold = Math.abs(-x / wide - 0.5) * 2;
        return [-1, 1].map((side) => block(w, head ? 0.02 : 0.004, 0.0004, { round: 0, bow: 0 }).of('paper', 'ink').at(x, (0.09 + i * 0.1 - 0.36) * high, 0.012 + 0.03 * fold ** 1.5 - 0.05 + side * 0.006, 0, 0, 0));
      }).flat());
      return all(sheet, ...lines);
    }
    case 'rod':
      // A steel rod with a wooden end, as long as a forearm: that end belongs behind an ear.
      return all(turned([[0.0004, 0], [0.004, 0.003], [0.0052, 0.012], [0.0052, 0.4], [0.001, 0.401]], { segments: 10 }).of('chrome', 'steel').at(-0.02, -0.4, 0.028),
        turned([[0.001, 0], [0.0075, 0.002], [0.0085, 0.03], [0.012, 0.055], [0.0135, 0.064], [0.0125, 0.072], [0.001, 0.075]], { segments: 14 }).of('wood_painted', 'walnut').at(-0.02, -0.02, 0.028));
    case 'broom':
      return all(turned([[0.001, 0], [0.0125, 0.003], [0.0125, 1.12], [0.001, 1.125]], { segments: 10 }).of('wood_painted', 'pine').at(-0.026, -0.86, 0.028),
        block(0.3, 0.05, 0.05, { round: 0.012 }).of('wood_painted', 'red').at(-0.026, -0.86, 0.028),
        ...Array.from({ length: 7 }, (_, i) => block(0.04, 0.09, 0.046, { round: 0.004, bow: 0.006 }).of('weave', 'olive').at(-0.026 + (i - 3) * 0.042, -0.925, 0.028, 0, 0, (i - 3) * -2.4)));
    case 'tray': {
      // Three chains and a ring that hangs on a finger. Five glasses, and none of them has ever gone over.
      const [low, wide] = [-0.36, 0.15];
      const glasses = [0, 1, 2, 3, 4].map((i) => [Math.cos(i * 1.257 + 0.4) * 0.09, Math.sin(i * 1.257 + 0.4) * 0.09] as const);
      return all(
        turned([[0.001, 0], [wide - 0.008, 0.001], [wide, 0.012], [wide + 0.002, 0.018], [wide - 0.004, 0.017], [wide - 0.01, 0.006], [0.001, 0.005]], { segments: 30 }).of('chrome', 'brass').at(0, low, 0),
        ...[0, 1, 2].map((i) => tube([[Math.cos(i * 2.094) * wide * 0.96, low + 0.014, Math.sin(i * 2.094) * wide * 0.96], [Math.cos(i * 2.094) * wide * 0.42, low * 0.42, Math.sin(i * 2.094) * wide * 0.42], [0, -0.012, 0]], 0.0028, { segments: 6, steps: 6 }).of('chrome', 'brass')),
        tube([[0.014, 0, 0], [0, 0.014, 0], [-0.014, 0, 0], [0, -0.014, 0]], 0.0028, { segments: 6, steps: 5, loop: true }).of('chrome', 'brass'),
        ...glasses.flatMap(([x, z]) => [turned(TEA, { segments: 14, round: 0.0008 }).of('lens', 'tea').at(x, low + 0.007, z), turned([[0.0268, 0.099], [0.0285, 0.099], [0.0296, 0.103], [0.0279, 0.103]], { segments: 14 }).of('brass', 'brass').at(x, low + 0.007, z)]),
      ).at(-0.03, 0, 0.03);
    }
    case 'spanner': {
      const end = (r: number) => cut([...ring(r, 16, 0.55).slice(0, 14), [r * 0.38, -r * 0.42], [-r * 0.15, 0], [r * 0.38, r * 0.42]] as P2[], 0.007, { round: 0.0015 });
      return all(block(0.014, 0.15, 0.0055, { round: 0.0022, bow: 0 }), end(0.017).at(0, 0.086, 0, 0, 0, 75), end(0.0145).at(0, -0.085, 0, 0, 0, -105)).of('chrome', 'steel').at(-0.026, 0.045, 0.03, 0, 90, 0);
    }
    case 'wire':
      return tube([[0.05, 0, 0], [0.02, 0.003, 0.001], [-0.02, -0.002, 0.002], [-0.055, 0.004, 0], [-0.085, 0.001, 0.003]], 0.0024, { segments: 7, steps: 5 }).of('brass', 'copper').at(...PINCH);
    case 'watch':
      return all(turned([[0.001, 0], [0.019, 0.001], [0.0225, 0.005], [0.0225, 0.009], [0.02, 0.0125], [0.001, 0.0125]], { segments: 22 }).of('chrome', 'steel'),
        turned([[0.001, 0.0128], [0.0185, 0.0128], [0.0185, 0.0132], [0.001, 0.0136]], { segments: 20 }).of('paper', 'cream'),
        block(0.0014, 0.0006, 0.013, { round: 0, bow: 0 }).of('paper', 'black').at(0, 0.0138, -0.005), block(0.0014, 0.0006, 0.009, { round: 0, bow: 0 }).of('paper', 'black').at(0.003, 0.0138, 0.002, 0, 70, 0),
        tube([[0, 0.006, 0.0215], [0.006, 0.006, 0.027], [0, 0.006, 0.0325], [-0.006, 0.006, 0.027]], 0.0014, { segments: 6, steps: 4, loop: true }).of('chrome', 'steel')).at(PINCH[0] - 0.012, PINCH[1], PINCH[2], 0, 90, 90);
    case 'coin':
      return turned([[0.001, 0], [0.0125, 0], [0.013, 0.0012], [0.0125, 0.0024], [0.001, 0.0024]], { segments: 18 }).of('brass', 'brass').at(PINCH[0] - 0.009, PINCH[1], PINCH[2], 90, 0, 0);
    case 'bread':
      // A ring with sesame, and one bite gone already.
      return tube(Array.from({ length: 11 }, (_, i) => [Math.cos(0.5 + i * 0.53) * 0.043, Math.sin(0.5 + i * 0.53) * 0.043, 0] as const), 0.0125, { segments: 9, steps: 3 }).of('weave', 'oak').at(PINCH[0] - 0.036, PINCH[1] + 0.012, PINCH[2]);
    case 'apple':
      return all(turned([[0.001, 0.006], [0.012, 0.001], [0.03, 0.014], [0.0365, 0.034], [0.032, 0.054], [0.018, 0.064], [0.006, 0.0595], [0.001, 0.055]], { segments: 18, round: 0.004 }).of('vinyl', 'red'), tube([[0, 0.056, 0], [0.002, 0.066, 0], [0.006, 0.074, 0]], 0.0016, { segments: 5, steps: 3 }).of('wood_painted', 'walnut')).at(-0.04, -0.03, ROUND);
    case 'spoon':
      return all(ball(0.013, 12).scale(1, 0.32, 1.45), tube([[0, 0.001, 0.016], [0, 0.004, 0.05], [0, 0.002, 0.1]], (t) => 0.0024 + 0.0012 * t, { segments: 7, steps: 4 })).of('chrome', 'steel').at(PINCH[0], PINCH[1], PINCH[2] - 0.06, 0, 100, 0);
    case 'card':
      return all(block(0.075, 0.105, 0.0012, { round: 0.0004, bow: 0.001 }).of('cardboard', 'cream'), block(0.05, 0.012, 0.0004, { round: 0, bow: 0 }).of('paper', 'red').at(0, 0.03, 0.001)).at(PINCH[0] - 0.02, 0.04, PINCH[2]);
    case 'part':
      return all(turned([[0.004, 0], [0.024, 0.001], [0.026, 0.006], [0.026, 0.03], [0.018, 0.036], [0.018, 0.052], [0.004, 0.054]], { segments: 18 }).of('cast', 'aluminium')).at(-ROUND, -0.024, ROUND);
    default:
      return null;
  }
}

/** Makes them once each: whoever takes one gets the same shape with a mesh of its own. */
export function maker(materials: Materials): Maker {
  const made = new Map<ThingName, Mesh['geometry']>();
  const plain = materials.set({ twoSided: true });
  const glass = materials.glass({ tint: 0.06, clean: 0.97 });
  return (name) => {
    const thing = new Object3D();
    if (name === 'tea') {
      thing.add(new Mesh(turned(TEA, { segments: 20, round: 0.0008 }).of('lens', 'tea').add(turned([[0.0268, 0.099], [0.0285, 0.099], [0.0296, 0.103], [0.0279, 0.103]], { segments: 20 }).of('brass', 'brass')).geometry(), plain),
        new Mesh(all(turned(TEA_GLASS.slice(0, 3), { segments: 20, round: 0.001 }), turned(TEA_GLASS.slice(6), { segments: 20, round: 0.001 })).of('lens', 'white').geometry(), glass));
      return thing;
    }
    let geometry = made.get(name);
    if (geometry === undefined) {
      const shape = shapeOf(name);
      if (shape === null) return null;
      made.set(name, geometry = shape.geometry());
    }
    thing.add(new Mesh(geometry, plain));
    return thing;
  };
}
