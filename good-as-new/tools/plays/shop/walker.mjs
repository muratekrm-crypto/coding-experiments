/** Legs for plays in the shop: they go where one wants to, by the keys, and say when they can't. */
const TURNS = { left: 'ArrowLeft', right: 'ArrowRight' };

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

  /** Looks that way: yaw in radians, 0 is towards the back wall. */
  async function face(yaw, within = 0.05) {
    for (let i = 0; i < 300; i++) {
      const off = between((await state()).yaw, yaw);
      if (Math.abs(off) < within) break;
      await hold(TURNS.left, off > 0);
      await hold(TURNS.right, off < 0);
      await step(Math.min(0.1, Math.max(1 / 60, Math.abs(off) / 4)));
    }
    await stop();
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

/**
 * A mouse that finds what it is told to, whichever way it moves things: as a cursor, as a hand under a locked
 * pointer, or as a head that turns until what is meant lies in the middle.
 */
export function aims({ gan, state, moveTo, moveBy, expect }) {
  return async function goes(name, seconds = 0.35) {
    let [gain, last] = [0.5, null];
    for (let i = 0; i < 12; i++) {
      const at = await gan('hit', name);
      expect(at !== null, `one sees ${name}`);
      const { lock, mouse } = await state();
      const [dx, dy] = [at.x - mouse.x, at.y - mouse.y];
      const off = Math.hypot(dx, dy);
      // The view follows the hand a little, so the last bit of the way is aimed again.
      if (off < 1.5) return at;
      if (lock !== 'held') await moveTo([at.x, at.y], i === 0 ? seconds : 0.08);
      else {
        if (mouse.moves === 'hand') gain = 1;
        else if (last !== null) gain = Math.min(3, Math.max(0.05, last.by / Math.max(1, last.off - off)));
        last = { off, by: off * gain };
        await moveBy(dx * gain, dy * gain, i === 0 ? seconds : 0.08);
      }
    }
    return gan('hit', name);
  };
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
