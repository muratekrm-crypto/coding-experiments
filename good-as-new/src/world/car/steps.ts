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
