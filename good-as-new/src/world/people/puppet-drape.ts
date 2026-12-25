/**
 * Cloth that hangs from somebody and goes its own way: the skirt of a wedding dress, a veil.
 *
 * What is drawn is sewn from layers and has thousands of points. What moves is a coarse net of knots
 * below it, a few columns wide and a few rows long, each of them a bone of the pack: `skirt_3_2` is the
 * second knot down in the fourth column. The upper edge is held by the body. Everything else falls,
 * is as long as it is, keeps out of legs, seat and floor, and comes a little too late, twelve times a second.
 *
 * A hand can take hold of it (`hold`), and then the cloth hangs from the hand. It can be shut into a
 * room, which is what a car is to a skirt (`room`), and most of it can be left outside (`spill`).
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Moves, Seat } from './puppet-moves.ts';
import { SIDES, way } from './puppet-rig.ts';
import type { Joint, Rig, Side } from './puppet-rig.ts';

/** What the pack says on the node of the cloth. */
export interface DrapeProps {
  /** Its name before the numbers of the knots. */
  net: string;
  columns: number;
  rows: number;
  /** A skirt goes all the way round, a veil doesn't. */
  round: boolean;
  /** Where the upper edge is held, three numbers for each column, as modelled. */
  band: readonly number[];
  /** What holds it, and how much of it. */
  by: Readonly<Record<string, number>>;
  /** How much each row wants to stand as it was sewn, 0 to 1: petticoats, starch. */
  starch: readonly number[];
  /** A bone that slides with the band: a comb in hair that somebody laughs under. */
  hinge?: string;
}

/** A round piece of body the cloth has to go round: from `a` to `b`, metres in the room. */
interface Round {
  readonly a: Vector3;
  readonly b: Vector3;
  readonly was: readonly [Vector3, Vector3];
  r: number;
}

/** A box that cloth can't leave, in the room: turned by `yaw` about `at`. */
export interface Room {
  readonly at: Vector3;
  readonly yaw: number;
  readonly low: Vector3;
  readonly high: Vector3;
}

/** What there is of it round the `seat` of a car: the door is on the left, the pedals in front. */
export const cabin = ({ at, yaw }: Seat): Room => ({ at: at.clone(), yaw, low: new Vector3(-0.38, -0.11, -0.62), high: new Vector3(0.36, 1, 0.2) });

/** What a veil stays behind, however far somebody bends: head and trunk. Metres from their joints, as wide and as deep as that. */
const BACKS = [
  { joint: 'head', low: -0.08, high: 0.24, half: 0.1, back: 0.085 },
  { joint: 'chest', low: -0.32, high: 0.2, half: 0.17, back: 0.07 },
] as const;

const STEPS = 4;
const ROUNDS = 7;
const GRAVITY = 9.81;
/** Into so many slices a leg is cut to see what of it is as high as a knot. */
const SLICES = 5;
/** A pose is a twelfth of a second. */
const POSE = 1 / 12;
/** Metres that a body may go in one pose before it counts as put somewhere else. */
const FAR = 0.7;
/** From the belt to the knees of somebody who sits it is as far as this row; the next one hangs down before them. */
const LAP = 2;
/** What people sit on is as big as that, metres from its middle. */
const STOOL = 0.26;
/** Metres that a sill is wide. */
const SILL = 0.09;
const DEG = 180 / Math.PI;
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

export class Drape {
  readonly #rig: Rig;
  readonly #props: DrapeProps;
  readonly #knots: readonly (readonly Joint[])[];
  readonly #holders: readonly (readonly [Joint, number])[];
  readonly #band: readonly Vector3[];
  readonly #restTurns: readonly (readonly Quaternion[])[];
  /** Places in the room, now and a moment ago; row 0 is the band. */
  readonly #p: Vector3[][];
  readonly #was: Vector3[][];
  readonly #rest: Vector3[][];
  readonly #bandWas: Vector3[];
  readonly #rounds: Round[] = [];
  readonly #hands: Record<Side, { share: number; at: Vector3; column: number }> = { r: { share: 0, at: new Vector3(), column: 0 }, l: { share: 0, at: new Vector3(), column: 0 } };
  readonly #root = new Vector3();
  /** What the band slides with, and where that was sewn. */
  readonly #hinge: { joint: Joint; at: Vector3 } | null;
  #yaw = 0;
  #lies = false;
  /** Where cloth has to stay, in a car. */
  room: Room | null = null;
  /** How much of it hangs out of the door all the same, 0 to 1, and which side that is on in the room. */
  spill = 0;
  /** How far the band has slid off what holds it, 0 to 1: a veil. */
  slips = 0;

  /** `props` as the pack has them on the node of the cloth. */
  constructor(rig: Rig, props: DrapeProps) {
    this.#rig = rig;
    this.#props = props;
    const { net, columns, rows, band, by, hinge } = props;
    this.#hinge = hinge === undefined ? null : { joint: rig.joint(hinge), at: rig.joint(hinge).offset.clone() };
    const each = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));
    this.#knots = each(columns, (c) => each(rows, (r) => rig.joint(`${net}_${c}_${r + 1}`)));
    this.#holders = Object.entries(by).map(([name, share]) => [rig.joint(name), share] as const);
    this.#band = each(columns, (c) => new Vector3(band[c * 3], band[c * 3 + 1], band[c * 3 + 2]));
    this.#rest = each(columns, (c) => [(this.#band[c] as Vector3).clone(), ...(this.#knots[c] as Joint[]).map(({ rest }) => rest.at.clone())]);
    this.#p = this.#rest.map((column) => column.map((at) => at.clone()));
    this.#was = this.#rest.map((column) => column.map((at) => at.clone()));
    this.#bandWas = this.#band.map((at) => at.clone());
    this.#restTurns = each(columns, (c) => each(rows, (r) => this.#turnAt(this.#rest, c, r + 1).clone()));
    const round = (...names: [Joint | null, Joint | null][]) => names.forEach(([a, b]) => a !== null && b !== null && this.#rounds.push({ a: new Vector3(), b: new Vector3(), was: [new Vector3(), new Vector3()], r: 0 }));
    round(...this.#bodies().map(([a, b]): [Joint, Joint] => [a, b]));
  }

  /** What it has to go round: legs under a skirt, head, back and shoulders under a veil. */
  #bodies(): [Joint, Joint, number][] {
    const joint = (name: string) => this.#rig.joint(name);
    if (this.#props.round) return SIDES.flatMap((side): [Joint, Joint, number][] => [[joint(`thigh_${side}`), joint(`shin_${side}`), 0.1], [joint(`shin_${side}`), joint(`foot_${side}`), 0.066], [joint(`foot_${side}`), joint(`toe_${side}`), 0.07]]);
    return [[joint('head'), joint('head'), 0.142], [joint('chest'), joint('neck'), 0.125], [joint('waist'), joint('chest'), 0.155], [joint('arm_r'), joint('arm_l'), 0.1], ...SIDES.map((side): [Joint, Joint, number] => [joint(`arm_${side}`), joint(`fore_${side}`), 0.105])];
  }

  /** A hand takes hold of it, or lets go: `share` 0 to 1 of the way from where the cloth is to the hand. */
  hold(side: Side, share: number): void {
    const hand = this.#hands[side];
    if (hand.share === 0 && share > 0) hand.column = this.#before(side);
    hand.share = share;
  }

  holds(side: Side): number {
    return this.#hands[side].share;
  }

  /** The column in front of a hand. */
  #before(side: Side): number {
    const { columns } = this.#props;
    let [best, near] = [0, Infinity];
    for (let c = 0; c < columns; c++) {
      const { x, z } = this.#rest[c]?.[1] as Vector3;
      const off = Math.abs(((Math.atan2(way(side) * x, -z) * DEG) - 48));
      if (off < near) [best, near] = [c, off];
    }
    return best;
  }

  /** One picture further. The rig stands where it will be drawn; hands and legs are where they are. */
  pass(moves: Moves, toRoom: Quaternion, poses: number): void {
    this.#follow(moves, toRoom);
    const jumped = this.#root.distanceTo(moves.root) > FAR || Math.abs(this.#yaw - moves.yaw) > 80;
    this.#root.copy(moves.root);
    this.#yaw = moves.yaw;
    if (poses <= 0 || jumped || !this.#lies) this.#settle(moves, toRoom);
    else {
      const steps = Math.max(1, Math.ceil(STEPS * poses));
      const dt = (POSE * poses) / steps;
      for (let i = 1; i <= steps; i++) this.#step(moves, toRoom, i / steps, dt, 0.985);
    }
    this.#bandWas.forEach((at, c) => at.copy(this.#bandNow[c] as Vector3));
    for (const { a, b, was } of this.#rounds) {
      was[0].copy(a);
      was[1].copy(b);
    }
    this.#write(toRoom, moves.root);
  }

  /** From how it was sewn until it hangs. */
  #settle(moves: Moves, toRoom: Quaternion): void {
    for (const [c, column] of this.#p.entries()) {
      for (const [r, at] of column.entries()) {
        at.copy(this.#sewn(c, r, toRoom));
        (this.#was[c]?.[r] as Vector3).copy(at);
      }
    }
    this.#bandWas.forEach((at, c) => at.copy(this.#bandNow[c] as Vector3));
    for (const { a, b, was } of this.#rounds) {
      was[0].copy(a);
      was[1].copy(b);
    }
    for (let i = 0; i < 26; i++) this.#step(moves, toRoom, 1, POSE / STEPS, 0.9);
    this.#lies = true;
  }

  readonly #bandNow: Vector3[] = [];
  /** A skirt goes round this, and each of its columns hangs on that side of it. */
  readonly #middle = new Vector3();
  readonly #outward: Vector3[] = [];

  readonly #backs = BACKS.map(() => ({ at: new Vector3(), turn: new Quaternion() }));

  /** Where the body holds it, and where the body is. */
  #follow({ root }: Moves, toRoom: Quaternion): void {
    if (this.#hinge !== null) {
      // Back over the crown, and down.
      const { joint, at } = this.#hinge;
      joint.turn.setFromAxisAngle(RIGHT, 0.7 * this.slips);
      joint.offset.copy(at).addScaledVector(SLID, this.slips);
      this.#rig.follow(joint);
    }
    this.#band.forEach((at, c) => {
      const now = this.#bandNow[c] ??= new Vector3();
      now.set(0, 0, 0);
      for (const [joint, share] of this.#holders) {
        now.addScaledVector(v1.copy(at).sub(joint.rest.at).multiplyScalar(joint.size).applyQuaternion(joint.world).add(joint.at), share);
      }
      now.applyQuaternion(toRoom).add(root);
    });
    if (this.#props.round) for (const side of SIDES) this.#rig.follow(this.#rig.joint(`toe_${side}`));
    this.#bodies().forEach(([from, to, r], i) => {
      const round = this.#rounds[i] as Round;
      round.a.copy(from.at);
      round.b.copy(to.at);
      // A shoe goes on beyond the joint of its toes.
      if (to.name.startsWith('toe_')) round.b.addScaledVector(v1.copy(to.at).sub(from.at), 0.55);
      if (from === to) {                                         // a skull lies above and before its joint
        round.a.add(v1.set(0, 0.115, -0.05).applyQuaternion(from.world));
        round.b.copy(round.a);
      }
      round.a.applyQuaternion(toRoom).add(root);
      round.b.applyQuaternion(toRoom).add(root);
      round.r = r;
    });
    if (this.#props.round) {
      const [one, two] = [this.#rounds[0] as Round, this.#rounds[3] as Round];
      this.#middle.copy(one.a).add(two.a).multiplyScalar(0.5);
      this.#rest.forEach(([, first], c) => {
        const out = this.#outward[c] ??= new Vector3();
        out.copy(first as Vector3).setY(0).applyQuaternion(toRoom).setY(0).normalize();
      });
    }
    if (!this.#props.round) {
      BACKS.forEach(({ joint }, i) => {
        const { at, world } = this.#rig.joint(joint);
        const now = this.#backs[i] as { at: Vector3; turn: Quaternion };
        now.at.copy(at).applyQuaternion(toRoom).add(root);
        now.turn.copy(toRoom).multiply(world);
      });
    }
    for (const side of SIDES) {
      const { at, bone } = { at: this.#hands[side].at, bone: this.#rig.joint(`hand_${side}`) };
      at.copy(PALM).applyQuaternion(q1.copy(bone.world).multiply(bone.rest.turn)).add(bone.at).applyQuaternion(toRoom).add(root);
    }
  }

  /** Where a knot would be if the cloth were stiff: below the band as it was sewn, upright. */
  #sewn(c: number, r: number, toRoom: Quaternion): Vector3 {
    const [rest, band] = [this.#rest[c]?.[r] as Vector3, this.#rest[c]?.[0] as Vector3];
    const now = this.#bandNow[c] as Vector3;
    return v2.copy(rest).sub(band).applyQuaternion(toRoom).add(now);
  }

  #step(moves: Moves, toRoom: Quaternion, t: number, dt: number, keeps: number): void {
    const { columns, rows, round, starch } = this.#props;
    const floor = moves.root.y + 0.012;
    for (let c = 0; c < columns; c++) {
      const [now, was] = [this.#p[c] as Vector3[], this.#was[c] as Vector3[]];
      (now[0] as Vector3).lerpVectors(this.#bandWas[c] as Vector3, this.#bandNow[c] as Vector3, t);
      for (let r = 1; r <= rows; r++) {
        const [p, old] = [now[r] as Vector3, was[r] as Vector3];
        v1.copy(p).sub(old).multiplyScalar(keeps);
        // What lies on the floor is dragged along, it doesn't slide.
        if (p.y < floor + 0.006) v1.multiplyScalar(0.55);
        old.copy(p);
        p.add(v1);
        p.y -= GRAVITY * dt * dt;
        // Petticoats: it wants to stand as it was sewn, and less so the further down it is.
        p.lerp(this.#sewn(c, r, toRoom), (starch[r - 1] ?? 0) * (1 - 0.9 * this.#bunched(c, r)));
      }
    }
    for (let i = 0; i < ROUNDS; i++) {
      for (let c = 0; c < columns; c++) {
        for (let r = 1; r <= rows; r++) this.#apart(c, r - 1, c, r, r === 1 ? 0 : 0.5, 0.35);
        if (c + 1 < columns || round) for (let r = 1; r <= rows; r++) this.#apart(c, r, (c + 1) % columns, r, 0.5, 0.10 * (1 - Math.max(this.#bunched(c, r), this.#bunched((c + 1) % columns, r))));
      }
      this.#pinned();
      for (const [c, column] of this.#p.entries()) {
        for (let r = 1; r <= rows; r++) this.#clear(column[r] as Vector3, c, r, moves, floor, t);
        // A knee or a shoe is narrow enough to slip through between two knots.
        if (!round || i % 2 === 0) continue;
        for (let r = 2; r <= rows; r++) this.#between(c, r, (c + 1) % columns, r, t);
        // And a knee that is bent comes up between two rows.
        if (moves.seated > 0.2) for (let r = LAP; r <= LAP + 1; r++) this.#between(c, r - 1, c, r, t);
      }
    }
  }

  /** Two knots are never further apart than the cloth between them, and rather not much nearer. */
  #apart(c: number, r: number, c2: number, r2: number, first: number, folds: number): void {
    const [a, b] = [this.#p[c]?.[r] as Vector3, this.#p[c2]?.[r2] as Vector3];
    const long = (this.#rest[c]?.[r] as Vector3).distanceTo(this.#rest[c2]?.[r2] as Vector3);
    v1.copy(b).sub(a);
    const now = Math.max(v1.length(), 1e-5);
    const off = ((now - long) / now) * (now > long ? 1 : folds);
    a.addScaledVector(v1, off * first);
    b.addScaledVector(v1, -off * (1 - first));
  }

  /** 0 to 1: how much of a knot is in a fist or hangs below one. Starch is of no use there, and folds lie on each other. */
  #bunched(c: number, r: number): number {
    const { columns, rows } = this.#props;
    let most = 0;
    if (r < rows - 2) return 0;
    for (const side of SIDES) {
      const { share, column } = this.#hands[side];
      if (share <= 0) continue;
      const off = Math.abs(c - column);
      most = Math.max(most, share * clamp(1.5 - Math.min(off, columns - off) * 0.5, 0, 1));
    }
    return most;
  }

  /** What hands have taken hold of: a fold, with a knot on either side drawn into it. */
  #pinned(): void {
    const { columns, rows } = this.#props;
    const row = Math.max(1, rows - 2);
    for (const side of SIDES) {
      const { share, at, column } = this.#hands[side];
      if (share <= 0) continue;
      (this.#p[column]?.[row] as Vector3).lerp(at, share);
      for (const beside of [-1, 1]) {
        const p = this.#p[(column + beside + columns) % columns]?.[row] as Vector3;
        const long = (this.#rest[column]?.[row] as Vector3).distanceTo(this.#rest[(column + beside + columns) % columns]?.[row] as Vector3);
        v1.copy(p).sub(at);
        // The fold is bigger than a fist, so its neighbours come up too.
        const most = long * (1 - 0.72 * share);
        if (v1.length() > most) p.copy(at).addScaledVector(v1.normalize(), most);
        // And what is below a fist hangs from it in one bunch.
        for (let r = row + 1; r <= rows; r++) {
          const [q, middle] = [this.#p[(column + beside + columns) % columns]?.[r] as Vector3, this.#p[column]?.[r] as Vector3];
          const wide = long * (0.42 + 0.2 * (r - row));
          v1.copy(q).sub(middle).setY(0);
          if (v1.length() > wide) q.addScaledVector(v1.normalize(), (wide - Math.hypot(q.x - middle.x, q.z - middle.z)) * 0.5 * share);
        }
      }
    }
  }

  /** What pushes the cloth halfway between two knots takes both of them along. */
  #between(c: number, r: number, c2: number, r2: number, t: number): void {
    const [a, b] = [this.#p[c]?.[r] as Vector3, this.#p[c2]?.[r2] as Vector3];
    v6.copy(a).add(b).multiplyScalar(0.5);
    v7.copy(v6);
    this.#outOf(v7, v8.copy(this.#outward[c] as Vector3).add(this.#outward[c2] as Vector3).normalize(), r, t);
    v7.sub(v6);
    a.add(v7);
    b.add(v7);
  }

  /**
   * Out of the body. A veil goes the shortest way. Legs are inside a skirt, all of them, so cloth that is
   * behind a shin has to come round to the front of it again: `out` is the way there.
   */
  #outOf(p: Vector3, out: Vector3 | null, row: number, t: number): void {
    for (const { a, b, was, r } of this.#rounds) {
      const [from, to] = [v3.lerpVectors(was[0], a, t), v4.lerpVectors(was[1], b, t)];
      const along = v5.copy(to).sub(from);
      const long = Math.max(along.length(), 1e-4);
      const k = clamp(v1.copy(p).sub(from).dot(along) / (long * long), 0, 1);
      const lies = Math.abs(along.y) / long < 0.55;
      const over = lies && p.y > from.y + along.y * k;
      if (out !== null && lies && row <= LAP && along.x * out.x + along.z * out.z > 0.25 * long) this.#lap(p, from, along, r);
      else if (out !== null && !over) this.#round(p, out, from, along, r);
      else {
        const off = v1.copy(p).sub(from.addScaledVector(along, k));
        const far = off.length();
        if (far < r) p.addScaledVector(off, (r - far) / Math.max(far, 1e-5));
      }
    }
  }

  /** Whoever sits has the front of it lying on her legs, and falling over her knees. */
  #lap(p: Vector3, from: Vector3, along: Vector3, r: number): void {
    const flat = Math.hypot(along.x, along.z);
    const [dx, dz] = [p.x - from.x, p.z - from.z];
    const k = (dx * along.x + dz * along.z) / (flat * flat);
    const beside = Math.abs(dx * along.z - dz * along.x) / flat;
    if (k < -0.1 || k > 1.12 || beside >= r) return;
    p.y = Math.max(p.y, from.y + along.y * Math.min(k, 1) + Math.sqrt(r * r - beside * beside));
  }

  /** Seen from above: past every slice of this leg that lies at its height. */
  #round(p: Vector3, out: Vector3, from: Vector3, along: Vector3, r: number): void {
    const { x, z } = this.#middle;
    for (let i = 0; i <= SLICES; i++) {
      const k = i / SLICES;
      const high = from.y + along.y * k - p.y;
      if (Math.abs(high) >= r) continue;
      const wide = r * r - high * high;
      const [ex, ez] = [from.x + along.x * k - x, from.z + along.z * k - z];
      const ahead = ex * out.x + ez * out.z;
      const beside = ex * ex + ez * ez - ahead * ahead;
      if (beside >= wide || ahead < -0.02) continue;
      const short = ahead + Math.sqrt(wide - beside) - ((p.x - x) * out.x + (p.z - z) * out.z);
      if (short > 0) p.addScaledVector(out, short);
    }
  }

  /** Whoever looks at her own hands has her veil on her back all the same, and not before her face. */
  #behind(p: Vector3): void {
    for (const [i, { low, high, half, back }] of BACKS.entries()) {
      const { at, turn } = this.#backs[i] as { at: Vector3; turn: Quaternion };
      v1.copy(p).sub(at).applyQuaternion(q1.copy(turn).invert());
      if (v1.y < low || v1.y > high || Math.abs(v1.x) > half) continue;
      const least = back * Math.sqrt(1 - (v1.x / half) ** 2);
      if (v1.z < least) p.addScaledVector(v3.set(0, 0, 1).applyQuaternion(turn), least - v1.z);
    }
  }

  /** Out of the body, up from the floor and the seat, and into the room it is shut in. */
  #clear(p: Vector3, column: number, row: number, moves: Moves, floor: number, t: number): void {
    this.#outOf(p, this.#props.round ? this.#outward[column] as Vector3 : null, row, t);
    if (this.#props.round && moves.seated > 0.2) {
      const { x, y, z } = this.#middle;
      const far = Math.hypot(p.x - x, p.z - z);
      const high = y - 0.065;
      if (far < STOOL && p.y < high) {
        // What she sits on is under her. The rest hangs round the stool; in a car the seat goes on on both sides.
        if (row === 1 || this.room !== null) p.y = high;
        else p.addScaledVector(this.#outward[column] as Vector3, STOOL - far);
      }
    }
    if (!this.#props.round) this.#behind(p);
    if (p.y < floor) p.y = floor;
    if (this.room === null) return;
    const { at, yaw, low, high } = this.room;
    const [c, s] = [Math.cos(yaw / DEG), Math.sin(yaw / DEG)];
    const [dx, dz] = [p.x - at.x, p.z - at.z];
    let [x, z] = [c * dx - s * dz, s * dx + c * dz];
    // Through the open door it hangs out, and lies over the sill.
    // Those folds that are on that side anyway, and the more of them the less she has pulled in yet.
    const out = this.#outward[column];
    const side = out === undefined ? 0 : -(c * out.x - s * out.z);
    if (row >= 3 && side > 1 - 0.8 * this.spill) x = Math.min(x, low.x - 0.05 - 0.07 * (row - 3));
    x = clamp(x, low.x - this.spill * 0.42, high.x);
    z = clamp(z, low.z, high.z - (x < low.x ? 0.14 : 0));
    // Over the sill, and down on the other side of it.
    if (x > low.x - SILL) p.y = at.y + clamp(p.y - at.y, low.y + (x < low.x ? 0.03 : 0), high.y);
    p.x = at.x + c * x + s * z;
    p.z = at.z - s * x + c * z;
  }

  /** How the cloth lies at a knot: along the row, downwards, and out of it. */
  #turnAt(net: readonly (readonly Vector3[])[], c: number, r: number): Quaternion {
    const { columns, rows, round } = this.#props;
    const beside = (by: number): Vector3 => net[round ? (c + by + columns) % columns : clamp(c + by, 0, columns - 1)]?.[r] as Vector3;
    const column = net[c] as Vector3[];
    const down = v3.copy(column[Math.min(rows, r + 1)] as Vector3).sub(column[r - 1] as Vector3).normalize();
    const along = v4.copy(beside(1)).sub(beside(-1));
    along.addScaledVector(down, -along.dot(down)).normalize();
    return q2.setFromRotationMatrix(m1.makeBasis(along, down, v5.crossVectors(along, down)));
  }

  /** Every knot as a bone below the hips. */
  #write(toRoom: Quaternion, root: Vector3): void {
    const back = q3.copy(toRoom).invert();
    this.#knots.forEach((column, c) => column.forEach((joint, r) => {
      const parent = joint.parent as Joint;
      const above = q4.copy(parent.world).invert();
      const turn = this.#turnAt(this.#p, c, r + 1).multiply(q5.copy(this.#restTurns[c]?.[r] as Quaternion).invert());
      joint.offset.copy(this.#p[c]?.[r + 1] as Vector3).sub(root).applyQuaternion(back).sub(parent.at).applyQuaternion(above);
      joint.turn.copy(above).multiply(back).multiply(turn);
      this.#rig.follow(joint);
    }));
  }
}

const RIGHT = new Vector3(1, 0, 0);
const SLID = new Vector3(0.012, -0.045, 0.075);
/** The middle of a palm, from the wrist, as the bone of a hand has its axes. */
const PALM = new Vector3(0, 0.075, 0.03);
const m1 = new Matrix4();
const [q1, q2, q3, q4, q5] = Array.from({ length: 5 }, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];
const [v1, v2, v3, v4, v5, v6, v7, v8] = Array.from({ length: 8 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
