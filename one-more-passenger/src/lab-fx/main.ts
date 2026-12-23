import { Container, Sprite, Text, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { keyframe } from '../lab-art/keyframe.ts';
import { fullBus } from '../lab-art/pages.ts';
import { ell, noise1, poly, sheet, toned } from '../render/ink.ts';
import { FxLayer, PrintFilter, Shake, TimeWarp, type PopQuality, type Vent } from '../render/fx/index.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';

// Lab for T16. `?view=` payout (n, grade), pops, burst (props, calm=1), small, breath, big, key, sheet, perf. `print=0` turns the print pass off.
const GROUND = 930;

function backdrop(plain = false): Sprite {
  const s = sheet(1920, 1080, 1);
  const { p } = s;
  p.fill(poly(-20, -20, 1940, -20, 1940, 1100, -20, 1100), SUNFLOWER, { slip: 0, under: null });
  const light = mix(SUNFLOWER, PAPER, 0.34);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.07;
    p.fill(poly(960, 560, 960 + Math.cos(a - 0.075) * 1700, 560 + Math.sin(a - 0.075) * 1700, 960 + Math.cos(a + 0.075) * 1700, 560 + Math.sin(a + 0.075) * 1700), light, { under: null, slip: 0 });
  }
  if (plain) return new Sprite(Texture.from(s.canvas));
  const town = mix(SUNFLOWER, TOMATO, 0.3);
  for (let i = 0, x = -60; x < 1950; i++) {
    const w = 140 + 80 * noise1(i * 1.7, 14);
    const y = GROUND - 220 - 120 * noise1(i * 1.1, 19);
    const house = poly(x, y, x + w, y, x + w, GROUND, x, GROUND);
    p.fill(house, town, { under: null, slip: 0 }).tone(house, toned(town), (_x, yy) => 0.6 * Math.max(0, (yy - y - 60) / 340));
    x += w + 4;
  }
  const walk = poly(-20, GROUND - 34, 1940, GROUND - 34, 1940, GROUND + 74, -20, GROUND + 74);
  p.fill(walk, PAPER, { slip: 0 });
  for (let i = 0; i < 26; i++) p.line([i * 80 - 10, GROUND - 32, i * 80 - 54, GROUND + 72], 3, { ends: [1, 1] });
  p.line([-20, GROUND - 34, 960, GROUND - 35, 1940, GROUND - 34], 7, { ends: [1, 1] });
  const road = poly(-20, GROUND + 74, 1940, GROUND + 74, 1940, 1100, -20, 1100);
  p.fill(road, mix(TURQUOISE, INK, 0.1), { slip: 0 }).line([-20, GROUND + 74, 960, GROUND + 75, 1940, GROUND + 74], 8, { ends: [1, 1] });
  return new Sprite(Texture.from(s.canvas));
}

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);
  const view = q.get('view') ?? 'payout';
  const { clock } = app;

  const t0 = performance.now();
  const fx = new FxLayer({ seed: num('seed', 1) });
  const paintMs = performance.now() - t0;
  fx.visible = app.visible;
  fx.reduceFlash = q.get('calm') === '1';
  const shake = new Shake();
  shake.strength = num('shake', 1);
  fx.onShake = (t) => shake.add(t);
  const warp = new TimeWarp();
  const print = new PrintFilter();
  print.strength = num('print', 1);
  print.attach(app.stage, app.visible);
  const camera = new Container();
  app.scene.addChild(camera);
  const log: string[] = [];
  const text = (s: string, x: number, y: number, size = 30): void => void camera.addChild(new Text({ text: s, style: { fontFamily: 'Tabela Text', fontSize: size, fill: INK }, x, y, anchor: { x: 0.5, y: 0 } }));

  let ms = 0;
  let worst = 0;
  let frames = 0;
  let scene: (dt: number) => void = () => {};
  /** Runs once when the clock passes a time. */
  const cues: { at: number; fn: () => void }[] = [];
  const at = (t: number, fn: () => void): void => void cues.push({ at: t, fn });

  if (view === 'payout') {
    camera.addChild(backdrop());
    const n = num('n', 40);
    const s = 0.55;
    const bus = fullBus(camera, { x: 1180, ground: GROUND, scale: 1.05, strain: s, people: Math.min(34, n), state: 'driving' });
    camera.addChild(fx.scene, fx.over);
    const box = bus.bus.back.parent!;
    const heads = bus.list.map((d) => d.pose).sort((a, b) => a.x - b.x);
    const path = new Float32Array(heads.length * 2 + 2);
    const to = { x: 1640, y: 200 };
    let x = 0;
    let v = 0;
    let money = 0;
    const counter = new Text({ text: '\u20AF 0', style: { fontFamily: 'Tabela Display', fontSize: 64, fill: INK }, x: 1640, y: 210, anchor: { x: 0.5, y: 0 } });
    camera.addChildAt(counter, 1);
    const place = (): void => {
      heads.forEach((h, i) => path.set([box.x + h.x * 1.05, box.y + (h.y - h.rest * 0.4) * 1.05], i * 2));
      path.set([box.x + 105, box.y - 470], heads.length * 2);
    };
    place();
    at(0.1, () => {
      const plan = fx.pay({ path, count: n, total: n * 3, to, onArrive: (_a, sum) => void (money = sum), onDone: () => {
        log.push(`done ${clock.time.toFixed(2)} money ${money}`);
        fx.stamp(['TIGHT!', 'SARDINES!', 'ONE PERSON!'][num('grade', 1) - 1]!, 860, 330, { grade: num('grade', 1) as 1 | 2 | 3, sub: ['×1.4', '×2.2', '×3'][num('grade', 1) - 1]! });
        fx.fareNumber(1640, 400, n * 3, { size: 0.9 });
      } });
      log.push(`${plan.fares.length} coins, ${plan.length.toFixed(2)} s`);
    });
    scene = (dt) => {
      if (clock.time > 0.1) v = Math.min(120, v + 90 * dt);
      x += v * dt;
      box.x = 1100 + x;
      bus.pose.distance = x;
      place();
      counter.text = `\u20AF ${money.toLocaleString('en-US')}`;
      bus.update(dt);
      if (v > 0) {
        const w = bus.bus.spot('wheel.rear');
        fx.dust(box.x + w.x * 1.05, GROUND, Math.PI + 0.2, 0.5);
      }
    };
  } else if (view === 'pops') {
    camera.addChild(backdrop(true), fx.scene, fx.over);
    (['perfect', 'good', 'dull'] as PopQuality[]).forEach((quality, i) => {
      const x = 430 + i * 570;
      text(quality, x, 900, 40);
      const wall = sheet(60, 640, 1);
      wall.p.solid([10, 10, 10, 10, 34, 8, 34, 8, 36, 230, 36, 230, 10, 230, 10, 230], TOMATO, 8).solid([10, 430, 10, 430, 36, 430, 36, 430, 34, 630, 34, 630, 10, 630, 10, 630], TOMATO, 8);
      const w = camera.addChildAt(new Sprite(Texture.from(wall.canvas)), 1);
      w.position.set(x - 10, 200);
      at(0.05, () => fx.pop(x, 530, quality, { word: 'POP!' }));
    });
  } else if (view === 'burst') {
    camera.addChild(backdrop());
    const full = fullBus(camera, { x: 1130, ground: GROUND, scale: 1.05, strain: 0.98, people: 34 });
    const fullBox = camera.children.at(-1)!;
    const torn = fullBus(camera, { x: 1130, ground: GROUND, scale: 1.05, strain: 1, people: 0, state: 'burst', plate: '1' });
    const tornBox = camera.children.at(-1)!;
    tornBox.visible = false;
    camera.addChild(fx.scene, fx.over);
    let since = -1;
    at(0.1, () => {
      since = 0;
      fx.burst(800, 560, { ground: GROUND + 4, depth: 58, rx: 360, ry: 260, props: num('props', 14), onLand: (p, s) => void (s > 0.5 && log.push(`${p.kind} ${s.toFixed(2)}`)) });
      warp.hitStop(num('stop', 0));
    });
    scene = (dt) => {
      if (since < 0) full.update(dt);
      else {
        // The people are T17's: here they are simply gone.
        fullBox.visible = false;
        tornBox.visible = true;
        since += dt;
        torn.pose.since = since;
        torn.update(dt);
        const d = torn.bus.spot('cab.window');
        if (since > 0.6) fx.dizzy(tornBox.x + d.x * 1.05, tornBox.y + (d.y - 90) * 1.05, 54);
      }
    };
    hook.action('sweep', () => fx.sweep({ to: { x: 1640, y: 120 }, total: 100, onArrive: (v) => void log.push(`+${v}`) }));
  } else if (view === 'small') {
    camera.addChild(backdrop(true), fx.scene, fx.over);
    for (const [s, x, y] of [['steam', 200, 470], ['rivet', 620, 470], ['dizzy', 980, 470], ['purchase', 1320, 470], ['fare number', 1700, 470], ['drip', 200, 980], ['sweat', 540, 980], ['dust', 960, 980], ['speed lines', 1460, 980]] as const) text(s, x, y);
    const head = sheet(160, 160, 1, 80, 80);
    head.p.solid(ell(0, 0, 60), mix(PAPER, TOMATO, 0.25), 8);
    for (const [x, y] of [[980, 360], [540, 850], [1320, 330]] as const) {
      const h = camera.addChildAt(new Sprite(Texture.from(head.canvas)), 1);
      h.position.set(x - 80, y - 80);
    }
    at(0.1, () => {
      fx.rivet(480, 330, -0.5, { ground: 450 });
      fx.sparkle(1320, 330);
      fx.fareNumber(1700, 380, 12, { size: 1 });
      fx.fareNumber(1700, 270, 1250, { size: 0.6 });
    });
    scene = () => {
      fx.steam(200, 440, -Math.PI / 2 - 0.2, Math.min(1, clock.time * 1.2));
      fx.dizzy(980, 306, 62);
      fx.drip(200, 640, 960, 2.4);
      fx.sweat(540, 800, 0.8);
      fx.dust(1080, 960, Math.PI + 0.1, 0.8);
      fx.speedLines(1460, 800, 620, 260, Math.PI, 0.7);
    };
  } else if (view === 'breath') {
    camera.addChild(backdrop());
    const bus = fullBus(camera, { x: 1130, ground: GROUND, scale: 1.05, strain: 0.5, people: 28 });
    const box = camera.children.at(-1)!;
    camera.addChild(fx.scene, fx.over);
    const vents: Vent[] = [];
    scene = (dt) => {
      // A bar of 2.4 s: in for 1.5 s, out for 0.9 s.
      const u = (clock.time % 2.4) / 2.4;
      const flow = u < 0.62 ? -Math.sin((u / 0.62) * Math.PI) * 0.8 : Math.sin(((u - 0.62) / 0.38) * Math.PI);
      const { outline, corners } = bus.pose;
      vents.length = 0;
      vents.push({ x: box.x + (outline[0]! - 8) * 1.05, y: box.y + ((outline[1]! + outline[outline.length - 1]!) / 2) * 1.05, angle: Math.PI, size: 1.5 });
      for (const f of [0.2, 0.5, 0.8]) {
        const i = Math.round(corners[0] + (corners[1] - corners[0]) * f);
        vents.push({ x: box.x + outline[i * 2]! * 1.05, y: box.y + (outline[i * 2 + 1]! - 24) * 1.05, angle: -Math.PI / 2 + (f - 0.5) * 0.8, size: 0.9 });
      }
      bus.list.forEach((d, i) => {
        if (i % 3 === 0) vents.push({ x: box.x + d.pose.x * 1.05, y: box.y + (d.pose.y + d.pose.rest * 0.4) * 1.05, angle: -Math.PI / 2 + (i % 2 ? 0.6 : -0.6), size: 0.55 });
        d.mood = flow > 0.2 ? 'exhale' : 'squeezed';
      });
      fx.breathe(vents, flow);
      bus.update(dt);
    };
  } else if (view === 'big') {
    camera.addChild(backdrop(), fx.scene, fx.over);
    at(0.1, () => fx.confetti());
    at(0.15, () => fx.stamp('ONE PERSON!', 960, 420, { grade: 3, sub: '×3' }));
  } else if (view === 'sheet') {
    camera.addChild(backdrop(true));
    const s = new Sprite(new Texture({ source: fx.art.source }));
    const [x, y, k] = (q.get('zoom') ?? '0,0,0').split(',').map(Number) as [number, number, number];
    s.scale.set(k || Math.min(1920 / fx.art.source.width, 1080 / fx.art.source.height));
    s.position.set(-x * s.scale.x, -y * s.scale.x);
    camera.addChild(s);
  } else if (view === 'key') {
    const page = keyframe(app, q);
    const small = new Text({ text: 'Greased Sill: the next three shoves slide in. 1,250 fares. İnecek var! (16 px)', style: { fontFamily: 'Tabela Text', fontSize: 16, fill: INK }, x: 700, y: 1040 });
    const small2 = new Text({ text: 'Second Belly: +40% room, no questions asked (16 px)', style: { fontFamily: 'Tabela Text', fontSize: 16, fill: PAPER }, x: 1300, y: 1040 });
    app.hud.addChild(small, small2);
    scene = (dt) => page.update(dt);
  } else if (view === 'perf') {
    camera.addChild(backdrop(), fx.scene, fx.over);
    const props = num('props', 120);
    at(0.1, () => fx.burst(960, 500, { ground: GROUND, props }));
  } else throw new Error(`No view '${view}'`);

  const steps: number[] = [];
  clock.onFrame((dt) => {
    for (const c of cues.splice(0)) (clock.time >= c.at ? c.fn() : void cues.push(c));
    const k = warp.update(dt);
    scene(dt * k);
    const t = performance.now();
    fx.update(dt * k);
    const used = performance.now() - t;
    ms += used;
    worst = Math.max(worst, used);
    steps.push(used);
    frames++;
    shake.update(dt);
    shake.apply(camera);
    print.update(app.visible, app.scale);
  });
  hook.register('fx', () => {
    const sorted = [...steps].sort((a, b) => a - b);
    return { ...fx.counts, busy: fx.busy, paintMs, mean: ms / Math.max(1, frames), p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0, worst, frames, series: steps.slice(0, 180), atlas: [fx.art.source.width, fx.art.source.height], log: log.slice(-40) };
  });
  hook.action('print', (on: number) => void (print.strength = on));
  hook.action('reset', () => {
    ms = worst = frames = steps.length = 0;
  });
  hook.action('burst', (props: number) => fx.burst(960, 500, { ground: GROUND, props }));
  markReady();
}

void main();
