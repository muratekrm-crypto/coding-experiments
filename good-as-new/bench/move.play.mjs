/**
 * Walks round the car and into the pit, leans in at all four docks and does every gesture.
 *   node tools/play.mjs bench/move.play.mjs                (pointer lock refused)
 *   node tools/play.mjs bench/move.play.mjs --lock grant
 *   node tools/play.mjs bench/move.play.mjs --lock grant --query lose=1   (Escape in the middle of things)
 * It prints the whole path as one number, which has to be the same after every run.
 */
export const options = { page: 'bench/move.html', size: '960x540' };

const TAU = Math.PI * 2;
const PIXEL = 0.0022; // Radians, as in player.ts.

export default async (play) => {
  const { options: { lock, query }, moveTo, moveBy, click, press, release, key, drag, step, state, expect, shot, strip, loseLock, gan, log } = play;
  const losing = /\blose\b/.test(query);
  let path = 0;
  let nearest = Infinity;
  /** Lets time pass in small pieces and keeps an eye on where the eye goes. */
  const live = async (seconds) => {
    for (let left = Math.round(seconds * 20); left > 0; left--) {
      await step(0.05);
      const { eye, clear, yaw } = await state();
      nearest = Math.min(nearest, clear);
      for (const value of [...eye, yaw]) path = (path * 31 + Math.round(value * 1e6)) % 2147483647;
    }
  };
  const held = async () => (await state()).lock === 'held';

  /** Turns the head with the mouse: just moving it with the lock, dragging without. */
  const face = async (yaw, pitch = 0) => {
    const now = await state();
    const by = yaw - now.yaw - TAU * Math.round((yaw - now.yaw) / TAU);
    let [x, y] = [-by / PIXEL, -(pitch - now.pitch) / PIXEL];
    while (Math.hypot(x, y) > 0.5) {
      const part = Math.min(1, 380 / Math.abs(x), 200 / Math.abs(y));
      const [dx, dy] = [x * part, y * part];
      if (await held()) await moveBy(dx, dy, 0.25);
      else {
        // Not on the edge, which would turn by itself, and not on something one can click.
        await moveTo([480 - dx / 2, 270 - dy / 2], 0.1);
        await press();
        await moveBy(dx, dy, 0.25);
        await release();
      }
      [x, y] = [x - dx, y - dy];
    }
  };
  const walkTo = async (x, z, pitch = 0) => {
    const { at } = await state();
    const [dx, dz] = [x - at[0], z - at[1]];
    await face(Math.atan2(-dx, -dz), pitch);
    await press('KeyW');
    const left = async () => {
      const { at: here } = await state();
      return Math.hypot(here[0] - x, here[1] - z);
    };
    // Stopping takes about 13 cm.
    for (let tries = 0; tries < 80 && (await left()) > 0.18; tries++) await live(0.05);
    await release('KeyW');
    await live(0.25);
    const { at: end } = await state();
    expect(Math.hypot(end[0] - x, end[1] - z) < 0.25, `walked to ${x}, ${z}, not ${end}`);
  };
  const done = async (kind) => (await state()).done[kind] ?? 0;
  const spot = (name) => gan('hit', name);
  /** Circles round a named thing with the button held. */
  const circle = async (name, radius, rounds, seconds) => {
    const { x, y } = await spot(name);
    const points = Array.from({ length: Math.ceil(Math.abs(rounds) * 24) + 1 }, (_, i) => {
      const angle = 0.6 + Math.sign(rounds) * (i / 24) * TAU;
      return [x + Math.cos(angle) * radius, y - Math.sin(angle) * radius];
    });
    await drag(points, seconds);
  };

  // ---- The lock
  await moveTo([300, 420], 0.2);
  await click();
  await live(0.2);
  expect((await state()).lock === (lock === 'grant' ? 'held' : 'refused'), `the lock is ${(await state()).lock}`);

  // ---- Looking and walking: up the kerb, round the car, and into things on purpose
  await face(Math.PI * 0.75, 0.2);
  await face(Math.PI * 1.1, -0.2);
  await walkTo(-1.9, -4.2);
  await walkTo(-2.5, -3.7);
  expect(Math.abs((await state()).feet - 0.14) < 1e-6, 'standing on the kerb');
  await walkTo(-1.6, -1.6);
  await press('KeyD');
  await live(0.5);
  await release('KeyD');
  await walkTo(-1.5, 2.2);
  await face(-Math.PI / 2);
  await press('KeyW');
  await live(1.2);
  await release('KeyW');
  expect((await state()).feet === 0 && (await state()).at[0] < -0.6, 'the side of the pit stops you');
  await walkTo(-1.2, 5.0);
  await walkTo(0, 5.0);
  await shot('above-the-pit');

  // ---- The pit
  await walkTo(0, 2.2, -0.25);
  expect((await state()).feet === -1.6, `down in the pit, not at ${(await state()).feet}`);
  await walkTo(0, 0.3, 0.2);
  await face(0, 0.3);
  await shot('in-the-pit');
  await key('KeyF');
  await live(0.9);
  expect((await state()).dock === 'pit_front', `leaning in under the engine, not ${(await state()).dock}`);
  await circle('pipe', 70, 4.2, 2.4);
  expect((await state()).tape > 3.7 && (await done('wrap')) === 1, `four rounds of tape, not ${(await state()).tape}`);
  await shot('dock-pit');
  await key('KeyF');
  await live(0.8);
  expect((await state()).dock === null, 'back in the pit');
  await face(Math.PI, 0.2);
  await press('KeyW');
  await live(3.2);
  await release('KeyW');
  expect((await state()).feet === 0, 'up the stairs again');

  // ---- Round to the front, and in by clicking the engine
  await walkTo(1.3, 4.6);
  await walkTo(1.5, 0.2);
  await walkTo(1.55, -2.6);
  await walkTo(0.75, -3.35);
  await face(Math.atan2(0.75, -1.95) + TAU, -0.35);
  await live(0.2);
  const before = await state();
  await moveTo('dock:bay_front', 0.3);
  await press();
  await release();
  const cursor = (await state()).pointer;
  if (!losing) await strip('lean-in', 12, 1 / 20);
  await live(0.6);
  expect((await state()).dock === 'bay_front' && (await state()).mode === 'hand', 'a click on the engine leans in');

  await moveTo('bolt5', 0.3);
  await drag(['bolt5', 'bolt3', 'bolt0'], 0.5);
  expect((await state()).bolts.every(Boolean) && (await done('sweep')) === 1, 'one sweep over all six bolts');
  await live(0.3);
  await shot('dock-front');
  await circle('wheel', 62, -1.5, 1.2);
  expect(Math.abs((await state()).wheel) > 8.5 && (await done('turn')) === 1, `one and a half turns, not ${(await state()).wheel}`);

  if (losing) {
    const { x, y } = await spot('wheel');
    await moveTo([x + 60, y], 0.2);
    await press();
    await press('KeyW');
    await moveBy(-20, -50, 0.2);
    expect((await state()).gesture === 'turn', 'turning');
    await loseLock();
    const lost = await state();
    expect(lost.lock === 'lost' && lost.gesture === null && !lost.walking && lost.done.cancel === 1, 'everything is let go of');
    expect(lost.dock === 'bay_front', 'but you still lean in');
    await release();
    await release('KeyW');
    await live(0.3);
    await drag(['bolt0', 'bolt5'], 0.4);
    expect((await state()).bolts.every((on) => !on), 'and go on with the free cursor');
  }

  // ---- To the next dock by pushing the cursor against the edge, and to the one after with a key
  if (await held()) await moveBy(-1300, 0, 0.8);
  else await moveTo([4, 250], 0.3);
  await live(1.4);
  expect((await state()).dock === 'bay_right', `pushed on to the right side, not ${(await state()).dock}`);
  await moveTo('stick', 0.4);
  const { x, y } = await spot('stick');
  await drag(['stick', [x - 45, y - 190]], 0.5);
  expect((await state()).stick > 0.2 && (await done('pull')) === 1, `the stick is out, not at ${(await state()).stick}`);
  await click('button');
  expect((await state()).lamp && (await done('click')) >= 1, 'the button lights the lamp');
  await moveTo('button', 0.2);
  await press();
  await step(0.85);
  await release();
  expect((await state()).pressed === 1 && (await done('hold')) === 1, 'held to the end');
  await shot('dock-right');
  await key('KeyA');
  await live(1.1);
  expect((await state()).dock === 'wheel_right', 'down to the wheel');
  const hub = await spot('hub');
  const zigzag = Array.from({ length: 13 }, (_, i) => [hub.x + (i % 2 ? 78 : -78), hub.y - 84 + i * 14]);
  await drag(zigzag, 2.2);
  expect((await state()).clean > 0.7 && (await done('rub')) === 1, `the hub cap is clean, not ${(await state()).clean}`);
  await shot('dock-wheel');

  // ---- Leaving with the right button, half way changed your mind, and out for good
  await click(undefined, { button: 'right' });
  await step(0.2);
  await click(undefined, { button: 'right' });
  await live(0.1);
  expect((await state()).dock === 'wheel_right', 'back in from half way out');
  await live(0.8);
  await click(undefined, { button: 'right' });
  await live(1.2);
  const after = await state();
  expect(after.dock === null && Math.hypot(after.at[0] - before.at[0], after.at[1] - before.at[1]) < 1e-6, 'back where one stood');
  expect(Math.abs(after.eye[1] - before.eye[1]) < 1e-3, 'and as tall as before');

  // ---- Gestures while walking
  await walkTo(1.55, -3.05);
  await face(-Math.PI / 2, -0.6);
  await moveTo('drawer', 0.4);
  await press();
  await moveBy(0, 150, 0.4);
  await release();
  expect((await state()).drawer > 0.1, `the drawer is open, not ${(await state()).drawer}`);
  await shot('drawer');

  expect(nearest > 0.06, `nothing came closer than ${nearest} m`);
  const end = await state();
  log(`lock ${end.lock}, nearest ${nearest.toFixed(3)} m, cursor at the click ${cursor.map(Math.round)}`);
  log(`path ${path}, end ${end.at.map((value) => value.toFixed(4))} yaw ${end.yaw.toFixed(5)}`);
};
