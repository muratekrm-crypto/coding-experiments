// The reference player's hands on the real interface (docs/SPEC.md, "Verification", real input; D148).
//
// The steady model player (tools/balance/models.ts) plays the opening through the game's own interface.
// It reads the shift through the test hooks, which only report, and acts only with real events: relative
// mouse movement under pointer lock turns the view and aims, the left button uses the tool, W and Shift
// walk, S steps back, the number keys change tools, Tab opens and closes the Supply Locker and real
// clicks buy from it, E opens the perk board and takes out a permit, and a click on Close leaves a screen.
//
// It follows the reference player's plan (tools/balance/bot.ts): the nearest workable tile of the oldest
// certified zone, counted from where it pours; the best tool on foot, or the one a hand or tool order on
// the rail asks for (the reference's ticket habit: the `adviseTickets` hook); the tweezers on one sprinkle
// after another in the tile's order; the brush on a lattice of strokes, then on the stragglers; a pour
// when the pouch is nearly full; shopping at the Pass by the reference buying rule (the `advise` hook
// names the item, a click buys it), and the perks it wants at the board; a new inlet at the work once a
// permit is free. Its human time is the model's: the tool rationed to the model's share of its raw rate
// with a bank of a few seconds, an idle block every minute, a visit's time at the catalog, and a pause to
// read at the first sight of something new.
//
// Time is the test's own clock: the display loop is frozen, and every frame runs through the game's own
// frame function (`advance`), a fixed number of ticks at a time. One decision is made per frame.
//
// The same hands play with a gamepad (padhands.ts, VER-033): the real input is the stub pad's (pad.ts), set
// at the start of a frame and, for a press or a turn of the stick, let go after its first frame (`framesWith`).

import type { Page } from '@playwright/test';
import { CATALOG, CATALOG_INDEX } from '../../src/content/catalog.ts';
import { TOOL_BRUSH, TOOL_TUNING, TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { wrapPi, wrapTau } from '../../src/sim/dmath.ts';
import { SHOP_RANGE } from '../../src/sim/catalog.ts';
import { rawRate } from '../../src/sim/econ.ts';
import { DENSITY, DU, DV, EYE_HEIGHT, GU_SHIFT, R_MAJOR, R_TUBE, TILES, TU, TU_SHIFT, V_MAX, aimAngles, ringAt, slotHash, slotU, slotV, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import type { Derived } from '../../src/content/stats.ts';
import { BANK_SECS, CHUTE_STAND, FLY_DETOUR, MAX_BUYS, NEW_SYSTEMS, PLACE_DIST, V_LIMIT } from '../../tools/balance/bot.ts';
import { IDLE_PERIOD, MODELS, type ModelPlayer } from '../../tools/balance/models.ts';
import { NAV_RADIUS, clearSpot, freeSpot, nextWaypoint } from '../../tools/balance/nav.ts';

export const W = 1280;
export const H = 800;
/** Mouse sensitivity (the settings range is 5 to 200; 50 is the default). */
export const SENS = 200;
const RAD_PER_PX = 0.0016 * (SENS / 50);
/** Pitches the view is turned to stay inside (the controls allow -1.45 to 1.45; the hands never need to look higher than this). */
const PITCH_LO = -1.44;
const PITCH_HI = 1.19;
/** A sprinkle nearer the feet than this cannot be aimed at: the view does not look down that far. */
const NEAR_FEET = 0.3;
/** Ticks per frame: the tweezers decide more often (a pluck takes a quarter of a second). */
const FRAME_FINE = 6;
const FRAME = 12;
/** Frames run in one call while nothing is decided (standing, reading, pouring). */
const STAND_FRAME = 12;
/** Ticks of S in a step back, and ticks for the feet to settle after walking before the next aim. */
const STEP_TICKS = 4;
const HALT_TICKS = 3;
/** Lattice points whose discs are counted in one read. */
const COUNT_RUN = 16;
/** Steps back from one lattice point before it is passed over. */
const STEP_TRIES = 6;

const TOTAL = 31_415_926;

/**
 * The most ticks one display frame can run: the game's clock carries at most a quarter of a second
 * (src/app/game.ts), which a frame reaches only just after a milestone's hit-pause.
 */
const MAX_FRAME_TICKS = 15;
/** A minute's totals are read at the first frame that reaches the minute, so at most this many ticks past it. */
export const MINUTE_SLACK = MAX_FRAME_TICKS;

/** The shift's totals read at the first frame that reached a minute. */
export interface MinuteTotals {
  tick: number;
  removed: number;
  earned: number;
  purchases: number;
}

/** What the player reads after every frame. */
export interface Snap {
  tick: number;
  remaining: number;
  removed: number;
  money: number;
  earned: number;
  tipsMc: number;
  pouchN: number;
  pouchCap: number;
  pouchMc: number;
  plucked: number;
  tilesDone: number;
  pouring: boolean;
  atInlet: number;
  inlets: number;
  tool: number;
  player: { u: number; v: number; hop: number };
  camera: { yaw: number; pitch: number };
  aim: { ok: boolean; n: number };
  locked: boolean;
  overlay: string;
  screen: string | null;
  running: boolean;
  removedBy: number[];
  levels: Record<string, number>;
  rail: string[];
  filled: number;
  stars: { free: number; earned: number };
  perks: string[];
  milestones: number;
  fly: number;
  flyAt: [number, number];
  /** The brush's strokes so far as the rules report them, and those that took nothing. */
  strokes: number;
  dryStrokes: number;
}

interface Look {
  st: Snap;
  cells: number[] | null;
  tinfo: number[] | null;
  d: Record<string, number> | null;
  inletsAt: [number, number, number][];
  tix: { tool: number; swap: string | null };
  /** The totals at each minute reached in the call (see frames). */
  read: { tick: number; remaining: number; earned: number; purchases: number }[];
}

/** What the player did, for the test's report and its checks. */
export interface HandsLog {
  /** Purchases: second, item, level, price paid (mc), why the rule chose it. */
  buys: { t: number; id: string; level: number; mc: number; why: string }[];
  perks: { t: number; id: string }[];
  /** Firsts (seconds): a sprinkle plucked, a sale, a purchase, the brush, a tile finished. */
  firsts: Record<string, number | null>;
  /** Seconds spent on each goal and standing still for each reason. */
  goalSecs: Record<string, number>;
  standSecs: Record<string, number>;
  /** Real events sent (with the gamepad: `pad`, the changes of its buttons and sticks). */
  events: { moves: number; clicks: number; keys: number; pad?: number };
  inletsPlaced: number;
  /**
   * The brush's frames that took sprinkles (one stroke at most: a frame is shorter than the brush's
   * interval), on the lattice or on stragglers, what they took (Clean Sweep's share included), and the
   * steps back from lattice points too near the feet to look down at (and the points passed over when
   * the feet kept coming back to them).
   */
  brush: { strokes: number; lattice: number; stragglers: number; taken: number; stepsBack: number; passed: number };
}

/** The stub gamepad's buttons and axes to set (pad.ts PadSet: by index, a button's value, an axis's position). */
export interface PadState {
  buttons?: Record<number, number>;
  axes?: Record<number, number>;
}

type Goal = { k: 'work' } | { k: 'pour'; u: number; v: number; inlet: number; shop: boolean } | { k: 'return' } | { k: 'fly'; since: number };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function passXY(u: number, v: number, out: number[]): void {
  out[0] = wrapPi(u) * R_MAJOR;
  out[1] = v * R_TUBE;
}

export class Hands {
  readonly page: Page;
  readonly m: ModelPlayer = MODELS.steady;
  snap!: Snap;
  d!: Derived;
  readonly log: HandsLog = {
    buys: [],
    perks: [],
    firsts: { pluck: null, sale: null, purchase: null, brush: null, tile: null },
    goalSecs: { work: 0, pour: 0, return: 0, fly: 0, dwell: 0 },
    standSecs: {},
    events: { moves: 0, clicks: 0, keys: 0 },
    inletsPlaced: 0,
    brush: { strokes: 0, lattice: 0, stragglers: 0, taken: 0, stepsBack: 0, passed: 0 },
  };
  /** Called after every frame. */
  onFrame: ((s: Snap) => void) | null = null;
  /** Totals at each minute of the shift (index 1 is minute 1), read where the minute falls, not where a step ends. */
  readonly minuteTotals: MinuteTotals[] = [];
  private nextMinute = 1;

  // the real input as it stands
  private x = W / 2;
  private y = H / 2;
  private readonly held = new Set<string>();
  private useHeld = false;

  // the plan
  private goal: Goal = { k: 'work' };
  private idleDue = 0;
  private readonly seen = new Set<string>();
  private lastVisit = -1e9;
  private anchorU = 0;
  private anchorV = 0;
  private order = new Int32Array(0);
  private ptr = 0;
  private tile = -1;
  private cells: number[] | null = null;
  private tinfo: number[] | null = null;
  private skip = new Set<number>();
  private tileSince = 0;
  private tileRemAt = 0;
  private inletsAt: [number, number, number][] = [];
  /** What the reference's ticket habit makes of the rail (the `adviseTickets` hook), read with every frame. */
  private tix: { tool: number; swap: string | null } = { tool: -1, swap: null };

  // the brush's lattice
  private lattice: number[] = [];
  private latticeKeys: number[] = [];
  private latticeA = 0;
  private readonly stroked = new Set<number>();
  private li = 0;
  private litCounted = -1;
  private aimedLattice = -1;
  /** The lattice point last stepped back from, and how many times in a row. */
  private stepLi = -1;
  private stepTries = 0;

  // the model's rationing of the tool
  private allow = 0;
  private done = 0;
  private remTool = -1;
  private remSeen = 0;
  private pluckSeen = 0;
  /** The last frame walked: the next aim waits for the feet to settle. */
  private walked = false;

  constructor(page: Page) {
    this.page = page;
  }

  // --------------------------------------------------------------------------
  // reading and time

  /**
   * Run `n` frames of `k` ticks each through the game's own frame function, then read. The time is
   * counted to the current goal, or to standing still (`dwell`).
   */
  protected async frames(k: number, n: number, dwell = false): Promise<void> {
    await this.framesWith(k, n, dwell, null, null);
  }

  /**
   * As frames(), with the stub gamepad's buttons and axes set to `pre` before the first frame and to `post` after
   * it (a press, or a push of the stick that turns the view by as much as one frame can).
   */
  protected async framesWith(k: number, n: number, dwell: boolean, pre: PadState | null, post: PadState | null): Promise<void> {
    const prev = this.snap as Snap | undefined;
    const wantD = !prev || this.levelsKey(prev) !== this.lastLevelsKey;
    // A call that may reach the next minute runs up to it in parts and reads the totals at the first frame
    // that reaches it (a frame runs at most MAX_FRAME_TICKS). The frames run are the same either way.
    const minute = this.nextMinute;
    const most = MAX_FRAME_TICKS;
    const near = !prev || prev.tick + n * most >= minute * 3600;
    const r: Look = await this.page.evaluate(
      ({ k, n, tile, wantD, near, minute, most, pre, post }) => {
        const h = window.__hts!;
        const read: { tick: number; remaining: number; earned: number; purchases: number }[] = [];
        const pad = (window as unknown as { __padSet?: (s: PadState) => void }).__padSet;
        if (pre) pad!(pre);
        // the first frame alone when something is let go after it (it may also reach the minute)
        let after = post;
        if (after && n > 0 && !near) {
          h.advance(k / 60, 60 / k);
          pad!(after);
          after = null;
          n--;
        }
        if (!near) {
          if (n > 0) h.advance((k * n) / 60, 60 / k);
        } else {
          const view = () => h.state() as unknown as { tick: number; remaining: number; earned: number; levels: Record<string, number> };
          let left = n;
          let due = minute * 3600;
          let st = view();
          for (;;) {
            if (st.tick >= due) {
              read.push({ tick: st.tick, remaining: st.remaining, earned: st.earned, purchases: Object.values(st.levels).reduce((a, b) => a + b, 0) });
              due += 3600;
              continue;
            }
            if (left === 0) break;
            const run = after ? 1 : Math.min(left, Math.max(1, Math.floor((due - st.tick - 1) / most)));
            h.advance((k * run) / 60, 60 / k);
            if (after) {
              pad!(after);
              after = null;
            }
            left -= run;
            st = view();
          }
        }
        return {
          st: h.state() as never,
          cells: tile >= 0 ? h.tileCells(tile) : null,
          tinfo: tile >= 0 ? h.tiles([tile])[0] : null,
          d: wantD ? h.derived() : null,
          inletsAt: h.inletsAt(),
          tix: h.adviseTickets(tile),
          read,
        };
      },
      { k, n, tile: this.tile, wantD, near, minute, most, pre, post },
    );
    for (const m of r.read) {
      this.minuteTotals[this.nextMinute] = { tick: m.tick, removed: TOTAL - m.remaining, earned: m.earned, purchases: m.purchases };
      this.nextMinute++;
    }
    this.snap = r.st;
    if (r.d) {
      this.d = r.d as unknown as Derived;
      this.lastLevelsKey = this.levelsKey(r.st);
    }
    this.cells = r.cells;
    this.tinfo = r.tinfo;
    this.inletsAt = r.inletsAt;
    this.tix = r.tix;
    const secs = (k * n) / 60;
    this.idleDue += this.m.idle * secs;
    const bucket = dwell ? 'dwell' : this.goal.k;
    this.log.goalSecs[bucket] = (this.log.goalSecs[bucket] ?? 0) + secs;
    this.observe();
    this.onFrame?.(this.snap);
  }

  private lastLevelsKey = '';
  private levelsKey(s: Snap): string {
    return JSON.stringify(s.levels) + s.perks.join(',');
  }

  /** Seconds into the shift. */
  get t(): number {
    return this.snap.tick / 60;
  }

  /** Count what the tool did in the frame (the reference's `observe`), and the firsts. */
  private observe(): void {
    const s = this.snap;
    const f = this.log.firsts;
    if (f.pluck === null && s.plucked > 0) f.pluck = this.t;
    if (f.sale === null && s.earned - s.tipsMc > 0) f.sale = this.t;
    if (f.brush === null && (s.levels['brush.unlock'] ?? 0) > 0) f.brush = this.t;
    if (f.tile === null && s.tilesDone > 0) f.tile = this.t;
    const tool = s.tool;
    if (tool === TOOL_BRUSH) {
      // the brush: sprinkles taken (Clean Sweep's stragglers included), as the reference counts them
      const n = s.removedBy[tool];
      if (this.remTool === tool) this.done += n - this.remSeen;
      this.remTool = tool;
      this.remSeen = n;
    } else {
      this.remTool = -1;
      // the tweezers: plucks
      if (tool === TOOL_TWEEZERS) this.done += s.plucked - this.pluckSeen;
    }
    this.pluckSeen = s.plucked;
  }

  // --------------------------------------------------------------------------
  // real input

  protected async key(code: string, down: boolean): Promise<void> {
    if (down === this.held.has(code)) return;
    if (down) {
      await this.page.keyboard.down(code);
      this.held.add(code);
    } else {
      await this.page.keyboard.up(code);
      this.held.delete(code);
    }
    this.log.events.keys++;
  }

  protected async press(code: string): Promise<void> {
    await this.page.keyboard.press(code);
    this.log.events.keys++;
  }

  /** Take tool `tool` in hand: its number key. */
  protected async selectTool(tool: number): Promise<void> {
    await this.press(`Digit${tool + 1}`);
  }

  protected async use(down: boolean): Promise<void> {
    if (down === this.useHeld) return;
    if (down) await this.page.mouse.down();
    else await this.page.mouse.up();
    this.useHeld = down;
    this.log.events.clicks++;
  }

  /** Let go of every key and button. */
  async letGo(): Promise<void> {
    await this.use(false);
    // (a copy: letting a key go takes it out of the set)
    for (const k of Array.from(this.held)) await this.key(k, false);
  }

  /** Move the mouse to (x, y) in the window (a real event; under pointer lock it turns the view). */
  private async moveTo(x: number, y: number): Promise<void> {
    x = clamp(Math.round(x), 1, W - 2);
    y = clamp(Math.round(y), 1, H - 2);
    if (x === this.x && y === this.y) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - this.x, y - this.y) / 150));
    await this.page.mouse.move(x, y, { steps });
    this.x = x;
    this.y = y;
    this.log.events.moves++;
  }

  /**
   * Turn the view to a heading (and a pitch, if given) by moving the mouse. The pointer cannot leave
   * the window, so when the short way round runs out of room, the view turns the long way.
   */
  protected async turnTo(yaw: number, pitch: number | null): Promise<void> {
    const cam = this.snap.camera;
    const dYaw = wrap(yaw - cam.yaw);
    let dx = -dYaw / RAD_PER_PX;
    const room = (x: number): number => Math.max(0, 20 - x, x - (W - 20));
    if (room(this.x + dx) > 0) {
      const alt = -(dYaw - Math.sign(dYaw) * 2 * Math.PI) / RAD_PER_PX;
      if (room(this.x + alt) < room(this.x + dx)) dx = alt;
    }
    let dy = 0;
    if (pitch !== null) dy = -(clamp(pitch, PITCH_LO, PITCH_HI) - cam.pitch) / RAD_PER_PX;
    await this.moveTo(this.x + dx, this.y + dy);
  }

  /** The pointer to the middle of the window while a screen holds it (no turn: menus do not look). */
  protected async centrePointer(): Promise<void> {
    await this.moveTo(W / 2, H / 2);
  }

  private async clickAt(x: number, y: number): Promise<void> {
    x = Math.round(x);
    y = Math.round(y);
    await this.page.mouse.click(x, y);
    this.x = x;
    this.y = y;
    this.log.events.clicks++;
  }

  // --------------------------------------------------------------------------
  // starting

  /**
   * Clock in by a real click on the card, then freeze the display clock: frames come from the test. On a
   * page that asks for the new shift's cold open (`&coldopen`), the click plays it, and the player skips it
   * with a real click as soon as the pointer is held: the world has waited, and the shift starts at tick 0.
   */
  async clockIn(): Promise<void> {
    const button = this.page.getByRole('button', { name: /clock in/i });
    const box = await button.boundingBox();
    if (!box) throw new Error('no clock-in button');
    await this.clickAt(box.x + box.width / 2, box.y + box.height / 2);
    await this.page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
    await this.page.evaluate(() => window.__hts!.freeze(true));
    const cold = await this.page.evaluate(() => {
      const s = window.__hts!.state();
      return { on: s.cold !== null, tick: s.tick as number };
    });
    if (cold.on) {
      if (cold.tick !== 0) throw new Error(`the world ran during the cold open: tick ${cold.tick}`);
      // From the card's button, near the window's foot, to its middle: this mouse, unlike a player's, cannot leave the window, so from
      // there it could not look down. A frame of the cold open drops the movement, as every frame of it does with a player's.
      await this.centrePointer();
      await this.page.evaluate(() => window.__hts!.advance(1 / 60, 60));
      await this.clickAt(this.x, this.y);
      const after = await this.page.evaluate(() => window.__hts!.state().cold);
      if (after !== null) throw new Error('a click did not skip the cold open');
    }
    await this.afterClockIn();
  }

  /** At work: a first frame, and the plan's start. */
  protected async afterClockIn(): Promise<void> {
    await this.frames(1, 1);
    // the reference counts its tiles from the chute, where it pours
    this.setAnchor(wrapTau(-1.6 / R_MAJOR), -0.5 / R_TUBE);
  }

  // --------------------------------------------------------------------------
  // the plan

  /** Play until `secs` seconds into the shift. */
  async playUntil(secs: number): Promise<void> {
    const until = Math.round(secs * 60);
    while (this.snap.tick < until) {
      if (this.snap.overlay !== 'none' || !this.snap.running) throw new Error(`play stopped: overlay ${this.snap.overlay}, screen ${this.snap.screen}`);
      switch (this.goal.k) {
        case 'pour':
          await this.doPour(this.goal);
          break;
        case 'return':
          await this.doReturn();
          break;
        case 'fly':
          await this.doFly(this.goal);
          break;
        default:
          await this.doWork();
      }
    }
    await this.letGo();
  }

  /** Stand still for a while, for a reason. */
  private async stand(secs: number, why: string): Promise<void> {
    if (secs <= 0) return;
    await this.letGo();
    this.log.standSecs[why] = (this.log.standSecs[why] ?? 0) + secs;
    await this.frames(STAND_FRAME, Math.max(1, Math.round((secs * 60) / STAND_FRAME)), true);
  }

  private setAnchor(u: number, v: number): void {
    this.anchorU = u;
    this.anchorV = v;
    const dist = new Float64Array(TILES);
    for (let t = 0; t < TILES; t++) dist[t] = surfDist(u, v, tileCenterU(t), tileCenterV(t));
    const order = new Int32Array(TILES);
    for (let t = 0; t < TILES; t++) order[t] = t;
    order.sort((a, b) => dist[a] - dist[b] || a - b);
    this.order = order;
    this.ptr = 0;
  }

  /**
   * The next workable tile in order from the anchor: the pointer skips the tiles finished for good at the
   * front, then the first open tile of a certified zone (zone 1 is the only one in the opening).
   */
  private async nextTile(): Promise<number> {
    let k = this.ptr;
    let leading = true;
    for (;;) {
      const batch = Array.from(this.order.subarray(k, k + 32));
      if (batch.length === 0) return -1;
      const info = await this.page.evaluate((list) => window.__hts!.tiles(list), batch);
      for (let i = 0; i < batch.length; i++, k++) {
        const [rem, , done, , cert] = info[i];
        if (done !== 0 || rem === 0) {
          if (leading) this.ptr = k + 1;
          continue;
        }
        leading = false;
        if (cert === 1 && !this.skip.has(batch[i])) return batch[i];
      }
    }
  }

  private standPoint(t: number, out: number[]): void {
    let u = tileCenterU(t);
    let v = tileCenterV(t);
    if (v > V_LIMIT) v = V_LIMIT;
    else if (v < -V_LIMIT) v = -V_LIMIT;
    if (surfDist(u, v, 0, 0) < NAV_RADIUS) {
      const a = [0, 0];
      const b = [0, 0];
      passXY(u, v, a);
      if (!clearSpot(a[0], a[1])) {
        freeSpot(a[0], a[1], b);
        u = wrapTau(b[0] / R_MAJOR);
        v = b[1] / R_TUBE;
      }
    }
    out[0] = u;
    out[1] = v;
  }

  /** Sprinkles a second the model takes with a tool while it works, before the share (the reference's areaRate). */
  private areaRate(tool: number): number {
    const raw = rawRate(tool, this.d);
    return tool === TOOL_BRUSH ? (raw / 0.85) * (1 - this.m.overlap) : raw;
  }

  private bestTool(): number {
    return this.areaRate(TOOL_BRUSH) > this.areaRate(TOOL_TWEEZERS) ? TOOL_BRUSH : TOOL_TWEEZERS;
  }

  private needPour(): boolean {
    const d = this.d;
    const s = this.snap;
    const room = d.pouchCap - s.pouchN;
    if (s.tool === TOOL_BRUSH) return room < 0.4 * Math.PI * d.brushRadius * d.brushRadius * DENSITY;
    return room < Math.max(1, Math.round(d.multiPluck));
  }

  /** Ration the tool to the model's share of its raw rate, over the coming frame. */
  private accrue(rate: number, secs: number): void {
    this.allow += this.m.share * rate * secs;
    const cap = this.done + rate * BANK_SECS;
    if (this.allow > cap) this.allow = cap;
  }

  /**
   * Walk towards (tu, tv): face it (around the furniture near the Pass) and hold W, Shift on the way
   * somewhere. Runs one frame, shorter near the end so the feet stop close. Returns the distance left
   * before the frame.
   */
  private async walk(tu: number, tv: number, travel: boolean): Promise<number> {
    const p = this.snap.player;
    const dist = surfDist(p.u, p.v, tu, tv);
    let wu = tu;
    let wv = tv;
    if (surfDist(p.u, p.v, 0, 0) < NAV_RADIUS || surfDist(tu, tv, 0, 0) < NAV_RADIUS) {
      const a = [0, 0];
      const b = [0, 0];
      const wp = [0, 0];
      passXY(p.u, p.v, a);
      passXY(tu, tv, b);
      nextWaypoint(a[0], a[1], b[0], b[1], wp);
      if (wp[0] !== b[0] || wp[1] !== b[1]) {
        wu = wrapTau(wp[0] / R_MAJOR);
        wv = wp[1] / R_TUBE;
      }
    }
    const ring = ringAt(0.5 * (p.v + wv));
    const de = wrapPi(wu - p.u) * ring;
    const ds = (wv - p.v) * R_TUBE;
    const leg = Math.hypot(de, ds);
    const heading = Math.atan2(ds, de);
    await this.use(false);
    await this.turnTo(heading, null);
    const sprint = travel && leg > 2.5;
    await this.key('ShiftLeft', sprint);
    await this.key('KeyS', false);
    await this.key('KeyW', true);
    const speed = this.d.walkSpeed * (sprint ? this.d.sprintMult : 1);
    const k = clamp(Math.round((leg / speed) * 60), 2, FRAME);
    this.walked = true;
    await this.frames(k, 1);
    return dist;
  }

  /** Stop walking; the next aim waits a few ticks for the feet to settle. */
  protected async halt(): Promise<boolean> {
    await this.key('KeyW', false);
    await this.key('ShiftLeft', false);
    await this.key('KeyS', false);
    if (!this.walked) return false;
    this.walked = false;
    await this.frames(HALT_TICKS, 1);
    return true;
  }

  private async doWork(): Promise<void> {
    const s = this.snap;
    if (this.needPour()) {
      await this.startPour(false);
      return;
    }
    // an idle block, now and then
    const block = this.m.idle * IDLE_PERIOD;
    if (block > 0 && this.idleDue >= block) {
      this.idleDue -= block;
      await this.stand(block, 'idle');
      return;
    }
    if (await this.housekeeping()) return;
    // a fly that landed nearby
    if (s.fly === 1 && surfDist(s.player.u, s.player.v, s.flyAt[0], s.flyAt[1]) <= FLY_DETOUR) {
      this.goal = { k: 'fly', since: s.tick };
      return;
    }
    // a tile to work
    if (this.tile < 0 || !this.tinfo || this.tinfo[2] !== 0 || this.tinfo[0] === 0) {
      this.dropPlans();
      this.tile = await this.nextTile();
      this.tileSince = s.tick;
      if (this.tile < 0) throw new Error('no work left in the certified zones');
      await this.frames(1, 0);
      this.tileRemAt = this.tinfo ? this.tinfo[0] : 0;
      return;
    }
    // the right tool for it: the one a hand or tool order on the rail asks for, else the best on foot
    const tool = this.tix.tool >= 0 ? this.tix.tool : this.bestTool();
    if (tool !== TOOL_TWEEZERS && tool !== TOOL_BRUSH) throw new Error(`the hands do not work with tool ${tool} (an order asks for it)`);
    if (s.tool !== tool) {
      await this.letGo();
      await this.selectTool(tool);
      await this.frames(1, 1);
      this.lattice = [];
      this.allow = 0;
      this.done = 0;
      return;
    }
    if (s.tick - this.tileSince > 60 * 90) {
      // a tile that will not finish is left behind (should not happen)
      if (this.tinfo && this.tinfo[0] === this.tileRemAt) {
        this.skip.add(this.tile);
        this.tile = -1;
        return;
      }
      this.tileSince = s.tick;
      this.tileRemAt = this.tinfo ? this.tinfo[0] : 0;
    }
    if (tool === TOOL_BRUSH) await this.workBrush();
    else await this.workTweezers();
  }

  private dropPlans(): void {
    this.lattice = [];
    this.aimedLattice = -1;
  }

  /** The sprinkles left in the tile (u, v pairs), in the tile's own order (rows, then cells, then slots). */
  private sprinkles(): number[] {
    const out: number[] = [];
    const cells = this.cells;
    if (!cells || this.tile < 0) return out;
    const ti = this.tile & (TU - 1);
    const tj = this.tile >>> TU_SHIFT;
    for (let r = 0; r < 8; r++) {
      const base = ((tj * 8 + r) << GU_SHIFT) | (ti * 8);
      for (let q = 0; q < 8; q++) {
        let m = cells[r * 8 + q];
        const cell = base + q;
        while (m !== 0) {
          const bit = m & -m;
          m = (m ^ bit) >>> 0;
          const slot = 31 - Math.clz32(bit);
          const h = slotHash(cell, slot);
          out.push(slotU(cell, slot, h), slotV(cell, slot, h));
        }
      }
    }
    return out;
  }

  /** Aim the view at a point of the frosting from where the player stands. */
  private async aimAt(tu: number, tv: number): Promise<void> {
    const p = this.snap.player;
    const a = [0, 0];
    aimAngles(p.u, p.v, EYE_HEIGHT + p.hop, tu, tv, a);
    await this.turnTo(a[0], a[1]);
  }

  /** Step back from sprinkles under the feet: S for a moment. */
  private async stepBack(): Promise<void> {
    await this.use(false);
    await this.key('KeyW', false);
    await this.key('KeyS', true);
    await this.frames(STEP_TICKS, 1);
    await this.key('KeyS', false);
    this.walked = true;
  }

  /** Step back from a point too near the feet: face it, then S for a moment. */
  private async stepAway(tu: number, tv: number): Promise<void> {
    const p = this.snap.player;
    const de = wrapPi(tu - p.u) * ringAt(0.5 * (p.v + tv));
    const ds = (tv - p.v) * R_TUBE;
    if (de * de + ds * ds > 1e-6) await this.turnTo(Math.atan2(ds, de), null);
    await this.stepBack();
  }

  private async workTweezers(): Promise<void> {
    const p = this.snap.player;
    const sp = [0, 0];
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 1.0) {
      if (ds < 4) this.accrue(this.d.pluckRate, FRAME / 60);
      await this.walk(sp[0], sp[1], ds > 6);
      return;
    }
    const all = this.sprinkles();
    if (all.length === 0) {
      this.tile = -1;
      return;
    }
    // the first sprinkle in the tile's order that the view can look down at
    let tu = NaN;
    let tv = NaN;
    for (let i = 0; i < all.length; i += 2) {
      if (surfDist(p.u, p.v, all[i], all[i + 1]) >= NEAR_FEET) {
        tu = all[i];
        tv = all[i + 1];
        break;
      }
    }
    if (Number.isNaN(tu)) {
      await this.stepBack();
      return;
    }
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.tweezersReach - 0.15) {
      this.accrue(this.d.pluckRate, FRAME / 60);
      await this.walk(tu, tv, false);
      return;
    }
    if (await this.halt()) return;
    this.accrue(this.d.pluckRate, FRAME_FINE / 60);
    await this.aimAt(tu, tv);
    await this.use(this.allow - this.done >= 0);
    await this.frames(FRAME_FINE, 1);
  }

  /** The brush's strokes over a tile: one hex lattice over the whole frosting at the model's overlap (the reference's). */
  private buildLattice(t: number): void {
    const d = this.d;
    const r = d.brushRadius;
    const want = (2 * Math.PI * r * r * (1 - this.m.overlap)) / Math.sqrt(3);
    const a = Math.min(Math.sqrt(3) * r, Math.sqrt(want));
    const rowH = (Math.sqrt(3) / 2) * a;
    if (a !== this.latticeA) {
      this.latticeA = a;
      this.stroked.clear();
    }
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    const reach = r * 0.5;
    const v0 = -V_MAX + tj * 8 * DV - reach / R_TUBE;
    const v1 = -V_MAX + (tj + 1) * 8 * DV + reach / R_TUBE;
    const out: number[] = [];
    const keys: number[] = [];
    const j0 = Math.ceil(((v0 + V_MAX) * R_TUBE) / rowH - 0.5);
    for (let j = j0; ; j++) {
      const v = -V_MAX + ((j + 0.5) * rowH) / R_TUBE;
      if (v >= v1) break;
      if (v < v0 || v > V_LIMIT + 0.02 || v < -V_LIMIT - 0.02) continue;
      const ring = ringAt(v);
      const u0 = ti * 8 * DU - reach / ring;
      const u1 = (ti + 1) * 8 * DU + reach / ring;
      const shift = (j & 1) * 0.5;
      const i0 = Math.ceil((u0 * ring) / a - shift);
      const row: number[] = [];
      for (let i = i0; ; i++) {
        const u = ((i + shift) * a) / ring;
        if (u >= u1) break;
        const key = (j + 4096) * 65536 + ((i + 65536) & 65535);
        if (u >= u0 && !this.stroked.has(key)) row.push(u, key);
      }
      if (j & 1) {
        for (let k = row.length - 2; k >= 0; k -= 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
      } else
        for (let k = 0; k < row.length; k += 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
    }
    this.lattice = out;
    this.latticeKeys = keys;
    this.li = 0;
    this.litCounted = -1;
  }

  private async workBrush(): Promise<void> {
    const p = this.snap.player;
    const d = this.d;
    const sp = [0, 0];
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 0.8) {
      if (ds < 4) this.accrue(this.areaRate(TOOL_BRUSH), FRAME / 60);
      await this.walk(sp[0], sp[1], ds > 6);
      return;
    }
    if (this.lattice.length === 0) this.buildLattice(this.tile);
    const all = this.sprinkles();
    if (all.length === 0) {
      this.tile = -1;
      return;
    }
    let tu = 0;
    let tv = 0;
    let found = false;
    // a stroke is worth making where at least a third of a full disc is left: the reference's own count
    // (the disc reaches past the tile, and what lies there counts), read for a run of points at a time
    const worth = Math.max(1, Math.ceil((Math.PI * d.brushRadius * d.brushRadius * DENSITY) / 3));
    let counts: number[] = [];
    let c0 = this.li;
    while (this.li * 2 < this.lattice.length) {
      tu = this.lattice[this.li * 2];
      tv = this.lattice[this.li * 2 + 1];
      if (this.li !== this.litCounted) {
        if (this.li - c0 >= counts.length) {
          c0 = this.li;
          const pts = this.lattice.slice(this.li * 2, this.li * 2 + 2 * COUNT_RUN);
          counts = await this.page.evaluate(({ pts, r, stop }) => window.__hts!.discCounts(pts, r, stop), { pts, r: d.brushRadius, stop: worth });
        }
        if (counts[this.li - c0] < worth) {
          this.li++;
          continue;
        }
      }
      this.litCounted = this.li;
      found = true;
      break;
    }
    this.aimedLattice = -1;
    if (found) {
      this.aimedLattice = this.li;
      // too near the feet to look down at (the view stops short of straight down; the reference's aim
      // does not): a step back first, facing it
      if (surfDist(p.u, p.v, tu, tv) < NEAR_FEET) {
        // (a point the feet keep coming back to, between the step back and the walk to the stand point,
        // is passed over after a few tries)
        this.stepTries = this.stepLi === this.li ? this.stepTries + 1 : 1;
        this.stepLi = this.li;
        if (this.stepTries > STEP_TRIES) {
          this.log.brush.passed++;
          this.li++;
          return;
        }
        this.log.brush.stepsBack++;
        this.accrue(this.areaRate(TOOL_BRUSH), STEP_TICKS / 60);
        await this.stepAway(tu, tv);
        return;
      }
    } else {
      // stragglers between strokes: aim at what is left until Clean Sweep takes the rest
      let best = -1;
      for (let i = 0; i < all.length; i += 2) {
        if (surfDist(p.u, p.v, all[i], all[i + 1]) >= NEAR_FEET) {
          best = i;
          break;
        }
      }
      if (best < 0) {
        await this.stepBack();
        return;
      }
      tu = all[best];
      tv = all[best + 1];
    }
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.brushReach - 0.15) {
      this.accrue(this.areaRate(TOOL_BRUSH), FRAME / 60);
      await this.walk(tu, tv, false);
      return;
    }
    if (await this.halt()) {
      this.accrue(this.areaRate(TOOL_BRUSH), HALT_TICKS / 60);
      return;
    }
    this.accrue(this.areaRate(TOOL_BRUSH), FRAME / 60);
    await this.aimAt(tu, tv);
    const stroke = this.allow - this.done >= 1;
    await this.use(stroke);
    const before = this.snap.removedBy[TOOL_BRUSH];
    const strokesBefore = this.snap.strokes;
    await this.frames(FRAME, 1);
    const b = this.log.brush;
    b.taken += this.snap.removedBy[TOOL_BRUSH] - before;
    const struck = this.snap.strokes > strokesBefore;
    if (struck) {
      b.strokes++;
      if (this.aimedLattice >= 0) b.lattice++;
      else b.stragglers++;
    }
    // a stroke made at this lattice point, whatever it took: the next one (as the reference; a stroke the
    // full pouch cut short is made again)
    if (struck && this.aimedLattice === this.li && this.snap.pouchN < this.d.pouchCap) {
      this.stroked.add(this.latticeKeys[this.li]);
      this.li++;
    }
  }

  // --------------------------------------------------------------------------
  // pouring, shopping and coming back

  private async startPour(forceShop: boolean): Promise<void> {
    const s = this.snap;
    const p = s.player;
    // the nearest inlet (the chute is the first)
    let best = 0;
    let bestD = Infinity;
    this.inletsAt.forEach(([u, v], i) => {
      const dd = surfDist(p.u, p.v, u, v);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    });
    let shop = forceShop || best === 0;
    if (!shop && (await this.shopDue())) shop = true;
    if (shop) best = 0;
    let [u, v] = this.inletsAt[best];
    if (best === 0) {
      u = wrapTau(CHUTE_STAND.x / R_MAJOR);
      v = CHUTE_STAND.y / R_TUBE;
    }
    this.goal = { k: 'pour', u, v, inlet: best, shop };
  }

  /** Worth a trip to the Pass: something to buy, and the trip is a small share of the time since the last one. */
  private async shopDue(): Promise<boolean> {
    const s = this.snap;
    const p = s.player;
    const trip = (2 * surfDist(p.u, p.v, 0, 0)) / (this.d.walkSpeed * this.d.sprintMult);
    if ((s.tick - this.lastVisit) / 60 < trip / 0.15) return false;
    const w = await this.page.evaluate((mc) => window.__hts!.adviseWants(mc), s.pouchMc);
    return w.buy || w.perk;
  }

  private async doPour(g: Extract<Goal, { k: 'pour' }>): Promise<void> {
    const s = this.snap;
    const p = s.player;
    const at = s.atInlet;
    const dd = surfDist(p.u, p.v, g.u, g.v);
    // On to the inlet it set out for, even when the pouch emptied into another one on the way (an inlet
    // pours wherever the player stands at one): a shopping trip ends at the chute at the Pass, where the
    // Supply Locker is (the reference's doPour; D254).
    const pouring = s.pouchN > 0 && at === g.inlet && dd < 1.0;
    if ((at !== g.inlet || dd > 0.35) && !pouring) {
      await this.walk(g.u, g.v, true);
      return;
    }
    if (s.pouchN > 0) {
      // standing at the inlet: it pours by itself
      await this.halt();
      await this.frames(FRAME, 1);
      return;
    }
    await this.halt();
    if (g.shop) await this.visit();
    this.goal = { k: 'return' };
  }

  /** Open the Supply Locker at the Pass: Tab, and wait for the screen. */
  protected async openCatalog(): Promise<void> {
    await this.letGo();
    await this.press('Tab');
    await this.frames(1, 1);
    if (this.snap.screen !== 'catalog') {
      const p = this.snap.player;
      throw new Error(`Tab did not open the Supply Locker (screen ${this.snap.screen}, ${surfDist(p.u, p.v, 0, 0).toFixed(2)} m from the Pass, which reaches ${SHOP_RANGE} m)`);
    }
    await this.page.waitForFunction(() => document.pointerLockElement === null, null, { timeout: 10_000 });
  }

  /** Close the Supply Locker with Tab, straight back to play. */
  protected async closeCatalog(): Promise<void> {
    await this.centrePointer();
    await this.press('Tab');
    await this.page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
    await this.frames(1, 1);
    if (this.snap.screen !== null) throw new Error(`Tab did not close the Supply Locker (screen ${this.snap.screen})`);
  }

  /** Click the Buy button of an item: its branch's tab first, scrolled into the list with the wheel. */
  protected async clickBuy(id: string): Promise<void> {
    const item = CATALOG[CATALOG_INDEX.get(id)!];
    const tab = this.page.locator(`.catalog .menu-tab[data-branch="${item.branch}"]`);
    if ((await tab.getAttribute('aria-selected')) !== 'true') {
      const tb = await tab.boundingBox();
      if (!tb) throw new Error(`no tab for ${item.branch}`);
      await this.clickAt(tb.x + tb.width / 2, tb.y + tb.height / 2);
    }
    const button = this.page.locator(`.catalog [data-item="${id}"] .cat-buy`);
    const list = await this.page.locator('.catalog .menu-list').boundingBox();
    if (!list) throw new Error('no catalog list');
    for (let i = 0; i < 20; i++) {
      const b = await button.boundingBox();
      if (!b) throw new Error(`no buy button for ${id}`);
      const cy = b.y + b.height / 2;
      if (cy > list.y + 8 && cy < list.y + list.height - 8) {
        await this.clickAt(b.x + b.width / 2, cy);
        return;
      }
      // the wheel over the list scrolls it (a real event)
      await this.moveTo(list.x + list.width / 2, list.y + list.height / 2);
      await this.page.mouse.wheel(0, cy < list.y ? -Math.min(400, list.y - cy + 60) : Math.min(400, cy - (list.y + list.height) + 60));
      this.log.events.moves++;
      await this.page.waitForTimeout(50);
    }
    throw new Error(`could not scroll to ${id}`);
  }

  /** At the Pass: buy what the reference rule names, take the perk it wants, stand for the visit's time. */
  private async visit(): Promise<void> {
    this.lastVisit = this.snap.tick;
    let n = 0;
    let read = 0;
    if (!this.seen.has('catalog')) {
      this.seen.add('catalog');
      read++;
    }
    let opened = false;
    for (let k = 0; k < MAX_BUYS; k++) {
      const c = await this.page.evaluate(() => window.__hts!.advise());
      if (!c) break;
      if (!opened) {
        await this.openCatalog();
        opened = true;
      }
      const lv = this.snap.levels[c.id] ?? 0;
      await this.clickBuy(c.id);
      await this.frames(1, 1);
      if ((this.snap.levels[c.id] ?? 0) !== lv + 1) throw new Error(`the click did not buy ${c.id} (level ${this.snap.levels[c.id] ?? 0})`);
      this.log.buys.push({ t: this.t, id: c.id, level: c.level, mc: c.price, why: c.why });
      if (this.log.firsts.purchase === null) this.log.firsts.purchase = this.t;
      n++;
      const item = CATALOG[CATALOG_INDEX.get(c.id)!];
      const thing = item.kind === 'unlock' || NEW_SYSTEMS.has(item.id) ? item.id : item.kind === 'cert' ? 'certificates' : item.stat === 'inletPermits' ? 'inlets' : '';
      if (thing && !this.seen.has(thing)) {
        this.seen.add(thing);
        read++;
      }
    }
    // the visit's time and the reading, with the locker open (the world runs on under it)
    if (opened) {
      await this.stand(this.m.visitBase + this.m.visitPer * n, 'catalog');
      await this.stand(this.m.readPause * read, 'reading');
      read = 0;
      await this.closeCatalog();
    }
    // perks, at the board beside the catalog
    const perk = await this.page.evaluate(() => window.__hts!.advisePerk());
    if (perk) {
      const taken = await this.takePerks();
      if (taken > 0) {
        if (!this.seen.has('perks')) {
          this.seen.add('perks');
          read++;
        }
        await this.stand(this.m.visitBase + this.m.visitPer * taken, 'catalog');
      }
    }
    await this.stand(this.m.readPause * read, 'reading');
  }

  /** Walk to the perk board, open it with E, click the perks the reference wants, close it with a click. */
  protected async takePerks(): Promise<number> {
    await this.walkToBoard();
    await this.press('KeyE');
    await this.frames(1, 1);
    if (this.snap.screen !== 'perks') throw new Error(`E at the board did not open it (screen ${this.snap.screen})`);
    await this.page.waitForFunction(() => document.pointerLockElement === null, null, { timeout: 10_000 });
    let taken = 0;
    for (let k = 0; k < 8; k++) {
      const id = await this.page.evaluate(() => window.__hts!.advisePerk());
      if (!id) break;
      const b = await this.page.locator(`[data-perk="${id}"]`).boundingBox();
      if (!b) throw new Error(`no perk button for ${id}`);
      await this.clickAt(b.x + b.width / 2, b.y + b.height / 2);
      await this.frames(1, 1);
      if (!this.snap.perks.includes(id)) throw new Error(`the click did not take the perk ${id}`);
      this.log.perks.push({ t: this.t, id });
      taken++;
    }
    const close = this.page.locator('.screen.perks .menu-close');
    const cb = await close.boundingBox();
    if (!cb) throw new Error('no close button on the perk board');
    await this.clickAt(cb.x + cb.width / 2, cb.y + cb.height / 2);
    await this.page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
    await this.frames(1, 1);
    return taken;
  }

  /** Stand in front of the perk board, inside its reach. */
  protected async walkToBoard(): Promise<void> {
    const board = { x: -1.75, y: 2.05 };
    const tu = wrapTau((board.x + 0.6) / R_MAJOR);
    const tv = (board.y - 0.9) / R_TUBE;
    for (let i = 0; i < 40; i++) {
      const p = this.snap.player;
      if (surfDist(p.u, p.v, tu, tv) < 0.4) break;
      await this.walk(tu, tv, false);
    }
    await this.halt();
  }

  private async doReturn(): Promise<void> {
    const p = this.snap.player;
    let tu = this.anchorU;
    let tv = this.anchorV;
    if (this.tile < 0) this.tile = await this.nextTile();
    if (this.tile >= 0) {
      const sp = [0, 0];
      this.standPoint(this.tile, sp);
      tu = sp[0];
      tv = sp[1];
    }
    if (surfDist(p.u, p.v, tu, tv) < 3) {
      this.goal = { k: 'work' };
      return;
    }
    await this.walk(tu, tv, true);
  }

  /** Walk over to the fly: walking close enough shoos it. */
  private async doFly(g: Extract<Goal, { k: 'fly' }>): Promise<void> {
    const s = this.snap;
    if (s.fly !== 1 || s.tick - g.since > 60 * 180) {
      this.goal = { k: 'return' };
      return;
    }
    await this.walk(s.flyAt[0], s.flyAt[1], true);
  }

  /**
   * Now and then: an inlet set down at the work once a permit is free and the nearest one is far (E takes
   * one out, the left button sets it down where the reticle is), and a shopping trip when one is due.
   */
  private async housekeeping(): Promise<boolean> {
    const s = this.snap;
    const p = s.player;
    let nearest = Infinity;
    let nearestIdx = 0;
    this.inletsAt.forEach(([u, v], i) => {
      const dd = surfDist(p.u, p.v, u, v);
      if (dd < nearest) {
        nearest = dd;
        nearestIdx = i;
      }
    });
    // once a second, as the reference does
    if (s.tick - this.housekeptAt < 60) return false;
    this.housekeptAt = s.tick;
    // a ticket that does not lie in the area: the reference swaps it away on the tickets screen, which these
    // hands have not learnt; none comes in the opening of the house seed, and a run that meets one stops here
    if (this.tix.swap !== null) throw new Error(`the reference player would swap ${this.tix.swap} away now: the hands do not swap tickets`);
    if (nearestIdx !== 0 && (await this.shopDue())) {
      await this.startPour(true);
      return true;
    }
    const placed = this.inletsAt.filter(([, , kind]) => kind === 1).length;
    if (this.tile >= 0 && nearest > PLACE_DIST && this.d.inletPermits - placed > 0) {
      await this.placeInlet();
      return true;
    }
    return false;
  }

  private housekeptAt = -1e9;

  /** Take out a permit with E and set the inlet down a step ahead with the left button. */
  protected async placeInlet(): Promise<void> {
    await this.placeWith(async () => {
      await this.press('KeyE');
      await this.frames(1, 1);
      await this.page.mouse.click(this.x, this.y);
      this.log.events.clicks++;
    });
  }

  /** Look at the frosting a step ahead, take out a permit and set the inlet down (`act`), and see where it went. */
  protected async placeWith(act: () => Promise<void>): Promise<void> {
    await this.halt();
    await this.letGo();
    const before = this.inletsAt.length;
    // look at the frosting a metre and a half ahead
    await this.turnTo(this.snap.camera.yaw, -Math.atan2(EYE_HEIGHT, 1.5));
    await this.frames(1, 1);
    await act();
    await this.frames(1, 1);
    if (this.inletsAt.length !== before + 1) {
      // refused here (too near something): try again a little further on later
      this.housekeptAt = this.snap.tick;
      return;
    }
    this.log.inletsPlaced++;
    const [u, v] = this.inletsAt[this.inletsAt.length - 1];
    this.setAnchor(u, v);
    await this.stand(this.m.visitPer, 'placing');
  }

  /** Removed, earned (mc) and purchases made so far. */
  totals(): { removed: number; earned: number; purchases: number } {
    const s = this.snap;
    const purchases = Object.values(s.levels).reduce((a, b) => a + b, 0);
    return { removed: TOTAL - s.remaining, earned: s.earned, purchases };
  }
}

