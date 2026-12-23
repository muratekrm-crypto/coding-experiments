/** When the game saves by itself. The page is a sketch: events, an address and a localStorage. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, type App, type Module } from '../../src/app';
import { createSaving } from '../../src/save/module';
import { createSettings } from '../../src/settings';
import { HOUR } from '../../src/shared/calendar';
import { settled } from './helpers';

let kept: Map<string, string>;
let page: EventTarget & { hidden: boolean };
let said: string[];

beforeEach(() => {
  kept = new Map();
  page = Object.assign(new EventTarget(), { hidden: false });
  said = [];
  vi.stubGlobal('document', page);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('addEventListener', () => undefined);
  const localStorage = {
    get length() {
      return kept.size;
    },
    key: (i: number) => [...kept.keys()][i] ?? null,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, text: string) => void kept.set(key, text),
    removeItem: (key: string) => void kept.delete(key),
  };
  // Without an IndexedDB: the next place gets its turn.
  vi.stubGlobal('window', { localStorage });
});
afterEach(() => void vi.unstubAllGlobals());
afterEach(() => void vi.restoreAllMocks());

const paper: Module = { id: 'paper', init: (ctx) => void (ctx.ui = { slip: ({ text }: { text: string }) => said.push(text) } as never) };

/** Nobody comes in who could keep the shop open after seven. */
async function openPage(): Promise<App> {
  const app = createApp({ modules: [paper, createSaving()], game: { seed: 1, visitors: 0 }, settings: createSettings(null), root: {} as HTMLElement });
  await app.start();
  await app.ctx.save.goOn();
  return app;
}

const written = (app: App) => app.ctx.save.shops.value[0]!.copies.map(({ why, time }) => `${why} ${time / HOUR}`);

it('at each open hour, in the evening, and when nobody looks', async () => {
  const app = await openPage();
  expect(app.ctx.save.last.value).toMatchObject({ place: 'local_storage', lasts: true });
  const { ctx, tick } = app;
  expect(written(app)).toEqual(['begun 8']);
  ctx.do({ type: 'shop.open' });
  for (let i = 0; i < 800; i++) {
    tick();
    // Resolves when everything that is on its way is written; there is nothing new to write.
    if (i === 399) await ctx.save.now();
  }
  await ctx.save.now();
  expect(written(app)).toEqual(['hour 10', 'hour 9', 'begun 8']);
  ctx.do({ type: 'clock.set', time: 18.5 * HOUR });
  while (ctx.sim.state.clock.phase !== 'evening') tick();
  await ctx.save.now();
  // The strike of seven and the evening come in the same moment and are one copy.
  expect(written(app)[0]).toMatch(/^evening 19/);
  // The day is closed in what was written.
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  const next = await openPage();
  vi.stubGlobal('document', page);
  expect(next.ctx.sim.state.money.books).toHaveLength(1);

  ctx.do({ type: 'day.end' });
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  expect([...kept.keys()].some((name) => name.includes('/note/'))).toBe(true);
  await ctx.save.now();
  expect(written(app)[0]).toBe('left 8');
  await vi.waitFor(() => expect([...kept.keys()].some((name) => name.includes('/note/'))).toBe(false));
  expect(said).toEqual([]);
  expect(ctx.log.errors()).toEqual([]);
});

it('every few minutes, even while the clock stands still', async () => {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const app = await openPage();
  for (let minute = 0; minute < 7; minute++) {
    now += 61_000;
    app.frame(0.1);
    await vi.waitFor(() => expect(app.ctx.save.shops.value[0]!.newest.count).toBe(1 + Math.floor((minute + 1) / 3)));
  }
  expect(written(app)).toEqual(['meanwhile 8', 'meanwhile 8', 'begun 8']);
  // While the game is paused there is nothing new.
  app.ctx.pause('menu');
  now += 600_000;
  app.frame(0.1);
  await settled();
  expect(app.ctx.save.shops.value[0]!.newest.count).toBe(4);
});
