// A sound card that only takes notes: enough WebAudio to run the engine and the band in Node, for tests.

export class FakeParam {
  private now = 0;
  get value(): number {
    return this.now;
  }
  set value(v: number) {
    if (!Number.isFinite(v)) throw new Error(`Bad value: ${v}`);
    this.now = v;
  }
  defaultValue = 0;
  /** Planned movements: [time, value] */
  plan: [number, number][] = [];
  private note(v: number, t: number, tau = 1): this {
    if (!Number.isFinite(v) || !Number.isFinite(t) || !(tau > 0) || t < 0) throw new Error(`Bad automation: ${v} at ${t}, ${tau}`);
    this.plan.push([t, v]);
    if (this.plan.length > 4000) this.plan.splice(0, 2000);
    return this;
  }
  setTargetAtTime(v: number, t: number, tau: number): this {
    return this.note(v, t, tau);
  }
  setValueAtTime(v: number, t: number): this {
    return this.note(v, t);
  }
  linearRampToValueAtTime(v: number, t: number): this {
    return this.note(v, t);
  }
  cancelScheduledValues(t: number): this {
    if (!Number.isFinite(t) || t < 0) throw new Error(`Bad cancel at ${t}`);
    this.plan = this.plan.filter((p) => p[0] < t);
    return this;
  }
}

const PARAMS = ['gain', 'frequency', 'detune', 'Q', 'pan', 'playbackRate', 'offset', 'threshold', 'knee', 'ratio', 'attack', 'release'];

export class FakeContext {
  currentTime = 0;
  readonly sampleRate = 48000;
  readonly state = 'running';
  readonly destination = new FakeNode(this);
  /** Every source that was ever started. */
  started: FakeNode[] = [];
}

export class FakeNode {
  buffer: unknown = null;
  loop = false;
  start0 = Number.NaN;
  stop0 = Infinity;
  /** Called back before it sounded. */
  revoked = false;
  connected = 0;
  [key: string]: unknown;
  constructor(readonly context: FakeContext, options: Record<string, unknown> = {}) {
    for (const name of PARAMS) {
      const p = new FakeParam();
      if (typeof options[name] === 'number') p.value = options[name];
      this[name] = p;
    }
    this.buffer = options['buffer'] ?? null;
    this.loop = options['loop'] === true;
  }
  connect<T>(to: T): T {
    this.connected++;
    return to;
  }
  disconnect(): void {
    this.connected = 0;
  }
  start(t = 0): void {
    if (!Number.isFinite(t)) throw new Error('Bad start');
    if (t !== 0 && t < this.context.currentTime - 1e-6) throw new Error(`Started ${this.context.currentTime - t} s late`);
    this.start0 = Math.max(t, this.context.currentTime);
    this.context.started.push(this);
  }
  stop(t = 0): void {
    if (!Number.isFinite(t) || Number.isNaN(this.start0)) throw new Error('Bad stop');
    this.stop0 = Math.max(t, this.context.currentTime);
    if (this.stop0 <= this.start0) this.revoked = true;
  }
}

class FakeBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly duration: number;
  constructor(o: { length: number; sampleRate: number; numberOfChannels?: number }) {
    this.length = o.length;
    this.sampleRate = o.sampleRate;
    this.numberOfChannels = o.numberOfChannels ?? 1;
    this.duration = o.length / o.sampleRate;
  }
  getChannelData(): Float32Array {
    return new Float32Array(this.length);
  }
  copyToChannel(): void {}
}

/** Puts the fakes where the browser would have the real ones. */
export function installFakes(): FakeContext {
  const node = FakeNode as unknown;
  for (const name of [
    'GainNode', 'StereoPannerNode', 'BiquadFilterNode', 'OscillatorNode', 'AudioBufferSourceNode', 'ConstantSourceNode', 'ConvolverNode', 'DynamicsCompressorNode', 'WaveShaperNode',
  ]) Object.assign(globalThis, { [name]: node });
  Object.assign(globalThis, { AudioBuffer: FakeBuffer, PeriodicWave: class {} });
  return new FakeContext();
}
