// The game is kept: the page is loaded again in every phase of a trip, even while the button is held; a broken save, a browser that keeps
// nothing, and a page that hands its state to the next one.
import { openGame } from '../shot.mjs';
import { expect, pull, reload, sameBus, shove } from './lib.mjs';

const PHASES = {
  'before the door': "(s) => s.game.phase === 'board' && s.game.since > 0.4",
  'under the hand': "(s) => s.game.hand && s.game.hand.held > 0.1",
  'in the scream': '(s) => s.game.scream !== null || s.game.phase === "burst"',
  pulling: "(s) => s.game.phase === 'pull' && s.game.since > 0.1",
  riding: "(s) => s.game.phase === 'ride' && s.game.since > 1",
  arriving: "(s) => s.game.phase === 'arrive' && s.game.since > 0.4",
  bursting: "(s) => s.game.phase === 'burst' && s.game.since > 0.5",
  mending: "(s) => s.game.phase === 'recover' && s.game.since > 0.3",
};

/** What must come back. Whoever was under the hand when the page went away has been let go, and is in. */
const bones = ({ game: g }, held) => ({ money: g.money, parts: g.parts, trips: g.trips, bursts: g.bursts, room: Math.round(g.room * 100), ...(!held && { best: g.best, perfect: g.perfect }) });

export default async (page, h) => {
  await h.do('reach', 34, 5);
  const { parts } = (await h.state()).game;
  for (const id of ['roof-rack', 'running-board', 'second-hand', 'hatch']) if (!parts[id]) await h.do('part', id, 1);
  for (const [name, test] of Object.entries(PHASES)) {
    await h.until("(s) => s.game.phase === 'board' && s.game.next < 0.02", { max: 12000 });
    if (name === 'under the hand') await h.key.down('Space');
    else if (['pulling', 'riding', 'arriving'].includes(name)) {
      await shove(h, { by: 'key' });
      await h.key.press('Enter', 60);
    } else if (['in the scream', 'bursting', 'mending'].includes(name)) {
      for (let i = 0; i < 60; i++) {
        const s = await h.state();
        if (s.game.scream !== null || s.game.phase !== 'board') break;
        await h.key.press('Space', 110);
        await h.step(160);
      }
    }
    await h.until(test, { max: 9000, every: 8 });
    const before = await h.state();
    await reload(page, h);
    await h.key.up('Space');
    const after = await h.state();
    const [was, is] = [before, after].map((s) => JSON.stringify(bones(s, name === 'under the hand')));
    expect(was === is || name === 'in the scream', `the same bus after loading ${name}: ${was} / ${is}`);
    sameBus(after, `after loading ${name}`);
    expect(!after.lessons.title, 'no title for somebody who has played');
    if (name === 'riding') await h.shot('t17/play/keep-riding.jpg');
    // And it goes on: a scream too, to its end.
    await h.until("(s) => s.game.phase === 'board' && s.game.scream === null && s.game.next < 0.02 && s.game.queue > 0", { max: 12000 });
    const s = await shove(h, { by: 'key' });
    const shoves = (g) => g.perfect + g.good + g.dull;
    expect(shoves(s.game) > shoves(after.game) || s.game.phase !== 'board', `one can go on after loading ${name}`);
    sameBus(s, `a shove after loading ${name}`);
    console.log(`${name.padEnd(16)} ${before.game.phase} -> ${after.game.phase}, ${before.game.people} -> ${after.game.people} aboard${after.game.scream === null ? '' : `, still screaming; then ${s.game.bursts - after.game.bursts} burst`}`);
  }

  // Nobody can read this. There is a new bus, and the old paper is kept.
  for (const paper of ['', 'nonsense', '{"v":1}', '{"format":"omp","v":999,"state":{}}', 'cut']) {
    await h.eval((p) => {
      const old = localStorage.getItem('omp.save');
      const text = p === 'cut' ? old.slice(0, old.length / 2) : p;
      // Leaving the page writes the save; only what is put there afterwards counts.
      for (const [who, what] of [[window, 'pagehide'], [document, 'visibilitychange']]) who.addEventListener(what, () => localStorage.setItem('omp.save', text));
    }, paper);
    await reload(page, h);
    const s = await h.state();
    expect(s.game.trips === 0 && s.game.best < 12, `a new bus after a save like '${paper}'`);
    sameBus(s, 'with a broken save');
    if (paper) expect((await h.eval(() => localStorage.getItem('omp.save.before'))) !== null, 'the broken save is kept');
    if (paper === 'nonsense') {
      await h.step(1700);
      await h.shot('t17/play/keep-broken.jpg');
    }
  }

  // A browser that keeps nothing.
  const strict = await openGame({ browser: h.browser, sandbox: true, csp: true });
  try {
    await strict.do('reach', 16, 3);
    await shove(strict); // (By mouse: keys reach a frame only after a click in it.)
    await pull(strict);
    await strict.until("(s) => s.game.phase === 'arrive'", { max: 9000 });
    await strict.until("(s) => s.game.phase === 'board' && s.game.since > 1.4", { max: 9000 });
    await strict.shot('t17/play/keep-nothing.jpg');
    expect((await strict.state()).lessons.homeless, 'the game knows that nothing is kept');
    sameBus(await strict.state(), 'without a drawer');
    strict.check();
  } finally {
    await strict.close();
  }

  // The browser has crashed while somebody was being pressed in: nothing but the last save is left, and no button is down. They stand in line again, and the hand works.
  await h.until("(s) => s.game.phase === 'board' && s.game.next <= 0.02 && !s.game.hand", { max: 60000, every: 16 });
  await h.key.down('Space');
  await h.until('(s) => s.game.hand && s.game.hand.held > 0.1', { max: 9000, every: 16 });
  const pressed = await h.do('save');
  await h.key.up('Space');
  expect((await h.do('load', pressed)) === null && !(await h.state()).game.hand, 'nobody is held by a hand that is not there');
  await h.key.down('Space');
  await h.step(300);
  expect((await h.state()).game.hand, 'and the next press takes hold');
  await h.key.up('Space');
  await h.step(600);
  // The page is published again while somebody plays: the old one hands its state to the new one.
  const text = await h.do('save');
  await page.addInitScript((save) => {
    window.claude = { hot: { ready: (start) => start({ save }), snapshot: (take) => void (window.__take = take) } };
  }, text);
  await h.do('reach', 21, 8);
  await h.eval(() => localStorage.clear());
  await reload(page, h);
  const s = await h.state();
  const handed = await h.eval(() => window.__take());
  expect(s.game.trips === 0 && typeof handed.save === 'string' && handed.save.length > 100, 'the state is handed over, both ways');
  console.log('broken saves, no drawer and a hand-over: fine');
};
