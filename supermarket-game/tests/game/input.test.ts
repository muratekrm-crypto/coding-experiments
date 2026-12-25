/** Keys, wheel, look and the pointer lock, without a browser. */
import { describe, expect, it } from 'vitest';
import { ACTIONS, readBindings, type ActionSpec } from '../../src/game/input/actions';
import { createDrag } from '../../src/game/input/drag';
import { createInput, type Change } from '../../src/game/input/input';
import { createLatch } from '../../src/game/input/latch';
import { createFreeLook, HIGHEST, turnByMouse } from '../../src/game/input/look';
import { createPointer, type LockOwner, type PointerMode } from '../../src/game/input/pointer';
import { createWheel } from '../../src/game/input/wheel';

const said = (changes: readonly Change[]) => changes.map(({ action, isDown, isLost }) => `${action} ${isDown ? 'down' : isLost ? 'lost' : 'up'}`);

describe('keys', () => {
  it('a press shorter than a picture is not lost, and a held key counts once', () => {
    const input = createInput();
    input.press('KeyE');
    input.press('KeyE');
    input.release('KeyE');
    expect(said(input.take())).toEqual(['use down', 'use up']);
    expect(input.take()).toEqual([]);
  });

  it('two keys for the same thing: it ends with the last of them', () => {
    const input = createInput();
    input.press('KeyW');
    input.press('ArrowUp');
    input.release('KeyW');
    expect(input.isDown('walk_ahead')).toBe(true);
    input.release('ArrowUp');
    expect(input.isDown('walk_ahead')).toBe(false);
    expect(said(input.take())).toEqual(['walk_ahead down', 'walk_ahead up']);
  });

  it('nothing stays pressed when the page loses the keyboard, and that is not a release', () => {
    const input = createInput();
    for (const code of ['KeyW', 'ShiftLeft', 'MouseLeft']) input.press(code);
    input.take();
    input.letGo();
    expect(said(input.take())).toEqual(['walk_ahead lost', 'hurry lost', 'take lost']);
    // The release arrives after all.
    input.release('KeyW');
    expect(input.take()).toEqual([]);
    input.press('KeyW');
    expect(input.isDown('walk_ahead')).toBe(true);
  });

  it('can be changed; a second key gives way, and a key can be taken away', () => {
    const bindings = readBindings({ use: 'ArrowUp', crouch: '', walk_ahead: 'KeyZ' });
    expect(bindings.actionsOf('ArrowUp')).toEqual(['use']);
    expect(bindings.actionsOf('KeyC')).toEqual([]);
    expect(bindings.actionsOf('KeyW')).toEqual([]);
    expect(bindings.actionsOf('KeyZ')).toEqual(['walk_ahead']);
    expect(bindings.codeOf('use')).toBe('ArrowUp');
  });

  it.each([undefined, 'till'])('no two things have the same key in the same place (%s) to begin with', (place) => {
    const keys = Object.values(ACTIONS as Record<string, ActionSpec>).filter(({ at }) => at === place).flatMap(({ key, also }) => (also ? [key, also] : [key]));
    expect(keys.length).toBeGreaterThan(10);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('crouch: held, or tapped for as long as one likes; and with one press for those who do not want to hold', () => {
    let always = false;
    const latch = createLatch(() => true, () => always);
    const press = (seconds: number) => {
      latch.press();
      latch.frame(seconds);
      const during = latch.isOn;
      latch.release();
      return [during, latch.isOn];
    };
    expect(press(1)).toEqual([true, false]);
    expect(press(0.1)).toEqual([true, true]);
    expect(press(0.1)).toEqual([false, false]);
    // The page has lost the key: that was no tap.
    latch.press();
    latch.release(true);
    expect(latch.isOn).toBe(false);
    always = true;
    expect(press(1)).toEqual([true, true]);
    expect(press(1)).toEqual([false, false]);
  });
});

describe('the wheel', () => {
  const turn = (deltaY: number, timeStamp: number, deltaX = 0, deltaMode = 0) => ({ deltaX, deltaY, deltaMode, timeStamp });

  it('one notch is one step, in every browser', () => {
    for (const event of [turn(-100, 1000), turn(-120, 1000), turn(-3, 1000, 0, 1), turn(-300, 1000)]) {
      const wheel = createWheel();
      wheel.belongsTo = 'thing';
      wheel.turn(event);
      expect(wheel.take().steps).toBe(1);
      wheel.turn({ ...event, timeStamp: 1050 });
      wheel.turn({ ...event, timeStamp: 1100 });
      expect(wheel.take().steps).toBe(2);
    }
  });

  it('two fingers give a step at once, then one for each bit of way, and none for rolling on', () => {
    const wheel = createWheel();
    wheel.belongsTo = 'thing';
    wheel.turn(turn(-2, 1000));
    expect(wheel.take().steps).toBe(1);
    let steps = 0;
    for (let i = 1; i <= 10; i++) {
      wheel.turn(turn(-22, 1000 + i * 16));
      steps += wheel.take().steps;
    }
    expect(steps).toBe(5);
    for (let i = 11; i <= 50; i++) {
      wheel.turn(turn(-8 * 0.9 ** (i - 10), 1000 + i * 16));
      steps += wheel.take().steps;
    }
    expect(steps).toBe(5);
  });

  it('a movement stays with what it was begun on', () => {
    const wheel = createWheel();
    wheel.turn(turn(10, 1000, 4));
    expect(wheel.isNew).toBe(true);
    wheel.belongsTo = 'view';
    expect(wheel.take()).toEqual({ steps: 0, right: 4, down: 10 });
    wheel.turn(turn(10, 1050));
    expect(wheel.isNew).toBe(false);
    wheel.turn(turn(10, 1500));
    expect(wheel.isNew).toBe(true);
  });
});

describe('looking', () => {
  const taste = { speed: 1, isInverted: false };

  it('the mouse turns at once, without smoothing, and never over the head', () => {
    const view = { heading: 0, pitch: 0 };
    turnByMouse(view, 100, 0, taste);
    expect(view.heading).toBeCloseTo(-0.21);
    turnByMouse(view, 0, -100, { speed: 2, isInverted: true });
    expect(view.pitch).toBeCloseTo(-0.42);
    turnByMouse(view, 0, -1e5, taste);
    expect(view.pitch).toBe(HIGHEST);
  });

  it('a free cursor turns nothing in the middle, and more and more towards the edge, softly', () => {
    const speedAt = (x: number) => {
      const look = createFreeLook();
      const view = { heading: 0, pitch: 0 };
      look.moveTo(x, 0);
      for (let i = 0; i < 90; i++) look.frame(view, 1 / 60, taste, 0, false);
      const before = view.heading;
      look.frame(view, 1 / 60, taste, 0, false);
      return (before - view.heading) * 60;
    };
    expect(speedAt(0.6)).toBe(0);
    expect(speedAt(0.75)).toBeGreaterThan(0.1);
    expect(speedAt(0.75)).toBeLessThan(0.5);
    expect(speedAt(1)).toBeCloseTo(1.9, 1);
    expect(speedAt(-1)).toBeCloseTo(-1.9, 1);
  });

  it('at the edge it does not spin the shop round somebody at their work, and turns back from wherever they look', () => {
    const front = 3;
    const run = (look: ReturnType<typeof createFreeLook>, view: { heading: number; pitch: number }, seconds: number, keys = 0) => {
      for (let i = 0; i < seconds * 60; i++) look.frame(view, 1 / 60, taste, keys, false, front);
      return view.heading - front;
    };
    for (const x of [-1, 1]) {
      const look = createFreeLook();
      const view = { heading: front, pitch: 0 };
      look.moveTo(x, 0);
      const quick = run(look, view, 0.5);
      expect(-x * quick).toBeGreaterThan(0.5);
      // Over to the shelves and the wall behind the till, but no farther, however long the cursor lies there.
      const far = run(look, view, 6);
      expect(-x * far).toBeGreaterThan(1.7);
      expect(-x * run(look, view, 20)).toBeLessThan(1.91);
      // The arrow keys turn on, and then only the other edge has anything to do.
      run(look, view, 0.5, x);
      const beyondIt = run(look, view, 0.5);
      expect(-x * beyondIt).toBeGreaterThan(2.4);
      expect(run(look, view, 5)).toBeCloseTo(beyondIt, 1);
      look.moveTo(-x, 0);
      expect(-x * run(look, view, 1)).toBeLessThan(1.6);
    }
  });

  it('a drag that ends near an edge turns the view no farther, until the cursor means something else', () => {
    const after = (...places: [number, number][]) => {
      const look = createFreeLook();
      const view = { heading: 0, pitch: 0 };
      const run = (seconds: number, isHeld = false) => {
        for (let i = 0; i < seconds * 60; i++) look.frame(view, 1 / 60, taste, 0, isHeld);
      };
      for (let i = 1; i <= 20; i++) {
        look.moveTo(i * 0.05, i * 0.04);
        look.drag(18, 14);
        run(1 / 60, true);
      }
      const { heading } = view;
      expect(heading).toBeLessThan(-0.8);
      for (const place of places) {
        look.moveTo(...place);
        run(0.4);
      }
      return heading - view.heading;
    };
    expect(after()).toBe(0);
    // The hand that lets go is never quite still.
    expect(after([0.98, 0.82], [1, 0.75])).toBe(0);
    // On its way to something in the picture, and there.
    expect(after([0.8, 0.5], [0.2, 0.1])).toBe(0);
    expect(after([0.2, 0.1], [0.98, 0])).toBeGreaterThan(0.4);
    expect(after([0.98, 0.1])).toBeGreaterThan(0.4);
    // Along the bottom to the other side.
    expect(after([-0.98, 0.9])).toBeLessThan(-0.4);
  });

  it.each([30, 144])('comes out the same at %i pictures a second as at 60', (fps) => {
    const run = (rate: number) => {
      const look = createFreeLook();
      const view = { heading: 0, pitch: 0 };
      look.moveTo(0.95, -0.9);
      look.roll(100, 40);
      for (let i = 0; i < rate; i++) look.frame(view, 1 / rate, taste, 0, false);
      return view;
    };
    expect(run(fps).heading).toBeCloseTo(run(60).heading, 1);
    expect(run(fps).pitch).toBeCloseTo(run(60).pitch, 1);
  });

  it('stops by itself when the cursor has left, and at once when the page sleeps', () => {
    const look = createFreeLook();
    const view = { heading: 0, pitch: 0 };
    const run = (seconds: number) => {
      const before = view.heading;
      for (let i = 0; i < seconds * 60; i++) look.frame(view, 1 / 60, taste, 0, false);
      return Math.abs(view.heading - before);
    };
    look.moveTo(1, 0);
    run(1);
    look.leave(false);
    expect(run(0.5)).toBeGreaterThan(0.7);
    run(1.6);
    expect(run(1)).toBe(0);
    look.moveTo(1, 0);
    run(0.5);
    look.leave(true);
    expect(run(1)).toBe(0);
  });
});

describe('the right button of a free cursor', () => {
  const [down, up]: Change[] = [{ action: 'take_back', isDown: true, isLost: false }, { action: 'take_back', isDown: false, isLost: false }] as const;
  const still = { right: 0, down: 0 };

  it('held still it is a press, moved it turns the view, and a click is a click', () => {
    const drag = createDrag();
    expect(drag.sift([down], still, 1 / 60, true)).toEqual([]);
    let pictures = 0;
    while (drag.sift([], still, 1 / 60, true).length === 0) pictures++;
    expect(pictures / 60).toBeLessThan(0.14);
    expect(drag.sift([up], still, 1 / 60, true)).toEqual([up]);

    drag.sift([down], still, 1 / 60, true);
    expect(drag.sift([], { right: 8, down: 0 }, 1 / 60, true)).toEqual([]);
    expect(drag.isDragging).toBe(true);
    expect(drag.sift([up], still, 1 / 60, true)).toEqual([]);
    expect(drag.isDragging).toBe(false);

    expect(drag.sift([down, up], still, 1 / 60, true)).toEqual([down, up]);
    expect(drag.sift([down], still, 1 / 60, false)).toEqual([down]);
  });
});

describe('the pointer lock', () => {
  /** A browser that answers as told. */
  function browser(answers: { raw: boolean; plain: boolean; isOld?: boolean }) {
    const owner = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, exitPointerLock: () => set(null) }) satisfies LockOwner;
    const set = (to: unknown) => {
      owner.pointerLockElement = to;
      owner.dispatchEvent(new Event('pointerlockchange'));
    };
    const asked: string[] = [];
    const element = {
      requestPointerLock(options?: { unadjustedMovement?: boolean }) {
        asked.push(options ? 'raw' : 'plain');
        const works = options ? answers.raw : answers.plain;
        if (answers.isOld) return void queueMicrotask(() => (works ? set(element) : owner.dispatchEvent(new Event('pointerlockerror'))));
        if (options && !works) throw new TypeError('Not known here');
        return works ? Promise.resolve().then(() => set(element)) : Promise.reject(new Error('Refused'));
      },
    };
    const [modes, waits]: [PointerMode[], (() => void)[]] = [[], []];
    let lost = 0;
    const pointer = createPointer(element, owner, { onChange: (mode) => modes.push(mode), onLost: () => lost++, later: (call, ms) => ms < 1400 && waits.push(call) });
    return { pointer, asked, modes, waits, answers, escape: () => set(null), lost: () => lost };
  }
  const settle = () => new Promise((done) => setTimeout(done, 5));

  it('takes the best that works, and remembers it', async () => {
    const page = browser({ raw: false, plain: true });
    expect(page.pointer.mode).toBe('waiting');
    page.pointer.ask();
    await settle();
    expect(page.pointer.mode).toBe('locked');
    page.escape();
    expect([page.pointer.mode, page.lost()]).toEqual(['waiting', 1]);
    page.pointer.ask();
    await settle();
    expect(page.asked).toEqual(['raw', 'plain', 'plain']);
  });

  it.each([false, true])('goes on with a free cursor where it is refused, without asking at every click (old browser: %s)', async (isOld) => {
    const page = browser({ raw: false, plain: false, isOld });
    page.pointer.ask();
    await settle();
    expect(page.pointer.mode).toBe('free');
    page.pointer.ask();
    await settle();
    expect(page.asked).toEqual(['raw', 'plain']);
    // Somebody who asks for it with the key gets another try.
    page.answers.plain = true;
    page.pointer.toggle();
    await settle();
    expect(page.pointer.mode).toBe('locked');
  });

  it('asked for in the click that closes the title, it is there before the shop is, and belongs to the view after it', async () => {
    const page = browser({ raw: true, plain: true });
    page.pointer.give(true);
    page.pointer.ask();
    expect(page.asked).toEqual([]);
    page.pointer.askAhead();
    await settle();
    // The title is still closing.
    expect([page.pointer.mode, page.asked]).toEqual(['away', ['raw']]);
    page.pointer.give(false);
    expect(page.pointer.mode).toBe('locked');
    // A page that comes later takes the mouse as ever, and gives it back.
    page.pointer.give(true);
    page.pointer.give(false);
    await settle();
    expect(page.pointer.mode).toBe('locked');
  });

  it.each([false, true])('refused there, the next click asks again, and only that one decides for the free cursor (old browser: %s)', async (isOld) => {
    const page = browser({ raw: false, plain: false, isOld });
    page.pointer.give(true);
    page.pointer.askAhead();
    await settle();
    page.pointer.give(false);
    await settle();
    expect(page.pointer.mode).toBe('waiting');
    page.pointer.ask();
    await settle();
    expect(page.pointer.mode).toBe('free');
  });

  it('Escape while the shop is still being built takes it back, without a menu', async () => {
    const page = browser({ raw: true, plain: true });
    page.pointer.give(true);
    page.pointer.askAhead();
    await settle();
    page.escape();
    page.pointer.give(false);
    expect([page.pointer.mode, page.lost()]).toEqual(['waiting', 0]);
  });

  it('a refusal just after Escape is only for the moment', async () => {
    const page = browser({ raw: true, plain: true });
    page.pointer.ask();
    await settle();
    page.escape();
    Object.assign(page.answers, { raw: false, plain: false });
    page.pointer.ask();
    await settle();
    expect(page.pointer.mode).toBe('waiting');
    Object.assign(page.answers, { raw: true, plain: true });
    page.waits.shift()?.();
    await settle();
    expect(page.pointer.mode).toBe('locked');
  });

  it('a page of the interface gets the mouse, and the lock comes back after it; that is not a loss', async () => {
    const page = browser({ raw: true, plain: true });
    page.pointer.ask();
    await settle();
    page.pointer.give(true);
    expect(page.pointer.mode).toBe('away');
    page.pointer.give(false);
    await settle();
    expect(page.modes).toEqual(['locked', 'away', 'waiting', 'locked']);
    expect(page.lost()).toBe(0);
  });

  it('can be changed to a free cursor and back at any time', async () => {
    const page = browser({ raw: true, plain: true });
    page.pointer.ask();
    await settle();
    page.pointer.toggle();
    expect([page.pointer.mode, page.lost()]).toEqual(['free', 0]);
    page.pointer.ask();
    await settle();
    expect(page.pointer.mode).toBe('free');
    page.pointer.toggle();
    await settle();
    expect(page.pointer.mode).toBe('locked');
  });
});
