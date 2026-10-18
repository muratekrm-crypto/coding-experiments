// Ground contact: tyre hum on pavement (band-passed pink noise rising with speed), rough rumble on
// grass/dirt (random AM), spray on water, metal scrape (resonant noise bank), rhythmic thumps over
// runway centreline lights / slab joints, and suspension knocks from gear-compression changes.
import { Voice, gain, filter, setNow } from '../voice.js';
import { rollingLevels, clamp } from '../curves.js';

/** true when the frame carries per-wheel compression (index 0 = nose wheel). */
const comp0 = (f) => Array.isArray(f.wheelCompression) && f.wheelCompression.length > 0;

/**
 * Rough-ground rumble weights (rumble, drum, rattle) for the exterior (body stem, always heard) and
 * the cabin add-on (cabin stem: the mixer scales it by "inside" after the delay line), so that inside
 * = exterior + add-on. Inside, unpaved ground drums and rattles the airframe (+13 dB on the rumble);
 * on pavement the cabin only adds a little.
 */
export function roughWeights(bumpy, out = { ext: [0, 0, 0], cab: [0, 0, 0] }) {
  const ext = 0.6 * 5.2; // overall rumble weight outside
  const ins = 0.6 * (1 + (bumpy ? 2.5 : 1.5)) * (bumpy ? 7 : 5.2); // … and inside
  const rattleExt = 0.6;
  const rattleIns = bumpy ? 1.3 : 0.6;
  const drumIns = bumpy ? 2.2 : 0;
  out.ext[0] = ext;
  out.ext[1] = 0;
  out.ext[2] = ext * rattleExt;
  out.cab[0] = ins - ext;
  out.cab[1] = ins * drumIns;
  out.cab[2] = ins * rattleIns - ext * rattleExt;
  return out;
}

export class GroundVoice extends Voice {
  /**
   * @param {AudioNode} dest tyre/spray/scrape bus (air-borne, hull-muffled inside)
   * @param {AudioNode} bodyDest structure-borne bus (rough-ground rumble, knocks, thumps)
   * @param {AudioNode} [cabinDest] structure-borne extras only the cabin feels (× inside, after the delay)
   */
  constructor(engine, dest, bodyDest, cabinDest = null) {
    super(engine, dest, 'ground');
    this.bodyDest = bodyDest;
    this.cabinDest = cabinDest;
    this.mix = 1;
    this.dist = 0;
    this.prevComp = [];
    this.knockCooldown = 0;
    this.L = {}; // reused level object
    this.W = roughWeights(false); // reused weights
    this.extOut = this.output(bodyDest);
    this.cabOut = cabinDest ? this.output(cabinDest) : null;
  }

  build() {
    const ac = this.ac;
    this.humGain = gain(ac, 0, this.out);
    this.humBP = filter(ac, 'bandpass', 200, 1.3, this.humGain);
    this.lfo = gain(ac, 1);
    // rough-ground rumble is structure-borne: into the body bus (not hull-muffled), plus a cabin
    // add-on (the airframe drumming and rattling around you) in the cabin bus
    this.roughExt = gain(ac, 0, this.extOut);
    this.roughCab = gain(ac, 0, this.cabOut ?? this.extOut);
    const vca = () => gain(ac, 0.5);
    const weights = (src) => [gain(ac, 0, this.roughExt), gain(ac, 0, this.roughCab)].map((w) => (src.connect(w), w));
    // 35–230 Hz: audible rumble (brown noise's sub-bass would only eat headroom)
    this.rumbleVca = vca();
    this.roughLP = filter(ac, 'lowpass', 230, 0.8, filter(ac, 'highpass', 35, 0.7, this.rumbleVca));
    // unpaved only: the airframe/strut resonance around 85 Hz that makes a grass strip "drum" in
    // the cabin (+10 dB on top of the rumble) — never on concrete
    this.drumVca = vca();
    this.drumBP = filter(ac, 'bandpass', 85, 1.1, this.drumVca);
    // grass swishing against the tyres + airframe rattle (mid band, where the engine is weaker)
    this.rattleVca = vca();
    this.rattleBP = filter(ac, 'bandpass', 700, 0.7, this.rattleVca);
    this.wRumble = weights(this.rumbleVca);
    this.wDrum = weights(this.drumVca);
    this.wRattle = weights(this.rattleVca);
    this.roughDepth = gain(ac, 0.7, this.rumbleVca.gain, this.drumVca.gain, this.rattleVca.gain);
    this.lfo.connect(this.roughDepth);
    // one-shot destinations: runway-joint thumps are a cabin sound (faint outside), rough-ground
    // bumps shake the cabin 3.5× harder than they sound outside
    const cab = this.cabinDest ?? this.bodyDest;
    this.jointDest = gain(ac, 1, gain(ac, 0.25, this.bodyDest), gain(ac, this.cabinDest ? 0.75 : 0, cab));
    this.bumpDest = gain(ac, 1, this.bodyDest, gain(ac, this.cabinDest ? 2.5 : 0, cab));
    this.waterGain = gain(ac, 0, this.out);
    this.waterVca = gain(ac, 0.6, this.waterGain);
    this.waterBP = filter(ac, 'bandpass', 1300, 0.6, this.waterVca);
    this.waterDepth = gain(ac, 0.5, this.waterVca.gain);
    this.lfo.connect(this.waterDepth);
    this.scrapeGain = gain(ac, 0, this.out);
    this.scrapeVca = gain(ac, 0.5, this.scrapeGain);
    this.scrapeIn = gain(ac, 1);
    for (const [f, q, g] of [
      [760, 3, 0.6],
      [1870, 7, 1],
      [3350, 9, 0.8],
      [5200, 6, 0.4],
    ]) this.scrapeIn.connect(filter(ac, 'bandpass', f, q, gain(ac, g, this.scrapeVca)));
    this.scrapeDepth = gain(ac, 0.6, this.scrapeVca.gain);
    this.lfo.connect(this.scrapeDepth);
    // low grinding rumble under the scrape (structure dragged over concrete)
    this.grindGain = gain(ac, 0, this.out);
    this.grindLP = filter(ac, 'lowpass', 320, 0.9, this.grindGain);
  }

  start(f) {
    const bank = this.engine.bank;
    // the rumble weights belong to the surface: start at its values (no fade-in over a touchdown)
    const W = roughWeights(!!rollingLevels(f?.groundSpeed ?? 0, f?.groundType, this.L).bumpy, this.W);
    for (let k = 0; k < 2; k++) {
      const w = k ? W.cab : W.ext;
      setNow(this.wRumble[k].gain, w[0], this.ac);
      setNow(this.wDrum[k].gain, w[1], this.ac);
      setNow(this.wRattle[k].gain, w[2], this.ac);
    }
    this.loop(bank.pink(), this.humBP);
    this.loop(bank.brown(), this.roughLP).connect(this.drumBP);
    this.loop(bank.pink(), this.rattleBP, 0.9);
    this.loop(bank.white(), this.waterBP);
    this.loop(bank.white(), this.scrapeIn);
    this.lfoSrc = this.loop(bank.lfo(), this.lfo, 2.2);
    this.loop(bank.brown(), this.grindLP, 1.6);
  }

  level(f) {
    if (f.scraping) return 1;
    if (!f.onGround) return 0;
    const L = rollingLevels(f.groundSpeed, f.groundType, this.L);
    return Math.max(L.hum, L.rough, L.water) * this.mix;
  }

  apply(f, dt) {
    const on = f.onGround ? 1 : 0;
    const L = rollingLevels(f.groundSpeed, f.groundType, this.L);
    const heavy = f.type === 'turbofan' ? 1.25 : f.type === 'fighter' ? 1 : 0.8;
    this.set(this.humBP.frequency, L.humHz * (f.type === 'piston' ? 1.25 : 1), 0.1);
    this.set(this.humGain.gain, on * L.hum * 0.38 * heavy, 0.08);
    // unpaved ground: stronger, drumming, rattling — and shaken through the seat and the airframe,
    // so much stronger in the cabin than outside (the cabin part is weighted by the mixer)
    const W = roughWeights(L.bumpy, this.W);
    this.set(this.roughExt.gain, on * L.rough, 0.08);
    this.set(this.roughCab.gain, on * L.rough, 0.08);
    for (let k = 0; k < 2; k++) {
      const w = k ? W.cab : W.ext;
      this.set(this.wRumble[k].gain, w[0], 0.15);
      this.set(this.wDrum[k].gain, w[1], 0.15);
      this.set(this.wRattle[k].gain, w[2], 0.15);
    }
    this.set(this.waterGain.gain, on * L.water * 0.7, 0.08);
    // rough ground shakes faster as speed builds
    this.set(this.lfoSrc.playbackRate, 1 + clamp(f.groundSpeed / 12, 0, 4), 0.2);
    const scrape = f.scraping ? clamp(0.3 + f.groundSpeed / 30, 0, 1.5) : 0;
    this.set(this.scrapeGain.gain, scrape * 0.85, f.scraping ? 0.03 : 0.08);
    this.set(this.grindGain.gain, scrape * 0.9, f.scraping ? 0.03 : 0.08);
    // output levels (the balance this.mix is applied after the delay line by the mixer)
    this.set(this.out.gain, 0.6, 0.1);
    this.set(this.extOut.gain, 1, 0.1);
    if (this.cabOut) this.set(this.cabOut.gain, 1, 0.1);

    const ac = this.ac;
    const shots = this.engine.oneShots;
    const R = this.engine.random;
    // rhythmic thumps: nosewheel over centreline lights / slab joints — a cabin sound, faint outside
    const noseOn = !comp0(f) || f.noseIndex < 0 || f.wheelCompression[f.noseIndex] > 0.002;
    if (f.onGround && noseOn && L.joint > 0 && f.groundSpeed > 2) {
      this.dist += f.groundSpeed * dt;
      if (this.dist >= L.joint) {
        this.dist %= L.joint;
        const a = clamp(f.groundSpeed / 50, 0.15, 1) * 0.05 * heavy;
        shots.thump(this.jointDest, a * (0.75 + 0.5 * R()), { freq: 44 + 12 * R(), drop: 0.75, decay: 0.045, when: ac.currentTime + R() * 0.01 });
      }
    }
    // unpaved ground: random bumps (the flight model's surfaces are smooth) — Poisson, ∝ speed
    if (f.onGround && L.bumpy && f.groundSpeed > 0.5 && dt > 0) {
      if (R() < dt * clamp(f.groundSpeed, 0, 40) * 0.4) {
        const a = clamp(0.06 + f.groundSpeed / 60, 0.06, 0.4) * heavy;
        shots.thump(this.bumpDest, a * (0.5 + R()), { freq: 45 + 40 * R(), drop: 0.7, decay: 0.05 + 0.04 * R() });
        if (R() < 0.3) shots.burst(this.bumpDest, a * 0.25, { freq: 900 + 1500 * R(), q: 6, decay: 0.03 }); // rattle
      }
    }
    // suspension knocks from sudden compression changes (bumps, rough ground)
    this.knockCooldown -= dt;
    const comp = f.wheelCompression;
    if (comp && f.onGround && dt > 0) {
      for (let i = 0; i < comp.length; i++) {
        const prev = this.prevComp[i] ?? comp[i];
        const rate = (comp[i] - prev) / dt; // m/s
        this.prevComp[i] = comp[i];
        if (rate > 0.35 && this.knockCooldown <= 0 && f.groundType !== 'water' && this.engine.time - this.engine.lastTouchdownAt > 0.5) {
          this.knockCooldown = 0.12;
          shots.thump(this.bodyDest, clamp(rate / 2.5, 0.05, 0.45), { freq: 70 + 25 * R(), drop: 0.7, decay: 0.05 });
        }
      }
    } else if (comp) {
      for (let i = 0; i < comp.length; i++) this.prevComp[i] = comp[i];
    }
  }
}
