/* Noir Film engine — sound: an atmosphere for every scene (rain, wind, sea, engines, guns, radio
   static, crowds, a clock, typewriters...) and a slow dark score, all synthesised with the Web
   Audio API, so no sound files are needed. The player drives it with the film time: update(T)
   every frame. Scene sounds come from the scene's kit and params, like its pictures.
   Over it, the month's narration (an ElevenLabs recording, see docs/NARRATION.md) is laid from the
   title card on, and everything else is dipped while the narrator speaks. */
(function () {
  'use strict';
  const NF = window.NF;
  const LOOK = 0.15; // seconds of events scheduled ahead of the film time
  const VOICE_AT = 1.0; // film time at which the narration starts, just after the title's opening hit
  const DUCK = 0.4; // level of the atmosphere and score under the narrator's voice

  // ------------------------------------------------------------------ buffers
  // stereo noise, the two channels independent so the beds sound wide
  function noise(ctx, kind, secs) {
    const n = Math.floor(ctx.sampleRate * secs);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'pink') {
          // Paul Kellet's filter
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
          b6 = w * 0.115926;
        } else if (kind === 'brown') {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.5;
        } else d[i] = w;
      }
      // fade the loop point
      const f = Math.min(n >> 1, Math.floor(ctx.sampleRate * 0.05));
      for (let i = 0; i < f; i++) {
        const g = i / f;
        d[n - 1 - i] = d[n - 1 - i] * g + d[i] * (1 - g);
      }
    }
    return buf;
  }
  // reverb: decaying noise, a little darker as it fades
  function impulse(ctx, secs, decay) {
    const n = Math.floor(ctx.sampleRate * secs);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const k = 0.35 + 0.6 * (1 - t);
        lp = lp * (1 - k) + (Math.random() * 2 - 1) * k;
        d[i] = lp * Math.pow(1 - t, decay) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1);
      }
    }
    return buf;
  }
  // a hall's applause: hundreds of short claps
  function applause(ctx, secs) {
    const sr = ctx.sampleRate, n = Math.floor(sr * secs);
    const buf = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      const claps = Math.floor(secs * 260);
      for (let k = 0; k < claps; k++) {
        const at = Math.floor(Math.random() * (n - sr * 0.02));
        const tau = sr * (0.0018 + Math.random() * 0.0025);
        const a = 0.25 + Math.random() * 0.75;
        for (let i = 0; i < tau * 5; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / tau);
      }
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] *= 0.16 * Math.min(1, t / 0.35) * Math.min(1, (secs - t) / 1.1);
      }
    }
    return buf;
  }

  // rain: a soft hiss and thousands of droplets, most of them small
  function rain(ctx, secs) {
    const sr = ctx.sampleRate, n = Math.floor(sr * secs);
    const buf = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
      for (let k = 0, drops = Math.floor(secs * 420); k < drops; k++) {
        const at = Math.floor(Math.random() * (n - sr * 0.01));
        const tau = sr * (0.0003 + Math.random() * 0.0012);
        const a = Math.pow(Math.random(), 2.5) * (Math.random() < 0.5 ? -1 : 1);
        for (let i = 0; i < tau * 6; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / tau);
      }
      const f = Math.floor(sr * 0.05);
      for (let i = 0; i < f; i++) {
        const g = i / f;
        d[n - 1 - i] = d[n - 1 - i] * g + d[i] * (1 - g);
      }
    }
    return buf;
  }

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  class Sound {
    constructor(ctx) {
      this.ctx = ctx;
      this.offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
      const out = ctx.createGain();
      out.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 10;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.3;
      out.connect(comp);
      comp.connect(ctx.destination);
      this.out = out;
      this.master = ctx.createGain();
      this.master.connect(out);
      this.verb = ctx.createConvolver();
      this.verb.buffer = impulse(ctx, 3.4, 2.4);
      this.verbIn = ctx.createGain();
      const verbOut = ctx.createGain();
      verbOut.gain.value = 0.75;
      this.verbIn.connect(this.verb);
      this.verb.connect(verbOut);
      verbOut.connect(this.master);
      // everything but the narrator, so it can be dipped under the voice
      this.under = ctx.createGain();
      this.under.connect(this.master);
      const bus = (send) => {
        const g = ctx.createGain();
        g.connect(this.under);
        const s = ctx.createGain();
        s.gain.value = send;
        g.connect(s);
        s.connect(this.verbIn);
        return g;
      };
      this.amb = bus(0.12);
      this.sfx = bus(0.3);
      this.mus = bus(0.45);
      this.mus.gain.value = 0;
      this.buf = { white: noise(ctx, 'white', 7), pink: noise(ctx, 'pink', 7), brown: noise(ctx, 'brown', 9), clap: applause(ctx, 3.2), rain: rain(ctx, 6) };
      this.layers = {};
      this.gens = [];
      this.voices = [];
      this.key = null;
      this.film = null;
      this.enabled = true;
    }

    // ---------------------------------------------------------------- film time ↔ audio time
    setFilm(film) {
      this.film = film;
      this.key = null;
      this.chord = -1;
      const r = NF.rng(NF.seedOf('score:' + (film.id || '')));
      // a minor key and a slow progression for each film (degrees of the natural minor)
      this.root = r.pick([45, 47, 48, 50, 52]);
      this.prog = r.pick([[0, 5, 2, 6], [0, 3, 5, 4], [0, 5, 3, 4], [0, 3, 0, 4], [0, 6, 5, 4], [0, 2, 5, 3]]);
      this.anchored = false;
      this.stopVoices(0.5);
      this.hush(0.05);
      this.vbuf = {};
    }
    audioAt(T) {
      return this.a0 + (T - this.t0);
    }
    anchor(T) {
      this.a0 = this.ctx.currentTime + (this.offline ? 0 : 0.03);
      this.t0 = T;
      this.anchored = true;
    }
    setEnabled(on) {
      this.enabled = on;
      const g = this.master.gain, now = this.ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(on ? 1 : 0, now, 0.08);
    }
    // the film was closed: fade everything
    stop() {
      const now = this.ctx.currentTime;
      for (const k in this.layers) this.layers[k].level.gain.setTargetAtTime(0, now, 0.15);
      this.mus.gain.setTargetAtTime(0, now, 0.15);
      this.stopVoices(0.3);
      this.hush(0.3);
      this.gens = [];
      this.key = null;
      this.film = null;
    }

    // called every frame; lang picks the narration's language
    update(T, playing, lang) {
      if (!this.film || !playing) return;
      const drift = this.anchored && !this.offline ? this.audioAt(T) - this.ctx.currentTime : 0;
      if (!this.anchored || Math.abs(drift) > 1.5) {
        // a seek: start the scene's sound again from here
        this.anchor(T);
        this.key = null;
        this.chord = -1;
        this.hush(0.04);
      } else if (Math.abs(drift) > 0.08) this.anchor(T); // slow frames: the film clock lags; follow it
      if (lang !== this.vlang) {
        this.vlang = lang;
        this.hush(0.08);
      }
      this.narrate(T);
      const a = this.film.at(T);
      const key = a.kind === 'scene' ? 'scene' + a.i : a.kind;
      if (key !== this.key) {
        this.key = key;
        this.enter(a, T);
      }
      if (!this.enabled) return;
      const t = a.t;
      for (const g of this.gens) {
        while (g.next <= t + LOOK) {
          if (g.next >= t - 0.05) this.fire(g, this.audioAt(T + (g.next - t)));
          g.next += g.every();
        }
      }
      this.score(T, a);
    }

    // ---------------------------------------------------------------- the narrator
    // The month's spoken summary, decoded by the player (one buffer per language). It runs from
    // VOICE_AT in film time; a seek or a language change restarts it at the matching moment.
    setVoice(lang, buf) {
      this.vbuf[lang] = buf;
    }
    narrate(T) {
      const buf = this.vbuf && this.vbuf[this.vlang];
      if (!buf || this.vsrc) return;
      const pos = T - VOICE_AT;
      if (pos < -LOOK || pos > buf.duration - 0.3) return;
      const ctx = this.ctx;
      const off = Math.max(0, pos);
      const when = Math.max(ctx.currentTime, this.audioAt(T + Math.max(0, -pos)));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(1, when, off > 0 ? 0.03 : 0.004); // a short fade when it starts mid-sentence
      src.connect(g);
      g.connect(this.master);
      src.start(when, off);
      const end = when + buf.duration - off;
      const v = (this.vsrc = { src, g });
      src.onended = () => {
        if (this.vsrc === v) this.vsrc = { done: true }; // finished: not again until a seek or a new language
      };
      const b = this.under.gain;
      b.cancelScheduledValues(when);
      b.setTargetAtTime(DUCK, when, 0.25);
      b.setTargetAtTime(1, end, 0.9);
    }
    // the player's own voice-over element (assets/js/player.js) asks for the same dip
    duck(on) {
      if (on === !!this.ducked) return;
      this.ducked = on;
      const now = this.ctx.currentTime;
      this.under.gain.cancelScheduledValues(now);
      this.under.gain.setTargetAtTime(on ? DUCK : 1, now, on ? 0.25 : 0.9);
    }
    hush(fade) {
      const v = this.vsrc;
      this.vsrc = null;
      this.ducked = false;
      const now = this.ctx.currentTime;
      if (v && v.src) {
        v.g.gain.cancelScheduledValues(now);
        v.g.gain.setTargetAtTime(0, now, fade / 3);
        try {
          v.src.stop(now + fade);
        } catch (e) {
          /* already stopped */
        }
      }
      this.under.gain.cancelScheduledValues(now);
      this.under.gain.setTargetAtTime(1, now, 0.2);
    }

    // ---------------------------------------------------------------- scenes
    enter(a, T) {
      const when = this.audioAt(T);
      let R;
      if (a.kind === 'scene') R = recipe(a.s.sc);
      else if (a.kind === 'title') R = { layers: { rumble: 0.35, wind: 0.25 }, gens: [], music: 0.9 };
      else R = { layers: {}, gens: [], music: 0 };
      for (const name in LAYERS) {
        const want = R.layers[name] || 0;
        if (!want && !this.layers[name]) continue;
        const L = this.layers[name] || (this.layers[name] = LAYERS[name](this));
        L.level.gain.setTargetAtTime(want * L.base, when, a.kind === 'end' ? 1.4 : 0.3);
      }
      this.mus.gain.setTargetAtTime(R.music * 0.75, when, a.kind === 'end' ? 1.6 : 1.1);
      this.pulse = !!R.pulse;
      // events: each scene draws its own times from a seed, so a scene sounds the same each time
      const r = NF.rng(NF.seedOf((this.film.id || '') + ':' + this.key));
      this.gens = R.gens.map((g) => {
        const [lo, hi] = g.every;
        const gen = { type: g.type, opts: g.opts || {}, r, every: () => lo + (hi - lo) * r(), next: (g.first != null ? g.first : lo * 0.4) + (hi - lo) * 0.5 * r(), n: 0 };
        // starting mid-scene (a seek, or a Play button that opens at a scene): skip what has passed
        while (gen.next < a.t - LOOK) gen.next += gen.every();
        return gen;
      });
      if (a.kind === 'title' && a.t < 0.6) this.hit(this.audioAt(T + (0.6 - a.t)));
    }
    fire(g, when) {
      const o = g.opts, r = g.r;
      g.n++;
      switch (g.type) {
        case 'boom':
          return this.boom(when, (o.near || 0.3) * (0.55 + 0.45 * r()), r.range(-0.9, 0.9));
        case 'mg':
          return this.mg(when, (o.near || 0.3) * (0.6 + 0.4 * r()), r.range(-0.8, 0.8), r.int(5, 14), r);
        case 'tick':
          return this.burst(when, { f: g.n % 2 ? 3300 : 2800, q: 5, decay: 0.014, gain: o.gain || 0.11, pan: 0.15, verb: 0.05 });
        case 'crackle':
          for (let i = r.int(1, 4); i > 0; i--) this.burst(when + r() * 0.25, { type: 'highpass', f: 2400, decay: 0.003 + r() * 0.01, gain: (o.gain || 0.12) * (0.4 + r()), pan: r.range(-0.7, 0.7), verb: 0.05 });
          return;
        case 'typing':
          return this.typing(when, r, o);
        case 'teletype':
          for (let i = 0, n = r.int(14, 30); i < n; i++) this.keystroke(when + i * 0.071 + r() * 0.008, 0.55 * (o.gain || 1), r);
          return;
        case 'morse':
          return this.morse(when, r);
        case 'paper':
          for (let i = 0, n = r.int(2, 4); i < n; i++) this.burst(when + i * r.range(0.08, 0.2), { f: r.range(2200, 3600), q: 0.6, attack: 0.03, decay: r.range(0.12, 0.3), gain: 0.08, pan: r.range(-0.5, 0.5), verb: 0.08 });
          return;
        case 'pen':
          for (let i = 0, n = r.int(12, 26); i < n; i++) this.burst(when + i * r.range(0.035, 0.07), { f: r.range(4200, 6200), q: 2, attack: 0.004, decay: 0.03, gain: 0.05 * (0.5 + r()), pan: 0.1, verb: 0.03 });
          return;
        case 'bell':
          return this.bell(when, o.f || r.pick([196, 220, 247]), o.gain || 0.16, o.distant);
        case 'glass':
          this.bell(when, 2350, 0.035, false, [1, 2.76, 5.4]);
          return this.bell(when + 0.22, 2600, 0.03, false, [1, 2.76, 5.4]);
        case 'phone':
          return this.phone(when);
        case 'applause':
          return this.applause(when, o.gain || 0.6);
        case 'thunder':
          return this.thunder(when, r);
        case 'flyby':
          return this.flyby(when, r);
        case 'stuka':
          this.tone(when, { type: 'sawtooth', f: 1150, f2: 640, attack: 0.5, hold: 2.6, release: 0.3, gain: 0.05, lp: 2400, pan: r.range(-0.4, 0.4), verb: 0.25 });
          return this.boom(when + 3.3, 0.8, r.range(-0.5, 0.5));
        case 'flak':
          return this.burst(when, { f: r.range(450, 800), q: 0.8, attack: 0.004, decay: r.range(0.35, 0.6), gain: 0.22, pan: r.range(-0.9, 0.9), verb: 0.5 });
        case 'ping':
          return this.tone(when, { type: 'sine', f: 1460, attack: 0.005, hold: 0.05, release: 0.9, gain: 0.1, verb: 0.9 });
        case 'foghorn':
          this.tone(when, { type: 'sawtooth', f: 92, attack: 0.35, hold: 2.1, release: 1.1, gain: 0.07, lp: 520, verb: 0.6 });
          return this.tone(when, { type: 'sawtooth', f: 138, attack: 0.35, hold: 2.1, release: 1.1, gain: 0.035, lp: 520, verb: 0.6 });
        case 'groan':
          return this.tone(when, { type: 'sawtooth', f: r.range(48, 60), f2: r.range(36, 44), attack: 0.6, hold: 1.6, release: 1.2, gain: 0.07, lp: 340, q: 7, lp2: 650, verb: 0.4 });
        case 'whistle':
          for (const f of [466, 587, 698]) this.tone(when, { type: 'triangle', f, attack: 0.12, hold: 1.4, release: 0.7, gain: 0.03, lp: 2000, verb: 0.5 });
          return;
        case 'clack':
          for (const d of [0, 0.13, 0.52, 0.65]) {
            this.burst(when + d, { type: 'lowpass', f: 900, decay: 0.05, gain: 0.16, pan: -0.2, verb: 0.05 });
            this.tone(when + d, { type: 'sine', f: 95, f2: 60, attack: 0.003, hold: 0, release: 0.06, gain: 0.12 });
          }
          return;
        case 'steam':
          return this.burst(when, { type: 'highpass', f: 2600, attack: 0.12, decay: 1.2, gain: 0.07, pan: 0.3, verb: 0.2 });
        case 'march':
          return this.burst(when, { type: 'lowpass', f: 700, attack: 0.004, decay: 0.07, gain: 0.13, pan: g.n % 2 ? -0.3 : 0.3, verb: 0.15 });
        case 'drum':
          return this.drum(when, o.gain || 0.3);
        case 'rotor':
          for (let i = 0, n = r.int(1, 3); i < n; i++) this.burst(when + 0.09 + i * 0.05, { f: 4200, q: 6, decay: 0.02, gain: 0.07, pan: 0.2, verb: 0.05 });
          return this.keystroke(when, 1, r);
      }
    }

    // ---------------------------------------------------------------- building blocks
    // a filtered noise burst with an envelope
    burst(when, o) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.buf[o.noise || 'white'];
      const f = ctx.createBiquadFilter();
      f.type = o.type || 'bandpass';
      f.frequency.value = o.f || 1000;
      f.Q.value = o.q || 0.7;
      const g = ctx.createGain();
      const at = o.attack || 0.002, dec = o.decay || 0.1, peak = o.gain || 0.2;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + at);
      g.gain.exponentialRampToValueAtTime(0.0001, when + at + dec);
      src.connect(f);
      f.connect(g);
      this.route(g, o.pan || 0, o.verb || 0);
      const off = Math.random() * (src.buffer.duration - at - dec - 0.1);
      src.start(when, Math.max(0, off));
      src.stop(when + at + dec + 0.05);
    }
    // an oscillator note, optionally gliding, through a low-pass filter
    tone(when, o) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      const end = when + (o.attack || 0.01) + (o.hold || 0) + (o.release || 0.2);
      osc.frequency.setValueAtTime(o.f, when);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, end);
      let node = osc;
      if (o.lp) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(o.lp, when);
        if (o.lp2) f.frequency.linearRampToValueAtTime(o.lp2, end);
        f.Q.value = o.q || 0.7;
        node.connect(f);
        node = f;
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(o.gain || 0.1, when + (o.attack || 0.01));
      g.gain.setValueAtTime(o.gain || 0.1, when + (o.attack || 0.01) + (o.hold || 0));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      node.connect(g);
      this.route(g, o.pan || 0, o.verb || 0, o.bus);
      osc.start(when);
      osc.stop(end + 0.05);
    }
    route(node, pan, verb, bus) {
      const ctx = this.ctx;
      let n = node;
      if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        n.connect(p);
        n = p;
      }
      n.connect(bus || this.sfx);
      if (verb) {
        const s = ctx.createGain();
        s.gain.value = verb;
        n.connect(s);
        s.connect(this.verbIn);
      }
    }
    // an explosion; near 0 (far, a dull thud rolling round the hills) .. 1 (close, sharp)
    boom(when, near, pan) {
      this.burst(when, { noise: 'brown', type: 'lowpass', f: 110 + 650 * near, q: 0.6, attack: 0.004 + 0.03 * (1 - near), decay: 1.4 + 2.2 * (1 - near), gain: 0.5 + 0.9 * near, pan, verb: 0.65 - 0.35 * near });
      this.burst(when, { type: 'lowpass', f: 300 + 2200 * near, attack: 0.002, decay: 0.12 + 0.25 * near, gain: 0.08 + 0.35 * near, pan, verb: 0.3 });
      this.tone(when, { type: 'sine', f: 85, f2: 32, attack: 0.006, hold: 0, release: 0.5 + 0.6 * near, gain: 0.25 + 0.45 * near, pan: pan * 0.5 });
    }
    mg(when, near, pan, n, r) {
      for (let i = 0; i < n; i++) {
        const at = when + i * (0.082 + r() * 0.012);
        this.burst(at, { f: 1300 + 900 * near, q: 0.9, attack: 0.002, decay: 0.05 + 0.04 * near, gain: 0.05 + 0.22 * near, pan, verb: 0.35 });
        this.burst(at, { noise: 'brown', type: 'lowpass', f: 260, attack: 0.002, decay: 0.08, gain: 0.08 + 0.25 * near, pan, verb: 0.2 });
      }
    }
    keystroke(when, gain, r) {
      this.burst(when, { f: 1900 + r() * 900, q: 1.3, attack: 0.001, decay: 0.028, gain: 0.16 * gain, pan: 0.15, verb: 0.06 });
      this.tone(when, { type: 'sine', f: 190, attack: 0.001, hold: 0, release: 0.04, gain: 0.06 * gain, pan: 0.15 });
    }
    typing(when, r, o) {
      let t = when;
      for (let i = 0, n = r.int(4, 13); i < n; i++) {
        this.keystroke(t, o.gain || 1, r);
        t += r.range(0.085, 0.2);
      }
      if (r() < 0.22) {
        // end of the line: the bell and the carriage
        this.bell(t + 0.05, 2150, 0.05, false, [1, 2.4]);
        for (let i = 0; i < 9; i++) this.burst(t + 0.35 + i * 0.018, { f: 3000, q: 2, decay: 0.012, gain: 0.05, pan: -0.2 });
      }
    }
    morse(when, r) {
      let t = when;
      const letters = r.int(3, 6);
      for (let l = 0; l < letters; l++) {
        for (let i = 0, n = r.int(1, 4); i < n; i++) {
          const d = r() < 0.4 ? 0.21 : 0.07;
          this.tone(t, { type: 'sine', f: 640, attack: 0.004, hold: d, release: 0.01, gain: 0.07, pan: 0.1, verb: 0.05 });
          t += d + 0.07;
        }
        t += 0.14;
      }
    }
    bell(when, f0, gain, distant, partials) {
      const P = partials || [0.5, 1, 1.19, 1.5, 2, 2.52, 3];
      P.forEach((m, i) => this.tone(when, { type: 'sine', f: f0 * m, attack: 0.003, hold: 0, release: (partials ? 0.9 : 6.5) / (1 + i * 0.35), gain: gain / (1 + i * 0.5), lp: distant ? 2200 : 0, verb: distant ? 0.7 : 0.35, pan: 0.25 }));
    }
    phone(when) {
      for (const s of [0, 0.62]) {
        for (let k = 0; k < 8; k++) this.tone(when + s + k * 0.05, { type: 'triangle', f: k % 2 ? 1150 : 900, attack: 0.002, hold: 0.02, release: 0.02, gain: 0.025, pan: -0.35, verb: 0.3 });
      }
    }
    applause(when, gain) {
      const ctx = this.ctx, src = ctx.createBufferSource();
      src.buffer = this.buf.clap;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2100;
      f.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(f);
      f.connect(g);
      this.route(g, 0, 0.4);
      src.start(when);
    }
    thunder(when, r) {
      for (let i = 0, n = r.int(2, 4); i < n; i++) this.burst(when + i * r.range(0.15, 0.6), { noise: 'brown', type: 'lowpass', f: r.range(120, 260), attack: r.range(0.05, 0.3), decay: r.range(2, 4.5), gain: r.range(0.35, 0.7), pan: r.range(-0.6, 0.6), verb: 0.5 });
    }
    flyby(when, r) {
      const dir = r.sign();
      this.tone(when, { type: 'sawtooth', f: 150, f2: 72, attack: 1.3, hold: 0.2, release: 1.5, gain: 0.07, lp: 900, lp2: 380, pan: -0.8 * dir, verb: 0.2 });
      this.burst(when, { noise: 'pink', f: 900, q: 0.5, attack: 1.3, decay: 1.6, gain: 0.18, pan: 0.8 * dir, verb: 0.2 });
    }
    drum(when, gain) {
      this.tone(when, { type: 'sine', f: 74, f2: 42, attack: 0.004, hold: 0, release: 0.45, gain, bus: this.mus });
      this.burst(when, { noise: 'brown', type: 'lowpass', f: 320, attack: 0.002, decay: 0.12, gain: gain * 0.5 });
    }
    // the opening of a film: a deep hit under the title
    hit(when) {
      this.boom(when, 0.25, 0);
      this.tone(when, { type: 'sawtooth', f: mtof(this.root - 12), attack: 0.02, hold: 0.5, release: 4, gain: 0.06, lp: 260, verb: 0.6, bus: this.mus });
    }

    // ---------------------------------------------------------------- the score
    // slow minor chords, eight seconds each: low strings, a pad, a high thin line; a drum pulse
    // under the fighting
    score(T, a) {
      const LEN = 8;
      const i = Math.floor(T / LEN);
      if (i !== this.chord && a.kind !== 'end') {
        this.chord = i;
        const when = this.audioAt(Math.max(T, i * LEN));
        const deg = this.prog[i % this.prog.length];
        const scale = [0, 2, 3, 5, 7, 8, 10];
        const note = (d) => this.root + scale[d % 7] + 12 * Math.floor(d / 7);
        const triad = [note(deg), note(deg + 2), note(deg + 4)];
        if (deg === 4) triad[1] += 1; // a major dominant pulls back home
        this.stopVoices(2.8, when);
        const v = [];
        v.push(this.voice(when, mtof(triad[0] - 12), 'sawtooth', 0.075, 260, 0));
        v.push(this.voice(when, mtof(triad[0] - 24), 'sine', 0.06, 0, 0));
        for (const m of triad) for (const det of [-7, 7]) v.push(this.voice(when, mtof(m), 'sawtooth', 0.016, 1000, det));
        v.push(this.voice(when + 1.5, mtof(triad[2] + 12), 'triangle', 0.012, 1800, 0, true));
        this.voices = v;
      }
      if (this.pulse && a.kind === 'scene') {
        const beat = 1.7;
        const b = Math.floor((T + LOOK) / beat);
        if (b !== this.beat) {
          this.beat = b;
          const when = this.audioAt(b * beat);
          if (when >= this.ctx.currentTime - 0.02) {
            this.drum(when, 0.22);
            this.drum(when + 0.3, 0.14);
          }
        }
      }
    }
    voice(when, f, type, gain, lp, detune, vibrato) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f;
      osc.detune.value = detune;
      let node = osc;
      if (lp) {
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = lp;
        flt.Q.value = 0.4;
        node.connect(flt);
        node = flt;
      }
      let lfo = null;
      if (vibrato) {
        lfo = ctx.createOscillator();
        lfo.frequency.value = 4.6;
        const d = ctx.createGain();
        d.gain.value = 9;
        lfo.connect(d);
        d.connect(osc.detune);
        lfo.start(when);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(gain, when + 2.4);
      node.connect(g);
      g.connect(this.mus);
      osc.start(when);
      return { osc, g, lfo };
    }
    stopVoices(rel, when) {
      const t = Math.max(this.ctx.currentTime, when || 0);
      for (const v of this.voices || []) {
        // hold the value the attack has reached rather than drop to where it started
        if (v.g.gain.cancelAndHoldAtTime) v.g.gain.cancelAndHoldAtTime(t);
        else v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(0, t, rel / 3);
        v.osc.stop(t + rel * 1.6);
        if (v.lfo) v.lfo.stop(t + rel * 1.6);
      }
      this.voices = [];
    }

    // ---------------------------------------------------------------- continuous beds
    // noise → filters (optionally swept by a slow LFO) → tremolo → level
    bed(kind, filters, base, am) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.buf[kind];
      src.loop = true;
      let node = src;
      for (const f of filters) {
        const b = ctx.createBiquadFilter();
        b.type = f.type || 'bandpass';
        b.frequency.value = f.f;
        b.Q.value = f.q || 0.7;
        if (f.lfo) this.lfo(f.lfo[0], f.lfo[1], b.frequency);
        node.connect(b);
        node = b;
      }
      const L = this.levelOut(node, base, am);
      src.start(this.ctx.currentTime, Math.random() * src.buffer.duration);
      return L;
    }
    // oscillators [[freq, gain, type, detune]] → low-pass → tremolo → level
    drone(parts, lp, base, am, lpLfo) {
      const ctx = this.ctx;
      const sum = ctx.createGain();
      for (const [f, g, type, det] of parts) {
        const o = ctx.createOscillator();
        o.type = type || 'sine';
        o.frequency.value = f;
        if (det) o.detune.value = det;
        const gg = ctx.createGain();
        gg.gain.value = g;
        o.connect(gg);
        gg.connect(sum);
        o.start();
      }
      let node = sum;
      if (lp) {
        const b = ctx.createBiquadFilter();
        b.type = 'lowpass';
        b.frequency.value = lp;
        b.Q.value = 1.2;
        if (lpLfo) this.lfo(lpLfo[0], lpLfo[1], b.frequency);
        sum.connect(b);
        node = b;
      }
      return this.levelOut(node, base, am);
    }
    levelOut(node, base, am) {
      const ctx = this.ctx;
      if (am) {
        // tremolo: gain swings between 1 - depth and 1
        const t = ctx.createGain();
        t.gain.value = 1 - am[1] / 2;
        this.lfo(am[0], am[1] / 2, t.gain);
        node.connect(t);
        node = t;
      }
      const level = ctx.createGain();
      level.gain.value = 0;
      node.connect(level);
      level.connect(this.amb);
      return { level, base };
    }
    lfo(freq, depth, param) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.frequency.value = freq * (0.85 + Math.random() * 0.3);
      const d = ctx.createGain();
      d.gain.value = depth;
      o.connect(d);
      d.connect(param);
      o.start();
    }
  }

  const LAYERS = {
    room: (s) => s.bed('brown', [{ type: 'lowpass', f: 240 }], 0.55),
    hum: (s) => s.drone([[50, 0.5], [100, 0.22], [150, 0.08]], 0, 0.05),
    static: (s) => s.bed('white', [{ f: 2700, q: 0.45 }], 0.08, [6.1, 0.5]),
    wind: (s) => s.bed('pink', [{ f: 480, q: 0.8, lfo: [0.06, 220] }], 0.75, [0.11, 0.7]),
    howl: (s) => s.bed('pink', [{ f: 820, q: 8, lfo: [0.045, 300] }], 0.55, [0.08, 0.8]),
    rain: (s) => s.bed('rain', [{ type: 'highpass', f: 900 }, { type: 'lowpass', f: 8500 }], 0.5, [0.5, 0.15]),
    sea: (s) => s.bed('brown', [{ type: 'lowpass', f: 380 }], 0.9, [0.085, 0.75]),
    surf: (s) => s.bed('white', [{ f: 1500, q: 0.45 }], 0.05, [0.085, 0.95]),
    rumble: (s) => s.bed('brown', [{ type: 'lowpass', f: 90 }], 1.5, [0.15, 0.4]),
    engine: (s) => s.drone([[57, 0.5, 'sawtooth'], [60.4, 0.5, 'sawtooth'], [114, 0.25, 'sawtooth', 8]], 420, 0.2, [0.4, 0.25], [0.13, 90]),
    ship: (s) => s.drone([[39, 0.8], [78, 0.3, 'triangle']], 240, 0.32, [3.4, 0.35]),
    fire: (s) => s.bed('brown', [{ type: 'lowpass', f: 330 }], 0.85, [0.35, 0.4]),
    crowd: (s) => {
      // four voice bands, each swelling on its own, make a murmur
      const ctx = s.ctx, sum = ctx.createGain();
      for (const [f, rate] of [[380, 0.41], [640, 0.57], [1050, 0.73], [1600, 0.93]]) {
        const src = ctx.createBufferSource();
        src.buffer = s.buf.pink;
        src.loop = true;
        const b = ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = 1.6;
        const t = ctx.createGain();
        t.gain.value = 0.5;
        s.lfo(rate, 0.45, t.gain);
        src.connect(b);
        b.connect(t);
        t.connect(sum);
        src.start(ctx.currentTime, Math.random() * src.buffer.duration);
      }
      return s.levelOut(sum, 1.5);
    },
    siren: (s) => {
      const ctx = s.ctx, o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 470;
      s.lfo(0.075, 180, o.frequency);
      const b = ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.value = 1300;
      o.connect(b);
      o.start();
      const L = s.levelOut(b, 0.035);
      const v = ctx.createGain();
      v.gain.value = 0.8;
      L.level.connect(v);
      v.connect(s.verbIn);
      return L;
    },
    flutter: (s) => s.bed('pink', [{ f: 330, q: 1 }], 0.9, [8.5, 0.85]),
    roar: (s) => s.bed('brown', [{ type: 'lowpass', f: 170 }], 1.4, [0.05, 0.5]),
  };

  // ------------------------------------------------------------------ what each scene sounds like
  function recipe(sc) {
    const p = sc.params || {};
    const R = { layers: {}, gens: [], music: 0.5, pulse: false };
    const L = (name, v) => (R.layers[name] = Math.max(R.layers[name] || 0, v));
    const G = (type, every, opts, first) => R.gens.push({ type, every, opts, first });
    const boom = (near, every) => G('boom', every, { near });
    const w = p.weather, night = p.time === 'night';
    switch (sc.kit) {
      case 'map':
        L('room', 0.25);
        L('rumble', 0.25);
        G('tick', [1, 1], { gain: 0.06 }, 0.5);
        R.music = 1;
        break;
      case 'conference':
        L('room', 0.8);
        G('paper', [7, 15]);
        if (p.action === 'signing') G('pen', [4, 8], null, 2);
        if (p.action === 'toast') G('glass', [30, 60], null, 2.5);
        if (night) G('tick', [1, 1], null, 0.3);
        if (p.room === 'train-car') {
          L('rumble', 0.3);
          G('clack', [1.3, 1.3]);
        }
        if (p.room === 'ship-deck') {
          L('sea', 0.5);
          L('wind', 0.45);
        }
        if (p.room === 'bunker') {
          L('rumble', 0.55);
          boom(0.12, [7, 15]);
        }
        R.music = 0.45;
        break;
      case 'signing':
        L('room', 0.8);
        G('pen', [3, 6], null, 1.5);
        G('paper', [6, 12]);
        G('tick', [1, 1], { gain: 0.08 }, 0.4);
        R.music = 0.4;
        break;
      case 'portrait':
        L('room', 0.75);
        if (p.light === 'fire') {
          L('fire', 0.3);
          G('crackle', [0.4, 1.4]);
        }
        if (p.background === 'window-rain') L('rain', 0.4);
        if (p.background === 'field') L('wind', 0.45);
        if (p.background === 'bunker') {
          L('rumble', 0.5);
          boom(0.12, [8, 16]);
        }
        if (p.light === 'moon') L('wind', 0.25);
        if (p.light === 'lamp' || p.light === 'window') G('tick', [1, 1], { gain: 0.07 }, 0.4);
        R.music = 0.55;
        break;
      case 'warroom':
        L('room', 0.8);
        G('paper', [6, 12]);
        if (p.type === 'ship-bridge') {
          L('ship', 0.55);
          L('sea', 0.4);
          L('wind', 0.35);
        } else if (p.type === 'command-tent') {
          L('wind', 0.45);
          L('rumble', 0.4);
          boom(0.12, [6, 13]);
        } else {
          G('teletype', [9, 16], { gain: 0.5 }, 3);
          G('phone', [24, 45], null, 8);
        }
        R.music = 0.45;
        break;
      case 'telegram':
        L('room', 0.6);
        if (p.medium === 'teletype') {
          L('hum', 0.4);
          G('teletype', [2.6, 4.2], null, 0.4);
        } else if (p.medium === 'typewriter') G('typing', [1.6, 3.2], null, 0.4);
        else if (p.medium === 'telegraph') G('morse', [2.8, 4.5], null, 0.5);
        else G('paper', [3, 6], null, 0.8);
        if (p.setting === 'field' || p.setting === 'green') L('wind', 0.35);
        if (p.setting === 'tunnel' || p.setting === 'bunker') {
          L('rumble', 0.45);
          boom(0.1, [9, 16]);
        }
        if (p.setting === 'ship') {
          L('sea', 0.35);
          L('ship', 0.4);
        }
        R.music = 0.4;
        break;
      case 'radio':
        L('static', 0.9);
        L('hum', 0.6);
        G('crackle', [0.5, 2.2], { gain: 0.07 });
        if (p.place === 'street') {
          L('wind', 0.35);
          L('rumble', 0.15);
        } else L('room', 0.7);
        if (p.listeners === 'crowd' || p.listeners === 'soldiers') L('crowd', 0.2);
        if (p.place === 'home' && night) G('tick', [1, 1], { gain: 0.06 }, 0.4);
        if (w === 'rain') L('rain', 0.25);
        R.music = 0.35;
        break;
      case 'speech': {
        const outdoor = ['rally', 'square', 'balcony', 'parade'].includes(p.venue);
        if (outdoor) {
          L('wind', 0.25);
          L('crowd', p.crowd === false ? 0.25 : 0.8);
          if (p.crowd !== false) G('applause', [16, 26], { gain: 0.5 }, 6);
        } else if (p.venue === 'studio') {
          L('room', 0.5);
          L('hum', 0.35);
          L('static', 0.3);
        } else {
          L('room', 0.6);
          if (p.crowd !== false) {
            L('crowd', 0.3);
            G('applause', [20, 34], { gain: 0.35 }, 9);
          }
        }
        R.music = 0.4;
        break;
      }
      case 'street':
        L('wind', 0.35);
        L('rumble', 0.2);
        if (p.mood === 'celebration' || p.mood === 'parade') {
          L('crowd', 0.75);
          G('applause', [8, 14], { gain: 0.45 }, 2);
          G('bell', [3.5, 5], { f: 247, gain: 0.08, distant: true }, 1);
          if (p.mood === 'parade') G('march', [0.55, 0.55], null, 0.2);
        } else if (p.mood === 'mourning') {
          L('crowd', 0.15);
          G('bell', [9, 13], { f: 165, gain: 0.12, distant: true }, 2);
        } else if (p.mood === 'riot') {
          L('crowd', 0.9);
          boom(0.25, [5, 10]);
        } else if (p.mood === 'refugees' || p.mood === 'queue') {
          L('crowd', 0.3);
          L('wind', 0.5);
        } else if (p.mood === 'resistance') {
          G('mg', [8, 15], { near: 0.15 });
          boom(0.1, [10, 18]);
        } else if (p.mood === 'ghetto') L('wind', 0.5);
        R.music = 0.55;
        break;
      case 'city':
        L('wind', 0.35);
        if (p.state === 'burning' || p.state === 'bombing') {
          L('fire', 0.55);
          L('siren', 1);
          G('crackle', [0.2, 0.8], { gain: 0.1 });
          boom(0.35, [2, 5]);
          if (p.state === 'bombing') L('engine', 0.6);
        } else if (p.state === 'ruins') {
          L('wind', 0.55);
          L('fire', 0.15);
          boom(0.08, [10, 18]);
        } else if (p.state === 'siege') {
          L('wind', 0.6);
          L('howl', 0.25);
          boom(0.15, [5, 11]);
        } else if (p.state === 'liberated') {
          L('crowd', 0.6);
          G('bell', [4, 6], { f: 220, gain: 0.08, distant: true }, 1);
        } else if (night) L('siren', 0.4);
        R.music = 0.55;
        break;
      case 'battle':
        L('rumble', 0.85);
        L('wind', 0.3);
        boom(0.4, [1.6, 4.5]);
        G('mg', [3.5, 8], { near: 0.35 });
        if (p.terrain === 'desert' || p.terrain === 'steppe' || p.terrain === 'mountains' || w === 'dust') L('wind', 0.55);
        if (p.terrain === 'snow' || w === 'snow') L('howl', 0.22);
        if (w === 'smoke' || p.terrain === 'city-ruins') {
          L('fire', 0.25);
          G('crackle', [0.5, 1.5], { gain: 0.08 });
        }
        R.music = 0.5;
        R.pulse = true;
        break;
      case 'landing':
        L('sea', 0.85);
        L('surf', 0.9);
        L('wind', 0.4);
        L('rumble', 0.5);
        L('engine', 0.18);
        boom(0.45, [2, 5]);
        G('mg', [3, 7], { near: 0.4 });
        R.music = 0.5;
        R.pulse = true;
        break;
      case 'naval':
        L('sea', 0.85);
        L('wind', 0.45);
        L('ship', 0.4);
        if (p.type === 'surface-battle' || p.type === 'harbor-attack' || p.type === 'carrier-battle' || p.type === 'landing-fleet') {
          boom(0.5, [1.5, 4]);
          G('mg', [3, 7], { near: 0.3 });
          G('flak', [1.5, 3.5]);
          R.pulse = true;
        }
        if (p.type === 'sinking') {
          G('groan', [5, 9], null, 1.2);
          boom(0.3, [7, 13]);
        }
        if (p.type === 'u-boat' || p.type === 'periscope') {
          L('ship', 0.6);
          G('ping', [4.5, 6], null, 1);
        }
        if (p.type === 'convoy') L('ship', 0.6);
        if (p.type === 'evacuation') {
          L('crowd', 0.2);
          boom(0.15, [6, 12]);
        }
        if (w === 'storm') {
          L('howl', 0.4);
          L('rain', 0.45);
          G('thunder', [8, 15], null, 3);
        }
        if (w === 'fog') G('foghorn', [12, 18], null, 2);
        R.music = 0.5;
        break;
      case 'air':
        L('engine', 1);
        L('wind', 0.35);
        if (p.type === 'dogfight') {
          G('flyby', [3.5, 6.5], null, 1);
          G('mg', [2, 4.5], { near: 0.5 });
          R.pulse = true;
        }
        if (p.type === 'dive-bombing') G('stuka', [7, 10], null, 1);
        if (p.type === 'night-raid') {
          G('flak', [0.8, 2.2]);
          boom(0.15, [3, 7]);
        }
        if (p.type === 'carrier-strike' || p.type === 'kamikaze') {
          G('flak', [0.7, 1.8]);
          G('mg', [2, 4], { near: 0.35 });
          boom(0.4, [3, 6]);
          R.pulse = true;
        }
        if (p.type === 'paratroopers') L('wind', 0.7);
        R.music = 0.5;
        break;
      case 'memorial':
        L('wind', ['snowfield', 'rails', 'wire', 'empty-street'].includes(p.motif) ? 0.5 : 0.3);
        if (p.motif === 'candles' || p.motif === 'names' || p.motif === 'gate') G('bell', [14, 22], { f: 165, gain: 0.1, distant: true }, 3);
        if (p.motif === 'snowfield') L('howl', 0.2);
        R.music = 0.85;
        break;
      case 'flag':
        L('wind', 0.6);
        L('flutter', 0.55);
        if (p.place === 'summit') L('howl', 0.3);
        if (p.place === 'square') L('crowd', 0.35);
        if (p.place === 'rooftop') {
          L('rumble', 0.3);
          boom(0.1, [8, 14]);
        }
        R.music = 0.65;
        break;
      case 'train':
        if (p.type === 'armistice-carriage') {
          L('room', 0.7);
          L('wind', 0.3);
        } else {
          L('rumble', 0.6);
          L('wind', 0.3);
          G('clack', [1.3, 1.3], null, 0.2);
          G('whistle', [11, 18], null, 2);
          G('steam', [5, 9], null, 3);
        }
        if (w === 'snow') L('howl', 0.25);
        R.music = 0.5;
        break;
      case 'enigma':
        L('room', 0.75);
        G('rotor', [0.25, 0.55], null, 0.6);
        if (p.type === 'cipher-office') G('teletype', [8, 14], { gain: 0.45 }, 4);
        R.music = 0.45;
        break;
      case 'atomic':
        L('roar', 1);
        L('wind', 0.6);
        L('rumble', 0.6);
        R.music = 0.3;
        break;
      default:
        L('room', 0.5);
    }
    // weather, wherever the kit has not already set it
    if (w === 'rain') L('rain', sc.kit === 'radio' ? 0.25 : 0.5);
    if (w === 'storm' && sc.kit !== 'naval') {
      L('rain', 0.55);
      L('howl', 0.3);
      G('thunder', [9, 16], null, 3);
    }
    if (w === 'snow' && sc.kit !== 'radio') L('wind', 0.5);
    if (w === 'fog') L('wind', 0.25);
    return R;
  }

  NF.Sound = Sound;
  NF.soundRecipe = recipe;
})();
