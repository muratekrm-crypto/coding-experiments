import { Container, Sprite, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { crowdIn } from '../lab-art/pages.ts';
import { belly, standing } from '../lab-art/poses.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { SUNFLOWER } from '../render/palette.ts';
import { CAST, PeopleView, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { LANE, SceneView, TRIP_SECONDS, type SceneState } from '../render/scene.ts';

// The street of T12 with a stand-in bus and queue. `?place=2&s=0.4&bus=0&hand=0&crowd=20`; `?view=atlas&n=0` shows the pictures.
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);

  const t0 = performance.now();
  const street = new SceneView(app, { detail: num('detail', 1) });
  const paintMs = performance.now() - t0;
  app.scene.addChild(street.view);

  if (q.get('view') === 'atlas') {
    const batch = street.layers.find((l) => l.name === (num('n', 1) ? 'row' : 'far'))!.view.children[0] as Container & { shader: { resources: { uAtlas: Texture['source'] } } };
    const s = new Sprite(new Texture({ source: batch.shader.resources.uAtlas }));
    const [x, y, k] = (q.get('zoom') ?? '0,0,0.5').split(',').map(Number) as [number, number, number];
    s.scale.set(k);
    s.position.set(-x * k, -y * k);
    app.scene.removeChildren();
    app.scene.addChild(s);
    markReady();
    return;
  }

  const strain = num('s', 0.35);
  const K = 1.2;
  const bus = new BusView();
  const inside = new PeopleView();
  const queue = new PeopleView({ max: 12 });
  const hand = new HandView();
  const box = new Container({ children: [bus.back, inside.view, bus.front] });
  box.scale.set(K);
  const { outline, corners } = belly(0, -FLOOR_HEIGHT + 40 * strain, 640, 400, strain);
  const crowd = crowdIn(outline, num('crowd', 33), strain, 21, []);
  const pose: BusPose = { outline, corners, ground: 0, strain, state: 'idle', patches: 0, plate: '34', distance: 0 };
  if (num('bus', 1)) street.actors.addChild(box);
  street.actors.addChild(queue.view);
  if (num('hand', 1)) street.actors.addChild(hand.view);

  const line = (names: string[], seed: number): PersonDraw[] => names.map((name, i) => {
    const look = { ...CAST[name], seed: (seed + i * 0.37) % 1 } as Look;
    const rest = name === 'wrestler' ? 74 : name === 'auntie' ? 66 : name === 'student' ? 52 : 60;
    const pose = standing(look, 432 - i * 158, LANE + 6, rest);
    return { pose, look, mood: (i % 3 === 1 ? 'annoyed' : 'calm') as Mood, crowd: false, lookAt: { x: 700, y: 620 } };
  });
  const lines = [line(['wrestler', 'auntie', 'baker', 'uncle', 'curls'], 0.1), line(['student', 'hijab', 'grandpa', 'musician', 'bald'], 0.4), line(['auntie', 'worker', 'granny', 'slick', 'bob'], 0.7)];
  const homes = new Map(lines.flat().map((d) => [d, d.pose.x]));

  const state: SceneState & { drive: number; place: number } = { place: num('place', 0), drive: 0, breath: 0, strain };
  let driving = false;
  let ms = 0;
  let frames = 0;
  const go = (): void => void (driving = true);
  const press: HandPose = { x: num('hx', 420), y: num('hy', 330), gesture: 'point', press: 0, strain: 0, angle: 0.1, scale: 1.05 };

  app.clock.onFrame((dt) => {
    if (driving) {
      state.drive += dt / TRIP_SECONDS;
      if (state.drive >= 1) {
        state.drive = 0;
        state.place++;
        driving = false;
      }
    }
    state.breath = (app.clock.time / 3.4) % 1;
    const { trip } = street;
    const at = 1330 + trip.busX;
    state.shadows = num('bus', 1) ? [{ x: at - 140, y: LANE + 6, rx: 640, ry: 26 }] : [];
    for (const k of [0, 1]) if (Math.abs(street.stopX(state.place + k)) < 2200) (state.shadows as { x: number; y: number; rx: number; ry: number }[]).push({ x: 130 + street.stopX(state.place + k), y: LANE + 8, rx: 400, ry: 15 });
    const start = performance.now();
    street.update(dt, state);
    // Behind the bus while the world goes by.
    street.actors.addChildAt(queue.view, trip.speed > 0.05 ? 0 : num('bus', 1));
    ms += performance.now() - start;
    frames++;
    box.position.set(at, LANE - 8);
    box.rotation = trip.pitch;
    pose.state = trip.speed > 0.02 ? 'driving' : 'idle';
    pose.distance = street.distance;
    bus.update(pose, dt);
    inside.update(crowd, dt);
    const people: PersonDraw[] = [];
    for (const k of [0, 1]) for (const d of lines[(state.place + k) % lines.length]!) {
      const x = homes.get(d)! + street.stopX(state.place + k);
      if (x < app.visible.x - 200 || x > app.visible.x + app.visible.width + 200) continue;
      (d.pose as { x: number }).x = x;
      people.push(d);
    }
    queue.update(people, dt);
    hand.update(press, dt);
  });

  hook.register('street', () => ({ ...street.state(), paintMs: Math.round(paintMs), msPerUpdate: ms / Math.max(1, frames) }));
  hook.action('go', go);
  for (const e of ['pop', 'honk', 'pay'] as const) hook.action(e, () => street[e]());
  hook.action('at', (place: number, drive: number) => void Object.assign(state, { place, drive }));
  hook.action('burst', (x: number) => street.burst(x ?? 900));
  hook.action('camera', (x: number, y: number, zoom: number) => void Object.assign(street.camera, { x, y, zoom }));
  hook.action('strain', (s: number) => void (state.strain = s));
  app.input.events.on('keydown', ({ code }) => {
    if (code === 'Enter') go();
    if (code === 'KeyB') street.burst(900);
    if (code === 'KeyH') street.honk();
    if (code === 'KeyP') street.pay();
    if (code === 'Space') street.pop();
  });
  markReady();
}
void main();
