/**
 * What the hand does with bolts: goes to one, fits the ring, feels the load, lets it jump, rides the
 * bolt out and flicks it into the dish, and the whole way back. The ways of steering it (`ways.ts`)
 * only say which bolt is meant and how hard it is pulled; everything one sees and hears comes from
 * here, so all of them feel like the same hand.
 */
import { Ray, Vector3 } from 'three';
import { crackLead } from '../audio/foley.ts';
import type { Foley } from '../audio/foley.ts';
import { alongAt, leanBy } from './bay.ts';
import type { Bench, Grip, Mount } from './bay.ts';
import { Bolt } from './bolts.ts';
import { Dish } from './dish.ts';
import { Wobble, clamp, mix, soft } from './ease.ts';
import { CRACK, GIVE, GONE, HAND, HURRY, LAST, LEARN, LINE, LOAD, PULL, SAVES, SHOWS, SPIN, SWING, TURN, TURNS } from './feel.ts';
import type { Flecks } from './flecks.ts';
import { OVER } from './holds.ts';
import { goal } from './job.ts';
import type { Goal, Hint, Job } from './job.ts';
import type { Limb, Side } from './limb.ts';
import type { Sense } from './line.ts';
import { FINGERS, ringOf } from './spanner.ts';
import { AHEAD, RIGHT, STAND } from './stand.ts';
import { loadOf } from './thread.ts';

const DEGREE = Math.PI / 180;
const MOUNTS: readonly Mount[] = ['engine', 'radiator', 'body'];
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
/**
 * Where a hand with nothing to do is kept, as the eye sees it: to its own side, up and ahead. The right one is whole in
 * the picture, low in its corner, unless there is metal: beside a car that corner is its wing. The left one is out of it,
 * and so is whichever hand is getting something from a pocket.
 */
const REST = {
  right: [0.184, -0.128, 0.557], left: [0.19, -0.46, 0.5], pocket: [0.24, -0.42, 0.5],
  along: [0.87, -0.25, 0.42], out: [0.49, 0.44, -0.75], lean: [0, 0, 0], elbow: -50,
  /** Metres from the ring towards the wrist at which one looks for metal, and how much a fist needs above and below. */
  room: { at: [0, 0.07, 0.14, 0.21], above: 0.2, below: 0.06 },
} as const;
/** So far to the side for each metre ahead the cursor has to look before the other hand comes up. */
const MIDDLE = 0.12;
/** Seconds a hand takes to stop pulling. */
const NIPPED = 0.05;
/** Over the dish: the angle of the handle, how the shoulder leans and where the elbow goes, as in `Grip`. */
export const FETCHING = { right: { angle: 20, lean: [0.1, 0.3, 0], elbow: -90 }, left: { angle: 200, lean: [0, 0, 0], elbow: -60 } } as const;

/** The rules of the game. `false` when the car says no. */
export interface Machine {
  turn(bolt: string, to: number): boolean;
  /** How it is by the rules: 0 out, 1 right. */
  bolt(id: string): { readonly turn: number; readonly stripped: boolean; readonly missing?: boolean };
}

/** What the player wants of the bolt in hand, from the press on. */
export interface Wish {
  /** Metres the hand should be further along its circle. Positive undoes. */
  pull: number;
  /** Metres a second, the same way. */
  speed: number;
  /** Metres pulled along the handle, which moves nothing. */
  strain: number;
  /** For a hand that goes round the bolt: where it is now, in radians since the press, instead of `pull`. */
  round?: { angle: number; radius: number };
}

/** A pull the hand makes by itself. */
export interface Order {
  readonly bolt: Bolt;
  /** Out, or down to where it begins to feel hard. */
  readonly sense: Sense;
  /** And then the last bit, too, without feeling for it. */
  readonly nips?: boolean;
  /** And how tight that is, for this one. */
  readonly right?: number;
}

type Phase = 'go' | 'on' | 'swing' | 'ride' | 'flick' | 'fetch' | 'carry' | 'enter' | 'back';

interface Task {
  bolt: Bolt;
  /** Null while a person pulls. */
  order: Order | null;
  phase: Phase;
  /** Seconds in this phase. */
  time: number;
  /** The button is still down. */
  held: boolean;
  /** Somebody has pressed at all. Until then the hand only gets ready. */
  asked: boolean;
  /** The ring is on its way down onto the head. */
  down: boolean;
  /** Pull at which this phase began, so that only what comes after counts. */
  from: number;
  /** Seconds until the bolt jumps, once it has cracked. */
  jump: number | null;
  tight: number;
  /** Degrees it has been turned loose. */
  turned: number;
  /** The ring is lifted and goes back for the next stroke. */
  lifted: boolean;
  /** Out of room: the ring goes back by itself while the hand may go on round. */
  full: boolean;
  /** How far the hand got before it turned round, in degrees of the handle. */
  best: number;
  strokes: number;
  /** Radians the hand had gone round when it began to count. For a bolt that is run down, the second at which it began to feel hard. */
  shift: number;
  /** May come all the way out in this pull. */
  fresh: boolean;
  /** This press has run it in and does no more than that. Making it fast is a pull of its own. */
  spent: boolean;
  /** What the pull has turned out to mean. */
  sense: Sense | null;
  /** The press was on an empty hole, so its bolt is brought, unless the pull undoes. */
  errand: boolean;
  /** The press was on the bolt in the dish. Then the way it goes is the way back, and no pull. */
  lying: boolean;
  /** Let go of before the ring sat, or right after. What was pulled by then still counts. */
  owed: boolean;
}

export interface Note {
  readonly t: number;
  readonly what: string;
  readonly on: string;
}

export class Work {
  readonly bay: Bench;
  /** Every bolt the car has that is there just now. */
  bolts: readonly Bolt[] = [];
  readonly dish = new Dish();
  readonly foley: Foley;
  /** Everything one could see begin, with its time. For tests, which hold it against the sounds. */
  readonly notes: Note[] = [];
  time = 0;
  /** Bolts done so far. A hand gets quicker by it. */
  done = 0;
  /** The same for each kind, where bolts have one. */
  readonly kinds = new Map<string, number>();
  /** The player is where these hands can work, or on the way there. */
  here = true;
  /** The hands are there, too. Until then whatever they are asked for has to wait. */
  out = true;
  /** For the eye: how far it is pushed, and a blow it should feel, 0 to 1. */
  readonly push = new Vector3();
  blow = 0;

  readonly limbs: Readonly<Record<Side, Limb>>;
  /** The one that works. The other one rests, or gets ready for what comes next. */
  limb: Limb;
  readonly #flecks: Flecks;
  readonly #machine: Machine;
  readonly #orders: Order[] = [];
  #task: Task | null = null;
  #job: Job | null = null;
  #later: Job | null = null;
  #wish: Wish = { pull: 0, speed: 0, strain: 0 };
  /** The bolt under the cursor, and the cursor itself. */
  #aim: Bolt | null = null;
  /** Seconds it has been there, and seconds it has been off the bolt in hand. */
  #rests = 0;
  #away = 0;
  /** Came out just now. Its hole isn't meant again before the cursor has been somewhere else. */
  #gone: Bolt | null = null;
  #ray = new Ray();
  /** Seconds without anything to do. */
  #idle = 0;
  /** Where one stands now there is room for a hand in the corner of the picture. */
  #room = true;
  readonly #goal = goal();
  readonly #other = goal();
  readonly #rolls = new Map<Grip, number>();
  /** Degrees of the handle on its bolt. */
  #angle = 0;
  readonly #ring = new Wobble();
  readonly #eye = [new Wobble(), new Wobble(), new Wobble()] as const;
  #blowIn: { left: number; much: number } | null = null;
  #load = 0;
  readonly #pull = new Vector3();
  #strained = false;
  /** When somebody pressed last. */
  #since = 0;
  /** Metres the hand has slid along the shaft, a little behind the cursor. */
  #slid = 0;
  #loosened = 0;
  /** How hard the hand holds on, and where the arm goes with what it pulls at. */
  #tight = 0;
  readonly #after = new Vector3();

  constructor(bay: Bench, limb: (side: Side, caught: (size: number) => void) => Limb, flecks: Flecks, foley: Foley, machine: Machine) {
    this.bay = bay;
    const caught = (size: number) => this.note('caught', String(size));
    this.limbs = { left: limb('left', caught), right: limb('right', caught) };
    this.limb = this.limbs.right;
    this.#flecks = flecks;
    this.foley = foley;
    this.#machine = machine;
    this.take();
    for (const each of Object.values(this.limbs)) {
      this.#rest(each, this.#goal);
      each.put(this.#goal);
    }
  }

  /** Size of the spanner in the working hand, or null for a bare one. */
  get size(): number | null {
    return this.limb.size;
  }

  /** The hand a bolt is for: the one that has it easier, or gets at it where it lies, and in the middle the one that's working. */
  sideOf({ spot: { grips }, fetches }: Bolt): Side {
    if (fetches !== null) return fetches;
    const { side } = this.limb;
    return grips[side] !== undefined ? side : side === 'left' ? 'right' : 'left';
  }

  gripOn(bolt: Bolt): Grip {
    return bolt.spot.grips[this.sideOf(bolt)]!;
  }

  /** What the hand needs for it where it is. */
  #toolFor(bolt: Bolt): number {
    return this.gripOn(bolt).tool ?? bolt.spot.size;
  }

  /** How many of its kind these hands have done. */
  known(bolt: Bolt): number {
    const { kind } = bolt.spot;
    return kind === undefined ? this.done : this.kinds.get(kind) ?? 0;
  }

  #take(side: Side): void {
    this.limb = this.limbs[side];
  }

  // ---- What the ways ask for --------------------------------------------------------------------

  /** 0 a beginner, 1 as good as it gets. */
  get skill(): number {
    return 1 - Math.exp(-this.done / LEARN);
  }

  /** Everything the hand does alone takes this share of a beginner's time. */
  get quick(): number {
    return (1 - SAVES * this.skill) * (1 - HURRY.each * Math.min(HURRY.most, this.#orders.length));
  }

  /** Another car is on the bench, or none. What these hands have learnt by now they know there, too. */
  take(): void {
    this.bolts = this.bay.bolts.map((part) => new Bolt(part));
    this.#rolls.clear();
    this.hint = null;
  }

  /** The car goes, and takes its bolts along. What one was about to do by itself it has done. */
  settle(): void {
    for (const { spot: { id }, where, seats } of this.bolts) if (where === 'rising' || where === 'entering') this.#machine.turn(id, where === 'rising' ? 0 : seats);
  }

  /** Forgets what was going on. Nobody is told anything any more. */
  forget(): void {
    this.#leaveJob();
    this.#task = null;
    this.#orders.length = 0;
    this.#aim = this.#gone = null;
    this.#pull.set(0, 0, 0);
    this.#load = 0;
    this.dish.things.clear();
  }

  /** Forgets what was going on and finds every bolt as the rules have it. `pockets` is false for hands that have something to do elsewhere. */
  recall(pockets = true): void {
    this.forget();
    let lying = 0;
    for (const bolt of this.bolts) {
      const { turn, stripped, missing = false } = this.#machine.bolt(bolt.spot.id);
      if (turn <= 0 && !missing) lying++;
      bolt.recall(missing ? 0 : turn, stripped, this.dish, missing ? null : new Vector3(Math.cos(lying * 2.4), 0, Math.sin(lying * 2.4)).multiplyScalar(0.026).setY(0.036 + 0.012 * lying));
    }
    // What lies in the dish has come to rest long ago.
    for (let t = 0; t < 1.2; t += 1 / 60) this.dish.step(1 / 60);
    if (pockets) this.pocket();
  }

  /** Lets go of everything there was to do. */
  drop(): void {
    this.#orders.length = 0;
    this.#leaveTask();
    this.#aim = null;
  }

  /** Nobody sees the hands: whatever they still had is where it belongs, and they begin anew from where they rest. */
  pocket(): void {
    this.drop();
    this.#leaveJob();
    this.#idle = HAND.lingers;
    this.#take('right');
    this.#room = this.#looks();
    for (const limb of Object.values(this.limbs)) {
      this.#rest(limb, this.#goal);
      limb.put(this.#goal);
    }
  }

  get busy(): boolean {
    return this.#task !== null || this.#orders.length > 0 || this.#job !== null;
  }

  get task(): { bolt: string; phase: Phase } | null {
    return this.#task === null ? null : { bolt: this.#task.bolt.spot.id, phase: this.#task.phase };
  }

  /** Degrees of the handle on its bolt. */
  get angle(): number {
    return this.#ring.value;
  }

  get load(): number {
    return this.#load;
  }

  /** The bolt a ring is held over, ready to go down. */
  get over(): Bolt | null {
    if (this.soon) return null;
    return this.bolts.find(({ spot: { id } }) => this.#task === null && this.limb.to === `ready ${id}`) ?? null;
  }

  /** Whether something still pulls at what this bolt holds, so it won't spin out in one go. */
  holds: (bolt: Bolt) => boolean = () => false;

  /** What this bolt holds is set by hand before it is made fast. So by itself it goes in no further than that still moves. */
  sets: (bolt: Bolt) => boolean = () => false;

  /** What this bolt goes into isn't there. */
  away: (bolt: Bolt) => boolean = () => false;

  /** Whether this one misses the dish. Whoever says so sees to it from then on. */
  slips: (bolt: Bolt) => boolean = () => false;

  /** Whether one out of the dish could go into another hole as well. Then the hand holds it over one until somebody lets go. */
  waits: (bolt: Bolt) => boolean = () => false;

  /** One can get at it, but not see it just now. Nobody presses on what they don't see. */
  hides: (bolt: Bolt) => boolean = () => false;

  /** Fills in where the bare hand waits, while the cursor is on something it could take hold of. */
  hint: Hint | null = null;
  /** The cursor is on such a thing, and it isn't clear yet how one takes it. That is what a press means now, and not the bolt the hand still lingers over. */
  soon = false;

  /** The way the handle of a bolt points in the middle of its arc. What a pull means is measured against that. */
  middle(bolt: Bolt): Vector3 {
    return alongAt(bolt.out(), mix(...this.gripOn(bolt).arc, 0.5));
  }

  /** Where the cursor is, every frame. */
  look(ray: Ray, aim: Bolt | null, dt: number): void {
    this.#ray.copy(ray);
    this.#rests = aim !== null && aim === this.#aim ? this.#rests + dt : 0;
    this.#away = aim === null || aim !== this.#task?.bolt ? this.#away + dt : 0;
    if (aim !== this.#gone) this.#gone = null;
    this.#aim = aim;
  }

  /** Takes hold of a bolt, or of the one that is `lying` in the dish. From now on `wish` says how it is pulled. */
  grab(bolt: Bolt, lying = false): void {
    this.#orders.length = 0;
    this.#since = this.time;
    this.#wish = { pull: 0, speed: 0, strain: 0 };
    this.#strained = false;
    this.#slid = 0;
    const now = this.#task;
    if (now !== null && now.bolt === bolt && now.order === null && !now.asked) Object.assign(now, { held: true, asked: true, lying });
    else if (now !== null && now.bolt === bolt && now.phase === 'on' && now.order === null) Object.assign(now, { held: true, from: 0, best: 0, shift: 0, spent: false, sense: null, owed: false });
    else Object.assign(this.#begin(bolt, null), { lying });
  }

  wish(wish: Wish): void {
    this.#wish = wish;
  }

  /** Lets go. Whatever has begun ends in a way that makes sense. */
  release(): void {
    const task = this.#task;
    if (task === null) return;
    task.held = false;
    const { phase, time } = task;
    // A loose bolt swings as soon as the ring is on it, so the end of a quick pull may well come then.
    task.owed = (phase === 'go' || ((phase === 'on' || phase === 'swing') && time < PULL.owed)) && this.#meant(task) !== null;
  }

  /**
   * The cursor draws on to other bolts. The hand brings the one it has on to where a line brings
   * them all, without being pulled any more.
   */
  goOn(sense: Sense): void {
    const task = this.#task;
    if (task === null || task.order !== null) return;
    const { bolt, bolt: { where, thread } } = task;
    task.held = false;
    const done = task.spent || (sense === 'undo' ? !bolt.in || (thread.turn <= TURN.loose && this.holds(bolt)) || this.slack(bolt) : where === 'hole' && thread.turn > LINE.tight - 0.02);
    if (done) return;
    if (sense === 'do up' && where === 'entering' && !this.sets(bolt)) bolt.seats = LINE.tight;
    // Pulled a little the wrong way on the way there, or let go of already.
    if (task.phase === 'swing' && sense === 'do up') this.#next(task, 'on');
    if (task.phase === 'back') this.#orders.unshift({ bolt, sense });
    else task.order = { bolt, sense };
    if (sense === 'do up') Object.assign(task, { shift: 0, time: task.phase === 'on' ? 0 : task.time });
  }

  /** Has the hand do something as soon as it gets to it. */
  order(order: Order): void {
    const { bolt, sense, nips = false } = order;
    // What is that far already is left alone. Only an empty hole says that it is one.
    if (sense === 'undo' ? (!bolt.in && bolt.where !== 'loose') || this.slack(bolt) : bolt.where === 'hole' && bolt.thread.turn > (nips ? TURN.right : LINE.tight) - 0.02) return;
    this.#orders.push({ right: LINE.right + LINE.differs * Math.sin(this.done * 2.4 + this.bolts.indexOf(bolt) * 1.7), ...order });
  }

  /** What the bare hand does of its own accord when it is done with what it has, unless somebody wants something else. */
  then(job: Job): void {
    this.#later = job;
  }

  start(job: Job): void {
    this.#leaveJob();
    this.#leaveTask();
    this.#orders.length = 0;
    this.#job = job;
    this.#take(job.side ?? 'right');
    this.limb.tool(null);
  }

  /** Whether the bare hand has got to where its job wants it, to within so many metres. */
  there(near: number): boolean {
    return this.size === null && this.limb.to === `job ${this.#goal.where}` && this.limb.carried.left < near;
  }

  /** The same for a job that takes a tool of that number along. */
  thereWith(tool: number, near: number): boolean {
    return this.size === tool && this.limb.to === `job ${this.#goal.where}` && this.limb.carried.left < near;
  }

  /** The same for the other hand. */
  thereToo(near: number): boolean {
    const other = this.limbs[this.limb.side === 'right' ? 'left' : 'right'];
    return other.size === null && other.to === `job ${this.#other.where}` && other.carried.left < near;
  }

  /** Where the bare arm comes from. */
  get shoulder(): Vector3 {
    return this.limbs.right.shoulder();
  }

  /** Pushes at the engine, as hard as `way` is long. For one frame. */
  strain(way: Vector3): void {
    this.#pull.copy(way);
    this.#mounted = 'engine';
  }

  /** A blow the eye feels two frames from now. */
  jolt(much: number): void {
    this.#blowIn = { left: 2 / 60, much };
  }

  crumbs(at: Vector3, count: number, coarse = 1, out: Vector3 | null = null): void {
    this.#flecks.fall(at, count, out, coarse);
  }

  #leaveJob(): void {
    this.#job?.leave();
    this.#job = this.#later = null;
  }

  note(what: string, on = ''): void {
    this.notes.push({ t: this.time, what, on });
  }

  // ---- One frame --------------------------------------------------------------------------------

  step(dt: number): void {
    this.time += dt;
    this.#stepBolts(dt);
    this.#pull.set(0, 0, 0);
    this.#after.set(0, 0, 0);
    this.#load = this.#tight = 0;
    if (this.out) this.#stepHands(dt);
    if (this.#task !== null) this.#task.bolt.awake = HAND.keeps;
    for (const bolt of this.bolts) bolt.place(dt, { at: this.limb.carried.at, turned: this.limb.turned }, this.bay.dish.position);
    this.#shake(dt);
    this.dish.step(dt);
    this.#flecks.step(dt);
    this.#listen();
  }

  #stepHands(dt: number): void {
    if (this.#task === null && this.#orders.length > 0) this.#begin(this.#orders[0]!.bolt, this.#orders.shift()!);
    const to = this.#goal;
    let where: string;
    if (this.#task !== null) {
      to.bare = false;
      where = this.#stepTask(dt, this.#task, to);
    } else if (this.#job !== null) {
      Object.assign(to, { bare: true, hold: null });
      to.clear.set(0, HAND.clear, 0);
      if (!this.#job.step(dt, to)) {
        this.#job = this.#later;
        this.#later = null;
      }
      where = `job ${to.where}`;
    } else where = this.#hover(to, dt);
    const busy = this.#task !== null || this.#job !== null;
    this.#idle = busy ? 0 : this.#idle + dt;
    this.#loosened = Math.max(0, this.#loosened - dt * 1.6);
    this.limb.go(dt, to, where, { quick: this.quick, strain: this.#task?.phase === 'on' ? this.#wish.strain : 0, loosened: this.#loosened, tight: this.#tight, after: this.#after });
    this.#goOther(dt);
  }

  #stepBolts(dt: number): void {
    for (const bolt of this.bolts) {
      const { spot: { id, size } } = bolt;
      const news = bolt.step(dt);
      if (news === null) continue;
      const mine = this.#task?.bolt === bolt ? this.#task : null;
      if (news === 'out') {
        this.#machine.turn(id, 0);
        bolt.thread.turn = 0;
        this.note('out', id);
        this.#gone = bolt;
        if (mine?.phase === 'ride' && bolt.travel <= HAND.rides) {
          bolt.where = 'ring';
          this.#next(mine, 'flick');
        } else {
          this.#toss(bolt, bolt.out().multiplyScalar(bolt.pop));
          if (mine !== null) this.#empties(mine);
        }
      } else {
        this.foley.bolt.seat(size, bolt.at.toArray());
        this.#machine.turn(id, bolt.thread.turn);
        this.note('seated', id);
        if (mine?.phase === 'enter' && mine.order !== null) this.#finish(mine);
        else if (mine?.phase === 'enter') {
          this.#next(mine, 'on');
          // Who couldn't wait and has pulled already gets it tight for that, but never too tight.
          mine.from = this.#wish.round === undefined ? this.#wish.pull + clamp(-this.#wish.pull, 0, pullFor(TURN.right)) : 0;
          mine.shift = this.#wish.round?.angle ?? 0;
          mine.best = 0;
          mine.spent = this.sets(bolt);
          mine.errand = false;
        }
      }
    }
  }

  // ---- A bolt -----------------------------------------------------------------------------------

  #begin(bolt: Bolt, order: Order | null): Task {
    this.#leaveJob();
    this.#leaveTask(bolt);
    this.#take(this.sideOf(bolt));
    const task: Task = {
      bolt, order, phase: 'go', time: 0, held: true, asked: true, down: false, from: 0, jump: null, tight: 0, turned: 0, lifted: false, full: false, best: 0, strokes: 0, shift: 0, fresh: true, spent: false, sense: null, errand: !bolt.in, lying: false, owed: false,
    };
    if (!bolt.in && order?.sense === 'undo') this.#gone = bolt;
    else if (bolt.where === 'ring') task.phase = 'carry';
    else if (!bolt.in) task.phase = 'fetch';
    else if (this.limb.to === `on ${bolt.spot.id}` ? order === null && !this.#free(bolt) : order !== null || this.limb.to !== `ready ${bolt.spot.id}`) {
      // Where the ring sits it stays, as long as a pull has room. If not it is set anew now, before anybody pulls: later the hand would go against them.
      this.#angle = this.#starts(this.gripOn(bolt), order?.sense);
    }
    this.#ring.value = this.#angle;
    this.#ring.velocity = 0;
    this.#task = task;
    this.limb.tool(this.#toolFor(bolt));
    // What the hand answers with in the very frame of the press.
    this.#goal.closed = 1.12;
    return task;
  }

  /** Leaves the bolt in hand in a state that makes sense. */
  #leaveTask(next: Bolt | null = null): void {
    const task = this.#task;
    this.#task = null;
    if (task === null) return;
    const { bolt } = task;
    this.#settle(bolt);
    if (bolt.where === 'ring' && (bolt !== next || this.sideOf(bolt) !== this.limb.side)) this.#toss(bolt, this.limb.carried.velocity);
  }

  /** Tells the machine how tight it has become. */
  #settle(bolt: Bolt): void {
    bolt.thread.load = 0;
    if (bolt.where === 'hole') this.#machine.turn(bolt.spot.id, bolt.thread.turn);
  }

  #next(task: Task, phase: Phase): void {
    task.phase = phase;
    task.time = 0;
    task.down = false;
  }

  /** Angle at which the handle begins: at one end for a way that is known, and with room for both for a person. */
  #starts({ arc }: Grip, sense: Sense | null = null): number {
    return mix(...arc, sense === null ? 0.5 : PULL.starts[sense]);
  }

  /** The one in the hand turns out to be this one, which has lain in the dish so far: it goes into that hole now, and the other one lies there. */
  trade(other: Bolt): void {
    const task = this.#task;
    if (task === null || task.bolt.where !== 'ring') return;
    const { bolt } = task;
    const { at } = other.loose;
    const { position, quaternion } = bolt.part.object;
    other.part.object.position.copy(position);
    other.part.object.quaternion.copy(quaternion);
    other.take(this.dish);
    bolt.where = 'loose';
    bolt.lies(this.dish, at.clone());
    task.bolt = other;
    this.#next(task, 'carry');
  }

  /** Whether the handle, as it lies, has room both ways. */
  #free(bolt: Bolt): boolean {
    const [low, high] = this.gripOn(bolt).arc;
    return Math.abs((this.#ring.value - low) / (high - low) - 0.5) < PULL.room;
  }

  /** What a pull that has gone on for a dozen pixels means, or null while it could be either. */
  #meant(task: Task): Sense | null {
    if (task.order !== null || !task.asked || this.#wish.round !== undefined || (task.lying && (task.errand || task.spent))) return null;
    // This press has run it in. Only pulled up from where it began it comes out again.
    if (task.spent) return this.#wish.pull > PULL.means ? 'undo' : null;
    const pull = this.#wish.pull - task.from;
    return Math.abs(pull) < PULL.means ? null : pull > 0 ? 'undo' : 'do up';
  }

  /** A press on an empty hole may still turn into a pull that undoes. The bolt waits a moment for that. */
  #sure(task: Task): boolean {
    if (task.held && task.lying && this.waits(task.bolt)) return false;
    return task.order !== null || task.lying || this.#wish.round !== undefined || this.#meant(task) !== null || this.time - this.#since > PULL.looks;
  }

  /**
   * The pull undoes, and there is nothing to undo any more. So no bolt is brought: what the hand has
   * begun ends in a way that makes sense, and then the ring finds the hole empty.
   */
  #breakOff(task: Task): void {
    const { bolt } = task;
    task.sense = 'undo';
    this.#gone = bolt;
    if (bolt.where === 'entering') {
      const seconds = bolt.turnBack();
      if (seconds > 0.03) this.foley.bolt.spin(bolt.spot.size, (SPIN.turns * seconds) / SPIN.long, seconds, bolt.at.toArray());
      return this.#next(task, 'ride');
    }
    if (bolt.where === 'ring') this.#toss(bolt, this.limb.carried.velocity);
    this.#look(task);
  }

  /** The ring goes to the hole its bolt has left. */
  #look(task: Task): void {
    const { bolt } = task;
    this.#angle = this.#ring.value = this.#starts(this.gripOn(bolt));
    this.#next(task, 'go');
  }

  /** It ticks once on bare metal: empty. */
  #tick(task: Task): void {
    const { bolt, bolt: { spot: { id, mount } } } = task;
    this.foley.knock('steel', 0.2, bolt.rim(0).toArray());
    this.note('empty', id);
    this.bay.mounts[mount].knock(bolt.out().multiplyScalar(-0.008));
    this.#finish(task);
  }

  /** Whether the pull goes on: somebody holds it, or was quicker than the ring. */
  #holding(task: Task): boolean {
    return task.held || (task.owed && task.time < PULL.owed);
  }

  #stepTask(dt: number, task: Task, into: Goal): string {
    const { bolt } = task;
    const { spot: { id, size }, thread } = bolt;
    const tool = this.#toolFor(bolt);
    task.time += dt;
    this.#handle(bolt, into);
    into.closed = 1;
    const auto = task.order !== null;
    if (task.errand && task.sense === null) {
      // The first clear pull counts. Whoever has done it up and draws back over the hole on the way to the next one hasn't changed their mind.
      task.sense = this.#meant(task);
      if (task.sense === 'undo') this.#breakOff(task);
    }
    switch (task.phase) {
      case 'go': {
        // First over it, then down onto it. From nearby that is one movement.
        if (!task.down && this.size === tool && this.limb.to.endsWith(id) && this.limb.carried.left < 0.01) {
          task.down = true;
          this.limb.carried.send(0.055 * this.quick);
        }
        if (bolt.in) bolt.ring(task.down ? 0 : HAND.ready, into.at);
        else bolt.rim(task.down ? 0 : HAND.ready, into.at);
        if (task.down && this.limb.carried.left < 0.0012 && this.size === tool) {
          if (!bolt.in) {
            this.#tick(task);
            return `on ${id}`;
          }
          this.#contact(bolt);
          this.#next(task, 'on');
          return this.#stepTask(0, task, into);
        }
        // Let go of before it was there: it sits down on it all the same, unless the cursor has gone on.
        if (!task.held && !task.owed && !auto && !task.down && bolt.in && this.#away > 0.12) this.#task = null;
        return task.down ? `on ${id}` : `ready ${id}`;
      }
      case 'on': {
        this.#work(dt, task, into);
        return `on ${id}`;
      }
      case 'swing': {
        this.#swing(dt, task);
        this.#handle(bolt, into);
        bolt.ring(task.lifted ? 0.009 : 0, into.at);
        into.closed = task.time < 0.09 ? 0.72 : 0.98;
        return `on ${id}`;
      }
      case 'ride': {
        // The bolt climbs into the ring and rattles it.
        bolt.ring(bolt.rides + 0.0035, into.at);
        into.at.y += 0.07 * soft((bolt.drawn - HAND.rides) / 0.06);
        const wound = SPIN.winds * soft(bolt.drawn / bolt.travel);
        into.along.copy(alongAt(into.out, this.#ring.value + bolt.waggle * SPIN.waggle - wound));
        into.closed = 0.84;
        if (this.#orders.length > 0) this.#finish(task);
        return `on ${id}`;
      }
      case 'flick': {
        const over = this.bay.dish.position.clone().sub(bolt.ring(bolt.travel)).setY(0);
        const far = Math.min(0.03, over.length() * 0.2);
        bolt.ring(bolt.travel + 0.0035, into.at).addScaledVector(over.normalize(), far).add(new Vector3(0, 0.034, 0));
        into.along.copy(alongAt(into.out, this.#ring.value + 12));
        into.out.addScaledVector(over, 0.45).normalize();
        into.along.addScaledVector(into.out, -into.along.dot(into.out)).normalize();
        into.closed = 0.9;
        if (bolt.where === 'ring' && (task.time > 0.055 || this.#orders.length > 0)) this.#toss(bolt, this.limb.carried.velocity);
        if (this.#orders.length > 0) this.#finish(task);
        else if (task.time > 0.12) this.#empties(task);
        return `flick ${id}`;
      }
      case 'fetch': {
        // One that nobody has comes out of a tin, and in the dish it is as soon as a hand covers it.
        if (bolt.lost && this.limb.to === `fetch ${id}` && this.limb.carried.left < 0.05) bolt.lies(this.dish, new Vector3(0, 0.012, 0));
        const at = bolt.lost ? this.bay.dish.position : bolt.at;
        into.out.set(0, 1, 0).addScaledVector(AHEAD, -0.35).normalize();
        const { angle, lean, elbow } = FETCHING[this.limb.side];
        into.along.copy(alongAt(into.out, angle + bolt.aside));
        into.at.copy(at).addScaledVector(into.out, 0.004);
        into.clear.set(0, HAND.clear, 0);
        leanBy(lean, into.lean);
        into.elbow = elbow;
        into.roll = this.limb.rollFor(into, tool);
        into.closed = 0.92;
        if (!task.asked && this.#aim !== bolt && this.#away > 0.12) this.#leaveTask();
        else if (this.size === tool && bolt.where !== 'rising' && !bolt.lost && this.limb.to === `fetch ${id}` && this.limb.carried.left < 0.007) {
          bolt.take(this.dish);
          this.foley.spanner.fit(size, at.toArray());
          this.note('picked', id);
          this.#next(task, 'carry');
        }
        return `fetch ${id}`;
      }
      case 'carry': {
        this.#angle = this.#ring.value = this.#starts(this.gripOn(bolt));
        this.#handle(bolt, into);
        bolt.ring(Math.min(bolt.travel, HAND.rides) + 0.006, into.at);
        // A long one is let go of in front of its hole and slides in by itself.
        if (bolt.travel > HAND.rides) into.at.y += 0.08;
        if (!task.asked && this.#aim !== bolt && this.#away > 0.12) this.#leaveTask();
        else if (task.asked && this.#sure(task) && bolt.where === 'ring' && this.limb.to === `carry ${id}` && this.limb.carried.left < 0.006) {
          const seconds = this.#spin(bolt);
          bolt.enter(seconds);
          if (this.sets(bolt)) bolt.seats = TURN.loose;
          else if (task.order !== null) bolt.seats = LINE.tight;
          this.#next(task, 'enter');
        }
        return `carry ${id}`;
      }
      case 'enter': {
        bolt.ring(bolt.rides, into.at);
        into.along.copy(alongAt(into.out, this.#ring.value - bolt.waggle * SPIN.waggle));
        into.closed = 0.86;
        if (this.#orders.length > 0) this.#finish(task);
        return `on ${id}`;
      }
      case 'back': {
        bolt.ring(0, into.at);
        thread.rest(dt);
        this.#feel(dt, bolt, 0);
        into.closed = 0.94;
        if (task.time > 0.1) this.#finish(task);
        return `on ${id}`;
      }
    }
  }

  /** The bolt is out for good. One that was brought against its will leaves a hole to look at. */
  #empties(task: Task): void {
    if (task.errand) this.#look(task);
    else this.#finish(task);
  }

  #finish(task: Task): void {
    if (this.#task !== task) return;
    this.#settle(task.bolt);
    this.#task = null;
  }

  /** Fills in the handle where it is on this bolt. */
  #handle(bolt: Bolt, into: Goal): void {
    this.#hold(bolt, this.gripOn(bolt), this.limb, into, this.#ring.value);
  }

  #hold(bolt: Bolt, grip: Grip, limb: Limb, into: Goal, degrees: number): void {
    bolt.out(into.out);
    into.along.copy(alongAt(into.out, degrees));
    leanBy(grip.lean, into.lean);
    into.elbow = grip.elbow;
    into.clear.copy(into.out).multiplyScalar(HAND.clear).setY(HAND.clear);
    // A fist keeps its hold for the whole stroke, so this is asked once for its middle.
    let roll = this.#rolls.get(grip);
    if (roll === undefined) {
      const along = alongAt(into.out, (grip.arc[0] + grip.arc[1]) / 2);
      this.#rolls.set(grip, (roll = limb.rollFor({ at: bolt.ring(0), out: into.out, along, lean: into.lean, elbow: into.elbow }, grip.tool ?? bolt.spot.size)));
    }
    into.roll = roll;
  }

  #contact(bolt: Bolt): void {
    const { id, size } = bolt.spot;
    this.foley.spanner.fit(size, bolt.at.toArray());
    this.note('contact', id);
    this.bay.mounts[bolt.spot.mount].knock(bolt.out().multiplyScalar(-0.012));
  }

  /** Pull in metres that counts now, whoever pulls. */
  #pulled(task: Task): number {
    const { order, bolt } = task;
    if (order !== null) {
      const quick = this.quick;
      if (order.sense === 'undo') {
        const need = bolt.spot.seized && bolt.thread.turn > 0.6 ? 0.1 : 0.075;
        return need * soft((task.time + 0.012) / (0.15 * quick));
      }
      // Until it begins to feel hard, and off again.
      const rise = soft(task.time / (0.2 * quick));
      return -pullFor(order.nips === true ? order.right ?? LINE.right : LINE.tight + 0.02) * rise * (task.shift > 0 ? Math.max(0, 1 - (task.time - task.shift) / NIPPED) : 1);
    }
    const { round, pull } = this.#wish;
    if (round === undefined) return pull - task.from;
    const { lever } = ringOf(this.#toolFor(bolt));
    const wanted = round.angle - task.shift;
    const have = (this.#ring.value - this.#angle) * DEGREE;
    // A hand nearer to the bolt has less of a lever, and one further out more.
    return (wanted - have) * lever * clamp(round.radius / lever, 0.55, 1.35);
  }

  /** The ring sits on the head and is pulled. */
  #work(dt: number, task: Task, into: Goal): void {
    const { bolt, order } = task;
    const { spot: { id, size }, thread } = bolt;
    bolt.ring(0, into.at);
    if (task.jump !== null) {
      task.jump -= dt;
      this.#feel(dt, bolt, thread.load);
      if (task.jump <= 1e-6) this.#letGo(task);
      return;
    }
    if (order === null && !this.#holding(task)) return this.#next(task, 'back');
    const sense = this.#meant(task);
    if (sense !== null && sense !== task.sense) {
      task.sense = sense;
      if (task.spent) Object.assign(task, { spent: false, from: 0 });
    }
    if (order === null) this.#slip(dt, bolt);
    let pull = this.#pulled(task);
    if (task.spent) pull = clamp(pull, -pullFor(TURN.loose), 0);
    const [before, tight] = [thread.load, thread.turn];
    const news = thread.step(dt, pull, this.quick);
    if (tight < TURN.last && thread.turn >= TURN.last && news !== 'strip') this.note('last', id);
    const [least] = this.gripOn(bolt).arc;
    const crept = this.#seen(thread.crept() / DEGREE, tight, thread.turn, this.#ring.value - least - 6);
    this.#ring.value = Math.max(least - 4, this.#ring.value + crept);
    if (thread.stripped && this.#ring.value <= least - 3.9) this.#ring.value = this.#angle;
    bolt.angle += crept * DEGREE;
    this.#handle(bolt, into);
    const load = thread.load;
    const size1 = Math.abs(load);
    this.#feel(dt, bolt, load);
    if (load < 0) into.elbow += SHOWS.lifts * soft(size1);
    // One without a thread goes round without any hold, but not without a sound.
    if (size1 > 0.22 || (thread.stripped && crept !== 0)) this.foley.bolt.creak(size1, size, clamp(Math.abs(crept) * 1.4 + thread.strain * 0.25, 0, 1), bolt.at.toArray());
    if (Math.abs(before) < 0.12 && size1 >= 0.12) this.note('load', id);
    into.closed = 1.02 + 0.07 * Math.min(1.3, size1);
    // Rust gives in crumb by crumb.
    if (thread.kind.seized && thread.strain > 0.1 && load > 0.9 && Math.floor(this.time * 24) !== Math.floor((this.time - dt) * 24)) this.#flecks.fall(bolt.at, 1);

    // Too much: it goes again, and what is under the head comes off in crumbs.
    const more = clamp((-load - LOAD.enough) / (TURN.stripped - LOAD.enough), 0, 1);
    if (more > 0 && Math.floor(this.time * SHOWS.crumbs) !== Math.floor((this.time - dt) * SHOWS.crumbs)) this.#flecks.fall(bolt.at, 1 + Math.round(more), into.out, SHOWS.coarse);

    if (news === 'crack') {
      task.tight = clamp(before, 0.4, 1.35);
      this.foley.bolt.crack(size, Math.min(1, task.tight), bolt.at.toArray());
      this.note('crack', id);
      task.jump = crackLead(Math.min(1, task.tight));
    } else if (news === 'right') {
      this.note('right', id);
      this.bay.mounts[bolt.spot.mount].knock(new Vector3().crossVectors(into.out, into.along).multiplyScalar(-0.05));
      this.limb.bend.velocity += SHOWS.jolts;
      this.#flecks.fall(bolt.at, SHOWS.seats, into.out, SHOWS.coarse);
    } else if (news === 'strip') {
      this.foley.bolt.strip(size, bolt.at.toArray());
      this.note('strip', id);
      this.#machine.turn(id, TURN.stripped);
      this.limb.bend.velocity += 3.2;
      this.#blowIn = { left: 1 / 60, much: 0.24 };
      this.#loosened = 0.35;
      this.#flecks.fall(bolt.at, 6, into.out, SHOWS.coarse);
      this.#flecks.fall(bolt.at, GONE.crumbs, into.out, SHOWS.coarse, true);
    } else if (load >= 0.13 && thread.turn <= TURN.loose + 0.05) {
      // Already loose: it simply comes along, and whoever pulled before the ring was on has pulled enough.
      this.#next(task, 'swing');
      task.tight = 0;
    }
    if (order?.sense !== 'do up') return;
    // One without a thread never gets there.
    const enough = order.nips === true ? load < 0.03 - (order.right ?? LINE.right) || thread.stripped || task.time > LINE.most : thread.turn > LINE.tight - 0.02 || task.time > 0.7;
    if (task.shift === 0 && enough) task.shift = task.time;
    if (task.shift > 0 && task.time >= task.shift + NIPPED) {
      this.note('nipped', id);
      this.#finish(task);
    }
  }

  /** Degrees one sees the ring turn while a bolt gets tight, with so much `room` left. From right on it stands, and past `LOAD.enough` it goes again. */
  #seen(degrees: number, from: number, to: number, room: number): number {
    const by = to - from;
    if (by <= 0 || to <= TURN.right || to >= TURN.stripped) return degrees;
    const share = (low: number, high: number) => Math.max(0, Math.min(high, to) - Math.max(low, from)) / by;
    return degrees * (1 - (1 - SHOWS.stands) * share(TURN.right, LOAD.enough)) - clamp(room, 0, SHOWS.goes * by * share(LOAD.enough, Infinity));
  }

  /** A pull along the handle turns nothing: the hand slides on the shaft, and one hears skin on steel. */
  #slip(dt: number, bolt: Bolt): void {
    const { pull, strain } = this.#wish;
    const left = strain - this.#slid;
    this.#slid += left * (1 - Math.exp(-dt / 0.06));
    if (pull !== 0 || Math.abs(left) < 0.003) return;
    this.foley.wipe(clamp(Math.abs(left) / 0.05, 0.15, 0.8), 'iron', bolt.at.toArray());
    if (!this.#strained) this.note('strain', bolt.spot.id);
    this.#strained = true;
  }

  /** The bolt lets go. */
  #letGo(task: Task): void {
    const { bolt, tight } = task;
    const { id, mount, seized } = bolt.spot;
    task.jump = null;
    this.#machine.turn(id, TURN.loose);
    this.note('jump', id);
    this.#next(task, 'swing');
    // What was pulled beyond the crack counts, so one long pull takes it all the way.
    if (this.#wish.round === undefined && task.order === null) task.from += pullFor(task.tight);
    else task.from = 0;
    task.fresh = !this.holds(bolt);
    task.best = this.#ring.value;
    this.#ring.velocity = (CRACK.kick * (0.45 + 0.55 * tight)) / DEGREE;
    bolt.thread.load = 0;
    const way = new Vector3().crossVectors(this.#goal.out, this.#goal.along);
    this.bay.mounts[mount].knock(way.multiplyScalar(0.05 * tight));
    this.jolt(0.2 + 0.1 * tight);
    this.#loosened = 0.16 * tight;
    this.#flecks.fall(bolt.at, seized ? 26 : Math.round(6 + 8 * tight), bolt.out());
  }

  /** The ring swings with the hand and takes the bolt along. */
  #swing(dt: number, task: Task): void {
    const { bolt, order } = task;
    const [low, high] = this.gripOn(bolt).arc;
    const before = this.#ring.value;
    const { lever } = ringOf(this.#toolFor(bolt));
    const kick = 15 * (0.4 + 0.6 * task.tight) * (task.tight > 0 ? 1 : 0);
    let wanted = this.#angle + kick;
    let out = order !== null && task.fresh && task.time > 0.075 * this.quick;
    const { round, pull, speed } = this.#wish;
    if (order === null && round !== undefined) {
      wanted = this.#stroke(task, round.angle, [low, high]);
      out = task.fresh && !task.lifted && (task.turned > TURNS.whole || (task.strokes > 0 && (task.turned > TURNS.free || speed > PULL.flick * 3)));
    } else if (order === null) {
      const further = pull - task.from;
      wanted += Math.min(further, further < PULL.out ? further : PULL.out + (further - PULL.out) * 0.3) / lever / DEGREE;
      out = this.#holding(task) && task.fresh && task.time > 0.05 && (further > PULL.out || speed > PULL.flick);
    }
    this.#ring.step(dt, clamp(wanted, low - 3, high + 4), 1 / CRACK.swing, 0.86);
    const by = this.#ring.value - before;
    if (!task.lifted && by > 0) {
      bolt.angle += by * DEGREE;
      task.turned += by;
      if (by > 0.15) this.foley.bolt.creak(0.17, bolt.spot.size, clamp(by / 8, 0.1, 0.6), bolt.at.toArray());
    }
    this.#feel(dt, bolt, 0);
    const { keeps } = bolt.part;
    if (out && keeps !== undefined) {
      // A clip stays on its hose and only lets go of it.
      this.foley.bolt.spin(bolt.spot.size, LAST.turns, LAST.long, bolt.at.toArray());
      bolt.thread.turn = keeps;
      this.#machine.turn(bolt.spot.id, keeps);
      this.note('slack', bolt.spot.id);
      this.#learn(bolt);
      this.#next(task, 'back');
      return;
    }
    if (out && this.holds(bolt) && !bolt.thread.stripped && bolt.thread.turn > TURN.hangs) {
      // What something pulls at doesn't come off just because somebody wants it looser. It runs out to its last threads and goes on holding.
      bolt.thread.turn = TURN.hangs;
      this.#machine.turn(bolt.spot.id, TURN.hangs);
      this.foley.bolt.spin(bolt.spot.size, LAST.turns, LAST.long, bolt.at.toArray());
      this.note('hangs', bolt.spot.id);
      task.fresh = false;
    } else if (out) {
      const seconds = this.#spin(bolt);
      bolt.rise(seconds);
      this.note('rise', bolt.spot.id);
      this.#learn(bolt);
      this.#next(task, 'ride');
      return;
    }
    if ((order !== null || !this.#holding(task)) && task.time > 0.16 * (order === null ? 1 : this.quick)) this.#next(task, 'back');
    // Pulled back the other way it's a bolt to be tightened again.
    if (order === null && round === undefined && task.held && pull - task.from < -0.03 && task.time > 0.12) {
      this.#next(task, 'on');
      task.from = pull;
      this.#angle = this.#ring.value;
    }
  }

  /** One more of its kind. */
  #learn({ spot: { kind } }: Bolt): void {
    this.done++;
    if (kind !== undefined) this.kinds.set(kind, (this.kinds.get(kind) ?? 0) + 1);
  }

  /** Whether a pull that undoes has nothing left to do there: something holds the bolt on its last threads, or it is a clip. */
  slack(bolt: Bolt): boolean {
    const { keeps } = bolt.part;
    return bolt.in && (keeps === undefined ? this.holds(bolt) && bolt.thread.turn < TURN.seated : bolt.thread.turn < keeps + 0.05);
  }

  /** Where the handle should be for a hand that has gone round by `angle`. Lifts the ring and sets it down again. */
  #stroke(task: Task, angle: number, [low, high]: readonly [number, number]): number {
    const ring = this.#ring.value;
    const start = low + (high - low) * 0.1;
    const wanted = this.#angle + (angle - task.shift) / DEGREE;
    if (!task.lifted) {
      task.best = Math.max(task.best, wanted);
      const full = wanted > high && ring > high - 4;
      // Going back lifts it as well.
      if (!full && wanted > task.best - 5) return wanted;
      Object.assign(task, { lifted: true, full, best: wanted });
      this.limb.carried.send(0.05);
      return full ? start : wanted;
    }
    task.best = Math.min(task.best, wanted);
    if (task.full ? ring > start + 4 : wanted < task.best + 3) return task.full ? start : Math.max(low, wanted);
    // Down for another bite, and from here on the hand counts anew.
    Object.assign(task, { lifted: false, full: false, best: ring, strokes: task.strokes + 1, shift: angle - (ring - this.#angle) * DEGREE });
    this.limb.carried.send(0.05);
    this.#contact(task.bolt);
    return ring;
  }

  /** The sound of the thread, in or out. Says how long it takes. */
  #spin(bolt: Bolt): number {
    const seconds = SPIN.long * this.quick * (bolt.spot.size / 13) ** 0.4;
    return this.foley.bolt.spin(bolt.spot.size, SPIN.turns, seconds, bolt.at.toArray());
  }

  #toss(bolt: Bolt, with_: Vector3): void {
    if (this.slips(bolt)) {
      bolt.where = 'loose';
      this.note('slips', bolt.spot.id);
      return;
    }
    const n = this.notes.length;
    const a = n * 2.39996;
    const to = new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(bolt.part.long > 0.05 ? 0.008 : 0.026).setY(0.012);
    const spin = new Vector3(Math.sin(n * 1.7), 0.3 * Math.cos(n), Math.cos(n * 2.3)).multiplyScalar(13).add(with_.clone().cross(UP).multiplyScalar(-6));
    if (bolt.part.long > 0.05) spin.multiplyScalar(0.3);
    bolt.toss(this.dish, this.bay.dish.position, to, 0.075, spin);
    this.note('toss', bolt.spot.id);
  }

  /** What a load does to hand, handle and what the bolt is in. */
  #feel(dt: number, bolt: Bolt, load: number): void {
    const { thread, spot } = bolt;
    const way = new Vector3().crossVectors(this.#goal.out, this.#goal.along);
    this.#load = load;
    const much = Math.abs(load);
    // Past enough everything shows that something is about to give: hand, handle, arm, and the engine that leans along.
    const last = load < 0 ? clamp((much - LOAD.enough) / (TURN.stripped - LOAD.enough), 0, 1) : 0;
    this.#pull.copy(way).multiplyScalar(load * (1 + 1.4 * last));
    this.#tight = clamp((much - SHOWS.pale[0]) / (SHOWS.pale[1] - SHOWS.pale[0]), 0, 1) + last;
    const hard = clamp((much - 0.8) / 0.2, 0, 1) * (load > 0 ? 0.4 + 0.6 * thread.strain : 1);
    const t = this.time * Math.PI * 2;
    const [low, high] = [Math.sin(t * 9.3) + 0.6 * Math.sin(t * 13.7 + 1), Math.sin(t * 8.1 + 2) + 0.6 * Math.sin(t * 12.3)];
    const [beat, calm] = much > 0.2 ? SWING.handleLoaded : SWING.handle;
    // From right on the handle stands like the bolt, until it goes on.
    const bends = load < 0 && much > TURN.right ? TURN.right + (Math.min(much, LOAD.enough) - TURN.right) * SHOWS.stands + Math.max(0, much - LOAD.enough) : much;
    this.limb.bend.step(dt, Math.sign(load) * LOAD.bend * bends * (1 + 0.12 * bends + 0.35 * last) + hard * mix(...SHOWS.shakes, last) * low, beat, calm);
    this.#after.copy(way).multiplyScalar(Math.sign(load) * SHOWS.follows * last).setY(this.#after.y + (load < 0 ? mix(...SHOWS.over, last) * soft(much) : 0)).addScaledVector(way, hard * mix(...SHOWS.arm, last) * low).addScaledVector(AHEAD, hard * mix(...SHOWS.arm, last) * high);
    this.#mounted = spot.mount;
  }
  #mounted: Mount = 'engine';

  // ---- Without a bolt ----------------------------------------------------------------------------

  #hover(into: Goal, dt: number): string {
    const { bare } = into;
    Object.assign(into, { closed: 0.93, bare: false });
    this.limb.bend.step(dt, 0, ...SWING.handle);
    const bolt = this.#aim;
    if (bolt !== null && this.here) {
      if (bolt.where === 'hole') {
        const { id } = bolt.spot;
        this.#take(this.sideOf(bolt));
        this.limb.tool(this.#toolFor(bolt));
        if (this.limb.to !== `ready ${id}`) {
          this.#angle = this.#starts(this.gripOn(bolt));
          this.#ring.value = this.#angle;
        }
        this.#handle(bolt, into);
        bolt.ring(HAND.ready, into.at);
        this.#idle = 0;
        return `ready ${id}`;
      }
      // An empty hole: its bolt is fetched before anybody has to ask.
      if (bolt.where === 'loose' && bolt.loose.still > 0 && bolt !== this.#gone && this.#rests > HAND.waits) {
        const task = Object.assign(this.#begin(bolt, null), { held: false, asked: false });
        return this.#stepTask(0, task, into);
      }
    }
    if (this.hint !== null && this.here) {
      this.#take(this.hint.side ?? 'right');
      this.limb.tool(null);
      Object.assign(into, { bare: true, hold: null });
      into.clear.set(0, HAND.clear, 0);
      this.hint(into);
      this.#idle = 0;
      return `near ${into.where}`;
    }
    // For a moment it stays where it is: most of the time something else comes right away.
    if (this.#idle < HAND.lingers && this.limb.to !== '' && this.here) {
      // The goal still says where a ring or a wrist belongs, whatever the hand holds in the middle of a change.
      into.bare = bare;
      if (!bare) return this.limb.to;
      // Fingers that open where they are go through whatever is beside the thing they held. Round something big they stay, and only get slack.
      const slack = into.hold === OVER && into.closed > HAND.slack - 0.01;
      if (this.limb.to !== 'away') into.at.addScaledVector(into.out, slack ? HAND.laid : HAND.away);
      into.closed = slack ? HAND.slack : HAND.open;
      return 'away';
    }
    if (Math.abs(this.#across) > MIDDLE) this.#take(this.#across < 0 ? 'left' : 'right');
    return this.#rest(this.limb, into);
  }

  get #across(): number {
    const { direction } = this.#ray;
    return direction.dot(RIGHT) / Math.max(0.1, direction.dot(AHEAD));
  }

  #looks(): boolean {
    const up = RIGHT.clone().cross(AHEAD);
    const [at, along] = [REST.right, REST.along].map(([right, high, ahead]) => new Vector3().addScaledVector(RIGHT, right).addScaledVector(up, high).addScaledVector(AHEAD, ahead)) as [Vector3, Vector3];
    at.add(new Vector3(...STAND.at));
    const { above, below } = REST.room;
    return REST.room.at.every((far) => this.bay.tris.cast(at.clone().addScaledVector(along, far).addScaledVector(UP, above), DOWN, above + below) === null);
  }

  /** Low and at its own edge of the picture, where it hides nothing, and a little curious about the cursor. An empty hand gets its spanner first. */
  #rest(limb: Limb, into: Goal): 'rest' | 'pocket' {
    const side = limb.side === 'right' ? 1 : -1;
    // Fingers that have just held a cap hold nothing now.
    if (limb.size !== null && limb.size >= FINGERS) limb.tool(null);
    if (limb.size === null && limb.to === 'pocket' && limb.carried.left < 0.05) limb.has(13);
    const where = limb.size === null ? 'pocket' : 'rest';
    Object.assign(into, { bare: false, closed: 0.93, elbow: REST.elbow });
    const { direction } = this.#ray;
    const [up, t] = [RIGHT.clone().cross(AHEAD), this.time + side];
    const eye = ([right, high, ahead]: readonly [number, number, number], to: Vector3) => to.addScaledVector(RIGHT, side * right).addScaledVector(up, high).addScaledVector(AHEAD, ahead);
    eye(where === 'pocket' ? REST.pocket : REST[this.#room ? limb.side : 'left'], into.at.set(...STAND.at));
    into.at.addScaledVector(direction, 0.06).addScaledVector(AHEAD, -0.06);
    into.at.add(new Vector3(Math.sin(t * 1.1) * 0.0012, Math.sin(t * 1.7) * 0.0018, 0));
    eye(REST.out, into.out.set(0, 0, 0)).normalize();
    eye(REST.along, into.along.set(0, 0, 0));
    into.along.addScaledVector(into.out, -into.along.dot(into.out)).normalize();
    leanBy(REST.lean, into.lean);
    // Over the front of the car, not through it.
    into.clear.set(0, 0.16, 0);
    into.roll = limb.rollFor(into, limb.size ?? 13);
    return where;
  }

  /** The other hand. When the next in line is hers, she's over it before it's her turn. */
  #goOther(dt: number): void {
    const other = this.limbs[this.limb.side === 'right' ? 'left' : 'right'];
    const into = this.#other;
    other.bend.step(dt, 0, ...SWING.handle);
    Object.assign(into, { bare: true, hold: null });
    if (this.#job?.other?.(dt, into) === true) {
      other.tool(null);
      other.go(dt, into, `job ${into.where}`, { quick: this.quick, strain: 0, loosened: 0, tight: 0 });
      return;
    }
    into.bare = false;
    const order = this.#orders.find(({ bolt }) => bolt.spot.grips[this.limb.side] === undefined);
    if (order === undefined || !order.bolt.in) {
      other.go(dt, into, this.#rest(other, into));
      return;
    }
    const { bolt: next, sense } = order;
    const grip = next.spot.grips[other.side]!;
    this.#hold(next, grip, other, into, this.#starts(grip, sense));
    next.ring(HAND.ready * 2, into.at);
    other.tool(grip.tool ?? next.spot.size);
    other.go(dt, into, `ready ${next.spot.id}`, { quick: this.quick, strain: 0, loosened: 0 });
  }

  #shake(dt: number): void {
    for (const name of MOUNTS) this.bay.mounts[name].step(dt, name === this.#mounted ? this.#pull : ZERO);
    (['x', 'y', 'z'] as const).forEach((axis, i) => { this.push[axis] = this.#eye[i]!.step(dt, this.#pull[axis] * GIVE.eye, 5, 0.7); });
    this.blow = 0;
    if (this.#blowIn === null) return;
    this.#blowIn.left -= dt;
    if (this.#blowIn.left > 1e-6) return;
    this.blow = this.#blowIn.much;
    this.#blowIn = null;
  }

  #listen(): void {
    for (const bolt of this.bolts) {
      const { loose, spot: { id, size } } = bolt;
      if (bolt.where !== 'loose' || bolt.rang || loose.blow < 0.25) continue;
      bolt.rang = true;
      const lying = this.bolts.filter((other) => other !== bolt && other.where === 'loose').length;
      this.foley.bolt.tray(size, lying / 12, this.bay.dish.position.toArray());
      this.note('rings', id);
    }
  }

  /** Numbers for tests and for looking at movement as a line. */
  measure(): { side: Side; ring: number[]; wrist: number[]; elbow: number[]; angle: number; bend: number; load: number; wristBend: { up: number; side: number }; engine: number } {
    const { limb, limb: { seen: { wrist, elbow, bend } } } = this;
    return {
      side: limb.side, ring: limb.carried.at.toArray(), wrist: wrist.toArray(), elbow: elbow.toArray(),
      angle: this.#ring.value, bend: limb.bend.value, load: this.#load, wristBend: bend, engine: this.bay.mounts.engine.moved,
    };
  }
}

const ZERO = new Vector3();

/** The pull that makes a load. */
function pullFor(load: number): number {
  let [low, high] = [0, 0.2];
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (loadOf(middle) < load) low = middle;
    else high = middle;
  }
  return high;
}
