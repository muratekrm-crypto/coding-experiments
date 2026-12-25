// Turns the input state into what the player's body does: the camera angles
// (updated every display frame, never waiting for a tick), the reticle, and the
// InputFrame the simulation steps with. Hold-or-toggle, the speed limiter,
// auto-walk, aim smoothing and Steady Hands live here, so the rules never see a
// setting (their arithmetic is in look.ts).

import { TOOL_RIDE } from '../content/tools.ts';
import type { Command } from '../sim/step.ts';
import { BTN_FORK, BTN_GUST, BTN_HOP, BTN_POUR, BTN_SPRINT, BTN_USE, type InputFrame } from '../sim/state.ts';
import type { Action, Input, InputContext } from '../platform/input.ts';
import type { Settings } from '../platform/settings.ts';
import { glideStep, limitMove, smoothPay, steadyLimits, steadyStep } from './look.ts';

const PITCH_MIN = -1.45;
// as far up as down: the diner's ceiling fan hangs straight overhead
const PITCH_MAX = 1.45;
/** Radians per pixel of mouse movement at sensitivity 50. */
const MOUSE_RAD_PER_PX = 0.0016;
/** Radians per second at full stick deflection and sensitivity 50. */
export const STICK_RAD_PER_SEC = 2.6;
/** Up and down, the stick turns this share of its speed across (before the up-and-down sensitivity). */
export const STICK_PITCH_SHARE = 0.75;
/** Steady Hands moves the reticle at this share of the look's speed at its sensitivity 50. */
export const STEADY_SHARE = 0.4;
export { MOUSE_RAD_PER_PX };
/** No command waiting (most ticks). */
const NONE: readonly Command[] = [];

export class Controls {
  /** Camera heading and elevation, radians. */
  yaw = 0;
  pitch = -0.5;
  /** The Steady Hands reticle's offset from the centre of the view, radians right and up. */
  reticleX = 0;
  reticleY = 0;
  /** The view's half-extents as tangents (the game sets them from the camera each frame): Steady Hands' edge. */
  viewTanH = Math.tan((80 * Math.PI) / 360);
  viewTanV = Math.tan((80 * Math.PI) / 360) * 0.5625;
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
  /** Aim smoothing: the movement still to be paid out (radians), and this frame's share. */
  private readonly owed = { x: 0, y: 0 };
  private readonly paid = { x: 0, y: 0 };
  private readonly turn = { x: 0, y: 0 };
  private readonly pan = { yaw: 0, pitch: 0 };
  private readonly glide = { yaw: 0, pitch: 0 };
  /** Steady Hands' reticle as look.ts moves it (the same as reticleX and reticleY). */
  private readonly reticle = { x: 0, y: 0 };
  private readonly limited = { mf: 0, ms: 0 };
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
    this.reticle.x = 0;
    this.reticle.y = 0;
    this.owed.x = 0;
    this.owed.y = 0;
  }

  /** How far the Steady Hands reticle may go from the middle of the view now, radians across and up. */
  steadyLimits(): { x: number; y: number } {
    return steadyLimits(this.viewTanH, this.viewTanV);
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

  takeCommands(): readonly Command[] {
    if (this.commands.length === 0) return NONE;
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

  /**
   * How far the view is to turn this frame, radians right and down, by the player's own settings: sensitivity, inversion
   * and aim smoothing. In play, or in a menu that looks around as play does (photo mode, `menu`).
   */
  turnBy(dt: number, menu: boolean, out: { x: number; y: number }): void {
    const s = this.settings();
    const inp = this.input;
    inp.takeMouseLook(this.look);
    let dx = 0;
    let dy = 0;
    if (inp.context === (menu ? 'menu' : 'play')) {
      // mouse and sticks add together; each exactly proportional to its own movement
      const k = MOUSE_RAD_PER_PX * (s.mouseSens / 50);
      dx = this.look.x * k;
      dy = this.look.y * k * (s.invertYMouse ? -1 : 1);
      const right = menu ? inp.menuValue('lookR') - inp.menuValue('lookL') : inp.value('lookR') - inp.value('lookL');
      const down = menu ? inp.menuValue('lookD') - inp.menuValue('lookU') : inp.value('lookD') - inp.value('lookU');
      dx += right * STICK_RAD_PER_SEC * (s.stickSensX / 50) * dt;
      dy += down * STICK_RAD_PER_SEC * STICK_PITCH_SHARE * (s.stickSensY / 50) * dt * (s.invertYPad ? -1 : 1);
    }
    if (s.aimSmoothing) {
      // only when the player turns it on: the movement is paid out over a few frames
      smoothPay(this.owed, dx, dy, dt, this.paid);
      dx = this.paid.x;
      dy = this.paid.y;
    } else if (this.owed.x !== 0 || this.owed.y !== 0) {
      // turned off: whatever was still owed arrives now
      dx += this.owed.x;
      dy += this.owed.y;
      this.owed.x = 0;
      this.owed.y = 0;
    }
    out.x = dx;
    out.y = dy;
  }

  /** What was moved and not looked with yet is let go (photo mode opens, and closes). */
  dropLook(): void {
    this.input.takeMouseLook(this.look);
    this.owed.x = 0;
    this.owed.y = 0;
  }

  /** Once per display frame: turn the camera and move the reticle. */
  updateLook(dt: number): void {
    const s = this.settings();
    const yaw0 = this.yaw;
    const pitch0 = this.pitch;
    this.turnBy(dt, false, this.turn);
    const dx = this.turn.x;
    const dy = this.turn.y;
    if (this.steady) {
      // Steady Hands: the view holds still and the reticle moves, slower, up to near the edge of the
      // view; pushed on past it, the view pans slowly (look.ts)
      const k = (s.steadySens / 50) * STEADY_SHARE;
      steadyStep(this.reticle, dx * k, -dy * k, this.viewTanH, this.viewTanV, dt, this.pan);
      this.reticleX = this.reticle.x;
      this.reticleY = this.reticle.y;
      this.yaw -= this.pan.yaw;
      this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch + this.pan.pitch));
    } else {
      this.yaw -= dx;
      this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch - dy));
      if (this.reticleX !== 0 || this.reticleY !== 0) {
        // Let go of Steady Hands: the view glides to where the reticle was, gently (look.ts, glideStep),
        // and the aim does not jump.
        this.reticle.x = this.reticleX;
        this.reticle.y = this.reticleY;
        glideStep(this.reticle, dt, this.glide);
        this.yaw -= this.glide.yaw;
        this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch + this.glide.pitch));
        this.reticleX = this.reticle.x;
        this.reticleY = this.reticle.y;
      }
      this.reticle.x = this.reticleX;
      this.reticle.y = this.reticleY;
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
    // the speed limiter: a share of what the upgrades allow (on the Glazier, of its top speed; not its steering)
    limitMove(mf, ms, s.speedLimit / 100, riding, this.limited);
    out.mf = this.limited.mf;
    out.ms = this.limited.ms;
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
