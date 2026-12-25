import { Container } from 'pixi.js';
import type { Game } from '../core/index.ts';
import { approach, Spring } from '../engine/spring.ts';
import { BellyView, FLIGHT, type BellyNews, type BellyPose, type Mouth } from '../render/belly.ts';
import type { BusRig } from '../render/busrig.ts';
import type { Look } from '../render/people.ts';
import { CrowdView, type Bubble, type CrowdFrame } from '../render/crowd/index.ts';
import { printShop } from '../render/ink.ts';
import { INSIDE } from '../squeeze/index.ts';
import type { Crowd } from './crowd.ts';
import { type ParcelPrints, Parcels } from './parcels.ts';
import { mouthAt, MOUTHS } from './shape.ts';
import type { Spot } from './stage.ts';

/** What the stage knows and the belly wants to. */
export interface Weather {
  /** The strain as it is shown. */
  strain: number;
  /** The good moment for a shove. */
  glow: number;
  plate: string;
  /** Units driven. */
  distance: number;
  /** How fast the bus gets faster, in parts of its top speed each second. */
  push: number;
  /** In the room. */
  pointer: Spot;
}

/** A neck for the air, on its way to where the player wants it. */
interface Neck {
  x: number;
  open: number;
  blow: number;
  call: number;
}
interface Pocket {
  /** Its middle in units of the belly, and its radius. */
  x: number;
  y: number;
  r: number;
  id: number;
  seen: number;
}

/** Seconds that a belly needs to fill again after a burst. */
const REFILL = 1.35;
/** People are let out within this time. */
const OUT = 0.62;
/** More holes than this the crowd does not know; the rest is for the air. */
const HOLES = 14;

/**
 * The belly of Act II with everybody in it: `BellyView` and `CrowdView`, told what the core says, and the way between them and the room of
 * the squeeze engine, in which those stand who are at the door. Off in Act I, and then it costs nothing.
 */
export class Dough {
  /** Rocks with the bus: the belly, everybody in it, and whoever is in an opening. */
  readonly view = new Container({ label: 'dough' });
  /** Over the belly and rocking with it, in units of the room: chalk marks. */
  readonly over = new Container({ label: 'dough marks' });
  /** The loads that lie in there, from Act III on; `prints` = their pictures, once somebody has ordered them. */
  parcels: Parcels | null = null;
  prints: ParcelPrints | null = null;
  /** By neck: how much air goes out in this moment, 0..1, as the sound has it. */
  readonly flow = new Map<number, number>();
  /** Before it, as the rig's own `before`: does not rock. */
  private readonly top = new Container({ label: 'dough before' });
  belly: BellyView | null = null;
  cells: CrowdView | null = null;
  on = false;
  /** See `Body.k`: as it is shown, it follows slowly. */
  k = 1;
  /** Seconds since the seams gave way; large when it was long ago. */
  age = 99;
  /** Something for everybody to look at, in units of the belly, and for how long. */
  readonly sight = { x: 0, y: 0, left: 0 };
  /** The wave of the stadium: -1 = none, else how far it has come. */
  wave = -1;
  /** Extra air in the dough that is about to become a pfft: for the view of whoever kneads. */
  readonly necks: Neck[] = [];
  readonly pockets: Pocket[] = [];
  /** So high is what stands on the roof, in units of the bus: the camera steps back for it. See `tricks-roof.ts`. */
  stack = 0;
  /** How much it is pressed from outside: conductors, a low bridge. */
  squash = 0;
  private readonly pose: BellyPose = { size: 1.5, strain: 0, state: 'idle', plate: '', door: { open: 1, heat: 0, glow: 0 }, mouths: [], vents: [] };
  private readonly mouths: (Mouth & { id: keyof typeof MOUTHS })[] = [];
  private frame!: CrowdFrame;
  private readonly bubbles: Bubble[] = [];
  private readonly holes: { x: number; y: number; r: number }[] = [];
  /** Where the belly has its openings now, less where the room has them. */
  private readonly drift = new Map<string, Spot>();
  private refill = 1;
  private full = 1;
  /** Cells that the core has let out already, and are still on their way to the door. */
  private late = 0;
  private aboard = 0;
  private ghost = 0;
  /** Those who are to be seen as they come out of the door. */
  private outs = 0;
  private stamp = 0;
  /** They wait with getting off. */
  private stay = false;
  /** Whoever is late gets off the bus. Else they only go through the window. */
  private off = false;

  constructor(private readonly rig: BusRig, private readonly crowd: Crowd) {}

  // ------------------------------------------------------------------------------------------------------------- begin and end

  /** Order its pictures. They are painted in every frame a little, by whoever runs the print shop. */
  prepare(): void {
    if (this.belly) return;
    this.belly = new BellyView({ bus: this.rig.bus });
    this.cells = new CrowdView();
    this.frame = { outline: this.belly.window, count: 0, door: 'left' };
    this.view.addChild(this.belly.back, this.cells.view, this.belly.front);
    this.rig.view.addChildAt(this.view, 1);
    this.rig.view.addChildAt(this.top, 2);
    this.view.visible = false;
    this.ghost = 0;
  }
  /** Pictures and shaders are on the graphics card. */
  get ready(): boolean {
    return this.ghost > 2;
  }
  /** Before it is needed, it is drawn as large as a grain of dust: that is when the graphics card reads the shaders. */
  warm(): void {
    if (this.on || !this.belly || this.ghost > 2 || printShop.jobs.length > 0) return;
    this.ghost++;
    this.view.visible = this.ghost < 3;
    this.view.scale.set(1e-4);
    if (this.ghost === 1) {
      this.pose.vents = [];
      this.belly.settle(this.pose);
      this.belly.update(this.pose, 0);
      this.cells!.settle(120);
      this.cells!.update({ ...this.frame, count: 120 }, 0);
    }
    if (this.ghost < 3) return;
    this.view.scale.set(1);
    this.belly.release();
  }

  /** Before the crowd is built: from now on those aboard are cells. */
  open(): void {
    this.prepare();
    this.take();
  }
  /** Be there at once: a loaded game. After `open`, and after the crowd. */
  settle(game: Game): void {
    this.k = this.crowd.body.k;
    this.age = 99;
    this.refill = this.full = 1;
    this.late = 0;
    this.aboard = this.inCells(game);
    this.tell(game, null, 0);
    this.belly!.settle(this.pose);
    this.cells!.settle(this.aboard);
    this.parcels?.reset(game);
    this.pull(0);
    this.follow();
  }

  /** The seams of the tin give way. `tin` = its outline, in units of the bus; `late` = how many are still in there for the eye, though the core has let them off. */
  split(game: Game, tin: ArrayLike<number>, late: number): void {
    this.prepare();
    this.take();
    this.crowd.turn();
    this.k = 1;
    this.age = 0;
    this.refill = this.full = 1;
    this.late = late;
    this.aboard = this.inCells(game) + late;
    this.tell(game, null, 0);
    this.belly!.split(tin, this.pose);
    this.cells!.settle(this.aboard);
    this.pull(0);
    this.follow();
  }

  private take(): void {
    const { rig, view, belly, cells, top, crowd } = this;
    this.on = true;
    crowd.soft = true;
    crowd.one = (i) => this.one(i);
    crowd.many = () => Math.max(0, this.cells!.countDrawn() - Math.round(this.late));
    this.outs = 0;
    this.stay = false;
    this.necks.length = this.pockets.length = 0;
    this.wave = -1;
    this.sight.left = 0;
    this.squash = 0;
    rig.soften({ street: (x, y, o) => this.street(x, y, o), inside: (x, y, o) => this.inside(x, y, o) });
    view.scale.set(1);
    view.visible = true;
    view.addChild(belly!.back, cells!.view, ...(this.parcels ? [this.parcels.view] : []), rig.crowdBox, belly!.front, this.over);
    top.addChild(rig.before);
  }

  /** Back to Act I: another game. */
  release(): void {
    if (!this.on) return;
    this.on = false;
    this.crowd.soft = false;
    this.crowd.one = () => null;
    this.k = 1;
    this.belly!.release();
    this.rig.soften(null);
    this.rig.bus.unit = 1;
    this.view.visible = false;
  }

  /** One of the many, in units of the room: how they look, where they are. */
  private one(i: number): { look: Look; x: number; y: number; r: number } | null {
    const n = Math.max(this.aboard, 1);
    if (!this.cells) return null;
    const id = Math.floor(((i * 0.618034 + 0.13) % 1) * n);
    const p = this.cells.place(id);
    const [x, y] = [p.x / this.k, p.y / this.k];
    return { look: this.cells.lookOf(id), x, y, r: (p.size * 0.5) / this.k };
  }

  // ------------------------------------------------------------------------------------------------------------------ measures

  /** Before the camera: people grow with the belly, but not in jumps. */
  grow(dt: number): void {
    if (!this.on) return;
    this.age += dt;
    this.k = approach(this.k, this.crowd.body.k, 0.3, dt);
    this.rig.bus.unit = 1 / this.k;
  }
  /** For the camera: length behind the joint, and height above the floor. */
  get long(): number {
    return this.belly!.body.m.w;
  }
  get tall(): number {
    return this.belly!.body.build.size * 585 - 150 + this.stack;
  }
  /** How much further to the rear the stop stands, in units of the bus. */
  get tail(): number {
    return Math.max(0, this.long - 700 + 160 * (this.k - 1));
  }
  /** Heads in the cells, as they are drawn. */
  get drawn(): number {
    return this.on ? this.aboard : 0;
  }
  get leaving(): number {
    return this.on && this.off ? Math.round(this.late) : 0;
  }

  /** From a place as the core names it (0 = cab … 1 = door, 0 = floor … 1 = roof) to units of the belly. */
  spot(x: number, y: number, o: Spot = { x: 0, y: 0 }): Spot {
    this.belly!.body.inside(x, 1 - y, o);
    return o;
  }
  /** From units of the belly to the room, with nothing of the rocking. */
  toRoom({ x, y }: Spot): Spot {
    return { x: x / this.k, y: y / this.k };
  }
  /** What the core would call this place of the room, or null: it is not in the belly. `slack` = so far outside is still inside, in belly heights. */
  place(x: number, y: number, slack = 0): Spot | null {
    const p = this.rig.toRoom(x - this.rig.x, y);
    const [bx, by] = [p.x * this.k, p.y * this.k];
    const { body } = this.belly!;
    const { m } = body;
    const a = { x: 0, y: 0 };
    const b = { x: 0, y: 0 };
    // `inside` bows with the height, so it takes a few looks.
    let u = Math.max(0.01, Math.min(0.99, -bx / m.w));
    let v = 0.5;
    for (let i = 0; i < 4; i++) {
      body.inside(u, 0, a);
      body.inside(u, 1, b);
      v = (by - a.y) / Math.max(1, b.y - a.y);
      body.inside(u, Math.max(0, Math.min(1, v)), a);
      u = Math.max(0.01, Math.min(0.99, u + (a.x - bx) / m.w));
    }
    body.inside(u, Math.max(0, Math.min(1, v)), a);
    const off = Math.hypot(a.x - bx, a.y - by) / m.h;
    if (off > 0.03 + slack) return null;
    return { x: u, y: Math.max(0.01, Math.min(0.99, 1 - v)) };
  }

  /** Where the belly has taken a place of the room. */
  private inside(x: number, y: number, o: Spot): void {
    let [dx, dy, all] = [0, 0, 0];
    for (const p of this.crowd.world.container!.openings) {
      const d = this.drift.get(p.id);
      if (!d) continue;
      const w = 1 / ((x - p.cx) ** 2 + (y - p.cy) ** 2 + 2500);
      dx += d.x * w;
      dy += d.y * w;
      all += w;
    }
    o.x = x + (all > 0 ? dx / all : 0);
    o.y = y + (all > 0 ? dy / all : 0);
  }
  private street(x: number, y: number, o: Spot): void {
    this.inside(x, y, o);
    this.rig.toView(o.x, o.y, o);
    o.x += this.rig.x;
  }

  // ------------------------------------------------------------------------------------------------------------------ shoves

  /** Somebody goes in there with a speed, in units of the room: a wave through skin and people. */
  shove(id: string, power: number): void {
    const o = this.crowd.opening(id);
    const d = this.drift.get(id);
    if (!o || !d || !this.belly || !this.on) return;
    const { k } = this;
    const [x, y] = [(o.cx + d.x) * k, (o.cy + d.y) * k];
    const g = this.belly.scale;
    this.belly.shove(x, y, -o.nx * 1500 * g * power, -o.ny * 1500 * g * power, 130 * g);
    this.cells!.impulse(x, y, -o.nx * 1350 * power, -o.ny * 1350 * power, 115 * g);
  }
  /** Something in there has gone off, at a place as the core names it: a wave through skin and people, upwards. */
  jolt(u: number, v: number, power: number): void {
    if (!this.belly || !this.on) return;
    const p = this.spot(u, v);
    const g = this.belly.scale;
    this.cells!.impulse(p.x, p.y, 0, -1500 * power, 270 * g);
    this.belly.shove(p.x, p.y, 0, -900 * power * g, 330 * g);
  }
  /** Room, all of a sudden: it lets go of its breath, sinks, and comes back up a little. */
  sigh(k: number): void {
    if (this.on) this.relief.kick(9 * k);
  }
  /** 0 = as full as it is … 1 = all out of breath. */
  private readonly relief = new Spring(0, { freq: 0.62, damping: 0.42 });
  /** Units of the belly to the screen: whoever owns the camera says how. */
  see: (p: Spot) => Spot = (p) => p;
  /** And to the lane. */
  lane: (p: Spot) => Spot = (p) => p;
  /** A parcel has torn on the street, at this place of the lane. */
  onTear: (at: Spot) => void = () => {};
  /** Whoever is nearest to this place of the belly. */
  someone(x: number, y: number): { id: number; x: number; y: number; r: number } | null {
    if (!this.on || this.aboard < 1) return null;
    let best: { id: number; x: number; y: number; r: number } | null = null;
    let least = Infinity;
    const step = Math.max(1, Math.floor(this.aboard / 700));
    for (let id = 0; id < this.aboard; id += step) {
      const p = this.cells!.place(id);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < least) [least, best] = [d, { id, x: p.x, y: p.y, r: p.size / 2 }];
    }
    return best;
  }
  look(x: number, y: number, seconds: number): void {
    Object.assign(this.sight, { x, y, left: seconds });
  }
  news(): BellyNews[] {
    return this.on ? this.belly!.takeNews() : [];
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  private inCells(game: Game): number {
    // Whoever is in a parcel or in the small bus is aboard, too, but nobody sees them stand there.
    const decks = game.inside?.buses ?? [];
    let n = decks.length > 0 && !game.city ? decks[0]!.loose : game.live().people;
    for (const p of this.crowd.people.values()) if (p.role === 'aboard') n -= p.heads;
    return Math.max(0, n);
  }

  /** What the core says, in the words of the belly. */
  private tell(game: Game, w: Weather | null, dt: number): void {
    const { pose, crowd, necks } = this;
    const { bus, breath } = game;
    const { fill, openings } = game.live();
    const air = game.belly;
    // The bus of Act IV holds: it only spits.
    const burst = bus.phase === 'burst' && !game.city;
    const board = bus.phase === 'board';
    pose.size = crowd.body.size;
    pose.strain = w ? w.strain : board ? Math.min(1, game.strain()) : 0.15;
    pose.state = burst ? 'burst' : bus.phase === 'ride' || bus.phase === 'pull' || bus.phase === 'change' ? 'driving' : 'idle';
    pose.since = burst ? bus.since : undefined;
    pose.patches = bus.patches;
    // Down on the plank; and as they climb in again it fills like a balloon.
    if (burst) this.refill = 0;
    else this.refill = Math.min(1, this.refill + dt / REFILL);
    const least = game.inside ? 0.55 : 0.62;
    const want = least + (1 - least) * Math.min(1, (fill + (air?.air ?? 0)) / 0.8);
    this.full = dt > 0 ? approach(this.full, bus.phase === 'change' ? 1 : want, 0.16, dt) : want;
    this.relief.step(dt);
    pose.fill = this.refill * this.full * (1 - this.squash) * (1 - 0.17 * Math.max(-0.3, Math.min(1.1, this.relief.value)));
    pose.breath = breath.air * (board ? 0.4 + 0.6 * Math.min(1, fill * 1.4) : 0.3);
    pose.ax = w ? Math.max(-1700, Math.min(1300, 900 * w.push)) : 0;
    pose.plate = w?.plate ?? '';
    pose.distance = w?.distance ?? 0;
    pose.lookAt = w ? { x: w.pointer.x * this.k, y: w.pointer.y * this.k } : null;
    const shell = crowd.world.container!;
    const glow = w?.glow ?? 0;
    pose.door!.open = shell.opening('door')?.open ?? 1;
    pose.door!.heat = Math.min(1, (bus.sore['door'] ?? 0) * 0.9);
    pose.door!.glow = glow;

    // The other ways in.
    const { mouths } = this;
    mouths.length = 0;
    for (const id of openings) {
      if (!(id in MOUTHS)) continue;
      const m = id as keyof typeof MOUTHS;
      mouths.push({ id: m, at: 0, half: MOUTHS[m].half * this.k, open: shell.opening(id)?.open ?? 0, heat: Math.min(1, (bus.sore[id] ?? 0) * 0.9), glow: glow * 0.6 });
    }
    pose.mouths = mouths;

    // The necks go to their places by themselves, and open for what is coming.
    const vents = air?.vents ?? [];
    necks.length = Math.min(necks.length, vents.length);
    vents.forEach((x, v) => {
      const n = (necks[v] ??= { x, open: 0, blow: 0, call: 0 });
      n.x = dt > 0 ? approach(n.x, x, 0.045, dt) : x;
      let blow = 0;
      for (const l of air!.leaving) if (l.vent === v) blow = Math.max(blow, Math.min(1, 0.45 + 2.2 * l.r) * Math.min(1, (1 - l.done) * 5) * (0.25 + 0.75 * (this.flow.get(v) ?? 1)));
      let near = 0;
      for (const p of air!.pockets) near = Math.max(near, 1 - Math.hypot((p.x - x) * 1.5, 1 - p.y - p.r) / 0.42);
      n.blow = dt > 0 ? approach(n.blow, blow, blow > n.blow ? 0.012 : 0.05, dt) : blow;
      n.open = dt > 0 ? approach(n.open, blow > 0 ? 1 : board && near > 0 ? 0.25 + 0.5 * near : 0.14, 0.05, dt) : 0.14;
      n.call = Math.max(0, near) * (board ? 1 : 0);
    });
    pose.vents = necks;
  }

  /** Once a frame, after the crowd has moved and before the rig draws whoever stands at the door. */
  update(dt: number, game: Game, w: Weather): void {
    const { belly, cells, crowd, pose, frame, k } = this;
    if (!belly || !cells) return;
    const { bus } = game;
    this.tell(game, w, dt);
    // How many: whoever has a body is not in the cells, and those who get off do so one after the other.
    const goal = this.inCells(game);
    const fewer = goal < this.aboard - this.late - 0.5;
    const torn = bus.phase === 'burst' && !game.city;
    if (torn) this.late = 0;
    else if (bus.phase === 'change') {
      // Between two acts there is something to be seen: nobody gets off before that.
      if (fewer) [this.late, this.stay, this.off] = [this.aboard - goal, true, true];
    } else {
      if (fewer || this.stay) {
        this.stay = false;
        this.off = bus.phase !== 'board';
        this.late = this.aboard - goal;
        this.outs = bus.phase === 'arrive' ? Math.min(30, 4 + this.late * 0.4) : 0;
      }
      if (this.outs > 0 && this.late > 0) {
        const n = Math.min(this.outs, Math.ceil((30 * dt) / OUT));
        crowd.leave(n, game.state.time);
        this.outs -= n;
      }
      this.late = this.late > 0 ? Math.max(0, this.late - Math.max(4, this.late * 3, this.aboard / 1.6) * (dt / OUT)) : 0;
    }
    this.aboard = torn ? 0 : goal + Math.round(this.late);

    // The hand in the dough: where the core says it is.
    const { body } = belly;
    const { m } = body;
    const palm = game.belly?.hand ?? null;
    let press: BellyPose['press'] = null;
    if (palm) {
      const p = this.spot(palm.x, palm.y);
      press = { x: p.x, y: p.y, r: Math.max(88 * m.g, 0.5 * game.belly!.reach * m.h), force: 0.3 + 0.7 * palm.press };
    }
    pose.press = press;
    for (const n of this.mouths) n.at = mouthAt(n.id, body);
    belly.update(pose, dt);

    // Air. A pocket on its way out is drawn towards the neck that it leaves by.
    this.air(game, dt);
    const { bubbles, holes } = this;
    bubbles.length = 0;
    for (const p of this.pockets) if (p.r > 2) bubbles.push({ x: p.x, y: p.y, r: p.r, seed: p.id % 97 });
    cells.bubbles = bubbles;
    holes.length = 0;
    const o = { x: 0, y: 0 };
    for (const p of crowd.people.values()) {
      const b = p.bean;
      if (holes.length >= HOLES || b.layer !== INSIDE || p.role === 'loose') continue;
      this.inside(b.x, b.y, o);
      holes.push({ x: o.x * k, y: o.y * k, r: b.a * k * 1.04 });
    }
    if (game.inside && !this.parcels && this.prints) {
      this.parcels = new Parcels(this, this.prints);
      this.parcels.onLand = (x, y, size) => {
        const k = Math.min(1, size / (300 * m.g));
        cells.impulse(x, y - size * 0.4, 0, -900 * k, size);
        belly.shove(x, y, 0, 500 * k * m.g, size);
        this.rig.sag.kick(150 * k);
      };
      this.parcels.onTear = (x, y) => this.onTear(this.lane({ x, y }));
      this.view.addChildAt(this.parcels.view, this.view.getChildIndex(cells.view) + 1);
    }
    this.parcels?.update(dt, game);
    if (this.parcels) holes.push(...this.parcels.holes);
    cells.hole(holes);
    crowd.cell = Math.sqrt((m.w * m.h * 0.78) / Math.max(20, this.aboard)) / k;
    const { sight } = this;
    sight.left -= dt;
    if (this.wave >= 0 && (this.wave += dt / 1.1) > 1.15) this.wave = -1;
    Object.assign(frame, {
      count: this.aboard, breath: pose.breath, strain: pose.strain, ax: pose.ax, knead: press && { x: press.x, y: press.y, r: press.r, pull: press.force },
      lookAt: sight.left > 0 ? sight : bus.hand && pose.strain > 0.25 ? belly.door : null, look: sight.left > 0 ? Math.min(1, sight.left * 2) : 0.7,
      wave: this.wave >= 0 ? { at: this.wave, high: 0.9 } : null,
    });
    const gone = torn && bus.since < FLIGHT + 1;
    if (this.aboard === 0) cells.settle(0);
    cells.update(frame, gone ? 0 : dt);
    cells.view.scale.set(1 / k);
    this.parcels?.view.scale.set(1 / k);
    belly.back.scale.set(1 / k);
    belly.front.scale.set(1 / k);
    this.pull(dt);
  }

  private air(game: Game, dt: number): void {
    const { belly, pockets } = this;
    const list = game.belly;
    this.stamp++;
    if (!list || !belly) return void (pockets.length = 0);
    const { m, necks } = belly.body;
    const at = { x: 0, y: 0 };
    const mine = (id: number): Pocket => {
      let p = pockets.find((q) => q.id === id);
      if (!p) pockets.push((p = { id, x: 0, y: 0, r: 0, seen: 0 }));
      p.seen = this.stamp;
      return p;
    };
    // Belly heights are those of a belly that is full: in a slack one air takes less of the picture, too.
    const high = m.h * Math.min(1, belly.body.build.fill);
    for (const q of list.pockets) {
      const p = mine(q.id);
      this.spot(q.x, q.y, at);
      p.r = dt > 0 ? approach(p.r, q.r * high, 0.07, dt) : q.r * high;
      p.x = at.x;
      p.y = at.y;
    }
    for (const q of list.leaving) {
      const p = mine(q.id);
      this.spot(q.x, q.y, at);
      const to = { x: 0, y: 0 };
      if (q.vent !== null) belly.body.at(necks[q.vent]! * 288, -40 * m.g - q.r * high * 0.6, to);
      else Object.assign(to, { x: belly.door.x + 60 * m.g, y: belly.door.y });
      const u = Math.min(1, q.done * 1.8);
      p.r = q.r * high * (1 + 0.05 * Math.sin(q.done * 60));
      p.x = at.x + (to.x - at.x) * u;
      p.y = at.y + (to.y - at.y) * u;
    }
    for (let i = pockets.length - 1; i >= 0; i--) if (pockets[i]!.seen !== this.stamp) pockets.splice(i, 1);
  }

  /** Where the openings are now. */
  private pull(dt: number): void {
    const { belly, crowd, drift, k } = this;
    const { body, door } = belly!;
    const p = { x: 0, y: 0 };
    const limp = body.build.fill < 0.35;
    for (const o of crowd.world.container!.openings) {
      if (o.id === 'door') Object.assign(p, { x: door.x, y: door.y });
      else if (o.id in MOUTHS) body.at(mouthAt(o.id as keyof typeof MOUTHS, body), 0, p);
      else continue;
      let d = drift.get(o.id);
      if (!d) drift.set(o.id, (d = { x: 0, y: 0 }));
      const [x, y] = limp ? [0, 0] : [p.x / k - o.cx, p.y / k - o.cy];
      // While the belly lies flat the door is where it will be again.
      const u = limp || dt <= 0 ? 1 : 1 - Math.pow(2, -dt / 0.012);
      d.x += (x - d.x) * u;
      d.y += (y - d.y) * u;
    }
  }

  /** After the rig has moved its springs. */
  follow(): void {
    if (!this.on) return;
    const { rig, view, top } = this;
    const { x, y } = rig.pivotAt;
    view.pivot.set(x, y);
    view.position.set(x + rig.sway.value + rig.x, y + rig.sag.value);
    view.rotation = rig.tilt.value;
    top.x = rig.x;
  }

  state(): Record<string, unknown> {
    const { belly } = this;
    if (!this.on || !belly) return { on: false, ready: this.ready };
    return {
      on: true, k: Math.round(this.k * 1000) / 1000, size: Math.round(belly.body.build.size * 100) / 100, fill: Math.round(belly.body.build.fill * 100) / 100, parcels: this.parcels?.state() ?? null, cells: this.cells!.countDrawn(), aboard: this.aboard, late: Math.round(this.late),
      pockets: this.pockets.map((p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y), r: Math.round(p.r) })), door: { x: Math.round(belly.door.x), y: Math.round(belly.door.y) }, drift: Object.fromEntries([...this.drift].map(([id, d]) => [id, [Math.round(d.x), Math.round(d.y)]])),
    };
  }
}
