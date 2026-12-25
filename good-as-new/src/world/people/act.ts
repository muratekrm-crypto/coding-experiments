/**
 * Somebody who acts: a puppet that is told *what* to do and knows how he does it.
 *
 *     const hayri = new Person(await models.load('hayri'), { ...LOOKS.hayri, who: 'hayri', around });
 *     stage.scene.add(hayri.puppet);
 *     hayri.place(new Vector3(1.3, 0, 3.2), 60);
 *     hayri.waits();                                  // from now on he has something to do by himself
 *     hayri.do('looks_into');                          // and does this first
 *     hayri.speaks(speaker);                          // mouth, head and hands follow his voice
 *     hayri.ears.noise = 'chirps';                    // what he hears, he acts on
 *     hayri.notice('compressor', 'compressor');
 *     hayri.pass(dt);                                 // once per frame
 *     save.hayri = hayri.save();
 *
 * What a clip can say is in `clips/actor.ts`, how to write one in `clips/README.md`. Clips share a
 * body by layers: body, hands, face, eyes. A new one sends away whoever has a layer it needs, and
 * what that one had asked for goes back by itself, from wherever it was. Nothing is a recording, so
 * a saved game knows only what he was doing and for how long: loading does it again, unseen.
 */
import { Vector3 } from 'three';
import type { Expression, Feeling } from './face.ts';
import type { Mouth } from './puppet-mesh.ts';
import type { Gait, Seat } from './puppet-moves.ts';
import { ahead, between, ease, flat } from './puppet-moves.ts';
import { cabin } from './puppet-drape.ts';
import { SIDES, chance, turned, way } from './puppet-rig.ts';
import type { Side } from './puppet-rig.ts';
import { Puppet, RATE } from './puppet.ts';
import type { Led, PuppetOptions } from './puppet.ts';
import type { Mould } from '../render/model.ts';
import { Actor } from './clips/actor.ts';
import type { Args, Around, At, Clip, Ears, Gaze, Idle, Layer, Script, Stage, Voice } from './clips/actor.ts';
import { Frame, PARTS } from './clips/frame.ts';
import type { Part } from './clips/frame.ts';
import { CLIPS } from './clips/index.ts';
import type { ClipName } from './clips/index.ts';
import { Headroom } from './clips/headroom.ts';
import { MANNERS, SPIRITS, mannerOf } from './clips/manner.ts';
import type { Manner, Spirit } from './clips/manner.ts';
import { Palm } from './clips/palm.ts';
import type { Where } from './clips/spots.ts';
import { Things, isLoose } from './clips/things.ts';
import type { Maker, ThingsNow } from './clips/things.ts';
import type { How } from './clips/track.ts';
import { Waiting } from './clips/waiting.ts';
import type { WaitingNow } from './clips/waiting.ts';

export type { Args, Around, At, Ears, Voice } from './clips/actor.ts';
export type { ClipName } from './clips/index.ts';

export interface PersonOptions extends PuppetOptions {
  /** Whose habits he has: `sabri`, `hayri`, `fikret`. Left out: those of anybody who waits. */
  who?: string;
  manner?: Partial<Manner>;
  around?: Partial<Around>;
  /** Things that no pack brings: `maker(stage.materials)`. */
  props?: Maker;
}

/** Whoever is more important keeps a layer: standing about, habits, what the game asks for. */
const RANK = { stands: 0, waits: 1, does: 2 } as const;
type Rank = keyof typeof RANK;
/** After these he goes on holding what he has taken: that is what they are for. */
const KEEPS: ReadonlySet<ClipName> = new Set(['takes', 'receives', 'gets_out']);

/** A foot that stays where it is although the rest of him goes. */
interface Pin {
  readonly from: Vector3;
  readonly fromYaw: number;
  readonly fromHeel: number;
  readonly to: Vector3 | null;
  readonly yaw: number;
  readonly start: number;
  readonly over: number;
  readonly high: number;
  readonly heel: number;
}

interface Claim {
  to: Where;
  over: number;
}

/** One clip that is being played. */
interface Run {
  readonly name: ClipName;
  readonly args: Args;
  readonly seed: number;
  readonly rank: Rank;
  readonly clip: Clip;
  readonly actor: Actor;
  readonly script: Script;
  /** Where he stood when it began. */
  readonly from: Here;
  /** What he had in his hands and pockets when it began. */
  readonly had: ThingsNow;
  begun: number;
  over: boolean;
  until: (() => boolean) | null;
  feels: Feeling | Expression | null;
  mouth: Mouth | null;
  gaze: Gaze | null;
  pace: number;
  /** Steps that only this clip takes. */
  strides: Partial<Gait> | null;
  readonly hands: Partial<Record<Side, Claim>>;
}

/** What `do` gives back. */
export interface Doing {
  readonly name: ClipName;
  readonly done: boolean;
  /** Asks him to come to an end. Clips that hold on end at once, others finish what they are at. */
  end(): void;
}

/** Where somebody stands, or the seat he sits on. */
interface Here {
  readonly at: readonly [number, number, number];
  readonly yaw: number;
  readonly sits: boolean;
  /** Height of what his feet are on, if it isn't the floor. */
  readonly on: number | null;
}

export interface PersonNow extends Here {
  /** Where he was going. */
  way: { points: [number, number, number][]; yaw: number | null } | null;
  /** `habit`: nobody has asked him to. */
  does: { name: ClipName; args: Args; seed: number; poses: number; from: Here; had: ThingsNow; habit: boolean }[];
  waits: WaitingNow;
  /** Where his hands live just now. */
  idle: Idle;
  /** Where his feet stand if that isn't under him. */
  feet: Partial<Record<Side, readonly [x: number, y: number, z: number, yaw: number]>>;
  feels: Feeling;
  things: ThingsNow;
}

const UP = new Vector3(0, 1, 0);
const DEG = 180 / Math.PI;
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
/** By how much the steps of somebody grow who hurries, against how much quicker they come. */
const LONGER = 0.65;
/** What is left after a pose of a back that has gone along with a hand, while the hand is there. */
const LEANS = 0.97;
/** And when it has gone somewhere else he comes up again: gently at first, and not past himself. For each pose. */
const STRAIGHTENS = 0.36;
/** Nobody who loads a game sees more of it than this. */
const REMEMBERS = 12 * 60 * RATE;
/** Poses that somebody needs to stand there as if he had stood there for long. */
const SETTLES = 26;
/** Hands pull the back along, and that takes a while: so many of the last poses are done for real. */
const SEEN = 72;

export class Person implements Stage {
  readonly name: string;
  readonly puppet: Puppet;
  readonly manner: Manner;
  readonly palms: Readonly<Record<Side, Palm>>;
  readonly things: Things;
  readonly around: Around;
  readonly ears: Ears = { engine: 0, noise: 'quiet', chirps: 0 };
  readonly luck: () => number;
  readonly idle: Idle = { home: null, stays: 0, at: 'ahead', looks: 0 };
  readonly #seed: number;
  readonly #waiting: Waiting;
  #runs: Run[] = [];
  #clock = 0;
  #owed = 0;
  #feels: Feeling | Expression = 'calm';
  #felt: Feeling | Expression = 'calm';
  #mouthNow: Mouth | null = null;
  #gaze: Gaze | null = null;
  #glance: { at: Gaze; start: number; end: number } | null = null;
  #voice: Voice | null = null;
  /** How far the trunk goes along with a hand that touches something, metres, in his own space. */
  readonly #along = new Vector3();
  /** How much of it is for where his hands are now, and how much for where they were. */
  readonly #goes = new Vector3();
  readonly #went = new Vector3();
  /** How fast that goes, for each pose. */
  readonly #rises = new Vector3();
  readonly #to: Record<Side, Where | null> = { r: null, l: null };
  readonly #sums = Object.fromEntries(PARTS.map((part) => [part, [0, 0, 0, 0, 0, 0, 0, 0, 0]])) as Record<Part, number[]>;
  /** How he walks when nothing is the matter, and how he does now. */
  readonly #own: Readonly<Gait>;
  readonly #headroom: Headroom;
  readonly #gait: Gait;
  #yields = 1;
  #on: number | null = null;
  readonly #pins: Record<Side, Pin | null> = { r: null, l: null };
  /** How far the heels of such feet are up, degrees. */
  readonly #heels: Record<Side, number> = { r: 0, l: 0 };
  #way: PersonNow['way'] = null;
  #seat: Seat | null = null;
  /** What he said last: a new line begins a new clip. */
  #said: NonNullable<Voice['now']> | null = null;
  #jaw = 0;
  #dart: readonly [number, number] = [0, 0];
  #darts = 0;
  #again = false;

  constructor(mould: Mould, options: PersonOptions = {}) {
    const { who = 'anybody', manner, around = {}, props, idle: _idle, ground = () => 0, wears = () => true, ...rest } = options;
    this.name = who;
    this.#seed = rest.seed ?? 1;
    this.luck = chance(this.#seed + 501);
    this.puppet = new Puppet(mould, { ...rest, wears: (node) => wears(node) && !isLoose(node) && LOST[who] !== node, ground: (x, z) => this.#on ?? ground(x, z) });
    this.#headroom = new Headroom(this.puppet);
    this.#own = { ...this.puppet.moves.gait };
    this.#gait = { ...this.#own };
    this.manner = { ...((MANNERS as Readonly<Record<string, Manner>>)[who] ?? mannerOf(rest.gait ?? {})), ...manner };
    this.around = {
      you: around.you ?? (() => this.#before(2.5, 1.55)), where: around.where ?? (() => null), ...(around.seat !== undefined && { seat: around.seat }), ...(around.ways !== undefined && { ways: around.ways }), ...(around.tell !== undefined && { tell: around.tell }),
    };
    this.things = new Things(this.puppet, { ...(rest.slots !== undefined && { slots: rest.slots }), ...(rest.grime !== undefined && { grime: rest.grime }) }, wears, props);
    const { rig, moves, girth, arms } = this.puppet;
    const body = { rig, moves, girth, swing: this.manner, loose: this.manner.loose };
    this.palms = { r: new Palm(body, arms.r), l: new Palm(body, arms.l) };
    this.puppet.lead = {
      carries: () => this.#carry(), leans: (_, poses) => this.#lean(poses), looks: (now) => this.#mien(now), arm: (side) => this.#led(side),
    };
    this.#waiting = new Waiting(who, chance(this.#seed + 907));
    this.#start('stands', {}, 'stands', this.#seed);
  }

  // ---- What he is asked to do

  /** Puts him somewhere at once. `yaw` 0 looks to -Z, plus turns to his left. */
  place(at: Vector3, yaw = 0): void {
    this.puppet.place(at, yaw);
    this.#way = null;
    for (const cloth of this.puppet.drapes.values()) cloth.room = null;
  }

  placeSeated(seat: Seat): void {
    this.#seat = seat;
    this.puppet.placeSeated(seat);
    this.#way = null;
    // Whoever is put into a car has all her cloth in there with her.
    for (const cloth of this.puppet.drapes.values()) [cloth.room, cloth.spill] = [this.#on === null ? null : cabin(seat), 0];
  }

  /** Does something. Whoever else is using a layer it needs has to stop; the rest goes on. */
  do(name: ClipName, { until, ...args }: Args & { until?: () => boolean } = {}): Doing {
    const run = this.#start(name, args, 'does', Math.floor(this.luck() * 2 ** 31));
    run.until = until ?? null;
    return { name, get done() { return run.over; }, end() { run.actor.on = false; } };
  }

  /** From now on he fills the time by himself, in his own way, whenever nobody asks him for anything. */
  waits(on = true): void {
    this.#waiting.on = on;
    if (!on) for (const run of this.#runs) if (run.rank === 'waits') this.#end(run);
  }

  /** Something happens in the shop: he may have to do something about it. */
  notice(what: string, at: At | null = null): void {
    this.#waiting.notice(what, at);
  }

  /** What is he at? The newest first. */
  get doing(): readonly ClipName[] {
    return this.#runs.filter(({ over, rank }) => !over && rank !== 'stands').map(({ name }) => name).reverse();
  }

  /** Whether he is still at something he was asked to do. What he says doesn't count: that is his voice. */
  get busy(): boolean {
    return this.#runs.some(({ rank, over, name }) => rank === 'does' && !over && name !== 'talks');
  }

  /** He stands on his own feet, and no hand of his is on anything: he can take a step without letting go of what he is at. */
  get loose(): boolean {
    return this.still && !this.puppet.moves.sits && SIDES.every((side) => {
      const { to, share } = this.palms[side];
      return this.#pins[side] === null && (to === null || share < 0.05 || !('on' in to));
    });
  }

  /** Asks him to come to an end with it. Clips that hold on end at once, others finish what they are at. */
  ends(): void {
    for (const run of this.#runs) if (run.rank === 'does' && run.name !== 'talks') run.actor.on = false;
  }

  /** All of a sudden: whatever he was at stays undone. What he says he goes on saying. */
  leaves_it(): void {
    for (const run of this.#runs) if (run.rank === 'does' && run.name !== 'talks') this.#end(run);
  }

  /** Everything he was asked to do ends, and he stands there. */
  drop(): void {
    for (const run of this.#runs) if (run.rank !== 'stands') this.#end(run);
  }

  /** How he feels until further notice. A clip may feel something else for a moment. */
  feel(what: Feeling | Expression, over = 5): void {
    this.#feels = what;
    this.#mood(over);
  }

  /** What his eyes are on while no clip wants them somewhere. `null`: they find something. */
  look(at: Gaze | null): void {
    this.#gaze = at;
  }

  /** Mouth, head and hands follow this voice whenever it says something. */
  speaks(voice: Voice | null): void {
    this.#voice = voice;
  }

  /** Goes there along these points and stands as `yaw` says. Ways round things: `walk.ts`. */
  walk(points: readonly Vector3[], yaw: number | null = null, backs = false): void {
    this.#way = { points: points.map(({ x, y, z }) => [x, y, z]), yaw };
    for (const side of SIDES) this.plant(side, null, 0, this.#clock, 5, 0.03, 0);
    // Whoever has been called back doesn't go there first.
    this.puppet.moves.forget();
    this.puppet.walk(points, yaw, backs);
  }

  turn(yaw: number): void {
    this.walk([this.puppet.moves.root.clone()], yaw);
  }

  /** Stops after the step that has begun. */
  stop(): void {
    this.#way = null;
    this.puppet.stop();
  }

  sit(seat: Seat): void {
    this.#seat = seat;
    this.puppet.sit(seat);
  }

  get seat(): Seat | null {
    return this.#seat;
  }

  get still(): boolean {
    return this.puppet.still;
  }

  /** Height of what he puts his feet on, the floor of a car. `null` is the floor of the shop. */
  stands(on: number | null): void {
    this.#on = on;
  }

  seatAt(seat: Seat): void {
    this.#seat = seat;
    this.puppet.moves.placeSeated(seat);
  }

  get feels(): Feeling | Expression {
    return this.#felt;
  }

  plant(side: Side, at: Vector3 | null, yaw: number, start: number, over: number, high: number, heel: number): void {
    const foot = this.puppet.moves.feet[side];
    if (at === null && this.#pins[side] === null) return;
    this.#pins[side] = { from: foot.at.clone(), fromYaw: foot.yaw, fromHeel: this.#heels[side], to: at?.clone() ?? null, yaw: at === null ? 0 : yaw, start, over: Math.max(1, over), high, heel };
  }

  pace(part: Actor, share: number, least = 0): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run === undefined) return;
    run.pace = Math.max(share, Math.min(1, least / this.#own.poses));
    this.#stride();
  }

  strides(part: Actor, how: Partial<Gait> | null): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run === undefined) return;
    run.strides = how;
    this.#stride();
  }

  yields(share: number): void {
    if (share === this.#yields) return;
    this.#yields = share;
    this.#stride();
  }

  /** Whoever is in a hurry takes his steps quicker, and a little longer. */
  #stride(): void {
    let share = 1;
    for (const { over, pace } of this.#runs) if (!over && pace !== 1) share = pace;
    Object.assign(this.puppet.moves.gait, this.#gait, { poses: this.#gait.poses * share * this.#yields, step: this.#gait.step * (share < 1 ? 1 + (1 - share) * LONGER : 1) });
    for (const { over, strides } of this.#runs) if (!over && strides !== null) Object.assign(this.puppet.moves.gait, strides);
  }

  /** A feeling gets into the legs, and more slowly than into the face. `share` 1: at once. */
  #walksAsHeFeels(share: number): void {
    const { times = {}, stoop = 0, lean = 0 }: Spirit = (typeof this.#feels === 'string' ? SPIRITS[this.#feels] : undefined) ?? {};
    let most = 0;
    for (const name of Object.keys(this.#own) as (keyof Gait)[]) {
      const own = this.#own[name];
      const to = name === 'stoop' ? own + stoop : name === 'lean' ? own + lean : own * (times[name] ?? 1);
      const by = (to - this.#gait[name]) * share;
      this.#gait[name] += by;
      most = Math.max(most, Math.abs(by));
    }
    if (most > 1e-4) this.#stride();
  }

  // ---- For the clips

  tell(what: string, much: number): void {
    // What is done again while a game is loaded has happened long ago.
    if (!this.#again) this.around.tell?.(what, much);
  }

  find(name: string): Vector3 {
    const { palms, puppet } = this;
    if (name === 'you') return this.around.you();
    if (name === 'hand r' || name === 'hand l') return this.#world(palms[name === 'hand r' ? 'r' : 'l'].led());
    if (name === 'hands') return this.#world(palms.r.led().add(palms.l.led()).multiplyScalar(0.5));
    const ways = AROUND_HIM[name];
    if (ways !== undefined) return this.#before(...ways);
    const said = name.split(' ').map(Number);
    if (said.length === 3 && said.every(Number.isFinite)) return new Vector3(...said as [number, number, number]);
    const thing = this.things.at(name as never);
    if (thing !== null) return thing;
    return this.around.where(name)?.clone() ?? puppet.position.clone().add(this.#before(2, 1.2).sub(puppet.position));
  }

  /** So many metres before him, so high and so far to his left. */
  #before(far: number, high: number, left = 0): Vector3 {
    const { root, yaw } = this.puppet.moves;
    return ahead(yaw, far).add(ahead(yaw + 90, left)).add(root).add(new Vector3(0, high, 0));
  }

  #world(p: Vector3): Vector3 {
    const { root, yaw } = this.puppet.moves;
    return p.applyAxisAngle(UP, yaw / DEG).add(root);
  }

  free(part: Actor, side: Side): boolean {
    const mine = this.#runs.find(({ actor }) => actor === part);
    return !this.#runs.some((run) => run !== mine && run.hands[side] !== undefined && run.rank !== 'stands') && this.things.in(side) === null;
  }

  hand(part: Actor, side: Side, to: Where | null, start: number, over: number, how: How, arc: number | undefined): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run === undefined) return;
    if (to === null) {
      if (run.hands[side] === undefined) return;
      const had = this.#holds(side) === run;
      delete run.hands[side];
      if (had) this.#handOver(side, start, over);
      return;
    }
    run.hands[side] = { to, over };
    if (this.#holds(side) === run) this.palms[side].send(to, start, over, how, arc);
  }

  /** Whose hand it is: the newest of the most important ones. */
  #holds(side: Side): Run | null {
    let best: Run | null = null;
    for (const run of this.#runs) if (!run.over && run.hands[side] !== undefined && (best === null || RANK[run.rank] >= RANK[best.rank])) best = run;
    return best;
  }

  #handOver(side: Side, start: number, over: number): void {
    const next = this.#holds(side)?.hands[side];
    if (next === undefined) this.palms[side].drop(start, over);
    else this.palms[side].send(next.to, start, Math.max(over, next.over), 'soft');
  }

  gaze(part: Actor, at: Gaze | null): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run !== undefined) run.gaze = at;
  }

  glance(at: Gaze, start: number, long: number): void {
    this.#glance = { at, start, end: start + long };
  }

  mood(part: Actor, what: Feeling | Expression | null, over: number): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run === undefined) return;
    run.feels = what;
    this.#mood(over);
  }

  mouth(part: Actor, shape: Mouth | null): void {
    const run = this.#runs.find(({ actor }) => actor === part);
    if (run !== undefined) run.mouth = shape;
  }

  #mood(over: number): void {
    let what = this.#feels;
    for (const { feels, over: ended } of this.#runs) if (!ended && feels !== null) what = feels;
    if (what === this.#felt) return;
    this.#felt = what;
    this.puppet.feel(what, over);
  }

  // ---- Clips begin and end

  #start(name: ClipName, args: Args, rank: Rank, seed: number): Run {
    const clip: Clip = CLIPS[name];
    for (const run of this.#runs) if (!run.over && RANK[run.rank] <= RANK[rank] && run.rank !== 'stands' && run.clip.layers.some((layer) => clip.layers.includes(layer))) this.#end(run);
    const frame = new Frame();
    const actor = new Actor(this, frame, chance(seed));
    actor.now = this.#clock;
    const run: Run = {
      name, args, seed, rank, clip, actor, script: clip.script(actor, args), from: this.#here(), had: this.things.save(), begun: this.#clock,
      over: false, until: null, feels: null, mouth: null, gaze: null, pace: 1, strides: null, hands: {},
    };
    this.#runs.push(run);
    return run;
  }

  #end(run: Run): void {
    if (run.over) return;
    run.over = true;
    run.actor.on = false;
    run.script.return();
    run.actor.frame.calm(this.#clock, run.actor.poses(8));
    for (const side of SIDES) {
      if (run.hands[side] === undefined) continue;
      delete run.hands[side];
      this.#handOver(side, this.#clock, run.actor.poses(8));
    }
    // Whoever is called away from his tea doesn't go on with a glass stuck to his palm.
    if (!KEEPS.has(run.name)) for (const thing of run.actor.fetched) this.things.putBack(thing);
    this.#mood(6);
    this.#yields = 1;
    this.#stride();
  }

  #play(run: Run): void {
    const { actor, script } = run;
    if (run.until?.() === true) actor.on = false;
    // A script that never lets time pass would never come back.
    for (let lines = 0; !run.over && actor.now <= this.#clock && lines < 200; lines++) {
      const { done, value } = script.next();
      if (done === true) {
        this.#end(run);
        return;
      }
      actor.now += Math.max(0.05, actor.poses(value));
    }
  }

  // ---- Time

  /** Once per frame. */
  pass(dt: number): void {
    const { puppet } = this;
    if (puppet.smooth) {
      this.#pose(dt * RATE);
      return;
    }
    this.#owed += dt * RATE;
    while (this.#owed >= 1 - 1e-6) {
      this.#owed = Math.max(0, this.#owed - 1);
      this.#pose(1);
    }
  }

  #pose(poses: number): void {
    this.#act(poses);
    this.puppet.look(this.#lookAt());
    this.puppet.pass(poses / RATE);
    this.things.settle(poses, this.puppet.moves.drive);
    this.things.sway();
  }

  /** Everything but the picture. */
  #act(poses: number): void {
    this.#clock += poses;
    this.#walksAsHeFeels(1 - 0.88 ** poses);
    if (this.puppet.still) this.#way = null;
    const busy = new Set<Layer>();
    for (const run of this.#runs) if (!run.over && run.rank === 'does') for (const layer of run.clip.layers) busy.add(layer);
    const next = this.#waiting.next(this, busy, this.#clock, this.#runs.some(({ rank, over }) => rank === 'waits' && !over));
    if (next !== null) this.#start(next.name, next.args, 'waits', next.seed);
    for (const run of [...this.#runs]) if (!run.over) this.#play(run);
    for (const { actor } of this.#runs) actor.frame.tick(this.#clock);
    this.#runs = this.#runs.filter(({ over, actor }) => !over || !actor.frame.idle);
    for (const part of PARTS) {
      const sum = this.#sums[part].fill(0);
      for (const { actor } of this.#runs) if (part !== 'weight') actor.frame.add(part, this.#clock, this.manner, sum);
    }
    this.#live(poses);
    this.#weigh();
    this.#speak(poses);
    for (const side of SIDES) {
      const palm = this.palms[side];
      palm.tick(this.#clock);
      palm.more(this.#sums[`hand_${side}`], this.#sums[`curl_${side}`]);
    }
  }

  /**
   * Nobody holds still who is alive: whatever he is doing, head, back and hands drift a little, and
   * the eyes go over what they are looking at. Without this a hold is a photograph.
   */
  #live(poses: number): void {
    const sums = this.#sums;
    const t = this.#clock + (this.#seed % 97) * 13;
    const much = (0.6 + 0.4 * this.manner.size) * (1 - 0.5 * Math.min(1, this.puppet.moves.drive));
    const wave = (every: number, off: number) => (Math.sin((t / every + off) * 2 * Math.PI) + 0.6 * Math.sin((t / (every * 0.41) + off * 3) * 2 * Math.PI)) * 0.62 * much;
    const add = (part: Part, ...more: number[]) => more.forEach((x, i) => { sums[part][i] = (sums[part][i] as number) + x; });
    add('head', wave(61, 0) * 1.7, wave(83, 0.3) * 2.6, wave(107, 0.6) * 1.8);
    add('chest', wave(71, 0.2) * 1, wave(97, 0.7) * 1.4, wave(89, 0.1) * 0.8);
    for (const side of SIDES) if (!isTouching(this.palms[side])) add(`hand_${side}`, wave(53, way(side) * 0.21) * 0.45, wave(47, way(side) * 0.4) * 0.6, wave(67, 0.5) * 0.4, wave(59, way(side) * 0.1) * 2.4);
    this.#darts -= poses;
    if (this.#darts > 0) return;
    // Eyes jump, they don't drift: mostly a little, now and then to somewhere beside it.
    const far = this.luck() < 0.22 ? 7 : 2.6;
    this.#dart = [(this.luck() - 0.5) * 2 * far, (this.luck() - 0.5) * far];
    this.#darts = 5 + this.luck() ** 2 * 34 * this.manner.stare;
  }

  /** Two people can't put his weight on two legs: the newest one counts. */
  #weigh(): void {
    const sum = this.#sums.weight;
    for (const { actor } of this.#runs) {
      const own = [0, 0];
      actor.frame.add('weight', this.#clock, this.manner, own);
      const [on, counts] = own as [number, number];
      if (counts <= 0.001) continue;
      const share = clamp(counts, 0, 1);
      sum[0] = (sum[0] as number) * (1 - share) + on;
      sum[1] = Math.max(sum[1] as number, share);
    }
  }

  // ---- Voice

  /** The mouth does what the voice does. Head, brows and hands go before the word: `clips/talk.ts`. */
  #speak(poses: number): void {
    const now = this.#voice?.now ?? null;
    this.#mouthNow = null;
    if (now === null || poses === 0) return;
    const look = now.at((this.#voice as Voice).clock);
    const talking = (this.#voice as Voice).clock < now.seconds + 0.05;
    if (talking) this.#mouthNow = look.shape as Mouth;
    if (talking && now !== this.#said && !this.#runs.some(({ name, over }) => !over && name === 'noise')) this.#start('talks', {}, 'does', this.#seed + Math.round(now.seconds * 1000));
    this.#said = now;
    this.#jaw = look.open;
  }

  /** What is being said, for clips that go along with it. */
  get voice(): Voice | null {
    return this.#voice;
  }

  // ---- What the puppet asks for once a picture

  #led(side: Side): Led {
    const palm = this.palms[side];
    return { goal: palm.goal(), share: clamp(palm.share, 0, 1), fingers: palm.curled };
  }

  /** Hips and feet. */
  #carry(): void {
    const { moves } = this.puppet;
    const sums = this.#sums;
    const { yaw } = moves;
    const [on, counts] = sums.weight as [number, number];
    if (counts > 0 && !moves.sits && moves.stepping === null) {
      // `moves` has a mind of its own about which leg he stands on; ours counts for more.
      const x = moves.hips.clone().sub(moves.root).applyAxisAngle(UP, -yaw / DEG).x;
      const more = (on - (x / 0.028) * counts) * (1 - Math.min(1, moves.drive * 2.5));
      moves.hips.add(flat(yaw, more * 0.028, 0));
      moves.hipsTurn[2] -= more * 4.4;
      moves.trunk.waist[2] += more * 3.3;
      moves.trunk.chest[2] += more * 3.5;
    }
    const [right, up, front] = sums.shift as [number, number, number];
    const along = this.#along;
    const low = Math.min(0, along.y);
    moves.hips.add(flat(yaw, right * 0.01 + along.x * 0.35, -front * 0.01 + along.z * 0.35));
    moves.hips.y += up * 0.01 + low * 0.35;
    for (const i of [0, 1, 2] as const) moves.hipsTurn[i] += sums.hips[i] as number;
    for (const side of SIDES) {
      const foot = moves.feet[side];
      const [out, ahead2, aside, heel] = sums[`foot_${side}`] as [number, number, number, number];
      const high = Math.max(0, sums[`lift_${side}`][0] as number) * 0.01;
      if (out !== 0 || ahead2 !== 0) foot.at.add(flat(yaw, way(side) * out * 0.01, -ahead2 * 0.01));
      foot.yaw -= way(side) * aside;
      foot.high += high;
      if (high > 0.001) foot.planted = false;
      const [r, l] = sums.heels as [number, number];
      const pin = this.#pins[side];
      this.#heels[side] = pin === null ? 0 : this.#pinned(pin, side, foot);
      foot.pitch += heel + (side === 'r' ? r : l) + this.#heels[side];
    }
  }

  /** Returns how far the heel is up. */
  #pinned(pin: Pin, side: Side, foot: Puppet['moves']['feet'][Side]): number {
    const t = clamp((this.#clock - pin.start) / pin.over, 0, 1);
    if (pin.to === null && t >= 1) {
      this.#pins[side] = null;
      return 0;
    }
    const s = ease((t - 0.12) / 0.76);
    const yaw = pin.to === null ? foot.yaw : pin.yaw;
    foot.at.lerpVectors(pin.from, pin.to ?? v1.copy(foot.at), s);
    foot.yaw = pin.fromYaw + between(pin.fromYaw, yaw) * s;
    foot.high = pin.high * Math.sin(Math.PI * t);
    foot.planted = t <= 0 || t >= 1;
    return pin.fromHeel * (1 - t) + pin.heel * t + 14 * Math.sin(Math.PI * Math.min(1, t * 1.3)) * (t < 0.77 ? 1 : 0);
  }

  /** The back, shoulders, neck and head. Whatever the trunk does, the eyes stay on what they look at. */
  #lean(poses: number): void {
    const { rig, moves } = this.puppet;
    const sums = this.#sums;
    const assist = this.#assist(poses);
    const trunk = (['waist', 'chest'] as const).map((part, i) => {
      const [x, y, z] = sums[part] as [number, number, number];
      return [x + assist[0] * (i === 0 ? 0.55 : 0.45), y + assist[1] * 0.5, z + assist[2] * 0.5] as const;
    });
    const hips = sums.hips as [number, number, number];
    const [pitch, yaw, roll] = ([0, 1, 2] as const).map((i) => hips[i] + trunk[0]![i] + trunk[1]![i]) as [number, number, number];
    const more = (name: string, x: number, y: number, z: number) => { if (x !== 0 || y !== 0 || z !== 0) rig.joint(name).turn.premultiply(turned(x, y, z)); };
    more('waist', ...trunk[0]!);
    more('chest', ...trunk[1]!);
    const back = moves.seated > 0.5 ? 0.42 : 0.4;
    for (const part of ['neck', 'head'] as const) {
      const [x, y, z] = sums[part] as [number, number, number];
      more(part, x - pitch * back, y - yaw * 0.5, z - roll * 0.35);
    }
    const [r, l, front] = sums.shoulders as [number, number, number];
    more('shoulder_r', 0, front * 3, r * 3.4);
    more('shoulder_l', 0, -front * 3, -l * 3.4);
    this.#headroomInCars();
  }

  /** Under a low roof everybody is as small as he has to be. */
  #headroomInCars(): void {
    const { moves } = this.puppet;
    if (moves.seated < 0.05) return;
    const [rail, ceiling] = [this.around.where('car.rail'), this.around.where('car.ceiling')];
    if (rail === null || ceiling === null || Math.hypot(moves.root.x - ceiling.x, moves.root.z - ceiling.z) > 0.7) return;
    const back = -moves.yaw / DEG;
    this.#headroom.fits(rail.clone().sub(moves.root).applyAxisAngle(UP, back), ceiling.clone().sub(moves.root).applyAxisAngle(UP, back), ease(moves.seated));
  }

  /** Arms are never too short: hips, back and shoulders go along. Degrees for the back. */
  #assist(poses: number): [number, number, number] {
    const along = this.#along;
    if (poses > 0) {
      const want = v1.set(0, 0, 0);
      for (const side of SIDES) if (this.palms[side].share > 0.05) want.add(this.palms[side].lacks);
      const [now, was] = [this.#goes, this.#went];
      if (SIDES.map((side) => this.#lets_go(side)).some(Boolean)) {
        was.add(now);
        now.set(0, 0, 0);
      }
      const [rises, pulls, left] = [this.#rises, v2.copy(this.#rises).addScaledVector(was, STRAIGHTENS), Math.exp(-STRAIGHTENS * poses)];
      was.addScaledVector(pulls, poses).multiplyScalar(left);
      rises.addScaledVector(pulls, -STRAIGHTENS * poses).multiplyScalar(left);
      now.multiplyScalar(LEANS).addScaledVector(want, 0.55);
      along.copy(now).add(was);
      if (along.length() > 0.55) {
        const share = 0.55 / along.length();
        for (const one of [now, was, along]) one.multiplyScalar(share);
      }
    }
    if (along.length() < 0.002) return [0, 0, 0];
    const down = Math.min(0, along.y);
    return [clamp(along.z * 0.65 + down * 0.8, -0.6, 0.35) * 95, clamp(-along.x * 20, -12, 12), clamp(-along.x * 55, -22, 22)];
  }

  /** This hand has just been sent somewhere else, and the other one isn't on anything that he leans over for. */
  #lets_go(side: Side): boolean {
    const { to } = this.palms[side];
    if (to === this.#to[side]) return false;
    this.#to[side] = to;
    const other = this.palms[side === 'r' ? 'l' : 'r'];
    return !(other.share > 0.05 && other.come > 0.5 && other.to !== null && 'on' in other.to);
  }

  #mien(now: Puppet['face']['now']): void {
    const sums = this.#sums;
    for (const part of ['brows', 'knit', 'under', 'cheeks'] as const) for (const i of [0, 1] as const) now[part][i] = clamp(now[part][i] + (sums[part][i] as number), -1.2, 1.4);
    // Lids that are shut stay shut whatever else they are told: a blink is a blink.
    for (const i of [0, 1] as const) now.lids[i] = now.lids[i] < 0.05 ? now.lids[i] : clamp(now.lids[i] + (sums.lids[i] as number), 0, 1.5);
    now.jaw += sums.jaw[0] as number;
    let mouth = this.#mouthNow;
    let speaks = mouth !== null;
    for (const { mouth: own, over, actor } of this.#runs) if (!over && own !== null && (this.#mouthNow === null || actor.mouths)) [mouth, speaks] = [own, false];
    if (mouth !== null) now.mouth = mouth;
    if (speaks) now.jaw += this.#jaw * 5;
    const aside = this.#aside() ?? this.#dart;
    now.stray = [now.stray[0] + aside[0], now.stray[1] + aside[1]];
  }

  // ---- Eyes

  #lookAt(): Vector3 | null {
    if (this.#glance !== null && this.#clock > this.#glance.end) this.#glance = null;
    let at: Gaze | null = null;
    let rank = -1;
    for (const { gaze, over, rank: own, clip } of this.#runs) {
      // Whoever only talks looks where he likes as long as nobody else needs his eyes.
      const counts = clip.layers.includes('eyes') ? RANK[own] : 0.5;
      if (!over && gaze !== null && counts >= rank) [at, rank] = [gaze, counts];
    }
    if (rank <= 0 && this.#gaze !== null) at = this.#gaze;
    if (at === null) return null;
    return this.#point(at);
  }

  #point(at: Gaze): Vector3 {
    if (at instanceof Vector3) return at;
    if (typeof at === 'function') return at();
    return typeof at === 'string' ? this.find(at) : v2.set(...at as [number, number, number]);
  }

  /** How far the eyes alone go from what the head is turned to, for a glance. */
  #aside(): readonly [number, number] | null {
    const glance = this.#glance;
    if (glance === null || this.#clock < glance.start) return null;
    const { rig, moves } = this.puppet;
    const head = rig.joint('head');
    const from = (at: Vector3): [number, number] => {
      const to = v3.copy(at).sub(moves.root).applyAxisAngle(UP, -moves.yaw / DEG).sub(head.at).applyQuaternion(rig.joint('head').world.clone().invert());
      return [Math.atan2(-to.x, -to.z) * DEG, Math.atan2(to.y, Math.hypot(to.x, to.z)) * DEG];
    };
    const main = this.#lookAt();
    const b = main === null ? [0, -5] as const : from(main);
    const a = from(this.#point(glance.at));
    return [clamp(between(b[0], a[0]), -40, 40), clamp(a[1] - b[1], -26, 24)];
  }

  // ---- Saving

  save(): PersonNow {
    return {
      ...this.#here(), way: this.#way,
      does: this.#runs.filter(({ over, rank, name }) => !over && rank !== 'stands' && name !== 'talks')
        .map(({ name, args, seed, begun, from, had, rank }) => ({ name, args, seed, from, had, habit: rank === 'waits', poses: this.#clock - begun })),
      waits: this.#waiting.save(this.#clock),
      idle: { ...this.idle },
      feet: Object.fromEntries(SIDES.flatMap((side) => {
        const pin = this.#pins[side];
        return pin === null || pin.to === null ? [] : [[side, [pin.to.x, pin.to.y, pin.to.z, pin.yaw]]];
      })),
      feels: typeof this.#feels === 'string' ? this.#feels : 'calm',
      things: this.things.save(),
    };
  }

  /** Where he is, or the seat he sits on. */
  #here(): Here {
    const { root, yaw, sits } = this.puppet.moves;
    const at = sits && this.#seat !== null ? this.#seat.at : root;
    return { at: [at.x, at.y, at.z], yaw: sits && this.#seat !== null ? this.#seat.yaw : yaw, sits: sits && this.#seat !== null, on: this.#on };
  }

  #put({ at, yaw, sits, on }: Here): void {
    this.#on = on;
    if (sits) this.placeSeated({ at: new Vector3(...at), yaw });
    else this.place(new Vector3(...at), yaw);
  }

  /** Does everything again that he was doing, from its beginning and without a picture, and is where he was. */
  load(now: PersonNow): void {
    this.#runs = this.#runs.filter(({ rank }) => rank === 'stands');
    this.#pins.r = this.#pins.l = null;
    this.#feels = now.feels;
    this.#mood(1);
    this.#walksAsHeFeels(1);
    // Not a second older when all of it has been done again.
    const idle = { ...now.idle };
    const long = Math.min(REMEMBERS, Math.max(0, ...now.does.map(({ poses }) => poses)));
    Object.assign(this.idle, { ...idle, stays: idle.stays + long + SETTLES, looks: idle.looks + long + SETTLES });
    const does = [...now.does].sort((a, b) => b.poses - a.poses);
    this.#put(does[0]?.from ?? now);
    this.things.load(does[0]?.had ?? now.things);
    this.#waiting.on = false;
    this.#again = true;
    for (let left = long + SETTLES; left > 0; left--) {
      while (left <= long && (does[0]?.poses ?? -1) >= left) {
        const { name, args, seed, habit, poses } = does.shift() as PersonNow['does'][number];
        const run = this.#start(name, args, habit ? 'waits' : 'does', seed);
        run.begun -= poses - left;
      }
      if (left < SEEN) this.#pose(1);
      else {
        this.#act(1);
        this.puppet.skip(1);
      }
    }
    this.#again = false;
    this.#on = now.on;
    for (const side of SIDES) {
      const at = now.feet[side];
      const to = at === undefined ? null : new Vector3(at[0], at[1], at[2]);
      // A foot that is on its way there goes on.
      if (to !== null && (this.#pins[side]?.to?.distanceTo(to) ?? 1) < 0.1) continue;
      this.#pins[side] = to === null || at === undefined ? null : { from: to, fromYaw: at[3], fromHeel: 0, to, yaw: at[3], start: this.#clock - 1, over: 1, high: 0, heel: 0 };
    }
    Object.assign(this.idle, idle);
    this.#waiting.load(now.waits, this.#clock, this.#runs.find(({ rank, over }) => rank === 'waits' && !over)?.name ?? null);
    this.things.load(now.things);
    // Somebody else may have sent him on in the meantime. Whoever is on the same way as he was may be
    // half a step behind; to put him right would stop him, and his arms with him.
    const { root } = this.puppet.moves;
    const [goes, went] = [this.#way?.points.at(-1), now.way?.points.at(-1)];
    const same = goes !== undefined && went !== undefined && Math.hypot(goes[0] - went[0], goes[2] - went[2]) < 0.05;
    if (!now.sits && Math.hypot(root.x - now.at[0], root.z - now.at[2]) > (same ? 0.3 : 0.05)) this.puppet.place(new Vector3(...now.at), now.yaw);
    if (now.way !== null && this.puppet.still) {
      // Whoever was taking his last step has arrived: he isn't to go the whole way again.
      const there = went !== undefined && Math.hypot(root.x - went[0], root.z - went[2]) < 0.15;
      this.walk(now.way.points.slice(there ? -1 : 0).map((p) => new Vector3(...p)), now.way.yaw);
    }
  }

  dispose(): void {
    this.things.dispose();
    this.puppet.dispose();
  }
}

/** A hand on metal or on a nose stays where it is. */
const isTouching = ({ to }: Palm): boolean => to !== null && ('on' in to || to.from === 'head' || to.from === 'knee');
/** Names for places that move along with him: how far before him, how high, how far to his left. */
const AROUND_HIM: Readonly<Record<string, readonly [number, number, number]>> = {
  ahead: [4, 1.35, 0], floor: [1.1, 0, 0.15], feet: [0.25, 0, 0], street: [9, 1.2, 3], sky: [7, 6, 2], left: [2.5, 1.3, 3], right: [2.5, 1.3, -3], nothing: [1.6, 0.9, 0.7], roof: [2, 3.2, 0.5],
};
/** What was made for somebody who hasn't got it any more: Fikret looks at his wrist, and his watch went over the table in March. */
const LOST: Readonly<Record<string, string>> = { fikret: 'watch' };
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()] as const;
