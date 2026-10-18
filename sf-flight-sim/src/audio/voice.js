// Shared building blocks for the continuous synth voices: smoothed parameter writes (no zipper
// noise, no automation spam) and a Voice base class that sleeps when silent (stops its sources and
// disconnects, so the audio thread does no work for it) and wakes up on demand.

/** Minimum audio time (s) between two small writes to a slow parameter (≈ 30 writes/s). */
export const SLOW_PARAM_INTERVAL = 0.033;

/**
 * Smoothly moves an AudioParam towards `value` (first-order, time constant tau seconds).
 * Skips writes that would not change anything audible. Every write is an automation event the
 * audio thread has to process (and a lock it shares with the main thread), so slow parameters
 * (tau ≥ 60 ms: gains, filter cutoffs, mix balances) take small changes (< 4 %) at most every
 * ~33 ms of audio time — their own smoothing makes that inaudible — while fast ones (pitch,
 * playback rate) and big changes are written every frame.
 */
export function setSmooth(param, value, ac, tau = 0.05) {
  if (!Number.isFinite(value)) return;
  const last = param.__last;
  const now = ac.currentTime;
  if (last !== undefined) {
    const diff = Math.abs(last - value);
    if (diff <= Math.abs(value) * 2e-3 + 1e-6) return;
    if (tau >= 0.06 && diff <= Math.abs(last) * 0.04 + 1e-4 && now - param.__t < SLOW_PARAM_INTERVAL) return;
  }
  param.__last = value;
  param.__t = now;
  param.setTargetAtTime(value, now, tau);
}

/**
 * Cancels an AudioParam's automation from time t on and holds the value it has at t (a ramp in
 * progress stops where it is — no jump). cancelAndHoldAtTime where the browser has it (not
 * Firefox); otherwise the last rendered value, at most one render quantum (≈3 ms) old.
 */
export function holdAt(param, t) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(t);
  else {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
  }
}

/** Sets an AudioParam immediately (only for nodes that are not yet audible). */
export function setNow(param, value, ac) {
  if (!Number.isFinite(value)) return;
  param.cancelScheduledValues(ac.currentTime);
  param.setValueAtTime(value, ac.currentTime);
  param.__last = value;
  param.__t = ac.currentTime;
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
 *   build()          create persistent nodes (filters, gains) once — routed into this.out (and any
 *                    extra outputs made with this.output(dest))
 *   start(frame)     create + start source nodes (use this.loop / this.osc), set initial values
 *   level(frame)     cheap loudness estimate (0 = silent → the voice may sleep)
 *   apply(frame, dt) update parameters while awake — including the output gains, which a wake
 *                    resets to 0 so that apply() ramps them up: a voice never starts with a step
 */
export class Voice {
  constructor(engine, dest, name) {
    this.engine = engine;
    this.ac = engine.ac;
    this.dest = dest;
    this.name = name;
    this.out = gain(this.ac, 0);
    this.outs = [{ node: this.out, dest }]; // every output (this.out first) and the bus it feeds
    this.awake = false;
    this.built = false;
    this.quietSince = -1; // audio time (ac.currentTime) since which the voice has been silent
    this.sources = [];
    this.sleepAfter = 1.2;
  }

  /**
   * An extra output of this voice into another bus (e.g. the engine's forward-radiated tones into
   * their own stem): connected while the voice is awake, silent at every wake like this.out.
   */
  output(dest) {
    const node = gain(this.ac, 0);
    this.outs.push({ node, dest });
    return node;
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
    // restart silent: the voice's own gains still hold what they had when it slept (e.g. full
    // power before a pause) — apply() ramps the outputs back up instead of a step onset
    for (const o of this.outs) setNow(o.node.gain, 0, this.ac);
    this.start(frame);
    for (const o of this.outs) o.node.connect(o.dest);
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
    for (const o of this.outs) o.node.disconnect();
    this.awake = false;
  }

  /** Sets every output gain (they carry the same overall level; the stems differ after them). */
  setOuts(value, tau) {
    for (const o of this.outs) setSmooth(o.node.gain, value, this.ac, tau);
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
