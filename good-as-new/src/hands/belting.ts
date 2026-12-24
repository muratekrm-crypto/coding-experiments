/**
 * Belt and alternator together: swinging the one tightens the other, and neither comes off before
 * its turn. Here is what a press on them means, and the two jobs that belong to the belt.
 */
import { Matrix4, Plane, Quaternion, Ray, Vector2, Vector3 } from 'three';
import type { Press } from '../input/gestures/types.ts';
import type { Player } from '../world/camera/player.ts';
import type { Stage } from '../world/render/stage.ts';
import { palmAt } from './arm.ts';
import { leanBy } from './bay.ts';
import type { Bay } from './bay.ts';
import { Belt } from './belt.ts';
import type { Round } from './belt.ts';
import type { Bolt } from './bolts.ts';
import { Craning } from './craning.ts';
import { Wobble, clamp, soft } from './ease.ts';
import { BELT, HAND, HELD } from './feel.ts';
import { Finding } from './finding.ts';
import { FINGER, PINCH, STRAP, TIP } from './holds.ts';
import type { Goal, Job } from './job.ts';
import type { CarMachine } from './machine.ts';
import type { Model } from './model.ts';
import { Alternator, Moving } from './part.ts';
import { AHEAD, RIGHT, STAND } from './stand.ts';
import type { Work } from './work.ts';

const DEGREE = Math.PI / 180;
/**
 * The hand that tests the belt is on its far side, as the player sees it, and reaches back over it with one finger, so
 * that it hides nothing of what the finger does. The way its back faces and its arm goes off: as shares of the push, of
 * the player's right, and of the way to the eye.
 */
const PRESSES = { back: [-0.63, -0.44, 0.65], fore: [0.45, 0.54, 0.71] } as const;
/** How far beside the middle of the rubber the tip of that finger is, against the push. */
const HOOKS = 0.006;
/** The way the back of a hand faces that pinches. */
const PINCHES = new Vector3(-0.8, 0.4, 0.35);
/** How far the shoulder comes along for the one and for the other, and where the elbow goes: over the front of the car, not through it. */
const TOUCHING = { lean: [0.1, 0.1, 0], elbow: 15 } as const;
const PINCHING = { lean: [0, 0.2, 0], elbow: -15 } as const;
/** Turns of the lever, and seconds, after which the rules hear again where it stands. An ear is no finer than that. */
const TELLS = { by: 0.02, every: 0.05 } as const;
/** Where the loose end hangs when it is over nothing. */
const HANGS: Round = { x: -0.106, y: 0.162, r: 0.03 };

interface Props {
  readonly pulleys: readonly (Round & { slot: string })[];
  readonly width: number;
  readonly thick: number;
  readonly swing_at: readonly [number, number];
}

export class Belting {
  readonly alternator: Alternator;
  readonly belt: Belt;
  readonly work: Work;
  readonly machine: CarMachine;
  /** Turns of the lever while a hand is on it. */
  lever: number | null = null;
  /** The loose end, while a hand has it. */
  end: { x: number; y: number } | null = null;
  readonly #bay: Bay;
  readonly #player: Player;
  readonly #pulley: Round;
  readonly #pivot: readonly [number, number];
  readonly #frame = new Matrix4();
  #rests = 0;
  /** Seconds since the rules last heard where the alternator stands. */
  #told = 0;
  readonly #cursor = new Vector2();
  /** The head goes after a finger that feels for something it can't see. */
  readonly craning: Craning;
  #job: Moving | Lever | Pinch | null = null;

  constructor(stage: Stage, bay: Bay, work: Work, machine: CarMachine, player: Player, model: Model) {
    [this.#bay, this.work, this.machine, this.#player] = [bay, work, machine, player];
    this.craning = new Craning(work, player.rig);
    this.alternator = new Alternator(bay);
    const { pulleys, width, thick, swing_at } = model.props('slot:belt') as unknown as Props;
    const [crank, pump, last] = [pulleys[0]!, pulleys[1]!, pulleys[2]!];
    this.#pulley = last;
    this.#pivot = swing_at;
    this.belt = new Belt(stage, [crank, pump], last, { long: Belt.round([crank, pump], last), wide: width, thick, z: 0 });
    const { mesh } = this.belt;
    stage.join(mesh);
    mesh.position.copy(model.node('slot:belt').position);
    bay.mounts.engine.object.add(mesh);
    work.holds = ({ spot: { id } }) => id.startsWith('alt_') && this.on;
    work.sets = ({ spot: { id } }) => id.startsWith('alt_');
    work.away = ({ spot: { id } }) => id.startsWith('alt_') && this.alternator.place !== 'on';
    this.alternator.lean.value = this.alternator.stands = this.#angle(this.adjust);
    this.step(0);
    this.#listen();
  }

  /** As the rules have it now, at once. */
  recall(): void {
    const { alternator, belt, work } = this;
    this.#job = null;
    this.lever = this.end = null;
    this.letGo();
    if (this.machine.part('alternator').fitted) {
      if (alternator.place !== 'on') alternator.putOn();
      alternator.lean.value = alternator.stands = this.#angle(this.adjust);
      alternator.lean.velocity = 0;
    } else {
      if (alternator.place === 'on') alternator.takeOff();
      alternator.place = 'cloth';
      alternator.way.put(alternator.rest.at, alternator.rest.turned);
      alternator.still();
      alternator.carry(0, alternator.rest.at, alternator.rest.turned, 0);
    }
    work.hint = null;
    belt.dented = 0;
    this.tests = false;
    belt.end = this.on ? this.pulley : HANGS;
    this.step(0);
  }

  get on(): boolean {
    return this.machine.part('belt').fitted;
  }

  /** Lever turns that only take up what the belt has stretched in its life. */
  get #free(): number {
    return 1.5 * this.machine.part('belt').wear;
  }

  /** The engine runs, and the belt with it, right beside the lower bolt. */
  runs = false;
  /** Where the alternator stands, in turns of the lever. Two loose bolts hold it wherever it is left, a loose one alone doesn't. */
  get adjust(): number {
    if (this.lever !== null) return this.lever;
    const grips = this.work.bolts.filter(({ spot: { id } }) => id.startsWith('alt_')).map(({ where, thread }) => (where !== 'hole' ? 0 : thread.stripped ? 0.3 : Math.min(1, thread.turn)));
    return Math.min(this.machine.part('alternator').adjust, BELT.most * this.machine.stays(grips));
  }

  /** 1 is right, 0 hangs. */
  get tension(): number {
    return this.on ? Math.max(0, this.adjust - this.#free) : 0;
  }

  #angle(adjust: number): number {
    const free = this.#free;
    return adjust < free ? -BELT.hangs * (1 - adjust / free) : (adjust - free) * BELT.gives;
  }

  /** Turns of the lever after pulling so far, from where it was. */
  pulled(from: number, metres: number): number {
    const free = this.#free;
    const start = from < free ? (from / free) * BELT.slack : BELT.slack + (from - free) * BELT.turn;
    const now = Math.max(0, start + metres);
    return Math.min(BELT.most, now < BELT.slack ? (now / BELT.slack) * free : free + (now - BELT.slack) / BELT.turn);
  }

  /** The bolts that still hold it. Without any it swings. */
  get holding(): readonly Bolt[] {
    return this.work.bolts.filter(({ spot: { id }, where, thread }) => id.startsWith('alt_') && where === 'hole' && !thread.stripped && thread.turn > 0.5);
  }

  /** Where a bolt is, seen from the pivot of the alternator, in the space of the engine. */
  from(bolt: Bolt): Vector3 {
    const bay = this.#bay;
    bay.mounts.engine.object.updateWorldMatrix(true, false);
    return bay.mounts.engine.object.worldToLocal(bolt.ring(0)).sub(bay.pivot);
  }

  /** The alternator's pulley as it stands now. */
  get pulley(): Round {
    const a = (this.alternator.lean.value + this.alternator.rock.value) * DEGREE;
    const [px, py] = this.#pivot;
    const [x, y] = [this.#pulley.x - px, this.#pulley.y - py];
    const { shift } = this.alternator;
    return { x: px + shift.x + x * Math.cos(a) - y * Math.sin(a), y: py + shift.y + x * Math.sin(a) + y * Math.cos(a), r: this.#pulley.r };
  }

  // ---- The finger that tests it, for whoever draws a hand to it ---------------------------------

  /** The way it pushes, in the world: across the view, at a right angle to the belt as the eye sees it, towards the engine. */
  get way(): Vector3 {
    const [from, to] = [this.world(this.belt.top(0)), this.world(this.belt.top(1))];
    const eye = to.clone().lerp(from, 0.5).sub(new Vector3(...STAND.at)).normalize();
    return to.sub(from).cross(eye).normalize();
  }

  /** Where its tip is, on the near side of the belt, with the rubber as far out of its line as it is now. */
  get where(): Vector3 {
    return this.spot.addScaledVector(this.way, -HOOKS);
  }

  /** Metres it has the belt out of its line. */
  get depth(): number {
    return this.belt.depth;
  }

  /** Whether the finger is on it. For as long as it is the eye leans in, unless somebody wants a calm picture. */
  tests = false;
  calm = false;
  #leans = 0;

  /** Share of its way the eye has leaned in, and how much larger that shows what it looks at. */
  #lean(dt: number): number {
    const { rig } = this.#player;
    const still = this.calm || rig.settings.cuts;
    this.craning.step(dt, still);
    const goal = this.tests && !still ? 1 : 0;
    this.#leans += clamp(goal - this.#leans, -dt / BELT.leans, dt / BELT.leans);
    return (rig.lens = 1 + (BELT.lens - 1) * soft(this.#leans));
  }

  /** Metres of belt one sees for what the rules say it gives. On the screen it is the same with a calm picture and without. */
  shown(metres: number): number {
    return metres * BELT.shows * this.#player.rig.lens;
  }

  /** Once a frame, before the hand. */
  step(dt: number): void {
    const { alternator, belt } = this;
    this.#lean(dt);
    if (alternator.place === 'on') {
      alternator.stands = this.#angle(this.adjust);
      alternator.step(dt);
      this.#tell(dt);
    }
    belt.tight = this.tension;
    const over = this.on && this.end === null;
    if (over) {
      belt.end = this.pulley;
      belt.off += (0 - belt.off) * Math.min(1, dt * 20);
    } else {
      // Rubber has a will of its own, but not much of one.
      const goal = this.end ?? HANGS;
      const { x, y, r } = belt.end;
      const ease = 1 - Math.exp(-dt / (this.end === null ? 0.07 : 0.018));
      belt.end = { x: x + (goal.x - x) * ease, y: y + (goal.y - y) * ease, r: r + (HANGS.r - r) * ease };
      belt.off += (-0.02 - belt.off) * Math.min(1, dt * 14);
    }
    belt.step(dt);
    belt.mesh.updateWorldMatrix(true, false);
    this.#frame.copy(belt.mesh.matrixWorld);
  }

  /** Pulled by a hand or fallen back by itself, it is where it is: the engine that runs meanwhile sounds like it, and it doesn't spring back. */
  #tell(dt: number): void {
    const { adjust, machine } = this;
    const held = this.lever !== null;
    this.#told += dt;
    const news = held !== (machine.hand !== null);
    if (!news && (this.#told < TELLS.every || Math.abs(adjust - machine.part('alternator').adjust) < TELLS.by)) return;
    this.#told = 0;
    machine.lean('alternator', adjust, held);
  }

  /** As far as the rules know nobody holds it any more. For a save, too: who opens it has their hands free. */
  letGo(): void {
    const { machine } = this;
    if (machine.hand !== null) machine.lean('alternator', machine.part('alternator').adjust, false);
  }

  /** From the plane of the belt into the world. */
  world(at: Vector3): Vector3 {
    return at.applyMatrix4(this.#frame);
  }

  plane(point: Vector3): Vector3 {
    return point.clone().applyMatrix4(this.#frame.clone().invert());
  }

  /** Where one would touch the belt. */
  get spot(): Vector3 {
    if (this.on) return this.world(this.belt.top(BELT.at));
    const { x, y, r } = this.belt.end;
    return this.world(new Vector3(x - r * 0.8, y + r * 0.6, this.belt.off));
  }

  /** Where a hand with the belt in it has to be for it to go on. */
  get over(): Vector3 {
    const { x, y, r } = this.pulley;
    return this.world(new Vector3(x - r * 0.8, y + r * 0.6, -0.02));
  }

  // ---- What a press means -------------------------------------------------------------------------

  meant({ ray }: Pick<Press, 'ray'>): 'belt' | 'alternator' | null {
    if (ray.distanceToPoint(this.spot) < (this.on ? 0.03 : 0.045)) return 'belt';
    return this.alternator.under(ray) ? 'alternator' : null;
  }

  #listen(): void {
    this.#player.gestures.on('pull', {
      grab: (press) => {
        const meant = press.mode === 'hand' ? this.meant(press) : null;
        if (meant === null || !this.free(press)) return null;
        this.#job = this.#jobFor(meant);
        this.#job.drag(null, press.ray);
        this.work.start(this.#job);
        const at = meant === 'belt' ? this.spot : this.alternator.middle;
        return meant === 'belt' ? { at, plane: new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 0, -1), at) } : { at };
      },
      move: ({ moved, ray, offset }) => this.#job?.drag(moved, ray, offset.length() / this.#player.pointer.size.y),
    });
  }

  /** Whether no bolt has a better claim to a press. */
  free: (press: Pick<Press, 'ray'>) => boolean = () => true;

  /** The hand opens above what it could take hold of. */
  #wait(meant: 'belt' | 'alternator', into: Goal): void {
    const { alternator } = this;
    into.where = meant;
    if (meant === 'alternator') {
      alternator.hold(into);
      // Laid round it, not yet holding it.
      into.at.addScaledVector(into.out, HAND.laid);
      into.closed = HAND.slack;
      return;
    }
    if (this.on) this.touch(this.where.addScaledVector(AHEAD, -0.025), into);
    else {
      const at = this.spot;
      at.y += 0.025;
      this.pinch(at, into);
    }
    into.where = meant;
    into.closed = this.on ? 0.8 : 0.2;
  }

  /** The hand with the first finger on it. */
  touch(at: Vector3, into: Goal): void {
    Object.assign(into, { where: 'touch', closed: 1, hold: FINGER, elbow: TOUCHING.elbow });
    leanBy(TOUCHING.lean, into.lean);
    const { way } = this;
    const [back, fore] = [PRESSES.back, PRESSES.fore].map(([push, right, near]) => way.clone().multiplyScalar(push).addScaledVector(RIGHT, right).addScaledVector(AHEAD, -near));
    palmAt(at, TIP, back!, fore!, into);
  }

  /** The hand with the belt between thumb and finger. */
  pinch(at: Vector3, into: Goal): void {
    Object.assign(into, { where: 'hold', closed: 1, hold: STRAP, elbow: PINCHING.elbow });
    leanBy(PINCHING.lean, into.lean);
    palmAt(at, PINCH, PINCHES, this.work.shoulder.add(into.lean).sub(at).normalize(), into);
  }

  #jobFor(meant: 'belt' | 'alternator'): Moving | Lever | Pinch {
    if (meant === 'belt') return new Pinch(this);
    const out = this.work.bolts.every(({ spot: { id }, where }) => !id.startsWith('alt_') || !(where === 'hole' || where === 'entering' || where === 'rising'));
    if (!out) return new Lever(this);
    return new Moving(this.alternator, this.work, {
      off: () => {
        if (this.machine.off('alternator')) return true;
        // The belt has it, and says so.
        this.belt.let(0.5);
        this.work.foley.knock('rubber', 0.5, this.spot.toArray());
        this.work.note('refused', 'alternator');
        return false;
      },
      on: () => this.machine.on('alternator'),
    });
  }

  /** Once a frame, after the player. */
  frame(dt: number): void {
    const { gestures, pointer } = this.#player;
    const ray = pointer.ray();
    const meant = gestures.busy || pointer.mode !== 'hand' || !this.free({ ray }) ? null : this.meant({ ray });
    // Passing over isn't meaning.
    const quick = pointer.at.distanceTo(this.#cursor) > HAND.passes * pointer.size.y * dt;
    this.#cursor.copy(pointer.at);
    this.#rests = meant === null || (quick && this.work.hint === null) ? 0 : this.#rests + dt;
    this.work.hint = meant === null || this.#rests < HAND.waits ? null : (into) => this.#wait(meant, into);
    if (this.#job === null || gestures.busy) return;
    this.#job.release();
    this.#job = null;
  }
}

/** Leaning on the alternator to pull the belt straight, or finding that it's bolted down. */
class Lever implements Job {
  readonly #all: Belting;
  readonly #from: number;
  /** The bolts that hold it down. */
  readonly #holding: readonly Bolt[];
  /** Degrees it gives all the same, about the only one that does. */
  readonly #gives: number;
  /** Seconds somebody has been leaning on what doesn't budge, and crumbs that are due. */
  #leans = 0;
  #crumbs = 0;
  /** Jerks so far, and degrees the hand has slipped round it. */
  #jerks = 0;
  #slipped = 0;
  readonly #slips = new Wobble();
  /** Seconds since the hand has slipped off it, and from where its pull counts since then. */
  #off: number | null = null;
  #base = 0;
  #moved = 0;
  #held = true;
  #pulled = false;
  #refused = false;
  #time = 0;

  constructor(all: Belting) {
    this.#all = all;
    this.#from = all.adjust;
    this.#holding = all.holding;
    const [only, second] = this.#holding;
    const foot = only !== undefined && second === undefined && only.spot.id !== 'alt_pivot';
    // Held by its top it is the foot that moves, and that is the other way round.
    all.alternator.about.copy(foot ? all.from(only) : new Vector3());
    this.#gives = second !== undefined ? HELD.both : foot ? -HELD.one : HELD.one;
  }

  drag(moved: Vector3 | null, _ray: Ray): void {
    // To the player's right and up is outwards.
    if (moved !== null) this.#moved = -moved.x + moved.y * 0.25;
  }

  release(): void {
    this.#held = false;
  }

  leave(): void {
    const all = this.#all;
    all.alternator.rocked = 0;
    all.alternator.free = true;
    for (const bolt of this.#holding) {
      // A head that has given a little snaps back, and shakes off what was left.
      if (Math.abs(bolt.gives) > 1) all.work.crumbs(bolt.ring(0), bolt.spot.seized ? 5 : 2, (bolt.spot.seized ? HELD.seized : HELD).coarse, bolt.out());
      bolt.gives = 0;
    }
    if (all.lever === null) return;
    const { lever } = all;
    all.lever = null;
    all.letGo();
    // Nothing but friction holds it now, and that gives a little.
    all.machine.adjust('alternator', lever * 0.97);
    all.work.note('set', 'alternator');
  }

  step(dt: number, into: Goal): boolean {
    const { alternator, work, machine, belt } = this.#all;
    this.#time += dt;
    into.where = 'hold';
    into.closed = this.#pulled ? 1 : 0.7;
    alternator.hold(into, null, this.#slips.step(dt, this.#slipped, 7, 0.8));
    if (!work.there(0.008) && !this.#pulled) return this.#held || this.#time < 0.6;
    if (!this.#pulled) work.foley.knock('aluminium', 0.12, alternator.middle.toArray());
    this.#pulled = true;
    if (!this.#held) {
      this.leave();
      if (this.#refused) {
        work.then(new Finding(work, this.#holding, {
          shy: ({ spot: { id } }) => this.#all.runs && id === 'alt_pivot', sees: (bolt) => this.#all.craning.after(bolt),
        }));
      }
      return false;
    }
    if (this.#holding.length > 0) {
      // Bolted down: the whole engine comes along, and iron answers where it is held.
      if (this.#off !== null) return this.#flies(dt, into);
      const much = clamp((this.#moved - this.#base) / HELD.hard, -1, 1);
      alternator.free = false;
      if (!this.#refused && Math.abs(much) > 0.5) {
        this.#refused = true;
        work.foley.knock('aluminium', 0.3, alternator.middle.toArray());
        work.note('refused', 'alternator');
      }
      this.#answer(dt, much);
      work.strain(new Vector3(-much * 0.9 * (this.#holding.length > 1 ? HELD.engine : 1), 0, 0));
      into.closed += 0.06 * Math.abs(much);
      if (this.#leans > HELD.holds && Math.abs(much) > 0.9) this.#lose(Math.sign(much));
      return true;
    }
    const before = this.#all.lever ?? this.#from;
    const now = this.#all.pulled(this.#from, this.#moved);
    // What it takes to get there is felt in how slowly it follows.
    const tight = this.#all.tension;
    const next = before + (now - before) * (1 - Math.exp(-dt / (0.03 + 0.035 * tight)));
    this.#all.lever = next;
    const speed = Math.abs(next - before) / Math.max(dt, 1e-6);
    if (tight > 0.02 && speed > 0.02) work.foley.belt(clamp(speed * 0.35, 0, 1), clamp(tight / 2, 0, 1), this.#all.spot.toArray());
    const hard = clamp((tight - 1.2) / 0.9, 0, 1);
    const t = work.time * Math.PI * 2;
    alternator.rocked = hard * 0.22 * (Math.sin(t * 9.1) + 0.6 * Math.sin(t * 13.3));
    if (hard > 0) belt.let(hard * 0.012 * Math.sin(t * 9.1));
    work.strain(new Vector3(-0.55 * tight, 0, 0));
    into.closed += 0.05 * clamp(tight, 0, 1.5);
    return machine.part('alternator').fitted;
  }

  /** Nobody can hang on to a round thing for ever that won't come. It swings back about what holds it, and now one sees it do so. */
  #lose(way: number): void {
    const { alternator, work } = this.#all;
    this.#off = 0;
    this.#slipped = way * HELD.flies.far;
    alternator.rocked = 0;
    alternator.free = true;
    alternator.rock.velocity -= way * Math.sign(this.#gives) * HELD.thrown * Math.min(1, Math.abs(this.#gives) / HELD.one);
    work.bay.mounts.engine.knock(new Vector3(way * HELD.flies.knocks, 0, 0));
    work.foley.wipe(0.8, 'iron', alternator.middle.toArray());
    work.foley.knock('aluminium', 0.35, alternator.middle.toArray());
    work.note('slipped', 'alternator');
    for (const bolt of this.#holding) {
      const { bursts, coarse } = bolt.spot.seized ? HELD.seized : HELD;
      work.crumbs(bolt.ring(0), bursts * 2, coarse, bolt.out());
      bolt.gives = 0;
    }
  }

  /** Off it, and after a breath back on it, for another try. */
  #flies(dt: number, into: Goal): true {
    this.#off! += dt;
    const { far, high, breath, back } = HELD.flies;
    const t = this.#off!;
    const away = 1 - soft((t - breath) / back);
    into.at.addScaledVector(RIGHT, Math.sign(this.#slipped) * far * away).y += high * away;
    into.closed = 0.7 - 0.25 * away;
    const before = t - dt;
    for (const bolt of this.#holding) {
      // What it swings about goes on crumbling for as long as it swings.
      const { crumbs, coarse } = bolt.spot.seized ? HELD.seized : HELD;
      const due = Math.floor(t * crumbs) - Math.floor(before * crumbs);
      if (t < breath && due > 0) this.#all.work.crumbs(bolt.ring(0), due, coarse, bolt.out());
    }
    if (t > breath + back) this.#again();
    return true;
  }

  #again(): void {
    this.#off = null;
    this.#base = this.#moved;
    this.#slipped = this.#jerks = this.#crumbs = this.#leans = 0;
  }

  /** What still holds it creaks from its own place, its head gives a little, and crumbs fall from it. */
  #answer(dt: number, much: number): void {
    const { work, alternator } = this.#all;
    const hard = Math.abs(much);
    this.#leans = hard > HELD.answers ? this.#leans + dt : 0;
    // Whoever goes on leaning hears and sees less and less of it: nothing gives any further.
    const fresh = Math.exp(-this.#leans / 0.7);
    const before = this.#crumbs;
    if (hard > 0.3) this.#crumbs += dt * hard * hard * (0.15 + 0.85 * fresh);
    const jerks = this.#jerks;
    if (hard > HELD.answers) this.#jerks += dt * HELD.jerks * (0.2 + 0.8 * fresh);
    const jerk = Math.floor(this.#jerks) > Math.floor(jerks);
    // From one jerk to the next it creeps back a little.
    alternator.rocked = much * this.#gives * (1 - HELD.creeps * (this.#jerks % 1));
    if (jerk) {
      alternator.rock.velocity += Math.sign(much * this.#gives) * HELD.thrown * Math.min(1, Math.abs(this.#gives) / HELD.one) * hard;
      // With its slotted arm still fast, that is in the way of a hand that slips.
      if (this.#gives === HELD.one) this.#slipped = clamp(this.#slipped - Math.sign(much) * HELD.slips, -HELD.most, HELD.most);
    }
    for (const bolt of this.#holding) {
      const { size, seized } = bolt.spot;
      const { gives, crumbs, coarse, bursts } = seized ? HELD.seized : HELD;
      if (hard > 0.15) work.foley.bolt.creak(hard * Math.min(1, bolt.thread.turn) * (seized ? 1 : 0.85), size, clamp((seized ? 0.45 : 0.25) * hard * fresh, 0, 1), bolt.ring(0).toArray());
      // It sticks, and then it gives all at once.
      bolt.gives = -Math.sign(much * this.#gives) * (hard > HELD.answers ? gives : 0.2 * hard);
      const due = Math.floor(this.#crumbs * crumbs) - Math.floor(before * crumbs) + (jerk ? bursts : 0);
      if (due > 0) work.crumbs(bolt.ring(0), due, coarse, bolt.out());
    }
  }
}

type Mode = 'touch' | 'walk' | 'loose' | 'leave';

/** A finger on the belt; and when there's enough play, the whole hand, which walks it over the edge. */
class Pinch implements Job {
  readonly #all: Belting;
  #held = true;
  #time = 0;
  #mode: Mode;
  /** Metres, in the plane of the belt. */
  readonly #moved = new Vector3();
  #far = 0;
  readonly #grip: Vector3;
  #down = 0;
  #walked = 0;
  /** It has been well away from the pulley, so coming back means something. */
  #clear: boolean;
  readonly #end: { x: number; y: number };

  constructor(all: Belting) {
    this.#all = all;
    this.#mode = all.on ? 'touch' : 'loose';
    this.#clear = !all.on;
    this.#end = { x: all.belt.end.x, y: all.belt.end.y };
    this.#grip = all.plane(all.spot);
  }

  /** `far` in heights of the picture, which stays true while the eye leans in under a cursor that rests. */
  drag(moved: Vector3 | null, _ray: Ray, far = 0): void {
    if (moved !== null) this.#moved.copy(moved);
    this.#far = far;
  }

  release(): void {
    this.#held = false;
  }

  leave(): void {
    if (this.#all.belt.dented > 0) this.#up();
    this.#all.end = null;
    this.#all.tests = false;
  }

  #up(): void {
    const { belt, work, tension } = this.#all;
    belt.dented = 0;
    this.#all.tests = false;
    // A tight one is a string. The others have nothing to tremble with.
    belt.let(BELT.trembles * clamp(tension - 1, 0, 1));
    work.foley.knock('rubber', 0.12 + 0.12 * Math.min(2, tension), this.#all.spot.toArray());
    work.note('let go', 'belt');
  }

  #next(mode: Mode): void {
    this.#mode = mode;
    this.#time = 0;
  }

  step(dt: number, into: Goal): boolean {
    const all = this.#all;
    const { belt, work, machine } = all;
    this.#time += dt;
    switch (this.#mode) {
      case 'touch': {
        const at = all.where;
        const arrived = work.there(0.008);
        if (arrived && this.#down === 0) {
          work.foley.knock('rubber', 0.1, at.toArray());
          work.note('touch', 'belt');
        }
        if (arrived || this.#down > 0) this.#down += dt;
        all.tests = this.#down > 0 && this.#held;
        // It gives as much as the rules say, a little more for somebody who leans on it.
        const lean = clamp(this.#far / 0.12, 0, 1) * 0.2;
        belt.push.copy(all.way).applyQuaternion(work.bay.mounts.engine.object.getWorldQuaternion(new Quaternion()).invert());
        belt.dented = all.shown(machine.give() / 1000) * soft(this.#down / 0.14) * (1 + lean);
        if (this.#down === 0) at.addScaledVector(all.way, -0.004);
        all.touch(at, into);
        if (all.tension <= 0.02 && belt.slack > 0.002 && this.#held && this.#far > 0.03 && this.#down > 0) {
          belt.dented = 0;
          all.tests = false;
          this.#next('walk');
        } else if (!this.#held && (this.#down > 0.2 || (this.#down === 0 && this.#time > 0.5))) {
          if (this.#down > 0) this.#up();
          this.#next('leave');
        }
        return true;
      }
      case 'walk': {
        const by = new Vector3(this.#moved.x * 0.5, this.#moved.y * 0.5, -0.004 - 0.016 * this.#walked);
        all.pinch(all.world(this.#grip.clone().add(by)), into);
        const before = this.#walked;
        const goal = clamp((this.#moved.length() - 0.02) / BELT.walk, 0, 1);
        this.#walked += (goal - this.#walked) * (1 - Math.exp(-dt / 0.05));
        belt.off = -0.013 * this.#walked;
        const speed = Math.abs(this.#walked - before) / Math.max(dt, 1e-6);
        if (speed > 0.1) work.foley.belt(clamp(speed * 0.2, 0, 1), 0.25 + 0.4 * this.#walked, all.spot.toArray());
        if (this.#walked > 0.9 && machine.off('belt')) {
          work.foley.part.pop(0.06, 'rubber', all.spot.toArray());
          work.note('pop', 'belt');
          belt.let(0.7);
          this.#end.x = belt.end.x - this.#moved.x;
          this.#end.y = belt.end.y - this.#moved.y;
          this.#next('loose');
        } else if (!this.#held) this.#next('leave');
        return true;
      }
      case 'loose': {
        const at = { x: this.#end.x + this.#moved.x, y: this.#end.y + this.#moved.y };
        // No further from the engine than it is long.
        const far = Math.hypot(at.x, at.y - 0.08);
        const most = 0.235;
        if (far > most) [at.x, at.y] = [(at.x * most) / far, 0.08 + ((at.y - 0.08) * most) / far];
        const { pulley, alternator } = all;
        const near = alternator.place === 'on' ? Math.hypot(at.x - pulley.x, at.y - pulley.y) : Infinity;
        all.pinch(all.spot, into);
        // It jumps off its pulley to somewhere else, and the hand has to get there first.
        into.where = 'hold end';
        if (!work.there(0.01) && all.end === null) return this.#held;
        all.end = at;
        if (near > 0.055) this.#clear = true;
        if (this.#clear && near < 0.03 && machine.on('belt')) {
          all.end = null;
          belt.let(0.6);
          work.foley.belt(0.8, 0.6, all.spot.toArray());
          work.foley.part.set('engine', 0.06, 'rubber', all.spot.toArray());
          work.note('on', 'belt');
          this.#next('leave');
        } else if (!this.#held) {
          all.end = null;
          this.#next('leave');
        }
        return true;
      }
      case 'leave': {
        all.end = null;
        into.closed = 0.3;
        return this.#time < 0.08;
      }
    }
  }
}
