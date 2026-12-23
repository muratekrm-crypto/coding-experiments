/**
 * Stops in the middle of a bolt with the engine running, loads the page again and compares. Then breaks
 * the storage of the real browser in every way there is.
 *   node tools/play.mjs bench/save.play.mjs
 */
export const options = { page: 'bench/save.html', size: '1280x860', timeout: 90 };

/** Runs before the page does. What is broken stands in `window.name`, which outlives a reload. */
function trouble() {
  const wrong = window.name.split(' ');
  const refuse = (name) => { throw new DOMException(`${name}, made up by the test`, name); };
  if (wrong.includes('no-database')) Object.defineProperty(window, 'indexedDB', { get: () => refuse('SecurityError') });
  if (wrong.includes('no-small')) Object.defineProperty(window, 'localStorage', { get: () => refuse('SecurityError') });
  if (wrong.includes('full')) Storage.prototype.setItem = () => refuse('QuotaExceededError');
  if (wrong.includes('full')) IDBObjectStore.prototype.put = () => refuse('QuotaExceededError');
  if (wrong.includes('silent')) IDBFactory.prototype.open = () => ({});
}

/** Changes what lies in the browser's own database: `how` is the body of a function of (text, head). */
const harm = (how, slot) => `
  const change = new Function('text', 'head', ${JSON.stringify(how)});
  const db = await new Promise((done, fail) => {
    const request = indexedDB.open('good-as-new');
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
  const store = db.transaction('saves', 'readwrite').objectStore('saves');
  const ask = (request) => new Promise((done) => { request.onsuccess = () => done(request.result); });
  const cells = [];
  for (const key of await ask(store.getAllKeys())) {
    if (!key.startsWith('${slot}/')) continue;
    const text = await ask(store.get(key));
    cells.push({ key, text, head: JSON.parse(atob(text.split('.')[3])) });
  }
  cells.sort((a, b) => b.head.at - a.head.at);
  await ask(store.put(change(cells[0].text, cells[0].head), cells[0].key));
  db.close();
  return cells.length;`;

export default async ({ page, click, step, state, run, gan, reload, expect, shot, log }) => {
  await page.addInitScript(trouble);
  const comeBack = async (wrong = '') => {
    await run(`window.name = ${JSON.stringify(wrong)}`);
    await reload();
  };
  /** Waits in real time, because storage knows no other. */
  const until = (what, code) => page.waitForFunction(code, undefined, { timeout: 20_000 }).catch(() => expect(false, what));
  const says = (words) => until(`the page says “${words}”`, `document.getElementById('said').textContent.includes(${JSON.stringify(words)})`);
  const warns = (words) => until(`the warning says “${words}”`, `document.getElementById('trouble').textContent.includes(${JSON.stringify(words)})`);
  const moment = async () => {
    const { told, trouble, ...rest } = await state();
    return JSON.stringify(rest);
  };
  const codes = async () => (await state()).told.map(({ code }) => code);
  /** Presses a button while no time passes, or the game would be a few frames further than the save. */
  const still = async (button) => {
    await gan('freeze', true);
    await click(button);
  };
  const live = async (seconds) => {
    await gan('freeze', false);
    await step(seconds);
  };
  const turnOf = (text) => JSON.parse(text).game.cars.car.bolts.alt_arm.turn;

  // 1. The moment and its future.
  await click('start');
  await live(6);
  await gan('freeze', false);
  await click('bolt');
  await live(1.2);
  await still('save-1');
  await says('Slot 1:');
  const stopped = await moment();
  const { hand, game } = JSON.parse(stopped);
  expect(hand !== null && hand.done > 0.35 && hand.done < 0.6, `the bolt is half way round (${hand?.done})`);
  expect(game.cars.car.live.rpm > 400, `the engine runs (${game.cars.car.live.rpm})`);
  await shot('stopped');
  await live(10);
  const future = await moment();
  expect(turnOf(future) === 0 && turnOf(stopped) > 0.5, 'ten seconds later the bolt is out');

  await comeBack();
  expect(await moment() === future, 'after a reload without saving, everything is as it was when the page closed');
  await still('load-1');
  await says('Slot 1 goes on.');
  expect(await moment() === stopped, 'slot 1 is the moment in the middle of the bolt');
  await shot('loaded');
  await live(10);
  expect(await moment() === future, 'and it has the same future');

  // Closed while turning: nobody has pressed anything.
  await gan('freeze', false);
  await click('bolt');
  await live(0.9);
  const closed = await moment();
  await comeBack();
  expect(await moment() === closed, 'closed in the middle of the next bolt, it goes on there');
  log('same state, same future');

  // 2. Damage. Slot 1 gets a second save, so there is a spare.
  await still('save-1');
  await says('Slot 1:');
  const good = await moment();
  await live(2);
  await still('save-1');
  await until('the second save has landed', "document.getElementById('spare-1')?.disabled === false");
  await live(1);
  expect(await run(harm('return text.slice(0, text.length / 2)', '1')) === 2, 'a save and its spare');
  await still('load-1');
  await says('damaged');
  const loaded = await moment();
  expect(loaded === good, 'the spare was loaded');
  await shot('damaged');

  // A newer version of the game was here.
  await still('save-2');
  await says('Slot 2:');
  expect(await run(harm("return text.replace('gan1', 'gan2')", '2')) === 1, 'one save');
  const before = await moment();
  await still('load-2');
  await says('newer version');
  expect(await moment() === before, 'the game goes on as if nothing had been asked');

  // 3. Places that don't work, one after the other, each from a new page.
  await comeBack('no-database');
  await click('save-3');
  await says('into localstorage');
  expect((await codes()).length === 0, 'the small store does it without a word');
  await comeBack('no-database');
  expect(await run("return document.getElementById('load-3').disabled") === false, 'and it is there after a reload');

  await comeBack('no-database no-small');
  await click('save-3');
  await warns('doesn’t let the game save');
  await click('copy');
  await until('the game can be copied out', "document.getElementById('text').value.length > 5000");
  await shot('blocked');

  await comeBack('full');
  await click('save-3');
  await warns('no room left');
  await shot('full');

  await comeBack('silent no-small');
  await says('doesn’t answer');
  await click('save-3');
  await warns('doesn’t answer');

  await comeBack();
  expect((await state()).trouble === null, 'with a working browser everything is well again');
  await click('load-1');
  await until('slot 1 has survived all of it', "/goes on|damaged/.test(document.getElementById('said').textContent)");

  // 4. The real thing: a small store without room, as the browser itself reports it.
  await comeBack('no-database');
  await run(`
    for (let size = 4e6, i = 0; size >= 1; size = Math.floor(size / 2), i++) {
      try { localStorage.setItem('filler-' + i, 'x'.repeat(size)); } catch { /* Then half as much. */ }
    }`);
  await click('save-2');
  await warns('no room left');
  await run("for (const key of Object.keys(localStorage)) if (key.startsWith('filler-')) localStorage.removeItem(key)");
  await click('save-1');
  await says('works again');
  await until('slot 2 has moved from memory into the store', "document.getElementById('what-2').textContent.includes('localstorage')");
  log('really full, then room again: nothing lost');

  // 5. Four weeks.
  await page.evaluate(() => history.replaceState(null, '', `${location.href}&weeks=4`));
  await comeBack();
  await click('fresh');
  await step(1);
  const kB = JSON.stringify((await state()).game).length / 1000;
  const times = [];
  for (let i = 0; i < 9; i++) {
    await step(0.1);
    times.push(await page.evaluate(() => new Promise((done) => {
      const said = document.getElementById('said');
      said.textContent = '';
      const watch = new MutationObserver(() => {
        const found = /Slot 3: (\d+) kB into (\w+), safe after (\d+) ms/.exec(said.textContent);
        if (found) {
          watch.disconnect();
          done({ size: Number(found[1]), place: found[2], ms: Number(found[3]) });
        }
      });
      watch.observe(said, { childList: true });
      document.getElementById('save-3').click();
    })));
  }
  const middle = times.map(({ ms }) => ms).sort((a, b) => a - b)[4];
  log(`four weeks: ${Math.round(kB)} kB of state, ${times[0].size} kB in ${times[0].place}, ${times.map(({ ms }) => ms).join(' ')} ms`);
  await shot('weeks');
  expect(kB > 700 && times[0].size < 400, 'four weeks stay under 400 kB');
  expect(middle < 50, `and are written in under 50 ms (${middle})`);
};
