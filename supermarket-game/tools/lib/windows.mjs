/** Everything one can have on the screen, in windows of every shape: how to get there, and what is wrong with it there. */
import { importGame } from './sim.mjs';
import { makeViews } from './views.mjs';

/** Width and height. From a postcard in a talk to the largest screen. */
export const WINDOWS = [[400, 225], [420, 720], [600, 800], [750, 800], [800, 500], [1024, 600], [1280, 720], [2560, 1080], [3840, 2160]];
/** A postcard only has to have a title and a shop. */
export const isPostcard = ([width, height]) => width < 420 || height < 300;

const pass = (page, seconds) => page.evaluate((time) => __sc.advance(time, { fps: 10 }), seconds);
const button = (page, name) => page.getByRole('button', { name, exact: false }).first();
const settings = (part) => async ({ page }) => {
  await page.keyboard.press('Escape');
  await pass(page, 0.4);
  await button(page, 'Settings').click();
  await pass(page, 0.4);
  await page.getByRole('tab', { name: part }).click();
  await pass(page, 0.4);
};

/** By name, in the order one comes by them. Each begins in the shop, with no page open, and `reset` leads back there. */
export const SCENES = {
  title: async ({ page }) => {
    await button(page, 'New game').waitFor();
    await pass(page, 1);
  },
  morning: async ({ page }) => {
    await page.keyboard.press('Enter');
    for (let i = 0; i < 12; i++) await pass(page, 0.3);
  },
  /** With a carton in the hands before a shelf: the longest prompt, and the plate for what one carries. */
  prompt: async ({ page, hand }) => {
    await page.evaluate(() => __sc.newGame({ preset: 'slice' }));
    await pass(page, 0.5);
    const { carton, slot } = await page.evaluate(() => {
      const { shop } = __sc.state();
      const found = Object.values(shop.cartons).find(({ count }) => count > 0);
      __sc.do({ type: 'carton.take', carton: found.id, force: true });
      const { id, x, z } = Object.values(shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf');
      __sc.player.place(found.at.x + 0.6, found.at.z, -Math.PI / 2, -0.7);
      return { carton: found, slot: { id, x, z } };
    });
    await hand.step(2);
    await hand.lookAt(carton.at.x, 0.2, carton.at.z);
    await hand.press('left', 0.1);
    await pass(page, 0.6);
    await page.evaluate(({ x, z }) => __sc.player.place(x + 1.2, z, -Math.PI / 2, -0.4), slot);
    await pass(page, 0.4);
  },
  /** Eight flat cartons under the arm, and nothing else. */
  cardboard: async ({ page }) => {
    await page.evaluate(() => {
      __sc.newGame({ preset: 'slice' });
      const state = JSON.parse(JSON.stringify(__sc.state()));
      state.player.hands = { left: { kind: 'cards', count: 8 }, right: null };
      __sc.load(JSON.stringify(state));
      __sc.player.place(2.6, -0.9, Math.PI, -0.25);
    });
    await pass(page, 1);
  },
  /** Follows the cardboard: a full carton in both hands as well. */
  carton: async ({ page }) => {
    await page.evaluate(() => {
      const found = Object.values(__sc.state().shop.cartons).find(({ count }) => count > 0);
      __sc.do({ type: 'carton.take', carton: found.id, force: true });
    });
    await pass(page, 1.5);
  },
  captions: async ({ page }) => {
    await page.evaluate(() => {
      __sc.setting('captions', true);
      window.wasCaptioned = true;
    });
    await pass(page, 0.2);
    await page.evaluate(() => __sc.do({ type: 'shop.open' }));
    await pass(page, 1);
  },
  glasses: async ({ page }) => {
    await page.evaluate(() => {
      const { x, z } = Object.values(__sc.state().shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf');
      __sc.player.place(x + 2.2, z, -Math.PI / 2, -0.2);
      __sc.glasses(true);
    });
    await pass(page, 1);
  },
  counter: async ({ page }) => {
    await page.evaluate(() => {
      __sc.newGame({ preset: 'slice' });
      const till = Object.values(__sc.state().tills)[0];
      const { x, z } = __sc.state().shop.furniture[till.id];
      __sc.player.place(x, z - 1.1, 0, -0.5);
      __sc.do({ type: 'till.enter', till: till.id });
      const goods = ['vob_garden_peas', 'fennimore_breakfast_tea', 'dunkerby_butter_biscuits', 'vob_chopped_tomatoes'];
      const basket = { kind: 'basket', goods: goods.map((product) => ({ product, best: null, sticker: null, slot: null })) };
      const { id } = __sc.do({ type: 'body.place', body: { look: 'halloran', x: x - 0.12, z: z + 0.78, heading: Math.PI, hands: { left: basket, right: null } } });
      __sc.do({ type: 'till.join', till: till.id, by: id, payer: { patience: 90, generous: 0, honest: true, way: 'round' } });
    });
    await pass(page, 4);
  },
  /** Follows the counter: all of it rung up, and the first coins in the hand. */
  drawer: async ({ page, hand }) => {
    await hand.down('Space');
    for (let i = 0; i < 40 && !(await page.evaluate(() => Object.values(__sc.state().tills)[0].visits[0]?.stage === 'cash')); i++) await pass(page, 0.4);
    await hand.up('Space');
    await pass(page, 1.2);
    await hand.key('Digit3');
    await hand.key('Digit4');
    await pass(page, 0.6);
  },
  /** Follows the drawer: the last coin, and a customer who holds out a hand. */
  handing: async ({ page, hand }) => {
    await hand.key('Digit1');
    await pass(page, 1);
    const at = await page.evaluate(() => __sc.player.things('person').filter(({ target }) => target.id !== 0));
    if (at[0]) await hand.lookAt(at[0].x, at[0].y + 0.1, at[0].z);
    await pass(page, 0.4);
  },
  menu: async ({ page }) => {
    await page.keyboard.press('Escape');
    await pass(page, 0.6);
  },
  settings_picture: settings('Picture'),
  settings_sound: settings('Sound'),
  settings_mouse: settings('Mouse'),
  settings_keys: settings('Keys'),
  settings_comfort: settings('Comfort'),
  order: async ({ page }) => {
    await page.evaluate((state) => __sc.load(state), await secondWeek());
    await pass(page, 0.4);
    await page.keyboard.press('Tab');
    await pass(page, 0.8);
  },
  /** The sheet of a full evening, while it is printed. */
  daysheet: async ({ page }) => {
    await page.evaluate((state) => __sc.load(state), await fullEvening());
    const sheet = page.locator('.daysheet');
    for (let i = 0; i < 90 && (await sheet.count()) === 0; i++) await pass(page, 1);
    if ((await sheet.count()) === 0) throw new Error('The till has not printed the sheet of the day');
    await pass(page, 3);
  },
  daysheet_done: async ({ page, hand }) => {
    await page.keyboard.press('Space');
    // The page goes on to the next line after a picture.
    const isDone = async () => (await page.locator('.daysheet[data-done]').count()) > 0;
    for (let i = 0; i < 400 && !(await isDone()); i++) {
      await pass(page, 0.1);
      await hand.arrive();
    }
    if (!(await isDone())) throw new Error('The till does not come to an end');
    await pass(page, 0.6);
    await hand.arrive();
    await pass(page, 1);
  },
  daysheet_torn: async ({ page }) => {
    await page.keyboard.press('Enter');
    await pass(page, 1);
  },
  question: async ({ page }) => {
    await page.evaluate(() => void __sc.ui.ask({ title: 'Five shops are kept', text: 'The one that has slept longest is on day 112. It would make room.', yes: 'Let it go', no: 'Keep them all' }));
    await pass(page, 0.5);
  },
  /** All that can stand on the glass at once: a goal, somebody who talks, and news. */
  notes: async ({ page }) => {
    await page.evaluate(() => {
      __sc.newGame({ preset: 'slice' });
      __sc.player.place(2.6, -0.9, Math.PI, -0.03);
      const { id } = __sc.do({ type: 'body.place', body: { look: 'pensioner-0.2', x: 2.6, z: -2.9, heading: 0 } });
      __sc.ui.hud.note.value = { by: 'goal', text: 'Fill the low shelf by the door', done: 3, of: 5 };
      __sc.ui.slip({ text: 'This shop could not be saved, so it stays open.', seconds: 1e3 });
      __sc.remark(id, 'not_found', { product: 'bramble_end_plum_jam', group: 'jam', price: 140 });
    });
    await pass(page, 0.5);
  },
  /** Later on: the title with the shops this browser has kept. */
  shops: async ({ page }) => {
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Escape');
      await pass(page, 0.4);
      await button(page, 'Save and leave').click();
      for (let k = 0; k < 40 && !(await page.locator('.start').isVisible()); k++) await pass(page, 0.3);
      await pass(page, 1.5);
      if (i > 0) break;
      await button(page, 'New game').click();
      await pass(page, 2);
    }
    await button(page, 'Another shop').click();
    await pass(page, 0.4);
  },
};

/** Scenes that go on where others have led. */
export const AFTER = { carton: ['cardboard'], drawer: ['counter'], handing: ['counter', 'drawer'], daysheet_done: ['daysheet'], daysheet_torn: ['daysheet', 'daysheet_done'] };
/** Nothing is closed before these. */
export const follows = (name) => name === 'title' || name === 'morning' || name in AFTER;

let state = null;
/** A morning with several lines of goods, coupons and money. */
async function secondWeek() {
  state ??= (await makeViews(['door_morning']))[0].state;
  return state;
}

let evening = null;
/** The end of a day with much to say, kept by the average bot: the sign is turned, and the last customers are on their way out. */
async function fullEvening() {
  if (evening) return evening;
  const { hire, playDay, sheetOf, startPreset } = await importGame('tools/bots/week.ts', 'src/ui/screens/daysheet.lines.ts', 'src/test/presets.ts');
  const sim = startPreset('day1', { seed: 1 });
  const keeper = hire(sim, 'average', 1);
  let longest = 0;
  for (let day = 1; day <= 12; day++) {
    let last = null;
    playDay(sim, keeper, {
      each(events) {
        // Nobody serves those who are left when a page goes on from here: as few of them as possible.
        const { tick, clock: { phase } } = sim.state;
        if (phase === 'closing' && (!last || tick % 50 === 0)) last = JSON.stringify(sim.state);
        if (!last || !events.some(({ type }) => type === 'day.closed')) return;
        const { length } = sheetOf(sim, sim.state.clock.day)?.lines ?? [];
        if (length > longest) [longest, evening] = [length, last];
      },
    });
  }
  return evening;
}

/** Closes whatever is open. */
export async function reset({ page }) {
  await page.evaluate(() => {
    if (window.wasCaptioned) __sc.setting('captions', false);
    __sc.glasses?.(false);
  });
  for (let i = 0; i < 4 && (await page.locator('.screen:not([data-leaving])').count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await pass(page, 0.5);
  }
}

/** Pulls the window to this size, and lets everything find its place in it. */
export async function pull({ page, hand }, [width, height]) {
  await hand.resize(width, height);
  // The page is told of its size just before a picture, and only then can a step use it.
  await hand.arrive();
  await pass(page, 0.6);
}

/** What is wrong with everything one can read or press now: cut off, on top of something else, too small, out of reach. */
export const faultsOf = (page) => page.evaluate(async () => {
  // Sizes are told, and what is placed by them moves, just before a picture.
  for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
  // What still moves is judged where it comes to rest, however busy the computer is.
  for (const each of document.getAnimations()) if (Number.isFinite(each.effect?.getComputedTiming().endTime)) each.finish();
  const faults = new Set();
  const all = [...document.querySelectorAll('.ui *')].filter((one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !one.closest('[data-quiet], [data-leaving], .only-heard, .t-only-read, svg, [inert], [hidden]'));
  const says = (one) => (one.textContent ?? '').trim().replaceAll(/\s+/g, ' ').slice(0, 40);
  const [width, height] = [document.documentElement.clientWidth, document.documentElement.clientHeight];
  const isOut = (box, { left, top, right, bottom }, by = 1.5) => box.left < left - by || box.top < top - by || box.right > right + by || box.bottom > bottom + by;
  /** What `clip-path: inset()` leaves of something. */
  const leftOf = (one, insets) => {
    const { left, top, right, bottom } = one.getBoundingClientRect();
    const [above, side, below = above, other = side] = insets;
    return { left: left + other, top: top + above, right: right - side, bottom: bottom - below };
  };
  const wordsIn = (one) => [...one.childNodes].filter((node) => node.nodeType === 3 && node.data.trim() !== '');
  const hasWords = (one) => wordsIn(one).length > 0;
  /** Where its own words are, without what stands in elements inside it. */
  const ownWords = (one) => {
    const boxes = wordsIn(one).map((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    });
    const of = (side, pick) => pick(...boxes.map((box) => box[side]));
    return { left: of('left', Math.min), top: of('top', Math.min), right: of('right', Math.max), bottom: of('bottom', Math.max) };
  };
  /** The nearest thing around it that can be scrolled down, and how far. */
  const scrolls = (one) => {
    for (let up = one.parentElement; up; up = up.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(up).overflowY)) return up;
    return null;
  };
  for (const one of all) {
    if (!hasWords(one)) continue;
    const style = getComputedStyle(one);
    if (Number.parseFloat(style.fontSize) < 10.95) faults.add(`${style.fontSize} is too small: "${says(one)}"`);
    const range = document.createRange();
    range.selectNodeContents(one);
    const box = range.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    const roll = scrolls(one);
    const isPlaced = one.closest('.pin, .said');
    if (!roll && !isPlaced && isOut(box, { left: 0, top: 0, right: width, bottom: height })) faults.add(`outside the window, at ${Math.round(box.left)}, ${Math.round(box.top)}: "${says(one)}"`);
    if (roll) {
      const place = roll.getBoundingClientRect();
      if (box.left < place.left - 1.5 || box.right > place.right + 1.5) faults.add(`cut off at the side: "${says(one)}"`);
      if (isOut(place, { left: 0, top: 0, right: width, bottom: height })) faults.add(`its place is outside the window: "${says(one)}"`);
      if (place.height < 40) faults.add(`only ${Math.round(place.height)} px of it can be seen: "${says(one)}"`);
    }
    for (let up = one; up && !up.classList.contains('layer') && up !== roll; up = up.parentElement) {
      const insets = /^inset\(([^)]*)\)$/.exec(getComputedStyle(up).clipPath)?.[1].split(' ').map(Number.parseFloat);
      // A dot between two parts is not seen where a line begins.
      if (insets && !one.matches('.prompt-dot') && isOut(ownWords(one), leftOf(up, [insets[0], insets[1] ?? insets[0], insets[2], insets[3]]))) faults.add(`cut off: "${says(one)}" in .${up.className}`);
      if (getComputedStyle(up).overflowX !== 'hidden' && getComputedStyle(up).overflowX !== 'clip') continue;
      if (up.matches('.hud-day')) continue;
      if (isOut(box, up.getBoundingClientRect(), 3)) faults.add(`cut off: "${says(one)}" in .${up.className}`);
    }
  }
  /** Sheets, plates and slips that lie on nothing else. */
  const plates = [...document.querySelectorAll('.ui .paper')].filter((one) => all.includes(one) && !one.parentElement.closest('.paper') && !one.closest('.clipboard') && !one.matches('.settings-sheet'));
  const isPage = (one) => one.closest('.screen');
  /** As much of it as one sees of something that is scrolled. */
  const seenOf = (one) => {
    const [box, area] = [one.getBoundingClientRect(), scrolls(one)?.getBoundingClientRect()];
    if (!area) return box;
    return { left: Math.max(box.left, area.left), top: Math.max(box.top, area.top), right: Math.min(box.right, area.right), bottom: Math.min(box.bottom, area.bottom) };
  };
  for (const [i, one] of plates.entries()) {
    for (const other of plates.slice(i + 1)) {
      if (Boolean(isPage(one)) !== Boolean(isPage(other))) continue;
      const [a, b] = [seenOf(one), seenOf(other)];
      const [wide, high] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
      if (wide > 2 && high > 2) faults.add(`"${says(one)}" and "${says(other)}" lie on each other by ${Math.round(wide)} × ${Math.round(high)} px`);
    }
  }
  /** A page that covers a plate by half. The clipboard clears the glass itself. */
  for (const slip of plates.filter((one) => one.closest('.screen-slip, .daysheet'))) {
    const over = seenOf(slip);
    for (const plate of plates.filter((one) => one.closest('.layer-hud, .layer-till'))) {
      const under = plate.getBoundingClientRect();
      if (over.left < under.right - 2 && over.right > under.left + 2 && over.top < under.bottom - 2 && over.bottom > under.top + 2) faults.add(`"${says(slip)}" covers "${says(plate)}"`);
    }
  }
  /** What the hands could do is read out of the corner of the eye: it stands near the aim. */
  const words = document.querySelector('.aim-words .prompt');
  const mark = document.querySelector('.aim-mark');
  if (words && mark && all.includes(words) && all.includes(mark.parentElement)) {
    const [a, b] = [words.getBoundingClientRect(), mark.getBoundingClientRect()];
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const far = Math.hypot(Math.max(a.left - x, 0, x - a.right), Math.max(a.top - y, 0, y - a.bottom)) / Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (far > 20) faults.add(`${far.toFixed(0)} rem from the aim: "${says(words)}"`);
  }
  const pages = [...document.querySelectorAll('.screen:not([inert], [data-leaving])')];
  const top = pages.at(-1);
  for (const one of top?.querySelectorAll('button, [role=slider], [role=tab], input') ?? []) {
    if (!one.checkVisibility({ visibilityProperty: true })) continue;
    const roll = scrolls(one);
    const [before, area] = [roll?.scrollTop, roll];
    one.scrollIntoView({ block: 'nearest' });
    const box = one.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!hit || !(one.contains(hit) || hit.contains(one))) faults.add(`cannot be clicked: "${says(one) || one.getAttribute('aria-label')}"`);
    if (area) area.scrollTop = before;
  }
  return [...faults];
});
