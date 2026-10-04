// Cockpit alerts (heard inside; quieter but still audible in external views):
//   C172 stall horn — pneumatic reed horn: buzzy harmonic tone + breathy air noise, vibrato and
//                     reed flutter, rising a little as the AoA increases;
//   jets stick shaker — eccentric-mass motor rattle (pre-rendered 18 Hz loop);
//   jets overspeed clacker — ~8 clacks/s (pre-rendered loop).
import { Voice, gain, filter } from '../voice.js';
import { clamp } from '../curves.js';

export class AlertVoice extends Voice {
  constructor(engine, dest) {
    super(engine, dest, 'alerts');
    this.horn = 0;
    this.shake = 0;
    this.clack = 0;
    this.sleepAfter = 0.6;
  }

  build() {
    const ac = this.ac;
    this.hornGain = gain(ac, 0, this.out);
    this.hornFlutter = gain(ac, 0.8, this.hornGain); // amplitude flutter of the reed
    this.hornBP = filter(ac, 'bandpass', 1900, 0.9, this.hornFlutter);
    this.hornLP = filter(ac, 'lowpass', 5200, 0.7, this.hornBP); // the reed's tone tops out
    this.hornAir = filter(ac, 'bandpass', 1250, 3, gain(ac, 0.9, this.hornFlutter)); // breath
    this.hornVib = gain(ac, 14); // Hz of vibrato
    this.shakeGain = gain(ac, 0, this.out);
    this.clackGain = gain(ac, 0, this.out);
  }

  start() {
    const bank = this.engine.bank;
    this.hornOsc = this.osc(bank.wave('horn', 12), 1150, this.hornLP);
    this.vib = this.osc('sine', 5.5, this.hornVib);
    this.hornVib.connect(this.hornOsc.frequency);
    this.loop(bank.white(), this.hornAir);
    // reed flutter: fast random amplitude wobble (per-wake gain, dropped on sleep)
    this.flutterDepth = this.ac.createGain();
    this.flutterDepth.gain.value = 0.25;
    this.sources.push(this.flutterDepth);
    this.flutterDepth.connect(this.hornFlutter.gain);
    this.loop(bank.lfo(), this.flutterDepth, 3.5);
    this.loop(bank.shaker(), this.shakeGain, 1, 0);
    this.loop(bank.clacker(), this.clackGain, 1, 0);
  }

  sleep() {
    if (!this.awake) return;
    this.hornVib.disconnect(); // its per-wake connection into the horn oscillator's frequency
    super.sleep();
  }

  tick(f, dt) {
    const k = 1 - Math.exp(-dt / 0.05);
    const piston = f.type === 'piston';
    const warn = f.stallWarning && !f.onGround && !f.crashed;
    this.horn += ((warn && piston ? 1 : 0) - this.horn) * k;
    this.shake += ((warn && !piston ? 1 : 0) - this.shake) * k;
    this.clack += ((f.overspeed && !piston && !f.crashed ? 1 : 0) - this.clack) * k;
    super.tick(f, dt);
  }

  level() {
    return Math.max(this.horn, this.shake, this.clack);
  }

  apply(f) {
    const deep = clamp((Math.abs(f.aoa) - f.aoaOnset + 2) / 6);
    this.set(this.hornOsc.frequency, 1150 * (1 + 0.05 * deep), 0.1);
    this.set(this.hornGain.gain, this.horn > 0.02 ? 0.16 * (0.7 + 0.3 * deep) : 0, 0.03);
    this.set(this.shakeGain.gain, this.shake > 0.02 ? 0.4 : 0, 0.02);
    this.set(this.clackGain.gain, this.clack > 0.02 ? 0.3 : 0, 0.02);
    this.set(this.out.gain, 1, 0.02);
  }
}
