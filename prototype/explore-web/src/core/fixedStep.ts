// Fixed-timestep driver: simulation advances in constant dt regardless of frame rate,
// which keeps it deterministic for replays, multiplayer and headless tests.

export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;

export class FixedStepClock {
  private accumulator = 0;
  /** Total simulated steps since start. */
  steps = 0;

  constructor(
    private readonly dt: number = SIM_DT,
    private readonly maxStepsPerFrame: number = 12,
  ) {}

  /** Feed wall-clock frame time; calls `step(dt)` zero or more times. */
  advance(frameSeconds: number, step: (dt: number) => void): void {
    this.accumulator += Math.max(0, frameSeconds);
    let n = 0;
    while (this.accumulator >= this.dt && n < this.maxStepsPerFrame) {
      step(this.dt);
      this.accumulator -= this.dt;
      this.steps++;
      n++;
    }
    // Drop backlog after a long stall instead of spiralling.
    if (n === this.maxStepsPerFrame) this.accumulator = 0;
  }
}
