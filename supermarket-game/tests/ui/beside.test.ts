import { beforeEach, describe, expect, it } from 'vitest';
import { createBeside, type About, type Beside, type Words } from '../../src/ui/world/beside';

const picture = { w: 1280, h: 720 };
const middle = { x: 640, y: 360 };
const outline = (key: string, left: number, right: number, top = 300, bottom = 420, side?: 'left' | 'right'): About => ({ key, left, right, top, bottom, ...(side && { side }) });
const words = (about: About | null, more: Partial<Words> = {}): Words => ({ aim: middle, about, slip: { w: 240, h: 110 }, picture, rem: 16, ...more });

let beside: Beside;
beforeEach(() => void (beside = createBeside()));
/** Where it comes to rest. */
const rest = (given: Words) => {
  let at = beside.place(given, 1 / 60, false);
  for (let i = 0; i < 60; i++) at = beside.place(given, 1 / 60, false);
  return at;
};
const covers = ({ x, y }: { x: number; y: number }, { slip, about }: Words) =>
  about !== null && x < about.right && x + slip.w > about.left && y < about.bottom && y + slip.h > about.top;

describe('the words of the prompt', () => {
  it('stand beside the thing, level with the aim, at once', () => {
    const given = words(outline('tin', 600, 700));
    const at = beside.place(given, 1 / 60, false);
    expect(covers(at, given)).toBe(false);
    expect(at.x - 700).toBeLessThan(24);
    expect(at.y).toBeLessThan(middle.y);
    expect(at.y + 40).toBeGreaterThan(middle.y);
  });

  it.each([
    ['at the left edge', { x: 40, y: 300 }, outline('a', 0, 120), 'right'],
    ['at the right edge', { x: 1240, y: 300 }, outline('b', 1150, 1300), 'left'],
    ['at the lower edge', { x: 640, y: 700 }, outline('c', 560, 720, 640, 760), 'right'],
    ['at the upper edge', { x: 640, y: 10 }, outline('d', 560, 720, -40, 60), 'right'],
  ])('go to the side with more room, and stay inside the picture (%s)', (_, aim, about, side) => {
    for (const rem of [16, 24]) {
      beside.forget();
      const given = words(about, { aim, rem, slip: { w: 15 * rem, h: 7 * rem } });
      const at = beside.place(given, 1 / 60, false);
      expect(at.side).toBe(side);
      expect(covers(at, given)).toBe(false);
      expect(Math.min(at.x, at.y, picture.w - at.x - given.slip.w, picture.h - at.y - given.slip.h)).toBeGreaterThanOrEqual(0);
    }
  });

  it('stand under what is as wide as the picture allows, and before a shoulder if somebody fills it', () => {
    const narrow = { w: 400, h: 700 };
    const under = words(outline('wide', 60, 340, 200, 300), { aim: { x: 200, y: 250 }, picture: narrow });
    const at = beside.place(under, 1 / 60, false);
    expect(at.side).toBe('below');
    expect(covers(at, under)).toBe(false);
    beside.forget();
    // No further from the aim than an eye finds it.
    expect(beside.place(words(outline('somebody', 100, 1180)), 1 / 60, false).x - middle.x).toBeLessThan(320);
  });

  it('in an upright window stand under the aim if the thing fills the picture, and never on the aim', () => {
    const upright = { w: 420, h: 720 };
    const at = beside.place(words(outline('wall', -100, 600, -50, 900), { aim: { x: 210, y: 360 }, picture: upright, rem: 12, slip: { w: 200, h: 90 } }), 1 / 60, false);
    expect(at.y).toBeGreaterThan(360);
    expect(at.y).toBeLessThan(400);
  });

  it('keep off the clock and the notes, and go round to the other side of the thing for it', () => {
    const upright = { w: 420, h: 720 };
    const about = outline('shelf', -20, 440, 200, 380);
    const given = { aim: { x: 210, y: 300 }, picture: upright, rem: 12, slip: { w: 200, h: 90 } };
    expect(rest(words(about, given)).side).toBe('below');
    expect(rest(words(about, { ...given, taken: [{ left: 200, right: 400, top: 450, bottom: 500 }] })).side).toBe('above');
  });

  it('are never far from the aim with the plates of the till on the glass, and come back when what drove them off is gone', () => {
    const clock = { left: 24, right: 145, top: 24, bottom: 82 };
    const till = [{ left: 24, right: 330, top: 625, bottom: 698 }, { left: 24, right: 262, top: 585, bottom: 615 }];
    const customer = outline('customer', 520, 760, 60, 700);
    const slip = { w: 125, h: 38 };
    const away = ({ x, y }: { x: number; y: number }) => Math.hypot(Math.max(x - middle.x, 0, middle.x - x - slip.w), Math.max(y - middle.y, 0, middle.y - y - slip.h));
    const free = words(customer, { slip, taken: [clock, ...till] });
    const first = rest(free);
    expect(covers(first, free)).toBe(false);
    expect(away(first)).toBeLessThan(19 * 16);
    const crowded = rest({ ...free, taken: [clock, ...till, { left: 200, right: 1200, top: 120, bottom: 560 }] });
    expect(away(crowded)).toBeGreaterThan(19 * 16);
    expect(away(rest(free))).toBeLessThan(19 * 16);
  });

  it('do not move while one stays on a thing, whatever the aim does on it', () => {
    const about = outline('slot', 500, 780);
    const first = rest(words(about));
    for (const aim of [{ x: 510, y: 310 }, { x: 770, y: 410 }]) expect(rest(words(about, { aim }))).toEqual(first);
  });

  it('do not jump from one thing to the next beside it, and slide if they have to', () => {
    const first = rest(words(outline('5:1:1', 560, 700)));
    expect(rest(words(outline('5:1:2', 580, 690)))).toEqual(first);
    const wide = words(outline('5:1:3', 540, 780));
    const next = beside.place(wide, 1 / 60, false);
    expect(next.x).toBeGreaterThan(first.x);
    expect(covers(next, wide)).toBe(true);
    expect(covers(rest(wide), wide)).toBe(false);
  });

  it('stay at one place for a whole drawer, on the side that is wanted', () => {
    const drawer = outline('drawer 1', 440, 640, 380, 480, 'left');
    const at = rest(words(drawer, { aim: { x: 460, y: 400 } }));
    expect(at.side).toBe('left');
    for (const x of [500, 560, 620]) expect(rest(words(drawer, { aim: { x, y: 460 } }))).toEqual(at);
  });

  it('keep their right edge on the left side when they become longer', () => {
    const about = outline('b', 1100, 1270);
    const aim = { x: 1200, y: 300 };
    const short = rest(words(about, { aim }));
    const long = rest(words(about, { aim, slip: { w: 300, h: 110 } }));
    expect(long.x + 300).toBeCloseTo(short.x + 240, 5);
  });

  it('are where they belong at once for whoever wants less motion', () => {
    beside.place(words(outline('a', 600, 700)), 1 / 60, true);
    const given = words(outline('b', 500, 900));
    expect(covers(beside.place(given, 1 / 60, true), given)).toBe(false);
  });
});
