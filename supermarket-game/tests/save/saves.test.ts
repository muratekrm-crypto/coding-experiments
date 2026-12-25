import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashState, loadSim } from '../../src/sim/kernel';
import type { WorldState } from '../../src/sim/types';
import { decode, encode } from '../../src/save/codec';
import { startPreset } from '../../src/test/presets';
import { copyNames, drawer, headerFor, locked, openDesk, quietConsole, settled, slow, spoil, tight, type Desk, type Records } from './helpers';

afterEach(() => void vi.restoreAllMocks());

/** Plays on and saves; the money says which copy it is. */
async function playAndSave({ app, saves }: Desk, ticks = 10): Promise<string> {
  for (let i = 0; i < ticks; i++) app.tick();
  expect(await saves.now()).toBe(true);
  return hashState(app.ctx.sim.state);
}

describe('a shop', () => {
  it('is begun, played, left and found again', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    expect(await desk.saves.begin({ name: '  Harbour   Lights ', game: { seed: 9 } })).toMatchObject({ ok: true });
    const hash = await playAndSave(desk);
    expect(desk.saves.last.value).toMatchObject({ state: 'done', place: 'drawer', lasts: true });

    const next = await openDesk([drawer(records)]);
    expect(next.saves.shops.value.map(({ newest }) => newest)).toMatchObject([{ name: 'Harbour Lights', day: 1, played: 1, count: 2 }]);
    await next.saves.goOn();
    expect(hashState(next.app.ctx.sim.state)).toBe(hash);
    expect(next.saves.current.value).toBe(desk.saves.current.value);
    expect([...desk.said, ...next.said]).toEqual([]);
  });

  it('is written once for each state, and never as two states in one', async () => {
    const records: Records = new Map();
    const desk = await openDesk([slow(records, 1)]);
    await desk.saves.begin();
    const before = JSON.stringify(desk.app.ctx.sim.state);
    const saved = desk.saves.now();
    for (let i = 0; i < 50; i++) desk.app.tick();
    desk.app.ctx.do({ type: 'price.set', product: 'vob_garden_peas', price: 90 });
    expect(await saved).toBe(true);
    const [name = ''] = copyNames(records);
    expect(JSON.stringify((await decode(records.get(name)!)).state)).toBe(before);
    const size = records.size;
    await desk.saves.now();
    expect(records.size).toBe(size + 1);
    await Promise.all([desk.saves.now(), desk.saves.now()]);
    expect(records.size).toBe(size + 1);
  });

  it('is not held up by a slow place: only the latest state waits', async () => {
    const records: Records = new Map();
    const desk = await openDesk([slow(records, 2)]);
    await desk.saves.begin();
    const answers = Array.from({ length: 12 }, () => {
      desk.app.tick();
      return desk.saves.save('hour');
    });
    expect(await Promise.all(answers)).toEqual(Array(12).fill(true));
    expect(copyNames(records)).toHaveLength(3);
    const next = await openDesk([drawer(records)]);
    await next.saves.goOn();
    expect(next.app.ctx.sim.state.tick).toBe(12);
  });

  it('is not overwritten by a world that somebody else puts on the screen', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    await desk.saves.begin();
    desk.app.ctx.newGame({ seed: 5 });
    expect(desk.saves.current.value).toBeNull();
    expect(await desk.saves.now()).toBe(false);
    desk.saves.leave();
    expect(copyNames(records)).toHaveLength(1);
    expect(desk.saves.snapshot()).toBeNull();
  });

  it('that is left for another one is saved first', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    const first = await desk.saves.begin({ name: 'First' });
    if (!first.ok) throw new Error(first.reason);
    for (let i = 0; i < 7; i++) desk.app.tick();
    await desk.saves.begin({ name: 'Second', game: { seed: 2 } });
    for (let i = 0; i < 3; i++) desk.app.tick();
    expect(await desk.saves.load(first.shop)).toEqual({ ok: true, repair: null });
    expect(desk.app.ctx.sim.state).toMatchObject({ seed: 1, tick: 7 });
    await settled();
    expect(desk.saves.shops.value.map(({ newest }) => [newest.name, newest.count])).toEqual([['First', 2], ['Second', 2]]);
  });

  it('can be opened as it was before, and nothing is lost by that', async () => {
    const desk = await openDesk([drawer(new Map())]);
    const begun = await desk.saves.begin();
    if (!begun.ok) throw new Error(begun.reason);
    for (let i = 0; i < 3; i++) await playAndSave(desk);
    const [, , older] = desk.saves.shops.value[0]!.copies;
    expect(await desk.saves.load(begun.shop, older!.count)).toEqual({ ok: true, repair: null });
    expect(desk.app.ctx.sim.state.tick).toBe(10);
    await playAndSave(desk, 1);
    expect(desk.saves.shops.value[0]!.copies.map(({ count, played }) => [count, played])).toEqual([[5, 1], [4, 3], [3, 2], [2, 1]]);
  });

  it('has room for four others', async () => {
    const desk = await openDesk([drawer(new Map())]);
    for (let i = 0; i < 5; i++) expect(await desk.saves.begin({ game: { seed: i } })).toMatchObject({ ok: true });
    const { current } = desk.saves;
    const [open, sim] = [current.value, desk.app.ctx.sim];
    expect(await desk.saves.begin({ game: { seed: 6 } })).toEqual({ ok: false, reason: 'full' });
    expect([current.value, desk.app.ctx.sim]).toEqual([open, sim]);
    expect(await desk.saves.remove(open!)).toEqual({ ok: true });
    expect(current.value).toBeNull();
    expect(await desk.saves.remove(open!)).toEqual({ ok: false, reason: 'not_found' });
    expect(await desk.saves.load(open!)).toEqual({ ok: false, reason: 'not_found' });
    expect(await desk.saves.begin({ game: { seed: 6 } })).toMatchObject({ ok: true });
  });

  it('is removed for good, even while it is being written', async () => {
    const records: Records = new Map();
    const desk = await openDesk([slow(records, 1)]);
    const begun = await desk.saves.begin();
    if (!begun.ok) throw new Error(begun.reason);
    for (let i = 0; i < 3; i++) {
      desk.app.tick();
      void desk.saves.save('hour');
    }
    expect(await desk.saves.remove(begun.shop)).toEqual({ ok: true });
    await settled();
    expect(records.size).toBe(0);
  });

  it('gets a name and a picture', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    await desk.saves.begin();
    const picture = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    desk.saves.setPicture(picture);
    expect(await desk.saves.rename('The Lantern')).toBe(true);
    expect(await desk.saves.rename('  ')).toBe(false);
    const next = await openDesk([drawer(records)]);
    expect(next.saves.shops.value[0]!.newest).toMatchObject({ name: 'The Lantern', picture });
    await next.saves.goOn();
    await playAndSave(next);
    expect(next.saves.shops.value[0]!.newest).toMatchObject({ name: 'The Lantern', picture });

    const console = quietConsole();
    next.saves.setPicture('https://example.com/shop.jpg');
    expect(console).toHaveBeenCalledOnce();
  });
});

describe('damage', () => {
  async function damagedShop(changes: number) {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    await desk.saves.begin();
    const hashes: string[] = [];
    for (let i = 0; i < 3; i++) hashes.unshift(await playAndSave(desk, 100));
    for (const name of copyNames(records).slice(0, changes)) spoil(records, name);
    return { records, hashes, next: await openDesk([drawer(records)]) };
  }

  it('costs one hour at most, and is said once', async () => {
    const { hashes, next, records } = await damagedShop(1);
    await next.saves.goOn();
    expect(hashState(next.app.ctx.sim.state)).toBe(hashes[1]);
    expect(next.said).toEqual(['The last save was damaged, so this is your shop as of Spring 1, 08:00.']);
    expect(next.saves.repaired.value).toMatchObject({ from: { count: 3 }, returned: null, words: next.said[0] });
    // It goes on from there, and the next time all is well.
    await playAndSave(next);
    const third = await openDesk([drawer(records)]);
    await third.saves.goOn();
    expect(third.saves.shops.value[0]!.newest.count).toBe(5);
    expect(third.said).toEqual([]);
  });

  it('of more than one copy is no worse', async () => {
    const { hashes, next } = await damagedShop(2);
    await next.saves.goOn();
    expect(hashState(next.app.ctx.sim.state)).toBe(hashes[2]);
    expect(next.said).toHaveLength(1);
  });

  it('of everything leaves the shop where it is and begins another one', async () => {
    const { records, next } = await damagedShop(4);
    const { id } = next.saves.shops.value[0]!;
    const [before, sim] = [new Map(records), next.app.ctx.sim];
    expect(await next.saves.load(id)).toEqual({ ok: false, reason: 'damaged' });
    expect(next.app.ctx.sim).toBe(sim);
    expect(records).toEqual(before);
    await next.saves.goOn();
    expect(next.said).toEqual(['Your old shop could not be opened. It is still there; this is a new one.']);
    expect(next.saves.shops.value).toHaveLength(2);
    // The new one is now the last one that was open.
    const third = await openDesk([drawer(records)]);
    await third.saves.goOn();
    expect(third.said).toEqual([]);
  });

  it('never reaches the game, wherever it is: 200 shops, each with one of its records spoiled', async () => {
    const { records } = await damagedShop(0);
    const names = [...records.keys()];
    const lengths = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const spoiled: Records = new Map(records);
      const name = names[i % names.length]!;
      const text = spoiled.get(name)!;
      const at = Math.floor((text.length * ((i * 37) % 200)) / 200);
      spoiled.set(name, i % 3 === 0 ? text.slice(0, at) : `${text.slice(0, at)}${text[at] === 'x' ? 'y' : 'x'}${text.slice(at + 1)}`);
      const desk = await openDesk([drawer(spoiled)]);
      const { id } = desk.saves.shops.value[0]!;
      const result = await desk.saves.load(id);
      expect(result.ok).toBe(true);
      const { tick } = desk.app.ctx.sim.state;
      expect([300, 200]).toContain(tick);
      expect(desk.said).toHaveLength(tick === 300 ? 0 : 1);
      expect(desk.app.ctx.log.errors()).toEqual([]);
      lengths.add(tick);
    }
    expect(lengths.size).toBe(2);
  });

  it('is not what a newer build has written: that is left alone', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    const begun = await desk.saves.begin();
    if (!begun.ok) throw new Error(begun.reason);
    const { state } = desk.app.ctx.sim;
    const later = { ...state, version: state.version + 1 } as WorldState;
    const header = headerFor(later, { shop: begun.shop, count: 2 });
    await desk.saves.library.write(header, await encode(header, JSON.stringify(later)));
    const before = new Map(records);
    const next = await openDesk([drawer(records)]);
    await next.saves.goOn();
    expect(next.said).toEqual(['This shop comes from a newer version of the game. Load the page again.']);
    expect(next.saves.current.value).toBeNull();
    expect(records).toEqual(before);
  });

  it('by a mistake in this build is written down, and the shop is kept', async () => {
    const records: Records = new Map();
    const desk = await openDesk([drawer(records)]);
    const begun = await desk.saves.begin();
    if (!begun.ok) throw new Error(begun.reason);
    const broken = { ...desk.app.ctx.sim.state, clock: null } as unknown as WorldState;
    const header = headerFor(desk.app.ctx.sim.state, { shop: begun.shop, count: 2 });
    await desk.saves.library.write(header, await encode(header, JSON.stringify(broken)));
    const console = quietConsole();
    const next = await openDesk([drawer(records)]);
    await next.saves.goOn();
    expect(console).toHaveBeenCalledOnce();
    expect(next.said).toHaveLength(1);
    expect(next.app.ctx.sim.state.clock.day).toBe(1);
  });
});

describe('a browser that keeps nothing', () => {
  it('is told about once, and the game goes on', async () => {
    const desk = await openDesk([locked(), drawer(new Map(), { id: 'memory', lasts: false })]);
    await desk.saves.goOn();
    await playAndSave(desk);
    expect(desk.saves.last.value).toMatchObject({ state: 'done', place: 'memory', lasts: false });
    expect(desk.said).toEqual(['This browser keeps nothing: the shop is gone when you close the page.']);
  });

  it('that has no place at all does not break anything', async () => {
    const desk = await openDesk([locked()]);
    expect(await desk.saves.begin()).toEqual({ ok: false, reason: 'not_kept' });
    expect(desk.saves.last.value.state).toBe('failed');
    // It is tried again, although nothing has changed.
    expect(await desk.saves.now()).toBe(false);
    expect(desk.app.ctx.log.errors()).toEqual([]);
  });

  it('may become full in the middle of the game', async () => {
    const records: Records = new Map();
    const desk = await openDesk([tight(records, 9000), drawer(new Map(), { id: 'memory', lasts: false })]);
    await desk.saves.begin();
    const picture = `data:image/jpeg;base64,${'A'.repeat(20_000)}`;
    desk.saves.setPicture(picture);
    await playAndSave(desk);
    expect(desk.saves.last.value.place).toBe('memory');
    expect(desk.said).toHaveLength(1);
    desk.saves.setPicture(null);
    await playAndSave(desk);
    expect(desk.saves.last.value.place).toBe('tight');
    const next = await openDesk([drawer(records)]);
    await next.saves.goOn();
    expect(next.app.ctx.sim.state.tick).toBe(20);
  });
});

describe('leaving', () => {
  it('writes the state of this very moment, before the call is over', async () => {
    const [big, quick]: Records[] = [new Map(), new Map()];
    const places = () => [drawer(big!), drawer(quick!, { writeNow: (name, text) => Boolean(quick!.set(name, text)) })];
    const desk = await openDesk(places());
    await desk.saves.begin();
    for (let i = 0; i < 33; i++) desk.app.tick();
    desk.saves.leave();
    const [atOnce, later] = [new Map(quick), new Map(big)];
    desk.saves.leave();
    expect(quick).toEqual(atOnce);

    // The page is closed before the proper copy is written.
    const next = await openDesk([drawer(later), drawer(atOnce)]);
    await next.saves.goOn();
    expect(next.app.ctx.sim.state.tick).toBe(33);
    expect(next.said).toEqual([]);

    // Or it was only hidden: then the note is gone in the end.
    await settled();
    expect([...quick!.keys()]).toEqual([]);
    expect(copyNames(big!)).toHaveLength(2);
  });

  it('for a new build goes on where the player stood', async () => {
    const desk = await openDesk([locked()]);
    await desk.saves.begin({ name: 'Harbour Lights' });
    desk.app.ctx.do({ type: 'player.pose', x: 3, z: -4, heading: 1, pitch: 0.2, crouched: true });
    desk.app.tick();
    const shopLeft = desk.saves.snapshot()!;
    const next = await openDesk([drawer(new Map())], { shopLeft });
    await next.saves.goOn();
    expect(next.app.ctx.sim.state.player).toMatchObject({ x: 3, z: -4, crouched: true });
    await settled();
    expect(next.saves.shops.value).toMatchObject([{ id: desk.saves.current.value, newest: { name: 'Harbour Lights' } }]);

    // What is of no use is not used.
    const third = await openDesk([drawer(new Map())], { shopLeft: shopLeft.slice(0, -9) });
    expect(await third.saves.comeBack()).toBe(false);
  });
});

describe('the same shop on two pages', () => {
  async function nextMillisecond(): Promise<void> {
    const now = Date.now();
    await vi.waitUntil(() => Date.now() > now, { interval: 1 });
  }

  /** Two pages that have opened the same copy of a shop. */
  async function twoPages() {
    const records: Records = new Map();
    const first = await openDesk([drawer(records)]);
    await first.saves.begin();
    await nextMillisecond();
    const second = await openDesk([drawer(records)]);
    await second.saves.goOn();
    await nextMillisecond();
    const shopsNow = async () => (await openDesk([drawer(records)])).saves.shops.value.map(({ newest: { name, played } }) => [name, played]);
    return { records, first, second, shopsNow };
  }
  const evening = async ({ app, saves }: Desk, seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) app.tick();
    const isSafe = await saves.save('evening');
    await nextMillisecond();
    return isSafe;
  };

  it('becomes two shops, and neither evening is lost', async () => {
    const { first, second, records, shopsNow } = await twoPages();
    const { value: id } = first.saves.current;
    expect(await evening(second, 7)).toBe(true);
    expect(await evening(first, 5)).toBe(true);
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 7], ['D. Quill · Provisions 2', 5]]);
    expect(first.said).toEqual(['Another page has saved this shop, too, so here it goes on as “D. Quill · Provisions 2”.']);
    expect(first.saves.shops.value).toHaveLength(2);
    expect(second.saves.current.value).toBe(id);
    expect(first.saves.current.value).not.toBe(id);
    // From then on they are out of each other's way.
    for (let i = 0; i < 6; i++) await Promise.all([evening(first, 1), evening(second, 1)]);
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 13], ['D. Quill · Provisions 2', 11]]);
    expect([first.said.length, second.said.length]).toEqual([1, 0]);

    // Somebody opens the second one twice as well.
    const third = await openDesk([drawer(records)]);
    await third.saves.load(first.saves.current.value!);
    await nextMillisecond();
    await evening(first, 1);
    await evening(third, 2);
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 13], ['D. Quill · Provisions 2', 12], ['D. Quill · Provisions 3', 13]]);
  });

  it('stays one if somebody only had a look at one of them', async () => {
    const { first, second, shopsNow } = await twoPages();
    // A second page is opened, and closed again.
    second.app.tick();
    second.saves.leave();
    second.app.tick();
    second.saves.leave();
    await settled();
    await nextMillisecond();
    expect(await evening(first, 5)).toBe(true);
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 5]]);
    // An old page is looked at long after the shop went on elsewhere.
    for (let i = 0; i < 10; i++) second.app.tick();
    second.saves.leave();
    await settled();
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 5]]);
    // But whoever goes on there after that has a shop.
    expect(await second.saves.now()).toBe(true);
    expect(await shopsNow()).toEqual([['D. Quill · Provisions', 5], ['D. Quill · Provisions 2', 1]]);
    expect([first.said.length, second.said.length]).toEqual([0, 1]);
  });

  it('is not suspected if a slow place has taken a copy after all', async () => {
    const records: Records = new Map();
    const late = drawer(records);
    let isLate = false;
    // Says that it failed, and does it all the same.
    const place = { ...late, write: async (name: string, text: string) => (await late.write(name, text), isLate ? Promise.reject(new Error('Too late')) : undefined) };
    const desk = await openDesk([place, drawer(new Map(), { id: 'memory', lasts: false })]);
    await desk.saves.begin();
    await nextMillisecond();
    isLate = true;
    await playAndSave(desk);
    isLate = false;
    await playAndSave(desk);
    expect(desk.saves.shops.value).toHaveLength(1);
    expect(desk.said.filter((words) => words.includes('page has'))).toEqual([]);
  });
});

describe('a shop as text', () => {
  it('goes through a letter and becomes a shop of its own', async () => {
    const desk = await openDesk([drawer(new Map())]);
    const begun = await desk.saves.begin({ name: 'Harbour Lights' });
    if (!begun.ok) throw new Error(begun.reason);
    for (let i = 0; i < 5; i++) desk.app.tick();
    const exported = await desk.saves.exportText(begun.shop);
    if (!exported.ok) throw new Error(exported.reason);
    const letter = `Dear Bram,\n\nhere it is:\n> ${exported.text.replace(/(.{76})/g, '$1\r\n> ')}\nYours, Dot. PS: 3.50 for the milk`;
    const other = await openDesk([drawer(new Map())]);
    await other.saves.begin();
    const { current } = other.saves;
    const open = current.value;
    const imported = await other.saves.importText(letter);
    if (!imported.ok) throw new Error(imported.reason);
    expect(current.value).toBe(open);
    expect(await other.saves.load(imported.shop)).toEqual({ ok: true, repair: null });
    expect(hashState(other.app.ctx.sim.state)).toBe(hashState(desk.app.ctx.sim.state));
    expect(other.saves.shops.value.map(({ newest }) => newest.name)).toEqual(['D. Quill · Provisions', 'Harbour Lights']);

    expect(await other.saves.importText(exported.text.slice(0, -40))).toEqual({ ok: false, reason: 'no_text' });
    expect(await other.saves.importText('two pints of milk')).toEqual({ ok: false, reason: 'no_text' });
    expect(await other.saves.importText('')).toEqual({ ok: false, reason: 'no_text' });
    expect(await other.saves.exportText('nobody')).toEqual({ ok: false, reason: 'not_found' });
  });
});

it('a state that was opened belongs to the game alone', async () => {
  const { state } = startPreset('week2');
  const text = await encode(headerFor(state), JSON.stringify(state));
  const sim = loadSim((await decode(text)).state as unknown as WorldState);
  sim.tick();
  expect((await decode(text)).state).toEqual(state);
});
