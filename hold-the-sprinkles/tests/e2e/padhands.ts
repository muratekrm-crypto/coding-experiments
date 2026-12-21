// The reference player's hands on a gamepad (VER-033; docs/SPEC.md, "Verification": "A second test completes the
// same opening with a stub gamepad, menus included."). The same player as hands.ts, with the same plan and the same
// human time; only the real input changes, to the stub pad's (pad.ts) and nothing else, no key, no click:
//
// - the left stick walks (pushed forward, or back to step back) and its click sprints;
// - the right stick turns the view: for a turn, it is pushed for one frame by exactly as much as that frame's
//   time turns the view through the angle wanted (the player's own settings: no dead zone, a straight response
//   curve, both stick speeds at their highest), and let go. A turn larger than one frame of the step can make
//   takes frames of its own first, at full tilt, a quarter second at most each: they are the pad player's time
//   to turn, counted as the step's;
// - the right trigger uses the tool; the bumpers change tools;
// - A clocks in on the card and skips the cold open; at the Pass Y opens the Supply Locker, the bumpers choose
//   its page, the d-pad its row and A buys; B closes it, straight back to work (a pad needs no pointer); A at
//   the perk board opens it, the d-pad goes to the perk the reference wants, A takes it and B closes the board;
//   A takes out a permit and A sets the inlet down where the reticle is.
//
// A press is the button down for one frame and up for the next (a tick each).

import { STICK_PITCH_SHARE, STICK_RAD_PER_SEC } from '../../src/app/controls.ts';
import { CATALOG, CATALOG_INDEX } from '../../src/content/catalog.ts';
import { Hands, type PadState } from './hands.ts';
import { AXIS, PAD } from './pad.ts';

/** The player's stick settings: the fastest turn, and the stick read as it stands (pad.ts sets the pad, not these). */
export const PAD_SETTINGS = { deadZone: 0, stickCurve: 1, stickSensX: 200, stickSensY: 200 } as const;
/** The most ticks a frame of turning takes (the game's own frame carries at most a quarter second). */
const TURN_FRAME = 15;
const PITCH_LO = -1.44;
const PITCH_HI = 1.19;
/** Radians a second the view turns with the right stick at full tilt, sideways and up or down. */
const YAW_RATE = STICK_RAD_PER_SEC * (PAD_SETTINGS.stickSensX / 50);
const PITCH_RATE = STICK_RAD_PER_SEC * STICK_PITCH_SHARE * (PAD_SETTINGS.stickSensY / 50);

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

export class PadHands extends Hands {
  /** The pad as it is held between frames: the left stick's push forward (-1) or back (+1), sprint, the use trigger. */
  private walkY = 0;
  private sprint = 0;
  private trigger = 0;
  /** A turn asked for, made in the next frame (and frames of its own before it, if it is too large for one). */
  private aim: { yaw: number; pitch: number | null } | null = null;

  /** The pad as held: the left stick, its click and the use trigger (the right stick rests). */
  private holding(): PadState {
    // every other button up (a press let go)
    const buttons: Record<number, number> = {};
    for (let b = 0; b <= PAD.RIGHT; b++) buttons[b] = 0;
    buttons[PAD.LS] = this.sprint;
    buttons[PAD.RT] = this.trigger;
    return { buttons, axes: { [AXIS.LX]: 0, [AXIS.LY]: this.walkY, [AXIS.RX]: 0, [AXIS.RY]: 0 } };
  }

  private count(): void {
    this.log.events.pad = (this.log.events.pad ?? 0) + 1;
  }

  /** What is left of the turn asked for: (yaw, pitch) in radians. */
  private left(): { yaw: number; pitch: number } {
    const cam = this.snap.camera;
    const a = this.aim!;
    return { yaw: wrap(a.yaw - cam.yaw), pitch: a.pitch === null ? 0 : clamp(a.pitch, PITCH_LO, PITCH_HI) - cam.pitch };
  }

  /**
   * The right stick's push that turns the view by (yaw, pitch) in a frame of `k` ticks: the view turns left (yaw up)
   * with the stick pushed left, and looks up with it pushed up (controls.ts, updateLook). Its length is more than 1
   * when the frame is too short for the turn.
   */
  private static push(yaw: number, pitch: number, k: number): { x: number; y: number } {
    const dt = k / 60;
    return { x: -yaw / (YAW_RATE * dt), y: -pitch / (PITCH_RATE * dt) };
  }

  protected override async frames(k: number, n: number, dwell = false): Promise<void> {
    if (n > 0 && this.aim) {
      const rest = { axes: { [AXIS.RX]: 0, [AXIS.RY]: 0 } };
      // too far for one frame of k ticks: turn at full tilt first, in frames of its own (the pad player's time to turn)
      for (let i = 0; i < 20; i++) {
        const d = this.left();
        const ticks = Math.ceil(60 * Math.hypot(d.yaw / YAW_RATE, d.pitch / PITCH_RATE) - 1e-6);
        if (ticks <= k) break;
        const j = Math.min(TURN_FRAME, ticks - k);
        const q = PadHands.push(d.yaw, d.pitch, j);
        const m = Math.max(1, Math.hypot(q.x, q.y));
        this.count();
        await this.framesWith(j, 1, dwell, this.stick(q.x / m, q.y / m), rest);
      }
      const d = this.left();
      this.aim = null;
      if (Math.abs(d.yaw) > 1e-6 || Math.abs(d.pitch) > 1e-6) {
        const p = PadHands.push(d.yaw, d.pitch, k);
        const m = Math.max(1, Math.hypot(p.x, p.y));
        this.count();
        await this.framesWith(k, 1, dwell, this.stick(p.x / m, p.y / m), rest);
        if (--n === 0) return;
      }
    }
    await this.framesWith(k, n, dwell, this.holding(), null);
  }

  /** The pad as held, the right stick pushed to (x, y). */
  private stick(x: number, y: number): PadState {
    const s = this.holding();
    s.axes![AXIS.RX] = x;
    s.axes![AXIS.RY] = y;
    return s;
  }

  /** A press of a button: down for a frame (a tick), up for the next. */
  protected async padPress(button: number): Promise<void> {
    // a turn asked for comes first, as the mouse's movement does
    if (this.aim) await this.frames(1, 1);
    this.count();
    const down = this.holding();
    down.buttons![button] = 1;
    await this.framesWith(1, 1, false, down, null);
    await this.framesWith(1, 1, false, this.holding(), null);
  }

  // --- the real input, on the pad ---------------------------------------------------------------------------------

  protected override async key(code: string, down: boolean): Promise<void> {
    const before = `${this.walkY}|${this.sprint}`;
    if (code === 'KeyW') this.walkY = down ? -1 : this.walkY === -1 ? 0 : this.walkY;
    else if (code === 'KeyS') this.walkY = down ? 1 : this.walkY === 1 ? 0 : this.walkY;
    else if (code === 'ShiftLeft') this.sprint = down ? 1 : 0;
    else throw new Error(`the pad hands have no button for the key ${code}`);
    if (`${this.walkY}|${this.sprint}` !== before) this.count();
  }

  protected override async press(code: string): Promise<void> {
    throw new Error(`the pad hands do not press keys (${code})`);
  }

  protected override async use(down: boolean): Promise<void> {
    const v = down ? 1 : 0;
    if (v === this.trigger) return;
    this.trigger = v;
    this.count();
  }

  override async letGo(): Promise<void> {
    if (this.walkY !== 0 || this.sprint !== 0 || this.trigger !== 0) this.count();
    this.walkY = 0;
    this.sprint = 0;
    this.trigger = 0;
  }

  protected override async turnTo(yaw: number, pitch: number | null): Promise<void> {
    this.aim = { yaw, pitch };
  }

  protected override async centrePointer(): Promise<void> {
    // nothing to put anywhere: the pad has no pointer
  }

  /** The bumpers: the next tool (RB) until the one wanted is in hand. */
  protected override async selectTool(tool: number): Promise<void> {
    for (let i = 0; i < 8 && this.snap.tool !== tool; i++) await this.padPress(PAD.RB);
    if (this.snap.tool !== tool) throw new Error(`RB did not bring tool ${tool} to hand (holding ${this.snap.tool})`);
  }

  /**
   * Clock in with A on the card: on a page that asks for the cold open, it plays, and A skips it (the world has
   * waited at tick 0). The display clock is frozen first: frames come from the test.
   */
  override async clockIn(): Promise<void> {
    await this.page.evaluate(() => window.__hts!.freeze(true));
    await this.padPress(PAD.A);
    const cold = await this.page.evaluate(() => {
      const s = window.__hts!.state();
      return { on: s.cold !== null, tick: s.tick as number };
    });
    if (cold.on) {
      if (cold.tick !== 0) throw new Error(`the world ran during the cold open: tick ${cold.tick}`);
      await this.padPress(PAD.A);
      const after = await this.page.evaluate(() => window.__hts!.state().cold);
      if (after !== null) throw new Error('A did not skip the cold open');
    }
    if (this.snap.overlay !== 'none' || this.snap.screen !== null) throw new Error(`not at work after clocking in: overlay ${this.snap.overlay}`);
    await this.afterClockIn();
  }

  /** The Supply Locker at the Pass: Y (North). */
  protected override async openCatalog(): Promise<void> {
    await this.letGo();
    await this.padPress(PAD.Y);
    if (this.snap.screen !== 'catalog') throw new Error(`Y did not open the Supply Locker (screen ${this.snap.screen})`);
  }

  /** B: the Supply Locker closes straight back to work. */
  protected override async closeCatalog(): Promise<void> {
    await this.padPress(PAD.B);
    if (this.snap.screen !== null || this.snap.overlay !== 'none') throw new Error(`B did not close the Supply Locker (screen ${this.snap.screen}, overlay ${this.snap.overlay})`);
  }

  /** The item's page with the bumpers, its row with the d-pad, and A. */
  protected override async clickBuy(id: string): Promise<void> {
    const item = CATALOG[CATALOG_INDEX.get(id)!];
    for (let i = 0; i < 8; i++) {
      const page = await this.page.evaluate(() => document.querySelector<HTMLElement>('.catalog .menu-tab.current')?.dataset.branch ?? null);
      if (page === item.branch) break;
      await this.padPress(PAD.RB);
    }
    for (let i = 0; i < 80; i++) {
      const where = await this.page.evaluate((id) => {
        const rows = [...document.querySelectorAll<HTMLElement>('.catalog .menu-page:not(.hidden) .cat-row:not(.hidden)')];
        return { at: rows.findIndex((r) => r.classList.contains('focus')), want: rows.findIndex((r) => r.dataset.item === id) };
      }, id);
      if (where.want < 0) throw new Error(`no row for ${id} on its page`);
      if (where.at === where.want) {
        await this.padPress(PAD.A);
        return;
      }
      await this.padPress(where.at < where.want ? PAD.DOWN : PAD.UP);
    }
    throw new Error(`the d-pad did not reach ${id}`);
  }

  /** At the board: A opens it, the d-pad goes to each perk the reference wants and A takes it; B closes the board. */
  protected override async takePerks(): Promise<number> {
    await this.walkToBoard();
    await this.padPress(PAD.A);
    if (this.snap.screen !== 'perks') throw new Error(`A at the board did not open it (screen ${this.snap.screen})`);
    let taken = 0;
    for (let k = 0; k < 8; k++) {
      const id = await this.page.evaluate(() => window.__hts!.advisePerk());
      if (!id) break;
      for (let i = 0; i < 40; i++) {
        const where = await this.page.evaluate((id) => {
          const root = document.querySelector('.screen.perks')!;
          const all = [...root.querySelectorAll<HTMLElement>('button, [tabindex]:not([tabindex="-1"])')].filter((e) => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0);
          return { at: all.indexOf(document.activeElement as HTMLElement), want: all.findIndex((e) => e.dataset.perk === id) };
        }, id);
        if (where.want < 0) throw new Error(`no button for the perk ${id}`);
        if (where.at === where.want) break;
        await this.padPress(where.at < where.want ? PAD.DOWN : PAD.UP);
      }
      await this.padPress(PAD.A);
      if (!this.snap.perks.includes(id)) throw new Error(`A did not take the perk ${id}`);
      this.log.perks.push({ t: this.t, id });
      taken++;
    }
    await this.padPress(PAD.B);
    if (this.snap.screen !== null) throw new Error(`B did not close the perk board (screen ${this.snap.screen})`);
    return taken;
  }

  /** A takes out a permit (the prompt names it), and A again sets the inlet down where the reticle is. */
  protected override async placeInlet(): Promise<void> {
    await this.placeWith(async () => {
      await this.padPress(PAD.A);
      await this.padPress(PAD.A);
    });
  }
}
