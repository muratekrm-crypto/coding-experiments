// WebAudio plumbing: smoothed parameter drivers and a small base class that owns a voice's nodes.
//
// Every continuous parameter change goes through Param.set(): values are clamped to the
// AudioParam's legal range, NaN/Infinity are ignored, sub-audible changes are skipped (keeps the
// automation timeline short and CPU low) and real changes are applied with setTargetAtTime (an
// exponential approach — never a step, so no zipper noise or clicks). `snap` jumps instantly and
// is only used while a voice is still silent (first frame after creation) and in offline tests.

export class Param {
  /**
   * @param {AudioParam} param
   * @param {{tau?: number, eps?: number, rel?: number, min?: number, max?: number}} [opts]
   *   tau: smoothing time constant (s); eps/rel: absolute/relative change below which updates are skipped.
   */
  constructor(param, { tau = 0.05, eps = 1e-4, rel = 0.002, min = -Infinity, max = Infinity } = {}) {
    this.param = param;
    this.tau = tau;
    this.eps = eps;
    this.rel = rel;
    this.min = Math.max(min, Number.isFinite(param.minValue) ? param.minValue : -Infinity);
    this.max = Math.min(max, Number.isFinite(param.maxValue) ? param.maxValue : Infinity);
    this.value = param.value;
  }

  /** Smoothly move toward v (or jump when snap). Returns true when something was scheduled. */
  set(v, t, snap = false, tau = this.tau) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return false;
    v = v < this.min ? this.min : v > this.max ? this.max : v;
    if (snap) {
      this.param.cancelScheduledValues(t);
      this.param.setValueAtTime(v, t);
      this.value = v;
      return true;
    }
    const d = Math.abs(v - this.value);
    if (d <= this.eps || d <= Math.abs(this.value) * this.rel) {
      // tiny change: skip, unless we are settling onto exact silence (then land exactly on 0)
      if (!(v === 0 && this.value !== 0)) return false;
    }
    this.value = v;
    this.param.setTargetAtTime(v, t, tau);
    return true;
  }
}

/**
 * A gain stage that puts its whole upstream sub-graph to sleep: once its level has been zero for
 * `idle` seconds it disconnects from its destinations, and the browser stops processing every node
 * that only feeds it (Chrome/Firefox pull audio from the destination). It reconnects — at the
 * (still ≈ 0) current gain, then ramps up — as soon as a non-zero level is requested, so waking
 * up is click-free. Cuts the steady-state DSP load roughly in half (warnings, motors, scrape,
 * rolling, afterburner, traffic, radio static … are silent most of the time).
 */
export class Gate {
  /**
   * @param {GainNode} node the gain stage (its gain is driven by set())
   * @param {AudioNode[]} dests where it feeds when awake
   */
  constructor(node, dests, { tau = 0.05, idle = 0.6, eps, rel } = {}) {
    this.node = node;
    this.dests = dests;
    this.param = new Param(node.gain, { tau, eps, rel });
    this.idle = idle;
    this.awake = false;
    this.silentSince = -1;
  }

  set(v, t, snap = false, tau) {
    if (v > 1e-5) {
      if (!this.awake) {
        for (const d of this.dests) this.node.connect(d);
        this.awake = true;
      }
      this.silentSince = -1;
    } else if (this.awake) {
      // Never cut immediately (a snap may be scheduled in the future while still audible):
      // sleep only after the level has been zero for `idle` seconds.
      if (this.silentSince < 0) this.silentSince = t;
      else if (t - this.silentSince > this.idle) this.sleep();
    }
    this.param.set(v, t, snap, tau);
  }

  sleep() {
    try {
      this.node.disconnect();
    } catch {
      /* ignore */
    }
    this.awake = false;
    this.silentSince = -1;
  }
}

/** Starts a looping buffer source. */
export function loopSource(ac, buffer, { rate = 1, offset = 0, when = ac.currentTime } = {}) {
  const s = ac.createBufferSource();
  s.buffer = buffer;
  s.loop = true;
  s.playbackRate.value = rate;
  s.start(when, (offset * buffer.duration) % buffer.duration);
  return s;
}

/** Starts an oscillator (built-in type or PeriodicWave). */
export function oscillator(ac, { type = 'sine', wave = null, frequency = 0, when = ac.currentTime } = {}) {
  const o = ac.createOscillator();
  if (wave) o.setPeriodicWave(wave);
  else o.type = type;
  o.frequency.value = frequency;
  o.start(when);
  return o;
}

/**
 * Owns the nodes of one voice (a group of continuous sounds) and its two outputs:
 *   extOut — what the aircraft sounds like from outside (routed through distance/doppler/pan)
 *   intOut — what reaches the cockpit (routed through the cockpit low-pass)
 * Both outputs start silent; fade() brings the voice in/out without clicks.
 */
export class VoiceBase {
  constructor(ac) {
    this.ac = ac;
    this.sources = [];
    this.nodes = [];
    this.extOut = this.gain(0);
    this.intOut = this.gain(0);
    this._fadeExt = new Param(this.extOut.gain, { tau: 0.12 });
    this._fadeInt = new Param(this.intOut.gain, { tau: 0.12 });
    this.disposed = false;
  }

  gain(v = 0) {
    const g = this.ac.createGain();
    g.gain.value = v;
    this.nodes.push(g);
    return g;
  }

  filter(type, frequency, Q = 0.707, gainDb = 0) {
    const f = this.ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.gain.value = gainDb;
    this.nodes.push(f);
    return f;
  }

  noise(buffer, opts) {
    const s = loopSource(this.ac, buffer, opts);
    this.sources.push(s);
    return s;
  }

  osc(opts) {
    const o = oscillator(this.ac, opts);
    this.sources.push(o);
    return o;
  }

  constant(value = 0) {
    const c = this.ac.createConstantSource();
    c.offset.value = value;
    c.start(this.ac.currentTime);
    this.sources.push(c);
    return c;
  }

  shaper(curve, oversample = '2x') {
    const s = this.ac.createWaveShaper();
    s.curve = curve;
    s.oversample = oversample;
    this.nodes.push(s);
    return s;
  }

  /**
   * Gated output stage feeding the given destinations (defaults: this voice's ext output).
   * Returns { node, gate } — connect sources into `node`, drive the level with `gate.set()`.
   */
  gated(dests = [this.extOut], opts) {
    const node = this.gain(0);
    return { node, gate: new Gate(node, dests, opts) };
  }

  /** Fixed trim gain into a destination (for "also heard inside at 0.6×" style routing). */
  trim(g, dest) {
    const n = this.gain(g);
    n.connect(dest);
    return n;
  }

  panner(pan = 0) {
    const p = this.ac.createStereoPanner();
    p.pan.value = pan;
    this.nodes.push(p);
    return p;
  }

  /** Connects the two outputs (either may be null). */
  connect(extDest, intDest) {
    if (extDest) this.extOut.connect(extDest);
    if (intDest) this.intOut.connect(intDest);
    return this;
  }

  /** Voice master level (both outputs). */
  fade(level, t, snap = false, tau = 0.12) {
    this._fadeExt.set(level, t, snap, tau);
    this._fadeInt.set(level, t, snap, tau);
  }

  /** Fades out, stops every source and disconnects the graph once silent. */
  dispose(fadeSec = 0.25) {
    if (this.disposed) return;
    this.disposed = true;
    const t = this.ac.currentTime;
    this.fade(0, t, false, fadeSec / 4);
    const end = t + fadeSec + 0.05;
    const all = [...this.sources, ...this.nodes];
    const done = () => {
      for (const n of all) {
        try {
          n.disconnect();
        } catch {
          /* already disconnected */
        }
      }
    };
    if (this.sources.length) this.sources[0].onended = done;
    for (const s of this.sources) {
      try {
        s.stop(end);
      } catch {
        /* already stopped */
      }
    }
    if (!this.sources.length) done();
  }
}
