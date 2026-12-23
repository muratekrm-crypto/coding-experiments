/** Music: one cue at a time, one fades into the next. What a cue plays is its own business (src/audio/music). */
import type { Cue } from './types.ts';

const IN = 3, OUT = 4;
export class Tune {
  private cues = new Map<string, Cue>(); private want: string | null = null; private now: { id: string; gain: GainNode; stop(at: number): void } | null = null;
  private ctx: BaseAudioContext | null = null; private out: AudioNode | null = null;
  constructor(private report: (text: string) => void) {}
  attach(ctx: BaseAudioContext, out: AudioNode) { this.ctx = ctx; this.out = out; this.go(); }
  add(cues: Record<string, Cue>) { for (const [id, c] of Object.entries(cues)) this.cues.set(id, c); this.go(); }
  set(id: string | null) { this.want = id; if (id && this.cues.size && !this.cues.has(id)) this.report(`no music called ${id}`); this.go(); }
  private go() {
    const { ctx, out, want } = this; if (!ctx || !out || (this.now?.id ?? null) === want) return; const cue = want ? this.cues.get(want) : undefined; if (want && !cue && !this.now) return;
    const t = ctx.currentTime + .02;
    if (this.now) { const { gain, stop } = this.now; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, OUT / 4); stop(t + OUT * 1.5); this.now = null; }
    if (!want || !cue) return; const gain = ctx.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(1, t, IN / 3); gain.connect(out);
    try { const run = cue.start(ctx, gain, t); this.now = { id: want, gain, stop: at => run.stop(at) }; } catch (e) { this.report(`music ${want}: ${e instanceof Error ? e.message : String(e)}`); }
  }
}
