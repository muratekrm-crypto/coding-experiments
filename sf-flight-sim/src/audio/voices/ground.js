// Ground contact: tyre hum on pavement (band-passed pink noise rising with speed), rough rumble on
// grass/dirt (random AM), spray on water, metal scrape (resonant noise bank), rhythmic thumps over
// runway centreline lights / slab joints, and suspension knocks from gear-compression changes.
import { Voice, gain, filter } from '../voice.js';
import { rollingLevels, clamp } from '../curves.js';

export class GroundVoice extends Voice {
  constructor(engine, dest, bodyDest) {
    super(engine, dest, 'ground');
    this.bodyDest = bodyDest;
    this.mix = 1;
    this.dist = 0;
    this.prevComp = [];
    this.knockCooldown = 0;
  }

  build() {
    const ac = this.ac;
    this.humGain = gain(ac, 0, this.out);
    this.humBP = filter(ac, 'bandpass', 200, 1.3, this.humGain);
    this.lfo = gain(ac, 1);
    this.roughGain = gain(ac, 0, this.out);
    this.roughVca = gain(ac, 0.5, this.roughGain);
    this.roughLP = filter(ac, 'lowpass', 230, 0.8, this.roughVca);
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
  }

  start() {
    const bank = this.engine.bank;
    this.loop(bank.pink(), this.humBP);
    this.loop(bank.brown(), this.roughLP);
    this.loop(bank.white(), this.waterBP);
    this.loop(bank.white(), this.scrapeIn);
    this.lfoSrc = this.loop(bank.lfo(), this.lfo, 2.2);
  }

  level(f) {
    if (f.scraping) return 1;
    if (!f.onGround) return 0;
    const L = rollingLevels(f.groundSpeed, f.groundType);
    return Math.max(L.hum, L.rough, L.water) * this.mix;
  }

  apply(f, dt) {
    const on = f.onGround ? 1 : 0;
    const L = rollingLevels(f.groundSpeed, f.groundType);
    const heavy = f.type === 'turbofan' ? 1.25 : f.type === 'fighter' ? 1 : 0.8;
    this.set(this.humBP.frequency, L.humHz * (f.type === 'piston' ? 1.25 : 1), 0.1);
    this.set(this.humGain.gain, on * L.hum * 0.55 * heavy, 0.08);
    this.set(this.roughGain.gain, on * L.rough * 0.9, 0.08);
    this.set(this.waterGain.gain, on * L.water * 0.7, 0.08);
    // rough ground shakes faster as speed builds
    this.set(this.lfoSrc.playbackRate, 1 + clamp(f.groundSpeed / 12, 0, 4), 0.2);
    const scrape = f.scraping ? clamp(0.35 + f.groundSpeed / 40, 0, 1.2) : 0;
    this.set(this.scrapeGain.gain, scrape * 0.5, f.scraping ? 0.03 : 0.08);
    this.set(this.out.gain, 0.6 * this.mix, 0.1);

    const ac = this.ac;
    const shots = this.engine.oneShots;
    // rhythmic thumps: nosewheel over centreline lights (jets) / slab joints
    if (f.onGround && L.joint > 0 && f.groundSpeed > 2) {
      this.dist += f.groundSpeed * dt;
      if (this.dist >= L.joint) {
        this.dist %= L.joint;
        const a = clamp(f.groundSpeed / 50, 0.15, 1) * 0.16 * heavy;
        shots.thump(this.bodyDest, a * (0.75 + 0.5 * Math.random()), { freq: 44 + 12 * Math.random(), drop: 0.75, decay: 0.045, when: ac.currentTime + Math.random() * 0.01 });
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
