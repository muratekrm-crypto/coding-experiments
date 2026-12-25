/**
 * Clicks every button of the listening room with a real mouse and measures what leaves for the
 * loudspeakers, then marks some sounds, reloads, and copies the notes. About ten minutes.
 *   node tools/play.mjs tools/plays/listen.play.mjs --out shots/listen
 *   node tools/play.mjs tools/plays/listen.play.mjs --query only=engine      one shelf
 * With `--dist dist` the finished build is taken.
 */
export const options = { page: 'listen.html', size: '1280x800', timeout: 90, sound: true, draws: false };

/** dB of the loudest twentieth of a second. Below it nobody would notice that something played. */
const HEARD = -50;
/** Seconds a sound may take to say something: a starter has to be turned, a sparrow has to feel like it. */
const PATIENCE = 14;
/** The street sleeps at night, and a dog barks when it likes. */
const AT_NIGHT = 60;

export default async ({ page, real, state, expect, shot, reload, log = console.log }) => {
  const only = new URLSearchParams(await page.evaluate(() => location.search)).get('only');
  const click = async (what) => {
    await what.scrollIntoViewIfNeeded();
    await what.click();
  };
  /** Listens until something was loud enough, and then a little longer for the peak. */
  const listen = async (patience = PATIENCE) => {
    await page.evaluate(() => {
      const seen = window.__seen = { level: -Infinity, since: performance.now(), at: null };
      clearInterval(window.__ear);
      window.__ear = setInterval(() => {
        const { level, plays } = window.__gan.state();
        if (plays) seen.level = Math.max(seen.level, level);
        if (seen.at === null && level > -50) seen.at = (performance.now() - seen.since) / 1000;
      }, 20);
    });
    let seen;
    for (let waited = 0; waited < patience; waited += 0.4) {
      await real(0.4);
      seen = await page.evaluate(() => window.__seen);
      if (seen.level > HEARD) break;
    }
    await real(0.5);
    seen = await page.evaluate(() => window.__seen);
    return { ...seen, peak: (await state()).peak };
  };

  await page.evaluate(() => localStorage.clear());
  await reload();
  const lines = [];
  const quiet = [];
  let presses = 0;
  let loudest = 0;
  const judge = (what, { level, peak, at }) => {
    presses++;
    loudest = Math.max(loudest, peak);
    lines.push(`${what.padEnd(34)} ${level.toFixed(1).padStart(6)} dB  peak ${peak.toFixed(2)}  after ${at?.toFixed(1) ?? '-'} s`);
    if (!(level > HEARD)) quiet.push(what);
  };

  const tapes = await page.evaluate((shelf) => [...document.querySelectorAll('[data-tape]')]
    .filter((one) => shelf === null || one.closest('.shelf').dataset.shelf === shelf).map((one) => one.dataset.tape), only);
  for (const id of tapes) {
    await click(page.locator(`[data-tape=${id}]`));
    if (presses === 0) await page.waitForFunction(() => ['running', 'none'].includes(window.__gan.state().sound));
    judge(id, await listen());
    for (const group of ['.version', '.side', '.stand']) {
      const all = page.locator(group);
      for (let k = 0; k < await all.count(); k++) {
        const it = all.nth(k);
        if (await it.getAttribute('aria-pressed') === 'true') continue;
        const name = await it.textContent();
        await click(it);
        judge(`${id} · ${name}`, await listen(id === 'night' ? AT_NIGHT : PATIENCE));
      }
    }
  }
  log(lines.join('\n'));
  expect(quiet.length === 0, `${presses} presses of a real mouse, and each can be heard${quiet.length ? `, except ${quiet.join(', ')}` : ''}`);
  expect(loudest < 1, `nothing clips: the loudest sample is ${loudest.toFixed(3)}`);
  if (only === null) {
    const { heard, text } = await state();
    const all = Number(/\/(\d+)/.exec(text)[1]);
    expect(heard === all, `${heard} of ${all} versions have been heard`);
  }

  // One wrong, one nearly, one right, and a line. They are still there tomorrow.
  await click(page.locator('[data-tape=belt_slack]'));
  await click(page.locator('.version[data-choice=clear]'));
  await click(page.locator('.stamp.wrong'));
  await page.locator('.line').fill('ince');
  await click(page.locator('[data-tape=idle]'));
  await click(page.locator('.stamp.nearly'));
  await click(page.locator('[data-tape=ratchet]'));
  await click(page.locator('.stamp.right'));
  await reload();
  const { text, marked } = await state();
  expect(marked === 3 && /belt_slack\/clear\]: ince/.test(text) && text.indexOf('belt_slack') < text.indexOf('[idle]') && text.indexOf('[idle]') < text.indexOf('[ratchet]'),
    'the notes survive a reload, the worst first');
  await click(page.locator('.language'));
  expect((await state()).text !== text, 'they speak the language of the page');

  // A place that allows no copying.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refused')) } });
    document.execCommand = () => false;
  });
  await click(page.locator('.copy'));
  await real(0.2);
  const selected = await page.evaluate(() => {
    const field = document.querySelector('.sheet textarea');
    return document.activeElement === field && field.value.slice(field.selectionStart, field.selectionEnd);
  });
  expect(selected === (await state()).text, 'where copying is refused, the whole text lies there selected');
  await shot('refused');
};
