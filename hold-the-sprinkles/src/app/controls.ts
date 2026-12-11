// Turns the input state into what the player's body does: the camera angles
// (updated every display frame, never waiting for a tick), the reticle, and the
// InputFrame the simulation steps with. Hold-or-toggle, the speed limiter,
// auto-walk and Steady Hands live here, so the rules never see a setting.

import { TOOL_RIDE } from '../content/tools.ts';
import type { Command } from '../sim/step.ts';
import { BTN_FORK, BTN_GUST, BTN_HOP, BTN_POUR, BTN_SPRINT, BTN_USE, type InputFrame } from '../sim/state.ts';
import type { Action, Input, InputContext } from '../platform/input.ts';
import type { Settings } from '../platform/settings.ts';

const PITCH_MIN = -1.45;
// as far up as down: the diner's ceiling fan hangs straight overhead
const PITCH_MAX = 1.45;
/** Radians per pixel of mouse movement at sensitivity 50. */
const MOUSE_RAD_PER_PX = 0.0016;
/** Radians per second at full stick deflection and sensitivity 50. */
const STICK_RAD_PER_SEC = 2.6;
/** How far the Steady Hands reticle may wander from the centre, radians. */
const STEADY_MAX = 0.32;

export class Controls {
  /** Camera heading and elevation, radians. */
  yaw = 0;
  pitch = -0.5;
  /** The Steady Hands reticle's offset from the centre of the view, radians right and up. */
  reticleX = 0;
  reticleY = 0;
  /** Look rates of the last frame, for the hand's sway. */
  yawRate = 0;
  pitchRate = 0;
  autoWalk = false;
  /** Lane lock: walking holds the heading it had when the lock went on (the camera still looks around). */
  laneLocked = false;
  laneYaw = 0;
  /** While something is being placed, the tool rests and Use belongs to the placement. */
  suppressUse = false;
  /** Which tools the player owns (set by the game from the simulation). */
  owns: (tool: number) => boolean = (tool) => tool === 0;
  /** The current tool (set by the game from the simulation). */
  currentTool: () => number = () => 0;
  /** A press in play that the interface takes first (placement, Interact); true when it was used. */
  onPlayPress: ((a: Action) => boolean) | null = null;
  /** Toggle states. Cruise: the Glazier's throttle held open (throttle set to toggle). */
  private useOn = false;
  private cruise = false;
  private sprintOn = false;
  private steadyOn = false;
  /** Presses since the last frame was built, so a click shorter than a frame still counts. */
  private usePressed = false;
  private hopPressed = false;
  private readonly input: Input;
  private readonly settings: () => Settings;
  private readonly commands: Command[] = [];
  private readonly look = { x: 0, y: 0 };
  /** Called when a press asks for something outside play (open a screen, pause). */
  onAction: ((a: Action) => void) | null = null;
  /** A tool key was pressed for a tool the player does not own yet. */
  onToolRefused: ((tool: number) => void) | null = null;

  constructor(input: Input, settings: () => Settings) {
    this.input = input;
    this.settings = settings;
    input.onPress((a, ctx) => this.press(a, ctx));
  }

  /** Point the camera somewhere (a new shift, a loaded save, a test). */
  setView(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, pitch));
    this.reticleX = 0;
    this.reticleY = 0;
  }

  /** Forget toggles and latches (a menu opened, the window lost focus). */
  release(): void {
    this.useOn = false;
    this.sprintOn = false;
    this.steadyOn = false;
    this.usePressed = false;
    this.hopPressed = false;
    this.autoWalk = false;
    this.laneLocked = false;
    this.cruise = false;
  }

  /** A command from the interface (the catalog, placement), applied at the next tick. */
  queue(cmd: Command): void {
    this.commands.push(cmd);
  }

  takeCommands(): Command[] {
    if (this.commands.length === 0) return [];
    return this.commands.splice(0, this.commands.length);
  }

  get steady(): boolean {
    const s = this.settings();
    return s.steadyMode === 'toggle' ? this.steadyOn : this.input.down('steady');
  }

  private press(a: Action, ctx: InputContext): void {
    if (ctx !== 'play') {
      this.onAction?.(a);
      return;
    }
    if (this.onPlayPress?.(a)) return;
    const s = this.settings();
    switch (a) {
      case 'use':
        if (this.suppressUse) break;
        this.usePressed = true;
        if (s.useMode === 'toggle') this.useOn = !this.useOn;
        break;
      case 'hop':
        this.hopPressed = true;
        break;
      case 'sprint':
        if (s.sprintMode === 'toggle') this.sprintOn = !this.sprintOn;
        break;
      case 'steady':
        if (s.steadyMode === 'toggle') this.steadyOn = !this.steadyOn;
        break;
      case 'autoWalk':
        this.autoWalk = !this.autoWalk;
        break;
      case 'moveF':
        // the Glazier's throttle as a toggle: a press opens it, the next closes it
        if (s.throttleMode === 'toggle' && this.currentTool() === TOOL_RIDE) this.cruise = !this.cruise;
        break;
      case 'moveB':
        this.autoWalk = false;
        this.cruise = false;
        break;
      case 'tool1':
      case 'tool2':
      case 'tool3':
      case 'tool4':
      case 'tool5':
      case 'tool6': {
        const tool = Number(a.slice(4)) - 1;
        if (this.owns(tool)) this.commands.push({ t: 'tool', tool });
        else this.onToolRefused?.(tool);
        break;
      }
      case 'toolNext':
      case 'toolPrev': {
        // Step through the tools the player owns, wrapping round.
        const dir = a === 'toolNext' ? 1 : -1;
        const cur = this.currentTool();
        for (let k = 1; k <= 6; k++) {
          const tool = (((cur + dir * k) % 6) + 6) % 6;
          if (this.owns(tool)) {
            if (tool !== cur) this.commands.push({ t: 'tool', tool });
            break;
          }
        }
        break;
      }
      case 'laneLock':
        this.laneLocked = !this.laneLocked;
        this.laneYaw = this.yaw;
        this.onAction?.(a);
        break;
      default:
        this.onAction?.(a);
        break;
    }
  }

  /** Once per display frame: turn the camera and move the reticle. */
  updateLook(dt: number): void {
    const s = this.settings();
    const inp = this.input;
    inp.takeMouseLook(this.look);
    const yaw0 = this.yaw;
    const pitch0 = this.pitch;
    let dx = 0;
    let dy = 0;
    if (inp.context === 'play') {
      const k = MOUSE_RAD_PER_PX * (s.mouseSens / 50);
      dx = this.look.x * k;
      dy = this.look.y * k * (s.invertYMouse ? -1 : 1);
      const sx = (inp.value('lookR') - inp.value('lookL')) * STICK_RAD_PER_SEC * (s.stickSensX / 50) * dt;
      const sy = (inp.value('lookD') - inp.value('lookU')) * STICK_RAD_PER_SEC * 0.75 * (s.stickSensY / 50) * dt * (s.invertYPad ? -1 : 1);
      dx += sx;
      dy += sy;
    }
    if (this.steady) {
      // Steady Hands: the view holds still and the reticle moves, slower.
      const k = s.steadySens / 50 / 2.5;
      this.reticleX = Math.max(-STEADY_MAX, Math.min(STEADY_MAX, this.reticleX + dx * k));
      this.reticleY = Math.max(-STEADY_MAX, Math.min(STEADY_MAX, this.reticleY - dy * k));
    } else {
      this.yaw -= dx;
      this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch - dy));
      if (this.reticleX !== 0 || this.reticleY !== 0) {
        // Let go of Steady Hands: the view glides to where the reticle was, and the aim does not jump.
        const f = Math.min(1, dt / 0.12);
        const mx = this.reticleX * f;
        const my = this.reticleY * f;
        this.yaw -= mx;
        this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch + my));
        this.reticleX -= mx;
        this.reticleY -= my;
        if (Math.abs(this.reticleX) < 1e-4 && Math.abs(this.reticleY) < 1e-4) {
          this.reticleX = 0;
          this.reticleY = 0;
        }
      }
    }
    if (this.yaw > Math.PI) this.yaw -= 2 * Math.PI;
    else if (this.yaw < -Math.PI) this.yaw += 2 * Math.PI;
    if (dt > 0) {
      let dyaw = this.yaw - yaw0;
      if (dyaw > Math.PI) dyaw -= 2 * Math.PI;
      else if (dyaw < -Math.PI) dyaw += 2 * Math.PI;
      this.yawRate = dyaw / dt;
      this.pitchRate = (this.pitch - pitch0) / dt;
    }
  }

  /**
   * Camera recentring for the ride-on (a setting, off by default): the view
   * swings round toward a heading, about two thirds of the way in a second.
   */
  recentre(heading: number, dt: number): void {
    let d = heading - this.yaw;
    d -= 2 * Math.PI * Math.floor(d / (2 * Math.PI) + 0.5);
    this.yaw += d * Math.min(1, dt * 1.1);
    if (this.yaw > Math.PI) this.yaw -= 2 * Math.PI;
    else if (this.yaw < -Math.PI) this.yaw += 2 * Math.PI;
  }

  /** The aim ray's heading and elevation in the tangent frame: the centre of the view, or the reticle. */
  aim(out: { yaw: number; pitch: number }): void {
    if (this.reticleX === 0 && this.reticleY === 0) {
      out.yaw = this.yaw;
      out.pitch = this.pitch;
      return;
    }
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const tx = Math.tan(this.reticleX);
    const ty = Math.tan(this.reticleY);
    // forward (cp cy, cp sy, sp), right (sy, -cy, 0), up (-sp cy, -sp sy, cp) in (Tu, Tv, N)
    const a = cp * cy + tx * sy - ty * sp * cy;
    const b = cp * sy - tx * cy - ty * sp * sy;
    const n = sp + ty * cp;
    out.yaw = Math.atan2(b, a);
    out.pitch = Math.atan2(n, Math.sqrt(a * a + b * b));
  }

  private readonly aimOut = { yaw: 0, pitch: 0 };

  /** Build the input for the next tick(s). Latched presses are spent here. */
  frame(out: InputFrame): void {
    const s = this.settings();
    const inp = this.input;
    let mf = inp.value('moveF') - inp.value('moveB');
    const ms = inp.value('moveR') - inp.value('moveL');
    const riding = this.currentTool() === TOOL_RIDE;
    if (!riding) this.cruise = false;
    if (this.autoWalk || (this.cruise && inp.value('moveB') < 0.1)) mf = Math.max(mf, 1);
    const limit = s.speedLimit / 100;
    out.mf = mf * limit;
    out.ms = ms * limit;
    out.yaw = this.laneLocked ? this.laneYaw : this.yaw;
    this.aim(this.aimOut);
    out.aimYaw = this.aimOut.yaw;
    out.aimPitch = this.aimOut.pitch;
    let b = 0;
    const play = inp.context === 'play';
    if (play) {
      const using = s.useMode === 'toggle' ? this.useOn : inp.down('use');
      if ((using || this.usePressed) && !this.suppressUse) b |= BTN_USE;
      const sprinting = s.sprintMode === 'toggle' ? this.sprintOn : inp.down('sprint');
      if (sprinting) b |= BTN_SPRINT;
      if (inp.down('hop') || this.hopPressed) b |= BTN_HOP;
      if (inp.down('fork')) b |= BTN_FORK;
      if (inp.down('gust')) b |= BTN_GUST;
      if (s.autoPour || inp.down('interact')) b |= BTN_POUR;
    } else if (s.autoPour) {
      b |= BTN_POUR;
    }
    // A toggled sprint ends when the player stops.
    if (this.sprintOn && Math.abs(mf) < 0.1 && Math.abs(ms) < 0.1) this.sprintOn = false;
    out.buttons = b;
  }

  /** Called after the frame's input has been used by at least one tick. */
  spendLatches(): void {
    this.usePressed = false;
    this.hopPressed = false;
  }
}
