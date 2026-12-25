/** Legs for plays in the shop: they go where one wants to, by the keys, and say when they can't. */
const TURNS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
/** Radians beside what somebody looks at. */
const NEAR = 0.05;

/** Angle from one to the other, the short way round. */
const between = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function legs({ state, step, press, release, expect }) {
  const held = new Set();
  const hold = async (key, on) => {
    if (held.has(key) === on) return;
    if (on) held.add(key);
    else held.delete(key);
    await (on ? press : release)(key);
  };
  const stop = async () => {
    for (const key of [...held]) await hold(key, false);
  };

  /** Looks that way, in radians: 0 is towards the back wall, and straight ahead. A hand at the shutter's chain has left the head looking up. */
  async function face(yaw, pitch = 0) {
    for (let i = 0; i < 300; i++) {
      const now = await state();
      const [aside, up] = [between(now.yaw, yaw), pitch - now.pitch].map((off) => (Math.abs(off) < NEAR ? 0 : off));
      if (aside === 0 && up === 0) break;
      await hold(TURNS.left, aside > 0);
      await hold(TURNS.right, aside < 0);
      await hold(TURNS.up, up > 0);
      await hold(TURNS.down, up < 0);
      const least = Math.min(...[aside, up].filter((off) => off !== 0).map(Math.abs));
      await step(Math.min(0.1, Math.max(1 / 60, least / 4)));
    }
    await stop();
    // The head swings on for a moment after the key, and whoever points at something meanwhile misses it.
    for (let i = 0, last = null; i < 60; i++) {
      const { yaw: aside, pitch: up } = await state();
      if (last !== null && Math.abs(between(last.aside, aside)) + Math.abs(up - last.up) < 1e-4) break;
      last = { aside, up };
      await step(1 / 30);
    }
  }

  /** Straight there. `every` is told where one is on the way. */
  async function goTo([x, z], { near = 0.18, seconds = 14, every = () => {} } = {}) {
    let best = Infinity;
    let since = 0;
    for (let t = 0; t < seconds; t += 0.1) {
      const now = await state();
      every(now);
      const [dx, dz] = [x - now.at.x, z - now.at.z];
      const far = Math.hypot(dx, dz);
      if (far < near) {
        await stop();
        return true;
      }
      const off = between(now.yaw, Math.atan2(-dx, -dz));
      since = far < best - 0.02 || Math.abs(off) > 0.7 ? 0 : since + 0.1;
      best = Math.min(best, far);
      if (since > 1.2) break;
      await hold(TURNS.left, off > 0.06);
      await hold(TURNS.right, off < -0.06);
      await hold('KeyW', Math.abs(off) < 0.7);
      await step(0.1);
    }
    await stop();
    return false;
  }

  /** Through all of these, one after the other. */
  async function follow(path, options) {
    for (const place of path) expect(await goTo(place, options), `one can walk to ${place.join(', ')}, and stands at ${JSON.stringify((await state()).at)}`);
  }

  return { face, goTo, follow, stop };
}

/** From the title into the shop, by the first line on the paper. */
export async function begin({ page, state, step, click, expect }, words = 'New game') {
  await step(0.8);
  const box = await page.locator(`[data-pick][aria-label^="${words}"]`).first().boundingBox({ timeout: 120_000 });
  expect(box !== null, `there is "${words}" to choose`);
  await click([box.x + box.width / 2, box.y + box.height / 2]);
  // What is read from the storage takes real time, and the clock of the game knows nothing of it.
  for (let i = 0; (await state()).covered; i++) {
    expect(i < 300, 'the paper goes up');
    await page.waitForTimeout(100);
    await step(1 / 30);
  }
  await step(0.8);
}
