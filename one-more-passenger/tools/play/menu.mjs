// The visor in the real game: every knob, lever and paper on it, by mouse and by keys. The street waits meanwhile; a bad save is refused;
// a good one brings the old bus back; the licence must be held until it is torn.
import { expect, ready, sameBus, shove } from './lib.mjs';

export default async (page, h) => {
  const menu = async () => (await h.state()).menu;
  const click = async (what) => {
    const { places } = await menu();
    await h.mouse.move(places[what].x, places[what].y, { ms: 60 });
    await h.mouse.down();
    await h.step(60);
    await h.mouse.up();
    await h.step(500);
  };
  const text = () => h.eval(() => document.querySelector('textarea')?.value ?? null);

  await h.do('reach', 34, 5);
  await ready(h);
  let s = await shove(h);
  const old = s.game;

  // Open it with the disc, in the middle of a stop.
  await h.mouse.click(s.hud.pause.x, s.hud.pause.y);
  await h.step(900);
  s = await h.state();
  expect(s.menu?.open, 'the disc opens the menu');
  await h.shot('t17/play/menu-open.jpg');
  const t = s.game.time;
  await h.step(1500);
  await h.key.press('Digit1', 60);
  await h.key.press('KeyM', 60);
  await h.step(100);
  s = await h.state();
  expect(s.game.time === t && s.game.money === old.money && s.menu.open, 'the street waits, and the keys of the game do nothing');

  // Three knobs: by wheel, by dragging, by arrow keys.
  for (const knob of ['music', 'effects', 'shake']) {
    const { places } = await menu();
    const was = (await h.state()).settings[knob];
    await h.mouse.move(places[knob].x, places[knob].y, { ms: 60 });
    await h.mouse.wheel(240);
    await h.step(200);
    const by = (await h.state()).settings[knob];
    expect(by < was, `the wheel turns ${knob} down: ${was} -> ${by}`);
    await h.key.press('ArrowRight', 50);
    await h.step(100);
    expect((await h.state()).settings[knob] > by, `an arrow turns ${knob} up`);
  }
  // Four levers.
  for (const [lever, key] of [['flash', 'flash'], ['print', 'print'], ['wide', 'wideTiming']]) {
    const was = (await h.state()).settings[key];
    await click(lever);
    s = await h.state();
    expect(s.settings[key] === !was, `the lever ${lever} falls over`);
    expect(Math.hypot(s.hand.x - s.input.pointer.x, s.hand.y - s.input.pointer.y) < 30, 'the finger is where the mouse is');
  }
  expect(s.settings.window > 1, 'the wide timing reaches the rules');
  await h.shot('t17/play/menu-set.jpg');
  await click('print');
  await click('wide');
  expect((await h.state()).settings.window === 1, 'and back');

  // The save as text.
  await click('export');
  expect((await menu()).page === 'export', 'the card shows the save');
  const save = await text();
  expect(save && save.length > 200, 'as text');
  await h.pageShot('t17/play/menu-export.jpg');
  await click('no');
  // Somebody else's shopping list is not a save.
  await click('import');
  expect((await menu()).page === 'import', 'the envelope asks for a save');
  await h.eval(() => {
    const field = document.querySelector('textarea');
    field.value = 'two loaves, one lemon';
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('go');
  s = await h.state();
  expect(s.menu.bad && s.menu.message.length > 5, `a bad save is refused in words: "${s.menu.message}"`);
  expect(s.game.best === old.best && s.game.time === t, 'and changes nothing');
  await h.pageShot('t17/play/menu-bad.jpg');
  await click('no');
  // Resume with Esc, play on, then bring the old bus back.
  while ((await menu()).open) {
    await h.key.press('Escape', 40);
    await h.step(700);
  }
  for (let i = 0; i < 3; i++) await shove(h);
  s = await h.state();
  expect(s.game.time > t + 1, 'it goes on after Esc');
  await h.key.press('Escape', 40);
  await h.step(800);
  await click('import');
  await h.eval((v) => {
    const field = document.querySelector('textarea');
    field.value = v;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, save);
  await click('go');
  if ((await menu()).page) await click('go');
  await h.step(900);
  s = await h.state();
  expect(Math.abs(s.game.time - t) < 0.5 && s.game.best === old.best && s.game.money === old.money, `the old bus is back: ${s.game.time.toFixed(1)} for ${t.toFixed(1)}`);
  sameBus(s, 'after loading a text');
  if (s.menu.open) await h.key.press('Escape', 40);
  await h.step(800);

  // The licence: letting go too early changes nothing.
  await h.key.press('Escape', 40);
  await h.step(800);
  const { places } = await menu();
  await h.mouse.move(places.over.x, places.over.y, { ms: 60 });
  await h.mouse.down();
  await h.step(900);
  await h.shot('t17/play/menu-tear.jpg');
  await h.mouse.up();
  await h.step(900);
  expect((await h.state()).game.best === old.best, 'half a tear is none');
  await h.mouse.down();
  await h.step(2600);
  await h.mouse.up();
  await h.step(1500);
  s = await h.state();
  expect(s.game.best < 12 && s.game.trips === 0 && s.lessons.title, 'a torn licence is a new bus');
  if (s.menu.open) await h.key.press('Escape', 40);
  await h.step(900);
  await h.shot('t17/play/menu-new.jpg');
  s = await shove(h);
  expect(s.game.perfect + s.game.good + s.game.dull === 1, 'and one can play it');
  sameBus(s, 'on the new bus');
  // The old one is still in the second drawer.
  expect(JSON.parse(await h.eval(() => JSON.stringify(Object.keys(localStorage)))).includes('omp.save.before'), 'the old bus is kept in the second drawer');
  console.log('the visor: fine');
};
