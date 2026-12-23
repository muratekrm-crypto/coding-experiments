/**
 * A new build while somebody plays: the host asks for what must not be lost, loads the page again and hands it back.
 * docs/architecture.md, 8, says how. Without such a host nothing of this happens.
 */

/** What the host offers, all of it perhaps not there. */
interface HotHost {
  /** Calls `start` with what the old page left, or with an empty object. */
  ready?(start: (left: unknown) => void): void;
  data?: unknown;
  /** `take` is called just before the page goes away and gives back plain JSON. */
  snapshot?(take: () => unknown): void;
}

declare global {
  interface Window {
    claude?: { hot?: HotHost };
  }
}

let left: unknown = null;

/** Starts the page, at once or as soon as the host is ready. */
export function beginPage(start: () => void): void {
  const hot = window.claude?.hot;
  const begin = (data: unknown) => {
    left = data;
    start();
  };
  if (hot?.ready) hot.ready(begin);
  else begin(hot?.data);
}

/** The shop the old page had open, as a line of text, or null. Only the first time. */
export function takeShopLeft(): string | null {
  const shop = typeof left === 'object' && left !== null ? (left as { shop?: unknown }).shop : null;
  left = null;
  return typeof shop === 'string' ? shop : null;
}

/** `take` gives the open shop as a line of text, or null. */
export function leaveShop(take: () => string | null): void {
  window.claude?.hot?.snapshot?.(() => {
    const shop = take();
    return shop === null ? {} : { shop };
  });
}
