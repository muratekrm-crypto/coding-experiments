/** What a frame costs, by section, for the tests. Switched off it does nothing. */
export class Cost {
  on = false;
  frames = 0;
  private readonly sum = new Map<string, number>();
  private readonly frame = new Map<string, number>();
  private readonly worst = new Map<string, number>();
  private at = 0;

  begin(): void {
    if (this.on) this.at = performance.now();
  }
  /** The time since the last mark belongs to this section. */
  mark(section: string): void {
    if (!this.on) return;
    const now = performance.now();
    this.frame.set(section, (this.frame.get(section) ?? 0) + now - this.at);
    this.at = now;
  }
  end(): void {
    if (!this.on) return;
    this.frames++;
    let all = 0;
    for (const [k, v] of this.frame) {
      this.add(k, v);
      all += v;
    }
    this.add('all', all);
    this.frame.clear();
  }
  private add(k: string, v: number): void {
    this.sum.set(k, (this.sum.get(k) ?? 0) + v);
    this.worst.set(k, Math.max(this.worst.get(k) ?? 0, v));
  }
  reset(on: boolean): void {
    this.on = on;
    this.frames = 0;
    for (const m of [this.sum, this.frame, this.worst]) m.clear();
  }

  /** Milliseconds a frame: mean and worst. */
  state(): Record<string, unknown> {
    const n = Math.max(1, this.frames);
    const cut = (v: number): number => Math.round(v * 100) / 100;
    return { frames: this.frames, mean: Object.fromEntries([...this.sum].map(([k, v]) => [k, cut(v / n)])), worst: Object.fromEntries([...this.worst].map(([k, v]) => [k, cut(v)])) };
  }
}
