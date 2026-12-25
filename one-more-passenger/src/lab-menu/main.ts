import { Container } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { ERROR } from '../core/data/text.ts';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { crowdIn } from '../lab-art/pages.ts';
import { belly } from '../lab-art/poses.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { PeopleView } from '../render/people.ts';
import { SUNFLOWER } from '../render/palette.ts';
import { LANE, SceneView } from '../render/scene.ts';
import { Menu, type MenuModel, type MenuSettings } from '../ui/menu/index.ts';

// Lab for T19: the menu over a street that stands still. Esc opens it. `?open=0` starts closed, `?bare=1` leaves the street away.
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);

  if (q.get('bare') !== '1') {
    const street = new SceneView(app);
    const bus = new BusView();
    const inside = new PeopleView();
    const box = new Container({ children: [bus.back, inside.view, bus.front] });
    box.scale.set(1.2);
    box.position.set(1330, LANE - 8);
    street.actors.addChild(box);
    app.scene.addChild(street.view);
    const { outline, corners } = belly(0, -FLOOR_HEIGHT + 16, 640, 400, 0.4);
    const crowd = crowdIn(outline, 34, 0.4, 21, []);
    const pose: BusPose = { outline, corners, ground: 0, strain: 0.4, state: 'idle', patches: 0, plate: '34', distance: 0, rack: { at: 0.5, size: 1 } };
    let drawn = false;
    app.clock.onFrame((dt) => {
      if (menu.isOpen && drawn) return;
      drawn = true;
      street.update(dt, { place: 0, drive: 0, breath: 0, strain: 0.4, shadows: [{ x: 1190, y: LANE + 6, rx: 640, ry: 26 }] });
      bus.update(pose, dt);
      inside.update(crowd, dt);
    });
  }

  const log: string[] = [];
  const leaks: string[] = [];
  const settings: MenuSettings = { music: 0.7, effects: 0.8, shake: 1, flash: true, print: true, wideTiming: false, fullscreen: false, quality: 'auto' };
  let trips = 128;
  const save = (): string => `OMP.${trips}.${'eyJ2IjoxLCJzdGF0ZSI6eyJtb25leSI6NjQwLCJwYXJ0cyI6eyJzaWxsIjoxfX19'.repeat(12)}`;
  const t0 = performance.now();
  const menu = new Menu(app, {
    resume: () => void log.push('resume'),
    change: (key, value) => {
      settings[key] = value;
      log.push(`${key}=${value}`);
    },
    exportSave: save,
    checkSave: (text) => (text.trim() === '' ? ERROR.empty : !text.trim().startsWith('OMP.') ? ERROR['not-a-save'] : text.trim().length < 60 ? ERROR.damaged : null),
    loadSave: (text) => {
      trips = Number(text.trim().split('.')[1]);
      log.push(`load ${trips}`);
      return null;
    },
    startOver: () => {
      trips = 0;
      log.push('start over');
    },
    sound: (name, k) => void sounds.push(k === undefined ? name : `${name} ${k.toFixed(2)}`),
  });
  const sounds: string[] = [];
  const buildMs = Math.round(performance.now() - t0);
  const model = (): MenuModel => ({ settings, trips, seconds: 11530, best: 1204 });
  const hand = new HandView();
  const pose: HandPose = { x: 960, y: 700, gesture: 'point', press: 0, strain: 0, angle: 0.1, scale: 0.8 };
  app.hud.addChild(menu.view);
  if (q.get('hand') === '1') app.hud.addChild(hand.view);

  const on = app.input.events;
  on.on('move', (p) => {
    const spot = menu.move(p.x, p.y);
    Object.assign(pose, { x: p.x, y: p.y, gesture: spot === 'knob' ? 'grab' : 'point' });
  });
  on.on('down', (p) => void (menu.down(p.x, p.y) || leaks.push('down')));
  on.on('up', (p) => void (menu.up(p.cancelled) || leaks.push('up')));
  on.on('wheel', (w) => void (menu.wheel(w.x, w.y, w.delta) || leaks.push('wheel')));
  on.on('leave', () => menu.leave());
  on.on('keydown', ({ code }) => {
    if (menu.key(code)) return;
    leaks.push(`keydown ${code}`);
    if (code === 'Escape') menu.open(model());
  });
  on.on('keyup', ({ code }) => void (menu.keyup(code) || leaks.push(`keyup ${code}`)));
  let ms = 0;
  let frames = 0;
  app.clock.onFrame((dt) => {
    const t = performance.now();
    menu.update(dt);
    ms += performance.now() - t;
    frames++;
    hand.update(pose, dt);
  });
  hook.register('menu', () => ({ ...menu.state(), log, leaks, sounds, given: { ...settings }, trips, buildMs, msPerUpdate: ms / Math.max(1, frames) }));
  hook.action('open', () => menu.open(model()));
  hook.action('close', () => menu.close());
  if (q.get('open') !== '0') menu.open(model());
  markReady();
}
void main();
