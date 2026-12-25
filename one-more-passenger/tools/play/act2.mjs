// Act II by hand and by bot: over the hundred, the first pocket of air and the line of chalk about it, out with it by mouse and by arrow
// keys, a vent bought, moved and used, conductors at work while the hand rests, groups at the door, a burst and the refill, and then the
// average player through the view to two thousand. FROM=1500 where that last run starts; SHORT=1 leaves it out.
import { bring } from './bots.mjs';
import { expect, knead, pocket, pull, ready, sameBus, shove } from './lib.mjs';

const board = "(s) => s.game.phase === 'board' && s.game.since > 0.2";

export default async (page, h) => {
  const shot = (name) => h.shot(`t36/play/act2-${name}.jpg`);
  // Over the hundred: the bot goes on until the tin gives.
  await h.do('reach', 97, 3);
  await h.do('play', 5);
  await h.until("(s) => s.game.act === 'dough' && s.dough.on", { max: 400000, every: 200 });
  let s = await h.state();
  console.log(`the tin gives at ${(s.game.time / 60).toFixed(1)} min`);
  await h.do('play');
  await h.until(board, { max: 9000 });
  s = await h.state();
  sameBus(s, 'after the act change');
  expect(s.game.best >= 100 && s.crew.men === 1, 'over a hundred, and the first conductor has stayed');
  expect(s.air.out === 0, 'nobody has let any air out yet');
  await shot('first-stop');

  // Shoves by mouse; a pocket grows, and chalk says what to do about it: soon, and for long enough to be read by somebody who goes on shoving.
  await h.eval(() => {
    const o = window.__omp;
    const { step } = o;
    window.__chalk = { first: null, read: 0, from: o.state().game.time };
    o.step = (...a) => {
      const was = o.state().game.time;
      step(...a);
      const { game, lessons } = o.state();
      if (lessons.line !== 'knead') return;
      window.__chalk.first ??= game.time - window.__chalk.from;
      window.__chalk.read += game.time - was;
    };
  });
  let chalk;
  for (let i = 0; i < 30; i++) {
    s = await shove(h);
    if (s.game.phase !== 'board') await h.until(board, { max: 12000 });
    for (let t = 0; t < 900; t += 150) await h.step(150);
    chalk = await h.eval(() => window.__chalk);
    if (chalk.read > 4) break;
  }
  s = await h.state();
  expect(chalk.first !== null && chalk.first < 30, `chalk about the air within half a minute of the first stop: ${JSON.stringify(chalk)} (${s.game.people} aboard, ${s.air.pockets.length} pockets)`);
  expect(chalk.read > 4, `and it can be read: ${chalk.read.toFixed(1)} s`);
  expect(s.air.out === 0, 'nobody has pressed any out meanwhile');
  console.log(`chalk about the air after ${chalk.first.toFixed(1)} s, there for ${chalk.read.toFixed(1)} s so far`);
  await h.step(700);
  await shot('chalk');
  // Out with it. A beginner needs a few strokes to the door.
  const press = async (by, strokes) => {
    const before = (await h.state()).air.out;
    for (let i = 0; i < strokes; i++) {
      s = await knead(h, { by });
      if (s.air.out > before) return i + 1;
      if (s.game.phase !== 'board') await h.until(board, { max: 12000 });
    }
    throw new Error(`Expected: air is let out by ${by} within ${strokes} strokes`);
  };
  console.log(`first pfffft by mouse after ${await press('mouse', 8)} strokes`);
  await shot('first-pfft');
  await h.step(400);
  expect((await h.state()).lessons.line !== 'knead', 'the chalk has gone');
  const more = async () => {
    for (let i = 0; i < 24 && !((pocket(s)?.share ?? 0) > 0.02); i++) {
      if (s.game.phase !== 'board' || s.game.fill > 0.9) {
        if (s.game.phase === 'board') await pull(h);
        await h.until(board, { max: 14000 });
      }
      s = await shove(h);
    }
  };
  await more();
  console.log(`and by arrow keys after ${await press('keys', 9)}`);

  // The second conductor, from the wall; then the first vent.
  await h.do('give', 40000);
  await ready(h);
  s = await h.state();
  const hook = s.game.offers.find((o) => o.id === 'crew');
  expect(hook, `a conductor hangs on the wall: ${s.game.offers.map((o) => o.id)}`);
  await h.mouse.click(s.hud.tags[hook.hook].x, s.hud.tags[hook.hook].y);
  await h.step(1500);
  expect((await h.state()).crew.men === 2, 'and comes to work');
  await h.do('part', 'vent', 1);
  await h.step(900);
  await h.until(board, { max: 9000 });
  s = await h.state();
  expect(s.air.vents.length === 1, 'the vent sits on the roof');
  const from = s.air.vents[0];
  await h.mouse.move(from.x, from.y, { ms: 80 });
  await h.mouse.down();
  await h.mouse.move(from.x + 190, from.y + 30, { ms: 300 });
  await h.step(100);
  await shot('vent-moves');
  await h.mouse.up();
  s = await h.state();
  expect(s.air.vents[0].x > from.x + 100, `the vent has moved: ${from.x} -> ${s.air.vents[0].x}`);
  await more();
  console.log(`through the vent after ${await press('mouse', 6)} strokes`);
  await shot('vent-pfft');
  sameBus(await h.state(), 'after the vent');

  // Conductors work while the hand rests.
  await h.do('part', 'crew', 1);
  await h.until(board, { max: 9000 });
  if ((await h.state()).game.fill > 0.5) await pull(h);
  await h.step(400);
  await h.until(board, { max: 14000 });
  const rest = (await h.state()).crew.shoves;
  await h.step(9500);
  s = await h.state();
  expect(s.crew.men >= 3 && s.crew.shoves > rest + 1, `conductors shove by themselves: ${rest} -> ${s.crew.shoves}`);
  sameBus(s, 'after the conductors');

  // Groups: each comes in with one shove.
  for (const [kind, best, n] of [['family', 160, 4], ['team', 380, 11], ['party', 700, 25], ['brass', 1520, 40]]) {
    await h.do('reach', best, 3);
    await h.do('forget', kind);
    const { played } = (await h.state()).debut;
    await pull(h);
    await h.until(`(s) => s.debut.on || s.debut.played > ${played}`, { max: 60000, every: 50 });
    await h.step(1100);
    await shot(`debut-${kind}`);
    await ready(h, 12000);
    s = await h.state();
    sameBus(s, `with a ${kind} in the line`);
    let most = 0;
    for (let i = 0; i < 8; i++) {
      const was = s.game.people;
      s = await shove(h);
      if (s.game.phase !== 'board') break;
      most = Math.max(most, s.game.people - was);
      sameBus(s, `after a shove with a ${kind}`);
    }
    console.log(`${kind}: up to ${most} with one shove at ${s.game.best}`);
    expect(most >= n * 0.5, `a shove brings many at ${best}`);
  }

  // Too many: it bursts, lies flat, and fills again.
  await h.do('reach', 1200, 4);
  for (let i = 0; i < 160; i++) {
    s = await h.state();
    if (s.game.phase === 'burst') break;
    await h.key.down('Space');
    await h.step(140);
    await h.key.up('Space');
    await h.step(60);
  }
  expect(s.game.phase === 'burst', 'it bursts when one goes on');
  await h.step(500);
  await shot('burst');
  await h.until("(s) => s.game.phase === 'recover'", { max: 9000 });
  await h.step(350);
  await shot('refill');
  await h.until(board, { max: 9000 });
  await h.step(500);
  sameBus(await h.state(), 'after the burst');

  if (process.env.SHORT) return;
  // The average player, through the view.
  await h.do('reach', Number(process.env.FROM ?? 1500), 6);
  await bring(h, 'average', 6);
  s = await h.state();
  const start = s.game.time;
  let next = 0;
  while (s.game.best < 2000 && s.game.time < start + 3600) {
    // One shove brings two hundred here: whoever is aboard now is drawn within two seconds and a half, unless they got off again.
    const was = s;
    await h.step(2500);
    s = await h.state();
    if (s.game.phase === 'board') sameBus(s, `at ${s.game.best}`, { soon: false });
    if (was.game.phase === 'board' && s.game.phase === 'board' && s.game.since > 2.6) {
      expect(s.dough.cells >= was.game.people - 2, `they are seen soon after they get in: ${s.dough.cells} of ${was.game.people}`);
    }
    if (s.game.best > next) {
      next = s.game.best + 150;
      console.log(`${((s.game.time - start) / 60).toFixed(1)} min  best ${s.game.best}, ${s.game.bursts} bursts, ${s.air.out} times pfffft`);
    }
  }
  expect(s.game.best >= 2000, `two thousand within an hour: ${s.game.best}`);
  await h.step(3000);
  await shot('two-thousand');
  await h.do('play');
  // The bus still pulls away with them, and at the next stop it has a window: Act III, which has a scenario of its own.
  s = await h.state();
  if (s.game.act !== 'inside' && s.game.phase === 'board') await h.key.press('Enter', 40);
  await h.until("(s) => s.game.act === 'inside' && s.game.phase === 'board'", { max: 40000 });
  await h.step(1500);
  s = await h.state();
  await shot('after');
  expect(s.below.open, 'the belly has a window');
  sameBus(s, 'after two thousand');
};
