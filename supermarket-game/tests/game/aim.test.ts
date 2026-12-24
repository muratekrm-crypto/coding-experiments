/** What one points at, and what a press does with it. */
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import { createActs } from '../../src/game/interact/acts';
import { createAim, type Use } from '../../src/game/interact/aim';
import { rayThrough } from '../../src/game/interact/ray';
import { createThings, isSame, type AimBox, type Target } from '../../src/game/interact/things';
import { createVerbs, type Verb } from '../../src/game/interact/verbs';
import { createSettings } from '../../src/settings';
import { frontOf } from '../../src/sim/state/shop';
import { startLab, type Lab } from './lab';

declare module '../../src/game/interact/things' {
  interface Targets {
    apple: { name: string };
  }
}

const apple = (name: string): Target<'apple'> => ({ kind: 'apple', name });
const settings = createSettings(null);
/** The parts of the game these files look at. */
const ctx = { sim: { derived: { slots: {} } }, settings } as unknown as Ctx;

/** An eye at 0, 1.6, 0 that looks along +z, and things before it. */
function table(boxes: AimBox[], use: (target: Target) => Use = () => 2) {
  const things = createThings();
  things.add({ kind: 'apple', asked: 'change', boxes: () => boxes });
  const aim = createAim();
  return {
    at(heading: number, pitch = 0, dt = 1 / 60, width = 1): string | null {
      const now = aim.frame(ctx, rayThrough({ x: 0, y: 1.6, z: 0 }, heading, pitch, 0, 0, 58, 16 / 9), dt, 0, things, use, width);
      return now?.target.kind === 'apple' ? now.target.name : (now?.target.kind ?? null);
    },
  };
}
const box = (name: string | null, x: number, z: number, half = 0.05, more: Partial<AimBox> = {}): AimBox => ({
  target: name === null ? null : apple(name), x, y: 1.6, z, halfW: half, halfH: half, halfD: half, heading: 0, ...more,
});

describe('aim', () => {
  it('takes the nearest, and nothing behind a wall', () => {
    expect(table([box('far', 0, 2), box('near', 0, 1)]).at(0)).toBe('near');
    expect(table([box('far', 0, 2), box(null, 0, 1, 0.3)]).at(0)).toBeNull();
    expect(table([box('far', 0, 2), box(null, 0, 1, 0.3, { isThin: true })]).at(0)).toBe('far');
    expect(table([box('too far', 0, 3)]).at(0)).toBeNull();
  });

  it('forgives a miss of a few centimetres, more for small things and with a free cursor', () => {
    const tag = { margin: 0.03 };
    const reachOf = (more: Partial<AimBox>, width = 1) => {
      let most = 0;
      for (let miss = 0; miss < 0.3; miss += 0.002) if (table([box('it', 0, 1.5, 0.02, more)]).at(Math.atan2(0.02 + miss, 1.5), 0, 1 / 60, width) === 'it') most = miss;
      return most;
    };
    expect(reachOf({})).toBeGreaterThan(0.015);
    expect(reachOf(tag)).toBeGreaterThan(reachOf({}) + 0.02);
    expect(reachOf(tag, 1.5)).toBeGreaterThan(reachOf(tag) * 1.15);
    expect(reachOf(tag, 1.5)).toBeLessThan(0.15);
  });

  it('means what is missed by the least where there is nothing else to use, and nothing further away than two fingers', () => {
    const missedBy = (cm: number) => Math.atan2(0.15 + cm / 100, 1.8);
    const carton = [box('carton', 0, 1.8, 0.15)];
    expect(table(carton).at(missedBy(5))).toBe('carton');
    expect(table(carton).at(missedBy(12))).toBeNull();
    // Only what one can use, and not through a wall.
    expect(table(carton, () => 1).at(missedBy(5))).toBeNull();
    expect(table([...carton, box(null, 0, 1.2, 0.6)]).at(missedBy(5))).toBeNull();
    // Whatever is hit and of use comes first.
    expect(table([...carton, box('hit', 0.27, 2.3, 0.04)]).at(Math.atan2(0.27, 2.3))).toBe('hit');
  });

  it('a real hit is always worth more than a near miss', () => {
    const both = table([box('left', 0.06, 1.5, 0.05, { margin: 0.05 }), box('right', -0.06, 1.5, 0.05, { margin: 0.05 })]);
    // +x is on the left of somebody who looks along +z.
    expect(both.at(Math.atan2(0.03, 1.5))).toBe('left');
    expect(both.at(Math.atan2(-0.03, 1.5))).toBe('right');
  });

  it('prefers what one can use to what is only a little nearer', () => {
    const use = (target: Target): Use => (target.kind === 'apple' && target.name === 'useful' ? 2 : 0);
    expect(table([box('useless', 0, 1.4, 0.02, { isThin: true }), box('useful', 0, 1.6)], use).at(0)).toBe('useful');
    // But without a use for either it still says what is there.
    expect(table([box('useless', 0, 1.4)], use).at(0)).toBe('useless');
  });

  it('does not flicker between neighbours while the hand trembles', () => {
    const both = table([box('left', 0.052, 1.5), box('right', -0.052, 1.5)]);
    both.at(Math.atan2(0.02, 1.5));
    let changes = 0;
    let last = 'left';
    for (let i = 0; i < 60; i++) {
      const now = both.at(Math.atan2(Math.sin(i * 1.7) * 0.004, 1.5));
      if (now !== last) changes++;
      last = now ?? '';
    }
    expect(changes).toBeLessThanOrEqual(1);
  });

  it('stays for a moment when it was missed by a little, and then lets go', () => {
    const one = table([box('it', 0, 1.5)]);
    expect(one.at(0)).toBe('it');
    expect(one.at(0.12)).toBe('it');
    for (let i = 0; i < 8; i++) one.at(0.12);
    expect(one.at(0.12)).toBeNull();
  });

  it('lets go at once of whoever looks somewhere else, or a quick click there would still mean it', () => {
    const one = table([box('it', 0, 1.5)]);
    expect(one.at(0)).toBe('it');
    expect(one.at(0.3)).toBeNull();
  });
});

describe('verbs', () => {
  const verb = (more: Partial<Verb<'apple'>> = {}): Verb<'apple'> => ({ id: 'eat', on: 'apple', by: 'take', says: 'Eat', when: () => true, ...more });
  const change = (isDown: boolean, isLost = false) => [{ action: 'take' as const, isDown, isLost }];

  it('one with the same id takes the place of the earlier one, and can be taken away again', () => {
    const verbs = createVerbs();
    verbs.add(verb());
    const undo = verbs.add(verb({ says: 'Bite' }));
    expect(verbs.choose(ctx, apple('a'), 'take')?.verb.says).toBe('Bite');
    undo();
    expect(verbs.choose(ctx, apple('a'), 'take')).toBeNull();
  });

  it('the first that can be done counts; if none can, the first reason', () => {
    const verbs = createVerbs();
    verbs.add(verb({ id: 'a', when: () => 'not_open' }));
    verbs.add(verb({ id: 'b', when: () => false }));
    verbs.add(verb({ id: 'c', says: 'Peel' }));
    expect(verbs.choose(ctx, apple('a'), 'take')?.verb.says).toBe('Peel');
    verbs.remove('c');
    expect(verbs.choose(ctx, apple('a'), 'take')?.why).toBe('not_open');
    verbs.add({ id: 'd', on: 'anywhere', by: 'take', says: 'Whistle', when: () => true });
    expect(verbs.choose(ctx, apple('a'), 'take')?.verb.says).toBe('Whistle');
    expect(verbs.choose(ctx, null, 'take')?.verb.says).toBe('Whistle');
  });

  it('something that takes a while begins only after it, and not if one looks away or the page sleeps', () => {
    const done: string[] = [];
    const verbs = createVerbs();
    verbs.add(verb({ takes: 0.5, press: () => done.push('eaten'), release: () => done.push('released') }));
    const acts = createActs(verbs, () => undefined);
    const run = (target: Target | null, pictures: number, changes = [] as ReturnType<typeof change>) => {
      acts.frame(ctx, target, changes, 0, 1 / 60, () => undefined);
      for (let i = 1; i < pictures; i++) acts.frame(ctx, target, [], 0, 1 / 60, () => undefined);
    };
    run(apple('a'), 20, change(true));
    expect(acts.share).toBeGreaterThan(0.5);
    run(null, 1);
    expect(acts.share).toBe(0);
    run(apple('a'), 40);
    expect(done).toEqual([]);
    run(apple('a'), 1, change(false));
    run(apple('a'), 40, change(true));
    expect(done).toEqual(['eaten']);
    run(apple('a'), 1, change(false, true));
    expect(done).toEqual(['eaten', 'released']);
  });

  it('one press begins and the next one ends for those who do not want to hold', () => {
    const own = createSettings(null);
    own.set('toggleHolds', true);
    const calm = { ...ctx, settings: own } as Ctx;
    let held = 0;
    const verbs = createVerbs();
    verbs.add(verb({ hold: () => held++ }));
    const acts = createActs(verbs, () => undefined);
    const frame = (changes: ReturnType<typeof change> | []) => acts.frame(calm, apple('a'), changes, 0, 1 / 60, () => undefined);
    frame(change(true));
    frame(change(false));
    for (let i = 0; i < 10; i++) frame([]);
    expect(held).toBe(11);
    frame(change(true));
    frame(change(false));
    frame([]);
    expect(held).toBe(11);
  });

  it('a chain goes from thing to thing, and to nothing else', () => {
    const done: string[] = [];
    const verbs = createVerbs();
    verbs.add(verb({ chain: 'eating', when: (_, { name }) => name !== 'stone', press: (_, { name }) => done.push(name) }));
    const acts = createActs(verbs, () => undefined);
    acts.frame(ctx, apple('a'), change(true), 0, 1 / 60, () => undefined);
    for (const name of ['a', 'stone', 'b', 'b', 'c']) acts.frame(ctx, apple(name), [], 0, 1 / 60, () => undefined);
    acts.frame(ctx, apple('c'), change(false), 0, 1 / 60, () => undefined);
    acts.frame(ctx, apple('d'), [], 0, 1 / 60, () => undefined);
    expect(done).toEqual(['a', 'b', 'c']);
  });
});

describe('in the shop', () => {
  /** Every slot of the aisle that can be seen from where one stands. */
  const aimAt = (lab: Lab, x: number, y: number, z: number) => {
    lab.lookAt(x, y, z);
    return lab.player.aim?.target ?? null;
  };

  it('every slot and every tag of a shelf is found from before it, standing or crouching', async () => {
    const lab = await startLab();
    for (const crouched of [false, true]) {
      if (crouched) lab.tap('KeyC');
      lab.run(0.5);
      for (const piece of Object.values(lab.state.shop.furniture).filter(({ kind }) => kind === 'wall_shelf')) {
        lab.place(piece.x, piece.z + 1.05);
        for (const [level, slots] of piece.slots.entries()) {
          for (const index of slots.keys()) {
            const id = `${piece.id}:${level}:${index}`;
            const front = frontOf(piece, level, index);
            if (Math.hypot(front.x - lab.player.eye.x, front.y - lab.player.eye.y, front.z - lab.player.eye.z) > 2.2) continue;
            if (slots[index]?.product) expect(aimAt(lab, front.x, front.y + 0.1, front.z), `slot ${id}`).toEqual({ kind: 'slot', slot: id });
            if (slots[index]?.product) expect(aimAt(lab, front.x, front.y - 0.02, front.z + 0.01), `tag ${id}`).toEqual({ kind: 'tag', slot: id });
          }
        }
      }
    }
  });

  it('nothing through the back of a shelf', async () => {
    const lab = await startLab();
    lab.place(1, -5.05);
    const wall = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'wall_shelf');
    if (!wall) throw new Error('No shelf');
    // From the stockroom, behind the wall it leans on.
    lab.place(wall.x, wall.z - 1.2, { x: wall.x, y: 1, z: wall.z });
    expect(['slot', 'tag']).not.toContain(lab.player.aim?.target.kind);
  });

  it('is the same thing for the interface, the outline and the press', () => {
    expect(isSame({ kind: 'slot', slot: '1:0:0' }, { kind: 'slot', slot: '1:0:0' })).toBe(true);
    expect(isSame({ kind: 'slot', slot: '1:0:0' }, { kind: 'tag', slot: '1:0:0' })).toBe(false);
    expect(isSame(null, { kind: 'slot', slot: '1:0:0' })).toBe(false);
  });
});
