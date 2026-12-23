import { Container, Graphics, Text } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { GESTURES, HandView, type HandPose } from '../render/hand.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TURQUOISE } from '../render/palette.ts';
import { CAST, KINDS, makeLook, MOODS, PeopleView, type Kind, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { keyframe } from './keyframe.ts';
import { belly, pack, squash, standing, type FakePose } from './poses.ts';

export interface Page {
  update(dt: number): void;
  state?(): Record<string, unknown>;
  set?(name: string, value: number): void;
}
export type MakePage = (app: GameApp, q: URLSearchParams) => Page;

export function label(text: string, x: number, y: number, size = 24, color = INK): Text {
  return new Text({ text, style: { fontFamily: 'Tabela Text', fontSize: size, fill: color }, x, y, anchor: { x: 0.5, y: 0 } });
}

const cast = (name: string, seed: number): Look => ({ ...CAST[name]!, seed });

function rows(app: GameApp, colors: number[], h: number, top = 0): void {
  const g = new Graphics();
  colors.forEach((c, i) => g.rect(app.visible.x, top + i * h, app.visible.width, h).fill(c));
  if (top) g.rect(app.visible.x, 0, app.visible.width, top).fill(PAPER);
  app.scene.addChildAt(g, 0);
}

/** Every kind, and all regulars. */
const kinds: MakePage = (app) => {
  rows(app, [SUNFLOWER, mix(TURQUOISE, PAPER, 0.35), mix(PINK, PAPER, 0.3)], 360);
  const people = new PeopleView();
  const list: PersonDraw[] = [];
  const stand = (look: Look, x: number, ground: number, rest: number, mood: Mood = 'calm'): void =>
    void list.push({ pose: standing(look, x, ground, rest), look, mood, crowd: false });
  const texts = new Container();
  const special = KINDS.filter((k) => k !== 'regular') as Kind[];
  special.forEach((k, i) => {
    const look = Object.values(CAST).find((l) => l.kind === k)!;
    const rest = k === 'wrestler' ? 76 : k === 'cat' ? 44 : k === 'student' ? 52 : k === 'auntie' ? 66 : 60;
    stand({ ...look, seed: (i * 0.37 + 0.2) % 1 }, 110 + i * 190, 318, rest, k === 'sleeper' ? 'asleep' : 'calm');
    texts.addChild(label(k, 110 + i * 190, 326));
  });
  Object.keys(CAST).filter((n) => CAST[n]!.kind === 'regular').forEach((n, i) => {
    const x = 125 + (i % 8) * 238;
    const y = 360 + Math.floor(i / 8) * 360;
    stand(cast(n, (i * 0.29 + 0.1) % 1), x, y + 318, 78);
    texts.addChild(label(n, x, y + 326));
  });
  app.scene.addChild(people.view, texts);
  return { update: (dt) => people.update(list, dt) };
};

/** Moods across, people down. */
const moods: MakePage = (app, q) => {
  const set = (q.get('who') ?? 'uncle,curls,bald,auntie,cat').split(',');
  const h = 1080 / set.length;
  rows(app, [SUNFLOWER, mix(PINK, PAPER, 0.3), mix(TURQUOISE, PAPER, 0.35), PAPER, SUNFLOWER], 1046 / set.length, 34);
  const people = new PeopleView();
  const list: PersonDraw[] = [];
  const texts = new Container();
  set.forEach((n, j) => {
    MOODS.forEach((m, i) => {
      const look = cast(n, (j * 0.31 + 0.15) % 1);
      const x = 90 + i * 174;
      const p = standing(look, x, 34 + (j + 1) * (1046 / set.length) - 18, h * 0.232);
      if (m === 'squeezed') squash(p, 0.86, 1.08, { r: 0.72 }).squeeze = 0.55;
      if (m === 'crushed') squash(p, 0.98, 0.9, { l: 0.66, t: 0.98, b: 0.92 }).squeeze = 0.95;
      if (m === 'flying') p.tilt = 0.7;
      if (m === 'flying') p.y -= 14;
      if (m === 'exhale') squash(p, 0.88, 1.02);
      list.push({ pose: p, look, mood: m, crowd: false });
      if (j === 0) texts.addChild(label(m, x, 3, 22));
    });
  });
  app.scene.addChild(people.view, texts);
  return { update: (dt) => people.update(list, dt) };
};

/** A box full of people: contact lines, squashed faces. `n`, `mood`. */
const crowd: MakePage = (app, q) => {
  rows(app, [mix(TURQUOISE, INK, 0.45)], 1080);
  const n = Number(q.get('n') ?? 40);
  const people = new PeopleView({ max: Math.max(160, n) });
  const w = Number(q.get('w') ?? 1500);
  const h = Number(q.get('h') ?? 860);
  const box = [960 - w / 2, 540 - h / 2, 960 + w / 2, 540 - h / 2, 960 + w / 2, 540 + h / 2, 960 - w / 2, 540 + h / 2];
  const r = Math.sqrt((w * h) / n / Math.PI) * Number(q.get('press') ?? 1.12);
  const looks: Look[] = [];
  for (let i = 0; i < n; i++) looks.push(makeLook(i % 7 === 3 ? KINDS[1 + ((i * 5) % 9)]! : 'regular', i * 17 + 3));
  const size: Partial<Record<Kind, number>> = { wrestler: 1.3, auntie: 1.15, cat: 0.72, student: 0.86 };
  const poses = pack(box, looks.map((l) => r * (size[l.kind] ?? 1)), 4, n > 100 ? 40 : 90);
  const mood = q.get('mood') as Mood | null;
  const list = poses.map((pose, i): PersonDraw => ({ pose, look: looks[i]!, mood: mood ?? (looks[i]!.kind === 'sleeper' ? 'asleep' : (['squeezed', 'crushed', 'squeezed', 'waiting', 'exhale', 'crushed'] as const)[i % 6]!), crowd: true }));
  app.scene.addChild(people.view);
  let ms = 0;
  let k = 0;
  return {
    update: (dt) => {
      for (const p of poses) p.tilt += Math.sin(app.clock.time * 3 + p.id) * 0.0008;
      const t = performance.now();
      people.update(list, dt);
      ms += performance.now() - t;
      k++;
    },
    state: () => ({ people: n, msPerUpdate: ms / Math.max(1, k), updates: k }),
  };
};

/** A bus with its people, ready to put somewhere. x, y = where the cab joins, on the ground line. */
export function fullBus(scene: Container, o: { x: number; ground: number; scale: number; strain: number; people: number; w?: number; h?: number; state?: BusPose['state']; patches?: number; plate?: string; seed?: number }): { update(dt: number): void; bus: BusView; pose: BusPose; list: PersonDraw[] } {
  const box = new Container();
  box.position.set(o.x, o.ground);
  box.scale.set(o.scale);
  scene.addChild(box);
  const bus = new BusView();
  const people = new PeopleView();
  const y = -FLOOR_HEIGHT + 40 * o.strain;
  const { outline, corners } = belly(0, y, o.w ?? 640, o.h ?? 400, o.strain);
  const pose: BusPose = { outline, corners, ground: 0, strain: o.strain, state: o.state ?? 'idle', patches: o.patches ?? 0, plate: o.plate ?? String(o.people + 1), since: 0.9 };
  const list = crowdIn(outline, o.people, o.strain, o.seed ?? 5);
  box.addChild(bus.back);
  if (o.state !== 'burst') box.addChild(people.view);
  box.addChild(bus.front);
  return {
    bus, pose, list,
    update(dt) {
      bus.update(pose, dt);
      people.update(list, dt);
    },
  };
}

const SIZES: Partial<Record<Kind, number>> = { wrestler: 1.28, auntie: 1.14, cat: 0.74, student: 0.86 };
export function crowdIn(outline: number[], n: number, strain: number, seed: number, fixed: FakePose[] = []): PersonDraw[] {
  let area = 0;
  for (let i = 0; i < outline.length; i += 2) {
    const j = (i + 2) % outline.length;
    area += outline[i]! * outline[j + 1]! - outline[j]! * outline[i + 1]!;
  }
  const looks: Look[] = [];
  for (let i = 0; i < n; i++) looks.push(makeLook(i % 5 === 3 ? KINDS[1 + ((i * 5) % 9)]! : 'regular', i * 17 + seed));
  const r = Math.min(66, Math.sqrt(Math.abs(area) / 2 / Math.max(1, n) / Math.PI) * 1.08);
  const poses = pack(outline, looks.map((l) => r * (SIZES[l.kind] ?? 1)), seed, 90, fixed);
  return poses.map((pose, i) => {
    const kind = looks[i]!.kind;
    const s = (pose.squeeze = Math.min(1, strain * 0.75 + 0.3 * pose.squeeze));
    const k = (i * 7 + seed) % 10;
    const mood: Mood = kind === 'sleeper' ? 'asleep' : s > 0.72 ? (k < 6 ? 'crushed' : k < 9 ? 'squeezed' : 'exhale') : s > 0.42 ? (k < 5 ? 'squeezed' : k < 8 ? 'waiting' : 'calm') : k < 6 ? 'calm' : 'waiting';
    return { pose, look: looks[i]!, mood, crowd: true };
  });
}

/** The bus from empty to torn. */
const strain: MakePage = (app) => {
  rows(app, [SUNFLOWER, mix(TURQUOISE, PAPER, 0.35), mix(PINK, PAPER, 0.3)], 360);
  const cells = [0, 0.25, 0.45, 0.62, 0.8, 1].map((s, i) => ({ strain: s, people: [6, 14, 22, 28, 34, 40][i]!, text: `strain ${s}` }));
  const buses = cells.map((c, i) => fullBus(app.scene, { x: 390 + (i % 3) * 640, ground: 346 + Math.floor(i / 3) * 360, scale: 0.45, strain: c.strain, people: c.people, seed: i + 3 }));
  buses.push(fullBus(app.scene, { x: 390, ground: 1066, scale: 0.45, strain: 1, people: 0, state: 'burst', plate: '0' }));
  buses.push(fullBus(app.scene, { x: 1030, ground: 1066, scale: 0.45, strain: 0.3, people: 12, patches: 5, seed: 11 }));
  buses.push(fullBus(app.scene, { x: 1670, ground: 1066, scale: 0.45, strain: 0.5, people: 26, patches: 1, state: 'driving', seed: 12 }));
  [...cells.map((c) => c.text), 'burst', '5 patches', 'driving'].forEach((s, i) => app.scene.addChild(label(s, 300 + (i % 3) * 640, 326 + Math.floor(i / 3) * 360, 22)));
  let d = 0;
  return { update: (dt) => { d += dt * 500; buses[8]!.pose.distance = d; for (const b of buses) b.update(dt); } };
};

/** One bus, large. `s` = strain, `n` = people, `state`, `patches`. */
const bus: MakePage = (app, q) => {
  rows(app, [SUNFLOWER], 1080);
  const s = Number(q.get('s') ?? 0.4);
  const b = fullBus(app.scene, { x: 1180, ground: 900, scale: Number(q.get('k') ?? 1.35), strain: s, people: Number(q.get('n') ?? 24), state: (q.get('state') ?? 'idle') as BusPose['state'], patches: Number(q.get('patches') ?? 0), plate: q.get('plate') ?? undefined });
  return { update: (dt) => { if (b.pose.state === 'burst') b.pose.since = app.clock.time; b.update(dt); }, set: (name, v) => { if (name === 'strain') b.pose.strain = v; } };
};

/** All gestures, then the push against a wall at three strengths, then the way from one gesture to the next. */
const hand: MakePage = (app) => {
  rows(app, [SUNFLOWER, mix(TURQUOISE, PAPER, 0.35), mix(PINK, PAPER, 0.3)], 360);
  const hands: { view: HandView; pose: HandPose }[] = [];
  const texts = new Container();
  const add = (x: number, row: number, pose: Omit<HandPose, 'x' | 'y'>, text: string, dx = 0, dy = 0): void => {
    const view = new HandView();
    app.scene.addChild(view.view);
    hands.push({ view, pose: { scale: row === 0 ? 0.8 : 0.88, ...pose, x: x + dx, y: row * 360 + 172 + dy } });
    texts.addChild(label(text, x, row * 360 + 324, 22));
  };
  // The touching spot is not the middle of the drawing: dx, dy put it there.
  const middle: Record<string, [number, number]> = { open: [96, -20], point: [140, 0], grab: [80, 10], push: [66, 10], strain: [60, 0], pull: [20, -40], thumb: [40, 20] };
  GESTURES.forEach((gesture, i) => add(140 + i * 273, 0, { gesture }, gesture, ...middle[gesture]!));
  const wall = new Graphics();
  app.scene.addChild(wall);
  [0, 0.35, 0.7, 1].forEach((press, i) => {
    const x = 150 + i * 310;
    wall.rect(x + 70, 370, 14, 306).fill(INK);
    add(x, 1, { gesture: i < 2 ? 'push' : 'strain', press }, `press ${press}`, 70, 0);
  });
  add(1430, 1, { gesture: 'push', angle: -0.5, press: 0.3 }, 'angle -0.5', 40);
  add(1740, 1, { gesture: 'grab', flip: true }, 'flip', -80);
  // Six moments of one change, held at half a second: each hand started its change a little later.
  const start = [0, 0.03, 0.06, 0.1, 0.15, 0.4];
  start.forEach((s, i) => add(150 + i * 322, 2, { gesture: 'open' }, `open to push, ${s * 1000} ms`, 66, 10));
  app.scene.addChild(texts);
  return {
    update: (dt) => hands.forEach((h, i) => {
      const k = i - (hands.length - start.length);
      if (k >= 0) {
        if (app.clock.time > 0.5) return;
        h.pose.gesture = app.clock.time > 0.5 - start[k]! ? 'push' : 'open';
      }
      h.view.update(h.pose, dt);
    }),
  };
};

export const pages: Record<string, MakePage> = { kinds, moods, crowd, strain, bus, hand, key: keyframe };
