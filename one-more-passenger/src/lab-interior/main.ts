import { Container, Sprite, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { crowdIn } from '../lab-art/pages.ts';
import { belly, standing } from '../lab-art/poses.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { DiveWindow, InteriorView, type InteriorState, plush, pocket, type Realm, SpeckView } from '../render/interior/index.ts';
import { PINK } from '../render/palette.ts';
import { CAST, PeopleView, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { LANE, SceneView, seaside, TRIP_SECONDS } from '../render/scene.ts';
import { BellyView, sizeFor, type BellyPose } from '../render/belly.ts';
import { CrowdView } from '../render/crowd/index.ts';

// The worlds inside the bus, with a stand-in bus and queue. `?depth=1&place=2&s=0.4&os=0.6&stack=12&zoom=0.8&bus=0`; `?view=atlas&n=0`.
// Enter drives on, F folds, B bursts, O drives the bus around us, S sighs.
const REALMS: Record<number, Realm> = { 1: plush, 2: pocket };

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: PINK });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);

  const t0 = performance.now();
  if (num('depth', 1) === 3) {
    const room = new SpeckView(app, { detail: num('detail', 1) });
    const paintMs = Math.round(performance.now() - t0);
    app.scene.addChild(room.view);
    let press = num('os', 0.2);
    room.camera.zoom = num('zoom', 1);
    app.clock.onFrame((dt) => room.update(dt, { outerStrain: press, outerBreath: (app.clock.time / 5.2) % 1, breath: (app.clock.time / 3.4) % 1 }));
    hook.register('inside', () => ({ ...room.state(), paintMs }));
    hook.action('burst', () => room.burst());
    hook.action('sigh', () => room.sigh());
    hook.action('enter', () => room.enter());
    hook.action('press', (s: number) => void (press = s));
    hook.action('camera', (x: number, y: number, z: number) => void Object.assign(room.camera, { x, y, zoom: z }));
    markReady();
    return;
  }
  const inside = new InteriorView(app, REALMS[num('depth', 1)]!, { detail: num('detail', 1), patient: num('patient', 0) === 1 });
  const paintMs = performance.now() - t0;
  app.scene.addChild(inside.view);

  if (q.get('view') === 'atlas') {
    const batch = inside.layers.find((l) => l.name === (num('n', 1) ? 'row' : 'far'))!.view.children[0] as Container & { shader: { resources: { uAtlas: Texture['source'] } } };
    const s = new Sprite(new Texture({ source: batch.shader.resources.uAtlas }));
    const [x, y, k] = (q.get('zoom') ?? '0,0,0.5').split(',').map(Number) as [number, number, number];
    s.scale.set(k);
    s.position.set(-x * k, -y * k);
    app.scene.removeChildren();
    app.scene.addChild(s);
    markReady();
    return;
  }

  let strain = num('s', 0.35);
  const K = 1.2;
  const bus = new BusView();
  const aboard = new PeopleView({ max: 520 });
  const queue = new PeopleView({ max: 12 });
  const box = new Container({ children: [bus.back, aboard.view, bus.front] });
  // The camera of the game: cab at the right, wheels at the same height, and a bus as long and high as the zoom has room for.
  const zoom = num('zoom', 1);
  const [w, h] = zoom >= 1 ? [640, 400] : [1400 / zoom / K - 471 - 100, Math.min(2050, 940 / zoom / K - 330)];
  const tail = (w - 640) * K;
  inside.camera.zoom = zoom;
  inside.camera.x = num('cx', 1330 - (920 - 565 * zoom) / zoom);
  inside.camera.y = num('cy', LANE - 428 / zoom);
  const many = num('crowd', Math.round((33 * w * h) / 256000));
  const body = (s: number, n: number): { pose: BusPose; crowd: PersonDraw[] } => {
    const { outline, corners } = belly(0, -FLOOR_HEIGHT + 40 * s, w, h, s);
    return { pose: { outline, corners, ground: 0, strain: s, state: 'idle', patches: 0, plate: '34', distance: 0 }, crowd: n ? crowdIn(outline, n, s, 21, []) : [] };
  };
  let full = body(strain, num('bus', 1) ? many : 0);
  const empty = body(0.1, num('left', 3));
  if (num('bus', 1)) inside.actors.addChild(box);
  if (num('queue', 1)) inside.actors.addChild(queue.view);

  const line = (names: string[], seed: number): PersonDraw[] => names.map((name, i) => {
    const look = { ...CAST[name], seed: (seed + i * 0.37) % 1 } as Look;
    const rest = name === 'wrestler' ? 74 : name === 'auntie' ? 66 : name === 'student' ? 52 : 60;
    const pose = standing(look, 432 - tail - i * 158, LANE + 6, rest);
    return { pose, look, mood: (i % 3 === 1 ? 'annoyed' : 'calm') as Mood, crowd: false, lookAt: { x: 700, y: 620 } };
  });
  const lines = [line(['wrestler', 'auntie', 'baker', 'uncle', 'curls'], 0.1), line(['student', 'hijab', 'grandpa', 'musician', 'bald'], 0.4), line(['auntie', 'worker', 'granny', 'slick', 'bob'], 0.7)];
  const homes = new Map(lines.flat().map((d) => [d, d.pose.x]));

  const state: Required<Omit<InteriorState, 'clear' | 'lookAt'>> = { place: num('place', 0), drive: 0, breath: 0, strain, tail, shadows: [], outerBreath: 0, outerStrain: num('os', 0.25), outerPlace: 0, outerDrive: 0, stack: num('stack', 7) };
  let driving = false;
  let outer = false;
  let held: number | null = null;
  let ms = 0;
  let frames = 0;
  const go = (): void => void (driving = true);
  const drives = (): void => void (outer = true);
  /** The bus is squeezed about the middle of it all, cab and nose included. */
  const pivot = (1330 - w * K + 1880) / 2;
  const packs = (): void => {
    state.stack++;
    inside.fold({ x0: 1330 - w * K, x1: 1330, pivot, y0: LANE - (FLOOR_HEIGHT + h + 60) * K, y1: LANE - 110 });
  };

  // The dive: the big bus outside, a window in its belly, and all of the above behind it. `?dive=1`, then do('dive', t) or D.
  const dive = num('dive', 0) ? outsideWith(app) : null;
  let deep = 0;
  let diving = 0;
  const home = { ...inside.camera };
  if (dive) app.scene.addChild(dive.root, inside.view, dive.win.view);

  app.clock.onFrame((dt) => {
    if (dive) {
      deep = Math.max(0, Math.min(1, deep + (diving * dt) / 1.7));
      const e = deep;
      dive.update(dt, e);
      dive.win.lead(inside, home);
    }
    if (driving && (state.drive += dt / TRIP_SECONDS) >= 1) {
      state.drive = 0;
      state.place++;
      driving = false;
    }
    if (outer && (state.outerDrive += dt / TRIP_SECONDS) >= 1) {
      state.outerDrive = 0;
      state.outerPlace++;
      outer = false;
    }
    state.breath = (app.clock.time / 3.4) % 1;
    state.outerBreath = held ?? (app.clock.time / 5.2) % 1;
    const { trip } = inside;
    const at = 1330 + trip.busX;
    state.shadows = num('bus', 1) ? [{ x: at - 140 - tail / 2, y: LANE + 6, rx: 640 + tail / 2, ry: 26 }] : [];
    if (num('queue', 1)) for (const k of [0, 1]) if (Math.abs(inside.stopX(state.place + k)) < 2200 / zoom) (state.shadows as { x: number; y: number; rx: number; ry: number }[]).push({ x: 130 - tail + inside.stopX(state.place + k), y: LANE + 8, rx: 400, ry: 15 });
    const start = performance.now();
    inside.work();
    inside.update(dt, state);
    ms += performance.now() - start;
    frames++;
    inside.actors.addChildAt(queue.view, trip.speed > 0.05 ? 0 : num('bus', 1));
    const f = inside.folding;
    const { pose, crowd } = f.empty ? empty : full;
    box.pivot.set((pivot - 1330) / K, 0);
    box.position.set(at + pivot - 1330, LANE - 8 + f.hop);
    box.scale.set(K * f.sx, K * f.sy);
    box.rotation = trip.pitch + f.rot;
    pose.state = trip.speed > 0.02 ? 'driving' : 'idle';
    pose.distance = inside.distance;
    bus.update(pose, dt);
    aboard.update(crowd, dt);
    const people: PersonDraw[] = [];
    for (const k of [0, 1]) for (const d of lines[(state.place + k) % lines.length]!) {
      const x = homes.get(d)! + inside.stopX(state.place + k);
      if (Math.abs(x - inside.camera.x) > app.visible.width / zoom / 2 + 300) continue;
      (d.pose as { x: number }).x = x;
      people.push(d);
    }
    queue.update(people, dt);
  });

  hook.register('inside', () => ({ ...inside.state(), paintMs: Math.round(paintMs), msPerUpdate: ms / Math.max(1, frames) }));
  // Builds a second world by and by and takes it away again: nothing may be left of it.
  hook.action('spare', () => {
    const spare = new InteriorView(app, REALMS[num('depth', 1) === 1 ? 2 : 1]!, { patient: true });
    let n = 0;
    while (!spare.work(8)) n++;
    app.scene.addChild(spare.view);
    spare.update(0.016, state);
    const cost = spare.cost();
    spare.destroy();
    return { n, ...cost };
  });
  hook.action('go', go);
  hook.action('outer', drives);
  hook.action('fold', packs);
  hook.action('stack', (n: number) => void (state.stack = n));
  for (const e of ['pop', 'honk', 'pay', 'sigh'] as const) hook.action(e, () => inside[e]());
  hook.action('at', (place: number, drive: number) => void Object.assign(state, { place, drive }));
  hook.action('burst', (x: number) => inside.burst(x ?? 900));
  hook.action('shock', (k: number) => inside.shock(k ?? 1));
  hook.action('camera', (x: number, y: number, z: number) => void Object.assign(inside.camera, { x, y, zoom: z }));
  hook.action('press', (s: number) => void (state.outerStrain = s));
  hook.action('breath', (p: number | null) => void (held = p));
  hook.action('dive', (t: number) => void (deep = t));
  hook.action('fly', (way: number) => void (diving = way));
  hook.action('strain', (s: number) => {
    strain = state.strain = s;
    full = body(s, many);
  });
  app.input.events.on('keydown', ({ code }) => {
    if (code === 'Enter') go();
    if (code === 'KeyO') drives();
    if (code === 'KeyD') diving = deep > 0.5 ? -1 : 1;
    if (code === 'KeyF') packs();
    if (code === 'KeyS') inside.sigh();
    if (code === 'KeyB') inside.burst(900);
    if (code === 'KeyH') inside.honk();
    if (code === 'KeyP') inside.pay();
    if (code === 'Space') inside.pop();
  });
  markReady();
}

/** The street of the second act with its belly, and a window sewn into it. */
function outsideWith(app: GameApp): { root: Container; win: DiveWindow; update(dt: number, t: number): void } {
  const street = new SceneView(app, { setting: seaside });
  const belly = new BellyView({ bus: new BusView() });
  const crowd = new CrowdView();
  const n = 4000;
  const pose: BellyPose = { size: sizeFor(n), strain: 0.45, state: 'idle', plate: '4000', breath: 0 };
  const box = new Container({ children: [belly.back, crowd.view, belly.front] });
  box.scale.set(1.2);
  street.actors.addChild(box);
  belly.settle(pose);
  crowd.settle(n);
  const zoom = Math.min(1400 / ((belly.body.m.w + 471) * 1.2), 940 / ((pose.size * 585 + 185) * 1.2));
  Object.assign(street.camera, { zoom, x: 1330 - (920 - 565 * zoom) / zoom, y: LANE - 428 / zoom });
  const root = new Container({ children: [street.view] });
  const win = new DiveWindow(app);
  const at = { x: 800, y: 620, size: 0.24 };
  return {
    root, win,
    update(dt, t) {
      pose.breath = Math.sin(app.clock.time * 1.2);
      street.update(dt, { place: 0, drive: 0, breath: 0, strain: 0.3 });
      box.position.set(1330, LANE - 8);
      belly.update(pose, dt);
      crowd.update({ outline: belly.window, count: n, breath: pose.breath, strain: pose.strain, ax: 0 }, dt);
      win.update(dt, { t, ...at });
      const k = win.world.hole / at.size;
      root.scale.set(k);
      root.position.set(win.world.x - at.x * k, win.world.y - at.y * k);
      root.visible = !win.through;
    },
  };
}
void main();
