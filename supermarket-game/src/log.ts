/** Remembers the last events and every mistake, for tests and for reports. */
import type { SimEvent } from './sim/types';

export interface Log {
  event(event: SimEvent): void;
  /** `where` names the part that failed: "goods.frame". The console shows each mistake once. */
  error(where: string, error: unknown): void;
  /** The last few thousand, oldest first. */
  events(): SimEvent[];
  /** Each mistake once, with how often it happened. */
  errors(): string[];
  /** Forgets the events, not the mistakes. */
  clear(): void;
}

const EVENTS_KEPT = 5000;
const MISTAKES_KEPT = 200;

export function createLog(): Log {
  let events: SimEvent[] = [];
  const mistakes = new Map<string, number>();

  return {
    event(event) {
      events.push(event);
      if (events.length >= 2 * EVENTS_KEPT) events = events.slice(-EVENTS_KEPT);
    },
    error(where, error) {
      const mistake = `${where}: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`;
      const times = mistakes.get(mistake) ?? 0;
      if (times === 0) {
        if (mistakes.size >= MISTAKES_KEPT) return;
        // eslint-disable-next-line no-console -- the one place that may: a mistake must not stay hidden
        console.error(`${where}:`, error);
      }
      mistakes.set(mistake, times + 1);
    },
    events: () => events.slice(-EVENTS_KEPT),
    errors: () => [...mistakes].map(([mistake, times]) => (times === 1 ? mistake : `${mistake} (${times} times)`)),
    clear() {
      events = [];
    },
  };
}
