// The game loop. The simulation steps at a fixed 60 Hz from an accumulator; the
// camera turns at display rate; position is interpolated between ticks. Events
// from each tick go to the renderer, the sound and the HUD, which only react.

import { EYE_HEIGHT } from '../sim/geom.ts';
import { inletInReach } from '../sim/inlets.ts';
import { DT, clearDirty, createSim, neutralInput, type InputFrame, type Sim } from '../sim/state.ts';
import { applyCommand, refreshDerived, step, type Command } from '../sim/step.ts';
import type { World } from '../sim/worldgen.ts';
import { SPAWN } from '../content/pass.ts';
import type { AudioEngine } from '../audio/engine.ts';
import type { Sfx } from '../audio/sfx.ts';
import type { Input } from '../platform/input.ts';
import type { SettingsStore } from '../platform/settings.ts';
import type { GameRenderer, View } from '../render/renderer.ts';
import type { Hud } from '../ui/hud.ts';
import type { Controls } from './controls.ts';
import type { SaveManager } from './save.ts';

const AUTOSAVE_SECONDS = 30;

function wrapPi(a: number): number {
  return a - 2 * Math.PI * Math.floor(a / (2 * Math.PI) + 0.5);
}

export interface GameParts {
  renderer: GameRenderer;
  input: Input;
  controls: Controls;
  hud: Hud;
  audio: AudioEngine;
  sfx: Sfx;
  saves: SaveManager;
  settings: SettingsStore;
}

export class Game {
  sim: Sim;
  readonly parts: GameParts;
  /** False while a menu that stops the world is open (none in M1) or the window is blurred with pause-on-blur. */
  running = true;
  /** Ticks stepped since boot, and commands applied, for the run log. */
  ticks = 0;
  readonly commandLog: { tick: number; cmd: Command }[] = [];
  /** The player's position before and after the last tick, for interpolation. */
  private prevU = 0;
  private prevV = 0;
  private prevHop = 0;
  private acc = 0;
  private last = -1;
  private readonly inp: InputFrame = neutralInput();
  private saveIn = AUTOSAVE_SECONDS;
  private raf = 0;
  /** Set by tests that drive the clock themselves. */
  manualClock = false;
  private readonly view: View = { u: 0, v: 0, eye: EYE_HEIGHT, yaw: 0, pitch: 0, speed: 0, yawRate: 0, pitchRate: 0 };

  constructor(sim: Sim, parts: GameParts) {
    this.sim = sim;
    this.parts = parts;
    this.syncPrev();
  }

  /** Swap in another game (new shift, loaded save, test seed). */
  setSim(sim: Sim, yaw: number, pitch: number): void {
    this.sim = sim;
    refreshDerived(sim);
    this.parts.renderer.setWorld(sim);
    this.parts.controls.setView(yaw, pitch);
    this.parts.controls.release();
    this.acc = 0;
    this.syncPrev();
  }

  static newSim(world: World): Sim {
    const sim = createSim({ seed: world.seed, world });
    refreshDerived(sim);
    return sim;
  }

  static readonly SPAWN_YAW = SPAWN.yaw;

  /** Make the drawn view start from the current state (after a load or a staged move). */
  syncPrev(): void {
    const p = this.sim.s.p;
    this.prevU = p.u;
    this.prevV = p.v;
    this.prevHop = p.hop;
  }

  start(): void {
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      if (this.manualClock) return;
      const dt = this.last < 0 ? 1 / 60 : Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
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
    for (const cmd of controls.takeCommands()) {
      applyCommand(sim, cmd);
      this.commandLog.push({ tick: sim.s.tick, cmd });
      if (this.commandLog.length > 4096) this.commandLog.shift();
    }
    if (scripted) Object.assign(this.inp, scripted);
    else controls.frame(this.inp);
    this.syncPrev();
    step(sim, this.inp);
    this.ticks++;
    for (const ev of sim.ev) {
      renderer.onEvent(sim, ev);
      sfx.event(ev, sim);
      hud.event(ev);
    }
    sim.ev.length = 0;
  }

  /** Everything that happens in one display frame of dt seconds. */
  frame(dt: number): void {
    const { input, controls, renderer, hud, sfx, settings } = this.parts;
    input.poll(performance.now());
    controls.updateLook(dt);
    if (this.running) {
      this.acc = Math.min(this.acc + dt, 0.25);
      let n = 0;
      while (this.acc >= DT) {
        this.tick();
        this.acc -= DT;
        n++;
      }
      if (n > 0) controls.spendLatches();
    }
    const s = this.sim.s;
    const p = s.p;
    const a = this.running ? this.acc / DT : 1;
    const v = this.view;
    v.u = this.prevU + wrapPi(p.u - this.prevU) * a;
    v.v = this.prevV + (p.v - this.prevV) * a;
    v.eye = EYE_HEIGHT + this.prevHop + (p.hop - this.prevHop) * a;
    v.yaw = controls.yaw;
    v.pitch = controls.pitch;
    v.speed = Math.sqrt(p.ve * p.ve + p.vs * p.vs);
    v.yawRate = controls.yawRate;
    v.pitchRate = controls.pitchRate;
    renderer.frame(this.sim, v, dt);
    clearDirty(this.sim);

    const st = settings.s;
    const tanV = Math.tan((renderer.camera.fov * Math.PI) / 360);
    const tanH = tanV * renderer.camera.aspect;
    const w = window.innerWidth;
    const h = window.innerHeight;
    hud.update({
      sim: this.sim,
      dt,
      atInlet: s.pouchN > 0 ? inletInReach(this.sim) : -1,
      autoPour: st.autoPour,
      interactGlyph: input.glyph('interact'),
      reticleX: (Math.tan(controls.reticleX) / tanH) * (w / 2),
      reticleY: (-Math.tan(controls.reticleY) / tanV) * (h / 2),
      reducedMotion: st.reducedMotion,
      centreDot: st.centreDot,
      highContrast: st.highContrastReticle,
    });
    sfx.frame(this.sim, dt);

    if (this.running) {
      this.saveIn -= dt;
      if (this.saveIn <= 0) {
        this.saveIn = AUTOSAVE_SECONDS;
        void this.save();
      }
    }
  }

  save(): Promise<boolean> {
    return this.parts.saves.save(this.sim, { yaw: this.parts.controls.yaw, pitch: this.parts.controls.pitch });
  }
}
