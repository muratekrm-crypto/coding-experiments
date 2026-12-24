import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { BellyView, sizeFor, type BellyPose } from '../render/belly.ts';
import { BusView } from '../render/bus.ts';
import { CrowdView, type CrowdFrame } from '../render/crowd/index.ts';
import { farGiants, GIANTS, GiantView, type GiantKind, type GiantPose } from '../render/giants/index.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { sheet } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../render/palette.ts';

/**
 * Lab for T51, the giants of Act IV. `?view=door` (default): one giant in front of the real belly, `&kind=ferry`; `view=sheet`: all ten;
 * `view=far`: the horizon; `view=poster`: the ferry, stuck.
 * By hand: hold the mouse to shove, let go: it stays, falls out, or goes in. 1 … 0 choose the giant, B bursts, arrows = its own trick.
 * For scripts: do('set', {door, press, …any part of GiantPose}), do('kind', k), do('tumble'), do('shove'), do('belly', {n, strain}).
 */
const HOLDS: Record<GiantKind, number> = { ferry: 84000, market: 62500, stadium: 131000, campus: 48200, wedding: 71300, hamam: 56400, factory: 93100, ministry: 118500, airliner: 77700, tower: 207249 };

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: TOMATO });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const query = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(query.get(k) || d);
  const mode = query.get('view') ?? 'door';
  const { clock, input } = app;

  const back = new Graphics();
  const world = new Container();
  app.scene.addChild(back, world);
  const STREET = num('street', 985);
  const paint = (): void => {
    const v = app.visible;
    const [a, b] = mode === 'poster' ? [SUNFLOWER, mix(SUNFLOWER, PAPER, 0.3)] : [mix(TOMATO, SUNFLOWER, 0.34), mix(TOMATO, SUNFLOWER, 0.56)];
    const [cx, cy] = [num('sunx', 760), num('suny', 900)];
    back.clear().rect(v.x, v.y, v.width, v.height).fill(a);
    for (let i = 0; i < 22; i++) {
      const c = (i / 22) * Math.PI * 2 + 0.07;
      back.poly([cx, cy, cx + Math.cos(c - 0.075) * 2600, cy + Math.sin(c - 0.075) * 2600, cx + Math.cos(c + 0.075) * 2600, cy + Math.sin(c + 0.075) * 2600]).fill(b);
    }
    if (mode === 'sheet') return;
    if (mode === 'poster') back.rect(v.x, STREET - 150, v.width, 200).fill({ color: mix(TOMATO, SUNFLOWER, 0.35), alpha: 0.3 });
    back.rect(v.x, STREET, v.width, 400).fill(mix(PAPER, TOMATO, 0.2)).rect(v.x, STREET - 3, v.width, 7).fill(INK);
    back.rect(v.x, STREET + 46, v.width, 400).fill(mix(TOMATO, INK, 0.45)).rect(v.x, STREET + 43, v.width, 7).fill(INK);
  };
  app.events.on('resize', paint);
  paint();

  const ms = { paint: 0, longest: 0, update: 0, frames: 0, slices: [] as number[] };
  const costs: unknown[] = [];
  const make = (kind: GiantKind): GiantView => {
    const t0 = performance.now();
    const g = new GiantView(kind, { slices: true });
    ms.slices = [];
    ms.longest = 0;
    for (let ready = false; !ready; ) {
      const last = performance.now();
      ready = g.work(0);
      ms.slices.push(Math.round((performance.now() - last) * 10) / 10);
      ms.longest = Math.max(ms.longest, performance.now() - last);
    }
    ms.paint = performance.now() - t0;
    costs.push({ kind, paint: Math.round(ms.paint), slices: ms.slices.length, longest: ms.longest.toFixed(1), slow: ms.slices.map((t, i) => [i, t]).filter(([, t]) => t! > 12), bytes: g.bytes });
    return g;
  };

  if (mode === 'far') {
    // As large as they are meant to be, and once more three times as large.
    const t0 = performance.now();
    const far = farGiants();
    ms.paint = performance.now() - t0;
    const k = num('scale', 1.6);
    back.clear().rect(-400, -400, 3000, 2000).fill(mix(TOMATO, SUNFLOWER, 0.5)).rect(-400, 905, 3000, 600).fill(mix(TOMATO, INK, 0.45)).rect(-400, 902, 3000, 6).fill(INK);
    GIANTS.forEach((kind, i) => {
      const s = new Sprite(far[kind]);
      s.scale.set(kind === 'tower' ? k * 1.5 : k);
      s.position.set(kind === 'tower' ? 1770 : 180 + (i % 5) * 335, kind === 'tower' ? 625 : 300 + Math.floor(i / 5) * 290);
      const t = new Sprite(far[kind]);
      t.position.set(110 + i * 188, 903);
      const u = new Sprite(far[kind]);
      u.scale.set(0.5);
      u.position.set(110 + i * 188, 1030);
      world.addChild(s, t, u);
    });
    hook.register('giants', () => ({ ms, bytes: far.ferry.source.width * far.ferry.source.height * 4 }));
    markReady();
    return;
  }

  if (mode === 'sheet') {
    const from = num('from', 0);
    const list = GIANTS.slice(from, from + num('count', 10));
    const cols = num('cols', 4);
    const k = num('scale', 0.36);
    const giants = list.map((kind) => make(kind));
    const [w, h] = [1900 / cols, num('rowh', 350)];
    giants.forEach((g, i) => {
      const box = new Container({ children: [g.view] });
      box.scale.set(k);
      box.position.set(12 + w * ((i % cols) + 0.5), 40 + h * Math.floor(i / cols) + h * 0.86);
      // The tower needs the room of two rows.
      if (giants.length === 10 && i === 9) box.position.set(1452, 1064);
      world.addChild(box);
    });
    const set: Partial<GiantPose> = {};
    hook.action('set', (o: Partial<GiantPose>) => void Object.assign(set, o));
    clock.onFrame((dt) => giants.forEach((g, i) => g.update({ x: 0, y: 0, people: HOLDS[list[i]!], breath: Math.sin(clock.time * 2.2 + i), ...set }, dt)));
    hook.register('giants', () => ({ ms, all: costs }));
    markReady();
    return;
  }

  // -- the bus
  const poster = mode === 'poster';
  if (poster) {
    // Who is next: they wait at the horizon, pale. And the name of the game.
    const far = farGiants();
    for (const [kind, x, k] of [['tower', 1812, 2.5], ['stadium', 1560, 2.1], ['wedding', 660, 2.3], ['hamam', 1240, 2.2], ['factory', 980, 1.9], ['ministry', 330, 2.2], ['market', 60, 2]] as const) {
      const s = new Sprite(far[kind]);
      s.scale.set(k);
      s.position.set(x, STREET - 4);
      s.alpha = 0.3;
      app.scene.addChildAt(s, 1);
    }
    const { canvas, p } = sheet(680, 250, 1.5, 334, 122);
    p.text('ONE MORE', 0, 0, 112, TOMATO, { shadow: 9, outline: 5, slip: 0.6 }).text('PASSENGER', 4, 100, 94, PAPER, { shadow: 9, outline: 5, slip: 0.6 });
    const title = new Sprite(Texture.from(canvas));
    title.setSize(680, 250);
    title.scale.set(title.scale.x * num('title', 1.25));
    title.anchor.set(0.49, 0.49);
    title.position.set(num('titlex', 480), num('titley', 215));
    title.rotation = -0.055;
    app.scene.addChild(title);
  }
  const bus = new BusView();
  const belly = new BellyView({ bus });
  const crowd = new CrowdView();
  const S = num('s', poster ? 0.5 : 0.6);
  const rear = new Container({ children: [belly.back, crowd.view] });
  const front = new Container({ children: [belly.front] });
  const hand = new HandView();
  // The giant may be drawn smaller than the bus: `g`. It lives in its own units, the hand in those of the world.
  const G = num('g', 1);
  const between = new Container();
  between.scale.set(G);
  world.addChild(rear, between, front, hand.view);
  const people = { n: num('n', 200000), strain: num('strain', 0.5), size: num('size', 0) };
  const bellyPose: BellyPose = { size: people.size || sizeFor(people.n), strain: people.strain, state: 'idle', plate: '', breath: 0, door: { open: 1, heat: 0 }, vents: [null, null, null, null, null] };
  const frame: CrowdFrame = { outline: belly.window, count: people.n };
  belly.settle(bellyPose);
  crowd.settle(people.n);

  let giant = make((query.get('kind') as GiantKind) || 'ferry');
  between.addChild(giant.view);
  const pose: GiantPose = { x: 0, y: STREET / G, way: { x: 0, y: 0, angle: 0, half: 100 }, door: 0, press: 0, people: HOLDS[giant.kind], inside: num('inside', 0.72) };
  const own: Partial<GiantPose> = {};
  const handPose: HandPose = { x: 0, y: 0, gesture: 'push', press: 0, strain: 0, angle: 0, scale: num('hand', 1.35) };
  const DOOR = num('doorx', 1240);
  const note = new Text({ text: '', style: { fontFamily: 'Tabela Text', fontSize: 22, fill: INK }, x: 20, y: 14 });
  app.hud.addChild(note);

  const place = (): void => {
    belly.update(bellyPose, 0);
    const at = DOOR - belly.door.x * S;
    for (const c of [rear, front]) {
      c.scale.set(S);
      c.position.set(at, STREET - 4);
    }
  };
  place();
  const way = pose.way!;
  const aim = (): void => {
    way.x = (rear.x + belly.door.x * S) / G;
    way.y = (rear.y + belly.door.y * S) / G;
    way.angle = belly.door.angle;
    way.half = (belly.door.half * S) / G;
  };
  aim();
  pose.x = giant.standAt(way, pose.folds);
  let popped = false;
  let held = 0;
  let holding = false;
  let free = false;
  clock.onFrame((dt) => {
    if (free) {
      // By hand: the longer it is held the deeper it goes; half in, it stays.
      held = Math.max(0, held + dt * (holding ? 0.42 : held > 0.45 ? 0 : -1.4));
      own.press = holding ? 0.9 : 0;
      own.door = held > 0.72 ? 1 : held;
      if (giant.gone) held = 0;
    }
    bellyPose.breath = Math.sin(clock.time * 2.2);
    bellyPose.strain = people.strain;
    Object.assign(pose, { breath: bellyPose.breath }, own);
    const d = giant.body.door;
    bellyPose.door = { open: 1, heat: Math.sin(Math.PI * Math.min(1, d)) };
    belly.update(bellyPose, dt);
    aim();
    const t0 = performance.now();
    giant.update(pose, dt);
    ms.update += performance.now() - t0;
    ms.frames++;
    if (giant.body.gone >= 0 && !popped) {
      popped = true;
      belly.shove(belly.door.x, belly.door.y, 2600, -900, 700);
      crowd.impulse(belly.door.x + 200, belly.door.y - 300, 2600, -1600, 900);
    } else if (giant.body.gone < 0) popped = false;
    frame.count = people.n + (giant.gone ? HOLDS[giant.kind] : 0);
    crowd.density = app.renderer.height / 1080;
    Object.assign(frame, { door: 'left', strain: people.strain, breath: bellyPose.breath });
    crowd.update(frame, dt);
    const { palm } = giant;
    hand.view.visible = num('hand', 1) > 0 && !giant.gone && !giant.tumbling && d < 0.94 && (pose.press ?? 0) > 0.02;
    Object.assign(handPose, { x: palm.x * G - num('hx', 0) * Math.cos(palm.angle), y: palm.y * G - num('hx', 0) * Math.sin(palm.angle), angle: Math.max(-0.8, palm.angle * 0.8), press: (pose.press ?? 0) * 0.8, strain: (pose.press ?? 0) * 0.8, gesture: (pose.press ?? 0) > 0.7 ? 'strain' : 'push' });
    hand.update(handPose, dt);
    if (!clock.manual) note.text = `${giant.kind}  door ${d.toFixed(2)}  update ${(ms.update / ms.frames).toFixed(2)} ms  painted in ${ms.paint.toFixed(0)} ms, longest slice ${ms.longest.toFixed(0)} ms`;
  });

  const choose = (kind: GiantKind): void => {
    giant.destroy();
    giant = make(kind);
    between.addChild(giant.view);
    pose.people = HOLDS[kind];
    for (const k of Object.keys(own)) delete own[k as keyof GiantPose];
    for (const k of ['slosh', 'carpet', 'wave', 'awake', 'band', 'soap', 'whistle', 'stamps', 'folds', 'mood', 'lookAt', 'lean'] as const) delete pose[k];
    Object.assign(pose, { door: 0, press: 0, x: giant.standAt(way, pose.folds) });
    held = 0;
    rear.visible = front.visible = true;
    ms.update = ms.frames = 0;
  };
  const tumble = (): void => {
    own.door = 0;
    // The bus has burst: there is nothing left to bump into.
    rear.visible = front.visible = false;
    giant.tumble(way.x + 60, way.y, -900, -1300, -7);
    pose.x = giant.standAt(way, pose.folds) - 60;
  };
  hook.action('set', (o: Partial<GiantPose>) => {
    Object.assign(own, o);
    if (o.folds !== undefined) pose.x = giant.standAt(way, o.folds);
    for (const [k, v] of Object.entries(o)) if (v === undefined) delete own[k as keyof GiantPose], delete pose[k as keyof GiantPose];
  });
  hook.action('kind', choose);
  hook.action('tumble', tumble);
  hook.action('shove', (f?: number) => giant.shove(f));
  hook.action('thump', (u: number, v: number) => giant.thump(u, v));
  hook.action('settle', () => giant.settle(pose));
  hook.action('belly', (o: Partial<typeof people>) => {
    Object.assign(people, o);
    bellyPose.size = people.size || sizeFor(people.n);
    belly.settle({ ...bellyPose, strain: people.strain });
    crowd.settle(people.n);
    place();
    aim();
    pose.x = giant.standAt(way, pose.folds);
  });
  hook.action('only', () => {
    for (const c of [back, rear, front, hand.view, note]) c.renderable = false;
  });
  /** Draw calls of one picture, with the giant and without it. */
  hook.action('draws', () => {
    const { gl } = app.renderer as unknown as { gl: WebGL2RenderingContext };
    const count = (): number => {
      let n = 0;
      const names = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const;
      const old = names.map((k) => gl[k]);
      names.forEach((k, i) => ((gl as unknown as Record<string, unknown>)[k] = (...a: unknown[]) => (n++, (old[i] as (...b: unknown[]) => void).apply(gl, a))));
      app.renderer.render(app.stage);
      names.forEach((k) => delete (gl as unknown as Record<string, unknown>)[k]);
      return n;
    };
    const all = count();
    between.visible = false;
    const without = count();
    between.visible = true;
    drawn = { all, without };
  });
  let drawn = { all: 0, without: 0 };
  hook.register('giant', () => ({ drawn, kind: giant.kind, door: giant.body.door, gone: giant.gone, palm: { ...giant.palm }, way: { ...way }, bytes: giant.bytes, msUpdate: ms.update / Math.max(1, ms.frames), msPaint: ms.paint, msSlice: ms.longest, tumbling: giant.tumbling }));

  input.events.on('down', () => {
    free = holding = true;
    giant.shove(0.7);
  });
  input.events.on('up', () => void (holding = false));
  window.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9') choose(GIANTS[(Number(e.key) + 9) % 10]!);
    if (e.key === 'b') tumble();
  });
  markReady();
}
void main();
