// Shared building blocks for the continuous synth voices: smoothed parameter writes (no zipper
// noise, no automation spam) and a Voice base class that sleeps when silent (stops its sources and
// disconnects, so the audio thread does no work for it) and wakes up on demand.

/**
 * Smoothly moves an AudioParam towards `value` (first-order, time constant tau seconds).
 * Skips writes that would not change anything audible.
 */
export function setSmooth(param, value, ac, tau = 0.05) {
  if (!Number.isFinite(value)) return;
  const last = param.__last;
  if (last !== undefined && Math.abs(last - value) <= Math.abs(value) * 2e-3 + 1e-6) return;
  param.__last = value;
  param.setTargetAtTime(value, ac.currentTime, tau);
}

/** Sets an AudioParam immediately (only for nodes that are not yet audible). */
export function setNow(param, value, ac) {
  if (!Number.isFinite(value)) return;
  param.cancelScheduledValues(ac.currentTime);
  param.setValueAtTime(value, ac.currentTime);
  param.__last = value;
}

export function gain(ac, value = 1, ...dest) {
  const g = ac.createGain();
  g.gain.value = value;
  for (const d of dest) g.connect(d);
  return g;
}

export function filter(ac, type, frequency, Q = 0.707, dest = null, gainDb = 0) {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  if (gainDb) f.gain.value = gainDb;
  if (dest) f.connect(dest);
  return f;
}

const shaperCurves = new Map();
/** Shared tanh soft-clip curve (drive is applied by a gain in front of the shaper). */
export function softClipCurve(n = 1024) {
  if (!shaperCurves.has(n)) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(x * 2.5) / Math.tanh(2.5);
    }
    shaperCurves.set(n, c);
  }
  return shaperCurves.get(n);
}

/**
 * Base class for continuous voices. Subclasses implement:
 *   build()          create persistent nodes (filters, gains) once — routed into this.out
 *   start(frame)     create + start source nodes (use this.loop / this.osc), set initial values
 *   level(frame)     cheap loudness estimate (0 = silent → the voice may sleep)
 *   apply(frame, dt) update parameters while awake
 */
export class Voice {
  constructor(engine, dest, name) {
    this.engine = engine;
    this.ac = engine.ac;
    this.dest = dest;
    this.name = name;
    this.out = gain(this.ac, 0);
    this.awake = false;
    this.built = false;
    this.quietSince = -1; // audio time (ac.currentTime) since which the voice has been silent
    this.sources = [];
    this.sleepAfter = 1.2;
  }

  /** Seconds of AUDIO time the voice has been silent (0 while audible). */
  get quietFor() {
    return this.quietSince < 0 ? 0 : this.ac.currentTime - this.quietSince;
  }

  tick(frame, dt) {
    const lvl = this.level(frame);
    if (lvl > 4e-4) {
      this.quietSince = -1;
      if (!this.awake) {
        if (!this.engine.takeWake()) return; // live: one voice starts per frame (no hitch)
        this.wake(frame);
      }
    } else if (this.quietSince < 0) {
      this.quietSince = this.ac.currentTime;
    }
    if (!this.awake) return;
    this.apply(frame, dt);
    // sleep on the AUDIO clock: the gain ramps run on it, so they are complete by then even when
    // the simulation runs faster than real time (tests) or stalls
    if (this.quietFor > this.sleepAfter) this.sleep();
  }

  wake(frame) {
    if (!this.built) {
      this.build();
      this.built = true;
    }
    this.start(frame);
    this.out.connect(this.dest);
    this.awake = true;
    this.engine.counters.wakes++;
  }

  sleep() {
    if (!this.awake) return;
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
      s.disconnect();
    }
    this.sources.length = 0;
    this.out.disconnect();
    this.awake = false;
  }

  /** Looping buffer source started at a random offset (decorrelates voices sharing a buffer). */
  loop(buffer, dest, rate = 1, offset = this.engine.random() * buffer.duration) {
    const s = this.ac.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.playbackRate.value = rate;
    s.connect(dest);
    s.start(this.ac.currentTime, offset);
    this.sources.push(s);
    return s;
  }

  /** Oscillator (type string or PeriodicWave) at `freq`. */
  osc(typeOrWave, freq, dest) {
    const o = this.ac.createOscillator();
    if (typeof typeOrWave === 'string') o.type = typeOrWave;
    else o.setPeriodicWave(typeOrWave);
    o.frequency.value = freq;
    if (dest) o.connect(dest);
    o.start(this.ac.currentTime);
    this.sources.push(o);
    return o;
  }

  set(param, value, tau = 0.05) {
    setSmooth(param, value, this.ac, tau);
  }
}
