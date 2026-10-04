// Ground contact: tyre hum on pavement (band-passed pink noise rising with speed), rough rumble on
// grass/dirt (random AM), spray on water, metal scrape (resonant noise bank), rhythmic thumps over
// runway centreline lights / slab joints, and suspension knocks from gear-compression changes.
import { Voice, gain, filter } from '../voice.js';
import { rollingLevels, clamp } from '../curves.js';

/** true when the frame carries per-wheel compression (index 0 = nose wheel). */
const comp0 = (f) => Array.isArray(f.wheelCompression) && f.wheelCompression.length > 0;

export class GroundVoice extends Voice {
  constructor(engine, dest, bodyDest) {
    super(engine, dest, 'ground');
    this.bodyDest = bodyDest;
    this.mix = 1;
    this.dist = 0;
    this.prevComp = [];
    this.knockCooldown = 0;
    this.L = {}; // reused level object
  }

  build() {
    const ac = this.ac;
    this.humGain = gain(ac, 0, this.out);
    this.humBP = filter(ac, 'bandpass', 200, 1.3, this.humGain);
    this.lfo = gain(ac, 1);
    // rough-ground rumble is structure-borne: straight into the body bus (not hull-muffled),
    // stronger in the cockpit. Its sources stop when the voice sleeps, so the node can stay connected.
    this.roughOut = gain(ac, 0, this.bodyDest);
    this.roughGain = gain(ac, 0, this.roughOut);
    this.roughVca = gain(ac, 0.5, this.roughGain);
    // 35–230 Hz: audible rumble (brown noise's sub-bass would only eat headroom)
    this.roughLP = filter(ac, 'lowpass', 230, 0.8, filter(ac, 'highpass', 35, 0.7, this.roughVca));
    // grass swishing against the tyres + airframe rattle (mid band)
    this.rattleBP = filter(ac, 'bandpass', 700, 0.7, gain(ac, 0.6, this.roughVca));
    this.roughDepth = gain(ac, 0.7, this.roughVca.gain);
    this.lfo.connect(this.roughDepth);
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

  start() {
    const bank = this.engine.bank;
    this.loop(bank.pink(), this.humBP);
    this.loop(bank.brown(), this.roughLP);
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
    this.set(this.roughGain.gain, on * L.rough * 5.2, 0.08);
    this.set(this.roughOut.gain, 0.6 * (1 + 1.5 * (f.interior ?? 0)), 0.1);
    this.set(this.waterGain.gain, on * L.water * 0.7, 0.08);
    // rough ground shakes faster as speed builds
    this.set(this.lfoSrc.playbackRate, 1 + clamp(f.groundSpeed / 12, 0, 4), 0.2);
    const scrape = f.scraping ? clamp(0.3 + f.groundSpeed / 30, 0, 1.5) : 0;
    this.set(this.scrapeGain.gain, scrape * 0.85, f.scraping ? 0.03 : 0.08);
    this.set(this.grindGain.gain, scrape * 0.9, f.scraping ? 0.03 : 0.08);
    this.set(this.out.gain, 0.6 * this.mix, 0.1);

    const ac = this.ac;
    const shots = this.engine.oneShots;
    // rhythmic thumps: nosewheel over centreline lights / slab joints — a cabin sound, faint outside
    const noseOn = !comp0(f) || f.noseIndex < 0 || f.wheelCompression[f.noseIndex] > 0.002;
    if (f.onGround && noseOn && L.joint > 0 && f.groundSpeed > 2) {
      this.dist += f.groundSpeed * dt;
      if (this.dist >= L.joint) {
        this.dist %= L.joint;
        const a = clamp(f.groundSpeed / 50, 0.15, 1) * 0.05 * heavy * (0.25 + 0.75 * (f.interior ?? 0));
        shots.thump(this.bodyDest, a * (0.75 + 0.5 * Math.random()), { freq: 44 + 12 * Math.random(), drop: 0.75, decay: 0.045, when: ac.currentTime + Math.random() * 0.01 });
      }
    }
    // unpaved ground: random bumps (the flight model's surfaces are smooth) — Poisson, ∝ speed
    if (f.onGround && L.bumpy && f.groundSpeed > 0.5 && dt > 0) {
      if (Math.random() < dt * clamp(f.groundSpeed, 0, 40) * 0.4) {
        const a = clamp(0.06 + f.groundSpeed / 60, 0.06, 0.4) * heavy * (1 + 1.5 * (f.interior ?? 0));
        shots.thump(this.bodyDest, a * (0.5 + Math.random()), { freq: 45 + 40 * Math.random(), drop: 0.7, decay: 0.05 + 0.04 * Math.random() });
        if (Math.random() < 0.3) shots.burst(this.bodyDest, a * 0.25, { freq: 900 + 1500 * Math.random(), q: 6, decay: 0.03 }); // rattle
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
          shots.thump(this.bodyDest, clamp(rate / 2.5, 0.05, 0.45), { freq: 70 + 25 * Math.random(), drop: 0.7, decay: 0.05 });
        }
      }
    } else if (comp) {
      for (let i = 0; i < comp.length; i++) this.prevComp[i] = comp[i];
    }
  }
}
