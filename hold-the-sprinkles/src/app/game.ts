// The game loop. The simulation steps at a fixed 60 Hz from an accumulator; the
// camera turns at display rate; position is interpolated between ticks. Events
// from each tick go to the renderer, the sound and the HUD, which only react.

import { EYE_HEIGHT } from '../sim/geom.ts';
import { atPass } from '../sim/catalog.ts';
import { newGustPlan, planGust } from '../sim/fan.ts';
import { inletInReach } from '../sim/inlets.ts';
import { DT, TICK_HZ, attachSim, clearDirty, clearFx, createSim, neutralInput, type GameState, type InputFrame, type Sim, type SimEvent } from '../sim/state.ts';
import { secondHelping } from '../sim/seconds.ts';
import { applyCommand, refreshDerived, step, type Command } from '../sim/step.ts';
import type { World } from '../sim/worldgen.ts';
import { FEEDBACK } from '../content/feedback.ts';
import { SPAWN } from '../content/pass.ts';
import { PLATE_DONUT } from '../content/plates.ts';
import { TOOL_FAN, TOOL_RIDE, TOOLS } from '../content/tools.ts';
import { TRAVEL } from '../content/travel.ts';
import type { AudioEngine } from '../audio/engine.ts';
import { setPlate } from '../i18n/index.ts';
import type { Sfx } from '../audio/sfx.ts';
import type { Jukebox } from '../audio/jukebox.ts';
import type { Input } from '../platform/input.ts';
import { effectiveMusic, type SettingsStore } from '../platform/settings.ts';
import type { GameRenderer, View } from '../render/renderer.ts';
import type { Hud, HudFrame } from '../ui/hud.ts';
import { actionMark, padMark } from '../ui/dom.ts';
import { lastPrompt } from '../ui/lastonedata.ts';
import { Ceremonies } from '../ui/milestonedata.ts';
import type { Controls } from './controls.ts';
import { ForkTicks } from './forkticks.ts';
import { Interact } from './interact.ts';
import { BEAT_DOWN, BEAT_LIFT, BEAT_RECEIPT, BEAT_TICKET, EndingClock } from './ending.ts';
import { FinaleClock } from './finale.ts';
import { COLD_DONE, COLD_HAND, COLD_LIFT, COLD_PRINT, COLD_STAMP, COLD_TALLY, ColdOpenClock } from './coldopen.ts';
import { DripClock, FlyClock } from './moments.ts';
import { PHOTO, PhotoCamera } from './photomode.ts';
import type { UiMemory } from './save.ts';
import type { PerfReading } from '../ui/perf.ts';
import { InstanceCount } from '../render/instances.ts';

const AUTOSAVE_SECONDS = 30;
/** Seconds between drawn frames while quiet. */
const QUIET_FRAME = 0.125;
/** After a purchase or a milestone the game is saved this soon (a held buy button saves once, at the end). */
const SAVE_AFTER_BUY = 1.5;
/** A milestone's full ceremony holds the world still for this long, seconds (the feedback table's hit-pause). */
export const HIT_PAUSE = 0.08;
/** A find picked up slows the world to this share of its speed for this long, display seconds (the feedback table). */
export const FIND_SLOW = 0.6;
export const FIND_SLOW_SECONDS = 0.6;

function wrapPi(a: number): number {
  return a - 2 * Math.PI * Math.floor(a / (2 * Math.PI) + 0.5);
}

/** A frame for the heads-up display with nothing in it yet but the game. */
function hudFrameOf(sim: Sim): HudFrame {
  return {
    sim,
    dt: 0,
    atInlet: -1,
    autoPour: false,
    pad: false,
    interactGlyph: '',
    forkGlyph: '',
    gustGlyph: '',
    reticleX: 0,
    reticleY: 0,
    reducedMotion: false,
    centreDot: false,
    highContrast: false,
    shiftClock: null,
    perf: null,
    useGlyph: '',
    catalogGlyph: '',
    tweezersGlyph: '',
    placeGlyph: '',
    putAwayGlyph: '',
    last: null,
    target: null,
    looked: false,
    placing: null,
    placeWhy: null,
    atCatalog: false,
    laneLocked: false,
    third: false,
    fan: null,
    trip: 0,
    tripT: 0,
    yaw: 0,
    waypoint: null,
    hush: false,
    bellDue: false,
    staging: false,
    lookUp: false,
    music: '',
    lastTicket: false,
    cold: null,
  };
}

export interface GameParts {
  renderer: GameRenderer;
  input: Input;
  controls: Controls;
  hud: Hud;
  audio: AudioEngine;
  sfx: Sfx;
  settings: SettingsStore;
  /** Write the open shift (the shift manager); absent while no shift is open. */
  saveShift?: () => Promise<boolean>;
  /** Other listeners for simulation events (screens). */
  listeners?: ((ev: SimEvent, sim: Sim) => void)[];
  /** True while a screen is open over the world. */
  screenOpen?: () => boolean;
  /** Where the title's time cards begin (View.titleCards), for its picture. */
  titleCards?: () => number;
  /** Interface memory to store with the save. */
  uiMemory?: () => UiMemory;
  /** The Supply Locker has been opened at least once in this shift. */
  lockerSeen?: () => boolean;
  /** Once per display frame, before anything of it is done or drawn; `now` is when it began (performance.now()). */
  onFrameStart?: (now: number) => void;
  /** Once per display frame, after the HUD (screens over the world). */
  onFrame?: (dt: number) => void;
  /** The jukebox's band (absent in tests that build a game without one). */
  music?: Jukebox;
  /** A new shift's cold open has played to its end: control begins (the entry point hands it over). */
  coldDone?: () => void;
}

export class Game {
  sim: Sim;
  readonly parts: GameParts;
  /** False while a menu that stops the world is open (none in M1) or the window is blurred with pause-on-blur. */
  running = true;
  /** Ticks stepped since boot, and commands applied, for the run log. */
  ticks = 0;
  readonly commandLog: { tick: number; cmd: Command }[] = [];
  /** What Interact does here, and placement mode. */
  readonly interact = new Interact();
  /** How big each milestone's ceremony is (a second one within a minute gets only a flourish). */
  readonly ceremonies = new Ceremonies();
  /** Seconds the world still holds still after a milestone (the hit-pause); the camera turns meanwhile. */
  private hitPause = 0;
  /** Display seconds the world still runs slowed after a find was picked up. */
  private slowFor = 0;
  /** The waypoint set on the map (interface state, saved with the shift's interface memory). */
  waypoint: { u: number; v: number } | null = null;
  /** The player's position before and after the last tick, for interpolation. */
  private prevU = 0;
  private prevV = 0;
  private prevHop = 0;
  private prevRideYaw = 0;
  /** 0 in first person, 1 behind the Glazier; eased while climbing on or off. */
  private third = 0;
  private acc = 0;
  private last = -1;
  private readonly inp: InputFrame = neutralInput();
  private saveIn = AUTOSAVE_SECONDS;
  private raf = 0;
  /** Set by tests that drive the clock themselves. */
  manualClock = false;
  /**
   * Set by the whole-game test (test builds only): the hands that give each
   * tick its input in place of the controls. They send their commands through
   * the rules' own command interface; everything else is the game's. Null: the
   * controls.
   */
  autopilot: ((out: InputFrame) => void) | null = null;
  /**
   * Set by the whole-game test (test builds only): frames run without drawing
   * the picture (all the rest of the frame runs). The tiles changed meanwhile
   * are kept for the next frame that is drawn, which brings the picture up to date.
   */
  skipDraw = false;
  /** Nothing is being played (the title is up): draw a few frames a second, not sixty. */
  quiet = false;
  /** Draw every display frame though quiet (the benchmark behind the title; autoquality.ts). */
  fullRate = false;
  private quietFor = 0;
  /** The drip on its way and the housefly: one clock each for the picture and the sound (before the view, which holds them). */
  readonly drip = new DripClock();
  readonly fly = new FlyClock();
  /** Photo mode: its camera while it is open (openPhoto), null otherwise. The world stands still meanwhile. */
  photo: PhotoCamera | null = null;
  private readonly photoCam = new PhotoCamera();
  private readonly view: View = {
    u: 0,
    v: 0,
    eye: EYE_HEIGHT,
    yaw: 0,
    pitch: 0,
    speed: 0,
    yawRate: 0,
    pitchRate: 0,
    aimYaw: 0,
    third: 0,
    orbit: 6,
    riding: false,
    rideYaw: 0,
    trip: 0,
    tripT: 0,
    tripU: 0,
    tripV: 0,
    fork: 0,
    forkHeat: 0,
    forkTick: false,
    sub: 0,
    drip: this.drip,
    fly: this.fly.pose,
    ending: -1,
    sinceBell: -1,
    lastTicket: false,
    fan: null,
    cold: null,
    title: -1,
    titleCards: 1,
    covered: false,
    photo: null,
  };
  /** Where a gust would land now, while the Fan Remote is aimed (the view's `fan`). */
  private readonly fanPlan = newGustPlan();
  /** The fork's ticks: one clock for the sound and the hand. */
  readonly forkTicks = new ForkTicks();
  /** The silence after the last pluck and the bell that follows: one clock for the sound, the heads-up display and Interact. */
  readonly finale = new FinaleClock();
  /** The ending, staged: one clock for the hand and the plate, the sound, the last ticket and the receipt. */
  readonly ending = new EndingClock();
  /**
   * A new shift's cold open: one clock for the camera, the ticket, the counter and the sound. It runs on
   * display time while the world waits (the entry point keeps `running` false until control begins).
   */
  readonly coldOpen = new ColdOpenClock();
  private readonly aimOut = { yaw: 0, pitch: 0 };
  private readonly photoTurn = { x: 0, y: 0 };
  /** What the performance overlay reads each frame while it is on (reused). */
  private readonly perf: PerfReading = { frameMs: 0, workMs: 0, tickMs: 0, ticks: 0, quiet: false, calls: 0, triangles: 0, cpuMs: 0, instances: 0, pieces: 0, width: 0, height: 0, preset: '', scale: 100 };
  /** The instanced draws in the scenes, counted while the overlay is on. */
  private readonly instances = new InstanceCount();
  /**
   * The performance overlay's clocks: when this frame began and how long since the one before (read from the
   * clock the input is polled with, so it costs nothing while the overlay is off), and, only while it is on, the
   * time spent in the rules' step this frame and the whole of the last frame's work.
   */
  private frameAt = -1;
  private frameMs = 0;
  private timing = false;
  private tickMs = 0;
  private tickN = 0;
  private workMs = 0;
  /** What each frame hands to the heads-up display, made once and filled again every frame (job M7-10). */
  private readonly hudFrame: HudFrame;
  private readonly hudCold = { count: 0, counter: false, fade: 0, skip: '' };

  constructor(sim: Sim, parts: GameParts) {
    this.sim = sim;
    this.parts = parts;
    this.hudFrame = hudFrameOf(sim);
    parts.controls.owns = (tool) => {
      const u = TOOLS[tool]?.unlock;
      return u === null || (u !== undefined && this.sim.d[u] >= 1);
    };
    parts.controls.currentTool = () => this.sim.s.p.tool;
    this.syncPrev();
  }

  /**
   * Swap in another game (new shift, loaded save, test seed). It starts as on a page just opened: nothing the last
   * one had under way is seen, heard or read in it (job M7-18). Each part lets go of what it keeps from frame to
   * frame: the picture (renderer.ts setWorld), the sound (sfx.ts reset), the display (hud.ts newShift), and here
   * the glue's own. One saved in the middle of something (a pour, a gust, a drip, a ride) goes on with that.
   */
  setSim(sim: Sim, yaw: number, pitch: number, onTitle = false): void {
    this.sim = sim;
    refreshDerived(sim);
    this.parts.renderer.setWorld(sim);
    this.parts.sfx.reset(sim);
    this.parts.hud.newShift();
    this.parts.controls.setView(yaw, pitch);
    this.parts.controls.release();
    // a command meant for the game that was on screen does not carry over
    this.parts.controls.takeCommands();
    this.acc = 0;
    this.hitPause = 0;
    this.slowFor = 0;
    this.ceremonies.reset();
    this.drip.reset();
    this.fly.reset();
    this.finale.reset(sim);
    this.ending.reset(sim);
    this.coldOpen.stop();
    this.interact.cancel();
    this.waypoint = null;
    this.photo = null;
    this.parts.renderer.ownFov();
    // behind the Glazier, or not, from the first frame: the view does not travel there from the last game's
    this.third = this.thirdPerson() ? 1 : 0;
    this.syncPrev();
    // last, with the game in place: whoever shows text says it again when the plate's words are others. As the title's
    // picture no shift is on screen, and the words are the donut's.
    setPlate(onTitle ? PLATE_DONUT : sim.s.plate);
  }

  /** When the frame under way began (performance.now()). */
  get frameBegan(): number {
    return this.frameAt;
  }

  /**
   * A staged moment is on, whose picture nothing may change under way: the cold open, the last sprinkle alone in its
   * spotlight, the silence and the bell after it, the ending until its receipt is out.
   */
  get staged(): boolean {
    return this.coldOpen.active || (this.sim.s.lastOne >= 0 && this.sim.s.endTick < 0) || this.ending.staging;
  }

  /** The world runs slowed for a moment: a find is rising. */
  get slowed(): boolean {
    return this.slowFor > 0;
  }

  /** The player drives the Glazier, seen from behind it (settings). */
  private thirdPerson(): boolean {
    return this.sim.s.p.tool === TOOL_RIDE && this.parts.settings.s.rideCamera === 'third';
  }

  static newSim(world: World, plate?: number): Sim {
    const sim = createSim({ seed: world.seed, world, plate });
    refreshDerived(sim);
    return sim;
  }

  /** A Second Helping of `mode` on `world`, served as `plate`, after the finished shift `prev`. */
  static secondsSim(prev: GameState, world: World, mode: number, plate?: number): Sim {
    const sim = attachSim(world, secondHelping(prev, world, mode, plate));
    refreshDerived(sim);
    return sim;
  }

  static readonly SPAWN_YAW = SPAWN.yaw;
  static readonly SPAWN_PITCH = SPAWN.pitch;

  /**
   * Photo mode may open: at work or on a break, with nothing staged and nobody on their way (the cold open, the silence
   * before the bell, the ending until its receipt, a ride by tube or zipline, something being put down).
   */
  get photoAllowed(): boolean {
    return !this.quiet && !this.coldOpen.active && !this.ending.staging && this.finale.hush <= 0 && this.sim.s.p.travelT === 0 && this.interact.placing === null;
  }

  /** Photo mode opens: its camera starts from the eyes of the view as it was last drawn. */
  openPhoto(): void {
    const { controls, renderer } = this.parts;
    this.view.photo = null;
    const eye = renderer.eyeOf(this.view);
    controls.dropLook();
    this.photoCam.start(eye.at, eye.fwd, this.parts.settings.s.fov, this.view.u, this.view.v, this.view.riding);
    this.photo = this.photoCam;
  }

  closePhoto(): void {
    this.photo = null;
    this.parts.renderer.ownFov();
    this.parts.controls.dropLook();
  }

  /** Photo mode's camera this frame: the walking controls fly it, and it looks as the player looks. */
  private flyPhoto(cam: PhotoCamera, dt: number): void {
    const { input, controls, settings } = this.parts;
    controls.turnBy(dt, true, this.photoTurn);
    cam.look(this.photoTurn.x, this.photoTurn.y);
    // up and down: hop and sprint on the keyboard; on the pad, whose B goes back in every menu, the two triggers
    const pad = input.device === 'pad';
    const up = pad ? input.menuValue('use') - input.menuValue('steady') : input.menuValue('hop') - input.menuValue('sprint');
    const zoom = input.menuValue('toolNext') - input.menuValue('toolPrev');
    if (zoom !== 0) cam.zoom(Math.exp(Math.log(PHOTO.zoomRate) * zoom * dt));
    cam.fly(input.menuValue('moveF') - input.menuValue('moveB'), input.menuValue('moveR') - input.menuValue('moveL'), up, settings.s.speedLimit / 100, dt);
  }

  /** Make the drawn view start from the current state (after a load or a staged move). */
  syncPrev(): void {
    const p = this.sim.s.p;
    this.prevU = p.u;
    this.prevV = p.v;
    this.prevHop = p.hop;
    this.prevRideYaw = p.rideYaw;
  }

  start(): void {
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      if (this.manualClock) return;
      // never less than nothing: a browser may date a frame before the one it follows
      let dt = this.last < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, now - this.last) / 1000);
      this.last = now;
      if (this.quiet && !this.fullRate) {
        // A still picture behind the title: the gamepad is read every frame,
        // the world is drawn a few times a second (it is not moving).
        this.parts.input.poll(now);
        this.quietFor += dt;
        if (this.quietFor < QUIET_FRAME) return;
        dt = Math.min(0.1, this.quietFor);
        this.quietFor = 0;
      }
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  /**
   * One simulation tick with a given input instead of the controls' (test
   * staging only: screenshots of effects need the events to reach the renderer).
   */
  scriptedTick(input: InputFrame): void {
    this.tick(input);
  }

  /** One simulation tick with the controls' current input. */
  private tick(scripted?: InputFrame): void {
    const sim = this.sim;
    const { controls, renderer, sfx, hud } = this.parts;
    const cmds = controls.takeCommands();
    for (let i = 0; i < cmds.length; i++) {
      const cmd = cmds[i];
      const ok = applyCommand(sim, cmd);
      this.commandLog.push({ tick: sim.s.tick, cmd });
      if (this.commandLog.length > 4096) this.commandLog.shift();
      if (ok && cmd.t === 'buy') this.saveIn = Math.min(this.saveIn, SAVE_AFTER_BUY);
    }
    if (scripted) Object.assign(this.inp, scripted);
    else if (this.autopilot) this.autopilot(this.inp);
    else controls.frame(this.inp);
    this.syncPrev();
    if (this.timing) {
      // the rules' cost, timed from outside them (sim/ never reads a clock)
      const t0 = performance.now();
      step(sim, this.inp);
      this.tickMs += performance.now() - t0;
      this.tickN++;
    } else step(sim, this.inp);
    this.ticks++;
    const extra = this.parts.listeners;
    for (let i = 0; i < sim.ev.length; i++) {
      const ev = sim.ev[i];
      renderer.onEvent(sim, ev);
      this.fly.event(ev, sim);
      this.finale.event(ev);
      this.ending.event(ev);
      sfx.event(ev, sim);
      hud.event(ev, sim);
      if (extra) for (const fn of extra) fn(ev, sim);
      if (ev.t === 'milestone') this.ceremony(ev.index);
      // out of a tube or off the zipline: the view is there at once, not on its way there from where the trip began
      if (ev.t === 'travelEnd') this.syncPrev();
      // a find picked up: time slows for a moment while it rises (not with reduced motion)
      if (ev.t === 'find' && !this.parts.settings.s.reducedMotion) this.slowFor = FIND_SLOW_SECONDS;
      // milestones (and certificates and finished zones) are saved soon after, like purchases; so is a perk
      // taken or put back, a find picked up, a plaque earned and the Staff Party Fund opening
      if (ev.t === 'cert' || ev.t === 'zoneDone' || ev.t === 'milestone' || ev.t === 'perk' || ev.t === 'find' || ev.t === 'achievement' || ev.t === 'fundOpen') this.saveIn = Math.min(this.saveIn, SAVE_AFTER_BUY);
    }
    sim.ev.length = 0;
  }

  /**
   * A milestone was passed: the game decides its ceremony once, so the heads-up
   * display and the sound agree. The full one also holds the world still for a
   * moment (not with reduced motion).
   */
  private ceremony(index: number): void {
    const kind = this.ceremonies.next(this.sim.s.tick);
    const reduced = this.parts.settings.s.reducedMotion;
    this.parts.hud.milestone(index, kind, reduced);
    this.parts.sfx.milestone(kind);
    if (kind === 'full' && !reduced) this.hitPause = HIT_PAUSE;
    // the full ceremony shakes the view at the feedback table's tier (the Screen shake setting scales it)
    if (kind === 'full') this.parts.renderer.shake.tier(FEEDBACK.milestone.shake);
  }

  /** Everything that happens in one display frame of dt seconds. */
  frame(dt: number): void {
    const { input, controls, renderer, hud, sfx, settings } = this.parts;
    const now = performance.now();
    this.parts.onFrameStart?.(now);
    input.poll(now);
    this.frameMs = this.frameAt < 0 ? 0 : now - this.frameAt;
    this.frameAt = now;
    this.timing = settings.s.perfOverlay;
    this.tickMs = 0;
    this.tickN = 0;
    // Steady Hands' edge is the view's own: the field of view and the window's shape as drawn
    const tanV = Math.tan((renderer.camera.fov * Math.PI) / 360);
    const tanH = tanV * renderer.camera.aspect;
    controls.viewTanV = tanV;
    controls.viewTanH = tanH;
    // photo mode: the view is its camera's, the player's own stays as it was, and time stands still for all that is drawn
    const photo = this.photo;
    if (photo) this.flyPhoto(photo, dt);
    else controls.updateLook(dt);
    // during a hit-pause the world (the rules and the effects) holds still; the camera still turns
    const held = this.running && this.hitPause > 0;
    // after a find, the world (the rules and the effects) runs slowed for a moment; the camera does not
    const slowed = this.running && !held && this.slowFor > 0;
    if (slowed) this.slowFor -= dt;
    const worldDt = held || photo ? 0 : slowed ? dt * FIND_SLOW : dt;
    if (held) this.hitPause -= dt;
    else if (this.running) {
      this.acc = Math.min(this.acc + worldDt, 0.25);
      let n = 0;
      // a milestone's hit-pause starts at once: the ticks still owed wait for it
      while (this.acc >= DT && this.hitPause <= 0) {
        this.tick();
        this.acc -= DT;
        n++;
      }
      if (n > 0) controls.spendLatches();
    }
    const s = this.sim.s;
    const p = s.p;
    const st = settings.s;
    const a = this.running ? this.acc / DT : 1;
    const v = this.view;
    const riding = p.tool === TOOL_RIDE;
    // with camera recentring on (off by default), the view swings round behind the Glazier as it drives
    if (riding && !photo && st.rideRecentre && Math.abs(p.rideV) > 0.5 && p.travelT === 0) controls.recentre(p.rideYaw, dt);
    v.u = this.prevU + wrapPi(p.u - this.prevU) * a;
    v.v = this.prevV + (p.v - this.prevV) * a;
    v.eye = EYE_HEIGHT + this.prevHop + (p.hop - this.prevHop) * a;
    v.yaw = controls.yaw;
    v.pitch = controls.pitch;
    v.speed = riding ? Math.abs(p.rideV) : Math.sqrt(p.ve * p.ve + p.vs * p.vs);
    v.yawRate = controls.yawRate;
    v.pitchRate = controls.pitchRate;
    controls.aim(this.aimOut);
    v.aimYaw = this.aimOut.yaw;
    // the Fan Remote is aimed with it in hand, or from the Glazier's seat: where a gust would land now
    const fanAimed = this.sim.d.fanUnlocked >= 1 && p.travelT === 0 && s.lastOne < 0 && (p.tool === TOOL_FAN || riding);
    if (fanAimed) planGust(this.sim, this.aimOut.yaw, this.aimOut.pitch, this.fanPlan);
    v.fan = fanAimed ? this.fanPlan : null;
    v.rideYaw = this.prevRideYaw + wrapPi(p.rideYaw - this.prevRideYaw) * a;
    v.riding = riding;
    // the fork ticks while the world runs, faster the warmer it is; the hand twitches on the tick it plays
    const fork = this.sim.fork;
    v.fork = fork.out ? 1 : 0;
    v.forkHeat = fork.heat;
    v.forkTick = this.running && !held && this.forkTicks.update(worldDt, fork);
    if (v.forkTick) sfx.forkTick(fork.heat);
    // the drip on its way (heard to fall as the drop lets go) and the housefly (heard while its wings beat)
    v.sub = a;
    if (this.drip.update(this.sim, a) && this.running && !held) sfx.dripFalls(this.drip.u, this.drip.v, p.u, p.v);
    this.fly.update(worldDt, this.sim);
    // after the last pluck: silence, then the bell rings by itself (while the world runs: a break holds it)
    if (this.running && !held && this.finale.update(worldDt)) sfx.bellCall();
    sfx.hush(this.finale.hush > 0);
    // the band hears how far the shift has come, and falls silent with everything else
    this.parts.music?.update(this.sim, this.finale.hush > 0);
    // the ending, staged: the plate taken up and set down, the last ticket, then the receipt (while the world runs)
    if (this.running && !held) {
      const beats = this.ending.update(worldDt, v.pitch);
      if (beats & BEAT_LIFT) sfx.ending('lift');
      if (beats & BEAT_DOWN) sfx.ending('down');
      if (beats & BEAT_TICKET) sfx.ending('ticket');
      if (beats & BEAT_RECEIPT) sfx.ending('receipt');
    }
    v.ending = this.ending.t;
    v.sinceBell = this.ending.sinceBell;
    v.lastTicket = this.ending.ticket;
    // a new shift's cold open: the beats in the ear, and control handed over at its end
    let coldDone = false;
    if (this.coldOpen.active) {
      const beats = this.coldOpen.update(dt);
      if (beats & COLD_PRINT) sfx.coldOpen('print');
      if (beats & COLD_STAMP) sfx.coldOpen('stamp');
      if (beats & COLD_LIFT) sfx.coldOpen('lift');
      if (beats & COLD_TALLY) sfx.coldOpen('tally');
      if (beats & COLD_HAND) sfx.coldOpen('hand');
      coldDone = (beats & COLD_DONE) !== 0;
    }
    v.cold = this.coldOpen.active ? this.coldOpen.view : null;
    // the title's picture has a camera of its own, which drifts from where it stands as the title comes up
    v.title = this.quiet ? Math.max(0, v.title) + dt : -1;
    if (v.title >= 0) v.titleCards = this.parts.titleCards?.() ?? 1;
    const thirdTo = this.thirdPerson() ? 1 : 0;
    if (!photo) this.third = st.reducedMotion ? thirdTo : thirdTo > this.third ? Math.min(thirdTo, this.third + dt / 0.35) : Math.max(thirdTo, this.third - dt / 0.35);
    v.third = this.third;
    v.orbit = 4.6 + this.sim.d.deckWidth * 0.55;
    if (p.travelT > 0) {
      const total = p.travelKind === 0 ? TRAVEL.tubeTicks : TRAVEL.zipTicks;
      const fade = st.reducedMotion || st.tubeFade;
      v.trip = fade ? 3 : p.travelKind === 0 ? 1 : 2;
      v.tripT = Math.min(1, Math.max(0, 1 - (p.travelT - a) / total));
      v.tripU = p.travelU;
      v.tripV = p.travelV;
      // Half way through a tube, or a plain fade, nothing of the world can be seen: from there on the view is at the
      // far end, so the picture that comes up is of the place the trip goes to. (The zipline's camera crosses the
      // hole itself, from the view's place: renderer.ts, zipCamera.)
      if (v.trip !== 2 && v.tripT >= 0.5) {
        v.u = v.tripU;
        v.v = v.tripV;
      }
    } else {
      v.trip = 0;
      v.tripT = 0;
    }
    v.photo = photo;
    // (in the tube, or a trip's fade, the world is not what is seen either)
    v.covered = v.title >= 0 || v.cold !== null || v.trip === 1 || v.trip === 3 || hud.overlayShown !== 'none' || (this.parts.screenOpen?.() ?? false);
    if (!this.skipDraw) {
      renderer.frame(this.sim, v, worldDt);
      clearDirty(this.sim);
    }
    clearFx(this.sim);

    const it = this.interact;
    it.update(this.sim, this.aimOut.yaw, this.aimOut.pitch, this.ending.staging);
    controls.suppressUse = it.placing !== null;
    renderer.setGhost(it.ghost.on ? it.placing : null, it.ghost.u, it.ghost.v, it.ghost.ok, it.ghost.radius);
    renderer.setLockerCall(this.parts.lockerSeen ? !this.parts.lockerSeen() : false);
    const w = window.innerWidth;
    const h = window.innerHeight;
    // the caps the prompts name, of the device used last (dom.ts actionMark): a key's, or the gamepad's
    const pad = input.device === 'pad';
    const f = this.hudFrame;
    f.sim = this.sim;
    // (photo mode: the display is away, and what it was saying waits for it)
    f.dt = photo ? 0 : dt;
    f.atInlet = s.pouchN > 0 ? inletInReach(this.sim) : -1;
    f.autoPour = st.autoPour;
    f.pad = pad;
    f.interactGlyph = actionMark(input, 'interact');
    f.forkGlyph = actionMark(input, 'fork');
    f.gustGlyph = pad ? '' : actionMark(input, 'gust');
    f.reticleX = (Math.tan(controls.reticleX) / tanH) * (w / 2);
    f.reticleY = (-Math.tan(controls.reticleY) / tanV) * (h / 2);
    f.reducedMotion = st.reducedMotion;
    f.centreDot = st.centreDot;
    f.highContrast = st.highContrastReticle;
    // the shift clock is the rules' tick, which credited away time also moves (sim/history.ts passTicks);
    // it stops at the bell
    f.shiftClock = st.shiftClock ? (s.endTick >= 0 ? s.endTick : s.tick) / TICK_HZ : null;
    f.perf = st.perfOverlay ? this.perfReading() : null;
    f.useGlyph = actionMark(input, 'use');
    f.catalogGlyph = actionMark(input, 'catalog');
    f.tweezersGlyph = actionMark(input, input.boundHere('tool1') ? 'tool1' : 'toolPrev');
    // placing: on a gamepad the South button sets the thing down and the East puts it away (main.ts), as A and
    // B accept and go back in every menu; on the keyboard and mouse, Use and Interact
    f.placeGlyph = pad ? f.interactGlyph : f.useGlyph;
    f.putAwayGlyph = pad ? actionMark(input, 'hop') : f.interactGlyph;
    f.last = lastPrompt(this.sim, this.aimOut.yaw, this.aimOut.pitch);
    f.target = it.target;
    f.looked = it.looked;
    f.placing = it.placing;
    f.placeWhy = it.placing && it.ghost.why ? it.ghost.why : null;
    // the key's reminder shows at the Pass; with the pager the key works anywhere, but a
    // reminder that never left the screen would say nothing
    f.atCatalog = atPass(this.sim) && !(this.parts.screenOpen?.() ?? false);
    f.laneLocked = controls.laneLocked;
    f.third = v.third > 0.5;
    f.fan = v.fan;
    f.trip = v.trip;
    f.tripT = v.tripT;
    f.yaw = controls.yaw;
    f.waypoint = this.waypoint;
    f.hush = this.finale.hush > 0;
    f.bellDue = this.finale.bellDue;
    f.staging = this.ending.staging;
    f.lookUp = this.ending.waiting;
    f.music = effectiveMusic(st);
    f.lastTicket = this.ending.ticket;
    if (this.coldOpen.active) {
      const c = this.hudCold;
      c.count = this.coldOpen.count;
      c.counter = this.coldOpen.counterUp;
      c.fade = this.coldOpen.fade;
      c.skip = pad ? padMark('A') : f.useGlyph;
      f.cold = c;
    } else f.cold = null;
    hud.update(f);
    sfx.frame(this.sim, dt, this.running && !this.quiet);
    sfx.fly(this.fly.pose, p.u, p.v, dt, this.running && !this.quiet && !held);
    this.parts.onFrame?.(dt);
    if (coldDone) this.parts.coldDone?.();

    if (this.running) {
      this.saveIn -= dt;
      if (this.saveIn <= 0) {
        this.saveIn = AUTOSAVE_SECONDS;
        void this.save();
      }
    }
    if (this.timing) this.workMs = performance.now() - now;
  }

  private perfReading(): PerfReading {
    const r = this.parts.renderer;
    const out = this.perf;
    out.frameMs = this.frameMs;
    out.workMs = this.workMs;
    out.tickMs = this.tickMs;
    out.ticks = this.tickN;
    out.quiet = this.quiet;
    out.calls = r.stats.calls;
    out.triangles = r.stats.triangles;
    out.cpuMs = r.stats.cpuMs;
    this.instances.count(r.scene, r.hand.scene);
    out.instances = this.instances.n;
    out.pieces = r.stats.instances;
    out.width = r.canvas.width;
    out.height = r.canvas.height;
    out.preset = r.preset;
    out.scale = r.scaleInUse;
    return out;
  }

  save(): Promise<boolean> {
    this.saveIn = AUTOSAVE_SECONDS;
    return this.parts.saveShift ? this.parts.saveShift() : Promise.resolve(false);
  }

  /** What a save keeps besides the simulation: where the camera looks, what the interface remembers. */
  extras(): { yaw: number; pitch: number; ui?: UiMemory } {
    return { yaw: this.parts.controls.yaw, pitch: this.parts.controls.pitch, ui: this.parts.uiMemory?.() };
  }
}
