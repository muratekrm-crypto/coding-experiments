/**
 * Gas: four cylinders that breathe through valves, an intake with its air box, and an exhaust of
 * pipes and chambers in which pressure waves run up and down. Nothing here is a recording or a
 * wave table. A cylinder that doesn't burn has no pressure to let out, so its push is missing in
 * the exhaust, in the block and in the speed of the crank, all at once.
 *
 * Units: pressure in atmospheres, volume in litres, flow in litres per second, valve openings in
 * cm², temperature as a multiple of a mild day (293 K), and gas amount so that p·V = m·T.
 * Angles are turns of the crank, 0 to 2, and 0 is the cylinder's own firing top dead centre.
 */
import { CHUNK, Modes, Rand, clamp, lowpass, mix, pole, step } from './core.ts';
import type { Character } from './engine-characters.ts';

/** Where in the cycle each cylinder fires, cylinder 1 at the belt end: the order is 1-3-4-2. */
export const FIRES = [0, 1.5, 0.5, 1] as const;

const GAMMA = 1.32;
/** Pressure drop through an opening: drop = ORIFICE · density · (flow / cm²)². */
const ORIFICE = 5.92e-4;
/** Flow through 1 cm² can't pass this times the root of the temperature: the speed of sound. */
const CHOKE = 19.9;
/** Pressure in Pa at one metre from an opening whose flow changes by one litre per second, per second. */
const RADIATE = 9.55e-5;
/** What a litre of mixture gives when it burns, less what the walls take at once. */
const HEATING = 26;
/** N·m in one atmosphere times one litre per radian. */
const TORQUE = 101.325;
/**
 * A push that never comes lets the crank sag a little, by about four percent at idle. The ear needs
 * more to be sure, so differences between the cylinders count this many times extra. What only
 * differs from one turn to the next doesn't: that would be a drunk engine, not a lame one.
 */
const SAG = 0.35;
/** What squeezing and springing back adds to the shaking of the car. It cancels out, a push doesn't. */
const SPRING = 0.15;
/** Share of the shaking the rubber lets into the car at idle and above. The slow shudder of starting and stopping gets through whole. */
const MOUNTS = 0.2;

/**
 * Inside a silencer a pierced tube leads most of the way through, so a chamber works like a much
 * narrower one than its tin suggests.
 */
const PIERCED = 0.3;

/** Share of the throttle's flow that is heard through the lid of the air box. */
const LID = 0.25;

const TABLE = 2048;
const BURN = 256;

/** Hz and loudness of the air columns between valves and air box: the bark of an open throttle. */
const HORN = [[205, 0.8], [330, 1], [520, 0.8], [830, 0.5], [1280, 0.3]] as const;

/** Hz and loudness of the silencer's skin. */
const TIN = [[285, 0.7], [430, 1], [540, 1], [790, 0.8], [1210, 0.5]] as const;

/** Pipes in the order the gas meets them. The first four are the runners of cylinders 1 to 4. */
const PIPE = 4;
const CHAMBER_A = 5;
const BRIDGE = 6;
const CHAMBER_B = 7;
const TAIL = 8;
const PIPES = 9;

/** Smoothed parameters, shared by the parts of an engine. */
export interface EngineNow {
  rpm: number;
  throttle: number;
  load: number;
  /** Degrees late. */
  spark: number;
  /** 0 stone cold, 1 at working temperature. */
  heat: number;
  hole: number;
  oil: number;
  starter: number;
  hood: number;
  fan: number;
  pops: number;
  readonly push: Float64Array;
  readonly gap: Float64Array;
  readonly lash: Float64Array;
}

/** Slots in the vector of running numbers. */
const S = {
  crank: 0, base: 1, ripple: 2, steady: 3, plenum: 4, box: 5, neck: 6, throttleFlow: 7,
  tailLow: 8, tailFlow: 9, holeFlow: 10, gasHeat: 11, hiss: 12, rough: 13, raw: 14, popFlow: 15,
  popHeat: 16, jet: 17, target: 18, manifold: 19, rumble: 20, throat: 21, swell: 22, age: 23,
  drift: 24, dull: 25, earned: 26,
} as const;

export class EngineGas {
  /** Results of the last chunk. Sounds are in Pa at one metre. */
  readonly exhaust = new Float64Array(CHUNK);
  readonly intake = new Float64Array(CHUNK);
  /** What escapes at the manifold, and the little that comes through its iron. */
  readonly leak = new Float64Array(CHUNK);
  /** How hard the burning kicks the metal. */
  readonly kick = new Float64Array(CHUNK);
  /** Which cylinder kicks. Two never burn at once. */
  readonly kicker = new Uint8Array(CHUNK);
  /** What reaches the car through the rubber mounts, in N·m. */
  readonly twist = new Float64Array(CHUNK);
  /** Crank position per sample. */
  readonly turn = new Float64Array(CHUNK);
  /** Highest pressure the last burn added in each cylinder, over what squeezing alone gives. */
  readonly peak = new Float64Array(4);
  /** That pressure as it is now: what the exhaust valve has to open against. */
  readonly push = new Float64Array(4);
  /** Speed of the crank in turns per second at the end of the chunk, with all its unevenness. */
  speed = 0;
  /** How suddenly the crank is being tugged, which is what makes slack gears chatter. */
  tug = 0;

  readonly #rate: number;
  readonly #dt: number;
  readonly #rand = new Rand(7411);
  readonly #chance = new Rand(90210);
  #character: Character;

  readonly #volume = new Float64Array(TABLE + 1);
  readonly #lever = new Float64Array(TABLE + 1);
  readonly #exhaustArea = new Float64Array(TABLE + 1);
  readonly #intakeArea = new Float64Array(TABLE + 1);
  readonly #burnt = new Float64Array(BURN + 2);

  // Per cylinder
  readonly #p = new Float64Array(4);
  readonly #m = new Float64Array(4);
  readonly #v = new Float64Array(4);
  readonly #left = new Float64Array(4);
  /** Mixture that didn't burn and is still in there. */
  readonly #carry = new Float64Array(4);
  readonly #fuel = new Float64Array(4);
  readonly #burnFrom = new Float64Array(4);
  readonly #burnPer = new Float64Array(4);
  readonly #burnDone = new Float64Array(4);
  /** 0 breathing, 1 charged and waiting for or in its burn. */
  readonly #phase = new Uint8Array(4);
  readonly #leakLast = new Float64Array(4);
  readonly #gapWas = new Float64Array(4);
  /** Health against the average of all four. */
  readonly #lame = new Float64Array(4);

  // Pipes
  readonly #size: number;
  readonly #lines: Float64Array;
  #at = 0;
  readonly #delay = new Float64Array(PIPES);
  readonly #length = new Float64Array(PIPES);
  readonly #out = new Float64Array(PIPES);
  readonly #back = new Float64Array(PIPES);
  readonly #soft = new Float64Array(PIPES);
  readonly #keep = new Float64Array(PIPES);
  readonly #ease = new Float64Array(PIPES);

  /** The tin of the silencer, which hums along with what beats inside. */
  readonly #tin: Modes;
  readonly #shell = new Float64Array(CHUNK);
  readonly #horn: Modes;
  readonly #gulp = new Float64Array(CHUNK);

  readonly #s = new Float64Array(27);

  constructor(rate: number, character: Character) {
    this.#rate = rate;
    this.#dt = 1 / rate;
    this.#size = rate > 50000 ? 2048 : 1024;
    this.#lines = new Float64Array(this.#size * PIPES * 2);
    // A burn starts slowly, runs through the middle and dies away (Wiebe's curve).
    for (let i = 0; i <= BURN + 1; i++) this.#burnt[i] = 1 - Math.exp(-5 * (i / BURN) ** 3);
    this.#tin = new Modes(rate, TIN.length);
    this.#horn = new Modes(rate, HORN.length);
    this.#character = character;
    this.build(character);
  }

  /** Takes on another engine's numbers. */
  build(c: Character): void {
    this.#character = c;
    const clearance = c.swept / (c.squeeze - 1);
    // Connecting rods of small engines are about 3.4 times as long as the crank's throw.
    const rod = 3.4;
    for (let i = 0; i <= TABLE; i++) {
      const turn = (i / TABLE) * 2;
      const angle = turn * 2 * Math.PI;
      const sin = Math.sin(angle);
      const root = Math.sqrt(rod * rod - sin * sin);
      this.#volume[i] = clearance + (c.swept / 2) * (1 + rod - Math.cos(angle) - root);
      this.#lever[i] = (c.swept / 2) * sin * (1 + Math.cos(angle) / root);
      const degrees = turn * 360;
      this.#exhaustArea[i] = opening(degrees, c.cam[0], c.cam[1]) * c.exhaustValve;
      this.#intakeArea[i] = opening(degrees, c.cam[2], c.cam[3]) * c.intakeValve;
    }
    for (let i = 0; i < 4; i++) {
      this.#length[i] = c.runners[i]!;
      this.#keep[i] = 0.985;
      this.#soft[i] = lowpass(9000, this.#rate);
    }
    const stuffing = mix(3600, 420, c.pack);
    const parts = [c.pipe, c.chamberA, c.bridge, c.chamberB, c.tail] as const;
    const corner = [5200, stuffing, 4200, stuffing, 6000];
    const keep = [0.78, 1 - 0.35 * c.pack, 0.93, 1 - 0.35 * c.pack, 0.94];
    for (let k = 0; k < parts.length; k++) {
      this.#length[PIPE + k] = parts[k]![0];
      this.#keep[PIPE + k] = keep[k]!;
      this.#soft[PIPE + k] = lowpass(corner[k]!, this.#rate);
    }
    const size = 0.33 / c.chamberA[0];
    TIN.forEach(([hz, gain], k) => this.#tin.tune(k, hz * Math.sqrt(size), 0.16, gain * (1.2 - c.pack)));
    HORN.forEach(([hz, gain], k) => this.#horn.tune(k, hz * c.pitch ** 0.7, 0.2, gain));
    this.reset(this.#s[S.crank]!);
  }

  /** Everything still, all pressures even, the crank at `turn`. */
  reset(turn: number): void {
    const s = this.#s;
    s.fill(0);
    s[S.crank] = turn;
    s[S.target] = turn;
    s[S.plenum] = 1;
    s[S.box] = 1;
    s[S.throat] = 0.1;
    s[S.gasHeat] = 1;
    this.#lines.fill(0);
    this.#out.fill(0);
    this.#back.fill(0);
    this.#ease.fill(0);
    this.#leakLast.fill(0);
    this.#fuel.fill(0);
    this.#carry.fill(0);
    this.#phase.fill(0);
    this.peak.fill(0);
    this.push.fill(0);
    for (let i = 0; i < 4; i++) {
      const at = this.#place(turn, i);
      this.#v[i] = this.#volume[at]!;
      this.#p[i] = 1;
      this.#m[i] = this.#volume[at]!;
      this.#left[i] = 0;
    }
  }

  #place(turn: number, cylinder: number): number {
    let a = turn + 2 - FIRES[cylinder]!;
    if (a >= 2) a -= 2;
    return Math.min(TABLE, Math.floor((a / 2) * TABLE));
  }

  get crank(): number {
    return this.#s[S.crank]!;
  }

  /** Average pressure in the intake manifold, 1 = no vacuum. */
  get vacuum(): number {
    return this.#s[S.plenum]!;
  }

  /** Where the picture shows the crank right now. The sound follows without a jump. */
  follow(turn: number): void {
    const s = this.#s;
    if (s[S.base]! < 0.2 && Math.abs(s[S.ripple]!) < 0.05 && s[S.gasHeat]! < 1.02) {
      // Standing still and silent, so it can simply be put there.
      this.reset(turn);
      return;
    }
    s[S.target] = turn;
  }

  run(now: EngineNow, n: number, locked: boolean): void {
    const c = this.#character;
    const s = this.#s;
    const dt = this.#dt;
    const rate = this.#rate;
    const rand = this.#rand;

    // Speed asked for, in turns per second.
    const goal = now.rpm / 60;
    let base = s[S.base]!;
    const climb = (goal - base) / n;
    const still = step(1.8, 0.5, goal) * (now.starter > 0.02 ? 0 : 1);

    // Close to a stop the engine is a heavy wheel on four springs; under way, the simulation leads.
    const starting = now.starter > 0.02 ? 1 : 0;
    // An engine that has only just begun to turn hasn't got an average pull yet, so the first
    // guesses are forgotten quickly. Otherwise it would run ahead of the picture for seconds.
    const age = starting || goal < 0.5 ? 0 : s[S.age]! + n * dt;
    s[S.age] = age;
    const settle = pole(starting ? 0.05 : mix(Math.min(0.6, 0.06 + age * 0.4), 1.5, still), rate);
    const average = pole(Math.min(0.3, 0.03 + age * 0.3), rate) * (1 - still);
    // Unevenness only: over a second the crank turns exactly as fast as it was told.
    s[S.drift] = (s[S.drift]! + pole(0.35, rate / n) * (s[S.ripple]! - s[S.drift]!)) * (1 - still);
    const drift = s[S.drift]!;
    const spin = 1 / (c.inertia * (starting ? 1.9 : 1) * 2 * Math.PI);
    const friction = still * 14 * spin * dt;

    // Pull towards the picture's crank. Above 2,500 turns nobody can compare them any more.
    let pull = 0;
    if (locked) {
      let error = s[S.target]! - s[S.crank]!;
      if (error > 1) error -= 2;
      if (error < -1) error += 2;
      // Gently, as long as it is only a matter of a few degrees.
      const limit = goal * (0.03 + 0.12 * step(0.08, 0.4, Math.abs(error))) + 0.12;
      pull = clamp(error * 4, -limit, limit) * step(2500, 1500, now.rpm);
    }

    const lame = this.#lame;
    const fit = Math.max(0.25, (now.push[0]! + now.push[1]! + now.push[2]! + now.push[3]!) / 4);

    // The opening at the throttle: the pedal, the idle screw, or whatever `load` needs to be true.
    const drink = 2 * c.swept * 0.85;
    // If one doesn't push, the others need more air to keep up the same speed.
    const idling = drink * Math.min(goal, 14.5) * mix(0.7, 0.5, step(16, 30, goal)) * Math.min(1.4, 1 / fit) / CHOKE;
    const pedal = c.throat * now.throttle ** 1.5;
    const filling = clamp(now.load, 0, 1) * 0.93;
    const asked = filling > 0.05
      ? (drink * goal * filling) / Math.min(CHOKE, Math.sqrt((1.001 - filling) / ORIFICE))
      : 0;
    const throatGoal = clamp(Math.max(idling + pedal, asked), 0.004, c.throat * 1.1);
    let throat = s[S.throat]!;
    const throatStep = (throatGoal - throat) / n;

    // Temperatures along the way out, and with them the speed of sound and the pipes' pitches.
    const hot = s[S.gasHeat]!;
    const iron = 1 + 0.9 * now.heat;
    this.#temper(hot, iron);
    const root = Math.sqrt(mix(iron, hot, 0.75));
    const admitRunner = 24.6 * c.runnerArea * root;
    const zRunner = 1 / admitRunner;
    const admitPipe = 24.6 * c.pipe[1] * Math.sqrt(mix(iron, hot, 0.55));
    const admitA = 24.6 * PIERCED * c.chamberA[1] * Math.sqrt(mix(1, hot, 0.4));
    const admitBridge = 24.6 * c.bridge[1] * Math.sqrt(mix(1, hot, 0.38));
    const admitB = 24.6 * PIERCED * c.chamberB[1] * Math.sqrt(mix(1, hot, 0.33));
    const admitTail = 24.6 * c.tail[1] * Math.sqrt(mix(1, hot, 0.3));
    const sumM = 2 / (4 * admitRunner + admitPipe);
    const sumA = 2 / (admitPipe + admitA);
    const sumAB = 2 / (admitA + admitBridge);
    const sumBB = 2 / (admitBridge + admitB);
    const sumT = 2 / (admitB + admitTail);
    const tailRadius = Math.sqrt(c.tail[1] / Math.PI) / 100;
    const mouth = lowpass((343 * Math.sqrt(mix(1, hot, 0.3)) * 1.2) / (2 * Math.PI * tailRadius), rate);

    // A rusted-through silencer: a plug of air that swings in the hole.
    const holeArea = 9 * now.hole * now.hole;
    const holeMass = holeArea > 0.001 ? (7.1e-7 * (1 + 0.5 * Math.sqrt(holeArea))) / holeArea : 0;
    const holeDrag = holeArea > 0.001 ? (ORIFICE * 0.6) / (holeArea * holeArea) : 0;

    const plenumV = c.plenum;
    const boxV = c.airbox;
    const neckMass = (1.2 * (c.snorkel[0] + 0.017 * Math.sqrt(c.snorkel[1] / Math.PI)) * 10 * 9.87e-9)
      / (c.snorkel[1] * 1e-3);
    const neckDrag = 0.65 * Math.sqrt(neckMass * GAMMA / boxV);

    const wall = 1.25 + 0.35 * now.heat;
    // Losses to the walls, faster when the gas is stirred by speed.
    const cool = (6 + goal * 0.8) * dt;
    const blowby = 1.2 * dt;
    // Rings are pressed into place by what they hold back. A vacuum above them lifts them off, so
    // a cylinder that didn't burn fills up on its way down and has next to nothing to say later.
    const flutter = 160 * dt;
    const vent = pole(0.004, rate);
    const spring = mix(SPRING, 1, still);
    const mounts = TORQUE * mix(MOUNTS, 1, step(550, 300, now.rpm));
    for (let k = 0; k < 4; k++) lame[k] = (now.push[k]! - fit) / fit;
    const softHiss = lowpass(5200, rate);
    const softRough = lowpass(2600, rate);
    // What lies below 45 Hz mostly moves loudspeakers, not people.
    const deep = lowpass(45, rate);
    const softJet = lowpass(1900, rate);
    const softSpit = lowpass(3200, rate);
    const steepening = 0.32;

    const { exhaust, intake, leak, kick, kicker, turn, peak, push: pushes, twist: twists } = this;
    const volume = this.#volume;
    const lever = this.#lever;
    const areaE = this.#exhaustArea;
    const areaI = this.#intakeArea;
    const burnt = this.#burnt;
    const P = this.#p;
    const M = this.#m;
    const Vs = this.#v;
    const fuel = this.#fuel;
    const left = this.#left;
    const from = this.#burnFrom;
    const per = this.#burnPer;
    const done = this.#burnDone;
    const phase = this.#phase;
    const gap = now.gap;
    const gapWas = this.#gapWas;
    const leakLast = this.#leakLast;
    const lines = this.#lines;
    const size = this.#size;
    const mask = size - 1;
    const delay = this.#delay;
    const out = this.#out;
    const back = this.#back;
    const soft = this.#soft;
    const keep = this.#keep;

    let crank = s[S.crank]!;
    let target = s[S.target]!;
    let ripple = s[S.ripple]!;
    let steady = s[S.steady]!;
    let earned = s[S.earned]!;
    let plenum = s[S.plenum]!;
    let box = s[S.box]!;
    let neck = s[S.neck]!;
    let draught = s[S.throttleFlow]!;
    let tailLow = s[S.tailLow]!;
    let tailFlow = s[S.tailFlow]!;
    let holeFlow = s[S.holeFlow]!;
    let hiss = s[S.hiss]!;
    let rough = s[S.rough]!;
    let jet = s[S.jet]!;
    let dull = s[S.dull]!;
    let popFlow = s[S.popFlow]!;
    let popHeat = s[S.popHeat]!;
    let manifold = s[S.manifold]!;
    let rumble = s[S.rumble]!;
    let swell = s[S.swell]!;
    let gasHeat = hot;
    let at = this.#at;
    let tug = 0;
    const shell = this.#shell;
    const gulp = this.#gulp;
    // Rises and dies within a millisecond: this makes the peak exactly `popHeat` atmospheres.
    const popFall = Math.exp(-dt / 0.0007);
    const popRise = (Math.E * dt) / 0.0007;

    for (let i = 0; i < n; i++) {
      // --- the crank
      base += climb;
      let speed = base + pull + ripple - drift;
      const most = base * 0.55 + 1.2 * still;
      if (speed - base > most) speed = base + most;
      else if (speed - base < -most) speed = base - most;
      crank += speed * dt;
      if (crank >= 2) crank -= 2;
      else if (crank < 0) crank += 2;
      target += base * dt;
      if (target >= 2) target -= 2;
      turn[i] = crank;

      const white = rand.white();
      hiss += softHiss * (white - hiss);
      rough += softRough * (white - rough);
      jet += softJet * (rand.white() - jet);

      // --- waves arriving at the ends of the pipes
      at = (at + 1) & mask;
      for (let k = 0; k < PIPES; k++) {
        const d = delay[k]!;
        // Loud waves run faster at their crests, so they arrive steeper than they left. That edge
        // is the rasp of an engine that works.
        let bend = steepening * out[k]!;
        if (bend > 0.3) bend = 0.3;
        else if (bend < -0.3) bend = -0.3;
        const there = at - d * (1 - bend) + size;
        const i0 = there | 0;
        const f = there - i0;
        const row = 2 * k * size;
        const a = lines[row + (i0 & mask)]!;
        const wave = a + (lines[row + ((i0 + 1) & mask)]! - a) * f;
        const back0 = at - d + size;
        const j0 = back0 | 0;
        const g = back0 - j0;
        const col = row + size;
        const b = lines[col + (j0 & mask)]!;
        const echo = b + (lines[col + ((j0 + 1) & mask)]! - b) * g;
        const q = soft[k]!;
        const h = keep[k]!;
        out[k] = out[k]! + q * (wave * h - out[k]!);
        back[k] = back[k]! + q * (echo * h - back[k]!);
      }

      // --- the cylinders
      let torque = 0;
      let driven = 0;
      let uneven = 0;
      let drawn = 0;
      let leaked = 0;
      let hammer = 0;
      let meeting = back[PIPE]! * admitPipe;
      for (let k = 0; k < 4; k++) {
        let a = crank + 2 - FIRES[k]!;
        if (a >= 2) a -= 2;
        const x = a * (TABLE / 2);
        const j = x | 0;
        const f = x - j;
        const V = volume[j]! + (volume[j + 1]! - volume[j]!) * f;
        const arm = lever[j]! + (lever[j + 1]! - lever[j]!) * f;
        const squeeze = (GAMMA * (V - Vs[k]!)) / V;
        Vs[k] = V;
        const stretch = 1 - squeeze + squeeze * squeeze * 0.88;
        let p = P[k]! * stretch;
        let e = pushes[k]! * stretch;
        let m = M[k]!;
        p -= (p - (m * wall) / V) * cool;
        e -= e * cool;

        if (phase[k] === 1) {
          // Rings leak a little. It's what lets a stopped engine sink to rest.
          const lost = m * (p - 1) * (p < 1 && a < 1 ? flutter : blowby);
          m -= lost;
          p -= (p * lost) / m;
          const u = ((a > 1 ? a - 2 : a) - from[k]!) * per[k]!;
          if (u > 0 && done[k]! < 1) {
            let share = 1;
            if (u < 1) {
              const y = u * BURN;
              const y0 = y | 0;
              share = burnt[y0]! + (burnt[y0 + 1]! - burnt[y0]!) * (y - y0);
            }
            const heat = fuel[k]! * (share - done[k]!);
            done[k] = share;
            const rise = ((GAMMA - 1) * heat * (1 + 1.4 * rough)) / V;
            p += rise;
            e += rise;
            hammer += rise;
            kicker[i] = k;
          }
          if (e > peak[k]!) peak[k] = e;
        } else e -= vent * e;
        pushes[k] = e;
        driven += e * arm;
        // The half turn in which this one should be working.
        if (a < 0.5) uneven += lame[k]! * (Math.PI / 2) * Math.sin(2 * Math.PI * a);

        // Exhaust valve
        const incoming = back[k]!;
        let sent = incoming;
        const ae = areaE[j]! + (areaE[j + 1]! - areaE[j]!) * f;
        if (ae > 0.0004) {
          if (phase[k] === 1 && a > 0.25 && a < 1.3) popHeat += this.#open(k, now);
          left[k] = m;
          const push = p - 1 - 2 * incoming;
          const dense = push > 0 ? m / V : 1 / gasHeat;
          // Hot gas grows as it leaves the pressure behind.
          const grow = push > 0 ? p / (0.27 * p + 0.73) : 1;
          const drag = (ORIFICE * dense) / (ae * ae);
          const stiff = zRunner * grow + (GAMMA * p * dt) / V;
          let q = (Math.sqrt(stiff * stiff + 4 * drag * Math.abs(push)) - stiff) / (2 * drag);
          if (push < 0) q = -q;
          else {
            const warm = p / dense;
            if (push > 0.4 * p) {
              const choked = CHOKE * ae * Math.sqrt(warm);
              if (q > choked) q = choked;
            }
            gasHeat += (warm - gasHeat) * (q > 6 ? 6 : q) * 6e-6;
          }
          m -= q * dense * dt;
          p -= (GAMMA * (push > 0 ? p : 1 + 2 * incoming) * q * dt) / V;
          // The jet past a half-open valve is ragged, the more so the faster it is.
          const flow = q * grow * (1 + (q > 30 ? 0.1 : q * 0.0033) * hiss);
          sent += zRunner * flow;
        }

        // Intake valve
        const ai = areaI[j]! + (areaI[j + 1]! - areaI[j]!) * f;
        if (ai > 0.0004) {
          const draw = plenum - p;
          const dense = draw > 0 ? plenum / 1.1 : m / V;
          const drag = (ORIFICE * dense) / (ai * ai);
          const stiff = GAMMA * dt * (p / V + plenum / plenumV) + 0.0012;
          let q = (Math.sqrt(stiff * stiff + 4 * drag * Math.abs(draw)) - stiff) / (2 * drag);
          if (draw < 0) q = -q;
          m += q * dense * dt;
          p += (GAMMA * (draw > 0 ? plenum : p) * q * dt) / V;
          drawn += q;
        } else if (phase[k] === 0 && a > 1.55) {
          this.#close(k, now, m, V);
        }

        if (p < 0.02) p = 0.02;
        P[k] = p;
        M[k] = m;
        torque += (p - 1) * arm;

        // A gap between head and manifold: part of every push escapes there with a spit. The jet
        // from its own valve strikes it directly, the pushes of the others only come by.
        const g = gapWas[k]! + (gap[k]! - gapWas[k]!) * ((i + 1) / n);
        if (g > 0.001) {
          const strike = ae > 0.0004 && p > 1 ? (1.6 * (p - 1) * ae) / (ae + 0.4) : 0;
          const here = 0.5 * (incoming + sent) + strike;
          const strength = here < 0 ? -here : here;
          // The last bit of the root is straight, or every change of direction would click.
          const spit = 20 * g * (0.35 + 0.65 * g) * (strength / Math.sqrt(strength + 0.02)) * Math.sqrt(gasHeat) * (here < 0 ? -0.6 : 1);
          sent -= 0.5 * zRunner * spit;
          // A slit has no sharp voice of its own; what is sharp about it is the torn gas behind.
          const puff = leakLast[k]! + softSpit * (spit - leakLast[k]!);
          leaked += (puff - leakLast[k]!) * rate * RADIATE * 0.4
            + spit * Math.abs(spit) * (white * 0.12 + hiss) * 0.017;
          leakLast[k] = puff;
        } else leakLast[k] = 0;

        lines[2 * k * size + at] = sent * 0.995 + 1e-15 * white;
        meeting += out[k]! * admitRunner;
      }

      // --- uneven pushes make the crank run unevenly
      earned += average * (driven - earned);
      const twist = TORQUE * (torque + SAG * earned * uneven);
      steady += average * (twist - steady);
      twists[i] = mounts * (spring * (torque - driven) + driven);
      const jerk = (twist - steady * (1 - still)) * spin * dt;
      ripple += jerk - ripple * settle;
      if (friction > 0) {
        const slow = base + ripple;
        if (slow > friction) ripple -= friction;
        else if (slow < -friction) ripple += friction;
        else ripple = -base;
      }
      tug += jerk < 0 ? -jerk : jerk;

      // --- air in
      // The flap moves with every sample. In steps it would crackle.
      throat += throatStep;
      const throatDrag = ORIFICE / (throat * throat);
      const throatMost = CHOKE * throat;
      const suck = box - plenum;
      const stiff = GAMMA * dt * (1 / plenumV + 1 / boxV);
      let air = (Math.sqrt(stiff * stiff + 4 * throatDrag * Math.abs(suck)) - stiff) / (2 * throatDrag);
      if (suck < 0) air = -air;
      if (air > throatMost) air = throatMost;
      plenum += (GAMMA * (air - drawn * plenum) * dt) / plenumV;
      const before = neck;
      box += (GAMMA * (neck - air) * dt) / boxV;
      neck += ((1 - box - neckDrag * neck) * dt) / neckMass;
      const sizzle = Math.abs(air) * Math.sqrt(Math.abs(suck));
      dull += softJet * (rough - dull);
      // The lid is only thin tin, and what beats against it from inside comes through a little.
      const drum = softJet * (air - draught);
      draught += drum;
      intake[i] = (neck - before + LID * drum) * rate * RADIATE
        + sizzle * dull * 0.013 + Math.abs(neck) * neck * rough * 0.00004;
      // With the flap open the valves talk straight to the outside.
      const open = throat / c.throat;
      gulp[i] = drawn * open * open * 0.03;

      // --- where the four runners meet
      const pm = meeting * sumM;
      for (let k = 0; k < 4; k++) lines[(2 * k + 1) * size + at] = pm - out[k]!;
      if (popHeat > 1e-6) {
        popFlow += popHeat * popRise;
        popHeat *= popFall;
      }
      popFlow *= popFall;
      const bang = popFlow * (1 + 1.5 * hiss);
      lines[2 * PIPE * size + at] = pm - back[PIPE]! + bang * 0.5;
      // The iron lets a little of the pulse through, close to whoever leans over the engine, but
      // none of its hiss.
      const wallBeat = softJet * (pm - manifold);
      manifold += wallBeat;
      leak[i] = leaked + wallBeat * rate * 0.00012;

      // --- first chamber, with or without a hole to the street where the pipe goes in
      let pa = (out[PIPE]! * admitPipe + back[CHAMBER_A]! * admitA) * sumA + bang;
      let through = 0;
      if (holeArea > 0.001) {
        const last = holeFlow;
        pa -= (holeFlow * sumA) / 2;
        holeFlow += ((pa - holeDrag * Math.abs(holeFlow) * holeFlow) * dt) / holeMass;
        through = (holeFlow - last) * rate * RADIATE
          + holeFlow * Math.abs(holeFlow) * (jet + 0.5 * hiss) * 0.0011 / holeArea;
      } else holeFlow = 0;
      lines[(2 * PIPE + 1) * size + at] = pa - out[PIPE]!;
      lines[2 * CHAMBER_A * size + at] = pa - back[CHAMBER_A]!;

      // --- between the chambers
      const pb = (out[CHAMBER_A]! * admitA + back[BRIDGE]! * admitBridge) * sumAB;
      lines[(2 * CHAMBER_A + 1) * size + at] = pb - out[CHAMBER_A]!;
      lines[2 * BRIDGE * size + at] = pb - back[BRIDGE]!;

      const pc = (out[BRIDGE]! * admitBridge + back[CHAMBER_B]! * admitB) * sumBB;
      lines[(2 * BRIDGE + 1) * size + at] = pc - out[BRIDGE]!;
      lines[2 * CHAMBER_B * size + at] = pc - back[CHAMBER_B]!;

      // --- the tail, where gas rushes past an edge and the wave meets open air
      const pd = (out[CHAMBER_B]! * admitB + back[TAIL]! * admitTail) * sumT;
      const wind = tailFlow / c.tail[1];
      const gust = wind * Math.abs(wind) * 0.000028;
      lines[(2 * CHAMBER_B + 1) * size + at] = pd - out[CHAMBER_B]!;
      lines[2 * TAIL * size + at] = pd - back[TAIL]! + gust * jet;
      const last = tailFlow;
      tailLow += mouth * (out[TAIL]! - tailLow);
      const returned = -0.9 * tailLow;
      lines[(2 * TAIL + 1) * size + at] = returned;
      tailFlow = admitTail * (out[TAIL]! - returned);
      shell[i] = pa * 1.2;
      const beat = (tailFlow - last) * rate * RADIATE;
      rumble += deep * (beat - rumble);
      swell += deep * (beat - rumble - swell);
      exhaust[i] = beat - rumble - swell + through
        + gust * c.tail[1] * (0.5 * jet + 0.025 * hiss);

      kick[i] = hammer;
    }

    s[S.crank] = crank;
    s[S.target] = target;
    s[S.base] = goal;
    s[S.ripple] = clamp(ripple, -base * 0.55 - 1.2 * still, base * 0.55 + 1.2 * still);
    s[S.steady] = steady;
    s[S.earned] = earned;
    s[S.plenum] = plenum;
    s[S.box] = box;
    s[S.neck] = neck;
    s[S.throttleFlow] = draught;
    s[S.tailLow] = tailLow;
    s[S.tailFlow] = tailFlow;
    s[S.holeFlow] = holeFlow;
    s[S.hiss] = hiss;
    s[S.rough] = rough;
    s[S.jet] = jet;
    s[S.dull] = dull;
    s[S.popFlow] = popFlow;
    s[S.popHeat] = popHeat;
    s[S.manifold] = manifold;
    s[S.rumble] = rumble;
    s[S.swell] = swell;
    s[S.throat] = throatGoal;
    for (let k = 0; k < 4; k++) gapWas[k] = gap[k]!;
    s[S.gasHeat] = gasHeat + (1 - gasHeat) * n * dt * 0.2;
    this.#at = at;
    this.#tin.run(shell, exhaust, n);
    this.#horn.run(gulp, intake, n);
    this.speed = base + ripple - drift;
    this.tug = tug / (n * dt);
  }

  /** The intake valve has shut: what is in there now decides the next push. */
  #close(k: number, now: EngineNow, m: number, V: number): void {
    const c = this.#character;
    const chance = this.#chance;
    const fresh = Math.max(0, m - this.#left[k]!);
    // The thinner the charge, the more old gas is in the way and the more every burn differs.
    // At speed the gas has less time to flow back while both valves are open.
    const thin = step(0.75, 0.4, (m * 1.2) / V) * mix(0.45, 1, step(2400, 900, now.rpm));
    const ragged = c.ragged * (1 + 0.6 * (1 - now.heat));
    let strength = 1 + chance.bell() * ragged * (0.02 + 0.085 * thin);
    // Now and then an idling carburettor engine half misses one.
    if (thin > 0.5 && chance.unit() < 0.012 * ragged) strength *= 0.35 + 0.3 * chance.unit();
    // On the overrun there is hardly anything to burn, and often it doesn't.
    const starved = step(0.24, 0.12, (m * 1.2) / V);
    if (chance.unit() < starved * 0.6) strength *= 0.1;
    strength = clamp(strength, 0, 1.25);
    const duration = (58 + 34 * thin) * (1 + chance.bell() * ragged * (0.04 + 0.07 * thin));
    // Idling engines of that age fire late, so half the push is still there when the valve opens.
    const start = 9 + 28 * thin + now.spark - 0.517 * duration + chance.bell() * ragged * (0.7 + 2.6 * thin);
    const share = clamp(strength * now.push[k]! * c.wear[k]!, 0, 1.25);
    // What stayed behind from a push that failed makes the next one all the stronger.
    const mixture = fresh + this.#carry[k]!;
    const wasted = mixture * clamp(1 - share, 0, 1);
    this.#carry[k] = wasted * 0.55 * starved;
    this.#s[S.raw] = this.#s[S.raw]! + wasted * (1 - 0.55 * starved);
    this.#fuel[k] = HEATING * mixture * share;
    this.#burnFrom[k] = start / 360;
    this.#burnPer[k] = 360 / duration;
    this.#burnDone[k] = 0;
    this.#phase[k] = 1;
    this.peak[k] = 0;
    this.push[k] = 0;
  }

  /**
   * The exhaust valve opens. Late burns and dead cylinders send something unburnt on its way, and
   * when enough of it has gathered in a hot pipe it goes off. Returns that bang in atmospheres.
   */
  #open(k: number, now: EngineNow): number {
    const s = this.#s;
    this.#phase[k] = 0;
    s[S.raw] = s[S.raw]! * 0.86;
    const raw = s[S.raw]!;
    const shut = step(0.3, 0.16, s[S.plenum]!);
    const late = step(12, 30, now.spark);
    const missing = 1 - Math.min(1, now.push[k]!);
    const eager = now.pops * (shut + 0.6 * late + 0.03 * missing) * step(1.6, 2.4, s[S.gasHeat]!);
    if (raw < 0.004 || this.#chance.unit() > eager * raw * 5) return 0;
    s[S.raw] = raw * 0.15;
    return clamp(raw * 7, 0.05, 0.4) * (0.35 + 0.8 * this.#chance.unit()) * mix(0.4, 1, Math.max(shut, late));
  }

  /** Pipes change pitch as they heat up. Lengths move slowly enough to be inaudible as a glide. */
  #temper(hot: number, iron: number): void {
    const delay = this.#delay;
    const length = this.#length;
    const rate = this.#rate;
    const most = this.#size - 4;
    const speeds = this.#ease;
    for (let k = 0; k < PIPES; k++) {
      const gas = k < 4 ? mix(iron, hot, 0.75)
        : k === PIPE ? mix(iron, hot, 0.55)
        : mix(1, hot, 0.45 - 0.04 * (k - PIPE));
      const wanted = clamp((length[k]! * rate) / (343 * Math.sqrt(gas)), 2, most);
      speeds[k] = speeds[k] === 0 ? wanted : speeds[k]! + 0.004 * (wanted - speeds[k]!);
      delay[k] = speeds[k]!;
    }
  }
}

/** Free area under a valve, 0 to 1. It opens gently, then the port and not the lift is the limit. */
function opening(degrees: number, from: number, to: number): number {
  if (degrees <= from || degrees >= to) return 0;
  const lift = Math.sin((Math.PI * (degrees - from)) / (to - from)) ** 2;
  return Math.min(1, 1.3 * lift);
}
