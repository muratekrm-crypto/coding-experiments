/**
 * The key, with a real mouse: from the front of the car round to the driver's window, and what one learns there. A car
 * that has nothing is started, listened to and turned off; three others say what they have by lamps, needles and noise.
 *
 *     node tools/play.mjs tools/plays/shop/key.mjs [--lock grant] [--dist dist] --timeout 3000 --out seen/key
 *     … --query "scene=shop&visit=clamp_dirty"         // that one only
 */
import { begin, legs } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop&visit=none&all', size: '1280x720', timeout: 3000 };

const ALL = ['none', 'clamp_dirty', 'belt_slack', 'plug_fouled'];
/** Turns a minute: it runs by itself, it stands, and as fast as a starter turns it. */
const [RUNS, STANDS, CRANKS] = [500, 5, 60];
const EVENING = 1190;
/** As loud as a squeal has to be to be heard over an engine. */
const SQUEALS = 0.15;
/** A furred clamp fails now and then. This one does at the first turn, and clicks. */
const SEEDS = { clamp_dirty: '&seed=9' };

export default async (play) => {
  const { page, gan, state, step, press, release, moveTo, click, key, shot, reload, expect, log, options: { query } } = play;
  const errors = [];
  let begun = false;
  page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text()); });
  const { face, follow } = legs(play);
  /** The view follows the pointer a little, so it is aimed twice. */
  const uses = async (name) => {
    await moveTo(name, 0.35);
    await moveTo(name, 0.05);
    await click();
  };
  const rpm = async () => (await state()).cars[0].rpm;
  const until = async (what, is, most) => {
    let t = 0;
    for (; t < most && !(await is()); t += 0.1) await step(0.1);
    expect(await is(), `${what} within ${most} s: ${await rpm()} rpm, at ${(await state()).dock}`);
    return t;
  };
  const leansAt = async (dock) => {
    await until(dock, async () => (await state()).dock === dock, 6);
    await step(1);
  };
  const comes = async (cause) => {
    // The rest of the address stays: without its `test=1` the page would be sent back to the first car.
    await page.evaluate((to) => history.replaceState(null, '', location.search.replace(/visit=\w+(&seed=\d+)?/, to)), `visit=${cause}${SEEDS[cause] ?? ''}`);
    await reload();
    const first = !begun;
    begun = true;
    if (first) return begin(play);
    // What was played before is saved, and the paper asks what is to become of it.
    await step(0.8);
    const box = await page.locator('[data-pick][aria-label^="New game"]').first().boundingBox({ timeout: 120_000 });
    await click([box.x + box.width / 2, box.y + box.height / 2]);
    await begin(play, 'Delete it');
  };
  const walks = async () => {
    await follow([[-1.7, -2.4], [-1.6, 0.3]]);
    await face(-1.45, -0.45);
    await uses('window');
    await leansAt('driver_window');
  };
  const heard = async () => String(await gan('text'));

  const tells = {
    /** It starts at the first turn, idles, paper flies, and somebody goes round to look at it. */
    async none() {
      await walks();
      await shot('none-window');
      await uses('key');
      expect((await rpm()) < STANDS, 'nothing turns at the click');
      const took = await until('it runs', async () => (await rpm()) > RUNS, 4);
      log(`it runs ${took.toFixed(1)} s after the click`);
      await step(1.5);
      await shot('none-runs');
      await moveTo([640, 500], 0.3);
      await click();
      await step(0.8);
      expect((await rpm()) > RUNS, 'a click beside the key turns nothing off');
      await key('KeyA');
      await leansAt('nose');
      await uses('bonnet');
      await leansAt('bay_front');
      await step(1);
      await shot('none-paper');
      log(await heard());
      // The left wing is one step on, and the window one more.
      await key('KeyD');
      await leansAt('bay_left');
      await key('KeyD');
      await leansAt('driver_window');
      await uses('key');
      await until('it is off', async () => (await rpm()) < STANDS, 5);
      // The button kept down: it is the player who holds it now, and the starter screams.
      await moveTo('key', 0.2);
      await press();
      await until('it has caught', async () => (await rpm()) > RUNS, 5);
      await step(1);
      await shot('none-screams');
      await release();
      await step(0.6);
      expect((await rpm()) > RUNS, 'and runs on');
      await uses('horn');
      await step(1);
      // Whoever walks off leaves it running, and turns it off when they come back.
      await key('KeyS');
      await until('one stands beside it', async () => (await state()).dock === null, 4);
      await step(1);
      await uses('window');
      await leansAt('driver_window');
      await uses('key');
      await until('it is off again', async () => (await rpm()) < STANDS, 5);
    },
    /** The lamps go dim, it clicks, and that is all. */
    async clamp_dirty() {
      await walks();
      await uses('key');
      await step(0.35);
      await shot('clamp-lamps');
      let most = 0;
      for (let t = 0; t < 1; t += 0.1) {
        await step(0.1);
        most = Math.max(most, await rpm());
      }
      await shot('clamp-start');
      log(`the starter gets it to ${most.toFixed(0)} rpm`);
      expect(most < CRANKS, 'it hardly turns');
      await step(8);
      expect((await rpm()) < STANDS, 'and the hand has given up');
      await shot('clamp-after');
    },
    /** A belt that slips squeals from a cold start on, and with the lights too. */
    async belt_slack() {
      await walks();
      await uses('key');
      await until('it runs', async () => (await rpm()) > RUNS, 5);
      const loudest = async (seconds) => {
        let loud = 0;
        for (let t = 0; t < seconds; t += 0.1) {
          await step(0.1);
          loud = Math.max(loud, (await state()).cars[0].squeals);
        }
        return loud;
      };
      await step(5);
      const without = await loudest(1);
      await shot('belt-dark');
      await uses('lights');
      const lit = await loudest(3);
      await shot('belt-lights');
      log(`it squeals ${without.toFixed(2)} without lights and ${lit.toFixed(2)} with them`);
      expect(Math.min(without, lit) > SQUEALS, 'one hears the belt');
      await gan('send', { minute: EVENING });
      await step(1);
      await moveTo('lights', 0.4);
      await shot('belt-evening');
      await click();
      await step(0.5);
      await shot('belt-knob');
    },
    /** It runs on three, and one feels it at the wheel. */
    async plug_fouled() {
      await walks();
      await uses('key');
      await until('it runs', async () => (await rpm()) > RUNS, 7);
      await step(2);
      await shot('plug-runs');
      log(await heard());
      await uses('key');
      await until('it is off', async () => (await rpm()) < STANDS, 5);
    },
  };

  for (const cause of query.endsWith('&all') ? ALL : [/visit=(\w+)/.exec(query)[1]]) {
    await comes(cause);
    log(`---- ${cause}, and the pointer is ${(await state()).lock}`);
    await tells[cause]();
  }
  expect(errors.length === 0, `the console is silent: ${errors.join(' | ')}`);
};
