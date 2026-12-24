/**
 * Belt and alternator together: swinging the one tightens the other, and neither comes off before
 * its turn. Here is what a press on them means, and the two jobs that belong to the belt.
 */
import { Matrix4, Plane, Ray, Vector2, Vector3 } from 'three';
import type { Press } from '../input/gestures/types.ts';
import type { Player } from '../world/camera/player.ts';
import type { Stage } from '../world/render/stage.ts';
import { palmAt } from './arm.ts';
import { leanBy } from './bay.ts';
import { Belt } from './belt.ts';
import type { Round } from './belt.ts';
import { clamp, soft } from './ease.ts';
import { BELT, HAND } from './feel.ts';
import type { Goal, Job } from './job.ts';
import type { CarMachine } from './machine.ts';
import type { Model } from './model.ts';
import { Alternator, Moving } from './part.ts';
import type { Work } from './work.ts';

const DEGREE = Math.PI / 180;
/** The tip of the first finger when it is stretched out, and where thumb and finger pinch, seen from the wrist. */
const TIP = new Vector3(-0.034, -0.033, -0.183);
/** The way the back of a hand faces that presses, and of one that pinches. */
const PRESSES = new Vector3(-0.1, 0.8, 0.6);
const PINCHES = new Vector3(-0.8, 0.4, 0.35);
const PINCH = new Vector3(-0.036, -0.052, -0.118);
/** How far the shoulder comes along for the one and for the other. */
const PINCHING = [-0.08, 0.08, 0.16] as const;
const TOUCHING = [-0.08, 0, 0.05] as const;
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
  readonly #player: Player;
  readonly #pulley: Round;
  readonly #pivot: readonly [number, number];
  readonly #frame = new Matrix4();
  #rests = 0;
  readonly #cursor = new Vector2();
  #job: Moving | Lever | Pinch | null = null;

  constructor(stage: Stage, work: Work, machine: CarMachine, player: Player, model: Model) {
    [this.work, this.machine, this.#player] = [work, machine, player];
    this.alternator = new Alternator(work.bay);
    const { pulleys, width, thick, swing_at } = model.props('slot:belt') as unknown as Props;
    const [crank, pump, last] = [pulleys[0]!, pulleys[1]!, pulleys[2]!];
    this.#pulley = last;
    this.#pivot = swing_at;
    this.belt = new Belt(stage, [crank, pump], last, { long: Belt.round([crank, pump], last), wide: width, thick, z: 0 });
    const { mesh } = this.belt;
    stage.join(mesh);
    mesh.position.copy(model.node('slot:belt').position);
    work.bay.mounts.engine.object.add(mesh);
    work.holds = ({ spot: { id } }) => id.startsWith('alt_') && this.on;
    work.away = ({ spot: { id } }) => id.startsWith('alt_') && this.alternator.place !== 'on';
    this.alternator.lean.value = this.alternator.stands = this.#angle(this.adjust);
    this.step(0);
    this.#listen();
  }

  get on(): boolean {
    return this.machine.part('belt').fitted;
  }

  /** Lever turns that only take up what the belt has stretched in its life. */
  get #free(): number {
    return 1.5 * this.machine.part('belt').wear;
  }

  /** Share of a proper hold the two bolts have on it. */
  get #held(): number {
    const grips = this.work.bolts.filter(({ spot: { id } }) => id.startsWith('alt_')).map(({ where, thread }) => (where !== 'hole' ? 0 : thread.stripped ? 0.3 : thread.turn));
    return grips.reduce((sum, grip) => sum + Math.min(1, grip), 0) / grips.length;
  }

  /** Where the alternator stands, in turns of the lever. With nothing to hold it, it falls back. */
  get adjust(): number {
    return this.lever ?? this.machine.part('alternator').adjust * clamp((this.#held - 0.1) / 0.35, 0, 1);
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

  /** The two bolts are loose enough for it to swing. */
  get swings(): boolean {
    return this.work.bolts.every(({ spot: { id }, where, thread }) => !id.startsWith('alt_') || where !== 'hole' || thread.stripped || thread.turn <= 0.5);
  }

  /** The alternator's pulley as it stands now. */
  get pulley(): Round {
    const a = (this.alternator.lean.value + this.alternator.rock.value) * DEGREE;
    const [px, py] = this.#pivot;
    const [x, y] = [this.#pulley.x - px, this.#pulley.y - py];
    return { x: px + x * Math.cos(a) - y * Math.sin(a), y: py + x * Math.sin(a) + y * Math.cos(a), r: this.#pulley.r };
  }

  /** Once a frame, before the hand. */
  step(dt: number): void {
    const { alternator, belt } = this;
    if (alternator.place === 'on') {
      alternator.stands = this.#angle(this.adjust);
      alternator.step(dt);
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
      move: ({ moved, ray }) => this.#job?.drag(moved, ray),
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
      into.at.addScaledVector(into.out, 0.03);
      into.closed = 0.3;
      return;
    }
    const at = this.spot;
    at.y += 0.025;
    if (this.on) this.touch(at, into);
    else this.pinch(at, into);
    into.where = meant;
    into.closed = this.on ? 0.95 : 0.4;
    into.pointing *= 0.8;
  }

  /** The hand with the first finger on it. */
  touch(at: Vector3, into: Goal): void {
    Object.assign(into, { where: 'touch', closed: 1, pointing: 1 });
    leanBy(TOUCHING, into.lean);
    palmAt(at, TIP, PRESSES, this.work.shoulder.add(into.lean).sub(at).normalize(), into);
  }

  /** The hand with the belt between thumb and finger. */
  pinch(at: Vector3, into: Goal): void {
    Object.assign(into, { where: 'hold', closed: 0.86, pointing: 0 });
    leanBy(PINCHING, into.lean);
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
  readonly #swings: boolean;
  #moved = 0;
  #held = true;
  #pulled = false;
  #refused = false;
  #time = 0;

  constructor(all: Belting) {
    this.#all = all;
    this.#from = all.adjust;
    this.#swings = all.swings;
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
    if (all.lever === null) return;
    // Nothing but friction holds it now, and that gives a little.
    all.machine.adjust('alternator', all.lever * 0.97);
    all.work.note('set', 'alternator');
    all.lever = null;
  }

  step(dt: number, into: Goal): boolean {
    const { alternator, work, machine, belt } = this.#all;
    this.#time += dt;
    into.where = 'hold';
    into.closed = this.#pulled ? 1 : 0.3;
    alternator.hold(into);
    if (!work.there(0.008) && !this.#pulled) return this.#held || this.#time < 0.3;
    this.#pulled = true;
    if (!this.#held) {
      this.leave();
      return false;
    }
    if (!this.#swings) {
      // Bolted down: the whole engine comes along, and nothing else.
      const much = clamp(this.#moved / 0.06, -1, 1);
      if (!this.#refused && Math.abs(much) > 0.5) {
        this.#refused = true;
        work.foley.knock('aluminium', 0.3, alternator.middle.toArray());
        work.note('refused', 'alternator');
      }
      alternator.rocked = much * 0.3;
      work.strain(new Vector3(-much * 0.9, 0, 0));
      into.closed += 0.06 * Math.abs(much);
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

  drag(moved: Vector3 | null, _ray: Ray): void {
    if (moved !== null) this.#moved.copy(moved);
  }

  release(): void {
    this.#held = false;
  }

  leave(): void {
    if (this.#all.belt.dented > 0) this.#up();
    this.#all.end = null;
  }

  #up(): void {
    const { belt, work, tension } = this.#all;
    belt.dented = 0;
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
        const at = all.spot;
        const arrived = work.there(0.008);
        if (arrived && this.#down === 0) {
          work.foley.knock('rubber', 0.1, at.toArray());
          work.note('touch', 'belt');
        }
        if (arrived || this.#down > 0) this.#down += dt;
        // It gives as much as the rules say, a little more for somebody who leans on it.
        const lean = clamp(this.#moved.length() / 0.08, 0, 1) * 0.2;
        belt.dented = (machine.give() / 1000) * soft(this.#down / 0.14) * (1 + lean);
        if (this.#down === 0) at.y += 0.004;
        all.touch(at, into);
        if (all.tension <= 0.02 && belt.slack > 0.002 && this.#held && this.#moved.length() > 0.02 && this.#down > 0) {
          belt.dented = 0;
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
