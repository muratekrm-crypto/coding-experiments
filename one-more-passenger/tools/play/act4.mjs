// Act IV by hand and by bot: over the city limits, the whole Waterfront by mouse and keys, the next district chosen on the map, a jam folded by
// hand, a burst, High-Rise down to the last floor, 999,999, the last one, the credits and the last picture; loaded again in every district, in
// every stage of the end and in the middle of whatever takes a while; and the average player through all ten districts, with the clock of the page.
// other games loaded and begun from there on the same page; PARTS=enter,pier,jam,burst,end,ten,keep,keepend,jumps picks some of them; DISTRICTS=pier,campus for `ten`, MINUTES how long each.
import { bring } from './bots.mjs';
import { citySave, core } from './core.mjs';
import { expect, reload, shove as byHand } from './lib.mjs';

const OUTER = "(s) => s.game.phase === 'board'";
const WALL = { x: 620, y: 700 };

/** Shoves in the city as somebody who watches the lips: the button goes down behind the giant, and up when they light up. `rule` = who knows the place does that before. */
async function shove(h, { by = 'mouse', hasty = false } = {}) {
  let s = await h.state();
  for (let i = 0; i < 200; i++) {
    if (s.game.phase !== 'board' || !s.city.glance.giant || s.city.glance.jam || s.below.depth > 0) return s;
    if (!s.game.hand && s.game.next <= 0.02 && s.city.giant.state === 'stands') break;
    await h.step(40);
    s = await h.state();
  }
  const { rules, rule } = s.city.glance;
  if (rules.includes('stamps')) {
    for (let n = (await h.state()).city.glance.rule.stamps ?? 0; n < 3; n++) {
      // The first bus with the mouse, where the fields are empty; and whatever hangs in the door by key.
      if ((s.city.giant.door ?? 0) < 0.3) await h.mouse.click(WALL.x + 90 * n, WALL.y + 30 * (n % 2));
      else await h.key.press('KeyF', 20);
      await h.step(150);
    }
  } else if (rules.includes('floors')) {
    for (let n = 0; n < 24 && ((await h.state()).city.glance.rule.floors ?? 0) < 4; n++) {
      const { phase } = (await h.state()).city;
      if (phase > 0.66 && phase < 0.95) await h.key.press('KeyF', 20);
      await h.step(90);
    }
  }
  if (by === 'mouse') {
    await h.mouse.move(260, 800, { ms: 40 });
    await h.mouse.down();
  } else await h.key.down('Space');
  await h.step(hasty ? 400 : 330);
  if (!hasty) {
    const laps = rule.laps !== undefined ? 2 : 0;
    await h.until(`(s) => s.game.phase !== 'board' || s.game.scream !== null || (s.city.light > ${laps ? 0.5 : 0.84} && (s.city.glance.rule.laps ?? 0) >= ${laps})`, { max: 14000, every: 16 }).catch(() => null);
  }
  if (by === 'mouse') await h.mouse.up();
  else await h.key.up('Space');
  await h.step(60);
  return h.state();
}

/** What one does at a stop in the city until `enough(state)`: shove, leave when it is loud, buy what hangs there, choose on the map, fold what has jammed. */
export async function work(h, enough, { by = 'mouse', nerve = 0.82, most = 400, buys = true, meet = {} } = {}) {
  let [shoves, trips] = [0, 0];
  let s = await h.state();
  for (let i = 0; i < most * 4 && shoves < most; i++) {
    if (enough(s)) return { s, shoves, trips };
    if (s.night?.hud?.open) await (meet.cards?.(s) ?? h.step(500));
    else if (s.city.map?.open && s.city.glance.choosing !== null) {
      await (meet.map?.(s) ?? h.step(500));
    } else if (s.city.glance?.jam) {
      await (meet.jam?.(s) ?? unjam(h));
    } else if (s.game.phase !== 'board') await h.step(120);
    else if (!s.city.glance.giant) {
      if (s.city.glance.folding) await h.step(200);
      else {
        await leave(h);
        trips++;
      }
    } else if (s.game.strain > nerve || (s.game.scream !== null && !s.game.hand)) {
      await leave(h);
      trips++;
    } else {
      const tag = buys ? s.game.offers.find((o) => o.affordable) : null;
      if (tag && s.hud.tags[tag.hook]) {
        await h.mouse.click(s.hud.tags[tag.hook].x, s.hud.tags[tag.hook].y);
        await h.step(120);
      }
      await shove(h, { by: shoves % 3 === 2 ? 'key' : by });
      shoves++;
    }
    s = await h.state();
  }
  throw new Error(`Expected: done after ${most} shoves; ${s.game.people} aboard, best ${s.game.best}, ${s.game.phase}, ${JSON.stringify(s.city.giant)}`);
}
async function leave(h) {
  const s = await h.state();
  await h.mouse.click(s.hud.cord.x, s.hud.cord.y);
  await h.step(250);
}

/** The apprentices call: in through the window, everybody into the small bus, its cord, and up again by the plate. */
async function unjam(h, film) {
  await h.until('(s) => s.city.glance.jam && !s.dive.flying && s.dive.ready[0] && s.below.at?.x > 0', { max: 60000, every: 50 });
  await h.step(900);
  let s = await h.state();
  await film?.('calls');
  await h.mouse.click(s.below.at.x, s.below.at.y);
  await h.until('(s) => s.below.depth === 1 && !s.dive.flying', { max: 9000, every: 33 });
  await h.step(500);
  await film?.('down there');
  for (let i = 0, shoves = 0; i < 200; i++) {
    s = await h.state();
    if (!s.city.glance.jam || s.below.depth === 0) break;
    const small = s.below.buses[0];
    if (small.phase === 'board' && shoves > 0 && (small.fill > 0.7 || small.loose === 0)) {
      await h.key.press('Enter', 40);
      await h.step(1500);
      await film?.('folded');
      break;
    }
    if (small.phase === 'board' && !s.game.hand && s.game.next < 0.02) {
      await h.mouse.hold(s.scene.door.x, s.scene.door.y, 160);
      shoves++;
    }
    await h.step(80);
  }
  await h.until('(s) => !s.city.glance.jam', { max: 20000, every: 50 });
  s = await h.state();
  const plate = s.hud.above.find((p) => p && p.level === 0);
  if (s.below.depth > 0 && plate) await h.mouse.click(plate.x, plate.y);
  await h.until('(s) => s.below.depth === 0 && !s.dive.flying', { max: 9000, every: 33 });
  return h.state();
}

/** From a save at the open door. */
async function begin(h, o) {
  const no = await h.do('load', citySave({ ...o, change: (s, w) => ((s.stats.trips = Math.max(s.stats.trips, 400)), o.change?.(s, w)) }));
  if (no) throw new Error(`Expected: the save is read: ${no}`);
  await h.step(1300);
  return h.state();
}

export default async (page, h) => {
  const wanted = (process.env.PARTS ?? 'enter,pier,jam,burst,end,ten,keep,keepend,jumps').split(',');
  const shot = (name) => h.shot(`t54/play/${name}.jpg`);
  let s;

  if (wanted.includes('enter')) {
    // The last people of the old town get in, the bus leaves, and there the city begins.
    await h.do('reach', 49400, 1);
    await bring(h, 'average', 6);
    await h.until('(s) => s.game.best >= 50000', { max: 900000, every: 100 });
    await h.until('(s) => s.city.on', { max: 400000, every: 33 });
    await h.do('play');
    expect((await h.state()).game.act === 'city', 'the act is the city');
    await h.step(1500);
    await shot('enter-1');
    await h.step(1900);
    await shot('enter-2');
    await h.until(`(s) => s.game.phase === 'board' && s.city.giant.state === 'stands'`, { max: 20000, every: 50 });
    await h.step(1500);
    s = await h.state();
    expect(s.city.glance.district === 'pier' && s.city.giant.kind === 'ferry', `it begins at the pier: ${s.city.glance.district}`);
    expect(s.below.depth === 0 && s.city.near > 0.9, `the camera is at the door: ${s.city.near}`);
    await shot('enter-3');
    console.log(`over the city limits with ${s.game.people} aboard, best ${s.game.best}`);
  }

  if (wanted.includes('pier')) {
    if (!wanted.includes('enter')) await begin(h, { at: 'pier', aboard: 0, money: 2e6 });
    const from = (await h.state()).game.time;
    let filmed = false;
    let chosen = null;
    const done = await work(h, (t) => chosen !== null && t.game.phase === 'board' && t.city.glance.district === chosen && t.city.giant.state === 'stands', {
      most: 220,
      meet: {
        map: async (t) => {
          await h.until('(s) => s.city.map.unfold >= 1', { max: 6000 });
          await h.step(700);
          t = await h.state();
          const places = t.city.map.choices;
          if (!filmed) await shot('map');
          filmed = true;
          expect(places.length > 1, `there is something to choose: ${JSON.stringify(places)}`);
          const to = places.find((p) => p.id === 'campus') ?? places[0];
          await h.mouse.move(to.x, to.y, { ms: 150 });
          await h.step(250);
          await h.mouse.click(to.x, to.y);
          await h.step(200);
          t = await h.state();
          expect([t.city.glance.next, t.city.glance.district].includes(to.id), `where one clicks one goes: ${t.city.glance.next}, ${t.city.glance.district}`);
          chosen = to.id;
          await h.step(900);
        },
      },
    });
    s = done.s;
    const pier = s.city.places.find((p) => p.id === 'pier');
    expect(pier.state === 'empty', `the Waterfront is empty: ${JSON.stringify(pier)}`);
    console.log(`the Waterfront: ${done.shoves} shoves, ${done.trips} trips, ${((s.game.time - from) / 60).toFixed(1)} min, ${s.game.bursts} bursts; then ${chosen}`);
    await h.step(1200);
    await shot('chosen');
    const t = await shove(h);
    expect(t.game.people > s.game.people, 'and there one can go on');
  }

  if (wanted.includes('jam')) {
    s = await begin(h, { at: 'bazaar', aboard: 4000, change: (g) => ((g.layers.city.clean = 4), (g.money = 0)) });
    const jam = await work(h, (t) => t.city.glance.jam, { buys: false, most: 60 });
    const { people } = jam.s.game;
    let n = 0;
    s = await unjam(h, (what) => shot(`jam-${++n}-${what.replaceAll(' ', '-')}`));
    expect(s.game.people === people, `nobody is lost in there: ${people} -> ${s.game.people}`);
    await h.until("(s) => !s.city.glance.folding && s.city.giant.state === 'stands' && s.city.glance.giant", { max: 12000, every: 50 });
    const t = await shove(h);
    expect(t.game.people > people, 'then the next one goes in');
    console.log(`a jam: folded by hand after ${jam.shoves} shoves, ${people} aboard`);
  }

  if (wanted.includes('burst')) {
    s = await begin(h, { at: 'campus', aboard: 20000, change: (g) => (g.money = 0) });
    const kept = 185000;
    for (let i = 0; i < 200 && s.game.phase === 'board'; i++) s = await shove(h, { hasty: true });
    expect(s.game.phase === 'burst', `it bursts: ${s.game.phase}`);
    await h.step(450);
    await shot('burst');
    await h.until(OUTER, { max: 12000 });
    await h.step(1500);
    s = await h.state();
    await shot('burst-after');
    expect(s.game.people >= kept, `the other districts stay aboard: ${s.game.people}`);
    const t = await shove(h);
    expect(t.game.people > s.game.people, 'and it goes on');
    console.log(`a burst: ${s.game.people} are in when the door opens again`);
  }

  if (wanted.includes('end')) {
    s = await begin(h, { at: 'high-rise', aboard: 160000, money: 0 });
    let last = 0;
    const done = await work(h, (t) => t.city.last?.active, {
      buys: false, most: 160, nerve: 0.8, meet: { jam: () => unjam(h) },
    }).catch(async (e) => { throw e; });
    s = done.s;
    last = s.game.best;
    expect(last === 999999, `all but one: ${last}`);
    console.log(`High-Rise: the last 30,000 in ${done.shoves} shoves and ${done.trips} trips`);
    await shot('end-1-empty');
    for (const part of ['walk', 'queue']) {
      await h.until(`(s) => s.city.last.part === '${part}'`, { max: 60000, every: 50 });
      await h.step(900);
      await shot(`end-2-${part}`);
    }
    await h.mouse.move(700, 600, { ms: 120 });
    await h.mouse.down();
    await h.step(900);
    await h.mouse.up();
    await h.step(500);
    await shot('end-3-shoved');
    await h.until("(s) => s.city.last.part === 'credits'", { max: 60000, every: 50 });
    expect((await h.state()).game.people === 1000000 || (await h.state()).game.best === 1000000, 'a million');
    await h.step(6000);
    await shot('end-4-credits');
    const from = (await h.state()).game.time;
    await h.until("(s) => s.city.last.part === 'last'", { max: 240000, every: 100 });
    await h.step(4000);
    s = await h.state();
    await shot('end-5-last');
    console.log(`credits: ${(s.game.time - from).toFixed(0)} s, then the last picture`);
    // Whoever looks at it may still pause and go on.
    await h.key.press('Escape', 30);
    await h.step(500);
    expect((await h.state()).menu.open, 'one can still pause');
    await h.key.press('Escape', 30);
    await h.step(500);
  }

  if (wanted.includes('keep') || wanted.includes('keepend')) {
    // (While a small bus arrives people get in at every moment.)
    const bones = (t) => JSON.stringify([t.game.phase === 'arrive' ? '-' : t.game.people, t.game.best, t.game.money, t.game.trips, t.game.phase, t.city.glance && [t.city.glance.stage, t.city.glance.district, t.city.glance.next, t.city.glance.jam, t.city.glance.giant?.index, t.city.glance.giant?.left], t.city.places, t.below.depth]);
    const again = async (name, { ends = false } = {}) => {
      const before = await h.state();
      await reload(page, h);
      const after = await h.state();
      expect(bones(before) === bones(after), `the same after loading ${name}:\n  ${bones(before)}\n  ${bones(after)}`);
      if (!ends && after.game.phase === 'board' && after.city.glance.giant) expect(after.city.giant.state === 'stands', `it stands at the door after loading ${name}`);
      return after;
    };
    const goesOn = async (name) => {
      for (let i = 0; i < 8; i++) {
        const at = (await h.state()).game;
        const t = await shove(h);
        if (t.game.people > at.people || (t.city.glance.rule.stacked ?? 0) > 0) return;
      }
      throw new Error(`Expected: one can go on after loading ${name}`);
    };
    if (wanted.includes('keep')) for (const d of core.DISTRICTS) {
      s = await begin(h, { at: d.id, aboard: Math.round(d.giants[0].people * 0.4) });
      await again(d.id);
      await h.step(1200);
      await goesOn(d.id);
    }
    // While something takes its time: a jam, the hand in the small bus, a burst, the ride with the map open.
    if (wanted.includes('keep')) {
      console.log('loaded again in all ten districts, half a giant in the door');
      await begin(h, { at: 'bazaar', aboard: 4000, change: (g) => (g.layers.city.clean = 4) });
      await work(h, (t) => t.city.glance.jam, { buys: false, most: 60 });
      await again('with a jam');
      await h.step(1500);
      await h.until('(s) => s.dive.ready[0]', { max: 60000, every: 100 });
      s = await h.state();
      await h.step(900);
      s = await h.state();
      await h.mouse.click(s.below.at.x, s.below.at.y);
      await h.until('(s) => s.below.depth === 1 && !s.dive.flying', { max: 9000, every: 33 });
      await again('in the small bus');
      await h.step(1500);
      expect((await h.state()).below.depth === 1, 'the hand is still in there');
      s = await begin(h, { at: 'campus', aboard: 20000 });
      for (let i = 0; i < 200 && s.game.phase === 'board'; i++) s = await shove(h, { hasty: true });
      await h.step(700);
      await again('in a burst');
      await h.until(OUTER, { max: 12000 });
      await h.step(1500);
      await goesOn('a burst');
      await begin(h, { at: 'pier', aboard: 51800, change: (g) => (g.money = 0) });
      await work(h, (t) => t.city.glance.choosing !== null, { buys: false, most: 20 });
      await h.step(1500);
      await again('with the map open');
      await h.step(800);
      expect((await h.state()).city.map.open, 'the map is open again');
      await h.key.press('Digit1', 40);
      await h.step(300);
      s = await h.state();
      expect(s.city.glance.next !== null || s.city.glance.choosing === null, 'and one can choose');
      await h.until("(s) => s.game.phase === 'board' && s.city.giant.state === 'stands'", { max: 40000, every: 50 });
      await goesOn('a choice');
      console.log('and with a jam, in the small bus, in a burst, with the map open');
    }
    // The end, stage by stage.
    if (wanted.includes('keepend')) {
      await begin(h, { at: 'high-rise', aboard: 189700, change: (g) => (g.money = 0) });
      await work(h, (t) => t.game.best >= 999999 && t.game.phase !== 'board', { buys: false, most: 30 });
      await h.step(1500);
      await again('on the last ride', { ends: true });
      for (const part of ['empty', 'walk', 'queue']) {
        await h.until(`(s) => s.city.last?.part === '${part}'`, { max: 90000, every: 50 });
        await h.step(700);
        await again(`in the end: ${part}`, { ends: true });
        await h.step(1500);
        s = await h.state();
        expect(s.city.last?.active, `the end goes on after loading in ${part}`);
        await shot(`keep-${part}`);
      }
      await h.until("(s) => s.city.last?.part === 'queue'", { max: 90000, every: 50 });
      await h.step(500);
      await h.key.down('Space');
      await h.step(900);
      await h.key.up('Space');
      await h.until("(s) => s.city.last?.part === 'over'", { max: 9000, every: 50 });
      await h.step(1500);
      for (const part of ['over', 'credits', 'last']) {
        await h.until(`(s) => s.city.last?.part === '${part}'`, { max: 240000, every: 100 });
        await h.step(900);
        await again(`in the end: ${part}`, { ends: true });
        await h.step(1200);
        s = await h.state();
        await shot(`keep-${part}`);
        expect(s.city.last?.active && s.city.last.part === part, `the end goes on after loading in ${part}: ${s.city.last?.part}`);
      }
    }
  }

  // One page, many games: out of the city and its end into any other game and back. Nothing may stay behind.
  if (wanted.includes('jumps')) {
    const plays = async (name) => {
      await h.step(1500);
      await h.until("(s) => s.game.phase === 'board' && s.game.next < 0.02 && s.game.queue > 0", { max: 20000 });
      const was = (await h.state()).game.people;
      for (let i = 0; i < 3; i++) await byHand(h);
      s = await h.state();
      // (Where it is tight, something may slide off the roof by that.)
      expect(s.game.people !== was || s.game.phase !== 'board', `one can play ${name}`);
      expect(!s.city.map?.open && !s.city.last?.active, `no map and no end in ${name}`);
      await shot(`jump-${name.replaceAll(' ', '-')}`);
    };
    const end = async (aboard = 189700) => {
      await begin(h, { at: 'high-rise', aboard, change: (g) => (g.money = 0) });
      await work(h, (t) => t.game.best >= 999999 && t.game.phase !== 'board', { buys: false, most: 30 });
    };
    await begin(h, { at: 'stadium', aboard: 5000 });
    await shove(h);
    await h.do('reach', 34, 5);
    await plays('act 1 after the stadium');
    await end();
    await h.until("(s) => s.city.last?.part === 'queue'", { max: 90000, every: 50 });
    await h.step(400);
    // The street waits behind the visor, in the end too.
    s = await h.state();
    await h.key.press('Escape', 60);
    await h.step(900);
    expect((await h.state()).menu?.open, 'the visor comes down in the end');
    await shot('jump-pause-in-the-end');
    await h.key.press('Escape', 60);
    await h.step(900);
    s = await h.state();
    expect(!s.menu?.open && s.city.last?.part === 'queue', 'and the end goes on behind it');
    await h.do('reach', 700, 5);
    await plays('act 2 after the queue');
    await end();
    await h.until("(s) => s.city.last?.part === 'queue'", { max: 90000, every: 50 });
    await h.key.down('Space');
    await h.step(900);
    await h.key.up('Space');
    await h.until("(s) => s.city.last?.part === 'credits'", { max: 60000, every: 100 });
    await h.step(3000);
    await h.do('reach', 9000, 5);
    await plays('act 3 after the credits');
    await begin(h, { at: 'bazaar', aboard: 4000 });
    await h.step(300);
    s = await shove(h);
    expect(s.city.glance?.district === 'bazaar' && s.city.giant.state === 'stands', 'and back in the city');
    await shot('jump-back-in-the-city');
    await begin(h, { at: 'pier', aboard: 51800, change: (g) => (g.money = 0) });
    await work(h, (t) => t.city.map.open, { buys: false, most: 20 });
    await h.step(600);
    // The licence is torn with the map on the street.
    await h.key.press('Escape', 60);
    await h.step(900);
    const { over } = (await h.state()).menu.places;
    await h.mouse.move(over.x, over.y, { ms: 60 });
    await h.mouse.down();
    await h.step(2600);
    await h.mouse.up();
    await h.step(1500);
    s = await h.state();
    expect(s.game.best < 12 && s.game.trips === 0 && !s.city.map?.open, `a torn licence is a new bus: ${s.game.best}`);
    await plays('a new bus');
  }

  if (wanted.includes('ten')) {
    const only = process.env.DISTRICTS?.split(',');
    for (const d of core.DISTRICTS) {
      if (only && !only.includes(d.id)) continue;
      await begin(h, { at: d.id, aboard: 0 });
      await bring(h, 'average', 6);
      s = await h.state();
      const [start, first] = [s.game.time, s.game.people];
      while (s.game.time < start + Number(process.env.MINUTES ?? 3) * 60 && !(s.city.places.find((p) => p.id === d.id).state === 'empty')) {
        await h.step(2500);
        s = await h.state();
      }
      expect(s.game.best > first, `${d.id}: somebody gets in: ${s.game.best}`);
      expect(s.pilot.refused <= 4, `${d.id}: hand and rules agree: ${s.pilot.refused} refused: ${JSON.stringify(s.pilot.log).slice(0, 900)}`);
      console.log(`${d.id.padEnd(15)} ${((s.game.time - start) / 60).toFixed(1)} min: ${first} -> ${s.game.best}, ${s.game.bursts} bursts, ${s.pilot.refused} refused`);
      await h.do('play');
    }
  }
};
