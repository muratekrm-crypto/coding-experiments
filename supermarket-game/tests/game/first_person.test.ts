/** The whole of it, picture by picture: nothing lags behind the hand, and the simulation hears of it once per tick. */
import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx, Module } from '../../src/app';
import { frontOf } from '../../src/sim/state/shop';
import type { Command } from '../../src/sim/types';
import { startLab, SIZE, type Lab } from './lab';

/** A picture that only remembers what it was told in each frame. */
function screen() {
  const camera = new PerspectiveCamera(58, 16 / 9, 0.05, 100);
  const seen: { heading: number; pitch: number; x: number; y: number; z: number; fov: number; marked: string | null }[] = [];
  let pose: ((eye: PerspectiveCamera) => void) | null = null;
  let marked: string | null = null;
  const view = {
    eye: camera,
    camera: { use: (next: typeof pose) => void (pose = next) },
    goods: { mark: (target: { slot?: string } | null) => void (marked = target?.slot ?? null), hold: () => undefined, unit: () => null },
    furniture: { get: () => undefined }, doors: { get: () => undefined },
    look: { material: () => ({}) }, solids: { add: () => ({ show: () => undefined, move: () => undefined, remove: () => undefined }) },
  };
  const module: Module = {
    id: 'view',
    init: (ctx) => void (ctx.view = view as unknown as Ctx['view']),
    frame() {
      pose?.(camera);
      const { x, y, z } = camera.position;
      seen.push({ heading: camera.rotation.y - Math.PI, pitch: camera.rotation.x, x, y, z, fov: camera.fov, marked });
    },
  };
  return { module, seen, get last() { return seen.at(-1); } };
}

/** All commands, in order. */
function listenTo(lab: Lab): Command[] {
  const commands: Command[] = [];
  const { sim } = lab.app.ctx;
  const run = sim.do.bind(sim);
  Object.assign(sim, { do: (command: Command) => (commands.push(command), run(command)) });
  return commands;
}

describe('from the hand to the picture', () => {
  it('the first picture after a movement of the mouse shows all of it', async () => {
    const picture = screen();
    const lab = await startLab('slice', [picture.module]);
    lab.run(0.2);
    const before = picture.last?.heading ?? 0;
    lab.move(120, -40);
    lab.frame();
    expect(picture.last?.heading).toBeCloseTo(before - 120 * 0.0021, 6);
    expect(picture.last?.pitch).toBeCloseTo(40 * 0.0021, 6);
    lab.frame();
    // And nothing is left for the next one.
    expect(picture.last?.heading).toBeCloseTo(before - 120 * 0.0021, 6);
  });

  it('the first picture after a key shows a step, a crouch, an outline and what a press has changed', async () => {
    const picture = screen();
    const lab = await startLab('slice', [picture.module]);
    lab.place(4.4, -1.4);
    lab.run(0.2);
    const before = { ...picture.last };
    lab.down('KeyD');
    lab.frame();
    expect(picture.last?.x).not.toBe(before.x);
    lab.up('KeyD');
    lab.down('KeyC');
    lab.frame();
    expect(picture.last?.y).toBeLessThan((before.y ?? 0) - 0.005);
    lab.up('KeyC');

    const shelf = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf');
    if (!shelf) throw new Error('No shelf');
    const front = frontOf(shelf, 1, 0);
    lab.place(front.x + 1.2, front.z);
    lab.run(0.5);
    lab.lookAt(front.x, 1.6, front.z);
    lab.run(0.3);
    expect(picture.last?.marked).toBeNull();
    const down = Math.atan2(front.y + 0.1 - lab.player.eye.y, 1.2);
    lab.move(0, (lab.player.pose.pitch - down) / 0.0021);
    lab.frame();
    expect(picture.last?.marked).toBe(`${shelf.id}:1:0`);
    expect(lab.prompt?.title).toBe('Sweetcorn');
  });

  it('with a free cursor the aim is under it in the same picture, and the view stays', async () => {
    const picture = screen();
    const lab = await startLab('slice', [picture.module]);
    const shelf = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf');
    if (!shelf) throw new Error('No shelf');
    const front = frontOf(shelf, 1, 0);
    lab.place(front.x + 1.3, front.z, { x: front.x, y: 1.2, z: front.z });
    lab.mode = 'free';
    lab.run(0.3);
    const before = { ...picture.last };
    lab.cursor(SIZE.width / 2, SIZE.height * 0.8);
    lab.frame();
    expect(picture.last?.marked).toBe(`${shelf.id}:1:0`);
    expect(picture.last?.pitch).toBeCloseTo(before.pitch ?? 0, 6);
  });

  it('changing between lock and free cursor never makes the view jump', async () => {
    const picture = screen();
    const lab = await startLab('slice', [picture.module]);
    lab.cursor(1500, 100);
    lab.run(0.1);
    for (let i = 0; i < 6; i++) {
      const before = { ...picture.last };
      lab.tap('KeyF', 1 / 60);
      expect(Math.abs((picture.last?.heading ?? 0) - (before.heading ?? 0))).toBeLessThan(0.02);
      expect(Math.abs((picture.last?.pitch ?? 0) - (before.pitch ?? 0))).toBeLessThan(0.02);
      lab.run(0.2);
    }
  });

  it('goes at 30 and at 144 pictures a second to the same place', async () => {
    const walkAt = async (fps: number) => {
      const lab = await startLab();
      lab.place(4.4, -1.2);
      lab.down('KeyW');
      for (let i = 0; i < fps; i++) lab.frame(1 / fps);
      lab.up('KeyW');
      for (let i = 0; i < fps / 2; i++) lab.frame(1 / fps);
      return lab.player.pose.z;
    };
    expect(await walkAt(30)).toBeCloseTo(await walkAt(144), 1);
  });
});

describe('with the simulation', () => {
  it('tells it once per tick where one is, and right before a command', async () => {
    const lab = await startLab();
    lab.place(4.4, -1.2);
    const commands = listenTo(lab);
    lab.down('KeyW');
    lab.run(1);
    const poses = commands.filter(({ type }) => type === 'player.pose');
    expect(poses.length).toBeGreaterThanOrEqual(9);
    expect(poses.length).toBeLessThanOrEqual(11);
    // In the state it is never older than one picture before the tick.
    expect(Math.abs(lab.state.player.z - lab.player.pose.z)).toBeLessThan(0.3);
    commands.length = 0;
    lab.up('KeyW');
    lab.run(1);
    commands.length = 0;
    lab.run(1);
    expect(commands).toEqual([]);
  });

  it('is where a load, a test or a scene puts it, without gliding there', async () => {
    const lab = await startLab();
    lab.down('KeyW');
    lab.run(0.5);
    lab.app.ctx.do({ type: 'player.pose', x: 1, z: -8, heading: 1, pitch: 0.2, crouched: true });
    lab.frame();
    expect(lab.player.pose).toMatchObject({ heading: 1, pitch: 0.2, crouched: true });
    expect(Math.hypot(lab.player.pose.x - 1, lab.player.pose.z + 8)).toBeLessThan(0.05);
    expect(lab.player.eye.y).toBeCloseTo(1.05, 1);
  });

  it('does nothing while paused or while a page has the mouse', async () => {
    const lab = await startLab();
    lab.place(4.4, -1.2);
    const { z } = lab.player.pose;
    lab.page(true);
    lab.down('KeyW');
    lab.down('MouseLeft');
    lab.run(0.5);
    expect(lab.player.pose.z).toBe(z);
    lab.page(false);
    lab.run(0.5);
    // Nothing of it is left over.
    expect(lab.player.pose.z).toBe(z);
  });
});

describe('with a free cursor', () => {
  it('two fingers over a price tag change the price, and elsewhere turn the view', async () => {
    const lab = await startLab();
    lab.mode = 'free';
    const shelf = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf');
    if (!shelf) throw new Error('No shelf');
    const front = frontOf(shelf, 1, 0);
    lab.place(front.x + 1, front.z, { x: front.x, y: front.y - 0.02, z: front.z });
    lab.run(0.1);
    expect(lab.player.aim?.target.kind).toBe('tag');
    const { heading, pitch } = lab.player.pose;
    lab.events.length = 0;
    lab.turn(2);
    lab.run(0.3);
    expect(lab.events.map(({ type }) => type)).toContain('price.changed');
    expect(lab.player.pose.pitch).toBeCloseTo(pitch, 5);
    lab.lookAt(front.x + 1, 2.3, front.z + 3);
    lab.run(0.3);
    const { pitch: up } = lab.player.pose;
    lab.turn(-2);
    lab.run(0.5);
    expect(lab.player.pose.pitch).toBeLessThan(up - 0.05);
    expect(lab.player.pose.heading).not.toBe(heading);
  });

  it('the right button turns the view when it is moved, and any button does where it has nothing to do', async () => {
    const lab = await startLab();
    lab.mode = 'free';
    lab.place(4.4, -1.2, { x: 4.4, y: 1.8, z: -5 });
    for (const button of ['MouseRight', 'MouseLeft']) {
      lab.cursor(800, 450);
      lab.run(0.1);
      const { heading } = lab.player.pose;
      lab.down(button);
      lab.frame();
      for (let i = 0; i < 10; i++) {
        lab.move(20, 0);
        lab.frame();
      }
      expect(Math.abs(lab.player.pose.heading - heading), button).toBeGreaterThan(0.5);
      lab.up(button);
      lab.frame();
      const now = lab.player.pose.heading;
      lab.move(20, 0);
      lab.frame();
      expect(lab.player.pose.heading, button).toBe(now);
    }
  });
});

describe('speed', () => {
  it('less than 0.3 ms per picture in the largest shop', async () => {
    const lab = await startLab('full_shop');
    // Only this module: the simulation has its own limit.
    const { frame, ctx } = lab.app;
    lab.down('KeyW');
    for (let i = 0; i < 300; i++) frame(1 / 60);
    const times: number[] = [];
    for (let i = 0; i < 900; i++) {
      lab.move(9, i % 60 < 30 ? 3 : -3);
      const tick = ctx.sim.state.tick;
      const start = performance.now();
      frame(1 / 60);
      if (ctx.sim.state.tick === tick) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const middle = times[Math.floor(times.length / 2)] ?? Infinity;
    // The machine is shared: the middle is ours, the slowest ones are others'.
    expect(middle).toBeLessThan(0.3);
  });
});
