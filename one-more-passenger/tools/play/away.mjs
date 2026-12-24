// Nobody there: with a cord of their own the conductors drive on, and stop doing so when the mouse moves; and after some hours with the page closed
// they have a sack, once.
import { expect, reload } from './lib.mjs';

export default async (page, h) => {
  await h.do('reach', 420, 2);
  const cord = (await h.state()).game.parts.cord;
  if (!cord) await h.do('part', 'cord', 1);
  await h.until("(s) => s.game.phase === 'board'", { max: 20000 });
  await h.mouse.move(900, 500);
  await h.step(200);
  let s = await h.state();
  const { trips } = s.game;
  // Ninety seconds of nothing.
  await h.until(`(s) => s.game.trips > ${trips}`, { max: 90000, every: 100 });
  await h.step(500);
  await h.shot('t39/play/away-relief.jpg');
  await h.until(`(s) => s.game.trips > ${trips + 1}`, { max: 90000, every: 100 });
  // Somebody comes back and only moves the mouse.
  await h.until("(s) => s.game.phase === 'board'", { max: 20000 });
  s = await h.state();
  for (let i = 0; i < 9; i++) {
    await h.mouse.move(900 + 40 * (i % 2), 420);
    await h.step(10000);
  }
  expect((await h.state()).game.trips === s.game.trips, 'whoever is there pulls the cord themselves');

  const away = async (seconds) => {
    const { money } = (await h.state()).game;
    await h.eval((ms) => {
      for (const [who, what] of [[window, 'pagehide'], [document, 'visibilitychange']]) who.addEventListener(what, () => localStorage.setItem('omp.left', String(Date.now() - ms)));
    }, seconds * 1000);
    await reload(page, h);
    await h.step(1500);
    return (await h.state()).game.money - money;
  };
  expect(await away(60) === 0, 'nothing for a minute');
  const sack = await away(3 * 3600);
  await h.shot('t39/play/away-sack.jpg');
  expect(sack > 0, `a sack for three hours: ${sack}`);
  expect(await h.eval(() => localStorage.getItem('omp.left')) === null, 'once');
  console.log(`on their own: fine; three hours bring ${sack}`);
};
