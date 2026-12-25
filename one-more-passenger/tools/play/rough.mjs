// Rough treatment: the window changes its size in the middle of a shove, the focus goes away while the button is down, the mouse lets go
// outside, two hands at once, the tab is hidden during the ride. Nobody gets stuck, the next press counts, and the picture still fits.
import { expect, pull, ready, sameBus, shove } from './lib.mjs';

const SIZES = [[1280, 720], [2560, 1080], [600, 900], [1920, 1080]];

export default async (page, h) => {
  const shoves = (s) => s.game.perfect + s.game.good + s.game.dull;
  await h.do('reach', 34, 5);

  // Every new size comes while somebody is being pressed in.
  for (const [w, hh] of SIZES) {
    let s = await ready(h);
    const before = shoves(s);
    await h.mouse.move(s.scene.door.x, s.scene.door.y);
    await h.mouse.down();
    await h.until('(s) => s.game.hand && s.game.hand.held > 0.08', { max: 3000, every: 8 });
    await page.setViewportSize({ width: w, height: hh });
    await h.eval(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await h.step(150);
    s = await h.state();
    expect(s.game.hand !== null, `the hand keeps hold while the window becomes ${w} x ${hh}`);
    await h.shot(`t17/play/rough-${w}x${hh}-hold.jpg`);
    await h.mouse.up();
    await h.step(400);
    s = await h.state();
    expect(shoves(s) === before + 1, `letting go at ${w} x ${hh} is a shove: ${before} -> ${shoves(s)}`);
    sameBus(s, `at ${w} x ${hh}`);
    // Everything one needs is in the picture, and where it seems to be.
    const { visible: v } = s.view;
    for (const [what, p] of Object.entries({ cord: s.hud.cord, purse: s.hud.purse, pause: s.hud.pause, door: s.scene.door, tag: s.hud.tags[0], 'last tag': s.hud.tags[3] })) {
      expect(p.x > v.x && p.x < v.x + v.width && p.y > v.y && p.y < v.y + v.height, `the ${what} is in the picture at ${w} x ${hh}: ${JSON.stringify(p)}`);
    }
    await shove(h);
    await pull(h);
    await h.until("(s) => s.game.phase === 'ride' && s.game.since > 0.7", { max: 4000 });
    await h.shot(`t17/play/rough-${w}x${hh}-ride.jpg`);
    sameBus(await h.state(), `riding at ${w} x ${hh}`);
    await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
  }

  // The focus goes away while the button, or the key, is down.
  for (const [how, press, rest] of [['button', () => h.mouse.down(), () => h.mouse.up()], ['key', () => h.key.down('Space'), () => h.key.up('Space')]]) {
    let s = await ready(h);
    const before = shoves(s);
    await h.mouse.move(s.scene.door.x, s.scene.door.y);
    await press();
    await h.until('(s) => s.game.hand && s.game.hand.held > 0.2', { max: 3000, every: 8 });
    await h.eval(() => void window.dispatchEvent(new Event('blur')));
    await h.step(300);
    s = await h.state();
    expect(s.game.hand === null && !s.hand.down, `the ${how} has been let go when the focus went away`);
    expect(shoves(s) === before, 'and that was no shove: they stand in the line again');
    await rest();
    s = await shove(h, { by: how === 'key' ? 'key' : 'mouse' });
    expect(shoves(s) === before + 1 || s.game.phase !== 'board', `the next press with the ${how} counts`);
    sameBus(s, `after the focus went away from the ${how}`);
  }

  // Let go outside of the window: `up` arrives there too, because the pointer is captured.
  let s = await ready(h);
  let before = shoves(s);
  await h.mouse.move(s.scene.door.x, s.scene.door.y);
  await h.mouse.down();
  await h.until('(s) => s.game.hand && s.game.hand.held > 0.1', { max: 3000, every: 8 });
  await page.mouse.move(-40, 300);
  await h.step(200);
  await page.mouse.up();
  await h.step(500);
  s = await h.state();
  expect(s.game.hand === null && !s.hand.down, 'nobody stays in the hand after letting go outside');
  sameBus(s, 'after letting go outside');

  // Space and mouse at once, the other button, and a second press during the first: one hand, one shove at a time.
  s = await ready(h);
  before = shoves(s);
  await h.mouse.move(s.scene.door.x, s.scene.door.y);
  await h.mouse.down();
  await h.step(60);
  await h.key.down('Space');
  await h.mouse.down('right');
  await h.step(120);
  await h.mouse.up('right');
  await h.key.up('Space');
  await h.step(60);
  await h.mouse.up();
  await h.step(500);
  s = await h.state();
  expect(shoves(s) <= before + 1, `one shove, whatever is pressed besides: ${before} -> ${shoves(s)}`);
  expect(s.game.hand === null && !s.hand.down, 'the hand is free after all of that');
  s = await shove(h);
  expect(shoves(s) > before, 'and works');

  // The tab is hidden during the ride, in real time: the bus waits, and nothing is caught up afterwards.
  await pull(h);
  await h.until("(s) => s.game.phase === 'ride' && s.game.since > 0.4", { max: 4000 });
  await h.eval(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.__omp.manual(false);
  });
  const t0 = (await h.state()).game.time;
  await page.waitForTimeout(700);
  const t1 = (await h.state()).game.time;
  expect(t1 === t0, `time stands still in a hidden tab: ${t0} -> ${t1}`);
  await h.eval(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const back = performance.now();
  // Without a graphics card a real frame may take a second.
  await page.waitForFunction((t) => window.__omp.state().game.time > t, t1, { timeout: 20000, polling: 30 });
  await h.eval(() => window.__omp.manual(true));
  const t2 = (await h.state()).game.time;
  expect(t2 - t1 <= (performance.now() - back) / 1000, `and goes on where it stood: ${t1.toFixed(2)} -> ${t2.toFixed(2)}`);
  await ready(h, 9000);
  sameBus(await h.state(), 'after the tab was away');
  console.log(`rough treatment: fine; ${s.game.trips} trips, ${s.game.bursts} bursts`);
};
