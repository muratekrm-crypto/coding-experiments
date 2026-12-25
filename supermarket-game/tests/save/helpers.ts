/** Places that behave badly, and a page that saves into them. */
import { vi } from 'vitest';
import { createApp, type App, type Module } from '../../src/app';
import type { Library } from '../../src/save/library';
import { openMemory } from '../../src/save/places/memory';
import type { Place } from '../../src/save/places/place';
import { createSaves, type SavesInside } from '../../src/save/saves';
import { factsOf, type Header } from '../../src/save/header';
import { createSettings } from '../../src/settings';
import type { WorldState } from '../../src/sim/types';

export type Records = Map<string, string>;

/** Like the memory, but as if it were kept: `records` outlives the page. */
export function drawer(records: Records, changes: Partial<Place> = {}): Place {
  return { ...openMemory(records), id: 'drawer', lasts: true, patience: 200, ...changes };
}

/** Refuses everything. */
export function locked(): Place {
  const refuse = () => Promise.reject(new Error('Access is denied'));
  return { ...openMemory(), id: 'locked', lasts: true, read: refuse, write: refuse, remove: refuse, names: refuse };
}

/** Has room for so many characters in all. */
export function tight(records: Records, room: number): Place {
  const place = drawer(records, { id: 'tight' });
  return {
    ...place,
    async write(name, text) {
      const others = [...records].reduce((sum, [key, value]) => sum + (key === name ? 0 : value.length), 0);
      if (others + text.length > room) throw new Error('QuotaExceededError');
      return place.write(name, text);
    },
  };
}

/** Takes its time for every call. */
export function slow(records: Records, milliseconds: number, changes: Partial<Place> = {}): Place {
  const place = drawer(records, { id: 'slow', ...changes });
  const wait = () => new Promise((resolve) => setTimeout(resolve, milliseconds));
  return {
    ...place,
    read: async (name) => (await wait(), place.read(name)),
    write: async (name, text) => (await wait(), place.write(name, text)),
    remove: async (name) => (await wait(), place.remove(name)),
    names: async () => (await wait(), place.names()),
  };
}

/** Changes so many records, and then no more, as if the page had been closed. */
export function mortal(records: Records, changes: number): Place {
  const place = drawer(records);
  let left = changes;
  const live = () => (left-- > 0 ? Promise.resolve() : Promise.reject(new Error('gone')));
  return { ...place, write: (name, text) => live().then(() => place.write(name, text)), remove: (name) => live().then(() => place.remove(name)) };
}

export interface Desk {
  app: App;
  saves: SavesInside;
  /** What the player was told. */
  said: string[];
}

/** A page with a shop on it, and `places` in this order. */
export async function openDesk(places: Place[], { shopLeft, now = Date.now }: { shopLeft?: string; now?: () => number } = {}): Promise<Desk> {
  const said: string[] = [];
  let saves: SavesInside | undefined;
  const module: Module = {
    id: 'saving',
    init(ctx) {
      saves = createSaves({
        ctx,
        say: (words) => void said.push(words),
        rest: async () => undefined,
        open: async (library: Library) => {
          for (const place of places) await library.add(place);
        },
        takeShopLeft: () => shopLeft ?? null,
        warns: true,
        now,
      });
    },
    reset: () => saves?.worldChanged(),
  };
  const app = createApp({ modules: [module], game: { seed: 1 }, settings: createSettings(null), root: {} as HTMLElement });
  await app.start();
  await saves!.ready;
  const desk = { app, saves: saves!, said };
  desks.push(desk);
  return desk;
}

let copies = 0;

/** A header as the game would write it. */
export function headerFor(state: WorldState, changes: Partial<Header> = {}): Header {
  return { ...factsOf(state), shop: 'corner', name: 'D. Quill · Provisions', begun: 1000, at: 2000 + ++copies, count: 1, why: 'asked', picture: null, ...changes };
}

/** Every page that was opened here. */
const desks: Desk[] = [];

/** Lets everything happen that is on its way. */
export async function settled(): Promise<void> {
  const aWhile = async () => {
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve));
  };
  await aWhile();
  // On a busy machine it takes longer than that to pack a copy.
  while (desks.some(({ saves }) => saves.last.value.state === 'busy')) await aWhile();
}

/** Another letter somewhere in the middle. */
export function spoil(records: Records, name: string): void {
  const text = records.get(name);
  if (!text) throw new Error(`There is no ${name}`);
  const at = Math.floor(text.length * 0.7);
  records.set(name, text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1));
}

/** Names of the records of copies, the latest first. */
export function copyNames(records: Records): string[] {
  const count = (name: string) => Number(/\/(\d+)-/.exec(name)?.[1]);
  return [...records.keys()].filter((name) => name.startsWith('copy/')).toSorted((a, b) => count(b) - count(a));
}

/** The one line that a mistake writes to the console, for tests that make one. */
export function quietConsole() {
  return vi.spyOn(globalThis.console, 'error').mockReturnValue();
}
