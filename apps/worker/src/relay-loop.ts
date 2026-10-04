import { jobs, type CoreDeps } from '@nexus/core';

/*
 * Polls the transactional outbox and relays events to the job queues. A full batch is
 * followed immediately by the next one (draining a backlog); an empty one waits
 * `intervalMs`. Failures (database or Redis unavailable) back off exponentially up to
 * `maxBackoffMs` and never drop events: they stay unprocessed until relayed.
 */

export interface RelayLoopOptions {
  intervalMs: number;
  batchSize: number;
  maxBackoffMs: number;
}

export const DEFAULT_RELAY_OPTIONS: RelayLoopOptions = {
  intervalMs: 250,
  batchSize: 200,
  maxBackoffMs: 30_000,
};

export class RelayLoop {
  private stopped = false;
  private running: Promise<void> | null = null;
  private wake: (() => void) | null = null;
  /** Time of the last successful relay round (readiness: the loop is not stuck). */
  lastSuccessAt = 0;
  consecutiveFailures = 0;

  constructor(
    private readonly deps: CoreDeps,
    private readonly options: RelayLoopOptions = DEFAULT_RELAY_OPTIONS,
  ) {}

  start(): void {
    if (!this.running) this.running = this.loop();
  }

  private async loop(): Promise<void> {
    while (!this.stopped) {
      let relayed = 0;
      try {
        relayed = await jobs.relayOutboxBatch(this.deps, this.options.batchSize);
        this.lastSuccessAt = Date.now();
        this.consecutiveFailures = 0;
      } catch (err) {
        this.consecutiveFailures += 1;
        this.deps.logger.error(
          { err, failures: this.consecutiveFailures },
          'outbox relay failed; backing off',
        );
      }
      if (this.stopped) break;
      if (this.consecutiveFailures > 0) {
        await this.sleep(
          Math.min(1_000 * 2 ** (this.consecutiveFailures - 1), this.options.maxBackoffMs),
        );
      } else if (relayed < this.options.batchSize) {
        await this.sleep(this.options.intervalMs);
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.wake = null;
        resolve();
      }, ms);
      this.wake = () => {
        clearTimeout(timer);
        this.wake = null;
        resolve();
      };
    });
  }

  /** Healthy when a round succeeded recently (or the loop just started). */
  healthy(maxSilenceMs = 60_000): boolean {
    return this.consecutiveFailures === 0 || Date.now() - this.lastSuccessAt < maxSilenceMs;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.wake?.();
    await this.running;
    this.running = null;
  }
}
