import { Container } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { AudioEngine } from '../audio/engine.ts';
import { ACT_4, Music } from '../audio/music/index.ts';
import { Sfx } from '../audio/sfx/index.ts';
import type { Stage } from '../core/acts/city.ts';
import { DISTRICTS } from '../core/data/act4.ts';
import { peopleIn } from '../core/acts/cityrules.ts';
import { Game, WHOLE } from '../core/game.ts';
import { BEAT, cityScene, letGoAt, stepUntil } from '../core/testing.ts';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { Ending, type Part } from '../game/ending.ts';
import type { SfxName } from '../game/ending-host.ts';
import { BellyView } from '../render/belly.ts';
import { BusView } from '../render/bus.ts';
import { CrowdView } from '../render/crowd/index.ts';
import { dice } from '../render/crowd/order.ts';
import { TOMATO } from '../render/palette.ts';
import { dusk, LANE, SceneView } from '../render/scene.ts';

/**
 * Lab for T55: the ending, whole, with the real core, the real views and the real sounds.
 *   ?stage=empty | walk | queue | over     a game that was saved there (default: 999,999 aboard, the bus has just stopped)
 *   ?part=credits&t=40                      later parts, which the core does not know
 * Hold the button, Space or Enter to shove, and at any other time to skip. do('part', 'credits', 40); do('save'), do('load', text), do('tally').
 */
/** Played by the rules to the last person but one, and on to a stage of the end. */
function played(stage: Exclude<Stage, 'work'>): Game {
  const game = cityScene({ at: 'high-rise', aboard: peopleIn(DISTRICTS.at(-1)!) - 40 });
  // What a long evening leaves behind; a game that was only set up has no past.
  game.tamper((s) => {
    s.time = 11_520;
    Object.assign(s.stats, { carried: 3_482_116, pffts: 1204, folds: 377, bursts: 41, longestStreak: 23, trips: 268 });
  });
  for (let i = 0; i < 9 && game.live().people < 999_999; i++) letGoAt(game, Math.ceil(game.breath.bar + game.breath.phase + 0.3) + BEAT);
  game.do({ type: 'pullAway' });
  stepUntil(game, () => game.city!.stage === 'empty', 200);
  if (stage !== 'empty') stepUntil(game, () => game.city!.stage === (stage === 'over' ? 'queue' : stage), 60);
  if (stage === 'over') {
    game.do({ type: 'beginShove' });
    stepUntil(game, () => (game.bus.hand?.held ?? 0) > 0.4, 20);
    game.do({ type: 'endShove' });
    stepUntil(game, () => game.city!.stage === 'over', 20);
  }
  return game;
}

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: TOMATO });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const street = new SceneView(app, { setting: dusk });
  app.scene.addChild(street.view);
  const bus = new BusView();
  const belly = new BellyView({ bus });
  const crowd = new CrowdView();
  // As the game has them: in containers of its own, in the lane of the street.
  const rig = new Container({ label: 'rig', children: [belly.back, crowd.view, belly.front] });
  street.actors.addChild(rig);

  const audio = new AudioEngine({ seed: 1 }).listen();
  const sfx = new Sfx(audio);
  const music = new Music(audio);
  music.play(ACT_4);
  const heard: string[] = [];
  const going = new Set<SfxName>(['breeze', 'rolling', 'pouring']);

  let game = played((q.get('stage') ?? 'empty') as Exclude<Stage, 'work'>);
  let done = 0;
  const ending = new Ending({
    app, street, bus, belly, crowd, plate: '34 DMS 34', place: 40, music: {
      end: (fade) => (heard.push(`${app.clock.time.toFixed(2)} music.end`), music.end(fade)),
      credits: () => (heard.push(`${app.clock.time.toFixed(2)} music.credits`), music.credits()),
    },
    play: (name, p) => {
      if (!going.has(name)) heard.push(`${app.clock.time.toFixed(2)} ${name}${(p as { what?: string } | undefined)?.what ? `:${(p as { what?: string }).what}` : ''}`);
      return (sfx[name] as (p?: unknown) => unknown).call(sfx, p);
    },
    give: (c) => game.do(c),
    shot: () => (q.get('from') ? { z: 0.0596, x: 1682, y: 968 } : null),
    onDone: () => void done++,
  });
  let unwatch = (): void => {};
  const take = (g: Game): void => {
    unwatch();
    game = g;
    ending.reset(g);
    unwatch = g.watch((e) => ending.note(e));
  };
  const cost = { frames: 0, sum: 0, worst: 0, list: [] as number[], slow: [] as string[], at: 0 };
  take(game);
  if (q.get('part')) ending.replay(q.get('part') as Exclude<Part, 'none'>, Number(q.get('t') ?? 1e-4));

  app.clock.onStep((dt) => game.step(dt));
  app.clock.onFrame((dt) => {
    const t = performance.now();
    ending.frame(dt);
    const ms = performance.now() - t;
    cost.frames++;
    cost.sum += ms;
    if (ms > 6 && cost.slow.length < 60) cost.slow.push(`${ending.part} ${ending.t.toFixed(2)}: ${ms.toFixed(1)}`);
    if (ms > cost.worst) Object.assign(cost, { worst: ms, at: ending.t });
    cost.list.push(Math.round(ms * 10) / 10);
  });
  const { events } = app.input;
  events.on('down', (p) => ending.down(p.x, p.y));
  events.on('move', (p) => ending.move(p.x, p.y));
  events.on('up', () => ending.up());
  events.on('keydown', (k) => void ending.key(k.code, true));
  events.on('keyup', (k) => void ending.key(k.code, false));

  hook.action('part', (part: Exclude<Part, 'none'>, t = 1e-4) => ending.replay(part, t));
  hook.action('save', () => game.save());
  hook.action('load', (text: string) => {
    const got = Game.load(text, WHOLE);
    if (!got.ok) throw new Error('This save cannot be read');
    take(got.game);
  });
  hook.action('ready', () => {
    while (!ending.prepare(1000));
    // In the game all sounds have long been made by now.
    while (!audio['bank'].prepare(1000));
  });
  hook.action('forget', () => void Object.assign(cost, { frames: 0, sum: 0, worst: 0, list: [], slow: [] }));
  /** Every person of the crowd as a colour of their own: with these on the glass a script can count them. */
  hook.action('numbers', (on: false | 'number' | 'scramble') => void (crowd.debug = on));
  /** Counts the crowd as it stands at this moment in what the graphics card has drawn: `z` pixels per unit, tile by tile, every person once. */
  hook.action('tally', (z = 0.34) => {
    const n = crowd.countDrawn();
    const seen = new Uint8Array(1_100_000);
    const box = crowd.view.parent!;
    const kept = { x: box.x, y: box.y, z: box.scale.x };
    const others = [street.view, ...box.children.filter((c) => c !== crowd.view), ...box.parent!.children.filter((c) => c !== box)].filter((c) => c.visible);
    for (const c of others) c.visible = false;
    const b = [1e9, 1e9, -1e9, -1e9];
    const { outline } = ending['crowd'];
    for (let i = 0; i < outline.length; i++) {
      b[i % 2] = Math.min(b[i % 2]!, outline[i]!);
      b[2 + (i % 2)] = Math.max(b[2 + (i % 2)]!, outline[i]!);
    }
    const gl = (app.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const v = app.visible;
    const print = (kind: 'number' | 'scramble'): Uint8Array => {
      crowd.debug = kind;
      crowd.update(ending['crowd'], 0);
      app.render();
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    let tiles = 0;
    box.scale.set(z);
    for (let y = b[1]! - 40; y < b[3]! + 40; y += (v.height / z) * 0.98) for (let x = b[0]! - 40; x < b[2]! + 40; x += (v.width / z) * 0.98) {
      box.position.set(v.x - x * z, v.y - y * z);
      const [p, q] = [print('number'), print('scramble')];
      tiles++;
      for (let i = 0; i < p.length; i += 4) {
        const id = p[i]! + p[i + 1]! * 256 + p[i + 2]! * 65536 - 1;
        if (id >= 0 && id < seen.length && q[i]! + q[i + 1]! * 256 + q[i + 2]! * 65536 === dice(id) >>> 8) seen[id] = 1;
      }
    }
    crowd.debug = false;
    crowd.update(ending['crowd'], 0);
    box.position.set(kept.x, kept.y);
    box.scale.set(kept.z);
    for (const c of others) c.visible = true;
    let sum = 0;
    let beyond = 0;
    const missing: number[] = [];
    for (let i = 0; i < seen.length; i++) if (i < n) seen[i] ? sum++ : missing.push(i); else beyond += seen[i]!;
    return { aboard: n, sum, beyond, missing: missing.length, first: missing.slice(0, 8), tiles };
  });
  /** Who are seen: the numbers read back from the picture, only where the crowd is drawn. */
  hook.action('census', () => crowd.net.census());
  hook.register('ending', () => ending.state());
  hook.register('core', () => ({ stage: game.city?.stage, people: game.live(game.state.bus).people, queue: game.bus.queue.map((p) => p.kind), hand: game.bus.hand !== null, phase: game.bus.phase }));
  hook.register('lab', () => ({ heard, done, drawn: crowd.countDrawn(), section: music.stats().section, cost: { mean: cost.sum / Math.max(1, cost.frames), worst: cost.worst, at: cost.at, over6: cost.list.filter((m) => m > 6).length, frames: cost.frames, slow: cost.slow, list: cost.list.slice(-400) }, lane: LANE, street: street.cost() }));
  markReady();
}
void main();
