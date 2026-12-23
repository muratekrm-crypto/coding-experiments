import { describe, expect, it, vi } from 'vitest';
import type { WorldState } from '../../src/sim/types';
import { decode, encode } from '../../src/save/codec';
import type { Occasion } from '../../src/save/header';
import { chooseKept, createLibrary, type Library } from '../../src/save/library';
import type { Place } from '../../src/save/places/place';
import { startPreset } from '../../src/test/presets';
import { copyNames, drawer, headerFor, locked, mortal, settled, slow, spoil, tight, type Records } from './helpers';

const { state } = startPreset('day1');

async function openLibrary(...places: Place[]): Promise<Library> {
  const library = createLibrary(() => 5000);
  for (const place of places) await library.add(place);
  return library;
}

/** The money says which copy it is. */
async function write(library: Library, count: number, why: Occasion = 'hour', shop = 'corner') {
  const changed = { ...state, money: { ...state.money, cash: count } } as WorldState;
  const header = headerFor(changed, { count, why, shop });
  return library.write(header, await encode(header, JSON.stringify(changed)));
}

const countsOf = (library: Library, shop = 'corner') => library.copiesOf(shop).map(({ header }) => header.count);

/** The latest copy that can be opened. */
async function open(library: Library, shop = 'corner'): Promise<number | null> {
  for (const copy of library.copiesOf(shop)) {
    try {
      const back = await decode(await library.read(copy));
      expect((back.state as unknown as WorldState).money.cash).toBe(back.header.count);
      return back.header.count;
    } catch {
      // The next one.
    }
  }
  return null;
}

describe('the copies of a shop', () => {
  it('are the latest and three backups, without leftovers', async () => {
    const records: Records = new Map();
    const library = await openLibrary(drawer(records));
    for (let count = 1; count <= 7; count++) await write(library, count);
    expect(countsOf(library)).toEqual([7, 6, 5, 4]);
    expect(records.size).toBe(5);
    const again = await openLibrary(drawer(records));
    expect(countsOf(again)).toEqual([7, 6, 5, 4]);
    expect(again.shops.value).toEqual(library.shops.value);
  });

  it('keep the last evening, and let go first of what was written in passing', () => {
    const rows = (...list: [number, Occasion][]) => list.map(([count, why]) => ({ record: String(count), header: headerFor(state, { count, why }) }));
    const kept = (...list: [number, Occasion][]) => chooseKept(rows(...list)).map(({ header }) => header.count);
    expect(kept([9, 'hour'], [8, 'hour'], [7, 'hour'], [6, 'hour'], [5, 'evening'])).toEqual([9, 8, 7, 5]);
    expect(kept([9, 'left'], [8, 'left'], [7, 'hour'], [6, 'meanwhile'], [5, 'evening'])).toEqual([9, 8, 7, 5]);
    expect(kept([9, 'left'], [8, 'left'], [7, 'hour'], [6, 'hour'], [5, 'evening'])).toEqual([9, 7, 6, 5]);
    expect(kept([9, 'hour'], [8, 'evening'], [7, 'hour'], [6, 'hour'], [5, 'evening'])).toEqual([9, 8, 7, 6]);
    expect(chooseKept(rows([9, 'hour'], [8, 'hour'], [7, 'hour'], [6, 'hour'], [5, 'hour']), new Set(['8'])).map(({ record }) => record)).toEqual(['9', '7', '6', '5']);
  });

  it('can always be opened, wherever the writing was interrupted', async () => {
    const before: Records = new Map();
    const library = await openLibrary(drawer(before));
    for (let count = 1; count <= 4; count++) await write(library, count);
    const outcomes = new Set<number | null>();
    // The copy in several parts, the list, the old copy in several parts.
    for (let changes = 0; changes < 16; changes++) {
      const records: Records = new Map(before);
      const dying = await openLibrary({ ...mortal(records, changes), most: 3000 });
      const written = await write(dying, 5);
      const after = await openLibrary(drawer(records));
      const count = await open(after);
      if (written) expect(count).toBe(5);
      outcomes.add(count);
      // And one can go on from there.
      expect(await write(after, 6)).not.toBeNull();
      expect(await open(await openLibrary(drawer(records)))).toBe(6);
    }
    expect([...outcomes].toSorted()).toEqual([4, 5]);
  });

  it.each<[string, (records: Records) => void]>([
    ['lost', (records) => void records.delete('shop/corner')],
    ['damaged', (records) => spoil(records, 'shop/corner')],
  ])('are found again if their list is %s', async (_, damage) => {
    const records: Records = new Map();
    const library = await openLibrary(drawer(records));
    for (let count = 1; count <= 3; count++) await write(library, count);
    damage(records);
    const found = await openLibrary(drawer(records));
    expect([countsOf(found), await open(found)]).toEqual([[3, 2, 1], 3]);
  });

  it('from two open tabs both survive', async () => {
    const records: Records = new Map();
    const one = await openLibrary(drawer(records));
    await write(one, 1);
    const two = await openLibrary(drawer(records));
    await write(one, 2);
    await write(two, 3);
    expect(countsOf(two)).toEqual([3, 2, 1]);
  });
});

describe('a removed shop', () => {
  it('stays away, even if removing it was interrupted', async () => {
    for (let changes = 1; changes < 8; changes++) {
      const records: Records = new Map();
      const library = await openLibrary(drawer(records));
      for (let count = 1; count <= 3; count++) await write(library, count);
      await write(library, 1, 'begun', 'other');
      await (await openLibrary(mortal(records, changes))).remove('corner');
      const after = await openLibrary(drawer(records));
      expect(after.shops.value.map(({ id }) => id)).toEqual(['other']);
    }
  });

  it('is said to be there still if nobody took it away', async () => {
    const records: Records = new Map();
    await write(await openLibrary(drawer(records)), 1);
    const library = await openLibrary(mortal(records, 0));
    expect(await library.remove('corner')).toBe(false);
    expect(library.shops.value).toHaveLength(1);
  });
});

describe('places', () => {
  it('that refuse are passed over', async () => {
    const records: Records = new Map();
    const library = await openLibrary(locked(), drawer(records));
    expect((await write(library, 1))?.place.id).toBe('drawer');
    expect(await open(library)).toBe(1);
  });

  it('that are full give up old backups, and never the last good copy', async () => {
    const records: Records = new Map();
    const { length } = await encode(headerFor(state), JSON.stringify(state));
    // Two copies and their list, but not three.
    const library = await openLibrary(tight(records, length * 3.2));
    for (let count = 1; count <= 5; count++) {
      expect((await write(library, count))?.place.id).toBe('tight');
      expect(await open(library)).toBe(count);
    }
    expect(copyNames(records)).toHaveLength(2);

    const spare: Records = new Map();
    const tiny = await openLibrary(tight(new Map(), length / 2), drawer(spare));
    expect((await write(tiny, 1))?.place.id).toBe('drawer');
  });

  it('that do not answer lose their turn', async () => {
    const records: Records = new Map();
    const never = slow(new Map(), 60_000, { patience: 20 });
    const library = await openLibrary(never, drawer(records));
    expect((await write(library, 1))?.place.id).toBe('drawer');
    expect(await open(library)).toBe(1);
  });

  it('may each have a part of the truth', async () => {
    const [first, second]: Records[] = [new Map(), new Map()];
    await write(await openLibrary(drawer(first!)), 1);
    // One day the first place was locked.
    await write(await openLibrary(locked(), drawer(second!)), 2);
    const library = await openLibrary(drawer(first!), drawer(second!));
    expect(countsOf(library)).toEqual([2, 1]);
    expect(await open(library)).toBe(2);
    await write(library, 3);
    expect(await library.remove('corner')).toBe(true);
    expect([first!.size, second!.size]).toEqual([0, 0]);
  });

  it('for copies may be slow, small and moody: nobody waits, and a whole shop is in there in the end', async () => {
    const away: Records = new Map();
    let refusals = 0;
    const far = slow(away, 1, { id: 'far', role: 'copy', most: 700 });
    const moody: Place = { ...far, write: (name, text) => (text.length > 700 || refusals++ < 2 ? Promise.reject(new Error('Not now')) : far.write(name, text)) };
    const library = await openLibrary(drawer(new Map()), moody);
    for (let count = 1; count <= 6; count++) expect((await write(library, count))?.place.id).toBe('drawer');
    // What it refuses, it gets again with the next one.
    await vi.waitFor(() => expect(refusals).toBeGreaterThan(1), 5000);
    await write(library, 7);
    await vi.waitFor(() => expect(countsOf(library).filter((count) => count === 7)).toHaveLength(2), 5000);
    expect(Math.max(...[...away.values()].map((text) => text.length))).toBeLessThanOrEqual(700);
    expect(copyNames(away).length).toBeGreaterThan(2);

    const elsewhere = await openLibrary(drawer(new Map()), far);
    await vi.waitFor(() => expect(elsewhere.shops.value).toHaveLength(1), 5000);
    expect(await open(elsewhere)).toBe(7);
  });
});

describe('the last moment of a page', () => {
  const note = (library: Library, count: number) => {
    const changed = { ...state, money: { ...state.money, cash: count } };
    library.writeNow(headerFor(changed as WorldState, { count, why: 'left' }), JSON.stringify(changed), 1000);
  };

  it('is written before the page can go, and is found', async () => {
    const [big, quick]: Records[] = [new Map(), new Map()];
    const places = () => [drawer(big!), drawer(quick!, { writeNow: (name, text) => Boolean(quick!.set(name, text)) })] as const;
    const library = await openLibrary(...places());
    await write(library, 1);
    note(library, 2);
    expect([...quick!.keys()]).toEqual([expect.stringMatching(/^note\/corner\/./)]);
    const after = await openLibrary(...places());
    expect(await open(after)).toBe(2);
    // A proper copy makes it superfluous.
    await write(after, 3);
    await settled();
    expect(quick!.size).toBe(0);
    expect(countsOf(after)).toEqual([3, 1]);
  });

  it('is asked for at once where nothing is done at once', async () => {
    const records: Records = new Map();
    const asked: string[] = [];
    const place = drawer(records);
    const library = await openLibrary({ ...place, write: (name, text) => (asked.push(name), place.write(name, text)) });
    note(library, 1);
    expect(asked).toEqual([expect.stringMatching(/^note\/corner\/./)]);
    await settled();
    expect(await open(await openLibrary(drawer(records)))).toBe(1);
  });
});
