/**
 * Sounds one can see: small shapes of coloured paper that pop out of the metal.
 *
 *   const paper = new PaperSounds(stage, run, hullOf(models));
 *   paper.meets(another);                                    // another car of the same shape, or null
 *   paper.how = { when: 'near', larger: false };             // the settings of the player
 *   paper.step(dt, signals(run), view.root.matrixWorld, eye, view.isOpen('bonnet') < 0.3);
 *
 * It goes by the list of noises and by the ways through the metal, like the ears do, and by nothing
 * else. One shape for each beat, at the moment it fell; a stream for what goes on. It comes out where
 * the noise is loudest for whoever listens, which is not always where the trouble is.
 */
import { Matrix4, Vector3 } from 'three';
import { Listener } from '../../audio/machine.ts';
import type { Group, Metal } from '../../audio/machine.ts';
import { distanceGain } from '../../audio/worklet/levels.ts';
import type { NodeId, Signals } from '../../sim/index.ts';
import { RATE, luck } from '../looks/motion/twos.ts';
import type { Stage } from '../render/stage.ts';
import { Beats } from './beats.ts';
import type { Exit, Hull } from './hull.ts';
import { CUTS, PLAIN, SPLINTERS } from './shapes.ts';
import type { Cut, ShapeKind } from './shapes.ts';
import { Sheets } from './sheets.ts';
import type { Lie } from './sheets.ts';

export interface How {
  when: 'off' | 'near' | 'always';
  larger: boolean;
}

/** Metres. What is further away and not loud is for those who set it to always. */
const NEAR = 3.2;
const LOUD = 0.2;
export const MOST = 200;
/** What nobody hears past the rest, nobody sees: the same numbers as in `machine.ts`. */
const FAINT = 0.015;
const DROWNED = 0.05;
/** Share of the distance that every clue is long on top of its size. */
const LEGIBLE = 0.036;
/** At the source. Every healthy engine makes noises up to here. */
const HEALTHY = 0.13;
/** More beats a second than this are a stream to the eye. */
const BLUR = 30;

/** Shapes a second of what doesn't beat. */
const STREAMS: Partial<Readonly<Record<ShapeKind, (hz: number) => number>>> = {
  growl: (hz) => Math.min(20, Math.max(7, hz * 0.17)), hiss: () => 15, hum: () => 3.2, whine: () => 5, scrape: () => 6,
};

/** How each kind moves. Lengths in shares of the shape, times in poses of a twelfth of a second. */
interface Manner {
  poses: number;
  /** Compared with the size that its loudness gives it. */
  size: number;
  /** Shares of its length a second when it lets go of the metal, and how it falls, m/s². */
  speed: number;
  fall: number;
  /** Radians a second it turns over with, and bends by. */
  turn: number;
  curl: number;
  slit: number;
}
const MANNERS: Readonly<Record<ShapeKind, Manner>> = {
  tick: { poses: 9, size: 1, speed: 4.2, fall: 3, turn: 9, curl: 0.55, slit: 0.4 },
  knock: { poses: 9, size: 1.05, speed: 1.3, fall: 1.3, turn: 4, curl: 0.35, slit: 0.8 },
  squeal: { poses: 9, size: 1.2, speed: 2.4, fall: 0.2, turn: 4.5, curl: 0.6, slit: 0.4 },
  growl: { poses: 8, size: 0.5, speed: 5, fall: 1.7, turn: 9, curl: 0.4, slit: 0.7 },
  hiss: { poses: 10, size: 1.25, speed: 1.9, fall: -0.35, turn: 2, curl: 2.6, slit: 0.22 },
  hum: { poses: 11, size: 1.6, speed: 0.7, fall: 0, turn: 1.2, curl: 1.1, slit: 0.3 },
  whine: { poses: 9, size: 1.3, speed: 1.5, fall: 0, turn: 1.6, curl: 0.7, slit: 0.2 },
  clunk: { poses: 11, size: 1.9, speed: 0.8, fall: 1.1, turn: 3, curl: 0.3, slit: 0.9 },
  rattle: { poses: 8, size: 1, speed: 1.6, fall: 1.9, turn: 7, curl: 0.7, slit: 0.5 },
  scrape: { poses: 10, size: 1.2, speed: 1, fall: 0.9, turn: 3, curl: 1.4, slit: 0.4 },
  pop: { poses: 10, size: 1.9, speed: 1.2, fall: 0.4, turn: 3, curl: 0.3, slit: 0.9 },
  puff: { poses: 7, size: 0.62, speed: 0, fall: 0, turn: 0, curl: 0.5, slit: 0 },
  miss: { poses: 7, size: 0.68, speed: 0, fall: 0, turn: 0, curl: 0.35, slit: 0 },
};
/** Bursts out, overshoots, and is a thin edge before it is gone. The poster of milestone 0 had this one. */
const LONG = [0.62, 1.16, 1.05];
const WIDE = [0.75, 0.88, 1.12];
/** What a tick breaks into: the longest in shares of the shape, and the others in shares of that. */
const LONGEST = 0.7;
const SHORTER = [1, 0.8, 0.65, 0.5, 0.4];
/** A quick beat makes short-lived shapes: two in the air can be told apart, five are a bush. */
const lives = (kind: ShapeKind, gap: number): number =>
  // Splinters are gone before the next ones come.
  Math.min(MANNERS[kind].poses, kind === 'tick' ? Math.max(3, Math.round(gap * RATE + 0.6)) : Math.max(4, Math.round(gap * RATE * 2.2 + 1)));
/** Seconds the skin is open: until the shape has left it, but never for as long as it is shut. One counts by that. */
const open = (gap: number): number => Math.min(2.5 / RATE, gap * 0.45);
const ends = (left: number): number => (left <= 1 ? 0.3 : left <= 2 ? 0.7 : 1);

/** Puffs leave the pipe one behind the other. m/s */
const TRAIN = 0.95;

interface Piece {
  kind: ShapeKind;
  plain: boolean;
  /** Seconds since it was born. */
  age: number;
  long: number;
  at: Vector3;
  /** The skin it was born in. */
  skin: Vector3;
  x: Vector3;
  y: Vector3;
  z: Vector3;
  wide: number;
  /** Poses it lives, and seconds the cut it came out of is open. */
  poses: number;
  slit: number;
  salt: number;
}

/** What somebody who looks at an engine has already understood. */
interface Known {
  seen: number;
  loud: number;
  hz: number;
  /** Seconds since it was last heard. */
  quiet: number;
  /** For streams: how much of the next shape is due. */
  owed: number;
  node: NodeId;
}

/** A shape as it was born, for tests and for whoever wants to know what is to be seen. */
export interface Birth { kind: ShapeKind; plain: boolean; node: NodeId; ago: number; big: number; at: Vector3 }

export class PaperSounds {
  how: How = { when: 'near', larger: false };
  /** What came out in the last step. */
  readonly births: Birth[] = [];
  #metal: Metal | null = null;
  readonly #hull: Hull;
  readonly #sheets: Sheets;
  #listener = new Listener();
  #beats = new Beats();
  readonly #known = new Map<string, Known>();
  readonly #ways = new Map<NodeId, { nodes: { id: NodeId; share: number; at: Vector3 }[]; share: number; spot: Vector3 }>();
  readonly #exits = new Map<NodeId, { exit: Exit; eye: Vector3; shut: boolean; seen: number }>();
  #pieces: Piece[] = [];
  #count = 0;
  #frame = 0;
  readonly #ear = new Vector3();
  readonly #back = new Matrix4();

  /** Without a car it waits for one. */
  constructor(stage: Pick<Stage, 'materials' | 'join'>, metal: Metal | null, hull: Hull) {
    this.#metal = metal;
    this.#hull = hull;
    this.#sheets = new Sheets(stage.materials);
    stage.join(this.#sheets.paper, { casts: false });
    stage.join(this.#sheets.marks, { casts: false });
  }

  get alive(): number {
    return this.#pieces.length;
  }

  /** Another car of the same shape, or none. What is in the air came out of the one before, and is gone with it. */
  meets(metal: Metal | null): void {
    this.#metal = metal;
    [this.#listener, this.#beats, this.#pieces] = [new Listener(), new Beats(), []];
    this.births.length = 0;
    for (const known of [this.#known, this.#ways, this.#exits]) known.clear();
    this.#draw();
  }

  /** `place`: where the car stands. `eye` in the world. `shut`: whether the bonnet hides what is under it. */
  step(dt: number, signals: Signals, place: Matrix4, eye: Vector3, shut: boolean): void {
    this.births.length = 0;
    this.#frame++;
    if (this.#metal === null) return;
    for (const piece of this.#pieces) piece.age += dt;
    this.#pieces = this.#pieces.filter(({ age, poses }) => age * RATE < poses - 1e-6);
    this.#ear.copy(eye).applyMatrix4(this.#back.copy(place).invert());
    const groups = this.#listener.gather(signals, 0);
    this.#beats.frame();
    const heard = groups.map((group) => {
      const { share, spot } = this.#leaves(group.at);
      return group.loud * share * distanceGain(spot.distanceTo(this.#ear));
    });
    const floor = Math.max(FAINT, DROWNED * Math.max(0, ...heard));
    for (const known of this.#known.values()) known.quiet += dt;
    groups.forEach((group, i) => {
      // Asked for in any case, so that a beat isn't made up when it gets loud enough.
      const struck = this.#beats.of(group.note, dt);
      if (this.how.when === 'off' || !((heard[i] as number) > floor)) return;
      const known = this.#understood(group);
      this.#loudest(group, known);
      if (group.note.kind === 'miss') this.#breathe(group, known, signals, struck, dt, place, eye, shut);
      else this.#speak(group, known, struck, dt, place, eye, shut);
    });
    this.#draw();
  }

  /** Where the noises of a place get into the air, how much of them, and the middle of it all. */
  #leaves(node: NodeId) {
    let ways = this.#ways.get(node);
    if (ways === undefined) {
      const { spec: { nodes }, plan: { reach } } = this.#metal!;
      const all = [...reach.get(node) ?? []].map(([id, arrives]) => ({ id, share: arrives * nodes[id]!.air, at: new Vector3(...nodes[id]!.at) })).filter(({ share }) => share > 0);
      const spot = new Vector3();
      let sum = 0;
      for (const { share, at } of all) {
        spot.addScaledVector(at, share * share);
        sum += share * share;
      }
      if (sum > 0) spot.divideScalar(sum);
      else spot.set(...nodes[node]!.at);
      ways = { nodes: all, share: Math.max(0, ...all.map(({ share }) => share)), spot };
      this.#ways.set(node, ways);
    }
    return ways;
  }

  /** Has it changed, or was it away? Then everybody looks again. */
  #understood({ key, at, loud, note: { hz } }: Group): Known {
    const known = this.#known.get(key);
    const other = (a: number, b: number) => a > 0.01 && b > 0.01 && Math.abs(Math.log(a / b)) > 0.45;
    if (known === undefined || known.quiet > 1.5 || other(known.loud, loud) || other(known.hz, hz)) {
      const fresh: Known = { seen: 0, loud, hz, quiet: 0, owed: 1, node: known?.node ?? at };
      this.#known.set(key, fresh);
      return fresh;
    }
    known.quiet = 0;
    return known;
  }

  /** Where it arrives loudest from. It doesn't jump between two that are as loud. */
  #loudest({ at }: Group, known: Known): void {
    let [best, most] = [known.node, 0];
    for (const { id, share, at: where } of this.#leaves(at).nodes) {
      const arrives = share * distanceGain(where.distanceTo(this.#ear)) * (id === known.node ? 1.25 : 1);
      if (arrives > most) [best, most] = [id, arrives];
    }
    known.node = best;
  }

  /** One of the places it leaves from, the loud ones more often: what goes on comes from everywhere at once. */
  #anywhere({ at }: Group): NodeId {
    const all = this.#leaves(at).nodes.map(({ id, share, at: where }) => ({ id, power: (share * distanceGain(where.distanceTo(this.#ear))) ** 2 }));
    const most = Math.max(...all.map(({ power }) => power));
    const loud = all.filter(({ power }) => power > most * 0.12);
    let draw = luck(this.#count, 11) * loud.reduce((sum, { power }) => sum + power, 0);
    for (const { id, power } of loud) if ((draw -= power) <= 0) return id;
    return at;
  }

  #speak(group: Group, known: Known, struck: readonly { ago: number; loud: number }[], dt: number, place: Matrix4, eye: Vector3, shut: boolean): void {
    const { note: { kind, hz }, loud } = group;
    const plain = loud < HEALTHY;
    const stream = STREAMS[kind as ShapeKind];
    if (stream === undefined && hz * group.note.beats.length <= BLUR) {
      for (const one of struck) this.#bear(group, known, kind as ShapeKind, plain, one.loud, one.ago, known.node, place, eye, shut);
      return;
    }
    // What is healthy is said once and then only murmured.
    const rate = plain ? (known.seen < 8 ? 4 : 1.6) : stream?.(hz) ?? BLUR / 2;
    for (known.owed += rate * dt; known.owed >= 1; known.owed--) {
      this.#bear(group, known, kind as ShapeKind, plain, loud, ((known.owed - 1) / rate), this.#anywhere(group), place, eye, shut);
      known.owed -= 0.35 * (luck(this.#count, 17) - 0.5);
    }
  }

  /** The breath of the engine: a puff for each cylinder that burnt, and an empty outline for one that didn't. */
  #breathe(group: Group, known: Known, { crank, rpm, cyl }: Signals, struck: readonly { ago: number; loud: number; which: number }[], dt: number, place: Matrix4, eye: Vector3, shut: boolean): void {
    for (const { ago, loud } of struck) this.#bear(group, known, 'miss', false, loud, ago, known.node, place, eye, shut);
    const turned = (rpm / 120) * dt;
    this.#metal!.spec.engine.cylinders.forEach(({ fires }, i) => {
      if ((cyl[i]?.push ?? 0) < 0.5) return;
      // It breathes out half a turn after it fires. That is where the list has its gap, too.
      const late = ((fires + 0.5) % 2) / 2;
      const since = (((crank / 2 - late) % 1) + 1) % 1;
      if (since < turned) this.#bear(group, known, 'puff', false, group.loud, (since / turned) * dt, known.node, place, eye, shut);
    });
  }

  #exit(node: NodeId, shut: boolean): Exit {
    let known = this.#exits.get(node);
    if (known === undefined) this.#exits.set(node, (known = { exit: { at: new Vector3(), way: new Vector3(0, 1, 0) }, eye: new Vector3(Infinity), shut, seen: -1 }));
    // Looking costs a millisecond or two, so somebody who walks past gets one new place in a frame.
    const old = known.seen < 0 || known.shut !== shut || known.eye.distanceTo(this.#ear) > 0.15;
    if (old && (known.seen < 0 || this.#looked !== this.#frame)) {
      this.#looked = this.#frame;
      this.#hull.exit(from.fromArray(this.#metal!.spec.nodes[node]!.at as [number, number, number]), this.#ear, shut, known.exit);
      Object.assign(known, { shut, seen: this.#frame });
      known.eye.copy(this.#ear);
    }
    return known.exit;
  }
  #looked = -1;

  #bear(group: Group, known: Known, kind: ShapeKind, plain: boolean, loud: number, ago: number, node: NodeId, place: Matrix4, eye: Vector3, shut: boolean): void {
    const { at, way } = this.#exit(node, shut);
    const far = at.distanceTo(this.#ear);
    const share = this.#leaves(group.at).nodes.find(({ id }) => id === node)?.share ?? 0;
    const arrives = Math.min(1, loud * share * distanceGain(far));
    if (this.how.when === 'near' && far > NEAR && arrives < LOUD) return;
    // The first four are for everybody. After that it is small, unless one goes and looks.
    const habit = Math.min(1, Math.max(0, 1 - (known.seen - 3) / 6));
    const leaning = 0.7 * Math.min(1, Math.max(0, (0.95 - far) / 0.4));
    const big = Math.max(habit, leaning);
    if (kind !== 'puff') known.seen++;
    const { size } = MANNERS[kind];
    // Who stands two metres away has to find it, too: what is a clue may get small, but not a speck.
    // Puffs are many in a row, and would only hide each other. A belt runs low behind the front of the car.
    const legible = kind === 'puff' || kind === 'miss' ? 0 : LEGIBLE * Math.min(far, NEAR) * Math.sqrt(size) * (kind === 'squeal' ? 2 : 1);
    const long = (plain ? 0.012 + 0.05 * Math.sqrt(arrives) : (0.05 + 0.125 * Math.sqrt(arrives)) * (0.42 + 0.58 * big) * size + legible) * (this.how.larger ? 1.6 : 1)
      // In a stream none is as long as the one before.
      * (kind === 'hiss' ? 0.6 + 0.75 * luck(this.#count, 23) : 1);
    this.births.push({ kind, plain, node, ago, big, at: at.clone().applyMatrix4(place) });
    if (this.#pieces.length >= MOST) this.#pieces.shift();
    const n = this.#count++;
    const { hz, beats } = group.note;
    const gap = kind === 'puff' || kind === 'miss' || STREAMS[kind] !== undefined || hz <= 0 ? Infinity : 1 / (hz * Math.max(1, beats.length));
    const piece: Piece = {
      kind, plain, age: ago, long, wide: long * (1.22 - 0.45 * group.note.bright) * (n % 2 === 0 ? 1 : -1), salt: n, poses: lives(kind, gap), slit: plain || MANNERS[kind].slit === 0 ? 0 : open(gap),
      at: at.clone().applyMatrix4(place), skin: way.clone().transformDirection(place), x: new Vector3(), y: new Vector3(), z: new Vector3(),
    };
    this.#aim(piece, eye);
    this.#pieces.push(piece);
  }

  /** It springs from the skin, but never straight at the eye, where one would see it from its end. */
  #aim({ at, skin, x, y, z, salt, kind, long, plain }: Piece, eye: Vector3): void {
    to.copy(eye).sub(at).normalize();
    y.copy(skin).addScaledVector(up, 0.3).addScaledVector(to, -0.85 * Math.max(0, skin.dot(to))).normalize();
    const train = kind === 'puff' || kind === 'miss';
    // To the left and to the right in turn, never twice the same.
    const lean = train ? 0 : (salt % 2 === 0 ? 1 : -1) * (0.1 + (plain || STREAMS[kind] !== undefined ? 0.75 : 0.3) * luck(salt, 1));
    y.applyAxisAngle(to, lean);
    x.crossVectors(y, to).normalize();
    z.crossVectors(x, y);
    // What streams doesn't come out of one pinhole.
    if (STREAMS[kind] === undefined && !plain) return;
    at.addScaledVector(x, long * (kind === 'hiss' ? 1.7 : 0.8) * (luck(salt, 2) - 0.5));
    if (kind !== 'hiss') return;
    // Ribbons blow about, one towards the eye and the next away from it.
    const away = 1.1 * (luck(salt, 9) - 0.5);
    y.applyAxisAngle(x, away);
    z.applyAxisAngle(x, away);
  }

  #draw(): void {
    this.#sheets.begin();
    for (const piece of this.#pieces) {
      const { kind, plain, at, skin, x, y, z, wide, salt } = piece;
      const manner = MANNERS[kind];
      const cut = plain ? PLAIN : CUTS[kind];
      if (kind === 'puff' || kind === 'miss') {
        // The one thing that flies smoothly: at twelve pictures a second nobody could count the gaps.
        const grown = 0.75 + 0.55 * Math.min(1, piece.age / 0.35);
        // Each goes its own way a little, or they are beads on a string.
        lie.at.copy(at).addScaledVector(y, TRAIN * piece.age + 0.01).addScaledVector(x, 0.16 * (luck(salt, 7) - 0.5) * piece.age).addScaledVector(up, (0.3 + 0.35 * luck(salt, 8)) * piece.age * piece.age);
        const thin = ends(piece.poses - piece.age * RATE);
        Object.assign(lie, { x, y, z, long: piece.long * grown * thin, wide: wide * grown * thin, curl: 0.5, twist: 0.3 * (luck(salt, 4) - 0.5) });
        this.#sheets.lay(cut, lie);
        continue;
      }
      const pose = Math.floor(piece.age * RATE + 1e-6);
      const splinters = kind === 'tick' && !plain;
      const free = Math.max(0, pose - (splinters ? 0 : 2)) / RATE;
      if (!(splinters ? this.#scatter(piece, pose) : this.#fly(piece, cut, pose, free))) break;
      if (piece.age < piece.slit) {
        const gapes = 1 - 0.8 * (piece.age / piece.slit) ** 3;
        S.crossVectors(skin, z).normalize();
        if (S.lengthSq() < 0.5) S.copy(x);
        T.crossVectors(skin, S);
        this.#sheets.cut(at, S.multiplyScalar(piece.long * manner.slit * 0.62), T.multiplyScalar(piece.long * 0.085 * gapes), skin, piece.long * 0.085 * gapes, cut.colour);
      }
      if (!plain && pose > 0) {
        // Its shadow stays on the skin, and gets paler and wider the further it flies.
        const off = Math.min(3, Math.floor(free * 6));
        spot.copy(at).addScaledVector(skin, 0.003).addScaledVector(x, piece.long * 0.12);
        S.crossVectors(skin, z).normalize();
        T.crossVectors(skin, S);
        this.#sheets.mark(spot, S.multiplyScalar(piece.long * (0.3 + 0.08 * off)), T.multiplyScalar(piece.long * (0.26 + 0.08 * off)), skin, off);
      }
    }
    this.#sheets.end();
  }

  /** One sheet: springs up, lets go, turns over. False if there is no more room. */
  #fly({ kind, long: full, poses, at, x, y, z, wide, salt }: Piece, cut: Cut, pose: number, free: number): boolean {
    const manner = MANNERS[kind];
    const flown = full * manner.speed * (1 - Math.exp(-free * 4.5)) / 4.5;
    const thin = ends(poses - pose);
    // Turns over round an axis of its own, somewhere between its length and its width.
    const turn = free * manner.turn * (0.75 + 0.5 * luck(salt, 5)) * (salt % 3 === 0 ? -1 : 1);
    axis.copy(y).multiplyScalar(0.55 + 0.45 * luck(salt, 6)).addScaledVector(x, 0.75).normalize();
    X.copy(x).applyAxisAngle(axis, turn);
    Y.copy(y).applyAxisAngle(axis, turn);
    Z.copy(z).applyAxisAngle(axis, turn);
    const long = full * (LONG[pose] ?? 1) * (0.55 + 0.45 * thin);
    const flutter = Math.sin(pose * 1.9 + salt) * Math.min(1, free * 4);
    // It turns about its middle, but it was born at its end.
    lie.at.copy(at).addScaledVector(y, flown + full * 0.5 * (LONG[pose] ?? 1)).addScaledVector(x, flutter * full * 0.09)
      .addScaledVector(up, -0.5 * manner.fall * free * free).addScaledVector(Y, -long * 0.5);
    Object.assign(lie, { x: X, y: Y, z: Z, long, wide: wide * (WIDE[pose] ?? 1) * thin, curl: manner.curl * (pose < 2 ? 0.25 : 1 + 0.5 * flutter), twist: 0.5 * flutter });
    return this.#sheets.lay(cut, lie);
  }

  /**
   * What a tick throws up: a handful of splinters. For two poses they stand in the wound with their
   * feet together, and one reads "from here". Then each flies and turns for itself.
   */
  #scatter({ kind, long: full, poses, at, x, y, z, wide, salt }: Piece, pose: number): boolean {
    const manner = MANNERS[kind];
    const many = luck(salt, 21) < 0.3 ? 4 : 5;
    const t = Math.max(0, pose - 1) / RATE;
    const grown = pose === 0 ? 0.8 : pose === 1 ? 1.08 : pose >= poses - 1 ? 0.75 : 1;
    for (let i = 0; i < many; i++) {
      const own = (k: number): number => luck(salt * 5 + i, k);
      const long = full * LONGEST * (SHORTER[i] as number) * (0.94 + 0.12 * own(1)) * grown;
      // Beside each other in no order, at uneven angles, one towards the eye and the next away from it.
      const place = ((i * 2 + salt) % many) - (many - 1) / 2 + 0.7 * (own(2) - 0.5);
      const near = (i + salt) % 2 === 0 ? 1 : -1;
      const lean = near > 0 ? 0.1 + 0.35 * own(3) : -0.2 - 0.5 * own(3);
      Y.copy(y).applyAxisAngle(z, -0.46 * place).applyAxisAngle(x, lean);
      // Turned a little round its own length, no two alike.
      axis.copy(Y);
      Z.crossVectors(X.copy(x).applyAxisAngle(z, -0.46 * place), Y).normalize().applyAxisAngle(axis, 1.2 * (own(4) - 0.5));
      lie.at.copy(at);
      if (t > 0) {
        lie.at.addScaledVector(Y, full * manner.speed * (0.75 + 0.5 * own(5)) * (1 - Math.exp(-6 * t)) / 6 + long * 0.5).addScaledVector(up, -0.5 * manner.fall * t * t);
        axis.multiplyScalar(0.7).addScaledVector(x, own(6) - 0.5).addScaledVector(z, 0.8 * (own(7) - 0.5)).normalize();
        const turn = (own(8) < 0.5 ? -1 : 1) * t * manner.turn * (0.5 + 0.7 * own(9));
        Y.applyAxisAngle(axis, turn);
        Z.applyAxisAngle(axis, turn);
        lie.at.addScaledVector(Y, -0.5 * long);
      }
      X.crossVectors(Y, Z);
      // All of them are bent, 40 to 70 degrees, so light runs over them.
      const curl = (own(10) < 0.7 ? near : -near) * (0.7 + 0.52 * own(11));
      Object.assign(lie, { x: X, y: Y, z: Z, long, wide: Math.sign(wide) * long, curl, twist: 0.7 * (own(12) - 0.5) });
      if (!this.#sheets.lay(SPLINTERS[Math.floor(own(13) * SPLINTERS.length)] as Cut, lie)) return false;
    }
    return true;
  }

  dispose(): void {
    this.#pieces = [];
    this.#sheets.dispose();
  }
}

const up = new Vector3(0, 1, 0);
const [to, from, axis, spot, S, T, X, Y, Z] = Array.from({ length: 9 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const lie: Lie = { at: new Vector3(), x: X, y: Y, z: Z, long: 1, wide: 1, curl: 0, twist: 0 };
