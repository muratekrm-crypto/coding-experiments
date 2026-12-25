// The three tricks of Act III, by a real mouse, right and wrong: a parcel up on the roof, one rope for two cords, the parcel that ticks.
// Each begins from a game that the average player has really played to that place, and each is loaded again half way.
// PARTS=roof,slide,rope,clock,keep picks some of them; TAG goes before the names of the pictures (shots/t59/play). Other windows: --size, --dpr.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { ROOT } from '../shot.mjs';
import { expect, pocket, reload, sameBus } from './lib.mjs';

/** Where the games are taken from: the first moment of a played game at which this is so. */
const MOMENTS = {
  hoist: (g) => g.inside?.trick?.step === 'hoist' && g.inside.depth === 0 && g.bus.phase === 'board' && g.strain(g.bus) < 0.45,
  pack: (g) => g.inside?.trick?.step === 'pack',
  up: (g) => g.inside?.trick?.step === 'up' && g.inside.depth === 2,
  taut: (g) => g.inside?.trick?.step === 'pull',
  leave: (g) => g.inside?.trick?.step === 'leave' && g.inside.clock.left > 5,
  clock: (g) => g.state.best > 38000 && !!g.inside?.clock && !g.inside.clock.roof && g.inside.clock.left > 8 && g.inside.depth === 0 && !g.bus.hand,
  clockin: (g) => g.state.best > 38000 && !!g.inside?.clock && g.inside.clock.left > 8 && g.inside.depth === 1 && !g.bus.hand,
  three: (g) => g.state.best > 45000 && g.inside?.depth === 0 && g.bus.phase === 'board' && g.inside.roof.parcels.length === 2 && g.inside.roof.pile.length > 0 && !g.bus.hand && g.live().fill > 0.5,
};

async function played() {
  const dir = mkdtempSync(join(tmpdir(), 'omp-tricks-'));
  const outfile = join(dir, 'bots.mjs');
  await build({
    stdin: { contents: "export { Game, play } from './src/core/index.ts'; export { Human } from './tools/bots/human.ts'; export { BOTS } from './tools/bots/roster.ts';", resolveDir: ROOT, loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'error',
  });
  const { Game, play, Human, BOTS } = await import(pathToFileURL(outfile).href);
  rmSync(dir, { recursive: true, force: true });
  const saves = {};
  const names = Object.keys(MOMENTS);
  for (let seed = 3; seed < 9 && names.some((n) => !saves[n]); seed++) {
    const game = Game.start(seed);
    play(game, new Human('average', BOTS.average, seed), {
      most: 5 * 3600,
      until: (g) => {
        for (const n of names) if (!saves[n] && MOMENTS[n](g)) saves[n] = g.save();
        return names.every((n) => saves[n]) || g.state.act === 'city';
      },
    });
  }
  for (const n of names) expect(saves[n], `an average player comes to "${n}"`);
  /** The same game, with the clock about to ring. */
  const soon = (from, change) => {
    const { game } = Game.load(saves[from]);
    game.tamper(change);
    return game.save();
  };
  const { pile } = Game.load(saves.three).game.inside.roof;
  saves.ring = soon('three', (s) => void (s.layers.inside.clock = { id: pile.at(-1), until: s.breath.bar + 5 }));
  saves.ringin = soon('clockin', (s) => void (s.layers.inside.clock.until = s.breath.bar + 4));
  return saves;
}

export default async (page, h) => {
  const wanted = (process.env.PARTS ?? 'roof,slide,rope,clock,keep').split(',');
  const tag = process.env.TAG ? `${process.env.TAG}-` : '';
  const shot = (name) => h.shot(`t59/play/${tag}${name}.jpg`);
  const strip = (name, o) => h.strip(`t59/play/${tag}${name}`, o);
  const saves = await played();
  if (process.env.SAVES) (await import("node:fs")).writeFileSync(process.env.SAVES, JSON.stringify(saves));
  const T = (s) => s.below.tricks;
  const breath = (from, to) => h.until(`(s) => s.game.breath > ${from} && s.game.breath < ${to}`, { max: 9000, every: 8 });
  let s;
  /** Loaded, and every room that the hand may go to is painted. */
  const load = async (name) => {
    const why = await h.do('load', saves[name]);
    expect(why === null, `the game "${name}" can be loaded: ${why}`);
    for (let i = 0; i < 240; i++) {
      s = await h.state();
      if (s.dive.ready[0] && s.below.floors[1] && !s.dive.flying && s.game.phase === 'board') return s;
      await h.step(100);
    }
    throw new Error(`Expected: "${name}" is ready to be played`);
  };
  /** At the cord at this moment of the breath. It hangs beside the number, and moves along with it. */
  const atCord = async (from, to) => {
    await h.mouse.move(s.hud.cord.x, s.hud.cord.y, { ms: 80 });
    await breath(from, to);
    s = await h.state();
    await h.mouse.move(s.hud.cord.x, s.hud.cord.y);
  };
  const boarding = () => h.until("(s) => s.game.phase === 'board' && !s.game.hand", { max: 30000, every: 16 });
  const parcel = async () => {
    s = await h.state();
    expect(T(s).roof.pile.length > 0, 'a parcel lies on the pile');
    return T(s).roof.pile.at(-1);
  };
  /** By mouse: takes the parcel, and lets go of it there. */
  const drag = async (p, x, y, { ms = 260, look } = {}) => {
    await h.mouse.move(p.at[0], p.at[1], { ms: 80 });
    // As an eye does: it hops, and the hand goes after it.
    for (let i = 0; i < 20; i++) {
      await h.step(32);
      s = await h.state();
      if (T(s).roof.hot === p.id) break;
      const q = T(s).roof.pile.find((r) => r.id === p.id);
      if (q) await h.mouse.move(q.at[0], q.at[1]);
    }
    expect(T(s).roof.hot === p.id, `the hand feels the parcel ${p.id}: ${JSON.stringify([T(s).roof, s.game.phase, s.game.hand, s.hand, s.air.pockets, x, y])}`);
    await h.mouse.down();
    await h.step(60);
    s = await h.state();
    if (T(s).roof.held?.id !== p.id) await h.shot('t59/fail.jpg');
    expect(T(s).roof.held?.id === p.id, `and holds it: ${JSON.stringify([T(s).roof, s.game.phase, s.game.hand, s.hand, s.dive.flying, s.below.depth, s.air.pockets, s.game.time, x, y])}`);
    expect(!s.game.hand && !s.air.palm, 'holding it neither shoves nor kneads');
    await h.mouse.move(x, y, { ms });
    await h.step(24);
    if (look) await look();
    await h.mouse.up();
    await h.step(30);
    s = await h.state();
  };

  if (wanted.includes('roof')) {
    await load('hoist');
    const { people } = s.game;
    expect(T(s).trick?.step === 'hoist' && T(s).line === null, 'the picture shows it before a line does');
    await h.step(5200);
    s = await h.state();
    expect(T(s).line === 'hoist', `then one line of chalk: ${T(s).line}`);
    await shot('roof-1-hint');
    // Wrong: only clicked, put back on the pile, dropped into the street.
    let p = await parcel();
    await h.mouse.move(p.at[0], p.at[1], { ms: 80 });
    await h.mouse.click(p.at[0], p.at[1]);
    await h.step(900);
    s = await h.state();
    expect(!T(s).roof.held && T(s).roof.pieces.length === 0 && s.game.people >= people, `a click alone moves nobody: ${JSON.stringify(T(s).roof)}`);
    p = await parcel();
    await drag(p, p.at[0] + 60, p.at[1] - 30);
    await h.step(900);
    s = await h.state();
    expect(!T(s).roof.held && T(s).roof.pieces.length === 0, `dropped on the pile, it lies there again: ${JSON.stringify([p, s.game.phase, T(s).roof])}`);
    p = await parcel();
    await drag(p, 120, 980);
    await h.step(1000);
    s = await h.state();
    expect(!T(s).roof.held && T(s).roof.pieces.length === 0 && s.game.people >= people && T(s).roof.pile.some((q) => q.id === p.id), `dropped in the street, it hops back: ${JSON.stringify([p, people, s.game.people, s.game.phase, T(s).roof])}`);
    // The mouse leaves the window with it.
    await h.mouse.move(p.at[0], p.at[1], { ms: 80 });
    await h.mouse.down();
    await h.step(60);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await h.step(900);
    s = await h.state();
    expect(!T(s).roof.held, 'whoever leaves the window holds nothing any more');
    await h.mouse.up();
    // Right.
    await boarding();
    p = await parcel();
    const g = T(s).roof.goal;
    await drag(p, g[0], g[1] + 50, { look: async () => {
      await breath(0.1, 0.4);
      await shot('roof-2-held');
    } });
    expect(T(s).roof.no === null, `it is taken: ${T(s).roof.no}`);
    await h.step(1200);
    s = await h.state();
    expect(T(s).roof.pieces.length === 1 && T(s).roof.pieces[0].mode === 'stands', `and stands up there: ${JSON.stringify(T(s).roof.pieces)}`);
    expect(T(s).trick?.step !== 'hoist' && T(s).line === null, 'and nobody is told about it any more');
    await shot('roof-3-stands');
    // The other hand-holds of the bus are as they were: the window, the door, the air.
    s = await h.state();
    await h.mouse.move(s.scene.door.x, s.scene.door.y, { ms: 100 });
    await h.mouse.down();
    await h.step(80);
    s = await h.state();
    expect(!T(s).roof.held && s.game.hand !== null, 'at the door the hand still shoves');
    await h.mouse.up();
    await boarding();
    await h.until("(s) => s.game.phase === 'board' && s.air.gives > 0.9 && (s.air.pockets ?? []).length > 0", { max: 40000, every: 16 }).catch(() => null);
    s = await h.state();
    const air = pocket(s);
    if (air && s.air.gives > 0.5) {
      await h.mouse.move(air.back.x, air.back.y, { ms: 40 });
      await h.mouse.down();
      await h.step(80);
      s = await h.state();
      expect(!T(s).roof.held, 'behind a pocket of air the hand kneads, and takes no parcel');
      await h.mouse.up();
      await h.step(200);
    } else console.log('no pocket of air to try');
    await boarding();
    s = await h.state();
    await h.mouse.move(s.below.at.x, s.below.at.y, { ms: 100 });
    await h.mouse.click(s.below.at.x, s.below.at.y);
    await h.step(80);
    expect((await h.state()).dive.flying, 'the window is still a way in');
    await h.step(1500);
    s = await h.state();
    await h.key.press('KeyR', 30);
    await h.step(200);
    expect(T(await h.state()).roof.thrown === T(s).roof.thrown, 'from inside nothing goes up');
    console.log('the roof: fine');
  }

  if (wanted.includes('slide')) {
    await load('three');
    await h.step(400);
    s = await h.state();
    const stood = T(s).roof.pieces.length;
    const g = T(s).roof.goal;
    const before = T(s).roof.thrown;
    let p = await parcel();
    await drag(p, g[0], g[1] + 60, { look: () => breath(0.7, 0.76) });
    let screamed = s.game.scream !== null || T(s).roof.pieces.some((q) => q.mode === 'slides');
    for (let i = 0; i < 12; i++) {
      await h.step(100);
      s = await h.state();
      screamed ||= s.game.scream !== null || s.game.phase !== 'board';
      if (i === 3) await shot('slide-0-knock');
    }
    // A scream meanwhile may take the one below it off, or this one: that is the bus, and not the hand.
    const knock = T(s).roof;
    expect(knock.thrown === before + 1 && (screamed || knock.pieces.length === stood + 1), `against the breath it goes up too, with a knock: ${JSON.stringify(knock)}`);
    expect(screamed || knock.pieces.some((q) => q.id === p.id), 'and it is this one that stands there');
    // And one too many: whoever reaches for another one is told, and nothing happens.
    for (let i = 0; i < 3 && T(s).roof.pieces.length < 3 && T(s).roof.pile.length > 0 && s.game.phase === 'board'; i++) {
      await breath(0.1, 0.3);
      p = await parcel();
      await drag(p, T(s).roof.goal[0], T(s).roof.goal[1] + 60);
      await h.step(1200);
      s = await h.state();
    }
    console.log(`${stood} stood there, now ${T(s).roof.pieces.length}`);
    await shot('slide-1-tower');
    if (T(s).roof.pieces.length === 3 && T(s).roof.pile.length > 0) {
      p = T(s).roof.pile.at(-1);
      await h.mouse.move(p.at[0], p.at[1], { ms: 80 });
      await h.mouse.down();
      await h.step(60);
      s = await h.state();
      expect(!T(s).roof.held, 'the roof is full: no parcel comes along');
      await h.mouse.up();
    }
    const slid = "s.game.scream !== null || s.game.phase !== 'board' || s.below.tricks.roof.pieces.some((p) => p.mode === 'slides')";
    for (let i = 0; i < 90; i++) {
      s = await h.state();
      if (await h.eval(`(() => { const s = window.__omp.state(); return !!(${slid}); })()`)) break;
      if (s.game.hand || s.game.next > 0.02) {
        await h.step(60);
        continue;
      }
      await h.mouse.hold(s.scene.door.x, s.scene.door.y, 200);
      await h.step(40);
    }
    await strip('slide-2', { frames: 12, every: 130 });
    s = await h.state();
    expect(T(s).roof.pieces.filter((q) => q.mode === 'stands').length < 3, 'the scream takes the topmost off');
    await h.step(1000);
    await shot('slide-3-walk');
    await h.until("(s) => s.game.phase === 'board' && s.below.tricks.roof.pieces.every((p) => p.mode === 'stands')", { max: 60000, every: 50 });
    console.log('the slide: fine');
  }

  if (wanted.includes('rope')) {
    await load('pack');
    await h.step(5000);
    s = await h.state();
    expect(T(s).line === 'pack' && T(s).rope.there > 0.9, `a slack rope, and a line: ${JSON.stringify(T(s).rope)} ${T(s).line}`);
    await shot('rope-1-pack');
    await load('up');
    await h.step(2600);
    s = await h.state();
    expect(T(s).line === 'up', `leave it so, and up: ${T(s).line}`);
    await shot('rope-2-up');
    await h.mouse.click(s.hud.above[1].x, s.hud.above[1].y);
    await h.step(2800);
    s = await h.state();
    expect(s.below.depth === 1 && T(s).rope.taut, `up there it is taut: ${s.below.depth} ${JSON.stringify(T(s).rope)}`);
    expect(T(s).rope.sag < 0.2, 'and looks it');
    await shot('rope-3-taut');
    saves.held = await h.eval('window.__omp.do("save")').catch(() => null);
    // Wrong: against the breath. It slips, but the load goes, and nobody is lost.
    await atCord(0.2, 0.3);
    await h.mouse.down();
    await h.step(30);
    await h.mouse.up();
    await h.step(250);
    await shot('rope-4-slips');
    s = await h.state();
    expect(T(s).rope.slips === 1 && T(s).rope.doubles === 0, `off the breath it slips: ${JSON.stringify(T(s).rope)}`);
    // Right.
    await load('taut');
    await h.step(900);
    s = await h.state();
    const before = T(s).rope.doubles;
    await atCord(0.655, 0.69);
    await h.mouse.down();
    await h.step(30);
    await h.mouse.up();
    await strip('rope-5-double', { frames: 12, every: 200 });
    s = await h.state();
    expect(T(s).rope.doubles === before + 1, `on the breath out both go: ${JSON.stringify(T(s).rope)}`);
    console.log('the rope: fine');
  }

  if (wanted.includes('clock')) {
    await load('leave');
    await h.step(2600);
    s = await h.state();
    console.log(`the clock has ${T(s).clock.left} bars left, on level ${s.below.depth}; line ${T(s).line}`);
    const { ticks } = T(s).clock;
    await h.step(4000);
    s = await h.state();
    expect(T(s).clock.ticks > ticks, 'it ticks');
    await shot('clock-1');
    if (s.below.depth > 0) {
      await h.mouse.click(s.hud.above[0].x, s.hud.above[0].y);
      await h.step(1600);
      s = await h.state();
    }
    await shot('clock-2-out');
    await h.mouse.click(s.hud.cord.x, s.hud.cord.y);
    await h.step(1700);
    await shot('clock-3-express');
    s = await h.state();
    expect(T(s).clock.inTime === 1 && T(s).clock.rung === 0, `in time: ${JSON.stringify(T(s).clock)}`);
    // Wrong: nobody leaves. On the pile, then from inside.
    for (const [name, at] of [['ring', 0], ['ringin', 1]]) {
      await load(name);
      const { rung } = T(s).clock;
      await h.until("(s) => s.below.tricks.clock.left !== null && s.below.tricks.clock.left < 1.6", { max: 40000, every: 16 });
      await shot(`clock-4-${name}-soon`);
      await h.until(`(s) => s.below.tricks.clock.rung > ${rung}`, { max: 20000, every: 8 });
      await strip(`clock-5-${name}`, { frames: 8, every: 130 });
      s = await h.state();
      // The next one that is packed may tick again.
      expect(T(s).clock.left === null || T(s).clock.left > 9, `and then it is over: ${T(s).clock.left}`);
      expect(s.below.depth === at || s.below.outer.phase !== 'board', `the hand stays where it was: ${s.below.depth}`);
    }
    await h.until("(s) => s.game.phase === 'board'", { max: 60000, every: 50 });
    console.log('the clock: fine');
  }

  if (wanted.includes('keep')) {
    // Loaded half way: with a parcel in the hand, with a tower, with a taut rope, with a clock that ticks.
    const again = async (name, before, alike) => {
      const old = await h.state();
      await reload(page, h);
      await h.do('play').catch(() => null);
      await h.step(700);
      s = await h.state();
      expect(alike(old, s), `${name}: the same after loading: ${JSON.stringify({ old: T(old), now: T(s) })}`);
      console.log(`loaded with ${name}: fine`);
    };
    await load('hoist');
    await h.step(500);
    let p = await parcel();
    await h.mouse.move(p.at[0], p.at[1], { ms: 80 });
    await h.mouse.down();
    await h.step(60);
    expect(T(await h.state()).roof.held?.id === p.id, 'the parcel is in the hand');
    await h.mouse.move(p.at[0] + 100, p.at[1] - 200, { ms: 100 });
    await again('a parcel in the hand', 0, (a, b) => T(a).roof.held && !T(b).roof.held && T(b).roof.pile.some((q) => q.id === p.id));
    await h.mouse.up();
    await load('three');
    await h.step(300);
    await again('a tower', 0, (a, b) => T(b).roof.pieces.length === T(a).roof.pieces.length && T(b).roof.pieces.length === 2);
    await shot('keep-tower');
    await load('taut');
    await h.step(600);
    await again('a taut rope', 0, (a, b) => T(a).rope.taut && T(b).rope.taut);
    await load('clock');
    await h.step(300);
    await again('a clock', 0, (a, b) => T(b).clock.left !== null && T(b).clock.left <= T(a).clock.left);
    sameBus(await h.state(), 'after loading', { soon: false });
  }
};
