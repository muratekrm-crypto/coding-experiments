// Bursts of every size, by mouse: too fast, against the breath, or because nobody pulled the cord. The scream can still be saved; after
// it, one short reason, everybody gets up again, and the next door is open soon. SIZES="0 30 60 90", STILL=1 for large pictures.
import { expect, mash, pull, ready, sameBus, shove } from './lib.mjs';

/** Shoves until they scream: by the clock of the hand, not by the breath, or on the beat for as long as it goes. */
async function overdo(h, how) {
  const over = (s) => s.game.scream !== null || s.game.phase !== 'board';
  for (let n = 0; n < 200; n++) {
    await h.until("(s) => s.game.scream !== null || s.game.phase !== 'board' || (s.game.next <= 0.02 && !s.game.hand)", { max: 9000, every: 8 });
    let s = await h.state();
    if (!over(s)) s = how === 'greedy' ? await shove(h, { hold: 260 }) : await mash(h, { hold: 60 + ((n * 97) % 240) });
    sameBus(s, `while overdoing it, shove ${n}`);
    if (over(s)) return s;
  }
  throw new Error('Nobody ever screams');
}

export default async (page, h) => {
  const sizes = (process.env.SIZES ?? '0 30 60 90').split(' ').map(Number);
  const reasons = [];
  let last = '';
  let shots = 0;
  for (const [i, best] of sizes.entries()) {
    if (best) await h.do('reach', best, 7 + i);
    for (const how of i === 0 ? ['deaf', 'deaf', 'greedy'] : ['deaf', 'greedy']) {
      await ready(h, 15000);
      // First: this close, and still away in time.
      if (how === 'greedy') {
        let s = await overdo(h, how);
        if (s.game.phase === 'board' && s.game.scream !== null) {
          // A quarter of a second until they have understood, another one from the door to the cord.
          const { trips, bursts, people } = s.game;
          await h.step(250);
          await pull(h, { ms: 260 });
          await h.until("(s) => s.game.phase !== 'board'", { max: 2500, every: 8 });
          s = await h.state();
          console.log(`${best}: away in the scream with ${people} -> ${s.game.phase}, ${s.game.people} aboard`);
          expect(s.game.phase === 'pull', 'an ordinary hand can still save the bus');
          await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
          s = await h.state();
          expect(s.game.trips + s.game.bursts === trips + bursts + 1, 'the scream ends the stop');
          await ready(h, 9000);
        }
      }
      let s = await overdo(h, how);
      const { best: high } = s.game;
      const before = s;
      if (s.game.phase === 'board') await h.shot(`t17/play/burst-${best}-${how}-scream.jpg`);
      await h.until("(s) => s.game.phase === 'burst'", { max: 6000, every: 8 });
      s = await h.state();
      const { time } = s.game;
      expect(s.game.people === 0, 'nobody is aboard after a burst');
      const strip = await h.startStrip({ frames: 12, cols: 3, width: 640 });
      for (const t of [30, 110, 130, 160, 200, 260, 330, 420, 520, 640, 800, 900]) {
        await strip.add(`${(await h.state()).game.phase}`);
        sameBus(await h.state(), `${t} ms later in a burst`);
        await h.step(t);
      }
      await strip.save(`t17/play/burst-${best}-${how}.jpg`);
      if (process.env.STILL) await h.shot(`t17/play/burst-${best}-${how}-end.jpg`);
      reasons.push(`${s.scene.driver}`);
      await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
      s = await h.state();
      const wait = s.game.time - s.game.since - time;
      reasons[reasons.length - 1] = `${best} ${how}: ${before.game.people} aboard, door after ${wait.toFixed(1)} s, "${s.scene.driver}"`;
      // Past the hundred the tin gives on the way: the act change takes its four seconds, once.
      const change = s.game.act !== before.game.act ? 4 : 0;
      if (change) console.log(`the act changes after this burst: ${before.game.act} -> ${s.game.act}`);
      expect(wait < 3.6 + change, `the next door is open soon after a burst: ${wait.toFixed(1)} s`);
      expect(s.scene.driver !== last, `somebody says why, in other words than the last time: "${s.scene.driver}"`);
      last = s.scene.driver;
      // Whoever was in the bus has got up and gone.
      await h.step(2500);
      s = await h.state();
      expect(s.crowd.bodies - s.game.people - s.game.queue <= 3, `the street is clear again (${s.crowd.bodies} bodies, ${s.game.people} aboard, ${s.game.queue} waiting)`);
      expect(s.game.best >= high, 'the best stays');
      sameBus(s, 'after a burst');
      shots++;
    }
  }
  console.log(reasons.join('\n'));
  expect(shots >= sizes.length, 'bursts of every size');
};
