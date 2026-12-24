// Act III by hand and by bot: the act change, the first dive by mouse, the first parcel and what it does outside, the way out by the board;
// an inner burst that is only felt outside, and one that is not; the third level; the apprentice; loaded again at every depth and in the
// middle of a dive; and then the average player through the view, in legs, to fifty thousand.
// PARTS=first,burst,chain,third,apprentice,keep,legs picks some of them; LEGS=2000,9000 where the legs start, MINUTES how long each is.
import { bring } from './bots.mjs';
import { expect, pull, ready, reload, sameBus, shove } from './lib.mjs';

const OUT = "(s) => s.below.outer.phase === 'board'";
/** Both rooms are painted, and whoever has to be seen in there is there. */
const furnished = async (h, levels = 1) => {
  for (let i = 0; i < 240; i++) {
    const s = await h.state();
    if ([...Array(levels).keys()].every((l) => s.dive.ready[l] && s.below.floors[l + 1])) return s;
    await h.step(500);
  }
  throw new Error('Expected: the room behind the window is ready within two minutes');
};
const inner = (s, level = 1) => s.below.buses[level - 1];
/** To this level, by the boards or by the key. */
const go = async (h, to) => {
  for (let i = 0; i < 8; i++) {
    const s = await h.state();
    if (s.below.depth === to && !s.dive.flying) return s;
    if (!s.dive.flying) {
      if (s.below.depth > to) {
        const plate = s.hud.above.find((p) => p && p.level === to);
        // Just loaded, it is still on its way into the picture.
        if (plate) await h.mouse.click(plate.x, plate.y);
      } else await h.key.press('Tab', 30);
    }
    await h.step(1300);
  }
  throw new Error(`Expected: the hand gets to level ${to}`);
};
/** Shoves without an ear in the bus under the hand until `enough(state)`; also ends if it bursts or the hand is thrown out. */
const cram = async (h, enough, { rest = 60, most = 160 } = {}) => {
  const { depth } = (await h.state()).below;
  let s;
  for (let i = 0; i < most; i++) {
    s = await h.state();
    if (s.below.depth !== depth || s.game.phase === 'burst' || enough(s)) return s;
    if (s.game.phase !== 'board' || s.game.hand || s.game.next > 0.02) {
      await h.step(60);
      continue;
    }
    await h.mouse.hold(s.scene.door.x, s.scene.door.y, 160);
    await h.step(rest);
  }
  return s;
};
/** The outer bus drives once round the block, so that nothing has been folded on this trip. */
const fresh = async (h) => {
  await go(h, 0);
  await h.until(OUT, { max: 20000 });
  await ready(h, 15000);
  await shove(h);
  await pull(h);
  await h.step(400);
  await h.until(OUT, { max: 20000 });
  await h.step(300);
};

export default async (page, h) => {
  const wanted = (process.env.PARTS ?? 'first,burst,chain,third,apprentice,keep,legs').split(',');
  const shot = (name) => h.shot(`t45/play/${name}.jpg`);
  let s;

  if (wanted.includes('first')) {
    // The average player reaches two thousand, and then the act changes at the next stop.
    await h.do('reach', 1960, 6);
    await bring(h, 'average', 6);
    await h.until('(s) => s.game.best >= 2000', { max: 600000, every: 100 });
    await h.until("(s) => s.game.act === 'inside'", { max: 200000, every: 50 });
    await h.do('play');
    s = await h.state();
    const born = s.game.time;
    expect(s.below.depth === 0, 'it begins outside');
    await h.step(900);
    await shot('change-1');
    await h.step(1500);
    await shot('change-2');
    await h.until("(s) => s.below.guide === 'dive' && s.below.outer.phase === 'board'", { max: 90000, every: 50 });
    s = await furnished(h);
    console.log(`somebody calls ${(s.game.time - born).toFixed(1)} s after the change`);
    await h.step(1600);
    await shot('calls');
    // In through the glass, by mouse.
    s = await h.state();
    const folk = s.game.people;
    await h.mouse.move(s.below.at.x, s.below.at.y, { ms: 200 });
    await h.step(20);
    s = await h.state();
    expect(s.hand.over === 'glass', `the window feels the pointer: ${JSON.stringify(s.hand)}`);
    await h.mouse.click(s.below.at.x, s.below.at.y);
    await h.step(60);
    expect((await h.state()).dive.flying, 'a click on the window dives');
    await h.strip('t45/play/dive', { frames: 8, every: 130 });
    await h.step(500);
    s = await h.state();
    expect(s.below.depth === 1 && s.game.phase === 'board', `in there a bus waits: ${s.below.depth} ${s.game.phase}`);
    expect(s.below.guide === 'shove', `and wants people: ${s.below.guide}`);
    await shot('inside');
    // Whoever crams without an ear may burst it the first time: then the next one comes, and all is as before.
    for (let i = 0; i < 3; i++) {
      s = await cram(h, (t) => inner(t).fill > (i ? 0.55 : 0.7) && t.below.guide === 'leave');
      if (s.game.phase === 'board') break;
      console.log('a first try bursts');
      s = await h.until("(s) => s.game.phase === 'board' && s.below.depth === 1", { max: 20000 });
    }
    expect(s.below.depth === 1 && s.game.phase === 'board' && s.below.guide === 'leave', `then it wants to leave: ${s.below.guide}`);
    await shot('leave');
    const packed = s.game.people;
    await pull(h);
    await h.step(300);
    s = await h.state();
    expect(inner(s).folding !== null || s.game.phase !== 'board', 'the cord pulls the small bus away');
    await h.strip('t45/play/fold', { frames: 12, every: 220 });
    await h.step(400);
    s = await h.state();
    expect(inner(s).parcels === 1, `and its load is a parcel: ${inner(s).parcels}`);
    console.log(`${packed} of ${folk} folded, ${(s.game.time - born).toFixed(1)} s after the change; guide: ${s.below.guide}`);
    await h.until("(s) => s.below.guide === 'surface'", { max: 9000, every: 50 });
    s = await h.state();
    await h.mouse.click(s.hud.above[0].x, s.hud.above[0].y);
    await h.step(1500);
    s = await h.state();
    expect(s.below.depth === 0 && s.dough.parcels.count === 1, `outside there it lies: ${JSON.stringify(s.dough.parcels)}`);
    sameBus(s, 'after the first parcel', { soon: false });
    await shot('surface');
    expect(s.below.guide === null, `and nobody needs to be told anything any more: ${s.below.guide}`);
  }

  if (wanted.includes('burst')) {
    await h.do('reach', 4500, 5);
    await h.until(OUT, { max: 20000 });
    await furnished(h);
    await fresh(h);
    s = await cram(h, (t) => t.below.outer.strain > 0.1 && t.below.buses.length > 0);
    await go(h, 1);
    s = await cram(h, () => false);
    expect(s.game.phase === 'burst' && s.below.depth === 1, `the small one bursts: ${s.game.phase} ${s.below.depth}`);
    await h.step(500);
    await shot('burst');
    s = await h.state();
    expect(s.below.outer.phase === 'board', 'and the large one only hiccups');
    await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
    await h.step(300);
    s = await cram(h, (t) => inner(t).people >= 20);
    sameBus(s, 'in there after a burst');
    console.log(`an inner burst: outside ${s.below.outer.people} aboard, strain ${s.below.outer.strain.toFixed(2)}`);
  }

  if (wanted.includes('chain')) {
    await h.do('reach', 4500, 5);
    await h.until(OUT, { max: 20000 });
    await furnished(h);
    await fresh(h);
    s = await cram(h, (t) => t.below.outer.strain > 0.45 && t.below.buses.length > 0);
    await go(h, 1);
    await cram(h, (t) => inner(t).strain > 0.55);
    await h.key.press('Enter', 40);
    await h.step(2600);
    // The large one is at the edge, and then somebody bursts in there. It calms down meanwhile: so be quick, or try again.
    let both = false;
    for (let i = 0; i < 4 && !both; i++) {
      await go(h, 0);
      await cram(h, (t) => t.below.outer.strain > 0.95);
      await go(h, 1);
      s = await cram(h, () => false, { rest: 20 });
      const { strain } = s.below.outer;
      if (s.game.phase !== 'burst') continue;
      for (let t = 0; t < 7000 && !both; t += 250) {
        await h.step(250);
        s = await h.state();
        both = s.below.depth === 0 && s.below.outer.phase === 'burst';
      }
      console.log(`an inner burst with the large one at ${strain.toFixed(2)}: ${both ? 'both' : 'only the small one'}`);
    }
    expect(both, 'the large one goes, too, and throws the hand out');
    await h.step(500);
    await shot('chain');
    await h.until(OUT, { max: 12000 });
    await h.step(900);
    s = await h.state();
    sameBus(s, 'after a chain', { soon: false });
    console.log(`a chain: both burst; ${s.dough.parcels.count} parcels and ${s.game.people} people are in again`);
  }

  if (wanted.includes('third')) {
    await h.do('reach', 12500, 5);
    await h.until(OUT, { max: 20000 });
    await furnished(h, 2);
    await fresh(h);
    await h.until('(s) => s.below.buses.length > 0', { max: 60000 });
    await go(h, 1);
    s = await cram(h, (t) => t.below.buses.length > 1 && inner(t, 1).loose >= 60, { rest: 300 });
    expect(s.below.buses.length > 1, 'in the small bus somebody waits for a smaller one');
    s = await go(h, 2);
    await shot('third');
    await h.step(300);
    s = await cram(h, (t) => inner(t, 2)?.fill > 0.85, { rest: 200 });
    expect(s.below.depth === 2, `the hand is still down there: ${s.below.depth}`);
    sameBus(s, 'on the third level');
    const tiny = s.game.people;
    await h.key.press('Enter', 40);
    await h.step(3400);
    s = await h.state();
    console.log(`third level: ${tiny} folded into ${JSON.stringify(s.below.buses.map((b) => b.parcels))}`);
    await go(h, 1);
    await shot('crate');
    await go(h, 0);
    sameBus(await h.state(), 'out again from the third', { soon: false });
  }

  if (wanted.includes('apprentice')) {
    await h.do('reach', 9500, 5);
    await furnished(h);
    s = await h.state();
    if (!s.game.parts['apprentice']) await h.do('part', 'apprentice', 1);
    await fresh(h);
    await go(h, 0);
    const from = (await h.state()).below.buses[0]?.parcels ?? 0;
    await h.until(`(s) => (s.below.buses[0]?.parcels ?? 0) > ${from}`, { max: 120000, every: 100 });
    s = await h.state();
    expect(inner(s).driver !== 'you', `somebody drives in there: ${inner(s).driver}`);
    await shot('apprentice-out');
    await h.until("(s) => s.below.buses[0]?.phase === 'board' && !s.below.buses[0].away", { max: 60000, every: 100 });
    await go(h, 1);
    await h.step(600);
    s = await h.state();
    expect(inner(s).driver === 'you', 'and leaves the bus to whoever comes');
    await shot('apprentice-in');
    console.log('the apprentice folds by himself, and steps aside');
  }

  if (wanted.includes('keep')) {
    // The page goes away and comes back: at every depth, in the middle of a dive, while a load is folded, in both bursts.
    const bones = (t) => JSON.stringify({
      depth: t.below.depth, best: t.game.best, trips: t.game.trips, parts: Object.values(t.game.parts).reduce((a, b) => a + b, 0), outer: t.below.outer.people, phase: t.below.outer.phase, buses: t.below.buses.map((b) => [b.phase, b.phase === 'board' ? b.people : '-', b.parcels, b.away]),
    });
    const again = async (name) => {
      // (While a bus arrives people get in at every moment, also in the one in which the page loads.)
      const before = await h.state();
      await reload(page, h);
      const after = await h.state();
      expect(bones(before) === bones(after), `the same buses after loading ${name}:\n  ${bones(before)}\n  ${bones(after)}`);
      expect(!after.dive.flying, `nobody hangs in a window after loading ${name}`);
      sameBus(after, `after loading ${name}`, { soon: false });
      if (after.below.depth > 0) expect(after.below.floors[after.below.depth], `there is a floor under the hand after loading ${name}`);
      await h.step(1200);
      await shot(`keep-${name.replaceAll(' ', '-')}`);
      await h.until("(s) => s.game.phase === 'board' && s.game.scream === null && s.game.next < 0.02 && s.game.queue > 0", { max: 30000 });
      const at = await h.state();
      const t = await shove(h);
      const n = (g) => g.perfect + g.good + g.dull;
      expect(n(t.game) > n(at.game) || t.game.phase !== 'board', `one can go on after loading ${name}`);
      console.log(`${name.padEnd(18)} level ${before.below.depth}, ${before.below.outer.people} -> ${after.below.outer.people} outside, ${before.game.people} -> ${after.game.people} here`);
    };
    await h.do('reach', 12500, 5);
    await h.until(OUT, { max: 20000 });
    await furnished(h, 2);
    await fresh(h);
    await h.until('(s) => s.below.buses.length > 0', { max: 60000 });
    await again('outside');
    const from = (await h.state()).game.time;
    await furnished(h, 1);
    console.log(`the room is painted again ${((await h.state()).game.time - from).toFixed(1)} s after loading`);
    for (let i = 0; i < 200 && !((s = await h.state()).below.buses.length > 0 && s.game.phase === 'board' && s.game.next < 0.02); i++) await h.step(200);
    await h.key.press('Tab', 30);
    await h.step(60);
    expect((await h.state()).dive.flying, 'in the middle of a dive');
    await again('diving in');
    await cram(h, (t) => t.below.buses.length > 1 && inner(t, 1).loose >= 40, { rest: 300 });
    await again('on level one');
    await furnished(h, 2);
    await cram(h, (t) => t.below.buses.length > 1 && inner(t, 1).loose >= 40, { rest: 300 });
    await go(h, 2);
    await again('on level two');
    await cram(h, (t) => t.game.fill > 0.4, { rest: 200 });
    await h.key.press('Enter', 40);
    await h.step(500);
    await again('folding');
    s = await h.state();
    const plate = s.hud.above.find(Boolean);
    await h.mouse.click(plate.x, plate.y);
    await h.step(90);
    await again('diving out');
    await go(h, 1);
    await cram(h, () => false);
    await h.step(700);
    await again('in an inner burst');
  }

  if (wanted.includes('legs')) {
    for (const from of (process.env.LEGS ?? '2050,6500,20000,43000').split(',').map(Number)) {
      await h.do('reach', from, 6);
      await bring(h, 'average', 6);
      s = await h.state();
      const start = s.game.time;
      const minutes = Number(process.env.MINUTES ?? 4);
      const last = from >= 40000;
      let [deep, folded] = [0, 0];
      while (s.game.time < start + (last ? 1800 : minutes * 60) && !(last && s.game.best >= 50000)) {
        await h.step(2500);
        s = await h.state();
        deep = Math.max(deep, s.below.depth);
        folded = Math.max(folded, s.below.buses[0]?.parcels ?? 0);
        if (s.game.phase === 'board' && !s.dive.flying) sameBus(s, `at ${s.game.best}, level ${s.below.depth}`, { soon: false });
      }
      expect((deep > 0 || last) && folded > 0, `the bot has been inside: ${deep}, ${folded}`);
      expect(s.pilot.refused <= 3, `hand and rules agree: ${s.pilot.refused} refused: ${JSON.stringify(s.pilot.log).slice(0, 900)}`);
      console.log(`from ${from}: ${((s.game.time - start) / 60).toFixed(1)} min, best ${s.game.best}, ${s.game.bursts} bursts, down to level ${deep}, ${folded} parcels`);
      if (last) {
        expect(s.game.best >= 50000, `fifty thousand: ${s.game.best}`);
        await h.step(900);
        await shot('fifty-thousand');
      } else await shot(`leg-${from}`);
      await h.do('play');
    }
  }
};
