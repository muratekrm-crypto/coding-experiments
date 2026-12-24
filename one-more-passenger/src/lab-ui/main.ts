import { Container, Sprite, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { Game } from '../core/index.ts';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { crowdIn } from '../lab-art/pages.ts';
import { belly, standing } from '../lab-art/poses.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { INK, mix, PAPER, SUNFLOWER } from '../render/palette.ts';
import { CAST, PeopleView, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { FxLayer } from '../render/fx/index.ts';
import { LANE, SceneView } from '../render/scene.ts';
import { boltOf, DRAWN, Hud, modelOf, type HudModel } from '../ui/index.ts';
import { sheet } from '../render/ink.ts';

// Lab for T15: the interface over the real street, bus and people. `?view=parts` shows every part: on its hook, unpaid, as an outline
// and on the bus; `?view=bus&parts=a,b` bolts these on. Else `?n=34&s=0.4&money=500&own=sill,benches&best=30&hand=1`.
const K = 1.2;
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);
  const list = (k: string): string[] => (q.get(k) ?? '').split(',').filter(Boolean);

  // The rules, set to a place in the game.
  const game = Game.start(num('seed', 3));
  const slotOf = (id: string): string => game.book.parts.get(id)?.slot ?? 'roof.mid';
  const set = (o: { money?: number; best?: number; own?: string[] }): void => game.tamper((s) => {
    if (o.money !== undefined) s.money = o.money;
    if (o.best !== undefined) s.best = o.best;
    for (const id of o.own ?? []) s.parts[id] = 1;
    s.stats.incomes = [num('income', 120)];
    s.stats.trips = Math.max(s.stats.trips, 4);
    const wall = [...game.book.parts.values()].filter((p) => !s.parts[p.id]);
    s.hooks = wall.slice(num('from', 0), num('from', 0) + 4).map((p) => p.id);
  });
  set({ money: num('money', 210), best: num('best', 34), own: list('own') });
  const over: Partial<HudModel> = {};
  const n0 = num('n', 34);
  const cram = num('cram', 1.4);
  Object.assign(over, { count: n0, strain: num('s', 0.4), cram, worth: num('worth', Math.round(n0 * 5 * cram)), mayPullAway: true, boarding: true, invite: Math.min(1, Math.max(0, (cram - 1.15) / 1.1)), scream: num('scream', 0) > 0 });
  const model = (): HudModel => ({ ...modelOf(game), air: Math.sin(app.clock.time * 2.4), ...over });

  // The people are painted once for everybody: not on the account of the interface.
  const inside = new PeopleView();
  const t0 = performance.now();
  const hud = new Hud(app, {
    pullAway: () => {
      if (!model().mayPullAway) return false;
      street.honk();
      log.push(`pull ${app.clock.time.toFixed(2)}`);
      return true;
    },
    buy: (id) => {
      const no = game.do({ type: 'buy', part: id });
      log.push(`buy ${id}: ${no ?? 'sold'}`);
      return no === null;
    },
    pause: () => void log.push('pause'),
  });
  const paintMs = performance.now() - t0;
  const log: string[] = [];
  hook.register('ui', () => ({ ...hud.state(), paintMs: Math.round(paintMs), log, msPerUpdate: ms / Math.max(1, frames), drawn: DRAWN, missing: [...game.book.parts.keys()].filter((id) => !DRAWN.includes(id)) }));
  let ms = 0;
  let frames = 0;

  if (q.get('view') === 'parts') return parts(app, hud, num('page', 0), markReady);

  const street = new SceneView(app);
  app.scene.addChild(street.view);
  const strain = over.strain!;
  const bus = new BusView();
  const queue = new PeopleView({ max: 12 });
  const hand = new HandView();
  const box = new Container({ children: [bus.back, inside.view, bus.front] });
  box.scale.set(K);
  const { outline, corners } = belly(0, -FLOOR_HEIGHT + 40 * strain, 640, 400, strain);
  const crowd = crowdIn(outline, Math.min(60, n0), strain, 21, []);
  const pose: BusPose = { outline, corners, ground: 0, strain, state: 'idle', patches: 0, plate: String(n0), distance: 0, rack: { at: 0.5, size: num('rack', 1) } };
  street.actors.addChild(box, queue.view);
  const fx = new FxLayer({ seed: 5 });
  app.hud.addChild(fx.scene);
  const press: HandPose = { x: num('hx', 420), y: num('hy', 420), gesture: 'point', press: 0, strain: 0, angle: 0.1, scale: 1.05 };
  if (num('hand', 1)) app.hud.addChild(hud.view, hand.view);
  else app.hud.addChild(hud.view);
  app.hud.addChild(fx.over);
  const line = (names: string[], seed: number): PersonDraw[] => names.map((name, i) => {
    const look = { ...CAST[name], seed: (seed + i * 0.37) % 1 } as Look;
    const rest = name === 'wrestler' ? 74 : name === 'auntie' ? 66 : name === 'student' ? 52 : 60;
    return { pose: standing(look, 432 - i * 158, LANE + 6, rest), look, mood: (i % 3 === 1 ? 'annoyed' : 'calm') as Mood, crowd: false, lookAt: { x: 700, y: 620 } };
  });
  const people = line(['wrestler', 'auntie', 'baker', 'uncle', 'curls'], 0.1);
  for (const id of [...list('own'), ...list('parts')]) hud.bolted.bolt(bus, id, slotOf(id));

  game.events.on('bought', ({ part }) => {
    const slot = slotOf(part);
    const to = (): { x: number; y: number; scale: number } => {
      const s = hud.bolted.spot(bus, part, slot);
      return s ? { x: box.x + s.x * K, y: box.y + s.y * K, scale: K } : { x: press.x - 60, y: press.y, scale: 1 };
    };
    hud.purchase(part, to, () => void hud.bolted.bolt(bus, part, slot));
  });

  app.clock.onFrame((dt) => {
    street.update(dt, { place: num('place', 0), drive: 0, breath: (app.clock.time / 2.6) % 1, strain, shadows: [{ x: 1190, y: LANE + 6, rx: 640, ry: 26 }, { x: 130, y: LANE + 8, rx: 400, ry: 15 }] });
    box.position.set(1330, LANE - 8);
    pose.strain = Math.min(1, over.strain!);
    pose.plate = String(over.count);
    bus.update(pose, dt);
    inside.update(crowd, dt);
    queue.update(people, dt);
    hand.update(press, dt);
    const s = bus.spot('cab.window');
    hud.places.driver.x = box.x + s.x * K + 82;
    hud.places.driver.y = box.y + s.y * K - 22;
    const start = performance.now();
    hud.update(dt, model());
    fx.update(dt);
    ms += performance.now() - start;
    frames++;
  });

  hook.action('set', (o: Partial<HudModel>) => void Object.assign(over, o));
  hook.action('state', (o: { money?: number; best?: number; own?: string[] }) => set(o));
  hook.action('hud', (name: string, ...args: unknown[]) => void (hud as unknown as Record<string, (...a: unknown[]) => void>)[name]!(...args));
  hook.action('say', (text: string, x: number, y: number, o: object) => hud.say(text, x, y, o));
  hook.action('chalk', (id: string, text: string, x: number, y: number, o: object) => hud.chalk.write(id, text, x, y, o));
  hook.action('wipe', (id: string) => hud.chalk.wipe(id));
  hook.action('pay', (total: number) => {
    game.tamper((s) => void (s.money += total));
    hud.purse.expect(total);
    fx.pay({
      path: [700, 600, 860, 500, 1000, 620, 1160, 500, 1280, 600, 1480, 390], count: 34, total, to: hud.purse.mouth,
      onArrive: (n) => hud.purse.land(n), onDone: () => hud.purse.settle(),
    });
  });

  app.input.events.on('move', (p) => {
    const spot = hud.move(p.x, p.y);
    if (!spot) Object.assign(press, { gesture: 'point' });
    else press.gesture = spot === 'cord' ? 'grab' : 'point';
    press.angle = spot === 'part' ? -1.25 : 0.1;
    press.x = p.x;
    press.y = p.y;
  });
  app.input.events.on('down', (p) => void hud.down(p.x, p.y));
  app.input.events.on('up', () => hud.up());
  app.input.events.on('leave', () => hud.leave());
  app.input.events.on('keydown', ({ code }) => void hud.key(code));
  markReady();
}

/** Every picture, large, for a close look. */
function parts(app: GameApp, hud: Hud, page: number, ready: () => void): void {
  const s = sheet(1920, 1080, 1);
  s.p.fill([-20, -20, -20, -20, 1940, -20, 1940, -20, 1940, 1100, 1940, 1100, -20, 1100, -20, 1100], mix(PAPER, SUNFLOWER, 0.3), { slip: 0 });
  app.scene.addChild(new Sprite(Texture.from(s.canvas)));
  const ids = [...DRAWN, 'nothing-yet'];
  const per = 12;
  ids.slice(page * per, page * per + per).forEach((id, i) => {
    const x = 160 + (i % 4) * 470;
    const y = 30 + Math.floor(i / 4) * 350;
    const a = hud.bolted.sprite(id, 'hang');
    a.position.set(x, y);
    a.scale.set(a.scale.x * 2);
    // What is not bolted on may stand about somewhere on its own.
    const b = hud.bolted.sprite(id, boltOf(id) ? 'bolt' : 'free');
    const k = Math.min(1.5, 200 / b.width, 220 / b.height);
    b.scale.set(b.scale.x * k);
    b.position.set(x + 250 + (b.anchor.x - 0.5) * b.width, y + 130 + (b.anchor.y - 0.5) * b.height);
    app.scene.addChild(a, b);
    s.p.text(id, x + 90, y + 310, 30, INK, { font: 'Tabela Text' });
  });
  ready();
}
void main();
