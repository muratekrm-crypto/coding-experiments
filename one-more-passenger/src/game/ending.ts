import { Container, type Renderer } from 'pixi.js';
import type { SfxName, SoundOf } from './ending-host.ts';
import { DISTRICTS } from '../core/data/act4.ts';
import { END_LONGEST, END_TALK, LAST_WORDS } from '../core/data/text4.ts';
import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import { Rng } from '../engine/rng.ts';
import type { GameApp } from '../engine/app.ts';
import type { BellyPose, BellyView } from '../render/belly.ts';
import { sizeFor } from '../render/belly.ts';
import type { BusView } from '../render/bus.ts';
import { CAB } from '../render/bus/art.ts';
import type { CrowdFrame, CrowdView } from '../render/crowd/index.ts';
import { Actor } from '../render/ending/actor.ts';
import { HINGE, propSheet, type Sheet } from '../render/ending/art.ts';
import { between, clamp01, ease, glide, lerp, look, smooth, streetZoom, type Shot } from '../render/ending/camera.ts';
import type { Journey } from '../render/ending/cards.ts';
import { castFor } from '../render/ending/cast.ts';
import { Credits, SCORE, surge, SWEPT } from '../render/ending/credits.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER } from '../render/palette.ts';
import { makeLook, PeopleView, type PersonDraw } from '../render/people.ts';
import { DISTRICT_IDS, LANE, type CityLight, type DistrictId, type PlaceId, type SceneState, type SceneView } from '../render/scene.ts';
import { trip } from '../render/street/trip.ts';

/** What the ending borrows, and whom it tells. `Play` of T54 has all of this; the lab has its own. */
export interface EndingHost {
  readonly app: GameApp;
  /** The street of Act IV, at the place `last`. */
  readonly street: SceneView;
  readonly bus: BusView;
  readonly belly: BellyView;
  readonly crowd: CrowdView;
  readonly plate: string;
  /** Number of the stop in the street now, as told to `street.update`. */
  readonly place: number;
  readonly music: { end(fade?: number): void; credits(): void };
  /** One sound by name, as `Sound.play`. */
  play<K extends SfxName>(name: K, p?: SoundOf<K>): unknown;
  give(c: Command): Refusal | null;
  /** How the bus stands in the picture now: z = pixels for each unit of the bus, x and y = its joint on the street; and how the street does. The ending begins with that. null = with its own. */
  shot(): (Shot & { street?: { x: number; y: number; zoom: number } }) | null;
  /** The last picture has been looked at, and somebody wants one more. */
  onDone(): void;
}

/** Seconds before the last shove until the hand shows by itself what it could do. */
const ITCH = 13;
export type Part = 'none' | 'empty' | 'walk' | 'queue' | 'over' | 'credits' | 'last';

/** When what happens, in seconds of each part. */
export const EMPTY = { next: 1.5, again: 3.7, near: [4.5, 6.5], mirror: 6.7, stop: 7.7, you: 8.8, hm: 9.2, end: 10.6 } as const;
export const WALK = { brake: 0.1, seat: 0.8, door: 1.5, out: 2.05, down: 2.35, shut: 3.35, go: 3.8, wide: [4, 6.4], half: 7.9, on: 9.9, near: [11.4, 13.7], there: 13.8, jacket: 14.3, asks: 15, end: 15.4 } as const;
export const OVER = {
  dive: [0.95, 2.35], in: 1.95, says: 3.3, out: [5.4, 14.6], rolls: 15.6, near: [16.2, 18.8], calls: 22.2, wide: [23.1, 25], again: 25.3, sigh: 27.1, door: [27.9, 30.6], end: 31.5,
} as const;
/** In the last bars, counted from `SCORE.home`. */
export const HOME = { out: 1.6, looks: 3, wrong: 4.6, back: 6.7, sign: 9.55, end: 9.6 } as const;

/** Seconds of holding that skip a part. A click never does. */
const HOLD = 1.5;
/** The street stands as wide as this when `z` is that of the wide shot. */
const FAR_STREET = 0.35;
/** Seconds from the framing of the game to its own. */
const COMES = 2.4;
const FACE_Z = 33;
/** People of the ending are so much larger than the bus says, at its door. */
const GROWN = 3;
/** Where the face is, from the door: clear of straps and of the edge of the window. */
const SEAT = { x: 620, y: -2300 };
const DARK = Object.fromEntries(DISTRICT_IDS.map((id) => [id, 1])) as Record<DistrictId, number>;
/** Back through all ten, the last one first. */
const TOUR: readonly DistrictId[] = [...DISTRICT_IDS].reverse();
const LEGS = TOUR.length + 1;
/** Size of the bus when all are out. */
const SMALL = 1.5;

interface Bubble {
  text: string;
  at: number;
  hold: number;
  k: number;
  from: () => { x: number; y: number };
}

const outBack = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/**
 * The last person, and then everybody. From `ending` 'empty' until the last picture this class has the whole picture to itself: camera, street,
 * bus, belly, crowd and hand are borrowed from the game, which stands still behind it.
 *
 *   ending.reset(game);                       // a new or loaded game; begins by itself in the stage where it was saved
 *   game.watch((e) => ending.note(e));
 *   if (ending.active) ending.frame(dt); else …   // in place of the frames of stage, crowd and hand
 *   ending.down(x, y); ending.move(x, y); ending.up(); ending.key(code, true | false);   // in place of the hand, while `active`
 */
export class Ending {
  part: Part = 'none';
  /** Seconds of this part. */
  t = 0;
  private last = -1;
  private game!: Game;
  private time = 0;
  private readonly root = new Container({ label: 'ending' });
  /** In the units of the bus. */
  private readonly box = new Container({ label: 'the bus of the ending' });
  private readonly behind = new Container({ label: 'behind the skin' });
  private readonly before = new Container({ label: 'before the bus' });
  private readonly glass = new Container({ label: 'glass' });
  private readonly lent: { node: Container; home: Container | null; index: number; x: number; y: number; sx: number; sy: number; rot: number }[] = [];

  private readonly driver = new Actor(makeLook('driver', 7));
  private readonly seated = new Actor(makeLook('driver', 7));
  private readonly first = new Actor(castFor('granny', 1)[0]!);
  private readonly polite = [castFor('clerk', 2)[0]!, castFor('auntie', 0)[0]!, castFor('cat', 0)[0]!].map((l) => new Actor(l));
  private readonly street = new PeopleView({ max: 8 });
  private readonly cab = new PeopleView({ max: 1 });
  /** The face in the crowd, in pixels. */
  private readonly face = new PeopleView({ max: 1 });
  private readonly faced = new Actor(makeLook('driver', 7));
  /** Passenger number one, alone in the large window. */
  private readonly cabin = new PeopleView({ max: 1 });
  private readonly lone = new Actor(castFor('granny', 1)[0]!);
  private readonly walkers: PersonDraw[] = [];
  private readonly inside: PersonDraw[] = [];
  private readonly hand = new HandView();
  private readonly handPose: HandPose = { x: 700, y: 700, gesture: 'open', press: 0, strain: 0, angle: 0, scale: 0.8 };
  private readonly leaf: InkBatch;
  private readonly marks: InkBatch;
  private readonly sheet: Sheet;
  private credits: Credits | null = null;
  private bubbles: Bubble[] = [];

  private shot: Shot = { z: 0.05, x: 1650, y: 968 };
  private from: Shot = this.shot;
  /** The street as it was framed before. */
  private before0: { x: number; y: number; zoom: number } | null = null;
  private readonly geo = { door: { x: -19482, y: -647 }, z0: 0.055 };
  private readonly belly: BellyPose;
  private readonly crowd: CrowdFrame;
  private people = 999_999;
  /** The edge of the window as it was before the camera went in. */
  private readonly frozen = { edge: null as Float64Array | null, out: new Float64Array(0) };
  /** Lane units that the bus has rolled, and that the camera has gone on without it. */
  private run = 0;
  private travel = 0;
  private speed = 0;
  private wheels = 0;
  private readonly scene: SceneState & { place: number; drive: number };
  private readonly light: CityLight & { dark: Record<DistrictId, number> } = { here: 'last', ahead: 'last', aboard: 1, dark: { ...DARK }, soon: [] };
  private sz = FAR_STREET;

  private readonly pointer = { x: 700, y: 700, down: false };
  private pressing = false;
  private held = 0;
  private letGo = false;
  /** How far the driver is in the door, 0..1, and how fast. */
  private push = 0;
  private holding = 0;
  private wish = false;
  private cell = -1;
  private small = false;
  private steps = 0;

  constructor(private readonly host: EndingHost) {
    const { belly } = host;
    this.sheet = propSheet();
    this.leaf = new InkBatch(this.sheet.source, 'door of the cab');
    this.marks = new InkBatch(this.sheet.source, 'words');
    this.box.addChild(this.behind, this.before);
    this.behind.addChild(this.cabin.view);
    this.before.addChild(this.leaf.view);
    this.glass.addChild(this.face.view, this.street.view, this.hand.view, this.marks.view);
    this.root.addChild(this.box, this.glass);
    this.belly = { size: sizeFor(1e6), strain: 0.4, state: 'idle', plate: host.plate, breath: 0, fill: 1, ax: 0, distance: 0, door: { open: 0, heat: 0.3, glow: 0 }, lookAt: null };
    this.crowd = { outline: belly.window, count: this.people, door: 'left', breath: 0, strain: 0.4, lookAt: null, look: 0.8 };
    this.scene = { place: 0, drive: 0, breath: 0, strain: 0, city: this.light, clear: true, tail: 0 };
  }

  // ------------------------------------------------------------------------------------------------------------ begin, end

  /** The picture belongs to the ending: nobody else may move street, bus and people, and the signs have nothing to say. */
  get active(): boolean {
    return this.part !== 'none';
  }

  /** Another game, or the same one from its save. */
  reset(game: Game): void {
    this.stop();
    this.game = game;
    const stage = game.city?.stage ?? 'work';
    if (stage === 'work' || this.rides) return;
    if (stage !== 'over') return this.start(stage);
    // Where it was when the page went away: in there, in the credits, or at the last picture.
    const since = game.city!.since;
    if (since < OVER.end) this.start('over', Math.max(OVER.in + 0.6, since));
    else if (since < OVER.end + SCORE.end) this.start('credits', since - OVER.end);
    else this.start('last');
  }

  /** The rules say `empty` as soon as the bus is on its way to the last stop. It begins when it is there. */
  private get rides(): boolean {
    return this.game.city?.stage === 'empty' && this.game.bus.phase !== 'board';
  }

  note(e: GameEvent): void {
    if (e.type === 'phase' && e.level === 0 && e.phase === 'board' && this.part === 'none' && this.game.city?.stage === 'empty') this.start('empty');
    if (e.type === 'ending') {
      if (e.stage === 'empty' && !this.rides) this.start('empty');
      else if (e.stage === 'over' && this.part !== 'over') this.go('over');
    }
    if (this.part === 'queue' && e.type === 'putBack' && e.level === 0) this.pressing = false;
  }

  /** From the empty street again, or from any part of it. When it has all happened already the rules are not asked. */
  replay(part: Exclude<Part, 'none'> = 'empty', t = 0): void {
    this.stop();
    this.start(part, t);
  }

  private start(part: Exclude<Part, 'none'>, t = 0): void {
    const { host } = this;
    if (!this.active) {
      const { belly, crowd, bus, app } = host;
      for (const node of [belly.back, crowd.view, belly.front]) {
        const home = node.parent;
        this.lent.push({ node, home, index: home ? home.getChildIndex(node) : 0, x: node.x, y: node.y, sx: node.scale.x, sy: node.scale.y, rot: node.rotation });
        node.position.set(0);
        node.scale.set(1);
        node.rotation = 0;
      }
      this.box.addChildAt(belly.back, 0);
      this.box.addChildAt(crowd.view, 1);
      this.box.addChildAt(belly.front, 3);
      bus.seat.renderable = false;
      app.scene.addChild(this.root);
    }
    Object.assign(this.belly, { size: sizeFor(1e6), fill: 1, strain: 0.4, state: 'idle', distance: 0, ax: 0 });
    Object.assign(this.light, { here: 'last', ahead: 'last', aboard: 1, dark: { ...DARK } });
    this.small = false;
    host.crowd.view.visible = true;
    this.run = this.travel = this.speed = this.wheels = 0;
    this.push = this.holding = this.held = 0;
    this.pressing = this.letGo = this.wish = false;
    this.cell = -1;
    this.bubbles = [];
    this.count();
    if (part === 'over' || part === 'credits') this.crowd.count = this.people = 1e6;
    // As large as the street allows: roof in the picture, and room for a long walk on the left.
    this.geo.z0 = 0.0553;
    const now = host.shot();
    this.from = this.shot = now ? { z: now.z, x: now.x, y: now.y } : this.wide;
    this.before0 = part === 'empty' && t === 0 ? (now?.street ?? null) : null;
    // The bus of the game goes on where it is, and takes a deep breath. Any other one is there at once.
    this.sit0();
    if (!this.before0) {
      host.belly.settle(this.belly);
      host.crowd.settle(this.people);
    }
    host.belly.update(this.belly, 0);
    this.measure();
    this.silence();
    this.go(part, t);
  }

  /** Give everything back. */
  stop(): void {
    if (!this.active) return;
    this.part = 'none';
    const { bus, app } = this.host;
    this.cab.view.removeFromParent();
    bus.seat.renderable = true;
    for (const l of this.lent.splice(0).reverse()) {
      l.node.position.set(l.x, l.y);
      l.node.scale.set(l.sx, l.sy);
      l.node.rotation = l.rot;
      l.node.visible = true;
      l.node.removeFromParent();
      l.home?.addChildAt(l.node, Math.min(l.index, l.home.children.length));
    }
    app.scene.removeChild(this.root);
    this.host.street.view.visible = true;
    for (const name of ['breeze', 'rolling'] as const) this.host.play(name, name === 'breeze' ? { force: 0 } : { speed: 0 });
    this.host.play('pouring', { flow: 0 });
    if (this.credits) this.credits.view.visible = false;
    if (this.credits) {
      this.credits.photos.view.removeFromParent();
      this.credits.windows.batch.view.removeFromParent();
      for (const c of this.host.street.garageMount.children) c.renderable = true;
    }
  }

  private go(part: Exclude<Part, 'none'>, t = 0): void {
    this.part = part;
    this.t = t;
    this.last = t > 0 ? t : -1;
    this.wish = false;
    if (part === 'walk' && this.before0) this.measure();
    if (part === 'over' && t > OVER.in) this.dig();
    if (part === 'credits') this.host.music.credits();
    // The cards were painted as somebody came to the last district. The clock has gone on since.
    if (part === 'credits') this.need().fill(this.journey());
    else if (part === 'last') this.need();
  }

  /** Still running as a program: nothing of it is drawn before it is painted. Call it in every frame from the last district on; it takes `ms`. True = nothing is left to do. */
  prepare(ms: number): boolean {
    if (!this.sheet.work(ms)) return false;
    if (!this.game) return true;
    this.credits ??= this.make();
    return this.credits.work(ms);
  }
  private need(): Credits {
    this.credits ??= this.make();
    while (!this.credits.work(1000));
    return this.credits;
  }
  private make(): Credits {
    const rng = new Rng(4);
    const c = new Credits(this.host.app.renderer as Renderer, this.journey(), () => rng.next());
    this.root.addChildAt(c.view, 1);
    this.host.app.events.on('restored', () => c.folk.again());
    return c;
  }
  private journey(): Journey {
    const { stats, time } = this.game.state;
    const n = (x: number): string => Math.round(x).toLocaleString('en-US');
    const [h, m] = [Math.floor(time / 3600), Math.floor(time / 60) % 60];
    return { carried: n(stats.carried), pffts: n(stats.pffts), folds: n(stats.folds), bursts: n(stats.bursts), streak: n(stats.longestStreak), ...(stats.bestPfft > 0 && { best: `${END_LONGEST[0]} ${stats.bestPfft.toFixed(1)} ${END_LONGEST[1]}` }), time: h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min` };
  }

  private silence(): void {
    this.host.music.end(1.2);
    this.host.play('motor', null);
    this.host.play('crowd', { people: 0 });
  }

  // ------------------------------------------------------------------------------------------------------------ hands

  down(x: number, y: number): void {
    this.move(x, y);
    this.pointer.down = true;
    this.press();
  }
  move(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
  }
  up(): void {
    this.pointer.down = false;
    this.release();
  }
  /** Space, Enter and Escape do what a press does, for whoever has no mouse. True = it was for us. */
  key(code: string, down: boolean): boolean {
    if (!this.active || (code !== 'Space' && code !== 'Enter' && code !== 'Escape')) return false;
    if (!down) this.release();
    else if (code !== 'Escape' || this.part !== 'queue') this.press();
    return true;
  }

  private press(): void {
    if (this.part === 'queue') {
      if (this.pressing || (!this.again && this.host.give({ type: 'beginShove' }) !== null)) return;
      this.pressing = true;
      this.letGo = false;
      this.held = 0;
    } else if (this.part === 'last' && this.t > 0.6) {
      this.host.play('press', { x: 1500 });
      this.host.onDone();
    } else if (this.holding === 0) this.holding = 1e-3;
  }
  private release(): void {
    this.holding = 0;
    if (this.pressing) this.letGo = true;
  }

  /** On to the next thing that wants a hand, or to the credits, or to the last picture. */
  private skip(): void {
    this.bubbles = [];
    if (this.part === 'empty' || this.part === 'walk') {
      // The rules have their own clock, and the driver is only a person.
      if (!this.waits) return void (this.wish = true);
      this.go('queue');
    } else if (this.part === 'over') this.go('credits');
    else if (this.part === 'credits') {
      this.host.music.end(0.8);
      this.go('last');
    }
  }

  // ------------------------------------------------------------------------------------------------------------ the frame

  /** True once in the frame in which the part comes past this moment. */
  private at(t: number): boolean {
    return this.last < t && this.t >= t;
  }
  private px(bx: number, by: number): { x: number; y: number } {
    return { x: this.shot.x + this.offset * this.sz + bx * this.shot.z, y: this.shot.y + by * this.shot.z };
  }
  /** On the way through the districts the camera stands back a little: more of the houses, and they go by more slowly. Only while no bus is in the picture. */
  private get further(): number {
    const way = -this.travel / this.host.street.leg;
    return lerp(1, 0.76, smooth(0.3, 1.1, way) * (1 - smooth(LEGS - 1.3, LEGS - 0.5, way)));
  }
  /** Lane units from the camera's own place to the bus: it stands at both ends of the tour. */
  private get offset(): number {
    const all = LEGS * this.host.street.leg;
    return (this.travel < -all / 2 ? -all : 0) - this.travel;
  }
  /** Shown once more, long after: the rules are over it, and have nothing to say. */
  private get again(): boolean {
    const stage = this.game.city?.stage;
    return stage !== 'empty' && stage !== 'walk' && stage !== 'queue';
  }
  /** The driver may be shoved. */
  private get waits(): boolean {
    return this.again || this.game.city?.stage === 'queue';
  }
  private count(): void {
    this.people = this.again ? 999_999 : Math.min(1e6, this.game.live(this.game.state.bus).people);
    this.crowd.count = this.people;
  }

  frame(dt: number): void {
    if (!this.active) return;
    this.time += dt;
    this.last = this.t > 0 || this.last >= 0 ? this.t : -1;
    this.t += dt;
    if (this.holding > 0 && (this.holding += dt) > HOLD) {
      this.holding = 0;
      this.skip();
    }
    if (this.wish && this.waits) this.go('queue');
    this.prepare(2);
    this.walkers.length = this.inside.length = 0;
    this.belly.lookAt = null;
    this.crowd.lookAt = null;
    this.belly.state = 'idle';
    this.belly.door!.open = 0;
    this.belly.door!.glow = 0;
    this.belly.breath = 0.35 * Math.sin(this.time * 1.7);
    this.hand.view.visible = false;
    this.seated.mood = 'waiting';
    this.speed = 0;
    if (this.part === 'empty') this.empty();
    else if (this.part === 'walk') this.walk();
    else if (this.part === 'queue') this.queue(dt);
    else if (this.part === 'over') this.over(dt);
    if (this.part === 'credits') this.roll(dt);
    else if (this.part === 'last') this.still();
    this.wind();
    this.draw(dt);
  }

  // -- shots
  private get wide(): Shot {
    return { z: this.geo.z0, x: 1650, y: 968 };
  }
  private readonly near: Shot = look(120, -150, 1.12, 1010, 690);
  private get atDoor(): Shot {
    return { z: 0.45, x: 1090 - this.geo.door.x * 0.45, y: 936 };
  }
  private get doorstep(): Shot {
    return { z: 0.33, x: 1360 - this.geo.door.x * 0.33, y: 850 };
  }
  private readonly tiny: Shot = { z: 0.0112, x: 1085, y: 948 };
  private readonly home: Shot = { z: 0.56, x: 1130, y: 880 };

  private say(text: string, hold: number, from: () => { x: number; y: number }, k = 1): void {
    this.bubbles.push({ text, at: this.time, hold, k, from });
  }

  /** Nobody in the street, and nobody at the door. */
  private empty(): void {
    const { t, seated } = this;
    const { play } = this.bound;
    this.push = 0;
    const mouth = (): { x: number; y: number } => this.px(150, -330);
    if (this.at(EMPTY.next)) this.say(LAST_WORDS.empty[0]!, 1.7, mouth);
    if (this.at(EMPTY.again)) this.say(LAST_WORDS.empty[1]!, 1.3, mouth);
    if (this.at(0.9)) play('bag', { x: 300, toX: 800 });
    if (this.at(2.9)) play('meow', { x: 1500, gain: -8 });
    this.shot = t < EMPTY.near[0] ? between(this.from, this.wide, ease(t / COMES)) : between(this.wide, this.near, ease((t - EMPTY.near[0]) / (EMPTY.near[1] - EMPTY.near[0])));
    // Into the mirror; back to the stop; and then at you.
    const { x, y } = CAB.driver;
    seated.lookAt = t < EMPTY.near[0] ? { x: -4000, y: -200 } : t < EMPTY.mirror ? { x: x + 400, y } : t < EMPTY.stop ? { x: x + 190, y: y - 80 } : t < EMPTY.you ? { x: x - 900, y: y + 160 } : { x: x + 10, y: y + 6 };
    seated.mood = t > EMPTY.hm ? 'calm' : 'waiting';
    // The bus follows the look, a little later.
    this.belly.lookAt = t < EMPTY.stop + 0.3 ? { x: 900, y: -100 } : t < EMPTY.you + 0.4 ? { x: -2000, y: -260 } : { x: 330, y: -100 };
    if (this.at(EMPTY.hm)) {
      play('hmm', { x: 960, who: 'abi' });
      this.say(LAST_WORDS.walk[0]!, 1.2, mouth);
    }
    if (t >= EMPTY.end) this.go('walk', 1e-4);
  }

  /** Down, and all the way round. */
  private walk(): void {
    const { t, driver: d, geo, seated } = this;
    const { play } = this.bound;
    const cabX = (): number => this.px(100, 0).x;
    if (this.at(WALK.brake)) play('driver', { what: 'brake', x: cabX() });
    if (this.at(WALK.seat)) play('driver', { what: 'seat', x: cabX() });
    if (this.at(WALK.door)) play('driver', { what: 'door', x: cabX() });
    if (this.at(WALK.down)) play('driver', { what: 'down', x: cabX() });
    this.shot = t < WALK.near[0] ? between(this.near, this.wide, ease((t - WALK.wide[0]) / (WALK.wide[1] - WALK.wide[0]))) : between(this.wide, this.atDoor, ease((t - WALK.near[0]) / (WALK.near[1] - WALK.near[0])));
    seated.lookAt = { x: CAB.driver.x, y: CAB.driver.y + 200 };
    seated.up = 0;

    // They grow on the way: far off one would not see them, and at the door they have to be shoved.
    const out = ease((t - WALK.wide[0]) / (WALK.wide[1] - WALK.wide[0]));
    const back = ease((t - WALK.near[0]) / (WALK.near[1] - WALK.near[0]));
    d.size = 47 * Math.exp(lerp(lerp(0, Math.log(9), out), Math.log(GROWN), back));
    const from = 104;
    const to = geo.door.x - 640;
    const walks = t < WALK.half ? glide((t - WALK.go) / (WALK.half - WALK.go), 0.12, 0.1) * 0.5 : 0.5 + 0.5 * glide((t - WALK.on) / (WALK.there - WALK.on), 0.1, 0.12);
    d.x = lerp(from, to, walks);
    const moving = (t > WALK.go && t < WALK.half) || (t > WALK.on && t < WALK.there);
    const fall = clamp01((t - WALK.out) / (WALK.down - WALK.out));
    // Out there on the road, clear of all those wheels.
    d.y = lerp(-70, 34, fall ** 2) + (out * (1 - back) * 46) / this.shot.z;
    d.squash = t > WALK.down ? 0.24 * Math.exp(-(t - WALK.down) * 9) * Math.cos((t - WALK.down) * 22) : -0.05 * fall;
    d.pace = moving ? -9 : 0;
    d.tilt = moving ? -0.1 + 0.07 * Math.sin(this.steps * Math.PI) : 0;
    d.up = 0;
    d.mood = 'waiting';
    d.arms = moving ? 'hang' : 'auto';
    if (moving) {
      const before = Math.floor(this.steps);
      this.steps += (t - this.last) / 0.24;
      d.up = 0.1 * Math.abs(Math.sin(this.steps * Math.PI));
      if (Math.floor(this.steps) > before) play('driver', { what: 'step', n: before, x: this.px(d.x, 0).x, gain: t > 6.4 && t < 11.4 ? -5 : 0 });
      d.lookAt = { x: d.x - 4000, y: d.y - 200 };
    } else if (t > WALK.half && t < WALK.on) {
      // Halfway. So this is what one has been driving.
      d.lookAt = { x: d.x - 300, y: d.y - 3000 };
      d.arms = 'hips';
      d.tilt = 0.12 * smooth(WALK.half, WALK.half + 0.3, t);
      if (this.at(WALK.half + 0.35)) this.say(END_TALK.half, 1.35, () => this.top(d));
    } else if (t < WALK.go) d.lookAt = t < WALK.shut ? null : { x: d.x - 3000, y: d.y - 100 };
    else {
      // There. The jacket is put straight, for a good impression.
      d.lookAt = { x: geo.door.x + 200, y: geo.door.y };
      d.arms = t > WALK.jacket - 0.25 && t < WALK.jacket + 0.4 ? 'hips' : 'hang';
      if (this.at(WALK.jacket)) play('driver', { what: 'jacket', x: this.px(d.x, 0).x });
      d.squash = -0.07 * smooth(WALK.jacket - 0.1, WALK.jacket + 0.1, t) * (1 - smooth(WALK.jacket + 0.3, WALK.jacket + 0.6, t));
    }
    if (t > WALK.out) this.walkers.push(d.write());
    // The bus does not like it at all.
    const w = this.belly;
    w.strain = lerp(0.4, 0.52, smooth(WALK.seat, WALK.shut, t));
    w.lookAt = t < WALK.seat + 0.4 ? { x: 330, y: -100 } : t < WALK.go ? { x: 110, y: 60 } : { x: d.x, y: 0 };
    if (this.at(WALK.asks)) this.say(LAST_WORDS.queue[0]!, 2, () => this.top(d));
    if (t >= WALK.end && this.waits) this.go('queue', 1e-4);
  }

  /** The same hand, the same shove as in the first minute. */
  private queue(dt: number): void {
    const { t, driver: d, geo, pointer, handPose: h } = this;
    this.shot = between(this.shot, this.atDoor, 1 - Math.pow(2, -dt / 0.12));
    this.belly.strain = 0.52;
    d.size = 47 * GROWN;
    if (this.pressing) {
      this.held += dt;
      // Even a tap is meant. The rules want a moment to see where it goes.
      if (this.letGo && this.held > 0.34) {
        this.letGo = false;
        if (this.again) this.go('over');
        else this.host.give({ type: 'endShove' });
        if (this.part !== 'queue') {
          this.over(0);
          this.last = 0;
          return;
        }
      }
    }
    const goal = this.pressing ? 0.36 + 0.3 * (1 - Math.exp(-this.held * 1.4)) : 0;
    this.push += (goal - this.push) * (1 - Math.pow(2, -dt / (this.pressing ? 0.045 : 0.1)));
    const p = this.push;
    this.stuffed(p);
    const wait = t % 7;
    if (p < 0.02) {
      // One looks at the door, one looks at you, and one points at the door.
      const asks = t > 3 && wait > 4.4;
      d.lookAt = asks ? (wait < 5.3 ? { x: d.x + 20, y: d.y - 200 } : { x: geo.door.x, y: geo.door.y - 100 }) : { x: geo.door.x + 200, y: geo.door.y };
      d.arms = asks && wait > 5.2 ? 'reach' : 'hang';
      d.up = asks && wait > 5.3 && wait < 6.4 ? 0.12 * Math.abs(Math.sin((wait - 5.3) * 5.7)) : 0;
      d.mood = asks ? 'waiting' : 'calm';
      this.belly.lookAt = { x: geo.door.x, y: 0 };
    }
    this.belly.door!.open = 0.55 * smooth(0.1, 0.6, p);
    this.belly.door!.glow = this.pressing ? 0.45 : 0;
    this.belly.strain = 0.52 + 0.2 * p;
    this.crowd.lookAt = { x: d.pose.x, y: d.pose.y };
    this.walkers.push(d.write());

    this.hand.view.visible = true;
    const near = this.px(d.x - 0.62 * d.size, d.y - 0.42 * d.size);
    const grab = 1 - Math.pow(2, -dt / 0.03);
    if (this.pressing || p > 0.1) {
      h.gesture = this.held > 0.5 ? 'strain' : 'push';
      h.x += (near.x + 6 - h.x) * grab;
      h.y += (near.y + 26 - h.y) * grab;
      h.angle = lerp(h.angle ?? 0, -0.95, grab);
      h.press = p;
      h.strain = clamp01(this.held - 0.2);
    } else {
      // If nothing happens for long, the hand begins to itch: twice it closes and leans towards the one who waits, and then it is quiet again.
      const itch = this.pressing || t < ITCH ? 0 : (t - ITCH) % 5.5;
      const flex = itch > 0 && itch < 1.7 ? Math.sin((itch / 1.7) * Math.PI * 2) ** 2 : 0;
      const to = Math.atan2(near.y - pointer.y, near.x - pointer.x);
      h.gesture = flex > 0.35 ? 'push' : 'open';
      h.x += (pointer.x + 54 * flex * Math.cos(to) - h.x) * grab;
      h.y += (pointer.y + 54 * flex * Math.sin(to) - h.y) * grab;
      h.angle = lerp(h.angle ?? 0, 0, grab);
      h.press = 0.3 * flex;
      h.strain = 0;
    }
  }

  /** The driver, by so much in the door: 0 = in line, .4 = head in the lips, 1 = gone. */
  private stuffed(p: number): void {
    const { driver: d, geo } = this;
    const k = smooth(0, 0.36, p);
    d.size = 47 * GROWN;
    d.x = lerp(geo.door.x - 640, geo.door.x + 20, k);
    d.y = 34 - 190 * k - 900 * Math.max(0, p - 0.36);
    d.tilt = 0.16 * k * (1 - smooth(0.5, 1, p));
    d.squash = -0.34 * smooth(0.2, 0.75, p) - 0.03 * k * Math.sin(this.time * 31);
    d.up = 0;
    d.pace = 0;
    d.legs = 1;
    if (p > 0.02) {
      d.mood = p > 0.42 ? 'crushed' : 'squeezed';
      d.arms = 'brace';
      d.lookAt = null;
    }
  }

  /** Who is in the middle of it all. */
  private dig(): void {
    const { crowd } = this.host;
    const { door } = this.geo;
    this.crowd.count = this.people = 1e6;
    crowd.settle(this.people);
    crowd.update(this.crowd, 0);
    this.cell = crowd.at(door.x + SEAT.x, door.y + SEAT.y).id;
  }
  private get target(): Shot {
    const p = this.host.crowd.place(this.cell);
    return look(p.x, p.y, FACE_Z, 960, 560);
  }

  private over(dt: number): void {
    const { t, belly, geo, driver: d, crowd } = this;
    const { play } = this.bound;
    const { crowd: view, belly: rubber } = this.host;
    if (this.at(0)) {
      const { x } = this.px(geo.door.x, 0);
      play('lastShove', { x });
      play('million');
      rubber.shove(geo.door.x, geo.door.y - 200, 300, -1500, 1100);
      rubber.bump(260);
    }
    if (this.cell < 0 && t > 0.3) this.dig();
    this.count();
    crowd.count = this.people = Math.max(this.people, this.cell < 0 ? 0 : 1e6);

    // -- in
    if (t < 0.5) {
      this.push = lerp(this.push, 1.25, smooth(0, 0.16, t));
      this.stuffed(this.push);
      if (this.push < 1.1) this.walkers.push(d.write());
      this.hand.view.visible = true;
      const h = this.handPose;
      const at = this.px(geo.door.x - 60, geo.door.y + 330);
      h.x = lerp(h.x, at.x, 0.4);
      h.y = lerp(h.y, at.y - 60 * smooth(0, 0.12, t) + 900 * smooth(0.26, 0.5, t), 0.5);
      h.gesture = t < 0.2 ? 'push' : 'open';
    }
    belly.door!.open = 0.75 * (1 - smooth(0.1, 0.34, t));
    belly.door!.heat = 0.3 + 0.4 * Math.exp(-t);

    // -- a million draw one breath, and let it go
    belly.breath = t < 7.4 ? Math.sin(smooth(0.4, 3.2, t) * Math.PI * 0.5) * (1 - smooth(4.2, 7.2, t)) * 1.1 : 0.35 * Math.sin((t - 7.4) * 1.7) * (1 - smooth(OVER.end - 1.6, OVER.end - 0.1, t));
    // As the credits find it.
    belly.fill = lerp(1, 0.9, smooth(OVER.door[0], OVER.end - 0.4, t));
    belly.strain = lerp(0.62, 0.42, smooth(0, 4, t));

    // -- everybody looks at the new one
    if (this.cell >= 0 && t < 9) {
      const p = view.place(this.cell);
      crowd.lookAt = { x: p.x, y: p.y };
      crowd.look = 0.75 * smooth(OVER.in, OVER.in + 0.5, t) * (1 - smooth(6.4, 8.4, t));
      if (this.at(OVER.in)) view.impulse(p.x, p.y + 12, 0, -260, 60);
    }
    if (this.at(OVER.says)) this.say(LAST_WORDS.over[0]!, 1.9, () => ({ x: 1190, y: 330 }), 1.5);

    // -- off, with nobody at the wheel
    const rolls = smooth(OVER.rolls, OVER.rolls + 3, t) * (1 - smooth(OVER.sigh, OVER.sigh + 1.1, t));
    this.speed = 175 * rolls;
    this.run += this.speed * dt;
    this.wheels += (this.speed * dt * this.sz) / this.shot.z;
    if (t > OVER.rolls && t < OVER.sigh + 1.2) play('rolling', { speed: 0.5 * rolls - 0.36 * rolls * smooth(OVER.calls - 2.5, OVER.calls - 0.5, t), x: this.px(100, 0).x });
    if (this.at(OVER.sigh + 1.3)) play('rolling', { speed: 0 });
    belly.state = rolls > 0.02 ? 'driving' : 'idle';
    belly.ax = 500 * (smooth(OVER.rolls, OVER.rolls + 1, t) - smooth(OVER.rolls + 2, OVER.rolls + 3, t)) - 1500 * smooth(OVER.sigh, OVER.sigh + 0.3, t) * (1 - smooth(OVER.sigh + 0.7, OVER.sigh + 1.2, t));
    if (t > OVER.rolls) {
      const c = OVER.near[1];
      belly.strain = t < OVER.calls ? 0.42 + 0.14 * smooth(OVER.near[0], c, t) : lerp(0.56, 0.2, smooth(OVER.sigh, OVER.sigh + 1.6, t));
      // Whistling, as it were. Then a look at the seat. Then at you. Then quickly at the road again.
      belly.lookAt = t < c + 0.5 ? { x: 1200, y: -60 } : t < c + 1.5 ? { x: 120, y: -420 } : t < c + 2.4 ? { x: 330, y: -100 } : t < OVER.calls + 0.25 ? { x: 1400, y: -20 } : { x: -3000, y: -900 };
    }
    // -- "This is my stop."
    const deep = (): { x: number; y: number } => this.px(-9800, -5400);
    if (this.at(OVER.calls)) {
      play('inecekVar', { x: 960 });
      this.bubbles.push({ text: 'voice', at: this.time, hold: OVER.wide[1] - OVER.calls - 0.5, k: 1, from: deep });
    }
    if (this.at(OVER.again)) {
      play('inecekVar', { again: true, x: deep().x });
      this.bubbles.push({ text: 'voice', at: this.time, hold: 2.9, k: 1.12, from: deep });
    }
    if (t > OVER.again && t < OVER.sigh + 1) crowd.lookAt = { x: -9800, y: -5400 };
    if (this.at(OVER.sigh)) {
      play('sighOfAMillion', { x: 960 });
      rubber.bump(-700);
    }
    belly.fill = 1 - 0.1 * smooth(OVER.sigh, OVER.sigh + 1.8, t);
    if (t > OVER.sigh) belly.breath = 1 - 2 * smooth(OVER.sigh, OVER.sigh + 1.5, t) + smooth(OVER.sigh + 1.6, OVER.sigh + 3, t);
    if (t >= OVER.end) this.go('credits', 1e-4);
  }

  /** The camera of all this. After the crowd has moved: it hangs on one face in it. */
  private follow(): void {
    const { t } = this;
    const target = this.cell < 0 ? this.atDoor : this.target;
    const [d0, d1] = OVER.dive;
    const [o0, o1] = OVER.out;
    if (t < d0) this.shot = between(this.shot, this.atDoor, 1 - Math.pow(2, -(t - Math.max(0, this.last)) / 0.12));
    else if (t < d1) this.shot = between(this.atDoor, target, ease((t - d0) / (d1 - d0)));
    else if (t < OVER.near[0]) this.shot = between(target, this.tiny, glide((t - o0) / (o1 - o0), 0.42, 0.4));
    else if (t < OVER.wide[0]) this.shot = between(this.tiny, this.near, ease((t - OVER.near[0]) / (OVER.near[1] - OVER.near[0])));
    else if (t < OVER.door[0]) this.shot = between(this.near, this.wide, ease((t - OVER.wide[0]) / (OVER.wide[1] - OVER.wide[0])));
    else this.shot = between(this.wide, this.doorstep, ease((t - OVER.door[0]) / (OVER.door[1] - OVER.door[0])));
  }

  /** Everybody out. */
  private roll(dt: number): void {
    const { t, belly, geo, light, scene, driver: d } = this;
    const { play } = this.bound;
    const credits = this.need();
    const { visible: v } = this.host.app;
    const { leg } = this.host.street;
    // -- the camera goes with the river, at an even pace, through all ten districts, and comes back to the bus from the other side
    const way = LEGS * glide((t - SCORE.go) / (SCORE.home + 0.5 - SCORE.go), 0.03, 0.045);
    this.travel = -way * leg;
    const at = LEGS - way;
    const from = way < 5 ? this.doorstep : this.home;
    this.shot = way < LEGS / 2 ? this.doorstep : from;
    const k = Math.min(LEGS, Math.max(0, Math.ceil(at - 1e-9)));
    // `at` counts the stops from the one at the end of the tour: 0 = the bus, seen from the front, LEGS = the bus, seen from the door.
    const place = Math.max(0, k - 1);
    scene.place = this.host.place - LEGS + place;
    scene.drive = this.driveFor(at - place);
    if (at >= LEGS) Object.assign(scene, { place: this.host.place, drive: 0 });
    const name = (i: number): PlaceId => (i <= 0 || i >= LEGS ? 'last' : TOUR[LEGS - 1 - i]!);
    light.here = at >= LEGS ? 'last' : name(place);
    light.ahead = at >= LEGS ? 'last' : name(place + 1);
    light.soon = [place, place - 1].filter((i) => i > 0 && i < LEGS).map((i) => name(i) as DistrictId);
    // -- and they come home, one window after another
    const home = clamp01((t - SCORE.flood) / (SCORE.home - SCORE.flood - 3));
    light.aboard = 1 - 0.97 * smooth(0, 1, home);
    TOUR.forEach((id, i) => (light.dark[id] = 1 - smooth(i + 0.35, i + 1.6, way)));

    // -- the bus
    belly.strain = this.small ? 0.05 : 0.2;
    belly.lookAt = way > LEGS / 2 ? null : { x: geo.door.x, y: 0 };
    belly.fill = this.small ? 0.5 : 0.9;
    const rumble = smooth(8, SCORE.flood, t) * (1 - smooth(SCORE.flood + 4, SCORE.flood + 6, t));
    belly.door!.open = 0.12 * smooth(0, SCORE.door, t) + 0.25 * smooth(SCORE.door, SCORE.door + 0.3, t) + 0.6 * smooth(SCORE.flood - 0.3, SCORE.flood, t);
    belly.breath = 0.3 * smooth(0, 2, t) * Math.sin(t * 1.7) + rumble * 0.5 * Math.sin(t * 27);
    if (this.at(SCORE.flood)) this.host.belly.shove(geo.door.x, geo.door.y, -900, 2600, 1400);
    if (way > 1.2 && !this.small) this.shrink();

    // -- first the polite ones
    if (t < SCORE.flood + 1.3) this.manners(d);
    const tide = 1 - smooth(SCORE.home - 9, SCORE.home - 1.2, t);
    const door = this.px(geo.door.x, geo.door.y + 160);
    if (way > LEGS / 2) door.x = 1e9;
    const lane = 850;
    credits.update(t, { lane, left: v.x, right: v.x + v.width, flow: smooth(SCORE.flood, SCORE.flood + 1.2, t) * (0.55 + 0.45 * tide) * smooth(0, 0.2, tide), door }, dt);
    if (this.part === 'credits' && t > SCORE.flood - 0.2) play('pouring', { flow: 0.42 * tide * smooth(SCORE.flood - 0.2, SCORE.flood + 0.5, t), x: 960 });
    if (t > SCORE.home - 3) this.arrive(t - SCORE.home);
    if (t >= SCORE.end) this.go('last', 1e-4);
  }

  /** On the board of every garage hangs who has been fetched there. The street has moved. */
  private hang(dt: number): void {
    const { street } = this.host;
    const { garageMount: mount, garage } = street;
    const { photos } = this.credits!;
    if (photos.view.parent !== mount) {
      for (const c of mount.children) c.renderable = false;
      mount.addChild(photos.view);
    }
    // The one that is nearest to the middle of the picture.
    const { leg } = street;
    const k = Math.round((street.camera.x - garage.x - street.stopX(this.scene.place)) / leg);
    const i = this.scene.place - (this.host.place - LEGS) + k;
    photos.view.x = street.stopX(this.scene.place + k) - mount.x;
    photos.update(i > 0 && i < LEGS ? TOUR[LEGS - 1 - i]! : i === 0 ? 'town' : null, garage, this.time, dt);
  }

  /** Somebody lives in the last street again. */
  private lit(): void {
    const { street } = this.host;
    const { windows } = this.credits!;
    const h = this.part === 'last' ? HOME.end + this.t : this.t - SCORE.home;
    // Its houses stand where they came in sight.
    const stop = this.host.place - LEGS;
    const houses = street.houses(stop);
    const { view } = windows.batch;
    view.visible = h > 0 && houses?.id === 'last';
    if (!view.visible) return;
    windows.hang(street.view);
    windows.update(houses!.x + (stop - this.scene.place - trip(this.scene.drive).way) * street.leg * houses!.depth, h, this.time);
  }

  /** `drive` for the street at which it is just so far on its way. */
  private driveFor(way: number): number {
    if (way <= 0) return 0;
    let [a, b] = [0.05, 0.93];
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      if (trip(m).way < way) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }

  /** Out of sight it becomes what it has been: a dolmuş with a patched belly, and one passenger who has not found the door yet. */
  private shrink(): void {
    this.small = true;
    Object.assign(this.belly, { size: SMALL, fill: 0.5, strain: 0.05 });
    this.crowd.count = this.people = 0;
    this.settle();
  }

  /** At once as `belly` and `people` say. The belly sorts its cab anew then: ours at the wheel sits down again, behind the pane. */
  /** Where its door is, once it has its shape. */
  private measure(): void {
    const { door } = this.host.belly;
    this.geo.door = { x: door.x, y: door.y };
  }
  private settle(): void {
    const { belly, crowd } = this.host;
    belly.settle(this.belly);
    crowd.settle(this.people);
    this.sit0();
  }
  /** The driver of the ending takes the seat of the other one. */
  private sit0(): void {
    const own = this.host.bus.seat;
    this.cab.view.removeFromParent();
    own.parent!.addChildAt(this.cab.view, own.parent!.getChildIndex(own) + 1);
  }

  private manners(d: Actor): void {
    const { t, geo } = this;
    const { play } = this.bound;
    const door = { x: geo.door.x, y: geo.door.y };
    const out = (a: Actor, at: number, stop: number | null, size: number): void => {
      const u = t - at;
      if (u < 0) return;
      a.size = 47 * GROWN * size;
      const fall = clamp01(u / 0.42);
      const to = door.x - 420;
      a.legs = 1;
      a.x = lerp(door.x - 40, to, fall);
      a.y = lerp(door.y + 420, 40, fall * fall) - 160 * Math.sin(fall * Math.PI) * 0.4;
      a.squash = fall < 1 ? -0.16 : 0.22 * Math.exp(-(u - 0.42) * 8) * Math.cos((u - 0.42) * 20);
      a.mood = fall < 1 ? 'flying' : 'calm';
      a.tilt = 0;
      a.pace = 0;
      a.arms = 'auto';
      a.up = 0;
      const go = u - 0.95;
      if (go > 0 && stop !== null) {
        a.x = Math.max(to - go * 760, stop);
        const walks = a.x > stop;
        a.pace = walks ? -8 : 0;
        a.up = walks ? 0.09 * Math.abs(Math.sin(go * 13)) : 0;
        a.tilt = walks ? -0.07 : 0;
        a.lookAt = { x: a.x - (walks ? 2000 : -800), y: a.y - 300 };
      } else a.lookAt = { x: a.x + 30, y: a.y - 150 };
      // And then all the others.
      const since = t - SCORE.flood;
      const front = door.x - surge(since) / this.shot.z;
      if (since > 0 && front < a.x) {
        const roll = since * 9 + at;
        a.x = front + 60;
        a.y = -190 - 170 * Math.abs(Math.sin(roll));
        a.tilt = -0.9 + 0.5 * Math.sin(roll * 1.3);
        a.pace = 0;
        a.squash = 0;
        a.mood = 'flying';
        a.arms = 'flail';
        a.lookAt = null;
      }
      if (this.at(at)) play('pocket', { x: this.px(door.x, 0).x, size: 0.3 });
      if (this.at(at + 0.42)) play('step', { x: this.px(to, 0).x, size: a.look.kind === 'cat' ? 0.4 : 1 });
      this.walkers.push(a.write());
    };
    const [clerk, auntie, cat] = this.polite as [Actor, Actor, Actor];
    out(cat, 6.7, -1e9, 0.72);
    out(auntie, 5, -1e9, 1);
    out(clerk, 3.3, -1e9, 1);
    if (t < SCORE.flood + SWEPT) out(d, 1.2, door.x - 1150, 1);
    if (this.at(2.35)) this.say(END_TALK.mind, 1.5, () => this.top(d));
    if (this.at(4)) this.say(END_TALK.polite[0], 1.4, () => this.top(clerk));
    if (this.at(5.7)) this.say(END_TALK.polite[1], 1.4, () => this.top(auntie));
    if (this.at(7.25)) {
      this.say(END_TALK.polite[2], 1, () => this.top(cat));
      play('meow', { x: 700 });
    }
    if (t > 2.6 && t < 8.4) {
      d.arms = 'reach';
      d.lookAt = { x: door.x, y: door.y };
    }
    if (t > 8.4 && t < SCORE.flood) {
      // Something is coming.
      d.mood = 'shocked';
      d.arms = 'brace';
      d.lookAt = { x: door.x + 200, y: door.y - 300 };
      d.up = 0.03 * Math.abs(Math.sin(t * 40));
      d.write();
      if (this.at(8.6)) this.say(END_TALK.flood, 1, () => this.top(d));
    }
  }

  /** The window of the belly: left, top, right, bottom. */
  private get pane(): [number, number, number, number] {
    const w = this.host.belly.window;
    const b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < w.length; i += 2) {
      b[0] = Math.min(b[0], w[i]!);
      b[1] = Math.min(b[1], w[i + 1]!);
      b[2] = Math.max(b[2], w[i]!);
      b[3] = Math.max(b[3], w[i + 1]!);
    }
    return b;
  }

  /** Over the head of whoever speaks. */
  private top(a: Actor): { x: number; y: number } {
    const up = a.y - a.size * (a.stand + 1.15);
    return a === this.first ? { x: a.x, y: up } : this.px(a.x, up);
  }

  /** The bus again, small, with its one passenger. `h` = seconds of the last bars. */
  private arrive(h: number): void {
    const { belly, first: a, seated } = this;
    const { play } = this.bound;
    const mouth = this.host.belly.door;
    belly.door!.open = 0.2 + 0.7 * (smooth(HOME.out - 0.3, HOME.out, h) * (1 - smooth(HOME.out + 0.3, HOME.out + 0.8, h)) + smooth(HOME.back + 0.5, HOME.back + 0.8, h) * (1 - smooth(HOME.back + 1.1, HOME.back + 1.5, h)));
    belly.lookAt = h < HOME.out ? null : h < HOME.back + 1 ? { x: -900, y: 0 } : { x: 330, y: -90 };
    seated.lookAt = h < HOME.back + 1.2 ? { x: -900, y: -200 } : { x: CAB.driver.x + 8, y: CAB.driver.y + 6 };
    seated.mood = h > HOME.back + 1.2 ? 'calm' : 'waiting';
    const ground = this.shot.y + 14;
    const door = this.px(mouth.x, mouth.y);
    const out = clamp01((h - HOME.out) / 0.45);
    const back = clamp01((h - HOME.back) / 0.5);
    const inside = clamp01((h - HOME.back - 0.62) / 0.34);
    if (h > HOME.out && inside < 1) {
      const stop = door.x - 190;
      const hop = lerp(door.x, stop, out);
      a.size = 38;
      a.x = lerp(hop, door.x - 30, back) + 30 * inside;
      a.y = (inside > 0 ? lerp(ground, door.y + 50, inside) : lerp(door.y + 60, ground, out * out)) - 60 * Math.sin(out * Math.PI) - (inside > 0 ? 40 * Math.sin(inside * Math.PI) : 0);
      a.squash = out < 1 ? -0.12 : 0.2 * Math.exp(-(h - HOME.out - 0.45) * 8) * Math.cos((h - HOME.out - 0.45) * 20);
      a.pace = back > 0 && back < 1 ? 6 : 0;
      a.legs = 1 - 0.6 * inside;
      a.mood = 'calm';
      a.arms = h > HOME.wrong && h < HOME.back ? 'hips' : 'hang';
      const u = h - HOME.looks;
      a.lookAt = h > HOME.back ? { x: a.x + 900, y: a.y - 100 } : u < 0 ? { x: a.x, y: a.y - 90 } : u < 0.8 ? { x: a.x - 900, y: a.y - 120 } : u < 1.5 ? { x: a.x + 900, y: a.y - 400 } : { x: a.x + 10, y: a.y - 60 };
      if (inside < 0.9) this.walkers.push(a.write());
    }
    this.alone(h);
    if (this.at(SCORE.home + HOME.out)) play('pocket', { x: door.x, size: 0.3 });
    if (this.at(SCORE.home + HOME.wrong)) this.say(END_TALK.wrong, 1.9, () => this.top(a));
    if (this.at(SCORE.home + HOME.back + 0.96)) {
      play('pop', { grade: 'good', x: door.x });
      this.host.belly.shove(mouth.x, mouth.y, 300, -500, 200);
    }
  }

  /** Where there was room for a million there is one: from the middle of the window to the door, and later back again. */
  private alone(h: number): void {
    const a = this.lone;
    const [left, , right, floor] = this.pane;
    const comes = h - HOME.back - 0.96;
    if (h > HOME.out && comes < 0) return;
    const mid = lerp(left, right, 0.44);
    const door = left + 40;
    const walk = comes < 0 ? clamp01((h - 0.2) / (HOME.out - 0.2)) : 1 - clamp01(comes / 1.1);
    const moves = walk > 0 && walk < 1;
    a.size = 72;
    a.x = lerp(mid, door, walk);
    a.y = floor - 16;
    a.pace = moves ? (comes < 0 ? -7 : 7) : 0;
    a.up = moves ? 0.1 * Math.abs(Math.sin(h * 13)) : 0;
    a.tilt = moves ? (comes < 0 ? -0.06 : 0.06) : 0;
    a.squash = comes > 1.1 ? 0.12 * Math.exp(-(comes - 1.1) * 7) * Math.cos((comes - 1.1) * 18) : 0;
    a.mood = 'calm';
    a.arms = 'hang';
    a.draw.glass = 0.3;
    // Left, right: nobody. Then the door. Afterwards at you, and now and then at the sign.
    const idle = comes % 6;
    a.lookAt = moves ? { x: a.x + (comes < 0 ? -900 : 900), y: a.y - 200 } : comes < 0 ? { x: a.x + (h < -1.1 ? 900 : h < -0.3 ? -900 : 10), y: a.y - 260 } : idle > 3.6 && idle < 4.8 ? { x: a.x + 1500, y: a.y - 420 } : { x: a.x + 12, y: a.y - 170 };
    this.inside.push(a.write());
  }

  /** The last picture. It waits. */
  private still(): void {
    if (!this.small) this.shrink();
    this.shot = this.home;
    this.travel = -LEGS * this.host.street.leg;
    Object.assign(this.scene, { place: this.host.place - LEGS, drive: 0 });
    Object.assign(this.light, { here: 'last', ahead: 'last', aboard: 0.03 });
    for (const id of TOUR) this.light.dark[id] = 0;
    if (this.credits) this.credits.view.visible = false;
    if (this.at(0)) this.host.play('pouring', { flow: 0 });
    this.arrive(HOME.end + 1 + this.t);
  }

  private wind(): void {
    const { t, part } = this;
    const { play } = this.bound;
    const gust = 0.35 + 0.15 * Math.sin(this.time * 0.7);
    const force = part === 'over' ? 0.2 * (1 - smooth(0.2, 1, t)) + 0.2 * smooth(OVER.out[0] + 5, OVER.out[1], t) * (1 - smooth(OVER.end - 1, OVER.end, t)) : part === 'credits' ? 0 : part === 'last' ? 0.2 * smooth(0.5, 3, t) : gust;
    play('breeze', { force });
  }

  private readonly bound = { play: <K extends SfxName>(name: K, p?: SoundOf<K>): unknown => this.host.play(name, p) };

  // ------------------------------------------------------------------------------------------------------------ the picture

  private draw(dt: number): void {
    const { host, belly, crowd, box, scene } = this;
    let { shot } = this;
    const { app, street } = host;
    const v = app.visible;
    const lowest = v.y + v.height;
    const tour = this.part === 'credits' || this.part === 'last';
    if (!tour) Object.assign(scene, { place: host.place, drive: 0 });
    // In the credits the street keeps its size, whatever the bus does.
    const { z0 } = this.geo;
    this.sz = streetZoom(tour ? this.doorstep.z : shot.z, z0, FAR_STREET) * (tour ? this.further : 1);
    const across = z0 / FAR_STREET;

    // -- the bus
    let here = this.px(0, 0);
    const wide = this.small ? 1300 : 22500;
    box.visible = here.x + 900 * shot.z > v.x && here.x - wide * shot.z < v.x + v.width;
    const deep = shot.z > 5;
    host.belly.front.visible = host.belly.back.visible = !deep;
    if (box.visible) {
      belly.distance = this.wheels;
      belly.plate = host.plate;
      host.belly.update(belly, dt);
      crowd.breath = belly.breath;
      crowd.strain = belly.strain;
      crowd.ax = belly.ax;
      crowd.outline = this.edge();
      crowd.focus = shot.z > 0.6 ? { x: (960 - here.x) / shot.z, y: (540 - here.y) / shot.z } : null;
      // One person is not a crowd.
      host.crowd.view.visible = !this.small;
      if (!this.small) {
        host.crowd.density = app.renderer.height / 1080;
        host.crowd.update(crowd, dt);
      }
      this.sit(dt);
    }
    if (this.part === 'over') {
      this.follow();
      ({ shot } = this);
      this.sz = streetZoom(shot.z, z0, FAR_STREET);
      here = this.px(0, 0);
    }
    const { sz } = this;
    box.position.set(here.x, here.y);
    box.scale.set(shot.z);

    // -- the street: hidden while people fill the window
    street.view.visible = shot.z < 1.8;
    if (street.view.visible) {
      const cam = street.camera;
      cam.zoom = sz;
      const from = tour ? this.doorstep : shot;
      cam.x = 1330 + this.run + ((960 - from.x) / from.z) * across;
      cam.y = LANE - (shot.y - 540) / sz;
      const old = this.before0;
      if (old && this.part === 'empty' && this.t < COMES) {
        const u = ease(this.t / COMES);
        const foot = lerp(540 + (LANE - old.y) * old.zoom, shot.y, u);
        cam.zoom = old.zoom * Math.pow(sz / old.zoom, u);
        cam.x = lerp(old.x, cam.x, u);
        cam.y = LANE - (foot - 540) / cam.zoom;
      }
      scene.breath = (this.time / 3.4) % 1;
      const reach = Math.min(1100, 11000 * across) * (this.small ? 0.3 : 1);
      scene.shadows = box.visible ? [{ x: cam.x + (this.px(this.small ? -620 : -10500, 0).x - 960) / sz, y: LANE + 6, rx: reach, ry: 26 }] : [];
      const d = this.driver;
      if (this.part === 'walk' && this.t > WALK.down) scene.shadows = [...scene.shadows, { x: cam.x + (this.px(d.x, 0).x - 960) / sz, y: LANE + ((d.y - 6) * shot.z) / sz, rx: (d.size * shot.z * 1.15) / sz, ry: (d.size * shot.z * 0.3) / sz }];
      street.update(dt, scene);
      if (this.part === 'credits') this.hang(dt);
      if (tour) this.lit();
    }

    this.behindOrBefore();
    this.people2(dt);
    this.portrait(dt);
    this.papers(lowest);
    if (this.hand.view.visible) this.hand.update(this.handPose, dt);
  }

  /** Where the crowd ends. The belly breathes, and a million people find new places for each of its breaths: nobody may see that from close by. */
  private edge(): Float64Array {
    const { window } = this.host.belly;
    const { frozen: s } = this;
    if (this.part !== 'over' || this.t < OVER.dive[0]) {
      s.edge = null;
      return window;
    }
    if (s.edge?.length !== window.length) {
      s.edge = window.slice();
      s.out = window.slice();
    }
    const free = this.t < OVER.out[0] ? 0 : 1 - smooth(Math.log(0.25), Math.log(1.2), Math.log(this.shot.z));
    if (free === 1) return window;
    for (let i = 0; i < window.length; i++) s.out[i] = lerp(s.edge[i]!, window[i]!, free);
    return s.out;
  }

  /** Whoever is in the door goes behind its lips; everybody else is in front of the bus. */
  private behindOrBefore(): void {
    const inDoor = (this.part === 'queue' && this.push > 0.05) || (this.part === 'over' && this.t < 0.5);
    const home = inDoor ? this.behind : this.part === 'credits' || this.part === 'last' ? this.glass : this.before;
    if (this.street.view.parent !== home) {
      if (home === this.glass) home.addChildAt(this.street.view, 1);
      else home.addChild(this.street.view);
    }
  }
  private people2(dt: number): void {
    // On the glass everything is in pixels: from the units of the bus to those.
    if (this.street.view.parent === this.glass) for (const w of this.walkers) if (w !== this.first.draw) this.lift(w);
    this.street.update(this.walkers, dt);
    this.cabin.update(this.inside, dt);
  }
  private lift(w: PersonDraw): void {
    const { z } = this.shot;
    const p = w.pose;
    const at = this.px(p.x, p.y);
    p.x = at.x;
    p.y = at.y;
    p.rest *= z;
    const ray = p.ray as Float32Array;
    for (let i = 0; i < ray.length; i++) ray[i]! *= z;
    if (w.lookAt) w.lookAt = this.px(w.lookAt.x, w.lookAt.y);
  }

  /** Who sits at the wheel. */
  private sit(dt: number): void {
    const { seated: a, part, t } = this;
    const gone = part === 'walk' ? smooth(WALK.seat + 0.15, WALK.seat + 0.75, t) : part === 'queue' || part === 'over' || (part === 'credits' && !this.small) ? 1 : 0;
    const { x, y } = this.host.belly.body.cab;
    a.arms = gone > 0 ? 'hang' : 'wheel';
    a.size = 47;
    a.x = x + CAB.driver.x;
    a.y = y + CAB.driver.y + a.stand * 47 + 3 * Math.sin(this.time * 2.4) + 150 * gone;
    a.legs = 1;
    a.pose.squeeze = 0;
    this.cab.update(gone < 1 ? [a.write()] : [], dt);
    // Its door, on the side that we see.
    const { leaf } = this;
    leaf.begin();
    if (part === 'walk' && t > WALK.door && t < WALK.shut + 0.1) {
      const wide = smooth(WALK.door, WALK.door + 0.35, t) * (1 - smooth(WALK.shut - 0.25, WALK.shut, t));
      const { pics } = this.sheet;
      leaf.pic(pics.dark!, { x: x + HINGE.x, y });
      const k = Math.cos(wide * 1.95);
      leaf.pic(pics.leaf!, { x: x + HINGE.x, y, sx: Math.abs(k) < 0.06 ? 0.06 : k, sy: 1 + 0.06 * Math.sin(wide * 1.6) });
    }
    leaf.end(this.time);
  }

  /** The driver's face among the others: exactly as large and of the shape of a place in the crowd, until it is too small to tell. */
  private portrait(dt: number): void {
    const { faced: a, shot, t } = this;
    const list: PersonDraw[] = [];
    if (this.part === 'over' && this.cell >= 0 && t > OVER.in - 0.25) {
      const { pose, draw } = a;
      this.host.crowd.pose(this.cell, pose);
      const small = pose.rest * shot.z;
      if (small > 2.4) {
        const at = this.px(pose.x, pose.y);
        const u = clamp01((t - OVER.in + 0.25) / 0.42);
        const k = outBack(u);
        const w = t - OVER.in;
        for (let i = 0; i < pose.ray.length; i++) {
          const down = Math.sin((i / pose.ray.length) * Math.PI * 2);
          pose.ray[i] = pose.ray[i]! * shot.z * (u < 1 ? (0.72 + 0.28 * k) * (1 + 0.3 * (1 - u) * down * down) : 1);
        }
        pose.rest = small;
        pose.x = at.x + (1 - k) * -90;
        pose.y = at.y + (1 - k) * 560;
        pose.vx = pose.vy = pose.tilt = 0;
        pose.squeeze = u < 1 ? 0.8 : 0.42;
        draw.crowd = true;
        draw.legs = 0;
        draw.arms = 'none';
        draw.glass = 0.5;
        draw.mood = w < 0.5 ? 'crushed' : w < 1.1 ? 'shocked' : w < 3.6 ? 'waiting' : 'calm';
        draw.lookAt = w < 0.5 ? null : w < 0.95 ? { x: at.x - 900, y: at.y } : w < 1.4 ? { x: at.x + 900, y: at.y - 80 } : { x: at.x + 6, y: at.y };
        list.push(draw);
      }
    }
    this.face.update(list, dt);
  }

  /** Bubbles, the number, the sign at the end, the ring of whoever holds. */
  private papers(lowest: number): void {
    const { marks: b, time, part, t } = this;
    const { pics } = this.sheet;
    const v = this.host.app.visible;
    b.begin();
    this.bubbles = this.bubbles.filter((q) => time < q.at + q.hold + 0.14);
    for (const q of this.bubbles) {
      const u = time - q.at;
      const { x, y } = q.from();
      const k = q.k * (u < 0.3 ? outBack(clamp01(u / 0.3)) : 1) * (1 - clamp01((u - q.hold) / 0.14) ** 2);
      const right = pics[q.text === 'voice' ? 'voice' : `say:${q.text}`]!;
      // On the side where there is room.
      const flip = q.text !== 'voice' && x + right.box[2] > v.x + v.width - 20;
      const pic = flip ? pics[`yas:${q.text}`]! : right;
      const low = v.y + 12 - pic.box[1] * k;
      b.pic(pic, { x: Math.max(v.x + 14 - pic.box[0] * k, Math.min(v.x + v.width - 14 - pic.box[2] * k, x)), y: Math.max(low, y), rot: 0.012 * Math.sin(time * 3), sx: k });
    }
    if (part === 'over' && t < 1.75) {
      const hit = clamp01(t / 0.1);
      const go = clamp01((t - 1.35) / 0.35);
      const k = (1.7 - 0.7 * hit * hit) * (1 + 0.07 * Math.exp(-Math.max(0, t - 0.1) * 9) * Math.sin(Math.max(0, t - 0.1) * 40)) * (1 + 3 * go * go);
      b.pic(pics.million!, { x: 960, y: 300 + 62 * k, rot: -0.035, sx: k }, clamp01(t / 0.05) * (1 - go));
    }
    const sign = part === 'last' ? 1 : part === 'credits' ? clamp01((t - SCORE.home - HOME.sign) / 0.05) : 0;
    if (sign > 0) {
      const u = part === 'last' ? t + 0.05 : t - SCORE.home - HOME.sign;
      const swing = 0.16 * Math.exp(-u * 2.4) * Math.cos(u * 9);
      const x = 1548;
      const foot = this.shot.y + 8;
      const hot = part === 'last' && Math.abs(this.pointer.x - x) < 300 && Math.abs(this.pointer.y - foot + 372) < 110;
      const k = 0.82 * (hot ? 1.05 : 1);
      b.pic(pics.post!, { x, y: foot - 352, rot: swing * 0.2 });
      b.pic(pics.more!, { x, y: foot - 362, rot: swing, sx: k });
    }
    if (this.holding > 0.18 || this.wish) this.ring(this.wish ? 1 : clamp01(this.holding / HOLD), v.x + 74, lowest - 72);
    b.end(time);
  }
  private ring(k: number, x: number, y: number): void {
    const b = this.marks;
    b.disc(x, y, 38, INK, 0, 0);
    b.disc(x, y, 31, mix(INK, PAPER, 0.24));
    const n = Math.max(2, Math.ceil(28 * k));
    const arc: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * k * Math.PI * 2;
      arc.push(x + 24 * Math.cos(a), y + 24 * Math.sin(a));
    }
    b.ribbon(arc, 7, SUNFLOWER);
    b.disc(x, y, 9, PINK);
    b.pic(this.sheet.pics.skip!, { x: x + 58, y: y + 12 });
  }

  // ------------------------------------------------------------------------------------------------------------ questions

  /** Plain data for tests and tools. */
  /** Which part, how far, and how large the bus is in it. */
  get now(): { part: Part; t: number; z: number } {
    return { part: this.part, t: this.t, z: this.shot.z };
  }

  state(): Record<string, unknown> {
    const { shot, part, t } = this;
    return {
      active: this.active, part, t, shot: { ...shot }, street: this.sz, people: this.part === 'none' ? 0 : this.host.crowd.countDrawn(), cell: this.cell, push: this.push, pressing: this.pressing, holding: this.holding,
      card: part === 'credits' ? this.credits?.card(t) ?? null : null, river: this.credits?.river.count ?? 0, left: this.sheet.left + (this.credits?.left ?? 0), driver: this.px(this.driver.pose.x, this.driver.pose.y), ready: part === 'queue',
      pane: this.pane, photo: this.credits?.photos.shown ?? null, districts: DISTRICTS.length, way: this.travel / this.host.street.leg,
    };
  }
}
