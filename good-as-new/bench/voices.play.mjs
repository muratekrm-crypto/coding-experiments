/**
 * Talks to people, lets them do noises, and plays the mouth by hand until somebody says what it was.
 *   node tools/play.mjs bench/voices.play.mjs
 */
export const options = { page: 'bench/voices.html', size: '1280x1000', timeout: 90 };

export default async ({ page, click, moveTo, press, release, step, state, expect, shot }) => {
  /** The middle of an element, or a place on it. */
  const at = async (what, x = 0.5, y = 0.5) => {
    const box = await page.locator(what).boundingBox();
    return [box.x + box.width * x, box.y + box.height * (1 - y)];
  };
  const text = (what) => page.locator(what).textContent();

  await click(await at('#people label:nth-child(11)'));
  // Sound begins with the first click, and that takes real time.
  await page.waitForFunction(() => window.__gan.state().sound !== 'locked');
  await step(1);
  expect((await state()).who === 'bayram', 'Bayram is there');
  await click(await at('#lines button:nth-child(1)'));
  await step(0.9);
  expect((await state()).talking, 'he talks');
  expect(/\p{L}{3}/u.test(await text('#words')), 'and what he says is written down');
  await shot('talks');

  await click(await at('#people label:nth-child(20)'));
  await step(1.5);
  await click(await at('#noises button:nth-child(3)'));
  await step(0.75);
  const { moment } = await state();
  expect(moment.pitch > 8, `Zeki is in his falsetto, ${moment.pitch.toFixed(1)} semitones up`);
  await shot('squeals');
  await step(4);

  // The car first, for each of the twelve: it is heard, it stops, and then somebody does it.
  await click(await at('#real'));
  for (let i = 1; i <= 12; i++) {
    await click(await at(`#noises button:nth-child(${i})`));
    await step(1.4);
    const name = await text(`#noises button:nth-child(${i}) small`);
    const before = await state();
    expect(before.car && !before.talking, `${name}: the car first, ${before.car?.rhythm}, ${before.car?.rate.toFixed(1)} a second`);
    await step(1.6);
    if (i === 5) await shot('after-the-car');
    const after = await state();
    expect(!after.car && after.talking, `${name}: and then Zeki`);
  }
  await step(4);
  await click(await at('#real'));

  // The mouth: up and back down, slowly, then shaking.
  await moveTo(await at('#pad', 0.28, 0.2));
  await press('left');
  await moveTo(await at('#pad', 0.36, 0.9), 0.7);
  expect((await state()).moment.loud === 0, 'he listens');
  await shot('mouth');
  await moveTo(await at('#pad', 0.8, 0.4), 0.6);
  for (let i = 0; i < 6; i++) await moveTo(await at('#pad', i % 2 ? 0.8 : 0.5, 0.35), 0.09);
  await shot('shaken');
  const { air } = await state();
  expect(air > 0.4 && air < 0.85, `two seconds of breath are gone, ${air.toFixed(2)} left`);
  await release('left');
  await step(1);

  await moveTo(await at('#pad', 0.5, 0.75), 0.2);
  for (let i = 0; i < 8; i++) {
    await press('left');
    await step(0.05);
    await release('left');
    await step(0.2);
  }
  await step(0.8);
  expect(/tick/i.test((await state()).heard), `eight taps are a tick: ${(await state()).heard}`);
  await step(0.8);
  expect((await state()).talking, 'and he does it back');
  await shot('answers');
};
