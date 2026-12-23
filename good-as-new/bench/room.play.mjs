/**
 * Changes everything that can change while the renderer runs and looks for leaks.
 *   node tools/play.mjs bench/room.play.mjs
 */
export const options = { page: 'bench/room.html', size: '960x540' };

const LIGHTS = ['morning', 'noon', 'rain', 'evening', 'lamp'];

export default async ({ gan, run, page, step, expect, log, key, state }) => {
  const count = async () => {
    await step(0.05);
    const { calls, tris, textures, texMB, bufferMB } = await gan('look');
    return JSON.stringify({ calls, tris, textures, texMB, bufferMB, materials: (await state()).materials });
  };
  const rest = async () => {
    await gan('light', 'noon');
    return count();
  };
  await gan('cam', 'wide');
  // The first round makes what is only needed now and then, such as a second kind of finish.
  for (const light of LIGHTS) await gan('light', light);
  const before = await rest();
  log(`at rest   ${before}`);

  for (const light of [...LIGHTS, ...LIGHTS]) await gan('light', light);
  expect(await rest() === before, 'ten changes of light leave nothing behind');

  for (const level of ['medium', 'low', 'high', 'low', 'medium', 'high']) {
    await gan('quality', level);
    await run('await gan.ready');
    log(`${level.padEnd(9)} ${await count()}`);
  }
  const after = await rest();
  expect(after === before, `six changes of quality leave nothing behind: ${after}`);

  for (const [width, height] of [[1280, 720], [640, 900], [333, 217], [960, 540]]) {
    await page.setViewportSize({ width, height });
    log(`${width}×${height}`.padEnd(10) + await count());
  }
  const sized = await rest();
  expect(sized === before, `four sizes of the window leave nothing behind: ${sized}`);

  for (const cam of ['close', 'bench', 'close', 'wide']) {
    await gan('cam', cam);
    await count();
  }
  const leant = await rest();
  expect(leant === before, `leaning in and out leaves nothing behind: ${leant}`);

  for (const look of ['ink', 'plain', 'ink', 'plain']) {
    await gan('send', { look });
    await run('await gan.ready');
    log(`${look.padEnd(9)} ${await count()}`);
  }
  const looked = await rest();
  expect(looked === before, `four changes of look leave nothing behind: ${looked}`);

  await key('Digit1');
  await step(3);
  expect((await state()).light === 'morning', 'the keys change the light');
};
