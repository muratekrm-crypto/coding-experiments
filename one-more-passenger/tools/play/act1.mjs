// The whole of Act I and a little more, played by a bot through the real view at eight times the speed: no error, never a difference
// between the picture and the rules, nothing that piles up. SEED, BOT, UNTIL (most aboard), SPEED, FRESH=0 (start at 60 aboard).
import { bring } from './bots.mjs';
import { expect } from './lib.mjs';

const MARKS = [12, 21, 34, 50, 67, 82, 100];

export default async (page, h) => {
  const { SEED = '1', BOT = 'average', UNTIL = '106', SPEED = '8', FROM = '' } = process.env;
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10;
  };
  if (FROM) await h.do('reach', Number(FROM), Number(SEED));
  // The first gesture: sound.
  await h.mouse.click(1880, 420);
  await bring(h, BOT, Number(SEED));
  await h.eval((x) => window.__omp.speed(x), Number(SPEED));
  // A real frame at this speed is cut into pieces of at most 50 ms.
  const frame = 1000 / 60 * Number(SPEED);
  const dt = frame / Math.ceil(frame / 50);
  const from = performance.now();
  const rows = [];
  let marks = 0;
  let s = await h.state();
  while (MARKS[marks] <= s.game.best) marks++;
  const start = s.game.time;
  let next = 0;
  let [done, still] = [0, start];
  while (s.game.best < Number(UNTIL)) {
    // Looks after every frame; draws now and then, as the texture and buffer work of a real frame belongs to it.
    const saw = await h.eval(([frames, dt]) => {
      const o = window.__omp;
      let [worst, when, longest, wait] = [0, '', 0, 0];
      for (let i = 0; i < frames; i++) {
        o.step(dt, dt, i % 80 === 0);
        const { game: g, crowd: c } = o.state();
        const off = Math.abs(c.drawn - Math.min(150, g.people));
        if (off > worst) [worst, when] = [off, `${g.time.toFixed(2)} s, ${g.phase}: ${c.drawn} drawn, ${g.people} aboard`];
        wait = g.phase === 'board' ? 0 : wait + dt;
        longest = Math.max(longest, wait);
      }
      return { worst, when, longest };
    }, [240, dt]);
    s = await h.state();
    expect(saw.worst <= (s.game.people > 140 ? 4 : 0), `the picture shows what the rules count (${saw.when})`);
    // Somebody who plays does something now and then.
    const deeds = s.game.trips + s.game.bursts + s.game.perfect + s.game.good + s.game.dull;
    if (deeds !== done) [done, still] = [deeds, s.game.time];
    if (s.game.time - still > 60) {
      await h.shot('t17/play/act1-stuck.jpg');
      throw new Error(`nothing has happened for a minute: ${JSON.stringify({ game: s.game, hand: s.hand, crowd: s.crowd, pilot: s.pilot })}`);
    }
    expect(saw.longest < 9000, `never a long time without a door (${saw.longest} ms before ${s.game.time.toFixed(0)} s)`);
    if (marks < MARKS.length && s.game.best >= MARKS[marks]) {
      await h.shot(`t17/play/act1-${MARKS[marks]}.jpg`);
      console.log(`${MARKS[marks]} aboard after ${((s.game.time - start) / 60).toFixed(1)} min`);
      while (MARKS[marks] <= s.game.best) marks++;
    }
    if (s.game.time - start >= next) {
      next += 300;
      const census = await h.do('census');
      rows.push({ min: Math.round((s.game.time - start) / 60), best: s.game.best, trips: s.game.trips, bursts: s.game.bursts, heap: await heap(), ...census });
      console.log(JSON.stringify(rows.at(-1)));
    }
    expect(s.game.time - start < 3 * 3600, 'the act has an end');
  }
  // It goes on after the hundredth.
  await h.step(12000, dt);
  await h.shot('t17/play/act1-end.jpg');
  s = await h.state();
  const { pilot } = s;
  console.log(`${BOT} ${SEED}: ${s.game.best} aboard after ${((s.game.time - start) / 60).toFixed(1)} min of game in ${((performance.now() - from) / 1000).toFixed(0)} s; ${s.game.trips} trips, ${s.game.bursts} bursts, ${s.game.perfect}/${s.game.good}/${s.game.dull}`);
  console.log(`${pilot.commands} commands, ${pilot.refused} refused: ${pilot.log.join(' | ')}`);
  expect(pilot.refused < pilot.commands * 0.03, 'the view does what the hand wants');
  // About seven nodes belong to each sound that is heard in this very moment.
  const [a, b] = [rows[Math.min(2, rows.length - 1)], rows.at(-1)].map((r) => ({ ...r, nodes: Math.max(0, r.nodes - 7 * r.voices) }));
  for (const [k, most] of [['things', 1.5], ['textures', 1.3], ['nodes', 2.5], ['heap', 1.6]]) expect(b[k] <= Math.max(a[k] * most, 60), `no more and more ${k}: ${a[k]} -> ${b[k]}`);
};
