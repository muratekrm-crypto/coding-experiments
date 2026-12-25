/**
 * What one finds things out with, in the shop: an alternator whose bearing growls. Paper flies where it growls, a
 * rod on it hears it, tea trembles beside one's hand, and bottles stand where they are in nobody's way. The engine
 * is woken by a command.
 *
 *     node tools/play.mjs tools/plays/shop/senses.mjs --dist dist --timeout 1500 --out seen/senses
 */
import { begin } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop&visit=alt_bearing&up', size: '1280x720', timeout: 900 };

export default async (play) => {
  const { gan, state, step, press, release, moveTo, click, key, shot, strip, expect, log } = play;
  const leansAt = async (dock) => {
    for (let t = 0; t < 5 && (await state()).dock !== dock; t += 0.2) await step(0.2);
    expect((await state()).dock === dock, `one leans in at ${dock}`);
    await step(0.8);
  };
  await begin(play);
  await click('engine');
  await leansAt('bay_front');
  const car = (await state()).cars[0].id;
  await gan('send', { command: { type: 'car.wish', car, by: 'you', wish: 'idle' } });
  await step(2.5);
  await strip('paper', 6, 0.1);
  const heard = String(await gan('text'));
  log(heard);
  expect(/growl/.test(heard), 'it growls for whoever only reads');
  await click('rod');
  await step(0.6);
  await moveTo('rod:alternator', 0.5);
  await press();
  await step(1.6);
  await strip('rod', 3, 0.1);
  await release();
  await step(0.8);
  await click('rod');
  await step(0.8);
  expect((await state()).hands.tool === null, 'the rod is back on its cloth');
  await key('ArrowLeft');
  await leansAt('bay_right');
  await shot('right');
  await key('ArrowRight');
  await leansAt('bay_front');
  await key('ArrowRight');
  await leansAt('bay_left');
  await shot('left');
};
