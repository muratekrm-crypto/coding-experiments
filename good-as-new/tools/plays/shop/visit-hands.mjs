/** What plays about a whole visit have in common: a hand that finds things, papers and nuts, and eyes for people. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { begin, legs } from './walker.mjs';

/** What holds the alternator, and swings it. */
const NUTS = ['alt_arm', 'alt_pivot'];
/** Metres from which one speaks to somebody. */
const NEAR = 4.2;

/**
 * A slice is long. What is saved at the end of a chapter is written beside the pictures, and `FROM=<chapter>` in front
 * of the command goes on from there, with the first line on the shutter like anybody who comes back.
 */
export async function chapters(play, all) {
  const { page, reload, step } = play;
  const folder = process.env.CHAPTERS ?? 'shots';
  const drawer = (what) => page.evaluate((kept) => new Promise((done, fails) => {
    const asked = indexedDB.open('good-as-new', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('saves');
    asked.onerror = () => fails(asked.error);
    asked.onsuccess = () => {
      const store = asked.result.transaction('saves', kept === null ? 'readonly' : 'readwrite').objectStore('saves');
      if (kept !== null) {
        for (const [key, text] of kept.big) store.put(text, key);
        for (const [key, text] of kept.small) localStorage.setItem(key, text);
        store.transaction.oncomplete = () => done(null);
        return;
      }
      const big = [];
      store.openCursor().onsuccess = ({ target: { result } }) => {
        if (result === null) return done({ big, small: Object.entries(localStorage) });
        big.push([result.key, result.value]);
        result.continue();
      };
    };
  }), what);
  const from = process.env.FROM;
  const names = Object.keys(all);
  const at = from === undefined ? 0 : names.indexOf(from) + 1;
  if (from !== undefined) {
    await drawer(JSON.parse(readFileSync(join(folder, `${from}.json`), 'utf8')));
    await reload();
    await begin(play, 'Continue');
  }
  /** Megabytes the page still needs when everything it has dropped is gone: a game of hours may not grow from day to day. */
  const inspector = await page.context().newCDPSession(page);
  const weighs = async () => {
    await inspector.send('HeapProfiler.collectGarbage');
    const { usedSize, backingStorageSize = 0 } = await inspector.send('Runtime.getHeapUsage');
    return `${Math.round(usedSize / 2 ** 20)} MB of objects, ${Math.round(backingStorageSize / 2 ** 20)} MB of numbers`;
  };
  for (const name of names.slice(at)) {
    console.log(`--- ${name}`);
    await all[name]();
    await step(0.5);
    console.log(`after ${name}: ${await weighs()}`);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(600);
    writeFileSync(join(folder, `${name}.json`), JSON.stringify(await drawer(null)));
    if (process.env.UNTIL === name) return;
  }
}

export const who = (now, name) => now.people.find((one) => one.who === name);
export const car = ({ cars }, id) => cars.find((one) => (id === undefined ? one.spot === 'bay' : one.id === id));
export const job = ({ jobs }, name) => jobs.findLast((one) => one.who === name);

/** What one wants to read when something hasn't happened. The whole of it is hundreds of nuts. */
export const brief = ({ story, people, visit, callers, jobs, cars, dock, under, at, covered, clock, money, goal, stage }) => JSON.stringify({
  covered, stage, clock, money, goal, dock, under, at: [at.x, at.z], visit, callers, jobs, scenes: story?.scenes,
  people: people.map(({ who: name, act, at: mark, stage: how, where, rides }) => [name, act, mark, how, where.join(' '), rides].join(' ')),
  cars: cars.map(({ id, spot, to, rpm, tight }) => ({ id, spot, to, rpm, tight })),
});

export function hands(play) {
  const { gan, state, step, press, release, moveTo, moveBy, click, key, reload, expect, page } = play;
  const legged = legs(play);
  const { face, follow } = legged;

  const until = async (what, done, most, every = 0.1, look = () => {}) => {
    for (let t = 0; t < most; t += every) {
      const now = await state();
      look(now);
      if (done(now)) return now;
      await step(every);
    }
    const now = await state();
    expect(done(now), `${what} within ${most} s: ${brief(now)}`);
    return now;
  };
  /** With a caught pointer this turns the head, or moves the hand. The view follows a little, so it is aimed twice. */
  const goes = async (name, seconds = 0.35) => {
    await moveTo(name, seconds);
    await moveTo(name, 0.05);
  };
  const uses = async (name) => {
    await goes(name);
    await click();
  };
  /** Somebody may stand before what one wants to take hold of. Then one waits until he has gone on, and not for ever. */
  const takes = async (name) => {
    let under = null;
    for (let t = 0; t < 10 && under !== name; t += 0.25) {
      await goes(name, 0.2);
      ({ under } = await state());
    }
    expect(under === name, `the hand gets to ${name}, and not to ${under}: ${brief(await state())}`);
    await click();
  };
  const looksAt = async (name) => {
    const now = await state();
    const [x, , z] = who(now, name).where;
    await face(Math.atan2(now.at.x - x, now.at.z - z), -0.05);
  };
  /** Goes up to somebody, or speaks to them across the car. Behind it are the steps into the pit. */
  const talksTo = async (name) => {
    for (const place of [[1.4, 3.9], [-1.2, 3.9], [-1.75, 2.8]]) {
      const now = await state();
      const [x, , z] = who(now, name).where;
      if (Math.hypot(now.at.x - x, now.at.z - z) < NEAR) break;
      await legged.goTo(place, { near: 0.3, seconds: 5 });
    }
    await looksAt(name);
    await takes(name);
  };

  // ---- Paper
  const line = (words) => page.locator(`[data-pick][aria-label^="${words}"]`).last();
  const reads = async (words) => (await line(words).count()) > 0;
  /** Goes to a line on whatever lies there, and chooses it. */
  const picks = async (words) => {
    await step(0.3);
    expect(await reads(words), `there is "${words}" to choose, and not only ${JSON.stringify(await page.locator('[data-pick]').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label'))))}`);
    const { x, y, width, height } = await line(words).boundingBox({ timeout: 5000 });
    const { lock } = await state();
    if (lock === 'held') await play.moveTo([x + width / 2, y + height / 2], 0.3);
    else await moveTo([x + width / 2, y + height / 2], 0.3);
    await click();
    await step(0.3);
  };
  /** Holds twice, and then takes what they say, until there is a price. */
  const agrees = async (name, picture) => {
    await until('they have your hand', (now) => job(now, name).stage !== 'talk', 3);
    for (let i = 0; i < 12 && job(await state(), name).stage === 'haggle'; i++) {
      const answers = (one) => lies('hand')(one) || job(one, name).stage !== 'haggle';
      // Whoever takes their time is clicked on.
      for (let s = 0; s < 12 && !answers(await state()); s++) await step(1);
      if (!answers(await state())) {
        console.log(`${name} takes their time`);
        await talksTo(name);
      }
      const now = await until('they say a number', answers, 12);
      if (job(now, name).stage !== 'haggle') break;
      if (i === 0 && picture !== undefined) {
        // One turns to them first.
        await step(1);
        await play.shot(picture);
      }
      await key(i < 2 ? 'Digit1' : 'Digit2');
      await step(0.5);
    }
    const { price } = job(await until('they agree', (now) => job(now, name).stage === 'work', 3), name);
    console.log(`${name} agrees on ${price}`);
    return price;
  };
  const slaps = async () => {
    await toTheRoof();
    await takes('roof');
  };
  const lies = (is) => ({ visit }) => (visit?.lies?.is ?? null) === is;

  // ---- The day
  const opens = async () => {
    for (let i = 0; i < 9 && (await state()).goal < 0.95; i++) {
      await uses('chain');
      await step(0.7);
    }
    await until('the shutter is up', ({ gap }) => gap > 2.3, 5);
  };
  /** Down it goes. The last bit it comes by itself. */
  const toTheChain = async () => {
    await follow([[1.6, 3.05]]);
    const { at } = await state();
    await face(Math.atan2(at.x - 1.69, at.z - 4.75), 0);
  };
  const closes = async () => {
    await toTheChain();
    for (let i = 0; i < 6 && (await state()).goal > 0.05; i++) {
      await uses('chain');
      await step(0.7);
    }
    await until('the day is over', ({ stage }) => stage !== 'open', 60);
    await until('the shutter is down', ({ gap }) => gap < 0.02, 12);
  };
  /** Closes the page as a player does, and goes on with the first line on the shutter. */
  const again = async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(300);
    await release();
    await reload();
    await begin(play, 'Continue');
  };

  // ---- The car
  const turn = async (id) => (await state()).hands.bolts[id];
  const pulls = async (id, way) => {
    await goes(id);
    await press();
    await step(0.45);
    await goes(`${id}${way}`);
    await step(0.2);
    await release();
    await step(0.5);
  };
  /** Whoever has just shaken a hand looks at a face, and bends down again. */
  const leansIn = async () => {
    await face(Math.PI, -0.45);
    await uses('engine');
    await until('one leans in', ({ dock, hands: { here } }) => dock === 'bay_front' && here, 8);
    await step(0.6);
  };
  const lifts = async () => {
    await uses('bonnet');
    await until('one leans in under it', ({ dock, hands: { here } }) => dock === 'bay_front' && here, 8);
    await step(0.6);
  };
  const shuts = async () => {
    if ((await state()).dock !== null) await key('KeyS');
    await until('one stands before it', ({ dock }) => dock === null, 2);
    await step(1);
    await uses('bonnet');
    await until('it is shut', (now) => now.dock === null && car(now).doors.bonnet === 0, 8);
  };
  /** A slack belt, made tight. */
  const tightens = async () => {
    for (const id of NUTS) {
      for (let i = 0; i < 3 && (await turn(id)) > 0.45; i++) await pulls(id, '+0.2');
      expect((await turn(id)) < 0.5, `${id} lets the alternator go: ${await turn(id)}`);
    }
    await goes('alternator');
    await press();
    for (let i = 0; i < 90 && car(await state()).tight < 1.02; i++) await moveBy(1.5, 0, 1 / 30);
    await release();
    await step(0.6);
    for (const id of NUTS) for (let i = 0; i < 4 && (await turn(id)) < 0.95; i++) await pulls(id, '-0.2');
    const { tight } = car(await state());
    expect(tight > 0.85 && tight < 1.15, `the belt is as tight as it should be: ${tight}`);
  };
  /** On the left somebody stands. Over there one goes by, between the car and the bench. */
  const toTheRight = async () => {
    if ((await state()).at.x < 1) await follow([[-1.2, 3.9], [1.4, 3.9]]);
  };
  const toTheNose = async () => {
    await toTheRight();
    await follow([[1.7, 2.8], [1.7, 1.2], [1.7, -1.25], [1.75, -3.1], [0.1, -3.1]]);
  };
  /** Takes the pad, points at it, ticks what it needs, and tears it off at the price that is on it. */
  const claims = async (at, slot, words, { dearer = 0, picture } = {}) => {
    await key('KeyC');
    await until('the card is in the hand', lies('card'), 2);
    if (slot !== null) {
      // A lead is as thick as a finger. One reads what it is called before one clicks, and tries again if it was the one behind it.
      for (let i = 0; i < 4 && (await state()).visit.lies.slot !== slot; i++) {
        await goes(at);
        await step(0.4);
        await goes(at);
        await click();
        await step(0.2);
      }
      await until(`it is the ${slot}`, ({ visit }) => visit.lies.slot === slot, 2);
    }
    await picks(words);
    for (let i = 0; i < dearer; i++) await play.wheel(-100);
    if (picture !== undefined) await play.shot(picture);
    await picks('Tear it off');
  };
  /** A part that only sits there, to and fro until it comes. */
  const pullsOff = async (slot) => {
    const gone = async () => (await state()).hands.lies.includes(slot);
    for (let n = 0; n < 4 && !(await gone()); n++) {
      await goes(slot);
      const { x, y } = await gan('hit', slot);
      await press();
      for (let i = 0; i < 9 && !(await gone()); i++) await moveTo([x + (i % 2 === 0 ? 80 : -80), y - 50], 0.22);
      await release();
      await step(1);
    }
    expect(await gone(), `${slot} comes off`);
  };
  /** The new one out of its box. */
  const putsOn = async (slot) => {
    await goes(`new:${slot}`);
    await click();
    await until(`the new ${slot} is on`, ({ hands: { busy, lies: all } }) => !busy && !all.includes(`new:${slot}`), 9);
  };
  /** They come in, stand beside you and have said what they had to say. */
  const comes = async (name, id) => {
    await until(`${name} tells what it does`, (now) => car(now)?.id === id && who(now, name)?.stage === 'rests' && now.callers.some((one) => one.who === name && one.stage === 'in'), 180);
  };
  /** Two slaps, both listen, one sentence, and they pay and go. */
  const givesBack = async (name, id, words, pictures = []) => {
    const before = (await state()).money;
    await slaps();
    // Whoever was at the other end of the shop comes over first, and may take as long as the rules let them.
    let comes = 0;
    if (pictures[0] !== undefined) {
      await step(2.5);
      comes += 2.5;
      await play.shot(`${pictures[0]}-comes`);
    }
    await until('both have listened', (now) => (comes += 0.1, lies('says')(now)), 21);
    console.log(`${name} has listened after ${comes.toFixed(0)} s`);
    await step(1);
    if (pictures[0] !== undefined) await play.shot(pictures[0]);
    await picks(words);
    // Whoever has paid for a new one may want to see the old one first.
    const asked = await until('they pay, or hold out a hand', (now) => job(now, name).stage === 'done' || lies('old')(now), 9);
    if (lies('old')(asked)) {
      await step(1);
      await play.shot(`${pictures[1] ?? name}-old`);
      await picks('Give them this');
      await until('and then they pay', (now) => job(now, name).stage === 'done', 9);
    }
    await step(1.5);
    if (pictures[1] !== undefined) await play.shot(pictures[1]);
    const now = await state();
    const { paid = 0 } = job(now, name);
    expect(now.money === before + paid, `what they pay is in the tin: ${before}, ${paid}, ${now.money}`);
    let took = 0;
    await until('they get in', (one) => (took += 0.1, who(one, name)?.rides && car(one, id)?.to === 'gone'), 90);
    console.log(`${name} says goodbye for ${took.toFixed(0)} s`);
    await until('they are gone', ({ cars }) => cars.every((one) => one.id !== id), 40);
    return paid;
  };
  const toTheRoof = async () => {
    await follow([[1.75, -3.1], [1.7, -1.25], [1.3, 0.3]]);
    await face(Math.PI / 2, 0.1);
  };

  return { ...legged, until, goes, uses, takes, looksAt, talksTo, reads, picks, lies, toTheChain, opens, closes, again, turn, pulls, lifts, leansIn, shuts, tightens, toTheNose, toTheRoof, agrees, slaps, claims, pullsOff, putsOn, comes, givesBack, gan };
}
