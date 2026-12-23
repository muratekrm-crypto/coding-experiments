/** Takes orders for light and works through them one by one, the most important first. A new order replaces the rest of the old one. */
import type { Colours } from './harmonics';
import type { Plan } from './scene';
import type { Sky } from './sky';
import { createSolver, type Care, type Lit } from './solver';

/** One solution: daylight of an hour, or all lamps together. */
export interface Job {
  name: string;
  /** Says of which house, look and lamps this is the light. The answer carries it back. */
  stamp: string;
  care: Care;
  light: { sky: Sky } | { lamps: Lit[] };
}

export interface Order {
  /** Only if it is another one than before. */
  plan?: Plan;
  jobs: Job[];
}

export interface Answer {
  name: string;
  stamp: string;
  care: Care;
  colours: Colours;
}

export interface Desk {
  take(order: Order): void;
}

export function createDesk(answer: (answer: Answer) => void): Desk {
  const solver = createSolver();
  let jobs: Job[] = [];
  let isAtWork = false;
  /** An order may ask for what was being worked out when it was written. */
  let last = '';

  function work(): void {
    const job = jobs.shift();
    isAtWork = job !== undefined;
    if (!job) return;
    const { name, stamp, care, light } = job;
    const id = [name, stamp, care].join(' ');
    if (id !== last) {
      last = id;
      answer({ name, stamp, care, colours: 'sky' in light ? solver.day(light.sky, care) : solver.lamps(light.lamps, care) });
    }
    // Lets the next order come in.
    setTimeout(work);
  }

  return {
    take({ plan, jobs: next }) {
      if (plan) solver.enter(plan);
      jobs = next;
      if (!isAtWork) work();
    },
  };
}
