/**
 * Work that somebody else shares out over many frames. Each step is short, and the last one gives what
 * all of it was for:
 *
 *     const work = something();
 *     const { done, value } = work.next();      // one step, whenever there is time
 *     const all = atOnce(something());          // or all of them now
 */
export type Steps<T> = Generator<void, T>;

export function atOnce<T>(work: Steps<T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done === true) return value;
  }
}

/** All of them with a breath in between, so that whoever looks at a loading picture sees it move. */
export async function calmly<T>(work: Steps<T>): Promise<T> {
  for (;;) {
    const until = performance.now() + 40;
    while (performance.now() < until) {
      const { done, value } = work.next();
      if (done === true) return value;
    }
    await new Promise((again) => setTimeout(again));
  }
}

/** So many corners of a mesh go into a step, wherever one looks at all of them. */
export const CORNERS = 8192;
