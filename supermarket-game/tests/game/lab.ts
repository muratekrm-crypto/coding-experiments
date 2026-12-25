/** The first person in Node: the real game loop and the real hands, with a mouse and a keyboard that a test holds. */
import { signal } from '@preact/signals';
import { createApp, type App, type Module } from '../../src/app';
import type { Devices } from '../../src/game/devices';
import { createInput } from '../../src/game/input/input';
import { createFreeLook } from '../../src/game/input/look';
import type { PointerMode } from '../../src/game/input/pointer';
import { createWheel } from '../../src/game/input/wheel';
import { createFirstPerson } from '../../src/game/module';
import type { Player } from '../../src/game/player';
import { createSettings, type Settings } from '../../src/settings';
import { headingTo } from '../../src/shared/heading';
import { getPreset } from '../../src/test/presets';
import type { SimEvent, WorldState } from '../../src/sim/types';
import type { Offer, Prompt } from '../../src/ui/ui';

export const FPS = 60;
export const SIZE = { width: 1600, height: 900 };

export interface Lab {
  app: App;
  readonly state: WorldState;
  readonly player: Player;
  settings: Settings;
  devices: Devices;
  events: SimEvent[];
  /** What the interface was asked to show last. */
  readonly prompt: Prompt | null;
  readonly offers: readonly Offer[];
  cues: string[];
  /** Small slips of paper in the corner. */
  slips: string[];
  /** Pictures at 60 a second. */
  run(seconds: number, each?: () => void): void;
  /** One picture. Whatever a module has to complain about fails the test. */
  frame(dt?: number): void;
  down(code: string): void;
  up(code: string): void;
  tap(code: string, seconds?: number): void;
  /** Pixels of a mouse that belongs to the game, or of the cursor. */
  move(right: number, down: number): void;
  cursor(x: number, y: number): void;
  turn(notches: number): void;
  mode: PointerMode;
  /** Somebody pulls at the corner of the window. */
  resize(width: number, height: number): void;
  /** A page of the interface opens or closes. */
  page(isOpen: boolean): void;
  place(x: number, z: number, at?: { x: number; y: number; z: number }): void;
  /** Looks at a point from where the eyes are now. */
  lookAt(x: number, y: number, z: number): void;
}

export async function startLab(preset = 'slice', others: Module[] = []): Promise<Lab> {
  const [input, wheel, look] = [createInput(), createWheel(), createFreeLook()];
  const mouse = { x: SIZE.width / 2, y: SIZE.height / 2, ...SIZE, right: 0, down: 0 };
  let mode: PointerMode = 'locked';
  let tell: (mode: PointerMode) => void = () => undefined;
  const change = (next: PointerMode) => {
    if (next === mode) return;
    mode = next;
    tell(next);
  };
  const pointer = {
    get mode() { return mode; },
    toggle: () => change(mode === 'free' ? 'locked' : 'free'),
    give: (toPage: boolean) => (toPage ? change('away') : mode === 'away' ? change('locked') : undefined),
    prefer: () => undefined,
    askAhead: () => undefined,
  };
  const devices: Devices = {
    input, wheel, look, pointer,
    mouse: {
      get x() { return mouse.x; },
      get y() { return mouse.y; },
      get width() { return mouse.width; },
      get height() { return mouse.height; },
      take() {
        const { right, down } = mouse;
        [mouse.right, mouse.down] = [0, 0];
        return { right, down };
      },
    },
  };
  const events: SimEvent[] = [];
  const cues: string[] = [];
  const slips: string[] = [];
  const taken = signal(false);
  let prompt: Prompt | null = null;
  /** As much of the interface as the hands talk to. */
  const interfaceOf: Module = {
    id: 'interface',
    init(ctx) {
      ctx.ui = {
        prompt: (next: Prompt | null) => void (prompt = next), slip: (words: string) => void slips.push(words), held: () => undefined, cue: (name: string) => void cues.push(name),
        pointer: { taken, aim: () => undefined, escape: () => undefined, menu: null },
        hud: { money: signal(0), carried: signal(null) }, pins: {},
      } as unknown as typeof ctx.ui;
    },
    event: (_, event) => void events.push(event),
  };
  const settings = createSettings(null);
  const { game, play } = getPreset(preset);
  const app = createApp({ modules: [createFirstPerson((_, onChange) => ((tell = onChange), devices)), interfaceOf, ...others], game: { seed: 1, ...game }, settings, root: {} as HTMLElement });
  if (play) app.ctx.newGame({ seed: 1, ...game }, play);
  await app.start();
  let clock = 0;
  /** A module that fails is caught by the app and only written down: here nobody would read it. */
  const complain = () => {
    const errors = app.ctx.log.errors();
    if (errors.length > 0) throw new Error(errors.join('\n'));
  };
  complain();

  const lab: Lab = {
    app, settings, devices, events, cues, slips,
    get state() { return app.ctx.sim.state; },
    get player() { return app.ctx.player; },
    get prompt() { return prompt; },
    get offers() { return prompt?.offers ?? []; },
    get mode() { return mode; },
    set mode(next) { change(next); },
    resize: (width, height) => void Object.assign(mouse, { width, height }),
    page: (isOpen) => void (taken.value = isOpen),
    frame(dt = 1 / FPS) {
      clock += dt * 1000;
      app.frame(dt);
      complain();
    },
    run(seconds, each) {
      for (let i = 0; i < Math.round(seconds * FPS); i++) {
        lab.frame();
        each?.();
      }
    },
    down: (code) => void input.press(code),
    up: (code) => input.release(code),
    tap(code, seconds = 0.05) {
      input.press(code);
      lab.run(seconds);
      input.release(code);
      lab.frame();
    },
    move(right, down) {
      if (mode === 'free') lab.cursor(mouse.x + right, mouse.y + down);
      else [mouse.right, mouse.down] = [mouse.right + right, mouse.down + down];
    },
    cursor(x, y) {
      [mouse.right, mouse.down] = [mouse.right + x - mouse.x, mouse.down + y - mouse.y];
      [mouse.x, mouse.y] = [x, y];
      look.moveTo((x / mouse.width) * 2 - 1, (y / mouse.height) * 2 - 1);
    },
    turn(notches) {
      for (let i = 0; i < Math.abs(notches); i++) wheel.turn({ deltaX: 0, deltaY: -100 * Math.sign(notches), deltaMode: 0, timeStamp: clock + i });
      clock += 400;
    },
    place(x, z, at) {
      const { player } = lab.state;
      app.ctx.do({ type: 'player.pose', x, z, heading: player.heading, pitch: player.pitch, crouched: player.crouched });
      lab.frame(0);
      if (at) lab.lookAt(at.x, at.y, at.z);
    },
    lookAt(x, y, z) {
      const { eye, pose } = lab.player;
      const pitch = Math.atan2(y - eye.y, Math.hypot(x - eye.x, z - eye.z));
      app.ctx.do({ type: 'player.pose', x: pose.x, z: pose.z, heading: headingTo(eye, { x, z }), pitch, crouched: pose.crouched });
      lab.frame(0);
    },
  };
  return lab;
}
