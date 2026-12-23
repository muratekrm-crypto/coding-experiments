/**
 * Puts the player together: what the input means becomes walking, looking, leaning in and working
 * with the hand. Subscribe `frame` to the `input` phase, so everything later in the frame already
 * sees the result of what was done just before it.
 */
import type { PerspectiveCamera, Ray, Vector3 } from 'three';
import type { Action } from '../../input/actions.ts';
import { Gestures } from '../../input/gestures/gestures.ts';
import type { Input, Signal } from '../../input/input.ts';
import { Pointer } from '../../input/pointer.ts';
import type { PointerMode } from '../../input/pointer.ts';
import type { ControlSettings } from '../../input/settings.ts';
import { chooseDocks } from './docks.ts';
import type { Dock } from './docks.ts';
import { Floor } from './floor.ts';
import type { FloorPlan } from './floor.ts';
import { clamp, Speed } from './motion.ts';
import { Rig } from './rig.ts';
import { Space } from './space.ts';
import type { Block } from './space.ts';
import { Walker } from './walker.ts';

/** What the pointer is on. */
export interface Aim {
  readonly point: Vector3;
  /** Acting on it leans in: at the best dock, or at this one. */
  readonly lean?: boolean | string;
}

export interface PlayerWorld {
  readonly floor: FloorPlan;
  readonly docks: readonly Dock[];
  /** Things in the air the camera has to go around, such as an open bonnet. */
  readonly blocks?: readonly Block[];
  readonly start?: { readonly x: number; readonly z: number; readonly yaw?: number; readonly pitch?: number };
}

export interface PlayerOptions {
  readonly input: Input;
  readonly settings: ControlSettings;
  readonly world: PlayerWorld;
  readonly camera: PerspectiveCamera;
  aim(ray: Ray): Aim | null;
  /** Acted on something that no gesture wanted and that isn't a place to lean in. */
  onAct?(ray: Ray, mode: PointerMode): void;
}

/** Radians per pixel at a sensitivity of 1: half a turn needs about 1400 pixels. */
const TURN = 0.0022;
/** Radians per second, for keys and for the edge of the window. */
const KEY_TURN = [1.9, 1.2] as const;
const EDGE_TURN = [1.25, 0.6] as const;
/** The cursor has to stay at the edge this long, as it also passes there on its way out. */
const EDGE_WAIT = 0.15;

/** Pixels and seconds in which a press without the lock is a click and not the beginning of a look around. */
const CLICK = { slop: 5, within: 0.4 };

/** Pushing against the edge: this far with the pointer locked, or this long without. */
const PUSH_FAR = 110;
const PUSH_LONG = 0.4;
/** What counts as the edge, and how far to come back before it counts again. */
const EDGE = 14;
const BACK = 60;

const WALK = ['walk.forward', 'walk.back', 'walk.left', 'walk.right'] as const satisfies readonly Action[];

export class Player {
  readonly input: Input;
  readonly rig: Rig;
  readonly pointer: Pointer;
  readonly gestures: Gestures;
  docks: readonly Dock[];

  readonly #options: PlayerOptions;
  readonly #turning = { yaw: new Speed(0.25), pitch: new Speed(0.25) };
  #time = 0;
  /** A press without the lock that nobody wanted: it looks around, or turns out to be a click. */
  #free: { readonly t: number; readonly ray: Ray; travel: number } | null = null;
  /** Keys that are still down from something else, so they don't walk yet. */
  #stale: ReadonlySet<Action> = new Set();
  #edgeFor = 0;
  /** Off after leaning in, until the cursor has been away from the edge it may have pushed against. */
  #edgeArmed = true;
  #push = { side: 0, amount: 0, armed: true };
  #lastDock: Dock | null = null;

  constructor(options: PlayerOptions) {
    const { input, settings, world } = options;
    this.#options = options;
    this.input = input;
    this.docks = world.docks;
    const floor = new Floor(world.floor);
    const { x = 0, z = 0, yaw = 0, pitch = 0 } = world.start ?? {};
    this.rig = new Rig(new Walker(floor, x, z), new Space(floor, world.blocks), settings, yaw, pitch);
    this.pointer = new Pointer(() => this.rig);
    this.gestures = new Gestures(this.pointer);
    this.pointer.resize(input.width, input.height);
    this.pointer.centre();
    input.wantsLock = () => settings.lockPointer && this.rig.dock === null;
    this.rig.aspect = input.width / input.height;
    this.rig.step(0);
    this.rig.apply(options.camera);
  }

  /** What stands or hangs around has changed: a car came in, a bonnet was opened. */
  change({ floor, docks, blocks }: Pick<PlayerWorld, 'floor' | 'docks' | 'blocks'>): void {
    this.docks = docks;
    this.rig.walker.floor = new Floor(floor);
    this.rig.space = new Space(this.rig.walker.floor, blocks);
  }

  /** Pushing against the edge towards the next dock: −1 left, 1 right, and how far it has got (0 to 1). */
  get push(): { readonly side: number; readonly amount: number } {
    return this.#push;
  }

  /** Leans in at the best dock for what is under the pointer, or in the direction of the look. */
  lean(aim: Aim | null = this.#options.aim(this.pointer.ray())): boolean {
    const { rig } = this;
    if (rig.dock !== null) return false;
    const look = this.pointer.ray();
    // Changed your mind on the way back: you mean the place you are just leaving.
    if (rig.way !== null && this.#lastDock !== null && typeof aim?.lean !== 'string') return this.#enter(this.#lastDock);
    if (typeof aim?.lean === 'string') {
      const named = this.docks.find(({ id }) => id === aim.lean);
      if (named !== undefined && this.#enter(named)) return true;
    }
    const choices = [...(aim === null ? [] : chooseDocks(this.docks, look, aim.point)), ...chooseDocks(this.docks, look, null)];
    return choices.some((dock) => this.#enter(dock));
  }

  /** Goes to a dock by name, wherever one stands. For a seat, a story or a test. */
  goTo(id: string): boolean {
    const dock = this.docks.find((other) => other.id === id);
    return dock !== undefined && this.#enter(dock);
  }

  leave(): void {
    if (this.rig.dock === null) return;
    this.gestures.cancel(this.#time);
    this.#lastDock = this.rig.dock;
    this.rig.leave();
    this.pointer.mode = 'look';
    if (this.pointer.locked) this.pointer.centre();
    this.#stale = new Set(WALK.filter((action) => this.input.held(action)));
    this.#free = null;
    this.#edgeArmed = false;
  }

  frame(dt: number): void {
    const { input, pointer, rig, gestures } = this;
    const signals = input.frame(dt);
    const began = this.#time;
    this.#time += dt;
    pointer.resize(input.width, input.height);
    rig.aspect = input.width / input.height;
    // Nobody knows when exactly within the frame something happened, only in which order.
    signals.forEach((signal, i) => this.#hear(signal, began + (dt * (i + 1)) / signals.length));

    this.#turnSteadily(dt);
    this.#pushEdge(dt);
    const walking = (action: (typeof WALK)[number]) => Number(input.held(action) && !this.#stale.has(action));
    rig.step(dt, {
      ahead: walking('walk.forward') - walking('walk.back'),
      right: walking('walk.right') - walking('walk.left'),
      cursor: pointer.ndc,
      steady: gestures.busy,
    });
    rig.apply(this.#options.camera);
    gestures.frame(this.#time);
  }

  #hear(signal: Signal, t: number): void {
    const { pointer, rig, gestures, input } = this;
    switch (signal.type) {
      case 'locked':
        pointer.locked = true;
        if (pointer.mode === 'look' && !gestures.busy) pointer.centre();
        break;
      case 'cancel':
        pointer.locked = input.lock.held;
        gestures.cancel(t);
        this.#free = null;
        break;
      case 'move':
        this.#move(signal, t);
        break;
      case 'press':
        this.#press(signal.action, signal.binding, t);
        break;
      case 'release':
        if (this.#stale.has(signal.action)) this.#stale = new Set([...this.#stale].filter((action) => action !== signal.action));
        if (signal.action !== 'act') break;
        gestures.release(t);
        if (this.#free !== null && this.#free.travel <= CLICK.slop && t - this.#free.t <= CLICK.within) this.#act(this.#free.ray);
        this.#free = null;
        if (pointer.locked && rig.dock === null) pointer.centre();
        break;
    }
  }

  #move({ x, y, dx, dy }: Signal & { type: 'move' }, t: number): void {
    const { pointer, rig, gestures } = this;
    const { settings } = rig;
    const locked = x === null || y === null;
    pointer.locked = locked;
    // A hand that has got hold of something keeps the head still, or both would move at once.
    const looking = pointer.mode === 'look' && !gestures.busy;
    if (!locked) pointer.place(x, y);
    else if (!looking) pointer.move(dx * settings.cursorSpeed, dy * settings.cursorSpeed);
    if (this.#free !== null) this.#free.travel += Math.hypot(dx, dy);
    if (looking && (locked || this.#free !== null || this.input.held('act'))) {
      const by = TURN * settings.sensitivity;
      rig.turn(-dx * by, dy * by * (settings.invertY ? 1 : -1));
    }
    gestures.move(t);
  }

  #press(action: Action, binding: string, t: number): void {
    const { pointer, rig, gestures } = this;
    if (action === 'act') {
      if (gestures.press(t)) return;
      // Without the lock the same button also turns the head, so wait and see.
      if (pointer.mode === 'look' && !pointer.locked) this.#free = { t, ray: pointer.ray(), travel: 0 };
      else this.#act(pointer.ray());
    } else if (action === 'lean') {
      if (rig.dock === null) this.lean();
      // With the left button still down, the right one takes back what the hand is doing.
      else if (gestures.busy && binding.startsWith('Mouse')) gestures.cancel(t);
      else this.leave();
    } else if (action === 'dock.leave') this.leave();
    else if (action === 'dock.left') this.#aside('left');
    else if (action === 'dock.right') this.#aside('right');
  }

  #act(ray: Ray): void {
    if (this.rig.dock === null) {
      const aim = this.#options.aim(ray);
      if (aim?.lean !== undefined && aim.lean !== false && this.lean(aim)) return;
    }
    this.#options.onAct?.(ray, this.pointer.mode);
  }

  #enter(dock: Dock): boolean {
    this.gestures.cancel(this.#time);
    if (!this.rig.lean(dock)) return false;
    this.pointer.mode = 'hand';
    this.#free = null;
    this.#push = { side: 0, amount: 0, armed: false };
    return true;
  }

  #aside(side: 'left' | 'right'): boolean {
    const id = this.rig.dock?.[side];
    return id !== undefined && this.goTo(id);
  }

  /** Keys, and the edge of the window for those without pointer lock. */
  #turnSteadily(dt: number): void {
    const { input, rig, gestures } = this;
    const walking = rig.dock === null;
    let yaw = walking ? input.axis('look.right', 'look.left') * KEY_TURN[0] : 0;
    let pitch = walking ? input.axis('look.down', 'look.up') * KEY_TURN[1] : 0;

    const { cursor } = input;
    let [atX, atY] = [0, 0];
    if (walking && rig.settings.edgeTurn && cursor !== null && !input.lock.held && !input.held('act') && !gestures.busy) {
      const depth = (at: number, size: number) => {
        const zone = clamp(size * 0.05, 24, 64);
        return clamp((zone - at) / zone, 0, 1) - clamp((zone - (size - at)) / zone, 0, 1);
      };
      [atX, atY] = [depth(cursor.x, input.width), depth(cursor.y, input.height)];
    }
    const away = atX === 0 && atY === 0;
    if (away && walking && cursor !== null) this.#edgeArmed = true;
    this.#edgeFor = away || !this.#edgeArmed ? 0 : this.#edgeFor + dt;
    if (this.#edgeFor > EDGE_WAIT) {
      yaw += atX * EDGE_TURN[0];
      pitch += atY * EDGE_TURN[1];
    }
    const speed = rig.settings.sensitivity;
    const [byYaw, byPitch] = [this.#turning.yaw.step(dt, yaw * speed), this.#turning.pitch.step(dt, pitch * speed)];
    if (Math.abs(byYaw) + Math.abs(byPitch) > 1e-7) rig.turn(byYaw, byPitch);
  }

  /** Leaning in, the cursor pushes the view on to the next dock. */
  #pushEdge(dt: number): void {
    const { pointer, rig, gestures, input } = this;
    const push = this.#push;
    const { x: width } = pointer.size;
    const { x } = pointer.at;
    if (x > BACK && x < width - BACK) push.armed = true;
    const side = x <= EDGE ? -1 : x >= width - EDGE ? 1 : 0;
    const name = side < 0 ? 'left' : 'right';
    const possible = side !== 0 && push.armed && rig.dock?.[name] !== undefined && rig.way === null && !gestures.busy
      && (pointer.locked || input.cursor !== null);
    if (!possible) {
      push.side = push.amount = 0;
      return;
    }
    if (side !== push.side) push.amount = 0;
    push.side = side;
    push.amount = pointer.locked ? Math.min(1, Math.max(0, pointer.pushed * side) / PUSH_FAR) : push.amount + dt / PUSH_LONG;
    if (push.amount >= 1) this.#aside(name);
  }
}
