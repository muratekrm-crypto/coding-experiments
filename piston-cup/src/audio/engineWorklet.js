// AudioWorklet processor: one complete "car voice" (V8 engine + tyres + spatialiser).
//
// The processor is written as a plain function so that `Function.prototype.toString()` yields the worklet module source
// (no bundler helpers may be referenced from inside it - keep it self-contained, no class fields, no imports).
// The same source is evaluated in Node by tests/audio.test.mjs with a tiny AudioWorklet shim.
//
// Signal flow (per voice, mono until the spatialiser at the very end). The whole synthesis core runs at sr/2 (24 kHz) and is
// linearly up-sampled into the full-rate spatialiser - this halves the cost; the engine has no useful energy above ~10 kHz.
//   crank phase (rpm/120 cycles/s) --> 8 cylinder windows (firing order, per-cylinder gain/timing = "burble")
//     --> exhaust pulse table (soft hump <-> bright blowdown crossfaded by load), multiplicative combustion noise
//     --> dry pulse + parallel bank of 9 two-pole resonators (header/collector/pipe modes, fixed in Hz => formant sweeps)
//     --> radiation tilt shelf + intake roar (band-passed noise, AM at firing rate) + valve tick + gear/accessory whine
//     --> soft saturation (load dependent) --> tone low-pass --> pops (lift-off / limiter / shift) + tyre layer
//   --> delay line (propagation delay => physical Doppler, driven by `delay` + `drate`) --> per-ear taps (ITD)
//   --> per-ear 2x one-pole low-pass (air absorption / head shadow) --> equal-power pan --> out L/R
export function engineWorkletMain() {
  'use strict';
  const PI = Math.PI, TWO_PI = 2 * PI;
  const TAB = 512;                 // pulse table resolution (per firing interval)
  const NM = 9;                    // exhaust modes
  const MODE_F = [78, 142, 231, 340, 560, 900, 1450, 2400, 3700];
  const MODE_Q = [3.0, 4.5, 5.0, 6.0, 3.2, 2.6, 2.4, 2.2, 2.0];
  const MODE_G = [0.80, 1.0, 0.80, 0.6, 0.9, 1.0, 1.3, 1.7, 1.5];
  const BANK = [0, 1, 1, 0, 1, 0, 0, 1];   // 1-8-4-3-6-5-7-2 : left/right bank of each firing slot (cross-plane V8)
  const DL = 1 << 17, MASK = DL - 1;      // delay line (2.7 s @ 48 kHz)

  const SOFT = new Float64Array(TAB + 2), BRIGHT = new Float64Array(TAB + 2);
  (function buildTables() {
    let ms = 0, mb = 0;
    for (let i = 0; i < TAB + 2; i++) {
      const u = i / TAB;
      // soft: asymmetric raised-cosine hump (blow-down pressure, ~55 deg of crank)
      const w = 0.33;
      let s = 0;
      if (u < w) { const x = u / w; const q = Math.sin(PI * Math.pow(x, 0.72)); s = q * q; }
      // bright: sharp valve-opening spike with exponential decay and a late taper to zero
      const a = 0.012;
      let b = u < a ? 0.5 * (1 - Math.cos(PI * u / a)) : 1;
      b *= Math.exp(-(u - a) / 0.05);
      if (u > 0.8) b *= 0.5 * (1 + Math.cos(PI * Math.min(1, (u - 0.8) / 0.2)));
      SOFT[i] = s; BRIGHT[i] = b;
      if (s > ms) ms = s; if (b > mb) mb = b;
    }
    for (let i = 0; i < TAB + 2; i++) { SOFT[i] /= ms; BRIGHT[i] /= mb; }
  })();

  function mulberry(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fin = (v, d) => (v === v && v > -1e9 && v < 1e9) ? v : d;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  class V8Voice extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      const k = 'k-rate';
      const d = (name, def, lo, hi) => ({ name, defaultValue: def, minValue: lo, maxValue: hi, automationRate: k });
      return [
        d('rpm', 1000, 0, 30000), d('throttle', 0, 0, 1), d('load', 0, 0, 1), d('skid', 0, 0, 1), d('dirt', 0, 0, 1),
        d('speed', 0, -200, 400), d('gain', 1, 0, 8), d('delay', 0, 0, 1.3), d('drate', 0, -2, 2),
        d('pan', 0, -1, 1), d('front', 1, -1, 1), d('lp', 20000, 100, 24000),
        d('active', 0, 0, 1), d('reset', 0, 0, 1e9), d('shift', 0, 0, 1e9), d('lod', 1, 0, 1),
        d('seed', 1, 0, 2147483647), d('maxRpm', 9000, 3000, 30000), d('idleRpm', 1000, 300, 6000), d('cyl', 8, 2, 12),
      ];
    }

    constructor() {
      super();
      this.sr = sampleRate;
      this.dl = new Float32Array(DL);
      this.Y1 = new Float64Array(NM); this.Y2 = new Float64Array(NM);
      this.C1 = new Float64Array(NM); this.C2 = new Float64Array(NM); this.G = new Float64Array(NM);
      this.cylG = new Float64Array(12); this.cylJ = new Float64Array(12);
      this.lastReset = -1; this.lastShift = 0;
      this.fadeTime = 0.22;
      this.rpmLast = 1000;
      this.init({ seed: [1], cyl: [8], idleRpm: [1000], maxRpm: [9000], rpm: [1000], delay: [0], drate: [0] });
    }

    init(P) {
      const sr = this.sr;
      const rnd = mulberry((P.seed[0] | 0) || 1);
      this.rs = (((P.seed[0] | 0) * 2654435761) | 0) || 0x1234567;   // noise rng (xorshift32)
      this.rs2 = (this.rs ^ 0x5bd1e995) | 0 || 77;                  // event rng
      this.nCyl = clamp(Math.round(fin(P.cyl[0], 8)), 2, 12);
      this.idleRpm = fin(P.idleRpm[0], 1000); this.maxRpm = fin(P.maxRpm[0], 9000);
      // ---- per-car character
      const g = () => (rnd() + rnd() + rnd() - 1.5) * 2;           // ~N(0,1)
      this.pitch = 0.95 + 0.10 * rnd();                            // pipe/collector length
      this.rough = 0.25 + 0.30 * rnd();                            // combustion noise
      this.kap = 0.30 + 0.35 * rnd();
      this.brightC = 0.85 + 0.30 * rnd();
      this.whO1 = 5.9 + 1.8 * rnd(); this.whO2 = 2.2 + 0.6 * rnd();
      this.intakeF = 0.88 + 0.24 * rnd();
      const sg = 0.05 + 0.07 * rnd();
      for (let c = 0; c < 12; c++) {
        const bk = BANK[c & 7];
        this.cylG[c] = clamp(1 + sg * g() + (bk ? -0.05 : 0.04), 0.7, 1.3);
        this.cylJ[c] = (bk ? 0.035 : 0.0) + 0.02 * rnd();
      }
      this.dl.fill(0);
      this.Y1.fill(0); this.Y2.fill(0);
      const rpm0 = clamp(fin(P.rpm[0], 1000), 0, 30000);
      this.r1 = rpm0; this.r2 = rpm0;
      this.ph = rnd(); this.lastC = -1; this.curAmp = 0; this.curJit = 0; this.venv = 0;
      this.dcx = 0; this.dcy = 0; this.f1 = 0; this.f2 = 0; this.lpT = 0;
      this.iy1 = 0; this.iy2 = 0; this.rumb = 0; this.vy1 = 0; this.vy2 = 0;
      this.wx1 = 1; this.wy1 = 0; this.wx2 = 1; this.wy2 = 0;
      this.popE = 0; this.pa1 = 0; this.pa2 = 0; this.pb1 = 0; this.pb2 = 0; this.xPrev = 0;
      this.thr = 0; this.ld = 0; this.skid = 0; this.dirt = 0;
      this.cutT = 0; this.limPh = 0; this.limCut = 0; this.limOn = 0;
      // tyres
      this.sq1 = [0, 0]; this.sq2 = [0, 0]; this.fsw = 0; this.sqAM = 0;
      this.sc1 = 0; this.sc2 = 0; this.tr1 = 0; this.ro1 = 0; this.ro2 = 0; this.gr1 = 0; this.gr2 = 0;
      // spatial
      this.wp = 0; this.tau = clamp(fin(P.delay[0], 0), 0, 1.3); this.drateS = fin(P.drate[0], 0);
      this.l1 = 0; this.l2 = 0; this.r1l = 0; this.r2l = 0;
      this.fade = 0;
      // previous-block control values (for per-sample interpolation)
      this.c_ampE = 0; this.c_intK = 0; this.c_drv = 1; this.c_wS = 1; this.c_wB = 0;
      this.c_sq = 0; this.c_scr = 0; this.c_roar = 0; this.c_mech = 0; this.c_gain = 0;
      this.pSkip = 0; this.lump = 0.1; this.limNow = 0;
      this.firstBlock = true;
    }

    // event rng 0..1
    rnd2() {
      let x = this.rs2;
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      this.rs2 = x;
      return (x >>> 0) / 4294967296;
    }

    fire(c) {
      const r = this.rnd2();
      let a = this.cylG[c];
      a *= 1 + this.lump * ((this.rnd2() + this.rnd2() + this.rnd2() - 1.5) * 1.4);
      if (r < this.pSkip) a *= 0.1;
      else if (this.limNow > 0.5 && r > 0.15) a *= 0.08;
      return a < 0 ? 0 : a;
    }

    process(inputs, outputs, P) {
      const out = outputs[0];
      const L = out[0], R = out.length > 1 ? out[1] : out[0];
      const n = L.length, sr = this.sr, srC = sr * 0.5, bd = n / sr, nh = n >> 1, invC = 1 / nh, inv = 1 / n;
      if (n < 2) return true;

      if (P.reset[0] !== this.lastReset) { this.init(P); this.lastReset = P.reset[0]; }
      const active = P.active[0] > 0.5;
      const fadeStep = bd / this.fadeTime;
      const fade0 = this.fade;
      const fade1 = active ? Math.min(1, fade0 + fadeStep) : Math.max(0, fade0 - fadeStep);
      if (fade0 === 0 && fade1 === 0) { L.fill(0); if (R !== L) R.fill(0); return true; }
      this.fade = fade1;

      // ------------------------------------------------------------------ parameters (sanitised)
      const rpmT = clamp(fin(P.rpm[0], this.rpmLast), 0, 30000); this.rpmLast = rpmT;
      const thrT = clamp(fin(P.throttle[0], 0), 0, 1), ldT = clamp(fin(P.load[0], thrT), 0, 1);
      const skidT = clamp(fin(P.skid[0], 0), 0, 1), dirtT = clamp(fin(P.dirt[0], 0), 0, 1);
      const spd = Math.abs(fin(P.speed[0], 0));
      const full = P.lod[0] > 0.5;
      const maxRpm = this.maxRpm, idleRpm = this.idleRpm;
      const nCyl = this.nCyl;

      // control smoothing (per block, then linear interpolation per sample)
      this.thr += (thrT - this.thr) * (1 - Math.exp(-bd / 0.035));
      this.ld += (ldT - this.ld) * (1 - Math.exp(-bd / 0.06));
      this.skid += (skidT - this.skid) * (1 - Math.exp(-bd / 0.05));
      this.dirt += (dirtT - this.dirt) * (1 - Math.exp(-bd / 0.15));
      const thr = this.thr, ld = this.ld, skid = this.skid, dirt = this.dirt;
      const rn = clamp((this.r2 - idleRpm) / (maxRpm - idleRpm), 0, 1.15);

      // shift event (upshift ignition cut + mechanical pop)
      if (P.shift[0] !== this.lastShift) { this.lastShift = P.shift[0]; this.cutT = 0.08; this.popE += 0.7; }
      let cutF = 1;
      if (this.cutT > 0) { this.cutT -= bd; cutF = 0.12; }

      // rev limiter: ignition-cut pattern ~13 Hz, pops on each cut
      const limWant = rpmT >= maxRpm * 0.982 && thrT > 0.5;
      this.limOn += ((limWant ? 1 : 0) - this.limOn) * Math.min(1, bd / 0.03);
      let limCutNow = 0;
      if (this.limOn > 0.5) {
        const was = this.limPh;
        this.limPh += bd * 13;
        const fr = this.limPh - Math.floor(this.limPh);
        limCutNow = fr < 0.52 ? 1 : 0;
        if (Math.floor(this.limPh) !== Math.floor(was)) this.popE += 1.0;
      }
      this.limNow = limCutNow;
      this.limCut += (limCutNow - this.limCut) * Math.min(1, bd / 0.012);
      const limK = this.limCut * this.limOn;
      const rpmMod = 1 - 0.011 * limK;

      // overrun / lift-off burble and pops
      const ov = (1 - thr) * clamp((this.r2 - 2400) / 3200, 0, 1);
      this.pSkip = 0.30 * ov * (0.5 + 0.5 * this.rough) + 0.035 * Math.pow(1 - clamp(rn, 0, 1), 3) * (1 - 0.5 * thr);
      this.lump = 0.04 + 0.26 * Math.pow(1 - clamp(rn, 0, 1), 2) + 0.10 * this.rough * (1 - ld);
      if (ov > 0.05 && this.rnd2() < ov * ov * 9 * bd) this.popE += 0.9 + 1.3 * this.rnd2();

      // engine levels
      const lvl = 0.30 + 0.70 * Math.pow(Math.min(rn, 1.1), 0.75);
      const loadAmp = 0.17 + 0.83 * Math.pow(ld, 0.85);
      const ampE1 = loadAmp * lvl * cutF * (1 - 0.88 * limK);
      const intK1 = (0.035 + 0.965 * Math.pow(thr, 0.9)) * (0.30 + 0.70 * rn) * 0.40 * (full ? 1 : 0.8) * (1 - 0.7 * limK) * (cutF < 1 ? 0.4 : 1);
      const drv1 = 1 + 1.7 * ld * (0.45 + 0.55 * rn);
      const lm = clamp(0.10 + 0.90 * ld, 0, 1) * this.brightC;
      const wS1 = 1 - 0.55 * lm, wB1 = 2.0 * lm;
      const mech1 = full ? (0.2 + 0.8 * rn) * (0.4 + 0.6 * ld) : 0;

      // exhaust mode coefficients (temperature rises with load -> modes shift up a few %)
      const tf = this.pitch * (1 + 0.035 * ld);
      const Y1 = this.Y1, Y2 = this.Y2, C1 = this.C1, C2 = this.C2, G = this.G;
      for (let m = 0; m < NM; m++) {
        const f = MODE_F[m] * tf, w0 = TWO_PI * f / srC, r = Math.exp(-PI * f / (MODE_Q[m] * srC));
        C1[m] = 2 * r * Math.cos(w0); C2[m] = -r * r;
        G[m] = MODE_G[m] * (1 - r) * Math.sqrt(1 + r * r - 2 * r * Math.cos(2 * w0));
      }
      const g0 = G[0], a0 = C1[0], b0 = C2[0];
      const g1 = G[1], a1 = C1[1], b1 = C2[1];
      const g2 = G[2], a2 = C1[2], b2 = C2[2];
      const g3 = G[3], a3 = C1[3], b3 = C2[3];
      const g4 = G[4], a4 = C1[4], b4 = C2[4];
      const g5 = G[5], a5 = C1[5], b5 = C2[5];
      const g6 = G[6], a6 = C1[6], b6 = C2[6];
      const g7 = G[7], a7 = C1[7], b7 = C2[7];
      const g8 = G[8], a8 = C1[8], b8 = C2[8];
      let u0 = Y1[0], v0 = Y2[0];
      let u1 = Y1[1], v1 = Y2[1];
      let u2 = Y1[2], v2 = Y2[2];
      let u3 = Y1[3], v3 = Y2[3];
      let u4 = Y1[4], v4 = Y2[4];
      let u5 = Y1[5], v5 = Y2[5];
      let u6 = Y1[6], v6 = Y2[6];
      let u7 = Y1[7], v7 = Y2[7];
      let u8 = Y1[8], v8 = Y2[8];
      // intake band-pass (centre follows rpm), valve tick band-pass, pop "bark" resonators
      const fi = (260 + 700 * clamp(rn, 0, 1.1)) * this.intakeF;
      const wi = TWO_PI * fi / srC, ri = Math.exp(-PI * fi / (1.4 * srC));
      const ci1 = 2 * ri * Math.cos(wi), ci2 = -ri * ri, gi = (1 - ri) * Math.sqrt(1 + ri * ri - 2 * ri * Math.cos(2 * wi)) * 2.2;
      const wv = TWO_PI * 3800 / srC, rv = Math.exp(-PI * 3800 / (1.1 * srC));
      const cv1 = 2 * rv * Math.cos(wv), cv2 = -rv * rv, gv = (1 - rv) * Math.sqrt(1 + rv * rv - 2 * rv * Math.cos(2 * wv)) * 1.8;
      const vdec = Math.exp(-1 / (srC * 0.00055));
      const krum = 1 - Math.exp(-TWO_PI * 140 / srC);
      const popDec = Math.exp(-1 / (srC * (0.010 + 0.012 * this.rough)));
      const wpa = TWO_PI * 420 / srC, rpa = Math.exp(-PI * 420 / (1.8 * srC)), cpa1 = 2 * rpa * Math.cos(wpa), cpa2 = -rpa * rpa, gpa = (1 - rpa) * 1.6;
      const wpb = TWO_PI * 1350 / srC, rpb = Math.exp(-PI * 1350 / (1.4 * srC)), cpb1 = 2 * rpb * Math.cos(wpb), cpb2 = -rpb * rpb, gpb = (1 - rpb) * 1.6;
      // whine phasors
      const rps = this.r2 / 60;
      const cw1 = Math.cos(TWO_PI * rps * this.whO1 / srC), sw1 = Math.sin(TWO_PI * rps * this.whO1 / srC);
      const cw2 = Math.cos(TWO_PI * rps * this.whO2 / srC), sw2 = Math.sin(TWO_PI * rps * this.whO2 / srC);
      const whK = full ? 0.016 * clamp(rn * 1.4 - 0.1, 0, 1) * (0.3 + 0.7 * ld) : 0;
      // output tone low-pass: brighter at WOT
      const fcT = 2600 + 6800 * clamp(0.2 + 0.8 * ld, 0, 1);
      const kf = 1 - Math.exp(-TWO_PI * fcT / srC);
      const ks = 1 - Math.exp(-1 / (srC * 0.012));    // rpm smoothing (2 poles, ~12 ms each)
      const phInc = 1 / (120 * srC);
      const kT = 1 - Math.exp(-TWO_PI * 800 / srC), tilt = 1.2 + 1.3 * ld;

      // ---------------------------------------------------------------- tyre layer constants
      this.fsw += (this.rnd2() - 0.5) * 0.10 - this.fsw * 0.04;
      const sqF = (600 + 5.5 * spd + 260 * skid) * (1 + 0.07 * this.fsw);
      const sq1 = this.sq1, sq2 = this.sq2;
      const rq1 = Math.exp(-PI * sqF / (34 * srC)), cq11 = 2 * rq1 * Math.cos(TWO_PI * sqF / srC), cq12 = -rq1 * rq1;
      const gq1 = (1 - rq1) * Math.sqrt(1 + rq1 * rq1 - 2 * rq1 * Math.cos(2 * TWO_PI * sqF / srC));
      const sF2 = sqF * 1.507;
      const rq2 = Math.exp(-PI * sF2 / (22 * srC)), cq21 = 2 * rq2 * Math.cos(TWO_PI * sF2 / srC), cq22 = -rq2 * rq2;
      const gq2 = (1 - rq2) * Math.sqrt(1 + rq2 * rq2 - 2 * rq2 * Math.cos(2 * TWO_PI * sF2 / srC)) * 0.8;
      const fsc = 1900 + 40 * spd; const rsc = Math.exp(-PI * fsc / (0.9 * srC));
      const csc1 = 2 * rsc * Math.cos(TWO_PI * fsc / srC), csc2 = -rsc * rsc, gsc = (1 - rsc) * 1.6;
      const sqL1 = full ? Math.pow(skid, 1.35) * (1 - dirt) * 1.0 : 0;
      const scr1 = full ? (skid * 0.16 * (1 - dirt) + dirt * Math.min(1, spd / 40) * 0.10 * (0.5 + 0.5 * skid)) : 0;
      const dirtK = full ? dirt * Math.min(1, spd / 40) * (0.6 + 0.4 * skid) : 0;      // low rumble of grass / sand
      const roar1 = full ? Math.pow(Math.min(spd, 120) / 90, 1.4) * 0.05 * (1 - 0.4 * dirt) : 0;
      const krr = 1 - Math.exp(-TWO_PI * (180 + 5 * spd) / srC);
      const krg = 1 - Math.exp(-TWO_PI * 700 / srC);
      const gravP = dirt * Math.min(1, spd / 30) * 2200 / srC;
      const tyreOn = (dirtK > 0.002) || (sqL1 > 0.002) || (scr1 > 0.002) || (roar1 > 0.002) || this.c_sq > 0.002 || this.c_scr > 0.002 || this.c_roar > 0.002;

      // ---------------------------------------------------------------- spatial constants (full rate)
      const delayT = clamp(fin(P.delay[0], 0), 0, 1.3), drateT = clamp(fin(P.drate[0], 0), -2, 2);
      this.drateS += (drateT - this.drateS) * (1 - Math.exp(-bd / 0.012));
      const drate = this.drateS;
      let err = delayT - this.tau;
      if ((Math.abs(err) > 0.03 && fade0 < 0.6) || this.firstBlock) { this.tau = delayT; err = 0; }
      const kc = Math.abs(err) > 0.04 ? 0.25 : 0.025;
      const tau0 = this.tau;
      let tau1 = tau0 + drate * bd + err * kc;
      tau1 = clamp(tau1, 0.00005, 1.3);
      this.tau = tau1;
      const D0 = Math.max(1, tau0 * sr), D1 = Math.max(1, tau1 * sr), dD = (D1 - D0) * inv;
      const pan = clamp(fin(P.pan[0], 0), -1, 1), front = clamp(fin(P.front[0], 1), -1, 1);
      const itd = 0.00052 * Math.abs(pan) * sr;
      const itdL = pan > 0 ? itd : 0, itdR = pan < 0 ? itd : 0;
      const lpB = clamp(fin(P.lp[0], 20000), 150, 24000) * (0.55 + 0.45 * (front + 1) * 0.5);
      const fcL = Math.min(lpB * (1 - 0.55 * Math.max(0, pan)), 0.45 * sr), fcR = Math.min(lpB * (1 - 0.55 * Math.max(0, -pan)), 0.45 * sr);
      const aL = 1 - Math.exp(-TWO_PI * fcL / sr), aR = 1 - Math.exp(-TWO_PI * fcR / sr);
      const th = (pan * 0.82 + 1) * PI * 0.25;
      const pgL = Math.cos(th) * 1.2, pgR = Math.sin(th) * 1.2;
      const gain1 = clamp(fin(P.gain[0], 1), 0, 8) * (0.88 + 0.12 * (front + 1) * 0.5);
      if (this.firstBlock) { this.c_gain = gain1; }
      const gain0 = this.c_gain;
      const fadeA0 = Math.sin(fade0 * PI * 0.5), fadeA1 = Math.sin(fade1 * PI * 0.5);

      // ---------------------------------------------------------------- per-sample interpolation setup
      const fb = this.firstBlock;
      let ampE = fb ? ampE1 : this.c_ampE, dAmpE = (ampE1 - ampE) * invC;
      let intK = fb ? intK1 : this.c_intK, dIntK = (intK1 - intK) * invC;
      let drv = fb ? drv1 : this.c_drv, dDrv = (drv1 - drv) * invC;
      let wS = fb ? wS1 : this.c_wS, dwS = (wS1 - wS) * invC;
      let wB = fb ? wB1 : this.c_wB, dwB = (wB1 - wB) * invC;
      let mechK = fb ? mech1 : this.c_mech, dMech = (mech1 - mechK) * invC;
      let sqL = this.c_sq, dSq = (sqL1 - sqL) * invC;
      let scrL = this.c_scr, dScr = (scr1 - scrL) * invC;
      let roarL = this.c_roar, dRoar = (roar1 - roarL) * invC;
      let gOut = gain0 * fadeA0; const dG = (gain1 * fadeA1 - gOut) * inv;
      this.firstBlock = false;

      let r1 = this.r1, r2 = this.r2, ph = this.ph, lastC = this.lastC, curAmp = this.curAmp, curJit = this.curJit, venv = this.venv;
      let rs = this.rs, dcx = this.dcx, dcy = this.dcy, f1 = this.f1, f2 = this.f2, lpT = this.lpT;
      let iy1 = this.iy1, iy2 = this.iy2, rumb = this.rumb, vy1 = this.vy1, vy2 = this.vy2;
      let wx1 = this.wx1, wy1 = this.wy1, wx2 = this.wx2, wy2 = this.wy2;
      let popE = this.popE, pa1 = this.pa1, pa2 = this.pa2, pb1 = this.pb1, pb2 = this.pb2;
      let sa1 = sq1[0], sa2 = sq1[1], sb1 = sq2[0], sb2 = sq2[1];
      let sc1 = this.sc1, sc2 = this.sc2, ro1 = this.ro1, ro2 = this.ro2, gr1 = this.gr1, gr2 = this.gr2, sqAM = this.sqAM;
      let l1 = this.l1, l2 = this.l2, q1 = this.r1l, q2 = this.r2l, xPrev = this.xPrev;
      const dl = this.dl, kap = this.kap;
      let wp = this.wp;
      const wetW = 0.5, dryW = 1.0;

      for (let i = 0; i < n; i += 2) {
        // =============== synthesis core, runs at sr/2 ===============
        r1 += (rpmT - r1) * ks; r2 += (r1 - r2) * ks;
        ph += r2 * rpmMod * phInc; if (ph >= 1) ph -= 1;
        const cf = ph * nCyl; let c = cf | 0; if (c >= nCyl) c = nCyl - 1;
        const u = cf - c;
        if (c !== lastC) { lastC = c; curAmp = this.fire(c); curJit = this.cylJ[c]; venv = 1; }

        rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
        const w = rs * 4.656612875245797e-10;

        // ---- firing pulse (crank-angle domain table)
        let pe = 0;
        const ue = u - curJit;
        if (ue > 0) {
          const tp = ue * TAB, ix = tp | 0, fr = tp - ix;
          const s = SOFT[ix] + (SOFT[ix + 1] - SOFT[ix]) * fr;
          const b = BRIGHT[ix] + (BRIGHT[ix + 1] - BRIGHT[ix]) * fr;
          pe = s * wS + b * wB;
        }
        const p = curAmp * pe;
        const pd = p - dcx + 0.997 * dcy; dcx = p; dcy = pd;
        const e = p * (1 + kap * w);

        // ---- exhaust modes (unrolled)
        let wet = 0, y;
        y = g0 * e + a0 * u0 + b0 * v0; v0 = u0; u0 = y; wet += y;
        y = g1 * e + a1 * u1 + b1 * v1; v1 = u1; u1 = y; wet += y;
        y = g2 * e + a2 * u2 + b2 * v2; v2 = u2; u2 = y; wet += y;
        y = g3 * e + a3 * u3 + b3 * v3; v3 = u3; u3 = y; wet += y;
        y = g4 * e + a4 * u4 + b4 * v4; v4 = u4; u4 = y; wet += y;
        if (full) {
          y = g5 * e + a5 * u5 + b5 * v5; v5 = u5; u5 = y; wet += y;
          y = g6 * e + a6 * u6 + b6 * v6; v6 = u6; u6 = y; wet += y;
          y = g7 * e + a7 * u7 + b7 * v7; v7 = u7; u7 = y; wet += y;
          y = g8 * e + a8 * u8 + b8 * v8; v8 = u8; u8 = y; wet += y;
        }
        let x = (wetW * wet + dryW * pd) * ampE;
        // open-pipe radiation: rising high-frequency tilt (shelf above ~800 Hz)
        if (full) { lpT += kT * (x - lpT); x += tilt * (x - lpT); } else x *= 1.8;

        // ---- intake roar (noise band, AM at firing rate) + low rumble
        let yi;
        if (full) { yi = gi * w + ci1 * iy1 + ci2 * iy2; iy2 = iy1; iy1 = yi; } else yi = w * 0.35;
        rumb += krum * (w - rumb);
        x += (yi * (0.55 + 0.45 * pe) + rumb * 1.6) * intK;

        // ---- mechanical (valve tick + whine)
        if (mechK > 0.001) {
          rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
          const w3 = rs * 4.656612875245797e-10;
          const yv = gv * w3 + cv1 * vy1 + cv2 * vy2; vy2 = vy1; vy1 = yv;
          venv *= vdec;
          const nx1 = wx1 * cw1 - wy1 * sw1; wy1 = wx1 * sw1 + wy1 * cw1; wx1 = nx1;
          const nx2 = wx2 * cw2 - wy2 * sw2; wy2 = wx2 * sw2 + wy2 * cw2; wx2 = nx2;
          x += mechK * (yv * venv * 0.10 + whK * (wy1 + 0.7 * wy2) * 8);
        }

        // ---- soft saturation, tone
        const xd = x * drv;
        let sat;
        if (xd > 3) sat = 1; else if (xd < -3) sat = -1; else { const x2 = xd * xd; sat = xd * (27 + x2) / (27 + 9 * x2); }
        x = sat / drv * (1 + 0.30 * (drv - 1));
        f1 += kf * (x - f1); f2 += kf * (f1 - f2); x = f2;

        // ---- pops (burble / limiter / shift): decaying noise burst through two "bark" resonators, independent of engine level
        if (popE > 1e-4) {
          const pn = w * popE;
          const ya = gpa * pn + cpa1 * pa1 + cpa2 * pa2; pa2 = pa1; pa1 = ya;
          const yb = gpb * pn + cpb1 * pb1 + cpb2 * pb2; pb2 = pb1; pb1 = yb;
          x += (ya + 0.6 * yb) * 0.27 + pn * 0.018;
          popE *= popDec;
        }

        // ---- tyres
        if (tyreOn) {
          const ya = gq1 * w + cq11 * sa1 + cq12 * sa2; sa2 = sa1; sa1 = ya;
          const yb = gq2 * w + cq21 * sb1 + cq22 * sb2; sb2 = sb1; sb1 = yb;
          sqAM += 0.0014 * (w - sqAM);                                   // slow random AM
          const am = 0.75 + 8 * sqAM;
          const ys = gsc * w + csc1 * sc1 + csc2 * sc2; sc2 = sc1; sc1 = ys;
          ro1 += krr * (w - ro1); ro2 += krr * (ro1 - ro2);
          let tyre = (ya * 10.0 + yb * 6.4) * sqL * (am < 0.2 ? 0.2 : am) + ys * scrL * 1.2 + ro2 * (3.0 * roarL + 2.5 * dirtK);
          if (gravP > 0) {
            rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
            const wg = rs * 4.656612875245797e-10;
            if ((wg < 0 ? -wg : wg) < gravP) { gr1 += 0.9 * (wg < 0 ? -1 : 1); }
            gr2 += krg * (gr1 - gr2); gr1 *= 0.93;
            tyre += gr2 * 0.9 * (scrL > 0.001 ? 1 : 0);
          }
          x += tyre;
          sqL += dSq; scrL += dScr; roarL += dRoar;
        }
        ampE += dAmpE; intK += dIntK; drv += dDrv; wS += dwS; wB += dwB; mechK += dMech;

        // =============== 2x upsample (linear) + spatialiser at full rate ===============
        const xa = 0.5 * (xPrev + x); xPrev = x;
        for (let h = 0; h < 2; h++) {
          const xs = h ? x : xa, ii = i + h;
          dl[wp] = xs;
          const D = D0 + dD * ii;
          let rp = wp + DL - D - itdL, i0 = rp | 0, fr0 = rp - i0; i0 &= MASK;
          const sL = dl[i0] + (dl[(i0 + 1) & MASK] - dl[i0]) * fr0;
          let sR = sL;
          if (itd > 0) { rp = wp + DL - D - itdR; i0 = rp | 0; fr0 = rp - i0; i0 &= MASK; sR = dl[i0] + (dl[(i0 + 1) & MASK] - dl[i0]) * fr0; }
          wp = (wp + 1) & MASK;
          l1 += aL * (sL - l1); l2 += aL * (l1 - l2);
          q1 += aR * (sR - q1); q2 += aR * (q1 - q2);
          L[ii] = l2 * pgL * gOut; R[ii] = q2 * pgR * gOut;
          gOut += dG;
        }
      }

      // ---- write back
      this.r1 = r1; this.r2 = r2; this.ph = ph; this.lastC = lastC; this.curAmp = curAmp; this.curJit = curJit; this.venv = venv;
      this.rs = rs; this.dcx = dcx; this.dcy = dcy; this.f1 = f1; this.f2 = f2; this.lpT = lpT;
      this.iy1 = iy1; this.iy2 = iy2; this.rumb = rumb; this.vy1 = vy1; this.vy2 = vy2;
      Y1[0] = u0; Y2[0] = v0;
      Y1[1] = u1; Y2[1] = v1;
      Y1[2] = u2; Y2[2] = v2;
      Y1[3] = u3; Y2[3] = v3;
      Y1[4] = u4; Y2[4] = v4;
      Y1[5] = u5; Y2[5] = v5;
      Y1[6] = u6; Y2[6] = v6;
      Y1[7] = u7; Y2[7] = v7;
      Y1[8] = u8; Y2[8] = v8;
      const mn1 = 1 / Math.sqrt(wx1 * wx1 + wy1 * wy1 + 1e-30), mn2 = 1 / Math.sqrt(wx2 * wx2 + wy2 * wy2 + 1e-30);
      this.wx1 = wx1 * mn1; this.wy1 = wy1 * mn1; this.wx2 = wx2 * mn2; this.wy2 = wy2 * mn2;
      this.popE = popE; this.pa1 = pa1; this.pa2 = pa2; this.pb1 = pb1; this.pb2 = pb2;
      sq1[0] = sa1; sq1[1] = sa2; sq2[0] = sb1; sq2[1] = sb2;
      this.sc1 = sc1; this.sc2 = sc2; this.ro1 = ro1; this.ro2 = ro2; this.gr1 = gr1; this.gr2 = gr2; this.sqAM = sqAM;
      this.l1 = l1; this.l2 = l2; this.r1l = q1; this.r2l = q2; this.xPrev = xPrev;
      this.wp = wp;
      this.c_ampE = ampE1; this.c_intK = intK1; this.c_drv = drv1; this.c_wS = wS1; this.c_wB = wB1; this.c_mech = mech1;
      this.c_sq = sqL1; this.c_scr = scr1; this.c_roar = roar1; this.c_gain = gain1;
      return true;
    }
  }
  registerProcessor('v8-voice', V8Voice);
}

export const ENGINE_WORKLET_SOURCE = '(' + engineWorkletMain.toString() + ')();';
