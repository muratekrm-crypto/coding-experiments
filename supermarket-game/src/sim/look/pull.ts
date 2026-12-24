/** What the shop looks like from the pavement: whoever passes looks in through the window with the same eyes as inside. */
import { arrivals } from '../../data/minds';
import { products } from '../../data/index';
import { wants } from '../../data/wants';
import * as exact from '../../shared/exact';
import type { World } from './heights';
import { lookRound } from './look';
import { atWindow, ourWindows } from './windows';

/** Metres before the glass, and from one place to the next. */
const BEFORE = 0.8;
const STEP = 0.7;
/** Somebody of middling height. */
const EYES = { y: 1.55, best: 1.3 };

/** 1 for an ordinary window; more people come in if they see something that tempts them, fewer if there is nothing to see. */
export function windowPull(world: World): number {
  const { least, most, enough, things } = arrivals.window;
  const places = ourWindows(world.state).flatMap((window) => {
    const many = Math.max(1, Math.round(window.width / STEP));
    return Array.from({ length: many }, (_, i) => ({ ...atWindow(window, (i + 0.5) / many, BEFORE), heading: window.alongX ? Math.PI : -Math.PI / 2 }));
  });
  if (places.length === 0) return 1;
  const seen = places.reduce((sum, place) => {
    const draws: number[] = [];
    lookRound(world, place, EYES, (_, face, draw) => {
      if (face) draws.push(draw * (wants[products.get(face.product).group]?.whim ?? 0));
    });
    return sum + draws.toSorted((a, b) => b - a).slice(0, things).reduce((all, draw) => all + draw, 0);
  }, 0);
  return least + (most - least) * (1 - exact.exp(-seen / places.length / enough));
}
