import { Container, Graphics, Text } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { belly } from '../lab-art/poses.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { CrowdView, type Bubble, type CrowdFrame } from '../render/crowd/index.ts';
import { dice } from '../render/crowd/order.ts';
import { HandView } from '../render/hand.ts';
import { PeopleView } from '../render/people.ts';
import { RAYS, type BeanPose } from '../squeeze/types.ts';
import { INK, mix, PAPER, SUNFLOWER, TURQUOISE } from '../render/palette.ts';

/**
 * Lab for T30, the crowd. `?n=500&strain=0.4&breath=0&w=980&h=600&z=1&x=&y=&bus=1&bubbles=3&debug=1`.
 * By hand: wheel = zoom at the pointer, drag = knead, right button = shove, + and - = ten times as many.
 * For scripts: do('set', {n, strain, breath, z, x, y, …}), do('shove', x, y, fx, fy, r), do('census'), do('count').
 */
const GROUND = 960;

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);
  const set = {
    n: num('n', 500), strain: num('strain', 0.35), breath: num('breath', 0), w: num('w', 980), h: num('h', 600), z: num('z', 1), x: num('x', 960), y: num('y', 540),
    bubbles: num('bubbles', 0), wave: num('wave', -1), ax: 0, look: 0, lx: 0, ly: 0, live: num('live', 0), form: num('form', 0.35), quality: num('quality', 2), door: num('door', 0),
  };
  const showBus = num('bus', 1) === 1;
  const back = new Graphics();
  const camera = new Container();
  app.scene.addChild(back, camera);
  const paint = (): void => {
    const v = app.visible;
    back.clear().rect(v.x, v.y, v.width, v.height).fill(SUNFLOWER);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.07;
      back.poly([960, 560, 960 + Math.cos(a - 0.075) * 2200, 560 + Math.sin(a - 0.075) * 2200, 960 + Math.cos(a + 0.075) * 2200, 560 + Math.sin(a + 0.075) * 2200]).fill(mix(SUNFLOWER, PAPER, 0.34));
    }
    back.rect(v.x, GROUND, v.width, v.y + v.height - GROUND).fill(mix(TURQUOISE, INK, 0.1)).rect(v.x, GROUND - 5, v.width, 9).fill(INK);
  };
  app.events.on('resize', paint);
  paint();

  const t0 = performance.now();
  const crowd = new CrowdView({ form: set.form });
  const madeMs = performance.now() - t0;
  const bus = showBus ? new BusView({ motto: 'ROOM FOR ONE MORE' }) : null;
  const shape = belly(0, 0, set.w, set.h, set.strain);
  const pose: BusPose = { outline: shape.outline, corners: shape.corners, ground: 0, strain: 0, state: 'idle', plate: '' };
  const box = new Container();
  box.position.set(960 + set.w * 0.36, GROUND);
  camera.addChild(box);
  if (bus) box.addChild(bus.back);
  box.addChild(crowd.view);
  // Real beans in front of the crowd: people who were cells a moment ago.
  const people = new PeopleView({ max: 60 });
  box.addChild(people.view);
  const taken: { id: number; pose: BeanPose; x: number; y: number }[] = [];
  let apart = 0;
  let room = false;
  if (bus) box.addChild(bus.front);
  const hand = new HandView();
  hand.view.visible = false;
  app.scene.addChild(hand.view);
  const note = new Text({ text: '', style: { fontFamily: 'Tabela Text', fontSize: 24, fill: INK }, x: 20, y: 16 });
  app.hud.addChild(note);

  const frame: CrowdFrame = { outline: shape.outline, count: set.n };
  const pockets: Bubble[] = [];
  let ms = 0;
  let frames = 0;
  let knead: CrowdFrame['knead'] = null;
  let path: { at: number[][]; r: number; seconds: number; from: number } | null = null;
  const { clock, input } = app;
  const local = (x: number, y: number): { x: number; y: number } => ({ x: (x - 960) / set.z + set.x - box.x, y: (y - 540) / set.z + set.y - box.y });

  clock.onFrame((dt) => {
    const breath = set.live ? Math.sin(clock.time * 2.6) : set.breath;
    const y = -FLOOR_HEIGHT + 40 * set.strain;
    const s = belly(0, y, set.w * (1 + 0.008 * breath), set.h * (1 + 0.012 * breath), set.strain);
    pose.outline = frame.outline = s.outline;
    pose.corners = s.corners;
    pose.strain = set.strain;
    pose.plate = set.n < 1e5 ? String(set.n) : `${Math.round(set.n / 1000)}K`;
    while (pockets.length < set.bubbles) {
      const i = pockets.length;
      pockets.push({ x: -set.w * (0.12 + 0.77 * ((i * 0.618 + 0.55) % 1)), y: y - set.h * (0.12 + 0.76 * ((i * 0.4142 + 0.3) % 1)), r: 30 + 34 * ((i * 0.71) % 1), seed: i });
    }
    pockets.length = Math.min(pockets.length, set.bubbles);
    pockets.forEach((b) => (b.y += Math.sin(clock.time * 1.7 + b.seed! * 2) * 6 * dt));
    if (path) {
      const u = (clock.time - path.from) / path.seconds;
      const i = Math.max(0, Math.min(path.at.length - 1.001, u * (path.at.length - 1)));
      const [a, b] = [path.at[Math.floor(i)]!, path.at[Math.floor(i) + 1]!];
      pockets.splice(0, pockets.length, { x: a[0]! + (b[0]! - a[0]!) * (i % 1), y: a[1]! + (b[1]! - a[1]!) * (i % 1), r: path.r, seed: 7 });
    }
    crowd.bubbles = pockets;
    crowd.form = set.form;
    crowd.quality = set.quality;
    crowd.density = app.renderer.height / 1080;
    Object.assign(frame, { count: set.n, door: set.door ? 'right' : 'left', strain: set.strain, breath, ax: set.ax, knead, wave: set.wave >= 0 ? { at: set.wave, high: 1 } : null, lookAt: set.look > 0 ? { x: set.lx, y: set.ly } : null, look: set.look, focus: set.z > 4 ? local(960, 540) : null });
    camera.scale.set(set.z);
    camera.position.set(960 - set.x * set.z, 540 - set.y * set.z);
    if (room) crowd.hole(taken.map((b) => ({ x: b.x * (1 + apart) - apart * taken[0]!.x, y: b.y * (1 + apart) - apart * taken[0]!.y, r: b.pose.rest * 1.02 })));
    else crowd.hole([]);
    const t = performance.now();
    crowd.update(frame, dt);
    ms += performance.now() - t;
    frames++;
    for (const b of taken) {
      if (!room) {
        crowd.pose(b.id, b.pose);
        [b.x, b.y] = [b.pose.x, b.pose.y];
      } else {
        b.pose.x = b.x * (1 + apart) - apart * taken[0]!.x;
        b.pose.y = b.y * (1 + apart) - apart * taken[0]!.y;
        for (let i = 0; i < RAYS; i++) b.pose.ray[i]! += (b.pose.rest - b.pose.ray[i]!) * 0.5;
      }
    }
    people.update(taken.map((b) => ({ pose: b.pose, look: crowd.lookOf(b.id), mood: 'calm' as const, crowd: true })), dt);
    bus?.update(pose, dt);
    if (!clock.manual) note.text = `${set.n.toLocaleString('en')} people   ${(ms / frames).toFixed(2)} ms   ${app.renderer.width}×${app.renderer.height}`;
  });

  // By hand.
  let held = false;
  input.events.on('down', (p) => {
    const at = local(p.x, p.y);
    if ((p as { button?: number }).button === 2) crowd.impulse(at.x, at.y, 1300, 0, 90);
    else held = true;
  });
  input.events.on('up', () => {
    held = false;
    knead = null;
  });
  input.events.on('move', (p) => {
    const at = local(p.x, p.y);
    if (held) knead = { ...at, r: 110 / set.z, pull: 1 };
    set.lx = at.x;
    set.ly = at.y;
  });
  window.addEventListener('wheel', (e) => {
    const p = app.toDesign(e.clientX, e.clientY);
    const before = local(p.x, p.y);
    set.z = Math.max(0.2, Math.min(900, set.z * Math.pow(2, -e.deltaY / 400)));
    const after = local(p.x, p.y);
    set.x += before.x - after.x;
    set.y += before.y - after.y;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '+') set.n = Math.min(1e6, set.n * 10);
    if (e.key === '-') set.n = Math.max(1, Math.round(set.n / 10));
  });

  hook.action('set', (o: Partial<typeof set> & { settle?: boolean }) => {
    Object.assign(set, o);
    if (o.settle) crowd.settle(set.n);
  });
  hook.action('shove', (x: number, y: number, fx: number, fy: number, r: number) => crowd.impulse(x, y, fx, fy, r));
  /** The `m` people nearest to a place are drawn as real beans; `spread` > 0 pulls them apart, and the crowd makes room. */
  hook.action('beans', (x: number, y: number, m: number, spread = 0) => {
    room = spread > 0;
    apart = spread;
    if (room) return taken.length;
    const all = Array.from({ length: Math.min(set.n, 5000) }, (_, id) => ({ id, ...crowd.place(id) }));
    all.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    taken.length = 0;
    for (const { id } of all.slice(0, m)) taken.push({ id, x: 0, y: 0, pose: { id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 1, ray: new Float32Array(RAYS), squeeze: 0.3, wall: 0 } });
    return taken.map((b) => b.id);
  });
  /** The sheet with the pictures of giants, as a PNG. */
  hook.action('sheet', () => {
    const px = crowd.picture();
    const c = document.createElement('canvas');
    c.width = c.height = Math.sqrt(px.length / 4);
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), c.width), 0, 0);
    return c.toDataURL();
  });
  /** One bubble of radius `r` along these places in `seconds`; nothing = the usual ones. */
  hook.action('path', (at?: number[][], r = 80, seconds = 1) => void (path = at ? { at, r, seconds, from: clock.time } : null));
  hook.action('knead', (k: CrowdFrame['knead']) => void (knead = k));
  hook.action('debug', (on: CrowdView['debug']) => void (crowd.debug = on));
  hook.action('count', () => crowd.countDrawn());
  hook.action('peek', (o: number) => Array.from(crowd.net.out.subarray(o * 24, o * 24 + 24)));
  /** Start measuring anew: `state().crowd.msPerUpdate` is the mean since then. */
  hook.action('measure', () => void (ms = frames = 0));
  hook.action('census', () => crowd.net.census());
  hook.action('place', (id: number) => ({ ...crowd.place(id), ox: box.x, oy: box.y }));
  hook.register('crowd', () => ({ drawn: crowd.countDrawn(), msPerUpdate: ms / Math.max(1, frames), frames, madeMs, box: { x: box.x, y: box.y }, area: crowd.net.floor.area }));
  /** Ids seen in the picture now, as a bitmap that grows from call to call. Needs `debug`. */
  const seen = new Uint8Array(1 << 20);
  hook.action('tally', (fresh: boolean) => {
    if (fresh) seen.fill(0);
    back.visible = note.visible = false;
    if (bus) bus.back.visible = bus.front.visible = false;
    const gl = (app.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const print = (kind: 'number' | 'scramble'): Uint8Array => {
      crowd.debug = kind;
      crowd.update(frame, 0);
      app.render();
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const [a, b] = [print('number'), print('scramble')];
    let mixed = 0;
    for (let i = 0; i < a.length; i += 4) {
      const id = a[i]! + a[i + 1]! * 256 + a[i + 2]! * 65536 - 1;
      if (id < 0 || id >= seen.length) continue;
      // Antialiasing mixes two people into a third who is not there: only who has the right scramble counts.
      if (b[i]! + b[i + 1]! * 256 + b[i + 2]! * 65536 === dice(id) >>> 8) seen[id] = 1;
      else mixed++;
    }
    let sum = 0;
    let beyond = 0;
    for (let i = 0; i < seen.length; i++) if (seen[i]) i < set.n ? sum++ : beyond++;
    const missing: number[] = [];
    for (let i = 0; i < set.n && missing.length < 200; i++) if (!seen[i]) missing.push(i);
    return { sum, beyond, mixed, missing, size: [w, h] };
  });
  markReady();
}
main().catch((e) => {
  throw e;
});
