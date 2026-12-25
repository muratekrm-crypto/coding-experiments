/**
 * A person of the street, as a puppet: clay, wool and wire, touched twelve times a second.
 *
 *     const hayri = new Puppet(await models.load('hayri'), { seed: 2, gait: { poses: 8 } });
 *     stage.scene.add(hayri);
 *     hayri.place(new Vector3(1, 0, 4), 180);
 *     hayri.walk([new Vector3(1, 0, 1)]);          // one thing after the other
 *     hayri.sit({ at: new Vector3(1.4, 0.46, 0.4), yaw: 90 });
 *     hayri.pose('before_me');
 *     hayri.look(camera.position);
 *     hayri.feel('doubting');
 *     hayri.pass(dt);                                // once per frame
 *
 * How to make a person, and what the numbers do: docs/people-kit.md.
 */
import { Bone, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import type { BufferGeometry, PerspectiveCamera } from 'three';
import type { Grime, SceneMaterial } from '../render/materials.ts';
import type { Mould } from '../render/model.ts';
import type { PackNode } from '../render/pack.ts';
import { SLOT_DEFAULTS } from '../render/vertex.ts';
import type { Slots } from '../render/palette.ts';
import type { QualityName } from '../render/quality.ts';
import { CASTS } from '../render/shadows.ts';
import { EXPRESSIONS, Face } from './face.ts';
import type { Expression, Feeling, Temper } from './face.ts';
import { Arm } from './puppet-arms.ts';
import { Drape } from './puppet-drape.ts';
import type { DrapeProps } from './puppet-drape.ts';
import { Girth, sew } from './puppet-mesh.ts';
import type { Mouth, Sewn } from './puppet-mesh.ts';
import { Far, FAR_FROM, NEAR_AGAIN, moulded, together } from './puppet-far.ts';
import type { FarPose } from './puppet-far.ts';
import { Head } from './puppet-head.ts';
import type { Socket } from './puppet-head.ts';
import { Legs } from './puppet-legs.ts';
import { Moves } from './puppet-moves.ts';
import type { Gait, Seat } from './puppet-moves.ts';
import { POSES } from './puppet-poses.ts';
import type { ArmGoal, Grip, GripName, Pose, PoseName } from './puppet-poses.ts';
import { Rig, SIDES, chance, turned, way } from './puppet-rig.ts';
import type { Build, Side, Turn } from './puppet-rig.ts';
import { coloured, skinOf, slotsIn, soiled } from './puppet-skin.ts';
import type { Complexion, Skin } from './puppet-skin.ts';
import { combed, grained, woolShows } from './puppet-wool.ts';

export const RATE = 12;

export interface PuppetOptions {
  seed?: number;
  slots?: Slots;
  grime?: Grime;
  /** Which nodes of the pack this person has on. Left out: all of them. */
  wears?: (name: string) => boolean;
  build?: Build;
  gait?: Partial<Gait>;
  /** Degrees that the arms hang away from the body: fat people and proud ones more. */
  arms?: number;
  /** Breaths take this many poses, and lift the chest by this many degrees. */
  breath?: { every?: number; deep?: number };
  /** What the face does when nothing happens. */
  temper?: Temper;
  /** How he does it, where that is not how everybody does. */
  feelings?: Partial<Record<Feeling, Partial<Expression>>>;
  /** What he does with his hands when there is nothing to do. */
  idle?: PoseName;
  /** Height of the floor, metres, where feet are put. */
  ground?: (x: number, z: number) => number;
  /** Something to add to the mesh, like loose wool: src/world/looks. Shown from close by only. */
  fuzz?: (mesh: SkinnedMesh<BufferGeometry, SceneMaterial>, seed: number, nap: number) => Object3D | null;
  /** How long the loose hair on his clothes is, as a share of what is usual: something for one day is brushed, a work coat isn't. */
  nap?: number;
}

/** A hand that is led: where it is, how much of it is that and not the pose, and what its fingers do. */
export interface Led {
  readonly goal: ArmGoal;
  readonly share: number;
  readonly fingers: Grip;
}

/**
 * Whoever leads a puppet where poses aren't enough: `Person` in `act.ts`. He is asked in this order for
 * every picture, and what he adds is for this picture only: the next step begins, and the next feeling
 * sets out, as if he had never been there.
 */
export interface Lead {
  /** Hips and feet are planned, and may be moved from there. */
  carries(moves: Moves): void;
  /** Back and shoulders are as walk, breath and poses have them; the head hasn't turned yet. */
  leans(rig: Rig, poses: number): void;
  /** What the face has come to. */
  looks(now: Face['now']): void;
  /** Asked when the trunk is where it will be. */
  arm(side: Side): Led;
}

interface HeadProps extends Complexion {
  /** Middles of both eyes, right one first, as modelled. */
  eyes?: readonly number[];
  /** Radius of an eye. */
  ball?: number;
}

/** How many pixels a simpler copy may be off. */
const PIXELS_OFF: Readonly<Record<QualityName, number>> = { low: 2.4, medium: 1.3, high: 0.8 };

interface Going {
  from: number;
  to: number;
  since: number;
  over: number;
  now: number;
}

/** Where hands may stay while the feet go. */
const STROLLS: ReadonlySet<PoseName> = new Set<PoseName>(['before_me', 'hat', 'brim', 'cap', 'behind', 'pockets', 'pocket']);

/** An animator eases in and out, and lets a movement go a hair too far before it settles. */
const settled = ({ from, to, since, over }: Going, clock: number): number => {
  const t = Math.min(1, Math.max(0, (clock - since) / over));
  const s = t * t * (3 - 2 * t);
  return from + (to - from) * (s + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.12)) * s);
};

const UP = new Vector3(0, 1, 0);
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

export class Puppet extends Object3D {
  readonly mould: Mould;
  readonly rig: Rig;
  readonly face: Face;
  /** Twelve poses a second, as it is meant. Switch it on and he moves in every frame. */
  smooth = false;
  readonly mesh: SkinnedMesh<BufferGeometry, SceneMaterial>;
  /** Who does more with him than poses do. */
  lead: Lead | null = null;
  /** How far from the bones his clothes are. */
  readonly girth: Girth;
  readonly arms: Readonly<Record<Side, Arm>>;
  /** Cloth that goes its own way, by the name of its net: a skirt to the floor, a veil. */
  readonly drapes: ReadonlyMap<string, Drape>;
  /** Tulle: one sees through it, so it is a mesh of its own. */
  #sheer: { sewn: Sewn; mesh: SkinnedMesh<BufferGeometry, SceneMaterial> } | null = null;
  #sewn: Sewn;
  #wears: (name: string) => boolean;
  readonly #plan: () => Moves;
  #moves: Moves;
  #far: Far | null = null;
  #afar = false;
  /** What his skin is coloured with. */
  readonly skin: Skin;
  readonly #dress: ReturnType<Mould['dress']>;
  readonly #nodes: Object3D[];
  readonly #arms0: number;
  readonly #idle: PoseName | null;
  readonly #feelings: NonNullable<PuppetOptions['feelings']>;
  readonly #fuzz: Object3D[] = [];
  readonly #luck: () => number;
  readonly #breath: { every: number; deep: number };
  readonly #going = new Map<PoseName, Going>();
  readonly #grips: Record<Side, GripName | null> = { r: null, l: null };
  readonly #reaching: Record<Side, { at: Vector3; goal: Pick<ArmGoal, 'fingers' | 'palm' | 'elbow'>; going: Going } | null> = { r: null, l: null };
  readonly #legs: Legs;
  readonly #head: Head;
  #owed = 0;
  #clock = 0;
  #level = 0;
  #mouth: Mouth = 'closed';
  readonly #target = new Vector3();
  #looks = false;

  constructor(mould: Mould, options: PuppetOptions = {}) {
    super();
    const { seed = 1, slots = {}, grime = {}, wears = () => true, build = {}, gait = {}, arms = 9, breath = {}, temper, feelings = {}, idle, ground, fuzz, nap = 1 } = options;
    this.mould = mould;
    const { pack } = mould;
    this.name = pack.name;
    this.#luck = chance(seed);
    this.#breath = { every: 44 + 14 * this.#luck(), deep: 1.3, ...breath };

    const bones = new Set(pack.skins.flatMap(({ joints }) => joints));
    this.#nodes = pack.nodes.map((node, i) => {
      const object = bones.has(i) || node.name.startsWith('bone:') ? new Bone() : new Object3D();
      object.name = node.name;
      object.position.set(...node.position);
      object.quaternion.set(...node.rotation);
      return object;
    });
    pack.nodes.forEach(({ parent }, i) => (parent < 0 ? this : this.#nodes[parent] as Object3D).add(this.#nodes[i] as Object3D));

    this.#wears = wears;
    const named = { ...pack.slots, ...slots };
    const head = this.#props((name) => /^(\w+\.)?head$/.test(name)) as HeadProps;
    const has = (node: PackNode) => node.mesh !== null && wears(node.name);
    const worn = pack.nodes.filter(has).flatMap((node) => mould.levels(node)[0]?.geometry ?? []);
    this.skin = skinOf(named.skin ?? SLOT_DEFAULTS.skin, slotsIn(worn), head);
    this.#dress = mould.dress({ slots: { ...slots, ...this.skin.slots }, grime });
    this.#sewn = this.#sew('set') as Sewn;
    const first = this.#sewn.levels[0] as Sewn['levels'][number];
    this.mesh = new SkinnedMesh(first.geometry, this.#dress.of(pack.nodes.find((node) => node.draw === 'set') as PackNode));
    this.mesh.name = pack.name;
    this.rig = new Rig(pack, mould.places(), this.#nodes);
    const { eyes, ball = 0.022 } = head;
    if (eyes !== undefined) this.rig.eyes({ r: new Vector3().fromArray(eyes), l: new Vector3().fromArray(eyes, 3) });
    this.#hang(this.mesh, this.#sewn);
    // Whatever he does, he does it near his feet.
    this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.85, 0), 1.25);
    this.add(this.mesh);
    this.#veil();
    // Glass can't be sewn on: spectacles hang on the head as they are.
    pack.nodes.forEach((node, i) => {
      if (!has(node) || node.skin !== null) return;
      const model = mould.levels(node)[0];
      if (model !== undefined) (this.#nodes[i] as Object3D).add(new Mesh(model.geometry, this.#dress.of(node)));
    });
    const wool = fuzz?.(this.mesh, seed, nap) ?? null;
    if (wool !== null) {
      combed((wool as Mesh).geometry);
      grained((wool as Mesh).geometry, 1);
      this.#fuzz.push(wool);
      if (wool.parent === null) this.add(wool);
    }

    this.rig.build(build);
    const around = (...names: string[]) => new Girth(this.#sewn, new Set(names.map((name) => this.rig.joint(name).node)));
    // Whoever wears a skirt to the floor lays hands on it, not on the hips below.
    const cloth = pack.nodes.flatMap(({ props }) => {
      const { drape } = props as { drape?: DrapeProps };
      return drape?.round === true ? Array.from({ length: drape.columns }, (_, i) => `${drape.net}_${i}_1`) : [];
    });
    this.girth = around('hips', 'waist', 'chest', 'seat_r', 'seat_l', ...cloth);
    const legs = around('thigh_r', 'thigh_l', 'knee_r', 'knee_l', 'shin_r', 'shin_l');
    this.arms = { r: new Arm(this.rig, this.girth, legs, 'r'), l: new Arm(this.rig, this.girth, legs, 'l') };
    this.drapes = new Map(pack.nodes.flatMap(({ name, props }) => {
      const { drape } = props as { drape?: DrapeProps };
      return drape === undefined ? [] : [[name, new Drape(this.rig, drape)] as const];
    }));
    this.rig.rest();
    this.#arms0 = Math.max(this.arms.r.clear(arms), this.arms.l.clear(arms));
    this.#legs = new Legs(this.rig);
    this.#head = new Head(this.rig, { r: this.#socket('r', ball), l: this.#socket('l', ball) });
    this.face = new Face(seed, temper);
    const { flesh = 0.098 } = this.#props((name) => name === 'bone:hips') as { flesh?: number };
    const size = this.#legs.measures(flesh);
    this.#moves = new Moves(size, { gait, luck: chance(seed + 77), ...(ground !== undefined && { ground }) });
    this.#plan = () => new Moves(size, { gait, luck: () => 0.5 });
    this.#idle = idle ?? null;
    this.#feelings = feelings;
    if (idle !== undefined) this.pose(idle, 1, 0);
    this.#compose(0);
  }

  // ---- What he has on

  /** Everything he wears that hangs on bones and is drawn like this, in one piece. */
  #sew(draw: PackNode['draw']): Sewn | null {
    const worn = this.mould.pack.nodes.filter((node) => node.mesh !== null && node.draw === draw && node.skin !== null && this.#wears(node.name));
    if (worn.length === 0) return null;
    const sewn = sew(this.mould, worn);
    for (const { geometry } of sewn.levels) coloured(geometry, this.skin);
    return sewn;
  }

  #hang(mesh: SkinnedMesh, { joints }: Sewn): void {
    mesh.bind(new Skeleton(joints.map((joint) => this.#nodes[joint] as Bone), joints.map((joint) => this.rig.unmoved(joint))), new Matrix4());
  }

  #veil(): void {
    const sewn = this.#sew('glass');
    if (sewn === null) return;
    const node = this.mould.pack.nodes.find(({ draw, skin }) => draw === 'glass' && skin !== null) as PackNode;
    const mesh = new SkinnedMesh((sewn.levels[0] as Sewn['levels'][number]).geometry, this.#dress.of(node));
    mesh.name = `${this.name} sheer`;
    mesh.boundingSphere = this.mesh.boundingSphere;
    this.#hang(mesh, sewn);
    this.#sheer = { sewn, mesh };
    this.add(mesh);
  }

  /** Puts something on, or takes it off for good: a veil, a note that was pinned to a dress, a glove that is black now.
   * It is all sewn anew, which takes as long as one picture may: not for things that come and go. */
  change(wears: (name: string) => boolean): void {
    const old = [this.mesh.skeleton, ...(this.#sheer === null ? [] : [this.#sheer.mesh.skeleton])];
    for (const { geometry } of [...this.#sewn.levels, ...(this.#sheer?.sewn.levels ?? [])]) geometry.dispose();
    this.#wears = wears;
    this.#sewn = this.#sew('set') as Sewn;
    this.#sewn.show(this.#mouth);
    this.#hang(this.mesh, this.#sewn);
    this.#sheer?.mesh.removeFromParent();
    this.#sheer = null;
    this.#veil();
    for (const skeleton of old) skeleton.dispose();
    this.#soiled();
    if (this.#far !== null) {
      this.#far.mesh.removeFromParent();
      this.#far.dispose();
      this.#far = null;
    }
    this.detail = this.#level;
    const afar = this.#afar;
    this.#afar = false;
    this.mesh.visible = true;
    this.afar = afar;
    this.#compose(0);
  }

  /** One thing goes and another comes: a note and the two holes it leaves, a glove and the same one with a hand on it. */
  swap(off: string, on: string | null = null): void {
    const before = this.#wears;
    if (before(off) || (on !== null && !before(on))) this.change((name) => name === on || (name !== off && before(name)));
  }

  /** Whether this node of his pack is on him now. */
  wears(node: string): boolean {
    return this.#wears(node);
  }

  #hem = 0;

  /** How wet and grey the lowest hand of a long skirt is, 0 to 1. It has been over a street in the rain, and it stays so. */
  get hem(): number {
    return this.#hem;
  }

  set hem(share: number) {
    if (share === this.#hem) return;
    this.#hem = share;
    this.#soiled();
  }

  #soiled(): void {
    if (this.drapes.size === 0) return;
    for (const { geometry } of [...this.#sewn.levels, ...(this.#sheer?.sewn.levels ?? [])]) soiled(geometry, this.#hem);
  }

  // ---- What the body is like

  /** What the pack says about a part he has on. */
  #props(is: (name: string) => boolean): Readonly<Record<string, unknown>> {
    return this.mould.pack.nodes.find(({ name }) => is(name) && this.#wears(name))?.props ?? {};
  }

  #socket(side: Side, ball: number): Socket {
    const { open = 20, below = -22, slant = 0 } = this.#props((name) => name.endsWith(`lid.${side}`)) as Partial<Socket>;
    const { edge = [] } = this.#props((name) => name.endsWith(`brow.${side}`)) as { edge?: readonly number[] };
    return { open, below, slant, ball, brow: edge };
  }

  /** Height of the crown, for cameras and doors. */
  get tall(): number {
    return this.rig.joint('head').at.y + 0.2 * this.rig.joint('head').size;
  }

  /** What feet and hips are doing. */
  get moves(): Moves {
    return this.#moves;
  }

  // ---- What he is asked to do

  /** Puts him somewhere at once. `yaw` 0 looks to -Z, plus turns to his left. */
  place(at: Vector3, yaw = 0): void {
    this.moves.place(at, yaw);
    this.#compose(0);
  }

  placeSeated(seat: Seat): void {
    this.moves.placeSeated(seat);
    this.#compose(0);
  }

  walk(points: readonly Vector3[], yaw: number | null = null, backs = false): void {
    this.moves.walk(points, yaw, backs);
  }

  turn(yaw: number): void {
    this.moves.turn(yaw);
  }

  sit(seat: Seat): void {
    this.moves.sit(seat);
  }

  stand(): void {
    this.moves.stand();
  }

  stop(): void {
    this.moves.stop();
  }

  /** Nothing left to do: he stands or sits. */
  get still(): boolean {
    return this.moves.still;
  }

  /** Goes over into a pose, or out of it with `to` 0, in `over` poses. Several can be on at once. */
  pose(name: PoseName, to = 1, over = 6): void {
    const now = this.#going.get(name)?.now ?? 0;
    this.#going.set(name, { from: now, to, since: this.#clock, over: Math.max(over, 1e-3), now });
  }

  /** Exactly these poses, each by its share; all others go. */
  blend(shares: Partial<Record<PoseName, number>>, over = 6): void {
    for (const [name, { to }] of this.#going) if (shares[name] === undefined && to !== 0) this.pose(name, 0, over);
    for (const [name, to] of Object.entries(shares) as [PoseName, number][]) this.pose(name, to, over);
  }

  /** What his eyes are on, in the space he stands in. It is not copied: it may move. */
  look(at: Vector3 | null): void {
    this.#looks = at !== null;
    if (at !== null) this.#target.copy(at);
  }

  feel(what: Feeling | Expression, over = 5): void {
    const own = typeof what === 'string' ? this.#feelings[what] : undefined;
    this.face.feel(typeof what === 'string' && own !== undefined ? { ...EXPRESSIONS[what], ...own } : what, over);
  }

  mouth(shape: Mouth | null): void {
    this.face.mouth(shape);
  }

  brows(right: number, left: number): void {
    this.face.brows(right, left);
  }

  lids(open: number): void {
    this.face.lids(open);
  }

  /** Quicker and deeper after a run, slow in the evening. */
  breathe(every: number, deep: number): void {
    Object.assign(this.#breath, { every, deep });
  }

  /** What a hand does, whatever the arm is doing. `null` leaves it to the pose. */
  grip(side: Side, name: GripName | null): void {
    this.#grips[side] = name;
  }

  /** Puts a palm somewhere, in the space he stands in; `null` lets go. */
  reach(side: Side, at: Vector3 | null, over = 9, goal: Partial<Pick<ArmGoal, 'fingers' | 'palm' | 'elbow'>> = {}): void {
    const old = this.#reaching[side];
    const going: Going = { from: old?.going.now ?? 0, to: at === null ? 0 : 1, since: this.#clock, over, now: old?.going.now ?? 0 };
    if (at === null && old === null) return;
    this.#reaching[side] = {
      at: at?.clone() ?? (old as NonNullable<typeof old>).at, going,
      goal: { fingers: [-0.1, -0.1, 1], palm: [-0.9, -0.4, 0], elbow: [0.6, -1, -0.2], ...(at === null ? old?.goal : {}), ...goal },
    };
  }

  /**
   * A place in the palm to hang a thing on: its z goes to the fingertips of a flat hand, its -x to those of
   * a closed one. Its y runs through the fist: up to the thumb in the left hand, and in the right one, which
   * has the same axes and not mirrored ones, away from it. What has an upside is mirrored there: `clips/things.ts`.
   */
  holder(side: Side): Object3D {
    const name = `held ${side}`;
    const hand = this.rig.joint(`hand_${side}`);
    const known = hand.bone.children.find((child) => child.name === name);
    if (known !== undefined) return known;
    const place = new Object3D();
    place.name = name;
    place.position.set(0, 0.072, 0.03);
    place.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
    hand.bone.add(place);
    return place;
  }

  /** Something on the head, or on any other bone. */
  bone(name: string): Object3D {
    return this.rig.joint(name).bone;
  }

  // ---- Time

  /** Once per frame. */
  pass(dt: number): void {
    if (this.smooth) {
      this.#compose(dt * RATE);
      return;
    }
    this.#owed += dt * RATE;
    // A trace of slack, so that twelve frames of a twelfth of a second are twelve poses.
    while (this.#owed >= 1 - 1e-6) {
      this.#owed = Math.max(0, this.#owed - 1);
      this.#compose(1);
    }
  }

  /** Time that nobody sees: he goes on, and isn't bent for it. */
  skip(poses: number): void {
    this.#goes(poses)();
  }

  /** Hips and feet. Gives back what takes away again what the lead has added. */
  #goes(poses: number): () => void {
    const { moves, lead } = this;
    const { r, l } = moves.feet;
    moves.advance(poses);
    // Everything else is planned anew each time. A heel is where a step begins.
    const [right, left] = [r.pitch, l.pitch];
    lead?.carries(moves);
    return () => {
      r.pitch = right;
      l.pitch = left;
    };
  }

  /** Twelve pictures a second are enough for him, but not for the car he sits in: between two of them it takes him along as he is. */
  carried(): void {
    const { root, yaw } = this.moves;
    this.position.copy(root);
    this.quaternion.setFromAxisAngle(UP, (yaw * Math.PI) / 180);
  }

  #compose(poses: number): void {
    this.#clock += poses;
    const forget = this.#goes(poses);
    this.carried();
    toLocal.copy(this.quaternion).invert();
    if (this.#afar) {
      this.#far?.show(this.#asFar());
      this.updateMatrixWorld(true);
    } else this.#bend(poses);
    forget();
  }

  /** Hands that have nothing to do go back to where they like to be, and come out when there is something. */
  #rest(idle: PoseName): void {
    let busy = this.moves.hands > 0.2 || this.#reaching.r !== null || this.#reaching.l !== null || (this.moves.drive > 0.15 && !STROLLS.has(idle));
    for (const [name, { to }] of this.#going) {
      const pose: Pose = POSES[name];
      if (name !== idle && to > 0 && (pose.r ?? pose.l ?? pose.both) !== undefined) busy = true;
    }
    const now = this.#going.get(idle)?.to ?? 0;
    if (busy === now > 0) this.pose(idle, busy ? 0 : 1, busy ? 5 : 10);
  }

  /** Every bone, from the hips outwards. */
  #bend(poses: number): void {
    const { rig, moves, face, lead } = this;
    if (this.#idle !== null) this.#rest(this.#idle);
    for (const [name, going] of this.#going) {
      going.now = settled(going, this.#clock);
      if (going.to === 0 && this.#clock - going.since >= going.over) this.#going.delete(name);
    }
    rig.rest();
    this.#trunk();
    lead?.leans(rig, poses);
    this.#head.turn(face, moves, this.#looks ? this.#target : null, toLocal, poses);
    const felt = lead === null ? null : copied(face.now);
    lead?.looks(face.now);
    for (const joint of rig.joints) if (TRUNK.has(joint.name)) rig.follow(joint);
    this.#legs.stand(moves, toLocal);
    for (const side of SIDES) this.#arm(side);
    this.#head.features(face);
    if (poses > 0) this.#touch();
    rig.soften();
    for (const drape of this.drapes.values()) drape.pass(moves, this.quaternion, poses);
    rig.write();
    if (face.now.mouth !== this.#mouth) {
      this.#mouth = face.now.mouth;
      this.#sewn.show(this.#mouth);
    }
    if (felt !== null) Object.assign(face.now, felt);
    this.updateMatrixWorld(true);
  }

  /** Hips and back: walking, breathing, and what the poses add. */
  #trunk(): void {
    const { rig, moves, face } = this;
    const add: Record<'waist' | 'chest' | 'neck' | 'head', [number, number, number]> = {
      waist: [...moves.trunk.waist], chest: [...moves.trunk.chest], neck: [...moves.trunk.neck], head: [0, 0, 0],
    };
    let [up, front] = [face.now.shoulders, 0];
    for (const [name, { now }] of this.#going) {
      const pose: Pose = POSES[name];
      const beat = pose.along === undefined ? 0 : pose.along * Math.sin((2 * Math.PI * this.#clock) / (pose.r?.every ?? pose.l?.every ?? 12));
      for (const part of ['waist', 'chest', 'neck', 'head'] as const) {
        const turn: Turn | undefined = pose[part];
        if (turn !== undefined) for (const i of [0, 1, 2] as const) add[part][i] += turn[i] * now;
      }
      add.chest[0] -= beat * 2 * now;
      add.head[0] += beat * 3 * now;
      up += (pose.shoulders?.[0] ?? 0) * now;
      front += (pose.shoulders?.[1] ?? 0) * now;
    }
    // In quickly, out slowly, then a rest. A puppet that only holds still looks dead.
    const { every, deep } = this.#breath;
    const t = (this.#clock / every) % 1;
    const air = t < 0.35 ? 0.5 - 0.5 * Math.cos((t / 0.35) * Math.PI) : t < 0.85 ? 0.5 + 0.5 * Math.cos(((t - 0.35) / 0.5) * Math.PI) : 0;
    add.chest[0] += air * deep;
    add.neck[0] -= air * deep * 0.7;
    up += air * deep * 0.45;
    for (const part of ['waist', 'chest', 'neck', 'head'] as const) turned(...add[part], rig.joint(part).turn);
    for (const side of SIDES) turned(0, way(side) * front * 3, way(side) * up * 3.4, rig.joint(`shoulder_${side}`).turn);
    this.#legs.carry(moves, toLocal);
  }

  #arm(side: Side): void {
    const { rig, moves } = this;
    const arm = this.arms[side];
    rig.follow(rig.joint(`shoulder_${side}`));
    const { swing, bend } = moves.arms[side];
    // Whoever stands on one leg has the hip out on that side, and the hand goes round it.
    const aside = Math.max(0, way(side) * (rig.joint('hips').at.x - rig.joint('chest').at.x));
    arm.hang(this.#arms0 + aside * 120, swing, bend);
    const grips = new Map<GripName | Grip, number>([['rest', 1]]);
    const gripped = (name: GripName | Grip, share: number) => {
      for (const [other, had] of grips) grips.set(other, had * (1 - share));
      grips.set(name, (grips.get(name) ?? 0) + share);
    };
    const chest = rig.joint('chest').world;
    const put = (goal: ArmGoal, share: number, along: Quaternion) => {
      arm.reach(arm.place(goal, this.#clock, v1), goal, share, along);
      if (goal.grip !== undefined) gripped(goal.grip, share);
    };
    // Four fifths of the way is what `moves` calls sitting there; hands that lie, lie.
    if (moves.hands > 0) put(POSES.on_knees.both, Math.min(1, moves.hands * 1.25), NOT_TURNED);
    for (const [name, { now }] of this.#going) {
      const pose: Pose = POSES[name];
      const goal = pose[side] ?? pose.both;
      if (goal !== undefined) put(goal, clamp(now, 0, 1), chest);
    }
    const reaching = this.#reaching[side];
    if (reaching !== null) {
      const { going, at, goal } = reaching;
      going.now = settled(going, this.#clock);
      if (going.to === 0 && this.#clock - going.since >= going.over) this.#reaching[side] = null;
      else arm.reach(v1.copy(at).sub(moves.root).applyQuaternion(toLocal), goal, clamp(going.now, 0, 1), NOT_TURNED);
    }
    const led = this.lead?.arm(side);
    if (led !== undefined) {
      put(led.goal, led.share, chest);
      gripped(led.fingers, 1);
    }
    const held = this.#grips[side];
    if (held !== null) gripped(held, 1);
    arm.grip(grips);
  }

  /** Between two pictures somebody has touched the puppet: nothing is quite where it was. Feet are not touched. */
  #touch(): void {
    const much = (0.12 + 0.35 * this.moves.drive) * (this.smooth ? 0 : 1);
    if (much === 0) return;
    const some = () => (this.#luck() + this.#luck() - 1) * much;
    for (const name of TOUCHED) this.rig.joint(name).turn.multiply(turned(some() * 2, some() * 2, some() * 2, q1));
  }

  // ---- Detail

  #asFar(): FarPose {
    const { stepping, seated } = this.moves;
    if (stepping !== null) return `step ${(stepping.side === 'r' ? 0 : 3) + Math.min(2, Math.floor(stepping.t * 3))}` as FarPose;
    return seated > 0.5 ? 'sit' : 'stand';
  }

  /** Lets him take his eight poses for the street, each as it looks in the middle of its time. */
  #mouldFar(): Far {
    const [own, level, pose, lead] = [this.#moves, this.#level, [...this.#going], this.lead];
    this.#going.clear();
    this.lead = null;
    this.detail = Infinity;
    const far = new Far(this.mesh, this.mesh.material, (which) => {
      const moves = this.#moves = this.#plan();
      if (which === 'sit') moves.placeSeated({ at: new Vector3(0, 0.46, 0), yaw: 0 });
      else if (which !== 'stand') {
        const [side, t] = [Number(which.at(-1)) < 3 ? 'r' : 'l', ((Number(which.at(-1)) % 3) + 0.5) / 3];
        moves.walk([new Vector3(0, 0, -20)]);
        for (let i = 0; i < 400 && !(i > 140 && moves.stepping?.side === side && Math.abs(moves.stepping.t - t) < 0.04); i++) moves.advance(0.25);
      }
      this.#compose(0);
      return this.#sheer === null ? moulded(this.mesh) : together(moulded(this.mesh), moulded(this.#sheer.mesh));
    });
    this.#moves = own;
    this.lead = lead;
    for (const [name, going] of pose) this.#going.set(name, going);
    this.detail = level;
    this.#compose(0);
    this.add(far.mesh);
    return far;
  }

  /** One mesh without bones, for the street. */
  get afar(): boolean {
    return this.#afar;
  }

  set afar(on: boolean) {
    if (on === this.#afar) return;
    if (on) this.#far ??= this.#mouldFar();
    this.#afar = on;
    this.mesh.visible = !on;
    if (this.#sheer !== null) this.#sheer.mesh.visible = !on;
    if (this.#far !== null) this.#far.mesh.visible = on;
    for (const fuzz of this.#fuzz) fuzz.visible = !on;
    this.#compose(0);
  }

  /** Chooses the simpler copies for whoever is far away. `height` is the picture's, in pixels. */
  refine(camera: PerspectiveCamera, height: number, quality: QualityName): void {
    const far = Math.max(camera.position.distanceTo(this.position), 0.3);
    const perMetre = height / (2 * Math.tan((camera.fov * Math.PI) / 360)) / far;
    const { levels } = this.#sewn;
    const fits = (level: number, limit: number) => (levels[level]?.error ?? Infinity) * perMetre <= limit;
    let level = this.#level;
    while (level > 0 && !fits(level, PIXELS_OFF[quality] * 1.25)) level--;
    while (level < levels.length - 1 && fits(level + 1, PIXELS_OFF[quality])) level++;
    this.detail = level;
    this.afar = far > (this.#afar ? NEAR_AGAIN : FAR_FROM);
    for (const fuzz of this.#fuzz) {
      fuzz.visible = level === 0 && quality !== 'low' && woolShows(perMetre);
      // A shadow has no loose hair, and Hayri Bey's alone are nine times as many triangles as he is.
      fuzz.layers.disable(CASTS);
    }
  }

  get detail(): number {
    return this.#level;
  }

  set detail(level: number) {
    this.#level = clamp(level, 0, this.#sewn.levels.length - 1);
    this.mesh.geometry = (this.#sewn.levels[this.#level] as Sewn['levels'][number]).geometry;
    if (this.#sheer !== null) {
      const { sewn, mesh } = this.#sheer;
      mesh.geometry = (sewn.levels[Math.min(this.#level, sewn.levels.length - 1)] as Sewn['levels'][number]).geometry;
    }
  }

  get triangles(): number {
    const of = ({ levels }: Sewn): number => (levels[this.#afar ? levels.length - 1 : Math.min(this.#level, levels.length - 1)] as Sewn['levels'][number]).triangles;
    return of(this.#sewn) + (this.#sheer === null ? 0 : of(this.#sheer.sewn));
  }

  get material(): SceneMaterial {
    return this.mesh.material;
  }

  override dispose(): void {
    super.dispose();
    this.removeFromParent();
    this.#dress.dispose();
    this.mesh.skeleton.dispose();
    this.#sheer?.mesh.skeleton.dispose();
    this.#far?.dispose();
    for (const { geometry } of [...this.#sewn.levels, ...(this.#sheer?.sewn.levels ?? [])]) geometry.dispose();
  }
}

const copied = (now: Face['now']): Face['now'] => Object.fromEntries(Object.entries(now).map(([name, is]) => [name, Array.isArray(is) ? [...is] : is])) as unknown as Face['now'];
const NOT_TURNED = new Quaternion();
const TRUNK = new Set(['waist', 'chest', 'neck', 'head', 'shoulder_r', 'shoulder_l']);
const TOUCHED = ['waist', 'chest', 'neck', 'head', 'arm_r', 'arm_l', 'fore_r', 'fore_l', 'hand_r', 'hand_l', 'index1_r', 'index1_l', 'middle1_r', 'middle1_l', 'ring1_r', 'ring1_l'] as const;
const toLocal = new Quaternion();
const q1 = new Quaternion();
const v1 = new Vector3();
