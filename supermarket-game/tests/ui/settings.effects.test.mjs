/**
 * Nothing stands on the page with the settings that has no effect: every line of it is moved there, by keyboard, and has
 * to change something in the game that is not the setting itself. Then every key on it, with a new one in its place.
 */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { importGame } from '../../tools/lib/sim.mjs';
import { sitDown } from '../game/driver.mjs';
import { describeOnce } from '../lib/once.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

/** Keys that mean nothing in this game. */
const SPARE = [
  'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'KeyX', 'KeyN', 'KeyM', 'KeyB', 'KeyR', 'BracketLeft', 'BracketRight',
  'Semicolon', 'Quote', 'Comma', 'Period', 'Slash', 'Backslash', 'Backquote', 'F2', 'F4', 'F7', 'F8', 'F9', 'F10',
];

/** What only the picture shows. All the others need none, and a page without one is there at once. */
const SEEN = new Set(['fieldOfView', 'quality', 'skin', 'build']);
const NEEDS = ['src/render', 'src/ui', 'src/data/text', 'src/settings.ts', 'src/game/day', 'src/main.ts', 'tests/ui/settings.effects.test.mjs', 'tests/game/driver.mjs'];

if (hasBrowser()) {
  describe('what stands on the page with the settings', () => sitting({ blind: true }));
  describeOnce('what stands there about the picture', NEEDS, () => sitting({ blind: false }));
}

function sitting({ blind }) {
  let hand;
  let page;
  let actions;
  let words;
  let PARTS;
  beforeAll(async () => {
    let usual;
    ({ actionsNow: actions, settingsWords: words, PARTS, DEFAULT_SETTINGS: usual } = await importGame('src/game/input/actions.ts', 'src/data/text/settings.ts', 'src/settings.ts', 'src/ui/screens/settings.parts.ts'));
    hand = await sitDown({ preset: 'slice', blind, width: 960, height: 540, sharpness: 0.5 });
    ({ page } = hand);
    await page.evaluate(prepare, usual);
    // Whoever wants to see something may have to wait until others have drawn.
  }, blind ? 180_000 : 1_200_000);
  afterAll(async () => {
    expect([...hand.problems, ...(await hand.errors())]).toEqual([]);
    await hand.close();
  });

  const sheet = '.settings-sheet';
  /** Time for a page to come or go. */
  const pass = (seconds = 0.4) => page.evaluate((time) => __sc.advance(time, { fps: 10 }), seconds);
  const place = (x, z, heading, pitch = 0) => page.evaluate((to) => __sc.player.place(...to), [x, z, heading, pitch]);
  const openPart = async (part) => {
    await page.keyboard.press('Escape');
    await pass();
    await page.getByRole('button', { name: 'Settings' }).press('Enter');
    await page.waitForSelector(sheet);
    await pass();
    await page.getByRole('tab', { name: words.parts[part] }).click();
    await hand.step(5);
  };
  const goBack = async () => {
    for (let i = 0; i < 4 && (await page.evaluate(() => document.querySelector('.screen:not([data-leaving])'))); i++) {
      await page.keyboard.press('Escape');
      await pass();
    }
    for (let i = 0; i < 100 && (await hand.now()).mode === 'waiting'; i++) await hand.arrive();
    await hand.step(5);
  };
  const press = async (role, name, key) => {
    await page.locator(sheet).getByRole(role, { name, exact: true }).press(key);
    await pass(0.5);
  };
  const flip = (name) => press('switch', name, 'Enter');
  const pull = (name) => press('slider', name, 'End');
  const choose = async (label, name) => {
    await page.locator(sheet).getByRole('radiogroup', { name: label }).getByRole('radio', { name }).click();
    await hand.step(5);
  };

  /** How far the eyes go up and down while somebody walks. */
  const sway = async () => {
    await place(5, -2.5, Math.PI);
    await hand.step(30);
    await page.keyboard.down('KeyW');
    const ups = (await hand.record(0.6)).slice(15).map(({ eye }) => eye.y);
    await page.keyboard.up('KeyW');
    await hand.step(20);
    return Math.max(...ups) - Math.min(...ups) > 0.002;
  };
  const turned = async (right, down) => {
    const before = await hand.now();
    await hand.push(right, down);
    await hand.step(2);
    const after = await hand.now();
    return { heading: after.heading - before.heading, pitch: after.pitch - before.pitch };
  };
  const zoom = async () => (await hand.now()).zoom;
  const raise = async (isUp) => {
    await page.evaluate((up) => __sc.glasses(up), isUp);
    await pass(0.7);
  };
  const nearer = async () => {
    await raise(true);
    const before = await zoom();
    await hand.wheel(1);
    await pass(0.7);
    const isNearer = (await zoom()) > before + 0.02;
    await raise(false);
    return isNearer;
  };
  const farIn = async (seconds) => {
    await place(5, -2.5, Math.PI);
    await hand.step(30);
    const from = await hand.now();
    await page.keyboard.down('KeyW');
    await hand.step(seconds * 60);
    await page.keyboard.up('KeyW');
    await hand.step(20);
    const to = await hand.now();
    return Math.hypot(to.x - from.x, to.z - from.z);
  };
  const loudness = (volume) => async () => {
    await page.evaluate(() => window.glides.clear());
    await pull(words.sound[volume].name);
    await press('slider', words.sound[volume].name, 'Home');
    // Something in the mixer has to go down to nothing, and only for this slider.
    return page.evaluate(() => [...window.glides.values()].filter((value) => value === 0).length);
  };

  /** Each line: moves its control, and tells what is so before and after. `here`: seen with the page still open. */
  const EFFECTS = {
    fieldOfView: { part: 'picture', move: () => pull(words.picture.fieldOfView.name), see: () => page.evaluate(() => Math.round(__sc.view.eye.fov)), from: 58, to: 90 },
    quality: { part: 'picture', move: () => choose(words.picture.quality.name, 'Low'), see: () => page.evaluate(() => __sc.perf().level), from: 'high', to: 'low' },
    headMovement: { part: 'picture', move: () => flip(words.picture.headMovement.name), see: sway, from: true, to: false },
    ...Object.fromEntries(['volume', 'volumeMusic', 'volumeEffects', 'volumeVoices', 'volumeAmbience'].map((name) => [name, { part: 'sound', silences: loudness(name) }])),
    mouseSpeed: { part: 'mouse', move: () => pull(words.mouse.mouseSpeed.name), see: async () => Math.abs((await turned(100, 0)).heading) > 0.4, from: false, to: true },
    invertLook: { part: 'mouse', move: () => flip(words.mouse.invertLook.name), see: async () => (await place(5, -2.5, 0, 0), await turned(0, 100)).pitch > 0, from: false, to: true },
    invertWheel: { part: 'mouse', move: () => flip(words.mouse.invertWheel.name), see: nearer, from: true, to: false },
    freeCursor: { part: 'mouse', move: () => flip(words.mouse.freeCursor.name), see: async () => (await hand.now()).mode, from: 'locked', to: 'free' },
    toggleHolds: {
      part: 'mouse', move: () => flip(words.mouse.toggleHolds.name), from: false, to: true,
      async see() {
        const usual = await farIn(0.5);
        await hand.key('ShiftLeft');
        const hurried = await farIn(0.5);
        await hand.key('ShiftLeft');
        return hurried > usual * 1.2;
      },
    },
    textSize: { part: 'comfort', move: () => pull(words.comfort.textSize.name), see: () => page.evaluate(() => Number.parseFloat(getComputedStyle(document.querySelector('.hud-part')).fontSize) > 20), from: false, to: true },
    lessMotion: { part: 'comfort', move: () => flip(words.comfort.lessMotion.name), see: sway, from: true, to: false },
    captions: {
      part: 'comfort', move: () => flip(words.comfort.captions.name), from: 0, to: 1,
      async see() {
        // The same words are not told twice within a few seconds.
        await pass(5);
        await page.evaluate(() => {
          __sc.newGame({ preset: 'slice' });
          __sc.do({ type: 'shop.open' });
        });
        await pass(1);
        return page.evaluate(() => [...document.querySelectorAll('.caption')].filter(({ textContent }) => textContent.includes('The sign says')).length);
      },
    },
    skin: { part: 'comfort', move: () => choose(words.comfort.skin.name, 'Dark'), here: true, see: () => looks(), isOther: true },
    build: { part: 'comfort', move: () => choose(words.comfort.build.name, 'Slender'), here: true, see: () => looks(), isOther: true },
  };
  /** The free part of the picture: the same twice, unless something in it is another. */
  const looks = async () => {
    await hand.shot();
    const size = page.viewportSize();
    return (await page.screenshot({ clip: { x: size.width * 0.65, y: 0, width: size.width * 0.35, height: size.height } })).toString('base64');
  };

  it('does something, line by line', { timeout: 300_000 }, async () => {
    const lines = Object.entries(PARTS).flatMap(([part, names]) => names.map((name) => [name, part]));
    // Whoever adds a line to the page adds what it does here.
    expect(Object.entries(EFFECTS).map(([name, { part }]) => [name, part]).toSorted()).toEqual(lines.filter(([name]) => name !== 'keys').toSorted());
    const wrong = [];
    const isOurs = ([name]) => SEEN.has(name) !== blind;
    // And whoever draws one notes it in PARTS.
    for (const [part, names] of Object.entries(PARTS)) {
      if (part === 'keys') continue;
      await openPart(part);
      const drawn = await page.locator(sheet).locator('[role=switch], [role=slider], [role=radiogroup]').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
      expect(drawn.filter((name) => name !== words.picture.fullScreen.name), part).toHaveLength(names.length);
      await goBack();
    }
    for (const [name, { part, move, see, from, to, here, isOther, silences }] of Object.entries(EFFECTS).filter(isOurs)) {
      await place(5, -2.5, Math.PI);
      if (silences) {
        await openPart(part);
        const count = await silences();
        if (count === 0) wrong.push(`${name}: nothing goes silent`);
      } else if (here) {
        await openPart(part);
        await hand.step(60);
        const before = await see();
        if ((await see()) !== before) wrong.push(`${name}: the picture is never the same`);
        await move();
        if ((await see()) === before) wrong.push(`${name}: looks as before`);
      } else {
        const before = await see();
        if (before !== from) wrong.push(`${name}: ${before} instead of ${from} to begin with`);
        await openPart(part);
        await move();
        await goBack();
        const after = await see();
        if (isOther ? after === before : after !== to) wrong.push(`${name}: ${after} instead of ${to}`);
      }
      await page.evaluate((id) => window.usual(id), name);
      await goBack();
    }
    expect(wrong).toEqual([]);
  });

  if (blind) it('does something, key by key, with any other key in its place', { timeout: 300_000 }, async () => {
    const given = Object.fromEntries(actions.map((id, i) => [id, SPARE[i]]));
    expect(Object.values(given).every(Boolean)).toBe(true);
    await page.evaluate((keys) => {
      __sc.newGame({ preset: 'slice' });
      __sc.setting('keys', keys);
    }, given);
    await pass();
    const count = (...types) => page.evaluate((all) => __sc.events().filter(({ type }) => all.includes(type)).length, types);
    const tap = (id) => hand.key(given[id]);
    /** Metres ahead and to the right, for a key that is held. */
    const walk = async (id, more) => {
      await place(5, -2.5, Math.PI);
      await hand.step(20);
      const from = await hand.now();
      if (more) await page.keyboard.down(given[more]);
      const path = await hand.key(given[id], 0.4);
      if (more) await page.keyboard.up(given[more]);
      const to = await hand.now();
      // Whoever looks into the shop, along −z, has the smaller x at the left.
      return { ahead: from.z - to.z, right: to.x - from.x, fastest: Math.max(...path.map(({ speed }) => speed)) };
    };
    const more = async (id, ...types) => {
      const before = await count(...types);
      await tap(id);
      await pass(0.7);
      return (await count(...types)) > before;
    };
    const zoomed = async (id) => {
      await raise(true);
      await hand.wheel(2);
      await pass(0.7);
      const before = await zoom();
      await tap(id);
      await pass(0.7);
      const after = await zoom();
      await raise(false);
      return after - before;
    };
    const atTill = async () => {
      await page.evaluate(() => window.till.stand());
      await hand.step(3);
    };

    const does = {
      walk_ahead: async () => (await walk('walk_ahead')).ahead > 0.2,
      walk_back: async () => (await walk('walk_back')).ahead < -0.2,
      walk_left: async () => (await walk('walk_left')).right < -0.2,
      walk_right: async () => (await walk('walk_right')).right > 0.2,
hurry: async () => (await walk('walk_ahead', 'hurry')).fastest > 1.2 * (await walk('walk_ahead')).fastest,
      async crouch() {
        const before = (await hand.now()).crouched;
        await tap('crouch');
        const after = (await hand.now()).crouched;
        await tap('crouch');
        return !before && after;
      },
      turn_left: async () => Math.abs(await turnBy('turn_left')) > 0.1,
      turn_right: async () => Math.abs(await turnBy('turn_right')) > 0.1,
      async cursor() {
        // Tried on the page and switched off again: the mouse turns the view at once, without another click.
        await openPart('mouse');
        await flip(words.mouse.freeCursor.name);
        await flip(words.mouse.freeCursor.name);
        await goBack();
        const before = (await hand.now()).mode;
        await tap('cursor');
        await hand.arrive();
        const after = (await hand.now()).mode;
        await tap('cursor');
        await hand.arrive();
        return before === 'locked' && after === 'free';
      },
      async glasses() {
        await place(5, -2.5, Math.PI);
        const before = await zoom();
        await tap('glasses');
        await pass(0.7);
        const after = await zoom();
        await tap('glasses');
        await pass(0.7);
        return after > before + 0.1;
      },
      more: async () => (await zoomed('more')) > 0.02,
      less: async () => (await zoomed('less')) < -0.02,
      async clipboard() {
        await tap('clipboard');
        await hand.step(20);
        const isOpen = await page.evaluate(() => document.querySelector('.screen:not([data-leaving]) .clipboard') !== null);
        await goBack();
        return isOpen;
      },
      async put_down() {
        await page.evaluate(() => window.till.carry());
        await place(5, -2.5, Math.PI, -0.6);
        await hand.step(20);
        return more('put_down', 'carton.put');
      },
      use: async () => (await atTill(), await more('use', 'till.entered')),
      take: async () => (await page.evaluate(() => window.till.comes()), await pass(5), await more('take', 'till.rung')),
      async money_1() {
        for (let i = 0; i < 40 && (await page.evaluate(() => window.till.stage())) !== 'cash'; i++) {
          await tap('take');
          await hand.step(20);
        }
        await hand.step(60);
        return more('money_1', 'till.given');
      },
      take_back: () => more('take_back', 'till.takenBack'),
      ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [`money_${n}`, () => more(`money_${n}`, 'till.given')])),
      async hand_over() {
        for (let i = 0; i < 12; i++) {
          await tap('take_back');
          await hand.step(15);
        }
        await tap('money_1');
        await hand.step(40);
        return more('hand_over', 'till.mistaken', 'till.paid');
      },
    };
    const turnBy = async (id) => {
      const before = (await hand.now()).heading;
      await hand.key(given[id], 0.3);
      return (await hand.now()).heading - before;
    };
    expect(Object.keys(does).toSorted()).toEqual([...actions].toSorted());
    const dead = [];
    for (const [id, check] of Object.entries(does)) if (!(await check())) dead.push(id);
    expect(dead, await page.evaluate(() => [...new Set(__sc.events().map(({ type }) => type))].join(' '))).toEqual([]);
  });
}

/** Runs in the page: what the mixer is told, how a setting is put back, and a customer with cash. */
function prepare(settings) {
  window.usual = (name) => __sc.setting(name, settings[name]);
  window.glides = new Map();
  for (const name of ['setTargetAtTime', 'linearRampToValueAtTime', 'setValueAtTime']) {
    const change = AudioParam.prototype[name];
    AudioParam.prototype[name] = function (value, ...rest) {
      window.glides.set(this, value);
      return change.call(this, value, ...rest);
    };
  }
  const now = () => Object.values(__sc.state().tills)[0];
  const piece = () => __sc.state().shop.furniture[now().id];
  window.till = {
    stand: () => __sc.player.place(piece().x, piece().z - 1.1, 0, -0.5),
    stage: () => now().visits[0]?.stage ?? null,
    carry() {
      const { shop } = __sc.state();
      const carton = Object.values(shop.cartons)[0];
      const { id } = carton;
      __sc.player.place(carton.at.x ?? 5, (carton.at.z ?? -3) + 0.6, Math.PI, -0.6);
      __sc.do({ type: 'carton.take', carton: id });
    },
    comes() {
      const { x, z } = piece();
      const basket = { kind: 'basket', goods: ['vob_garden_peas', 'fennimore_breakfast_tea'].map((product) => ({ product, best: null, sticker: null, slot: null })) };
      const { id } = __sc.do({ type: 'body.place', body: { look: 'halloran', x: x - 0.12, z: z + 0.78, heading: Math.PI, hands: { left: basket, right: null } } });
      __sc.do({ type: 'till.join', till: now().id, by: id, payer: { patience: 300, generous: 0, honest: true, way: 'round' } });
    },
  };
}
