// Somebody who has understood the game: shoves on the beat with an ordinary hand, pulls the cord in time, buys what hangs there. By mouse
// only. Measures the time from the cord to the next open door, and compares the picture with the rules all the time.
import { buy, dice, expect, mash, pull, ready, sameBus, shove } from './lib.mjs';

export default async (page, h) => {
  const d = dice(Number(process.env.SEED ?? 2));
  const trips = Number(process.env.TRIPS ?? 14);
  if (process.env.BEST) await h.do('reach', Number(process.env.BEST), 3);
  let s = await h.state();
  const waits = [];
  const bought = [];
  let shotAt = 0;
  const shop = async () => {
    for (let k = 0; k < 2; k++) {
      s = await h.state();
      const offer = s.game.offers.filter((o) => o.affordable).sort((a, b) => b.price - a.price)[0];
      if (!offer || s.lessons.shown.shelf < 0.95) return;
      await buy(h, offer.hook);
      const t = await h.state();
      expect((t.game.parts[offer.id] ?? 0) > (s.game.parts[offer.id] ?? 0), `a click on hook ${offer.hook} buys ${offer.id}`);
      bought.push(offer.id);
      await h.step(300);
    }
  };
  for (let trip = 0; trip < trips; trip++) {
    await ready(h);
    let left = false;
    for (let n = 0; n < 40 && !left; n++) {
      s = await h.state();
      sameBus(s, `on trip ${trip}, shove ${n}`);
      if (s.game.phase !== 'board') break;
      if (s.game.shoves > 0 && s.game.strain > d.range(0.76, 0.94)) {
        left = true;
        break;
      }
      // Two in one breath now and then; late by a hair, as people are.
      s = await shove(h, { late: 0.02 + d.range(-0.01, 0.05), hold: d.range(230, 420) });
      if (s.game.phase !== 'board') break;
      if (d.next() < 0.35 && s.game.scream === null) {
        await h.step(d.range(60, 150));
        s = await h.state();
        if (s.game.next < 0.35 && s.game.breath < 0.9 && s.game.phase === 'board') s = await mash(h, { hold: d.range(120, 200) });
      }
      if (s.game.scream !== null) left = true;
    }
    s = await h.state();
    if (trip === shotAt) {
      await h.shot(`t17/play/evening-${trip}.jpg`);
      shotAt += 4;
    }
    if (s.game.phase === 'board') await pull(h);
    s = await h.state();
    const from = s.game.time;
    if (s.game.phase === 'board') continue;
    // While the bus is under way the wall is open.
    await h.until("(s) => s.game.phase === 'ride' || s.game.phase === 'burst'", { max: 3000, every: 16 });
    await h.step(1500);
    sameBus(await h.state(), `during the ride of trip ${trip}`);
    await shop();
    await h.until("(s) => s.game.phase === 'board'", { max: 9000, every: 16 });
    s = await h.state();
    waits.push([s.game.trips + s.game.bursts, Math.round((s.game.time - from) * 100) / 100, s.game.bursts]);
    await h.step(700);
    sameBus(await h.state(), `after the stop of trip ${trip}`);
    // The board comes in after the very first trip only when the bus stands again.
    await shop();
  }
  s = await h.state();
  console.log(`${Math.round(s.game.time)} s: ${s.game.trips} trips, ${s.game.bursts} bursts, best ${s.game.best}, ${s.game.perfect}/${s.game.good}/${s.game.dull}, bought ${bought}`);
  console.log('cord to open door, s:', waits.map((w) => w[1]).join(' '));
  expect(Math.max(...waits.map((w) => w[1])) < 6.2, 'no long wait between two trips');
  await h.shot('t17/play/evening-end.jpg');
};
