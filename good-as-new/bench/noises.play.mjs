/** Breaks a tappet, wakes the sound with a real click, and walks the rod over the engine. */
export const options = { page: 'bench/noises.html', size: '1440x900' };

export default async ({ click, drag, moveTo, key, step, real, state, expect, shot }) => {
  await click([130, 130]);
  await step(0.5);
  await click([500, 245]);
  await real(3);
  let now = await state();
  expect(now.fault === 'tappet_loose' && now.rpm > 700, 'a car with a loose tappet is running');
  expect(now.rod === 'alternator', 'the rod stands where it was pressed');
  expect(now.sound === 'running', 'the first click wakes the sound');
  await shot('alternator');
  await drag([[500, 245], [760, 290], [660, 130]], 1);
  await real(4);
  expect((await state()).rod === 'rocker', 'the rod slides from part to part');
  await shot('rocker');
  await click([1250, 80]);
  await moveTo([720, 380], 0.3);
  now = await state();
  expect(now.rod === null, 'a press beside the engine lifts it');
  await click([130, 183]);
  await click([1150, 706]);
  await click([1120, 813]);
  await key('Space', 0.6);
  await step(1.5);
  await shot('warm');
};
