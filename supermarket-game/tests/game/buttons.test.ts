/** Whatever becomes of a button that was pressed: once no finger is on the mouse, nothing is held, turned or still to come. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actionIds } from '../../src/game/input/actions';
import { carriedBy, middleOf } from '../../src/sim/systems/cartons';
import { BUTTONS, openPage, type Button, type Page } from './page';

afterEach(() => vi.unstubAllGlobals());

const buttons = Object.keys(BUTTONS) as Button[];
const headingOf = ({ app }: Page) => app.ctx.player.pose.heading;

/** No finger is on the mouse any more. It goes a little way, as it does, and nothing may come of that. */
function expectNothingHeld(page: Page): void {
  page.move(2, 1);
  page.run(1 / 60);
  expect(actionIds.filter((action) => page.devices.input.isDown(action))).toEqual([]);
  if (page.app.ctx.player.mode === 'free') {
    // Near the edge the view turns by itself.
    page.toMiddle();
    page.run(1);
    const before = headingOf(page);
    for (const right of [40, 40, -70]) {
      page.move(right, 0);
      page.run(0.05);
      expect(headingOf(page)).toBe(before);
    }
  }
  const before = page.events.length;
  page.run(0.4);
  expect(page.events.slice(before).filter((event) => 'by' in event && event.by === 0)).toEqual([]);
}

/** Before the only carton on the floor, with nothing in the hands; or before nothing at all. */
function standBefore({ app: { ctx } }: Page, what: 'carton' | 'nothing'): number {
  const { shop } = ctx.sim.state;
  const carton = Object.values(shop.cartons).find(({ at }) => at.where === 'floor');
  const middle = carton && middleOf(shop, carton);
  if (!carton || !middle) throw new Error('No carton');
  const { eye } = ctx.player;
  const pitch = what === 'carton' ? Math.atan2(middle.y - eye.y, 0.9) : 1.2;
  ctx.do({ type: 'player.pose', x: middle.x + 0.9, z: middle.z, heading: -Math.PI / 2, pitch, crouched: false });
  return carton.id;
}

async function click(button: Button, seconds: number, way: number, times: number): Promise<void> {
  const page = await openPage();
  standBefore(page, 'nothing');
  page.run(0.1);
  for (let i = 0; i < times; i++) {
    page.down(button);
    page.run(seconds / 2);
    if (way > 0) page.move(way, 0);
    page.run(seconds / 2);
    page.up(button);
    page.run(1 / 60);
  }
  expectNothingHeld(page);
}

describe('with a free cursor', () => {
  it.each(buttons.flatMap((button) => ([['short', 1 / 60], ['within one picture', 0], ['long', 0.5]] as const).flatMap(([name, seconds]) => [0, 3, 60].map((way) => ({ button, name, seconds, way })))))(
    '$button, $name, moved by $way pixels', async ({ button, seconds, way }) => {
      // The second time, too, for what the first one may have left behind.
      for (const times of [1, 2]) await click(button, seconds, way, times);
    });

  it('turns the view while a button without anything to do is held and moved, and no longer', async () => {
    for (const button of ['left', 'right'] as const) {
      const page = await openPage();
      standBefore(page, 'nothing');
      page.run(0.1);
      const before = headingOf(page);
      page.down(button);
      page.run(1 / 60);
      page.move(50, 0);
      page.run(0.1);
      expect(Math.abs(headingOf(page) - before)).toBeGreaterThan(0.1);
      page.up(button);
      page.run(1 / 60);
      expectNothingHeld(page);
    }
  });

  it('tells how to look around where nothing else is to be said, until it was done or read', async () => {
    const page = await openPage();
    const says = () => page.prompt?.offers.map(({ key, verb, hold }) => [key, verb, hold]) ?? null;
    const drag = [['MouseRight', 'Look around', true]];
    standBefore(page, 'nothing');
    page.run(0.1);
    expect(says()).toEqual(drag);
    standBefore(page, 'carton');
    page.run(0.1);
    expect(page.prompt?.title).toBeTruthy();
    standBefore(page, 'nothing');
    page.run(0.1);
    page.down('right');
    page.run(1 / 60);
    for (let i = 0; i < 10; i++) {
      page.move(25, 0);
      page.run(1 / 60);
    }
    page.up('right');
    page.run(0.1);
    expect(says()).toBe(null);

    const another = await openPage();
    standBefore(another, 'nothing');
    another.run(0.1);
    expect(another.prompt?.offers).toHaveLength(1);
    another.run(13);
    expect(another.prompt).toBe(null);
    // Whoever has the mouse caught needs none of it.
    const caught = await openPage();
    await caught.lock();
    standBefore(caught, 'nothing');
    caught.run(0.1);
    expect(caught.prompt).toBe(null);
  });

  it('what is taken after two short clicks with the right button stays in the hands', async () => {
    const page = await openPage();
    const id = standBefore(page, 'nothing');
    page.run(0.1);
    for (let i = 0; i < 2; i++) {
      page.down('right');
      page.run(1 / 60);
      page.move(2, 0);
      page.run(1 / 60);
      page.up('right');
      page.run(1 / 60);
    }
    standBefore(page, 'carton');
    page.run(1 / 60);
    page.down('left');
    page.run(0.05);
    page.up('left');
    page.run(0.5);
    expect(carriedBy(page.app.ctx.sim.state, 0)?.id).toBe(id);
  });

  it.each([0.03, 0.5])('let go outside the window after %f s', async (seconds) => {
    for (const button of buttons) {
      const page = await openPage();
      standBefore(page, 'nothing');
      page.run(0.1);
      page.down(button);
      page.run(seconds);
      page.move(300, 0);
      page.run(0.1);
      page.upOutside(button);
      expectNothingHeld(page);
    }
  });

  it('two at once: the view turns until the last of them is up, in either order', async () => {
    for (const [first, last] of [['left', 'right'], ['right', 'left']] as const) {
      const page = await openPage();
      standBefore(page, 'nothing');
      page.run(0.1);
      for (const button of [last, first]) {
        page.down(button);
        page.run(0.2);
        page.move(20, 0);
        page.run(1 / 60);
      }
      page.up(first);
      page.run(1 / 60);
      const before = headingOf(page);
      page.move(-20, 0);
      page.run(1 / 60);
      expect(headingOf(page)).not.toBe(before);
      page.up(last);
      expectNothingHeld(page);
    }
  });

  it.each(['paper', 'sleep'] as const)('a press that was still waiting does nothing when it is cut off: %s', async (how) => {
    const page = await openPage();
    const id = standBefore(page, 'carton');
    page.run(1 / 60);
    page.down('left');
    page.up('left');
    page.run(0.6);
    expect(carriedBy(page.app.ctx.sim.state, 0)?.id).toBe(id);
    page.app.ctx.do({ type: 'player.pose', x: 4, z: -1.6, heading: Math.PI, pitch: -0.8, crouched: false });
    page.run(1 / 60);
    page.down('right');
    page.run(0.05);
    if (how === 'paper') page.paper(true);
    else page.sleep();
    page.run(0.3);
    page.upOutside('right');
    page.paper(false);
    page.wake();
    page.run(0.3);
    expect(carriedBy(page.app.ctx.sim.state, 0)?.id).toBe(id);
    expectNothingHeld(page);
  });
});

describe('with the pointer lock', () => {
  it('lost in the middle, and let go afterwards', async () => {
    for (const button of buttons) {
      const page = await openPage();
      await page.lock();
      expect(page.app.ctx.player.mode).toBe('locked');
      standBefore(page, 'nothing');
      page.down(button);
      page.run(0.05);
      page.loseLock();
      page.run(0.05);
      page.up(button);
      expectNothingHeld(page);
    }
  });

  it('let go where the page does not hear it', async () => {
    for (const button of buttons) {
      const page = await openPage();
      await page.lock();
      standBefore(page, 'nothing');
      page.down(button);
      page.run(0.3);
      page.upOutside(button);
      expectNothingHeld(page);
    }
  });

  it.each([true, false])('changed for the free cursor and back while a button is held (to free first: %s)', async (toFree) => {
    for (const button of buttons) {
      const page = await openPage();
      if (toFree) await page.lock();
      standBefore(page, 'nothing');
      page.run(0.1);
      page.down(button);
      page.run(0.05);
      page.key('KeyF', true);
      page.key('KeyF', false);
      page.run(0.05);
      await Promise.resolve();
      page.up(button);
      page.run(1 / 60);
      expectNothingHeld(page);
    }
  });
});

it('whatever is done in whatever order', async () => {
  let luck = 7;
  const dice = (below: number) => {
    luck = (luck * 48271) % 2147483647;
    return luck % below;
  };
  const page = await openPage();
  for (let round = 0; round < 150; round++) {
    if (round % 5 === 0) await page.lock();
    if (round % 5 === 2) page.app.ctx.settings.set('freeCursor', true);
    standBefore(page, 'nothing');
    const held = new Set<Button>();
    const story: string[] = [];
    for (let i = 0; i < 8; i++) {
      const button = buttons[dice(5)] as Button;
      const what = dice(9);
      story.push(`${what} ${button}`);
      if (what < 3) {
        if (held.has(button)) page.up(button);
        else page.down(button);
        if (!held.delete(button)) held.add(button);
      } else if (what === 3) page.move(dice(9) - 4, 0);
      else if (what === 4) page.move(dice(200) - 100, 0);
      else if (what === 5) page.loseLock();
      else if (what === 6) page.paper(dice(2) === 0);
      else if (what === 7) page.sleep();
      else page.wake();
      page.run(dice(12) / 60);
    }
    for (const button of held) {
      if (dice(2)) page.up(button);
      else page.upOutside(button);
    }
    page.paper(false);
    page.wake();
    page.run(1 / 60);
    await Promise.resolve();
    try {
      expectNothingHeld(page);
    } catch (error) {
      throw new Error(`Round ${round}: ${story.join(', ')}`, { cause: error });
    }
  }
});
