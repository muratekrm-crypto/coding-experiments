/** As much of a browser as src/game/input/listen.ts and pointer.ts hear, with a mouse that a test holds in its hand. */
import { signal } from '@preact/signals';
import { vi } from 'vitest';
import { createApp, type App, type Module } from '../../src/app';
import { devicesOfPage, type Devices } from '../../src/game/devices';
import { createFirstPerson } from '../../src/game/module';
import { createSettings } from '../../src/settings';
import { getPreset } from '../../src/test/presets';
import type { SimEvent } from '../../src/sim/types';
import type { Prompt } from '../../src/ui/ui';

const SIZE = { width: 1600, height: 900 };
/** The numbers of MouseEvent.button, and their bits in MouseEvent.buttons. */
export const BUTTONS = { left: [0, 1], middle: [1, 4], right: [2, 2], back: [3, 8], forward: [4, 16] } as const;
export type Button = keyof typeof BUTTONS;

class Thing extends EventTarget {
  clientWidth = SIZE.width;
  clientHeight = SIZE.height;
  dataset = {};
  getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE });
  closest = () => null;
  matches = () => false;
  blur = () => undefined;
}

export interface Page {
  app: App;
  devices: Devices;
  events: SimEvent[];
  /** What the interface was asked to show last. */
  readonly prompt: Prompt | null;
  /** Pictures at 60 a second. */
  run(seconds: number): void;
  down(button: Button): void;
  up(button: Button): void;
  /** Outside the window: the page does not hear of it. */
  upOutside(button: Button): void;
  move(right: number, down: number): void;
  toMiddle(): void;
  key(code: string, isDown: boolean): void;
  /** A page of the interface opens or closes. */
  paper(isOpen: boolean): void;
  /** The browser ends the pointer lock. */
  loseLock(): void;
  /** Another window comes before this one, and goes away again. */
  sleep(): void;
  wake(): void;
  /** Asks for the lock with a click and waits for the answer. */
  lock(): Promise<void>;
}

/** With a free cursor at first. The caller has to call vi.unstubAllGlobals() in the end. */
export async function openPage(preset = 'slice'): Promise<Page> {
  const root = new Thing();
  const lockTo = (to: unknown) => {
    owner.pointerLockElement = to;
    owner.dispatchEvent(new Event('pointerlockchange'));
  };
  const owner = Object.assign(new EventTarget(), {
    pointerLockElement: null as unknown, activeElement: null, hidden: false, documentElement: new EventTarget(),
    hasFocus: () => true, exitPointerLock: () => lockTo(null),
  });
  const window = Object.assign(new EventTarget(), { focus: () => undefined });
  Object.assign(root, { requestPointerLock: () => Promise.resolve().then(() => lockTo(root)) });
  for (const [name, value] of Object.entries({ document: owner, window, Element: Thing, HTMLElement: Thing, ResizeObserver: class { observe() {} disconnect() {} } })) vi.stubGlobal(name, value);

  const taken = signal(false);
  const events: SimEvent[] = [];
  let prompt: Prompt | null = null;
  const paper: Module = {
    id: 'interface',
    init(ctx) {
      ctx.ui = {
        prompt: (next: Prompt | null) => void (prompt = next), held: () => undefined, cue: () => undefined, pointer: { taken, aim: () => undefined, escape: () => undefined, menu: null },
        hud: { money: signal(0), carried: signal(null) }, pins: {},
      } as unknown as typeof ctx.ui;
    },
    event: (_, event) => void events.push(event),
  };
  let devices: Devices | undefined;
  const { game, play } = getPreset(preset);
  const settings = createSettings(null);
  const app = createApp({ modules: [createFirstPerson((...given) => (devices = devicesOfPage(...given))), paper], game: { seed: 1, ...game }, settings, root: root as unknown as HTMLElement });
  if (play) app.ctx.newGame({ seed: 1, ...game }, play);
  await app.start();
  if (!devices) throw new Error('No devices');
  settings.set('freeCursor', true);

  const held = new Set<Button>();
  const at = { x: SIZE.width / 2, y: SIZE.height / 2 };
  const buttons = () => [...held].reduce((sum, button) => sum + BUTTONS[button][1], 0);
  const send = (to: EventTarget, type: string, more: object) => to.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { clientX: at.x, clientY: at.y, buttons: buttons(), movementX: 0, movementY: 0 }, more));

  const page: Page = {
    app, events, devices,
    get prompt() { return prompt; },
    run(seconds) {
      for (let i = 0; i < Math.round(seconds * 60); i++) app.frame(1 / 60);
    },
    down(button) {
      held.add(button);
      send(root, 'mousedown', { button: BUTTONS[button][0] });
    },
    up(button) {
      held.delete(button);
      send(window, 'mouseup', { button: BUTTONS[button][0] });
    },
    upOutside: (button) => void held.delete(button),
    move(right, down) {
      // With the lock the cursor stays where it was.
      if (owner.pointerLockElement === null) [at.x, at.y] = [at.x + right, at.y + down];
      send(window, 'mousemove', { movementX: right, movementY: down });
    },
    toMiddle: () => page.move(SIZE.width / 2 - at.x, SIZE.height / 2 - at.y),
    key: (code, isDown) => void send(window, isDown ? 'keydown' : 'keyup', { code, key: code }),
    paper: (isOpen) => void (taken.value = isOpen),
    loseLock: () => owner.pointerLockElement === root && lockTo(null),
    sleep: () => void window.dispatchEvent(new Event('blur')),
    wake: () => void window.dispatchEvent(new Event('focus')),
    async lock() {
      settings.set('freeCursor', false);
      page.down('left');
      page.up('left');
      await new Promise((done) => setTimeout(done, 1));
      page.run(1 / 60);
    },
  };
  page.run(1 / 60);
  return page;
}
