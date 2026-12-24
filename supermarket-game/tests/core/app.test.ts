import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, type App, type Module } from '../../src/app';
import { createSettings } from '../../src/settings';
import { HOUR } from '../../src/shared/calendar';
import { hashState } from '../../src/sim/kernel';
import { createTestApi } from '../../src/test/api';

// Modules add to both. That this file is accepted by the compiler is part of the test.
declare module '../../src/app' {
  interface Ctx {
    bell: { rung: number };
  }
}
declare module '../../src/test/api' {
  interface TestApi {
    ring(): void;
  }
}

async function startWith(...modules: Module[]): Promise<App> {
  const app = createApp({ modules, game: { seed: 1 }, settings: createSettings(null), root: {} as HTMLElement });
  await app.start();
  return app;
}

/** A module that writes down what it is told. */
function diary(lines: string[], id = 'diary'): Module {
  return {
    id,
    init: () => void lines.push(`${id} init`),
    reset: ({ sim }) => void lines.push(`${id} reset ${sim.state.seed}`),
    tick: ({ sim }) => void lines.push(`${id} tick ${sim.state.tick}`),
    event: (_, event) => void lines.push(`${id} ${event.type}${event.type === 'phase.changed' ? ` ${event.to}` : ''}`),
    pause: (_, paused) => void lines.push(`${id} ${paused ? 'paused' : 'goes on'}`),
  };
}

afterEach(() => void vi.unstubAllGlobals());
afterEach(() => void vi.restoreAllMocks());

describe('the main loop', () => {
  it.each([7, 24, 30, 60, 144, 1000])('makes ten ticks a second from %i pictures', async (fps) => {
    const alphas: number[] = [];
    const { ctx, frame } = await startWith({ id: 'watch', frame: (_, __, alpha) => void alphas.push(alpha) });
    for (let i = 0; i < fps * 10; i++) frame(1 / fps);
    expect(ctx.sim.state.tick).toBe(100);
    expect(alphas).toHaveLength(fps * 10);
    expect(alphas.every((alpha) => alpha >= 0 && alpha < 1)).toBe(true);
  });

  it('goes on where it was after a long picture, instead of jumping', async () => {
    const { ctx, frame } = await startWith();
    frame(60);
    expect(ctx.sim.state.tick).toBe(5);
  });

  it('stands still until there is no reason left to pause', async () => {
    const lines: string[] = [];
    const steps: number[] = [];
    const { ctx, frame } = await startWith({ ...diary(lines), tick: undefined, frame: (_, dt) => void steps.push(dt) });
    ctx.pause('menu');
    ctx.pause('hidden');
    ctx.resume('menu');
    frame(1);
    expect([ctx.paused, ctx.sim.state.tick]).toEqual([true, 0]);
    ctx.resume('hidden');
    ctx.resume('hidden');
    frame(0.25);
    expect([ctx.paused, ctx.sim.state.tick]).toEqual([false, 2]);
    expect(steps).toEqual([0, 0.25]);
    expect(lines.slice(2)).toEqual(['diary paused', 'diary goes on']);
  });

  it('follows the pictures of the browser, and stops doing so', async () => {
    const pictures: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (picture: FrameRequestCallback) => pictures.push(picture));
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { ctx, live } = await startWith();
    live(true);
    pictures[0]!(990);
    pictures[1]!(1200);
    expect(ctx.sim.state.tick).toBe(2);
    live(false);
    expect(cancel).toHaveBeenLastCalledWith(3);
  });
});

describe('modules', () => {
  it('are set up one after the other, then shown the world', async () => {
    const lines: string[] = [];
    const slow: Module = { ...diary(lines, 'slow'), init: async () => { await Promise.resolve(); lines.push('slow init'); } };
    await startWith(slow, diary(lines, 'quick'));
    expect(lines).toEqual(['slow init', 'quick init', 'slow reset 1', 'quick reset 1']);
  });

  it('hear events in order, all of them the first before one the second, and before the tick is announced', async () => {
    const lines: string[] = [];
    const hasty: Module = {
      ...diary(lines, 'hasty'),
      event(ctx, event) {
        lines.push(`hasty ${event.type}`);
        if (event.type === 'phase.changed' && event.to === 'open') ctx.do({ type: 'shop.close' });
      },
    };
    const { ctx, tick } = await startWith(hasty, diary(lines, 'calm'));
    lines.length = 0;
    ctx.do({ type: 'shop.open' });
    expect(lines).toEqual(['hasty phase.changed', 'calm phase.changed open', 'hasty phase.changed', 'calm phase.changed closing']);
    lines.length = 0;
    tick();
    expect(lines.slice(0, 2)).toEqual(['hasty phase.changed', 'calm phase.changed evening']);
    expect(lines.slice(-2)).toEqual(['hasty tick 1', 'calm tick 1']);
  });

  it('offer something to each other and to scripts', async () => {
    const bell: Module = {
      id: 'bell',
      init(ctx) {
        ctx.bell = { rung: 0 };
        if (ctx.test) ctx.test.ring = () => void ctx.bell.rung++;
      },
    };
    const app = createApp({ modules: [bell], game: { seed: 1 }, settings: createSettings(null), root: {} as HTMLElement });
    const api = createTestApi(app);
    app.ctx.test = api;
    await app.start();
    api.ring();
    expect(app.ctx.bell.rung).toBe(1);
  });

  it('do not stop each other with their mistakes, which are written down once', async () => {
    const console = vi.spyOn(globalThis.console, 'error').mockReturnValue();
    const fail = () => {
      throw new RangeError('no glue');
    };
    const lines: string[] = [];
    const broken: Module = { id: 'broken', init: fail, reset: fail, tick: fail, frame: fail, event: fail };
    const { ctx, frame } = await startWith(broken, diary(lines));
    frame(0.2);
    ctx.do({ type: 'shop.open' });
    expect(lines).toEqual(['diary init', 'diary reset 1', 'diary tick 1', 'diary tick 2', 'diary phase.changed open']);
    expect(ctx.log.errors()).toEqual([
      'broken.init: RangeError: no glue',
      'broken.reset: RangeError: no glue',
      'broken.tick: RangeError: no glue (2 times)',
      'broken.frame: RangeError: no glue',
      'broken.event: RangeError: no glue',
    ]);
    expect(console).toHaveBeenCalledTimes(5);
  });

  it('see a new game only when it is ready', async () => {
    const lines: string[] = [];
    const { ctx } = await startWith(diary(lines));
    const before = ctx.sim;
    ctx.do({ type: 'shop.open' });
    lines.length = 0;
    ctx.newGame({ seed: 2 }, (sim) => {
      sim.do({ type: 'shop.open' });
      sim.tick();
      expect(ctx.sim).toBe(before);
    });
    expect(lines).toEqual(['diary reset 2']);
    expect(ctx.sim.state.tick).toBe(1);
    expect(ctx.log.events()).toEqual([]);
  });
});

describe('the test API', () => {
  it('lets time pass, with pictures or without', async () => {
    let pictures = 0;
    const app = await startWith({ id: 'camera', frame: () => void pictures++ });
    const api = createTestApi(app);
    await api.advance(1);
    expect([pictures, api.state().tick]).toEqual([30, 10]);
    await api.advance(0.5, { fps: 60 });
    expect([pictures, api.state().tick]).toEqual([60, 15]);
    await api.advance(100, { fps: 0 });
    expect([pictures, api.state().tick]).toEqual([61, 1015]);
    await api.advance(0);
    expect([pictures, api.state().tick]).toEqual([62, 1015]);
  });

  it('begins situations, saves them and goes on from there', async () => {
    const app = await startWith();
    const api = createTestApi(app);
    api.newGame({ preset: 'slice', seed: 7, bot: true });
    expect(api.state()).toMatchObject({ seed: 7, clock: { day: 2 }, player: { bot: true } });
    expect(Object.keys(api.state().shop.furniture)).toHaveLength(16);
    api.do({ type: 'shop.open' });
    await api.advance(30, { fps: 0 });
    const saved = api.save();
    await api.advance(30, { fps: 0 });
    const later = hashState(api.state());
    api.load(saved);
    expect(api.state().tick).toBe(300);
    await api.advance(30, { fps: 0 });
    expect(hashState(api.state())).toBe(later);
    expect(() => api.newGame({ preset: 'moon' })).toThrow('no preset "moon", only day1, slice');
  });

  it('remembers events, tells the time and turns the head', async () => {
    const api = createTestApi(await startWith());
    api.newGame({ visitors: 0 });
    api.do({ type: 'shop.open' });
    await api.advance(41);
    expect(api.events().map(({ type }) => type)).toEqual(['phase.changed', 'hour.struck']);
    expect(api.events(100)).toEqual([{ type: 'hour.struck', tick: 400, hour: 9 }]);
    api.hour(17.5);
    expect(api.state().clock.time).toBe(17.5 * HOUR);

    api.player.place(4, -3, 0);
    api.player.lookAt(5, 1.62, -3);
    expect(api.state().player).toMatchObject({ x: 4, z: -3, heading: Math.PI / 2, pitch: 0 });
    api.player.lookAt(4, 0.62, -4);
    expect(api.state().player).toMatchObject({ heading: Math.PI, pitch: -Math.PI / 4 });
    expect(api.errors()).toEqual([]);
  });
});
