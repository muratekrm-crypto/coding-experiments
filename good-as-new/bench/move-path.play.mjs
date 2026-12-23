/**
 * Ways of the camera, as strips and in numbers.
 *   node tools/play.mjs bench/move-path.play.mjs
 * From beside the door the way to the engine leads round the corner of the open bonnet. Then the same
 * walk and lean at 30, 60 and 144 frames a second, with real keys, which has to end at the same place.
 */
export const options = { page: 'bench/move.html', size: '960x540' };

export default async ({ key, press, release, step, state, expect, strip, gan, reload, page, log }) => {
  const FRAME = 1 / 60;
  /** Leans in once and writes down every frame. */
  const ride = async (seconds) => {
    const eyes = [];
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      await step(FRAME);
      eyes.push(await state());
    }
    const speeds = eyes.slice(1).map(({ eye }, i) => Math.hypot(...eye.map((value, k) => value - eyes[i].eye[k])) / FRAME);
    const jerks = speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]));
    return { near: Math.min(...eyes.map(({ clear }) => clear)), fast: Math.max(...speeds), jerk: Math.max(...jerks), eyes };
  };
  // Beside the left door, looking at the engine over the wing.
  const stand = async () => {
    await reload();
    await gan('send', { stand: { x: -1.22, z: -0.5, yaw: -0.94, pitch: -0.45 } });
    await step(0.1);
  };

  await stand();
  await key('KeyF', FRAME);
  await strip('round-the-bonnet', 12, 1 / 20);
  expect((await state()).dock === 'bay_front', `in at the front, not ${(await state()).dock}`);

  await stand();
  await press('KeyF');
  await release('KeyF');
  const there = await ride(1);
  const arc = there.eyes.filter((_, i) => i % 6 === 0).map(({ eye }) => eye.map((value) => value.toFixed(2)).join(' ')).join('  |  ');
  log(`round the bonnet: nearest ${there.near.toFixed(3)} m, fastest ${there.fast.toFixed(2)} m/s, biggest change ${there.jerk.toFixed(2)} m/s in a frame`);
  log(arc);
  expect(there.near > 0.12 && there.jerk < 1, 'clear of everything, without a jerk');

  const ends = [];
  for (const rate of [30, 60, 144]) {
    await reload();
    /** Without the helpers, which live in frames of 1/60 s. */
    const live = (seconds) => gan('step', 1 / rate, Math.round(seconds * rate));
    const { mouse, keyboard } = page;
    await keyboard.down('KeyW');
    await live(0.5);
    await keyboard.down('KeyD');
    await keyboard.down('ArrowRight');
    await live(0.5);
    await keyboard.up('ArrowRight');
    await keyboard.up('KeyD');
    await keyboard.up('KeyW');
    await keyboard.down('ArrowLeft');
    await live(0.5);
    await keyboard.up('ArrowLeft');
    await live(0.5);
    const { at } = await state();
    await keyboard.press('KeyF');
    await mouse.move(860, 300);
    await live(1);
    const { eye, dock, yaw } = await state();
    ends.push({ rate, at, eye, dock, yaw });
    log(`${rate} frames a second: feet ${at.map((value) => value.toFixed(4))}, eye ${eye.map((value) => value.toFixed(4))}, ${dock}`);
  }
  for (const { at, eye, yaw, dock } of ends) {
    const [first] = ends;
    expect(dock === 'bay_front', `leaning in at the front, not ${dock}`);
    expect(Math.hypot(at[0] - first.at[0], at[1] - first.at[1]) < 0.01, 'the feet end within a centimetre');
    expect(Math.hypot(...eye.map((value, k) => value - first.eye[k])) < 0.01 && Math.abs(yaw - first.yaw) < 0.002, 'and so do the eyes');
  }
};
