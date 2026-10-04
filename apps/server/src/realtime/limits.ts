/**
 * Small, synchronous rate primitives for per-connection limits. A socket lives on exactly one
 * process, so per-connection budgets need no Redis round trip (cross-instance budgets such as
 * connections per user still go through `ctx.rateLimiter`).
 */

/** Fixed-window counter: at most `limit` hits per `windowMs`. */
export class FixedWindow {
  private windowStart = Number.NEGATIVE_INFINITY;
  private count = 0;

  constructor(
    readonly limit: number,
    readonly windowMs: number,
  ) {}

  /** Record one hit at time `now`; false when the budget of the current window is exceeded. */
  hit(now: number): boolean {
    if (now - this.windowStart >= this.windowMs || now < this.windowStart) {
      this.windowStart = now;
      this.count = 0;
    }
    this.count += 1;
    return this.count <= this.limit;
  }
}

/**
 * Keyed leading + trailing throttle: the first call for a key runs immediately, calls within
 * `intervalMs` of the last run are coalesced into one trailing run at the end of the interval.
 * Used for presence broadcasts (bursts of connects/disconnects produce at most one snapshot per
 * interval per org, and the final state is always delivered).
 */
export class KeyedThrottle {
  private readonly lastRun = new Map<string, number>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly intervalMs: number,
    private readonly run: (key: string) => void,
    private readonly now: () => number = Date.now,
  ) {}

  schedule(key: string): void {
    if (this.timers.has(key)) return; // a trailing run is already pending
    const elapsed = this.now() - (this.lastRun.get(key) ?? Number.NEGATIVE_INFINITY);
    if (elapsed >= this.intervalMs) {
      this.fire(key);
      return;
    }
    const timer = setTimeout(() => {
      this.timers.delete(key);
      this.fire(key);
    }, this.intervalMs - elapsed);
    timer.unref?.();
    this.timers.set(key, timer);
  }

  /** Drop pending runs (shutdown). */
  cancelAll(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private fire(key: string): void {
    this.lastRun.set(key, this.now());
    if (this.lastRun.size > 10_000) this.prune();
    this.run(key);
  }

  private prune(): void {
    const cutoff = this.now() - this.intervalMs;
    for (const [key, at] of this.lastRun) if (at < cutoff) this.lastRun.delete(key);
  }
}
