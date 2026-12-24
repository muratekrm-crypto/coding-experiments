import { Container } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { crowdIn } from '../lab-art/pages.ts';
import { belly, standing } from '../lab-art/poses.ts';
import { BellyView, sizeFor, type BellyPose } from '../render/belly.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { CrowdView } from '../render/crowd/index.ts';
import { type BusState, Dive, type Place } from '../render/dive.ts';
import { PrintFilter, Shake } from '../render/fx/index.ts';
import { HandView } from '../render/hand.ts';
import type { InteriorView } from '../render/interior/index.ts';
import { TURQUOISE } from '../render/palette.ts';
import { CAST, PeopleView, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { LANE, SceneView, seaside } from '../render/scene.ts';

/**
 * Lab for T41, the dive. `?n=4000&strain=0.35&s1=0.35&s2=0.35&live=0&print=1&hand=1&deepest=2`.
 * By hand: wheel, Tab or a click on the window go in, wheel, Tab or a click on the rubber go out; at any time. Up and down = strain of the bus
 * around, B = the bus in front of us bursts, S = a shock from around us, F = its strain falls as after a fold.
 * For scripts: do('go', level, seconds), do('wheel', d), do('tab'), do('strain', level, s), do('scream', level, on), do('shock', level, k),
 * do('hiccup', level, k), do('set', level), do('hold', [at1, at2, at3]), do('lavish', on), do('gone', level, on): the bus there has lost its window.
 */
const K = 1.2;
const JOINT = 1330;

/** The bus of Act I as a stand-in, with people in it and others who wait. */
class Stand {
  readonly bus = new BusView();
  private readonly aboard = new PeopleView({ max: 60 });
  private readonly queue = new PeopleView({ max: 8 });
  private readonly box = new Container({ children: [this.bus.back, this.aboard.view, this.bus.front] });
  private readonly line: PersonDraw[];
  private crowd: PersonDraw[] = [];
  private pose!: BusPose;
  private strain = -1;

  constructor(private readonly seed: number) {
    this.box.scale.set(K);
    this.line = [['wrestler', 'auntie', 'baker', 'uncle', 'curls'], ['student', 'hijab', 'grandpa', 'musician', 'bald']][seed % 2]!.map((name, i) => {
      const look = { ...CAST[name], seed: (seed * 0.31 + i * 0.37) % 1 } as Look;
      const rest = name === 'wrestler' ? 74 : name === 'auntie' ? 66 : name === 'student' ? 52 : 60;
      return { pose: standing(look, 432 - i * 158, LANE + 6, rest), look, mood: (i % 3 === 1 ? 'annoyed' : 'calm') as Mood, crowd: false, lookAt: { x: 700, y: 620 } };
    });
  }
  /** Where its window is, on the lane. */
  readonly at = { x: JOINT - 170, y: LANE - (FLOOR_HEIGHT + 268) * K, size: 0.21 };
  update(dt: number, inside: InteriorView, s: number, distance: number): void {
    if (this.box.parent !== inside.actors) inside.actors.addChild(this.queue.view, this.box);
    const near = Math.round(s * 20) / 20;
    if (near !== this.strain) {
      this.strain = near;
      const { outline, corners } = belly(0, -FLOOR_HEIGHT + 40 * near, 640, 400, near);
      this.pose = { outline, corners, ground: 0, strain: near, state: 'idle', patches: 0, plate: '34', distance: 0 };
      this.crowd = crowdIn(outline, 33, near, 20 + this.seed, []);
    }
    this.box.position.set(JOINT + inside.trip.busX, LANE - 8);
    this.box.rotation = inside.trip.pitch;
    this.pose.distance = distance;
    this.bus.update(this.pose, dt);
    this.aboard.update(this.crowd, dt);
    this.queue.update(this.line, dt);
  }
}

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: TURQUOISE });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);
  let deepest = num('deepest', 2);
  const strain = [num('strain', 0.35), num('s1', 0.35), num('s2', 0.35), 0];
  const scream = [false, false, false, false];

  const street = new SceneView(app, { setting: seaside });
  const skin = new BellyView({ bus: new BusView() });
  const crowd = new CrowdView();
  const n = num('n', 4000);
  const pose: BellyPose = { size: sizeFor(n), strain: strain[0]!, state: 'idle', plate: String(n), breath: 0 };
  const box = new Container({ children: [skin.back, crowd.view, skin.front] });
  box.scale.set(K);
  street.actors.addChild(box);
  skin.settle(pose);
  crowd.settle(n);
  const zoom = Math.min(1400 / ((skin.body.m.w + 471) * K), 940 / ((pose.size * 585 + 185) * K));
  const stands = [null, new Stand(1), new Stand(2)];

  const dive = new Dive(app);
  dive.world(0).addChild(street.view);
  app.scene.addChild(dive.view);
  const shake = new Shake();
  const print = new PrintFilter();
  if (num('print', 1)) print.attach(app.stage, app.visible);
  const hand = new HandView();
  Object.assign(app.input.pointer, { x: num('px', 960), y: num('py', 540) });
  if (num('hand', 1)) app.hud.addChild(hand.view);

  let held: number[] | null = null;
  const ms: Record<string, number> = { street: 0, room1: 0, room2: 0, room3: 0, dive: 0, frames: 0 };
  const worst: Record<string, number> = {};
  const timed = (name: string, f: () => void): void => {
    const t = performance.now();
    f();
    const d = performance.now() - t;
    ms[name] = (ms[name] ?? 0) + d;
    worst[name] = Math.max(worst[name] ?? 0, d);
  };
  const lungs = (level: number): number => Math.sin((app.clock.time / [5.2, 3.4, 2.7, 2.1][level]!) * Math.PI * 2);
  const windows: (Place | null)[] = [null, null, null];
  /** Its bus has burst: there is no window until the next one comes. */
  const gone = [false, false, false];
  const { pointer } = app.input;
  const spot = { x: 0, y: 0 };

  app.clock.onFrame((dt) => {
    ms.frames!++;
    timed('stock', () => dive.stock(deepest));
    timed('paint', () => dive.paint(3));
    timed('dive', () => dive.step(dt));
    if (held) held.forEach((at, i) => Object.assign(dive.way.gates[i]!, { at }));
    for (const { what, way } of dive.takeNews()) if (what === 'pop') shake.add(way === 'in' ? 0.22 : 0.14);

    if (dive.sees(0)) timed('street', () => {
      Object.assign(street.camera, { zoom, x: JOINT - (920 - 565 * zoom) / zoom, y: LANE - 428 / zoom });
      dive.bend(0, street.camera);
      Object.assign(pose, { breath: lungs(0), strain: strain[0]! });
      street.update(dt, { place: 0, drive: 0, breath: 0, strain: strain[0]!, clear: true });
      box.position.set(JOINT, LANE - 8);
      skin.update(pose, dt);
      crowd.update({ outline: skin.window, count: n, breath: pose.breath, strain: pose.strain, ax: 0 }, dt);
    });
    const toScreen = (c: { x: number; y: number; zoom: number }, x: number, y: number): { x: number; y: number } => ({ x: 960 + (x - c.x) * c.zoom, y: 540 + (y - c.y) * c.zoom });
    skin.body.inside(0.43, 0.44, spot);
    windows[0] = { ...toScreen(street.camera, JOINT + spot.x * K, LANE - 8 + spot.y * K), size: 0.3 };
    for (const level of [1, 2] as const) {
      const room = dive.room(level);
      if (!room?.ready) continue;
      const stand = stands[level]!;
      if (dive.sees(level)) timed(`room${level}`, () => {
        Object.assign(room.camera, { x: 960, y: 540, zoom: 1 });
        dive.bend(level, room.camera);
        room.update(dt, {
          place: level, drive: 0, breath: (lungs(level) + 1) / 2, strain: strain[level]!, outerStrain: strain[level - 1]!, outerBreath: (lungs(level - 1) + 1) / 2, stack: 9,
          shadows: [{ x: JOINT - 140, y: LANE + 6, rx: 640, ry: 26 }, { x: 130, y: LANE + 8, rx: 400, ry: 15 }],
        });
        stand.update(dt, room, strain[level]!, 0);
      });
      windows[level] = { ...toScreen(room.camera, stand.at.x, stand.at.y), size: stand.at.size * room.camera.zoom };
    }
    const speck = dive.room(3);
    if (speck?.ready && dive.sees(3)) timed('room3', () => speck.update(dt, { outerStrain: strain[2]!, outerBreath: (lungs(2) + 1) / 2, breath: (lungs(3) + 1) / 2 }));
    const buses: BusState[] = strain.map((s, level) => ({ strain: s, breath: lungs(level), scream: scream[level] }));
    timed('dive', () => dive.lay(dt, { windows: windows.map((p, i) => (gone[i] ? null : p)), buses, pointer }));
    const at = dive.hand(pointer.x, pointer.y);
    hand.update({ x: at.x, y: at.y, gesture: dive.flying ? 'push' : 'open', scale: at.scale }, dt);
    shake.update(dt);
    shake.apply(app.scene);
    print.update(app.visible, app.scale);
  });

  const go = (to: number | null): void => void (to !== null && dive.go(to));
  hook.register('dive', () => ({ ...dive.state(), hand: dive.hand(pointer.x, pointer.y), pointer: { x: pointer.x, y: pointer.y }, windows, strain, ms: Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, k === 'frames' ? v : Math.round((v / ms.frames!) * 100) / 100])), worst }));
  hook.action('go', (to: number, seconds?: number) => dive.go(to, seconds));
  hook.action('set', (to: number) => dive.set(to));
  hook.action('wheel', (d: number) => go(dive.wheel(d)));
  hook.action('tab', () => go(dive.toggle()));
  hook.action('bump', () => dive.bump());
  hook.action('deepest', (d: number) => void (deepest = d));
  hook.action('strain', (level: number, s: number) => void (strain[level] = s));
  hook.action('scream', (level: number, on: boolean) => void (scream[level] = on));
  hook.action('shock', (level: number, k: number) => shock(level, k));
  hook.action('hiccup', (level: number, k: number) => hiccup(level, k));
  hook.action('gone', (level: number, on: boolean) => void (gone[level] = on));
  hook.action('hold', (at: number[] | null) => void (held = at));
  hook.action('lavish', (on: boolean) => void (dive.lavish = on));
  hook.action('news', () => dive.takeNews());
  hook.action('clearms', () => { for (const k in ms) ms[k] = 0; for (const k in worst) delete worst[k]; });

  const shock = (level: number, k = 0.7): void => {
    dive.shock(level, k);
    dive.room(1)?.shock(level === 0 ? k : 0);
    if (level === 1) dive.room(2)?.shock(k);
  };
  const hiccup = (level: number, k = 0.7): void => {
    dive.hiccup(level, k);
    (level === 3 ? dive.room(3) : dive.room(level as 1 | 2))?.burst(900);
    if (level !== 1) return;
    skin.body.inside(0.43, 0.44, spot);
    crowd.impulse(spot.x, spot.y, 0, -1500 * k, 320);
    skin.shove(spot.x, spot.y, 0, -900 * k, 420);
  };
  app.input.events.on('wheel', ({ delta }) => go(dive.wheel(delta)));
  app.input.events.on('down', ({ x, y }) => go(dive.tap(x, y)));
  app.input.events.on('keydown', ({ code }) => {
    const around = Math.max(0, dive.way.to - 1);
    const add = (d: number): void => void (strain[around] = Math.max(0, Math.min(1, strain[around]! + d)));
    if (code === 'Tab') go(dive.toggle(app.input.isDown('ShiftLeft')));
    if (code === 'ArrowUp') add(0.1);
    if (code === 'ArrowDown') add(-0.1);
    if (code === 'KeyF') strain[around] = 0.2;
    if (code === 'KeyS') shock(around);
    if (code === 'KeyB') hiccup(dive.way.to + 1);
  });
  // Everything is painted before the first picture, unless one wants to see it being painted.
  if (!num('live', 0)) for (let i = 0; i < 4000 && !(dive.paint(50) && [1, 2].every((l) => l > deepest || dive.room(l)?.ready)); i++) dive.stock(deepest);
  if (num('at', 0)) dive.set(num('at', 0));
  markReady();
}
void main();
