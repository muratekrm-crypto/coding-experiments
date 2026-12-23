/**
 * What something costs, whatever else this machine is doing. While others work, everything takes up to three times as
 * long, and now and then they take the processor away altogether. So a small fixed piece of work is done in turns with
 * what is measured, in slices too short to be interrupted often: how long it takes tells how slow the machine is just then.
 */

/** Milliseconds that `piece` takes on this machine when it is quiet. All results are in such milliseconds. */
const QUIET = 0.15;

/** The kind of work the game does: a map, small objects, numbers, a list in order. */
function piece(): number {
  let sum = 0;
  const all = new Map<number, { id: number; x: number; z: number; far: number }>();
  for (let i = 0; i < 900; i++) all.set((i * 7919) % 1009, { id: i, x: Math.sin(i), z: Math.cos(i * 3), far: 0 });
  for (const it of all.values()) {
    it.far = Math.sqrt(it.x * it.x + it.z * it.z);
    sum += it.far;
  }
  const list = [...all.values()].toSorted((a, b) => a.x - b.x || a.id - b.id);
  for (let i = 1; i < list.length; i++) sum += Math.abs(list[i]!.z - list[i - 1]!.z);
  return sum;
}

/** Some slices are interrupted, and a few find everything in the cache. What lies between is the usual. */
const usual = (times: number[]) => times.toSorted((a, b) => a - b)[Math.floor(times.length * 0.4)] ?? Infinity;

export interface Meter {
  /** Does it once, and counts how long it takes unless `counts` says no afterwards. Best are slices of 0.1 to 2 ms. */
  run(work: () => void, counts?: () => boolean): void;
  /** Milliseconds one slice usually takes, on a quiet machine. */
  usual(): number;
}

export function createMeter(): Meter {
  const [known, asked]: [number[], number[]] = [[], []];
  // Until the engine has compiled it. The sum is there so that it does not leave anything out.
  let sum = 0;
  for (let i = 0; i < 300; i++) sum += piece();
  return {
    run(work, counts) {
      const start = performance.now();
      sum += piece();
      const between = performance.now();
      work();
      const end = performance.now();
      known.push(between - start);
      if (!counts || counts()) asked.push(end - between);
    },
    usual: () => (sum > 0 ? (usual(asked) / usual(known)) * QUIET : Infinity),
  };
}

/** Milliseconds for one turn, if so many of them make a good slice. */
export function costOf(turn: (i: number) => void, { slices = 200, turns = 1 } = {}): number {
  const meter = createMeter();
  let i = 0;
  for (let slice = 0; slice < slices; slice++) {
    meter.run(() => {
      for (let k = 0; k < turns; k++) turn(i++);
    });
  }
  return meter.usual() / turns;
}
