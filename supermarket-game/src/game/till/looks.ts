/**
 * Where a customer looks while they are served. Something that concerns them comes first: the sum, the stamp, whoever has just
 * made a mistake. In between the eyes go from the goods to the till and to whoever serves, and now and then where they like;
 * after a long wait, or with a line behind them, rather to the clock and over the shoulder. What the hands are at, people look at by themselves: src/render/people/gaze.ts.
 */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import { furniture } from '../../data/index';
import type { Point } from '../../shared/grid';
import { createRng, pick, range } from '../../shared/rng';
import { servedAt, type TillState, type Visit } from '../../sim/state/tills';
import type { Desk } from './desk';

export type Look = 'you' | 'glass' | 'till' | 'stamp' | 'clock' | 'next';

export interface Looks {
  /** For so many seconds, from `after` on. */
  look(customer: number, at: Look, seconds: number, after?: number): void;
  frame(dt: number, till: TillState | undefined): void;
  forget(): void;
}

/** On the counter, in metres of its own. */
const POINTS: Readonly<Record<Exclude<Look, 'you' | 'clock' | 'next'>, readonly [number, number, number]>> = { glass: [0.1, 0.96, -0.14], stamp: [0.122, 0.93, 0.105], till: [0.998, 1.21, 0.238] };
/** How often the eyes go where if nothing happens, in tenths. The rest of the time they are free. */
const OFTEN: readonly (Look | null)[] = ['glass', 'glass', 'glass', 'till', 'till', 'you', 'you', 'next', null, null];
/** The same for whoever has shown already that it takes too long, or has so many people behind them. */
const RESTLESS: readonly (Look | null)[] = ['clock', 'clock', 'next', 'next', 'glass', 'till', 'you', 'you', 'you', null];
const LINE = 2;
const CLOCK = furniture.get('wall_clock');
/** Metres above the floor at which one looks at somebody. */
const FACE = 1.5;
/** Seconds that such a look lasts, at least and at most. */
const LASTS: readonly [number, number] = [0.7, 2.2];
/** A new customer says good morning with the eyes at least. */
const GREETS = { after: 0.12, seconds: 0.9 };

export function createLooks(ctx: Ctx, desk: Desk): Looks {
  const due: { customer: number; at: Look; seconds: number; left: number }[] = [];
  /** Whom somebody told to look at something. */
  let now: { customer: number; at: Look; left: number } | null = null;
  /** What the eyes are on in between, and how much longer. */
  let idle: { customer: number; at: Look | null; left: number } | null = null;
  let served = 0;
  const dice = createRng(desk.id, 'looks');
  const point = new Vector3();
  const matrix = new Matrix4();

  /** The clock on the wall that is nearest to the counter. Without one they look where they like. */
  function findClock(): boolean {
    const { x, z } = desk.piece;
    let far = Infinity;
    for (const piece of Object.values(ctx.sim.state.shop.furniture)) {
      const away = piece.kind === CLOCK.id ? Math.hypot(piece.x - x, piece.z - z) : Infinity;
      if (away >= far) continue;
      far = away;
      point.set(piece.x, (CLOCK.bottom ?? 0) + CLOCK.h / 2, piece.z);
    }
    return far < Infinity;
  }

  /** Whoever stands behind them, and how many there are. */
  function lineBehind(customer: number): { next: Point | undefined; count: number } {
    const { bodies, tills, walking } = ctx.sim.state;
    const line = walking.queues[desk.id]?.line ?? [];
    const next = tills[desk.id]?.visits.find((visit) => visit.customer !== customer && visit.stage !== 'goodbye')?.customer ?? line.find(({ id }) => id !== customer)?.id;
    return { next: next === undefined ? undefined : bodies[next], count: line.filter(({ id }) => id !== customer).length };
  }

  function findNext(customer: number): boolean {
    const { next } = lineBehind(customer);
    if (next) point.set(next.x, FACE, next.z);
    return next !== undefined;
  }

  function send(customer: number, at: Look | null): void {
    if (at === null || (at === 'clock' && !findClock()) || (at === 'next' && !findNext(customer))) return ctx.view.people?.lookAt(customer, null);
    if (at === 'you') point.copy(ctx.player.eye);
    else if (at !== 'clock' && at !== 'next') point.setFromMatrixPosition(desk.lay(...POINTS[at], 0, matrix));
    ctx.view.people?.lookAt(customer, point);
  }

  function between({ customer, signs }: Visit, dt: number): void {
    const { state } = ctx.sim;
    const gesture = state.bodies[customer]?.gesture ?? null;
    const isBusy = gesture !== null && (gesture.duration === null || state.tick < gesture.start + gesture.duration);
    if (isBusy) {
      if (idle) send(customer, null);
      idle = null;
      return;
    }
    if (!idle || idle.customer !== customer || (idle.left -= dt) <= 0) {
      const often = signs > 0 || lineBehind(customer).count >= LINE ? RESTLESS : OFTEN;
      // Nobody looks up only to look at the same thing again.
      idle = { customer, at: pick(dice, often.filter((at) => at !== idle?.at)), left: range(dice, ...LASTS) };
    }
    send(customer, idle.at);
  }

  const looks: Looks = {
    look(customer, at, seconds, after = 0) {
      due.push({ customer, at, seconds, left: after });
    },
    frame(dt, till) {
      const visit = till && till.operator !== null ? servedAt(till) : null;
      if (visit && visit.customer !== served) looks.look(visit.customer, 'you', GREETS.seconds, GREETS.after);
      if (served !== (visit?.customer ?? 0)) {
        if (idle) send(idle.customer, null);
        idle = null;
        served = visit?.customer ?? 0;
      }
      for (let i = due.length - 1; i >= 0; i--) {
        const next = due[i] as (typeof due)[number];
        if ((next.left -= dt) > 0) continue;
        due.splice(i, 1);
        if (now && now.customer !== next.customer) send(now.customer, null);
        now = { customer: next.customer, at: next.at, left: next.seconds };
      }
      if (now && (now.left -= dt) <= 0) {
        if (now.customer === visit?.customer) idle = now;
        else send(now.customer, null);
        now = null;
      }
      if (now) send(now.customer, now.at);
      else if (visit) between(visit, dt);
    },
    forget() {
      due.length = 0;
      if (now) send(now.customer, null);
      if (idle) send(idle.customer, null);
      [now, idle, served] = [null, null, 0];
    },
  };
  return looks;
}
