import { Container, Graphics, Text } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { belly as cabin, standing } from '../lab-art/poses.ts';
import { BELLY_ANCHORS, BellyView, FLIGHT, sizeFor, type BellyPose } from '../render/belly.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { CrowdView, type CrowdFrame } from '../render/crowd/index.ts';
import { HandView } from '../render/hand.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO } from '../render/palette.ts';
import { CAST, PeopleView, restRing, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { LANE, SceneView, seaside, type SceneState } from '../render/scene.ts';

/**
 * Lab for T31, the belly. `?n=800&strain=0.6&act=2&size=&patches=0&vents=5&fill=1&tin=1`; acts 3 and 4 have a bare backdrop, because the
 * street ends at zoom 0.35. `tin=1` begins as the cabin of Act I.
 * By hand: left button kneads, right button shoves, S splits, B bursts and fills again, space brakes, + and - = people, arrows = strain.
 * For scripts: do('set', {n, strain, …}), do('split'), do('shove'), do('knead', x, y, r, force), do('vent', i, blow), do('ax', a), do('burst').
 */
const K = 1.2;
const JOINT = 1330;

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const query = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(query.get(k) || d);
  const set = {
    n: num('n', 800), strain: num('strain', 0.5), size: num('size', 0), patches: num('patches', 0), fill: num('fill', 1), breath: num('breath', 9), door: num('door', 1), heat: num('heat', 0), glow: 0,
    live: num('live', 0), zoom: num('zoom', 0),
  };
  const act = num('act', 2);
  const vents = Array.from({ length: num('vents', act > 1 ? 3 : 0) }, () => ({ open: 0, blow: 0 }));

  // -- where it stands
  const street = act <= 2 ? new SceneView(app, { setting: seaside }) : null;
  const world = new Container();
  const back = new Graphics();
  if (street) app.scene.addChild(street.view);
  else app.scene.addChild(back, world);
  const actors = street ? street.actors : world;

  const bus = new BusView();
  let t0 = performance.now();
  const view = new BellyView({ bus });
  const paintMs = performance.now() - t0;
  const crowd = new CrowdView();
  const guests = new PeopleView({ max: 2 });
  const box = new Container({ children: [bus.back, view.back, crowd.view, guests.view, view.front, bus.front] });
  box.scale.set(K);
  const queue = new PeopleView({ max: 12 });
  const hand = new HandView();
  actors.addChild(box);
  if (street) actors.addChild(queue.view);
  if (num('hand', 1) && act <= 2) actors.addChild(hand.view);

  const pose: BellyPose = { size: 1.5, strain: set.strain, state: 'idle', since: 0, plate: '', vents, patches: 0, press: null, ax: 0, distance: 0, door: { open: 1 } };
  const frame: CrowdFrame = { outline: view.window, count: set.n };
  // `parts=1`: a peg with its name at every anchor.
  if (num('parts', 0)) for (const a of BELLY_ANCHORS) {
    const peg = new Graphics().circle(0, 0, 16).fill(SUNFLOWER).stroke({ width: 5, color: INK }).moveTo(0, 0).lineTo(0, -60).stroke({ width: 7, color: INK });
    const name = new Text({ text: a, style: { fontFamily: 'Tabela Text', fontSize: 34, fill: PAPER, stroke: { color: INK, width: 8 } }, x: 18, y: -18 });
    peg.addChild(name);
    view.attach(peg, a);
  }
  const { clock, input } = app;
  let tin = num('tin', 0) === 1;
  let ax = 0;
  let speed = 0;
  let far = 0;
  let refill = 0;
  let ms = 0;
  let crowdMs = 0;
  const times: number[] = [];
  let frames = 0;

  const read = (): void => {
    pose.size = set.size || sizeFor(set.n);
    pose.strain = set.strain;
    pose.patches = set.patches;
    pose.plate = set.n < 1e5 ? String(set.n) : `${Math.round(set.n / 1000)}K`;
    pose.breath = set.breath < 9 ? set.breath : set.live || !clock.manual ? Math.sin(clock.time * 2.2) : 0;
    pose.door = { open: set.door, heat: set.heat, glow: set.glow };
  };
  const tinShape = (): { outline: number[]; corners: [number, number, number, number] } => cabin(-26, -FLOOR_HEIGHT + 40 * set.strain, 1180, 610, set.strain) as { outline: number[]; corners: [number, number, number, number] };
  const tinPose: BusPose = { outline: [], corners: [0, 0, 0, 0], ground: 0, strain: 0, state: 'idle', plate: '' };
  read();
  if (tin) set.size ||= 1.43;
  view.settle(pose);
  crowd.settle(set.n);
  const split = (): void => {
    tin = false;
    read();
    view.split(tinShape().outline, pose);
  };

  const zoomFor = (size: number): number => {
    const w = view.body.m.w;
    return Math.min(1, (act > 2 ? 1600 : 1400) / ((w * (act > 2 ? 1.16 : 1) + 471) * K), (act > 2 ? 900 : 940) / ((size * 585 + 185) * K));
  };
  let zoom = set.zoom || zoomFor(pose.size);
  const line = (names: string[]): PersonDraw[] => names.map((name, i) => {
    const look = { ...CAST[name], seed: (0.1 + i * 0.37) % 1 } as Look;
    const rest = name === 'wrestler' ? 74 : name === 'auntie' ? 66 : name === 'student' ? 52 : 60;
    return { pose: standing(look, 0, LANE + 6, rest), look, mood: (i % 3 === 1 ? 'annoyed' : 'calm') as Mood, crowd: false, lookAt: { x: 700, y: 620 } };
  });
  const people = line(['wrestler', 'auntie', 'baker', 'uncle', 'curls']);
  const [guest] = line(['uncle']);
  Object.assign(guest!, { mood: 'squeezed', crowd: false, arms: 'brace' });
  const state: SceneState & { drive: number; place: number } = { place: 0, drive: 0, breath: 0, strain: 0, tail: 0 };

  const paint = (): void => {
    const v = app.visible;
    const [a, b] = act === 3 ? [mix(PINK, TOMATO, 0.18), mix(PINK, PAPER, 0.3)] : [mix(TOMATO, SUNFLOWER, 0.28), mix(TOMATO, SUNFLOWER, 0.52)];
    back.clear().rect(v.x, v.y, v.width, v.height).fill(a);
    for (let i = 0; i < 22; i++) {
      const c = (i / 22) * Math.PI * 2 + 0.07;
      back.poly([700, 760, 700 + Math.cos(c - 0.075) * 2400, 760 + Math.sin(c - 0.075) * 2400, 700 + Math.cos(c + 0.075) * 2400, 760 + Math.sin(c + 0.075) * 2400]).fill(b);
    }
    // Houses as small as they are from here.
    const k = zoom * K;
    for (let i = 0; i < 300; i++) {
      const w = (300 + 260 * ((i * 0.618) % 1)) * k;
      const x = v.x + ((i * 470 * k) % (v.width + 100));
      const h = (420 + 900 * ((i * 0.377) % 1) ** 2) * k;
      if (i * 470 * k > v.width + 100) break;
      back.rect(x, LANE - h, w, h).fill(mix(a, INK, 0.28 + 0.12 * (i % 3)));
    }
    back.rect(v.x, LANE, v.width, 400).fill(mix(TOMATO, INK, 0.45)).rect(v.x, LANE - 3, v.width, 6).fill(INK);
  };
  if (!street) {
    app.events.on('resize', paint);
    paint();
  }

  const note = new Text({ text: '', style: { fontFamily: 'Tabela Text', fontSize: 22, fill: INK }, x: 20, y: 14 });
  app.hud.addChild(note);

  clock.onFrame((dt) => {
    read();
    // The bus moves only as far as the belly feels it: it stays in the picture.
    speed = Math.max(0, speed + ax * dt);
    if (speed <= 0 && ax < 0) ax = 0;
    far += speed * dt;
    pose.ax = ax;
    pose.distance = far;
    if (pose.state === 'burst') {
      pose.since! += dt;
      if (pose.since! > FLIGHT + 0.5) {
        pose.state = 'idle';
        refill = 0.02;
        set.patches = Math.min(5, set.patches + 1);
      }
    } else pose.state = speed > 20 ? 'driving' : 'idle';
    if (refill > 0) {
      refill = Math.min(1, refill + dt / 1.5);
      pose.fill = refill;
      if (refill >= 1) refill = 0;
    } else pose.fill = pose.state === 'burst' ? 0 : set.fill;
    const { m } = view.body;
    bus.back.visible = bus.front.visible = tin;
    view.back.visible = view.front.visible = !tin;
    if (tin) {
      const s = tinShape();
      Object.assign(tinPose, { outline: s.outline, corners: s.corners, strain: set.strain, plate: pose.plate, rip: set.fill < 1 ? set.fill : 0 });
      if (bus['over'].view.parent !== bus.front) view.release();
      bus.update(tinPose, dt);
    } else {
      const t = performance.now();
      view.update(pose, dt);
      times.push(performance.now() - t);
      ms += times[times.length - 1]!;
    }
    frame.outline = tin ? tinPose.outline : view.window;
    frame.count = pose.state === 'burst' || (pose.fill ?? 1) < 0.12 ? 0 : Math.round(set.n * Math.min(1, pose.fill ?? 1));
    crowd.view.alpha = 1;
    crowd.density = app.renderer.height / 1080;
    Object.assign(frame, { door: 'left', strain: set.strain, breath: pose.breath, ax: pose.ax, knead: pose.press ? { x: pose.press.x, y: pose.press.y, r: pose.press.r, pull: pose.press.force } : null });
    t0 = performance.now();
    if (frame.count === 0) crowd.settle(0);
    crowd.update(frame, dt);
    crowdMs += performance.now() - t0;
    frames++;

    if (!set.zoom) zoom += (zoomFor(pose.size) - zoom) * (dt > 0 ? 1 - Math.pow(2, -dt / 0.3) : 1);
    if (guest && num('guest', act <= 2 ? 1 : 0) && !tin && pose.state !== 'burst') {
      const r = Math.min(70, view.door.half * 0.86);
      const g = guest.pose as unknown as { x: number; y: number; rest: number; tilt: number; ray: Float32Array };
      g.ray.set(restRing(guest.look, r));
      Object.assign(g, { rest: r, x: view.door.x + 12, y: view.door.y, tilt: 0.35 });
      guest.lookAt = { x: view.door.x - 300, y: view.door.y + 100 };
      guests.update([guest], dt);
    } else guests.update([], dt);
    const tail = Math.max(0, m.w - 700) * K;
    if (street) {
      const z = Math.max(0.35, zoom);
      street.camera.zoom = z;
      street.camera.x = JOINT - (920 - 565 * z) / z;
      street.camera.y = LANE - 428 / z;
      state.tail = tail;
      state.breath = (clock.time / 2.86) % 1;
      state.strain = set.strain;
      state.shadows = [{ x: JOINT - 140 - tail / 2, y: LANE + 6, rx: 640 + tail / 2, ry: 26 }, { x: 130 - tail, y: LANE + 8, rx: 400, ry: 15 }];
      street.update(dt, state);
      box.position.set(JOINT, LANE - 8);
      people.forEach((p, i) => ((p.pose as { x: number }).x = JOINT - m.w * K * 1.06 - 200 - i * 150));
      queue.update(people, dt);
      hand.view.visible = !tin;
      hand.update({ x: JOINT + view.door.x * K - 210, y: LANE - 8 + view.door.y * K - 30, gesture: 'point', press: 0, strain: set.strain, angle: 0.1, scale: 1.05 }, dt);
    } else {
      world.scale.set(zoom);
      world.position.set(1882 - (565 + (view.body.shape.skin[288]! + 60) * K) * zoom, LANE - 6);
      box.position.set(0, 0);
      paint();
    }
    if (!clock.manual) note.text = `${set.n.toLocaleString('en')} people  size ${pose.size.toFixed(2)}  strain ${set.strain.toFixed(2)}  belly ${(ms / frames).toFixed(2)} ms  crowd ${(crowdMs / frames).toFixed(2)} ms`;
  });

  const local = (x: number, y: number): { x: number; y: number } => {
    const p = box.worldTransform.applyInverse(app.scene.worldTransform.apply({ x, y }));
    return { x: p.x, y: p.y };
  };
  const shove = (): void => view.shove(view.door.x, view.door.y, 1500 * view.scale, 0, 130 * view.scale);
  const burst = (): void => {
    pose.state = 'burst';
    pose.since = 0;
    refill = 0;
  };
  let held = false;
  input.events.on('down', (p) => {
    if ((p as { button?: number }).button === 2) {
      shove();
      crowd.impulse(view.door.x, view.door.y, 1300, 0, 110 * view.scale);
    } else held = true;
    if (held) pose.press = { ...local(p.x, p.y), r: 95 * view.scale, force: 1 };
  });
  input.events.on('up', () => {
    held = false;
    pose.press = null;
  });
  input.events.on('move', (p) => {
    if (held) pose.press = { ...local(p.x, p.y), r: 95 * view.scale, force: 1 };
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '+') set.n = Math.min(1e6, Math.round(set.n * 1.3));
    if (e.key === '-') set.n = Math.max(100, Math.round(set.n / 1.3));
    if (e.key === 'ArrowUp') set.strain = Math.min(1, set.strain + 0.05);
    if (e.key === 'ArrowDown') set.strain = Math.max(0, set.strain - 0.05);
    if (e.key === 's') split();
    if (e.key === 'b') burst();
    if (e.key === ' ') speed > 100 ? (ax = -1500) : (ax = 900);
    if (e.key >= '1' && e.key <= '5' && vents[Number(e.key) - 1]) {
      const v = vents[Number(e.key) - 1]!;
      v.open = v.blow = v.open ? 0 : 1;
    }
  });

  hook.action('set', (o: Partial<typeof set> & { settle?: boolean }) => {
    Object.assign(set, o);
    if (!o.settle) return;
    read();
    view.settle(pose);
    crowd.settle(set.n);
    if (!set.zoom) zoom = zoomFor(pose.size);
  });
  hook.action('split', split);
  hook.action('shove', () => {
    shove();
    crowd.impulse(view.door.x, view.door.y, 1500, 0, 110 * view.scale);
  });
  hook.action('bump', (v: number) => view.bump(v));
  /** Place in parts of the belly: 0 = cab … 1 = rear, 0 = roof … 1 = bottom. No arguments: hand away. */
  hook.action('knead', (u?: number, v?: number, force = 1) => {
    if (u === undefined) return void (pose.press = null);
    const p = { x: 0, y: 0 };
    view.body.inside(u, v!, p);
    pose.press = { ...p, r: 95 * view.scale, force };
  });
  hook.action('vent', (i: number, open: number, blow: number) => void Object.assign(vents[i]!, { open, blow }));
  hook.action('ax', (a: number, v?: number) => {
    ax = a;
    if (v !== undefined) speed = v;
  });
  hook.action('burst', burst);
  /** Leave only the belly, or nothing at all: for counting draw calls. */
  hook.action('only', (belly: boolean) => {
    for (const c of [street?.view, crowd.view, guests.view, queue.view, hand.view, note, back]) if (c) c.renderable = false;
    if (street) for (let c: Container | null = actors; c && c !== app.scene; c = c.parent) {
      c.renderable = true;
      for (const d of c.parent?.children ?? []) if (d !== c) d.renderable = false;
    }
    view.back.renderable = view.front.renderable = belly;
  });
  hook.action('measure', () => void (ms = crowdMs = frames = times.length = 0));
  hook.action('census', () => crowd.net.census());
  hook.register('belly', () => ({ size: pose.size, w: view.body.m.w, g: view.scale, air: view.air, msPerUpdate: ms / Math.max(1, frames), msMedian: [...times].sort((a, z) => a - z)[times.length >> 1], frames, paintMs, zoom, door: { ...view.door }, vents: view.vents.map((v) => ({ ...v })), drawn: crowd.countDrawn(), news: view.takeNews().map((e) => e.what) }));
  markReady();
}
void main();
