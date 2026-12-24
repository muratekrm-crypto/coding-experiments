import { Container } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { approach, Spring } from '../engine/spring.ts';
import { printShop } from './ink.ts';
import { DiveWindow, InteriorView, plush, pocket, SpeckView } from './interior/index.ts';
import { GateView, printsOf } from './dive/gate.ts';
import { after, backOff, beyond, type Move, type Place, type Sight, sight, STILL, undo } from './dive/lens.ts';
import { gripOf, Way, type WayNews } from './dive/way.ts';

export type { Place } from './dive/lens.ts';
export { SECONDS, type WayNews } from './dive/way.ts';

/** Camera of a world: what the middle of the picture looks at, and the zoom. As `SceneView.camera` and `InteriorView.camera`. */
export interface Aim {
  x: number;
  y: number;
  zoom: number;
}

/** What a world behind a window has to be able to do. `InteriorView` and `SpeckView` are such rooms. */
export interface Room {
  readonly view: Container;
  readonly ready: boolean;
  work(ms?: number): boolean;
  destroy(): void;
  cost(): { draws: number; textureMB: number };
}

/** How a bus is that has a window: level 0 = the one in the street. */
export interface BusState {
  strain: number;
  /** -1 = everybody has breathed out … 1 = in. */
  breath?: number;
  scream?: boolean;
}

export interface DiveState {
  /**
   * `windows[level]`: where the bus of that level has its window, as a place in the picture that its own world shows (`stage.toScreen` of that
   * level); null = it has none, or it has just burst.
   */
  windows: readonly (Place | null | undefined)[];
  /** By level, too. */
  buses: readonly (BusState | undefined)[];
  /** What nobody who pushes in at the window may cover: numbers, plates. On the screen. */
  keep?: readonly { x: number; y: number; width: number; height: number }[];
  pointer?: { x: number; y: number } | null;
}

/** Levels: 0 the street, 1 plush, 2 pocket, 3 the speck: a last look, no more. */
export const DEEPEST = 3;
/** From here on somebody can see into a window: units of the screen from edge to edge. */
const TINY = 26;
const CLEAR = 72;
/** The rubber stays this far outside of the picture when all is well, comes in so far when the bus around screams, and moves with its lungs. */
const RIM = { calm: -9, tight: 84, breath: 7 } as const;
/** One notch of a wheel is one window. A touch pad gets there in small steps. */
const NOTCH = 0.8;
const NOTHING: readonly never[] = [];

/**
 * Through the window and out again. One camera that glides over all levels, and everything on the screen follows from where it is:
 * `way.ts` moves it, `lens.ts` says what stands where, `gate.ts` draws the windows. Nothing is ever swapped, faded or cut.
 *
 *   const dive = new Dive(app);
 *   app.scene.addChild(dive.view);
 *   dive.world(0).addChild(street.view);
 *   dive.stock(inside?.deepest ?? 0);                          // in every frame; builds rooms ahead, and gives them back
 *   const plush = dive.room(1);                                // InteriorView, once it is there: put bus and queue in its `actors`
 *
 * In every frame, in this order:
 *
 *   dive.paint(3);                                             // a few ms for rooms that are still being painted
 *   dive.step(dt);
 *   Object.assign(street.camera, camera.now);
 *   dive.bend(0, street.camera);                               // after a world has been aimed and before it is updated, for every level
 *   if (dive.sees(0)) street.update(dt, …);                    // what cannot be seen need not be drawn. The same for rooms and what is in them
 *   dive.lay(dt, { windows, buses, pointer });                 // last: now it is known where the windows are
 *
 * What the player wants, `wheel`, `toggle` and `tap` tell as a level or null. Ask the core, and move when it says so:
 *
 *   const to = dive.wheel(delta);
 *   if (to !== null && game.do({ type: 'dive', to }) !== null) dive.bump();
 *   on('dived', (e) => dive.go(e.to, e.seconds));              // at any time, also halfway: it turns round. seconds = 0: thrown out
 *   on('shaken', (e) => dive.hiccup(e.level + 1));             // a small bus has burst; e.level = the one around it
 *
 * The glove goes where `hand(x, y)` says and stays in `app.hud`, above all this, and so does the rest of the HUD: nothing of it flies along.
 * With strain around, passengers push in at both upper corners, at the left side above the queue and at the lower right: keep numbers clear of them.
 *
 * `takeNews()` says when glass slides, the rubber grips and lets go. `deep` (0 … 3) is for the muffle of the sound.
 */
export class Dive {
  readonly view = new Container({ label: 'dive' });
  /** The camera itself: where it is in every window, and where it wants to be. */
  readonly way = new Way(DEEPEST);
  /** How deep one may go; the window to the next level after that is only there to look through. */
  deepest = 0;
  /** Now is a moment for work that holds up the picture: a room is begun, or goes to the graphics card. What is painted in small steps goes on at any time. */
  heavy = true;
  /** Is the curtain of the first window drawn aside? 0 = there is nothing to see yet. */
  readonly curtain = new Spring(1, { freq: 1.5, damping: 0.7 });
  /** Draw everything everywhere, also what nobody can see: only to prove that it makes no difference. */
  lavish = false;

  private readonly worlds: Container[] = [];
  private readonly groups: Container[] = [];
  private readonly gates: (GateView | null)[] = [];
  private readonly rooms: (Room | null)[] = [null, null, null, null];
  private readonly warmth: number[] = [0, 0, 0, 0];
  /** What each of them has ordered in the print shop. */
  private readonly orders: (typeof printShop.jobs)[] = [[], [], [], []];
  private window: DiveWindow | null = null;
  private readonly places: (Place | null)[] = [];
  /** 0 = there is no window yet … 1. */
  private readonly sewn: Spring[] = [];
  private readonly seen: (0 | 1 | 2)[] = [2, 0, 0, 0];
  private readonly moves: Move[] = [STILL, STILL, STILL, STILL];
  private readonly zooms: number[] = [1, 1, 1, 1];
  private readonly press: Spring[] = [];
  /** The picture itself is squeezed: > 0 tall, < 0 wide. In hundredths. */
  private readonly squash = new Spring(0, { freq: 3.6, damping: 0.32 });
  private readonly jolt = new Spring(0, { freq: 5, damping: 0.3 });
  private readonly glove = { t: 1, x: 960, y: 540, down: true };
  private wheeled = 0;
  private idle = 9;
  private since = 9;
  private from = 0;
  private hovering = false;

  constructor(private readonly app: GameApp, private readonly opts: { detail?: number; seed?: number } = {}) {
    for (let level = 0; level <= DEEPEST; level++) {
      this.worlds.push(new Container({ label: `world ${level}` }));
      this.groups.push(new Container({ label: `level ${level}` }));
      this.gates.push(null);
      this.places.push(null);
      this.sewn.push(new Spring(0, { freq: 2.6, damping: 0.4 }));
      this.press.push(new Spring(0, { freq: 1.7, damping: 0.4 }));
    }
    for (let level = DEEPEST; level >= 0; level--) this.groups[level]!.addChild(this.worlds[level]!, ...(level < DEEPEST ? [this.groups[level + 1]!] : []));
    this.view.addChild(this.groups[0]!);
    this.view.pivot.set(960, 540);
    this.way.open = (level) => this.ready(level);
  }

  // ------------------------------------------------------------------------------------------------------------- rooms and memory

  /** Put the picture of a level in here. Those of the rooms are in it already. */
  world(level: number): Container {
    return this.worlds[level]!;
  }
  room(level: 1 | 2): InteriorView | null;
  room(level: 3): SpeckView | null;
  room(level: number): Room | null;
  room(level: number): Room | null {
    return this.rooms[level] ?? null;
  }
  ready(level: number): boolean {
    return !!this.window?.ready && !!this.rooms[level]?.ready && this.warmth[level]! >= WARM;
  }
  /**
   * A game is loaded that has been down there. `order` begins with all rooms down to this level at once; what is on the list of the print shop
   * then is painted by whoever loads, or by `rush`, which does not come back before all of it is there.
   */
  order(level: number): void {
    this.window ??= new DiveWindow(this.app, { patient: true, detail: this.opts.detail });
    for (const l of this.down(level)) if (!this.rooms[l]) this.furnish(l);
  }
  rush(level: number): void {
    this.order(level);
    const never = 1e9;
    while (!this.window!.ready) this.window!.work(never);
    for (const l of this.down(level)) {
      while (!this.rooms[l]!.ready) this.rooms[l]!.work(never);
      this.warmth[l] = Math.max(WARM, this.warmth[l]!);
    }
  }
  private down(level: number): readonly number[] {
    return [1, 2, 3].slice(0, level >= 2 ? 3 : level);
  }
  /**
   * Tell in every frame how deep one can go now (0 = there is no way in yet; 1 some time before there is one). Orders what is missing, one
   * room after the other, and gives back what is no longer needed. The last little look, level 3, comes with level 2 and stays: it is small, and
   * to paint it anew on every dive would be felt.
   */
  stock(deepest: number): void {
    this.deepest = Math.min(2, deepest);
    const here = Math.max(this.way.to, Math.ceil(this.way.deep - 0.01));
    const want = (level: number): boolean => level <= this.deepest || (level === 3 && this.deepest === 2) || level <= here;
    for (let level = DEEPEST; level > 0; level--) if (this.rooms[level] && !want(level) && this.seen[level] === 0) this.empty(level);
    if ((deepest <= 0 && here === 0) || this.busy || (!this.heavy && !this.waits)) return;
    if (!this.window) {
      this.window = new DiveWindow(this.app, { patient: true, detail: this.opts.detail });
      return;
    }
    for (let level = 1; level <= DEEPEST; level++) {
      if (!want(level)) continue;
      if (!this.rooms[level]) {
        // One at a time: a room that is begun is finished before the next one is ordered.
        this.furnish(level);
        return;
      }
      if (!this.rooms[level]!.ready) return;
    }
  }
  private furnish(level: number): void {
    const o = { patient: true, seed: (this.opts.seed ?? 5) + level, detail: this.opts.detail };
    const before = printShop.jobs.length;
    const room = (this.rooms[level] = level === 1 ? new InteriorView(this.app, plush, o) : level === 2 ? new InteriorView(this.app, pocket, o) : new SpeckView(this.app, o));
    this.orders[level] = printShop.jobs.slice(before);
    this.worlds[level]!.addChild(room.view);
    this.warmth[level] = 0;
  }
  /** Somebody stands before a closed curtain. */
  private get waits(): boolean {
    return this.way.to > 0 && !this.ready(this.way.to);
  }
  /** In flight nothing is painted for later: the flight needs the time itself. Unless it is what one is flying to. */
  private get busy(): boolean {
    return this.flying && this.ready(this.way.to || 1);
  }
  /** Paint ahead for about so many milliseconds. It takes more while somebody waits before a closed curtain. True = all there. */
  paint(ms = 3): boolean {
    const { window } = this;
    if (!window) return true;
    if (this.busy) return false;
    const { waits } = this;
    const time = waits ? ms * 3 : ms;
    // What is painted has to go to the graphics card, all at once.
    if (printShop.jobs.length === 0 && !this.heavy && !waits) return false;
    if (!window.ready) {
      window.work(time);
      return false;
    }
    for (let level = 1; level <= DEEPEST; level++) {
      const room = this.rooms[level];
      if (!room) continue;
      if (!room.ready) {
        room.work(time);
        return false;
      }
      if (this.warmth[level]! < WARM) {
        this.warmth[level]!++;
        return false;
      }
    }
    return true;
  }
  private empty(level: number): void {
    const room = this.rooms[level]!;
    // Its orders that are still in the shop would paint on a canvas that nobody will see. Those of others stay.
    if (!room.ready) {
      const mine = new Set(this.orders[level]);
      printShop.jobs.splice(0, Infinity, ...printShop.jobs.filter((job) => !mine.has(job)));
    }
    this.orders[level] = [];
    room.destroy();
    this.rooms[level] = null;
    this.warmth[level] = 0;
  }

  // ------------------------------------------------------------------------------------------------------------- what the player wants

  /** A wheel: `delta` as `input` tells it, 1 = one notch down = out. The level one wants to go to, or null. */
  wheel(delta: number): number | null {
    const k = -delta;
    if (k * this.wheeled < 0) this.wheeled = 0;
    this.wheeled += k;
    this.idle = 0;
    if (Math.abs(this.wheeled) < NOTCH) {
      if (this.settled) this.way.lean(k * 1.1);
      return null;
    }
    const down = k > 0;
    this.wheeled = 0;
    // One turn of the wheel is many notches. Whoever flies already goes on; only the other way counts at once.
    if (this.flying && this.way.to > this.from === down) return null;
    return this.want(this.way.to + (down ? 1 : -1));
  }
  /** Tab: one deeper, and from the deepest place out into the street; in flight: back again. */
  toggle(back = false): number | null {
    const { to } = this.way;
    if (this.flying) return this.want(this.from);
    return this.want(back ? to - 1 : to < this.deepest ? to + 1 : 0);
  }
  /** What a click here would do: the level behind the window, or, on the rubber, the one we came from. Null = nothing of ours. */
  tap(x: number, y: number): number | null {
    const { to } = this.way;
    if (this.flying) return null;
    const p = this.places[to];
    if (p && this.gates[to + 1] && this.sewn[to + 1]!.value > 0.5 && beyond(x - p.x, y - p.y, 300 * p.size, 190 * p.size, 92 * p.size) < 46 * p.size + 10) return to + 1;
    const box = this.app.visible;
    if (to > 0 && beyond(x - box.x - box.width / 2, y - box.y - box.height / 2, box.width / 2 - this.inset(to), box.height / 2 - this.inset(to), 210) > 0) return to - 1;
    return null;
  }
  private want(to: number): number | null {
    if (to >= 0 && to <= this.deepest && to !== this.way.to) return to;
    this.way.lean(to > this.way.to ? 1.5 : -1);
    return null;
  }
  /** The core has said no: one bumps against the glass. */
  bump(way: 'in' | 'out' = 'in'): void {
    this.way.lean(way === 'in' ? 1.9 : -1.2);
    this.squash.kick(way === 'in' ? 16 : -16);
  }

  /** Off we go, from wherever we are. `seconds` as in the event `dived`; 0 = thrown out by a burst. */
  go(to: number, seconds?: number): void {
    this.from = this.way.to;
    this.since = 0;
    this.idle = 9;
    this.wheeled = 0;
    const down = to > this.way.deep;
    Object.assign(this.glove, { t: 0, down });
    this.way.go(to, seconds);
    this.wake(Math.min(this.from, to));
    this.squash.kick(down ? -14 : 14);
  }
  /** Be there at once: a new or a loaded game. */
  set(to: number): void {
    this.way.set(to);
    this.from = to;
    this.since = 9;
    this.glove.t = 1;
    this.squash.snap(0);
    this.jolt.snap(0);
  }

  // ------------------------------------------------------------------------------------------------------------- what happens elsewhere

  /** The bus of this level has been shaken (`burst`, a hard shove, a pothole), 0..1: whoever is inside of it feels it in the rubber round their neck. */
  shock(level: number, k = 0.5): void {
    this.gates[level + 1]?.shock(k);
    this.wake(level);
    if (this.way.deep > level + 0.5) {
      this.jolt.kick(-26 * k);
      this.squash.kick(20 * k);
    }
  }
  /** The bus behind the window to `level` has burst: the window hiccups. Tell the belly, too: `cells.impulse` and `belly.shove` at its place. */
  hiccup(level: number, k = 0.7): void {
    if (this.way.deep < level - 0.5) this.gates[level]?.hiccup(k);
  }
  /** These will be in the picture in this very frame. */
  private wake(from: number): void {
    for (let level = from; level <= this.way.to; level++) if (level === 0 || this.ready(level)) this.seen[level] = Math.max(1, this.seen[level]!) as 1 | 2;
  }
  /** What has happened since the last call: glass, grip, pop, home. */
  takeNews(): WayNews[] {
    return this.way.news.splice(0);
  }

  // ------------------------------------------------------------------------------------------------------------- where we are

  /** 0 = in the street, 1 = in the belly …, and everything in between. */
  get deep(): number {
    return this.way.deep;
  }
  /** On the way, and one has not arrived yet. */
  get flying(): boolean {
    const { to } = this.way;
    return this.since < 3 && Math.abs(this.way.deep - to) > 0.09;
  }
  /** Arrived, and nothing swings any more that a hand would feel. */
  get settled(): boolean {
    return !this.flying && Math.abs(this.way.deep - this.way.to) < 0.02;
  }
  /** 0 = nothing of this world is in the picture: do not update it. 1 = a small part, every other frame will do. 2 = it is the picture. */
  sees(level: number): 0 | 1 | 2 {
    return this.seen[level]!;
  }
  /** From the picture of a world, as seen from home, to the screen as it is now. */
  toScreen(level: number, x: number, y: number): { x: number; y: number } {
    const m = this.moves[level]!;
    return { x: m.k * x + m.x, y: m.k * y + m.y };
  }
  /** And how large things of that world are now. */
  scale(level: number): number {
    return this.moves[level]!.k;
  }
  /**
   * Where the player's glove is, for a pointer at (x, y), and its scale. On the way in it goes first, through the window, and comes back
   * with the street in there; on the way out it stays and pushes against the rubber.
   */
  hand(x: number, y: number): { x: number; y: number; scale: number } {
    const { glove, way } = this;
    const u = Math.min(1, glove.t / 0.13);
    const e = u * u * (3 - 2 * u);
    if (!glove.down) return { x, y, scale: 1 + 0.3 * e * Math.max(0, Math.min(1, way.gate(way.to + 1)?.at ?? 0)) };
    const m = this.moves[way.to]!;
    if (glove.t > 3 || (m.k > 0.995 && m.k < 1.005)) return { x, y, scale: 1 };
    return { x: x + (m.k * x + m.x - x) * e, y: y + (m.k * y + m.y - y) * e, scale: 1 + (Math.max(0.16, m.k) - 1) * e };
  }

  // ------------------------------------------------------------------------------------------------------------- every frame

  step(dt: number): void {
    this.idle += dt;
    this.since += dt;
    this.glove.t += dt;
    if (this.idle > 0.22) this.wheeled = approach(this.wheeled, 0, 0.08, dt);
    const { news } = this.way;
    const before = news.length;
    this.way.step(dt);
    for (const n of news.slice(before)) {
      if (n.what !== 'pop') continue;
      this.gates[n.level]?.pop(n.way === 'in' ? 1 : -1);
      this.squash.kick(n.way === 'in' ? -62 : -34);
    }
    this.squash.step(dt);
    this.jolt.step(dt);
    this.curtain.step(dt);
    for (const s of this.sewn) s.step(dt);
    for (const s of this.press) s.step(dt);
    // The worlds are aimed before anybody knows where the windows are in this frame; how much they have to give back hardly hangs on that.
    for (let level = 1; level <= DEEPEST; level++) this.zooms[level] = this.look(level)?.zoom ?? 1;
  }
  private look(level: number, breath = 0): Sight | null {
    const p = this.places[level - 1];
    const size = p ? p.size * Math.max(0, this.sewn[level]!.value) : 0;
    return p && this.gates[level] && size > 0.004 ? sight(this.way.gate(level).at, { ...p, size }, this.app.visible, this.inset(level) + RIM.breath * (breath - 0.5)) : null;
  }

  /** A world behind a window shows a little more than fits, and one that we leave swings back too far: a small correction for its own camera. */
  bend(level: number, aim: Aim): void {
    aim.zoom *= this.zooms[level]!;
    const next = this.way.gates[level];
    if (next && next.at < 0) {
      const p = this.places[level];
      const k = backOff(next.at);
      const [dx, dy] = p ? [p.x - 960, p.y - 540] : [0, 0];
      aim.x += (dx / aim.zoom) * (1 - 1 / k);
      aim.y += (dy / aim.zoom) * (1 - 1 / k);
      aim.zoom *= k;
    }
  }

  private inset(level: number): number {
    const p = this.press[level]!.value;
    return RIM.calm + RIM.tight * Math.max(0, p) ** 1.6 + Math.min(0, p) * 40;
  }

  lay(dt: number, state: DiveState): void {
    const { app, way, worlds, groups, gates, moves, zooms, seen, lavish } = this;
    const box = app.visible;
    const [midX, midY] = [box.x + box.width / 2, box.y + box.height / 2];
    if (this.window?.ready) for (let level = 1; level <= DEEPEST; level++) if (!gates[level] && this.rooms[level]) this.hang(level);

    // Where each window is, and how its bus is. A window that is new is sewn in; one whose bus has burst goes with it.
    const sights: (Sight | null)[] = [null];
    const worries = [0];
    let worst = 0;
    for (let level = 1; level <= DEEPEST; level++) {
      const bus = state.buses[level - 1];
      worst = Math.max(worst, bus ? (bus.scream ? 1.12 : bus.strain) : 0);
      worries.push(worst);
      this.press[level]!.target = Math.max(0, (worst - 0.4) / 0.6);
      const at = way.gate(level).at;
      const now = state.windows[level - 1];
      const sewn = this.sewn[level]!;
      if (now) this.places[level - 1] = now;
      sewn.target = now ? 1 : 0;
      if (at > 0.3 || dt === 0) sewn.snap(sewn.target = now || at > 0.3 ? 1 : 0);
      const q = this.look(level, (bus?.breath ?? -1) * 0.5 + 0.5);
      if (q) {
        // With the zoom that its camera has been given already.
        const k = (q.inside.k * q.zoom) / zooms[level]!;
        const f = k / q.inside.k;
        q.inside = { k, x: q.x + (q.inside.x - q.x) * f, y: q.y + (q.inside.y - q.y) * f };
      }
      sights.push(q);
    }

    // Level by level, from the deepest: how what lies further out has to make way for it.
    const base: Move[] = [STILL];
    for (let level = 1; level <= DEEPEST; level++) base.push(sights[level] ? after(base[level - 1]!, sights[level]!.inside) : base[level - 1]!);
    let push = STILL;
    const frames: Move[] = [];
    for (let level = DEEPEST; level >= 0; level--) {
      const q = sights[level + 1];
      // What the camera has done further inside, seen from out here.
      const deeper = q ? after(after(q.inside, push), undo(q.inside)) : STILL;
      frames[level + 1] = after(base[level]!, deeper);
      push = q && way.gate(level + 1).at > 0 ? after(deeper, q.outside) : deeper;
      moves[level] = after(base[level]!, push);
    }

    // From outside in: what is there to be seen?
    const { pointer } = state;
    let there = true;
    let covered = false;
    let soon = 0;
    for (let level = 1; level <= DEEPEST; level++) {
      const q = sights[level];
      const gate = gates[level];
      const group = groups[level]!;
      const outer = worlds[level - 1]!;
      const f = frames[level]!;
      const wide = q ? q.w * 2 * f.k : 0;
      const at = way.gate(level).at;
      if (!q || !gate || !there || wide < 5) {
        outer.visible = there;
        this.tell(level - 1, there, covered);
        if (gate) gate.before.visible = gate.behind.visible = false;
        if (level === DEEPEST) this.worlds[level]!.visible = false;
        this.tell(level, false, false);
        group.visible = false;
        gate?.hole.removeFromParent();
        group.mask = null;
        this.uncut(outer, gate);
        there = false;
        continue;
      }
      const bus = state.buses[level - 1];
      const ready = this.ready(level);
      const drawn = level === 1 ? Math.max(0, Math.min(1, this.curtain.value)) : 1;
      const clear = ready && drawn > 0.01 ? Math.max(0, Math.min(1, (wide - TINY) / (CLEAR - TINY))) * drawn : 0;
      const over = !!pointer && at < 0.1 && way.to === level - 1 && this.tap(pointer.x, pointer.y) === level;
      if (level === way.to + 1) this.hovering = over;
      gate.update(dt, {
        sight: q, at, speed: way.gate(level).speed, grip: gripOf(way.gate(level)), box, onScreen: f.k, open: clear, press: worries[level]!,
        lungs: (bus?.breath ?? -1) * 0.5 + 0.5, scream: !!bus?.scream, inner: state.buses[level]?.strain ?? 0, hover: over, keep: state.keep ?? NOTHING, place: f,
      });
      for (const c of [gate.before, gate.behind, gate.hole, gate.rest]) {
        c.scale.set(f.k);
        c.position.set(f.x, f.y);
      }
      gate.before.visible = gate.behind.visible = true;

      // Leaning in the window, one sees nothing of the world outside as long as the rubber fills the corners.
      const reach = gate.thick * 0.95 + gate.least;
      const [hw, hh] = [(q.w + reach) * f.k, (q.h + reach) * f.k];
      const [cx, cy] = [f.k * q.x + f.x - midX, f.k * q.y + f.y - midY];
      let corner = -Infinity;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) corner = Math.max(corner, beyond((sx * box.width) / 2 - cx, (sy * box.height) / 2 - cy, hw, hh, (q.r + reach) * f.k));
      const hidden = at > 0.8 && corner < -2 && !lavish;
      const outside = there && !hidden;
      outer.visible = outside;
      // Whoever may be seen in a moment is told to get ready.
      this.tell(level - 1, there && !(hidden && corner < -12 && way.to >= level), covered || at > 0.8);
      // What is in the hole costs nothing out there, and the other way round.
      const whole = !groups[level - 1]!.mask;
      if (outside && whole && wide > 340 && !lavish) {
        if (outer.mask !== gate.rest) {
          this.view.addChild(gate.rest);
          outer.setMask({ mask: gate.rest, inverse: true });
        }
        gate.cut(gate.rest);
      } else this.uncut(outer, gate);
      if (outside || lavish) {
        if (group.mask !== gate.hole) {
          this.view.addChild(gate.hole);
          group.mask = gate.hole;
        }
        gate.cut(gate.hole);
      } else if (group.mask) {
        group.mask = null;
        gate.hole.removeFromParent();
      }
      group.visible = true;
      there = clear > 0;
      covered = false;
      if (level === DEEPEST) {
        worlds[level]!.visible = there;
        this.tell(level, ready && wide > TINY * 0.6, false);
      } else if (!there) {
        worlds[level]!.visible = false;
        soon = ready && wide > TINY * 0.6 ? level : soon;
      }
    }
    for (let level = 0; level <= DEEPEST; level++) {
      const m = moves[level]!;
      worlds[level]!.scale.set(m.k);
      worlds[level]!.position.set(m.x, m.y);
    }
    if (soon > 0) this.tell(soon, true, true);
    this.warm();
    this.stretch();
  }

  /** One world more or less to be seen. */
  private tell(level: number, visible: boolean, small: boolean): void {
    this.seen[level] = !visible ? 0 : small || (level > 0 && this.moves[level]!.k < 0.35) ? 1 : 2;
  }
  private uncut(outer: Container, gate: GateView | null | undefined): void {
    if (!outer.mask) return;
    outer.setMask({ inverse: false });
    outer.mask = null;
    gate?.rest.removeFromParent();
  }
  private hang(level: number): void {
    const gate = (this.gates[level] = new GateView(printsOf(this.window!), level));
    // In front of its world, and behind what the window before it has in front.
    this.groups[level]!.addChild(gate.behind);
    const around = this.groups[level - 1]!;
    around.addChildAt(gate.before, around.getChildIndex(this.groups[level]!) + 1);
  }

  /** A room that has just been painted is shown for a few frames as large as a grain of dust, layer by layer: then the graphics card has read everything before it is needed. */
  private warm(): void {
    const { visible: v } = this.app;
    for (let level = 1; level <= DEEPEST; level++) {
      const room = this.rooms[level];
      const n = this.warmth[level]!;
      if (!room?.ready || n > WARM) continue;
      if (n === WARM) this.warmth[level]!++;
      else {
        for (let i = 1; i <= level; i++) this.groups[i]!.visible = true;
        const world = this.worlds[level]!;
        world.visible = n > 0;
        world.scale.set(1e-4);
        world.position.set(v.x + v.width / 2, v.y + v.height / 2);
        this.seen[level] = 1;
      }
      if (room instanceof InteriorView) room.layers.forEach((l, i) => (l.view.visible = n >= WARM - 1 || i === n - 1));
    }
  }

  /** The whole picture gives way when one sticks in the rubber, and never shows an edge. */
  private stretch(): void {
    const { app: { visible: v }, view } = this;
    const grip = Math.max(...this.way.gates.map((g) => gripOf(g)));
    const q = (this.squash.value + 5.5 * grip) / 100;
    const j = Math.abs(this.jolt.value) / 100;
    view.pivot.set(v.x + v.width / 2, v.y + v.height / 2);
    view.position.copyFrom(view.pivot);
    view.scale.set(1 + j + Math.max(0, -q) * 1.3, 1 + j + Math.max(0, q) * 1.3);
  }

  cost(): { draws: number; textureMB: number; rooms: string[] } {
    const rooms = this.rooms.map((r, i) => (r ? `${i}: ${r.cost().textureMB} MB` : '')).filter(Boolean);
    const all = this.rooms.reduce((n, r) => n + (r?.cost().textureMB ?? 0), this.window?.cost().textureMB ?? 0);
    return { draws: this.rooms.reduce((n, r, i) => n + (r && this.seen[i] ? r.cost().draws : 0), 0), textureMB: all, rooms };
  }
  state(): Record<string, unknown> {
    const { way } = this;
    return {
      to: way.to, deep: Math.round(way.deep * 1000) / 1000, at: way.gates.map((g) => Math.round(g.at * 1000) / 1000), flying: this.flying, settled: this.settled, sees: [...this.seen], ready: [1, 2, 3].map((l) => this.ready(l)),
      hover: this.hovering, rim: [1, 2, 3].map((l) => Math.round(this.inset(l))), masks: this.worlds.map((w, i) => `${w.mask ? 'cut ' : ''}${this.groups[i]!.mask ? 'hole' : ''}`), ...this.cost(),
    };
  }

  destroy(): void {
    for (const g of this.gates) g?.destroy();
    for (const r of this.rooms) r?.destroy();
    this.window?.destroy();
    this.view.destroy({ children: true });
  }
}

/** Frames in which a new room is shown to the graphics card: one for each of its layers, and one for all. */
const WARM = 9;
