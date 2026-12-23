/** A browser made of three event targets: enough for `Input`, and it does exactly what it's told. */
import { PerspectiveCamera } from 'three';
import { Bindings } from '../../src/input/bindings.ts';
import { Input } from '../../src/input/input.ts';
import type { InputCanvas, InputHost } from '../../src/input/input.ts';
import { DEFAULT_SETTINGS } from '../../src/input/settings.ts';
import type { ControlSettings } from '../../src/input/settings.ts';
import { MOVE_WORLD } from '../../src/bench/move-room.ts';
import { Player } from '../../src/world/camera/player.ts';
import type { PlayerOptions, PlayerWorld } from '../../src/world/camera/player.ts';

export type LockManner = 'grant' | 'refuse' | 'throw' | 'missing' | 'silent' | 'old';

export class FakeBrowser {
  readonly window = new EventTarget();
  readonly document: EventTarget & { pointerLockElement: unknown; visibilityState: string; exitPointerLock(): void };
  readonly canvas: InputCanvas;
  /** How often the lock was asked for, and with what. */
  readonly asked: unknown[][] = [];
  manner: LockManner;
  size = { left: 0, top: 0, width: 1280, height: 720 };
  x = 640;
  y = 360;
  buttons = 0;

  constructor(manner: LockManner = 'refuse') {
    this.manner = manner;
    this.document = Object.assign(new EventTarget(), {
      pointerLockElement: null as unknown, visibilityState: 'visible', exitPointerLock: () => this.endLock(),
    });
    this.canvas = Object.assign(new EventTarget(), {
      getBoundingClientRect: () => this.size,
      ...(manner === 'missing' ? {} : { requestPointerLock: (...args: unknown[]) => this.#requestLock(args) }),
    });
  }

  get host(): InputHost {
    return { canvas: this.canvas, window: this.window, document: this.document };
  }

  #requestLock(args: unknown[]): Promise<void> | void {
    this.asked.push(args);
    if (this.manner === 'throw') throw new TypeError('no lock here');
    if (this.manner === 'silent') return Promise.resolve();
    if (this.manner === 'refuse') {
      this.document.dispatchEvent(new Event('pointerlockerror'));
      return Promise.reject(new Error('refused'));
    }
    this.document.pointerLockElement = this.canvas;
    this.document.dispatchEvent(new Event('pointerlockchange'));
    if (this.manner !== 'old') return Promise.resolve();
  }

  /** What Escape does while the pointer is locked. */
  endLock(): void {
    if (this.document.pointerLockElement === null) return;
    this.document.pointerLockElement = null;
    this.document.dispatchEvent(new Event('pointerlockchange'));
  }

  send(target: EventTarget, type: string, fields: object = {}): Event {
    const event = Object.assign(new Event(type, { cancelable: true, bubbles: true }), fields);
    target.dispatchEvent(event);
    return event;
  }

  key(type: 'keydown' | 'keyup', code: string, fields: object = {}): Event {
    return this.send(this.window, type, { code, key: code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, ...fields });
  }

  #mouse(target: EventTarget, type: string, fields: object = {}): Event {
    return this.send(target, type, { clientX: this.x, clientY: this.y, movementX: 0, movementY: 0, buttons: this.buttons, button: 0, ...fields });
  }

  move(dx: number, dy: number): void {
    if (this.document.pointerLockElement === null) [this.x, this.y] = [this.x + dx, this.y + dy];
    this.#mouse(this.window, 'mousemove', { movementX: dx, movementY: dy });
  }

  moveTo(x: number, y: number): void {
    this.move(x - this.x, y - this.y);
  }

  down(button = 0): void {
    this.buttons |= [1, 4, 2, 8, 16][button]!;
    this.#mouse(this.canvas, 'mousedown', { button });
  }

  up(button = 0): void {
    this.buttons &= ~[1, 4, 2, 8, 16][button]!;
    this.#mouse(this.window, 'mouseup', { button });
  }

  wheel(deltaY: number, deltaMode = 0): void {
    this.send(this.canvas, 'wheel', { deltaY, deltaMode });
  }
}

/** Input in a made-up browser, with nobody using it yet. */
export function makeInput(manner?: LockManner): { browser: FakeBrowser; input: Input } {
  const browser = new FakeBrowser(manner);
  return { browser, input: new Input(browser.host, new Bindings()) };
}

/** A whole player in the room of the bench. */
export function makePlayer({ manner, settings = {}, world = MOVE_WORLD, start, aim = () => null, onAct }: {
  manner?: LockManner; settings?: Partial<ControlSettings>; world?: PlayerWorld; start?: PlayerWorld['start'];
  aim?: PlayerOptions['aim']; onAct?: PlayerOptions['onAct'];
} = {}): { browser: FakeBrowser; input: Input; player: Player } {
  const { browser, input } = makeInput(manner);
  const player = new Player({
    input, settings: { ...DEFAULT_SETTINGS, ...settings }, camera: new PerspectiveCamera(), aim,
    world: start === undefined ? world : { ...world, start }, ...(onAct === undefined ? {} : { onAct }),
  });
  return { browser, input, player };
}

/** Lets a refused or granted promise arrive. */
export const settle = () => new Promise((done) => setTimeout(done));
