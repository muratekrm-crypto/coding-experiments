// Hands in the dough, for far longer than anybody means to: sixteen pushes from the floor to the roof (that once tore the crowd in two,
// for good), then a minute of wild ones all over the belly, up to the burst and on after it. Everybody has to be drawn all the time, all
// heads have to stay about as large, and the strips have to be looked at: no streaks, no tears.
//   SIZES=300,900,2000  so many are aboard at first     SECONDS=60  length of the wild part     TO=t38/play  folder for the pictures
import { dice, expect, ready, sameBus, shove } from './lib.mjs';

const SIZES = (process.env.SIZES ?? '300,900,2000').split(',').map(Number);
const SECONDS = Number(process.env.SECONDS ?? 60);
const TO = process.env.TO ?? 't38/play';

export default async (page, h) => {
  for (const n of SIZES) {
    await h.do('reach', n, 3);
    let s = await ready(h, 15000);
    for (let i = 0; i < 30 && s.game.phase === 'board' && s.game.fill < 0.72; i++) s = await shove(h);
    if (s.game.phase !== 'board') s = await ready(h, 20000);

    // Where the belly is on the screen: from behind the door to the cab, from the floor to below the roof.
    const { door, openings } = s.scene;
    const [left, right] = [door.x + 90, (openings.gangway?.x ?? 1700) - 60];
    const [top, bottom] = [(openings.hatch?.y ?? 200) + 70, door.y + 20];
    const at = (u, v) => [left + (right - left) * u, bottom + (top - bottom) * v];
    const crop = [left - 60, top - 60, right - left + 120, bottom - top + 120];
    let [least, most] = [9, 0];
    const look = async (when) => {
      s = await h.state();
      sameBus(s, `${when}, at ${n}`, { soon: false });
      if (s.game.phase !== 'board' || !s.crowd.heads) return;
      least = Math.min(least, s.crowd.heads[0]);
      most = Math.max(most, s.crowd.heads[1]);
      expect(s.crowd.heads[0] > 0.5 && s.crowd.heads[1] < 1.5, `heads of about one size ${when}, at ${n}: ${s.crowd.heads}`);
    };

    // The critic's sixteen.
    const strip = await h.startStrip({ frames: 12, cols: 4, width: 640, crop });
    await strip.add('before');
    for (let p = 0; p < 16; p++) {
      const u = (p * 0.618) % 1;
      await h.mouse.move(...at(u, 0));
      await h.mouse.down();
      for (let i = 1; i <= 16; i++) {
        await h.mouse.move(...at(u, i / 16));
        await h.step(33);
        if (i % 4 === 0) await look('while pushed');
        if ((p === 3 || p === 9 || p === 15) && i % 6 === 4) await strip.add(`push ${p + 1}`);
      }
      await h.mouse.up();
      await h.step(100);
    }
    await h.step(3000);
    await look('after sixteen pushes');
    await strip.add('3 s later');
    await strip.save(`${TO}/pushes-${n}.jpg`);

    // And as nobody plays: here and there, back and forth, now and then with a shove at the door.
    const die = dice(n);
    const wild = await h.startStrip({ frames: 16, cols: 4, width: 640, crop });
    const from = s.game.time;
    let next = 0;
    while (s.game.time - from < SECONDS) {
      if (s.game.phase !== 'board') {
        await h.until("(s) => s.game.phase === 'board' && s.game.since > 1", { max: 25000, every: 50 });
      } else if (die.next() < 0.12) await shove(h);
      await h.mouse.move(...at(die.next(), die.next()));
      await h.mouse.down();
      for (let k = 1 + Math.floor(die.next() * 5); k > 0; k--) await h.mouse.move(...at(die.range(-0.05, 1.05), die.range(-0.05, 1.05)), { ms: die.range(60, 500) });
      await look('in a wild minute');
      if (s.game.time - from >= next && s.game.phase === 'board') {
        await wild.add(`${Math.round(s.game.time - from)} s, ${s.game.people}`);
        next += SECONDS / 15;
      }
      await h.mouse.up();
      await h.step(die.range(20, 300));
    }
    await h.step(1500);
    await wild.save(`${TO}/wild-${n}.jpg`);
    await look('at the end');
    console.log(`${n}: ${s.game.people} aboard at the end, ${s.air.out} let out; heads from ${least} to ${most} of the usual size`);
  }
};
