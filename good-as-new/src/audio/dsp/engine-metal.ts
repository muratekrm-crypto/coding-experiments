/**
 * Metal: everything in and on the engine that is struck, rubbed or shaken, and the castings and
 * tins that turn it into sound. A real engine at idle is a few dozen small blows a second, each
 * a little different from the last, heard through iron. That is what is built here: no loop, no
 * noise with a wobble on it.
 */
import { CHUNK, Diffuser, Modes, Rand, clamp, lowpass, mix, step } from './core.ts';
import { Casting, WARM } from './engine-casting.ts';
import type { Resonance } from './engine-casting.ts';
import type { Character } from './engine-characters.ts';
import { FIRES } from './engine-gas.ts';
import type { EngineGas, EngineNow } from './engine-gas.ts';

/** What happens in one cylinder's cycle, sorted by angle. */
const SLAP = 0;
const EXHAUST_LIFTS = 1;
const ROCK = 2;
const INTAKE_LIFTS = 3;
const EXHAUST_LANDS = 4;
const INTAKE_LANDS = 5;
const EVENTS = 6;

/** Rocker cover: pressed tin on a cork gasket. Tins ring longer than bolted iron. */
export const COVER: readonly Resonance[] = [
  [930, 0.1, 0.5, 1], [1420, 0.085, 0.75, 2], [1890, 0.075, 0.9, 0], [2460, 0.07, 1, 3],
  [3170, 0.065, 0.95, 4], [3960, 0.06, 0.8, 2], [4870, 0.055, 0.6, 5], [6230, 0.055, 0.42, 3],
  [7900, 0.055, 0.26, 6],
];
/** Block and sump: iron, and a tin bath of oil below it. */
export const BLOCK: readonly Resonance[] = [
  [215, 0.16, 0.1, 0], [338, 0.14, 0.5, 1], [495, 0.12, 0.85, 2], [690, 0.11, 0.95, 1],
  [935, 0.095, 1, 3], [1230, 0.08, 1, 2], [1610, 0.07, 0.85, 4], [2090, 0.065, 0.65, 3],
  [2740, 0.06, 0.45, 5], [3520, 0.055, 0.28, 4],
];
/** Timing cover, pulleys and water pump, all at the front end: Hz, loss factor, loudness. */
const FRONT = [
  [760, 0.1, 0.6], [1180, 0.09, 0.8], [1760, 0.08, 1], [2590, 0.07, 0.9], [3680, 0.06, 0.6], [5200, 0.06, 0.35],
] as const;

/** Hz and loudness of wings, floor and bulkhead when the engine rocks on its mounts. */
const BODY = [[46, 0.5], [83, 1], [128, 0.9], [196, 0.6], [290, 0.35]] as const;
/**
 * No two valves are set the same. Loudness of opening and closing for intake and exhaust of
 * cylinders 1 to 4: the pattern that comes round every second turn and makes it this engine.
 */
const VALVES = [1.15, 0.7, 0.8, 1.35, 1, 0.55, 1.45, 0.95] as const;
export class EngineMetal {
  readonly out = new Float64Array(CHUNK);

  readonly #rate: number;
  readonly #rand = new Rand(3301);
  #character: Character;

  readonly #angles = new Float64Array(EVENTS);
  readonly #next = new Int32Array(4);
  readonly #cover: Casting;
  readonly #block: Casting;
  readonly #front: Modes;
  /** Which of its tones is retuned next. */
  #turn = 0;
  /** Blows of the chain, and how far they are smoothed. */
  readonly #teeth = new Float64Array(CHUNK + 1);
  readonly #hood: Modes;
  /** The car the engine is bolted into: what makes a stopping engine shudder. */
  readonly #body: Modes;
  readonly #clutter: Diffuser;
  readonly #scratch = new Float64Array(CHUNK);
  readonly #dry = new Float64Array(CHUNK);

  /** Running numbers: phases, wander, filtered noises, the contact of the chain. */
  readonly #s = new Float64Array(16);

  constructor(rate: number, character: Character) {
    this.#rate = rate;
    this.#cover = new Casting(rate, 5501, COVER);
    this.#block = new Casting(rate, 5507, BLOCK);
    this.#front = new Modes(rate, FRONT.length);
    this.#hood = new Modes(rate, 4);
    this.#body = new Modes(rate, BODY.length);
    this.#clutter = new Diffuser(rate, [1.31, 2.27, 3.71], 0.42);
    this.#character = character;
    this.build(character);
  }

  build(c: Character): void {
    this.#character = c;
    const [exhaustLifts, exhaustLands, intakeLifts, intakeLands] = c.cam;
    this.#angles[SLAP] = 7 / 360;
    this.#angles[EXHAUST_LIFTS] = exhaustLifts / 360;
    this.#angles[ROCK] = 186 / 360;
    this.#angles[INTAKE_LIFTS] = intakeLifts / 360;
    this.#angles[EXHAUST_LANDS] = exhaustLands / 360;
    this.#angles[INTAKE_LANDS] = intakeLands / 360;
    this.#cover.build(c.pitch, 3500 * mix(1, c.pitch, 0.5));
    this.#block.build(c.pitch, 1500 * mix(1, c.pitch, 0.7));
    for (let k = 0; k < FRONT.length; k++) this.#tuneFront(k, 0.5);
    // The space under the bonnet, and the bonnet itself.
    this.#hood.tune(0, 150 * mix(1, c.pitch, 0.5), 0.3, 0.2 * c.box);
    this.#hood.tune(1, 262 * mix(1, c.pitch, 0.5), 0.26, 0.2 * c.box);
    this.#hood.tune(2, 415 * mix(1, c.pitch, 0.5), 0.2, 0.6 * c.box);
    this.#hood.tune(3, 660 * mix(1, c.pitch, 0.5), 0.16, 0.4 * c.box);
    BODY.forEach(([hz, gain], k) => this.#body.tune(k, hz * mix(1, c.pitch, 0.6), 0.4, gain * 0.0008));
  }

  run(gas: EngineGas, now: EngineNow, n: number): void {
    const c = this.#character;
    const rand = this.#rand;
    const s = this.#s;
    const rate = this.#rate;
    const { turn, kick, kicker, leak, peak, twist } = gas;
    const speed = Math.max(0, gas.speed);
    const revs = speed * 60;
    const out = this.out;
    out.fill(0, 0, n);

    // Blows get harder with speed. Valves have springs and oil to help them, pistons have only oil:
    // ticking leads at idle, thumping at speed.
    const pace = (revs / 800) ** 0.7;
    const dry = 1 - now.oil;
    const cold = 1 - now.heat;

    // --- find the blows
    if (revs > 12) {
      for (let k = 0; k < 4; k++) {
        const fires = FIRES[k]!;
        const gapE = now.lash[k * 2 + 1]! + 0.35 * dry;
        const gapI = now.lash[k * 2]! + 0.35 * dry;
        for (let guard = 0; guard < EVENTS; guard++) {
          const event = this.#next[k]!;
          let past = turn[n - 1]! + 2 - fires - this.#angles[event]!;
          if (past >= 2) past -= 2;
          else if (past < 0) past += 2;
          if (past >= 0.6) break;
          const when = clamp(n - 1 - (past / speed) * rate, 0, n - 1);
          this.#next[k] = (event + 1) % EVENTS;
          const vary = 1 + 0.17 * rand.bell();
          if (event === SLAP) {
            // The piston crosses its bore as the pressure takes over. Cold ones have room to swing.
            // Without a burn there is only the cushion it has just squeezed itself.
            const force = ((peak[k]! + 0.8) / 17) ** 0.8;
            const room = 0.45 + 1.7 * cold * cold;
            this.#block.hit(k, when, 2.3 * force * room * c.slap * vary * (revs / 800) ** 0.95);
          } else if (event === ROCK) {
            this.#block.hit(k, when, 0.34 * c.slap * (0.5 + cold) * vary * pace);
          } else if (event === EXHAUST_LIFTS || event === INTAKE_LIFTS) {
            const gap = event === EXHAUST_LIFTS ? gapE : gapI;
            const own = VALVES[k * 2 + (event === EXHAUST_LIFTS ? 1 : 0)]!;
            // An exhaust valve is torn open against what the burn left behind. After a burn that
            // never was, it opens as softly as the other one.
            const load = event === EXHAUST_LIFTS ? 0.5 + 0.7 * Math.min(1, peak[k]! / 8) : 0.8;
            // The rocker takes up its clearance: hardly anything, or the tick everybody knows.
            this.#cover.hit(k, when, c.valves * vary * pace * (0.52 * own * load + 20 * gap));
            if (gap > 0.05) this.#block.hit(k, when, c.valves * pace * 0.5 * gap);
          } else {
            const gap = event === EXHAUST_LANDS ? gapE : gapI;
            const own = VALVES[k * 2 + (event === EXHAUST_LANDS ? 1 : 0)]!;
            this.#cover.hit(k, when, c.valves * vary * pace * (0.8 * own + 11 * gap));
            this.#block.hit(k, when, c.valves * vary * pace * 0.3);
          }
        }
      }
    }

    // --- chain and gears: teeth meeting, rattling where the crank's tugging lets them go slack
    const teeth = 19;
    const slackness = c.chain * (0.25 + 1.6 * dry * step(200, 700, revs));
    const chatter = clamp(gas.tug / 90, 0, 1.6);
    let tooth = s[0]!;
    const perSample = (speed * teeth) / rate;
    const front = this.#teeth;
    if (revs > 12) {
      const force = 0.2 * slackness * (revs / 800) ** 0.9 * (0.4 + chatter);
      for (let i = 0; i < n; i++) {
        tooth += perSample;
        if (tooth >= 1) {
          tooth -= 1;
          const f = perSample > 0 ? tooth / perSample : 0;
          const a = force * Math.max(0, 0.5 + 0.75 * rand.bell());
          front[i] = front[i]! + a * f;
          front[i + 1] = front[i + 1]! + a * (1 - f);
        }
      }
    }
    s[0] = tooth;

    // --- burning shakes the block directly
    const burnGain = 20;
    let roar = s[1]!;
    const softRoar = lowpass(900, rate);
    for (let i = 0; i < n; i++) {
      roar += softRoar * (rand.white() - roar);
      const k = kick[i]!;
      if (k > 0) this.#block.press(kicker[i]!, i, k * burnGain * (1 + 1.6 * roar));
    }
    s[1] = roar;

    // --- metal answers
    // The faster they come, the less time each has to rattle on.
    const rattle = 0.0035 * Math.min(1, 1100 / Math.max(revs, 1)) ** 0.7;
    this.#cover.run(out, n, now.heat, rattle);
    this.#block.run(out, n, now.heat, rattle);
    const x = this.#scratch;
    const soft = lowpass(3000 * mix(1, c.pitch, 0.5), rate);
    for (let i = 0; i < n; i++) {
      s[9] = s[9]! + soft * (front[i]! - s[9]!);
      s[10] = s[10]! + soft * (s[9]! - s[10]!);
      x[i] = 0.75 * s[10]!;
    }
    front[0] = front[n]!;
    front.fill(0, 1);
    this.#turn = (this.#turn + 1) % FRONT.length;
    this.#tuneFront(this.#turn, now.heat);
    this.#front.run(x, out, n);
    this.#clutter.run(out, n);

    this.#spin(now, revs, speed, n);

    // --- the escaping gas comes out here too, and the bonnet colours all of it
    const dryOut = this.#dry;
    const lid = 1 - 0.55 * now.hood;
    for (let i = 0; i < n; i++) {
      const y = out[i]! * 0.2 + leak[i]!;
      dryOut[i] = y;
      s[2] = s[2]! + mix(1, 0.16, now.hood) * (y - s[2]!);
      out[i] = s[2]! * lid + y * 0.12 * now.hood;
    }
    this.#hood.run(dryOut, out, n);
    this.#body.run(twist, out, n);
  }

  #tuneFront(k: number, heat: number): void {
    const [hz, loss, gain] = FRONT[k]!;
    this.#front.tune(k, hz * this.#character.pitch * (1 + WARM * (0.5 - heat)), loss, gain);
  }

  /** Fan, pump and generator: what turns without being struck. */
  #spin(now: EngineNow, revs: number, speed: number, n: number): void {
    const c = this.#character;
    const s = this.#s;
    const rate = this.#rate;
    const rand = this.#rand;
    const out = this.out;
    if (revs < 5) return;

    // Slow drift, so no tone in the engine stands still like an organ pipe.
    s[5] = s[5]! + 0.006 * (rand.bell() - s[5]!);
    const drift = s[5]!;

    const [loud, blades, ratio] = c.fan;
    // Above 2,000 its coupling lets go more and more.
    const spun = revs < 2000 ? revs : 2000 + 0.45 * (revs - 2000);
    const air = now.fan * loud * 0.8 * (spun / 1000) ** 2.4;
    const gears = c.whine * (revs / 1000) ** 1.3 * 0.05;
    const swish = lowpass(700 + revs * 0.25, rate);
    const body = lowpass(160, rate);
    let fan = s[3]!;
    let wash = s[4]!;
    let low = s[6]!;
    let mesh = s[7]!;
    let shaft = s[8]!;
    const fanStep = (speed * ratio) / rate;
    const meshStep = (speed * 13) / rate;
    const shaftStep = (speed * 0.5) / rate;
    const tone = gears * (1 + 0.5 * drift);
    for (let i = 0; i < n; i++) {
      fan += fanStep;
      if (fan >= 1) fan -= 1;
      mesh += meshStep;
      if (mesh >= 1) mesh -= 1;
      shaft += shaftStep;
      if (shaft >= 1) shaft -= 1;
      wash += swish * (rand.white() - wash);
      low += body * (wash - low);
      // One blade is always a little bent, so the beat has a limp.
      const blade = Math.sin(2 * Math.PI * (fan * blades + 0.06 * Math.sin(2 * Math.PI * fan)));
      const whoosh = air * ((wash - low) * (0.95 + 0.55 * blade) + 0.03 * blade);
      const wobble = 1 + 0.35 * Math.sin(2 * Math.PI * shaft);
      const angle = 2 * Math.PI * mesh;
      const whine = tone * wobble * (Math.sin(angle) + 0.45 * Math.sin(2 * angle + 1) + 0.2 * Math.sin(3 * angle));
      out[i] = out[i]! + whoosh * 0.5 + whine;
    }
    s[3] = fan;
    s[4] = wash;
    s[6] = low;
    s[7] = mesh;
    s[8] = shaft;
  }

  /** Decides which blow comes next after the crank was put somewhere else. */
  align(turn: number): void {
    for (let k = 0; k < 4; k++) {
      let a = turn + 2 - FIRES[k]!;
      if (a >= 2) a -= 2;
      let next = 0;
      while (next < EVENTS && this.#angles[next]! <= a) next++;
      this.#next[k] = next % EVENTS;
    }
  }
}
