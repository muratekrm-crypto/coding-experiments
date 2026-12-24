/**
 * What people leave in their cars. None of it is of any use to whoever repairs them, but it says
 * whose car this is before anybody has opened their mouth. Everything is about a third larger than
 * life, as everything small is that a puppet owns.
 */
import { all, ball, block, ring, tube, turned } from '../../corner/shape.ts';
import type { P2, P3, Shape } from '../../corner/shape.ts';
import type { ColourName } from '../../render/palette.ts';
import { facing } from './facing.ts';

// ---- On the key. The origin is the hole in its bow, and everything hangs from there.

/** A split ring, and a bit of string to `long` metres below it. */
const string = (long: number): Shape => all(
  tube([[0, 0.004, 0], [0.009, -0.004, 0], [0, -0.013, 0], [-0.009, -0.004, 0]], 0.0009, { segments: 6, loop: true, steps: 5 }).of('steel', 'steel'),
  tube([[0, -0.013, 0], [0.002, -0.013 - long / 2, 0.001], [0.001, -0.013 - long, 0]], 0.0011, { segments: 5 }).of('rope', 'wool_cream'),
);
/** Flat things turn their face to the window, or nobody would know what they are. */
const TO_WINDOW = -42;

/** A little ball of wool that somebody's child made. */
const pompom = (): Shape => all(string(0.033), ball(0.0155, 20).at(0.001, -0.058, 0.002).of('knit', 'tomato'));

/** The end of an old belt, folded over the ring and riveted. */
const strap = (): Shape => all(
  string(0.001),
  block(0.0145, 0.052, 0.0052, { round: 0.0022, bow: 0.02 }).at(0, -0.04, 0).of('vinyl', 'brown'),
  facing([[0, 0.0024], [0.0034, 0.0018], [0.0046, 0]], { segments: 16 }).at(0, -0.024, 0.0026).of('brass', 'brass'),
  facing([[0, 0.0014], [0.0016, 0.0009], [0.0022, 0]], { segments: 12 }).at(0, -0.057, 0.0027).of('brass', 'brass'),
).at(0, 0, 0, 0, TO_WINDOW);

/** Blue glass against the evil eye. It hasn't helped with the belt. */
const eye = (): Shape => all(
  string(0.01),
  all(
    facing([[0, 0.0034], [0.0125, 0.0032], [0.0172, 0.0013], [0.0172, -0.0013], [0.0125, -0.0032], [0, -0.0034]], { segments: 36 }).of('resin', 'blue', 0.5),
    facing([[0, 0.0043], [0.0101, 0.004], [0.011, 0.0029]], { segments: 32 }).of('porcelain', 'white'),
    facing([[0, 0.0049], [0.0072, 0.0046], [0.0079, 0.0036]], { segments: 28 }).of('resin', 'blue_pale', 0.4),
    facing([[0, 0.0055], [0.0035, 0.0052], [0.0042, 0.0042]], { segments: 22 }).of('resin', 'black', 0.5),
  ).at(0, -0.039, 0),
).at(0, 0, 0, 0, TO_WINDOW);

/** Somebody would rather be at the harbour. */
const float = (): Shape => all(
  string(0.012),
  turned([[0.001, -0.047], [0.001, -0.033], [0.0052, -0.029], [0.0094, -0.0185], [0.0096, -0.0145]], { segments: 26, round: 0.001 }).at(0, -0.022, 0).of('paint', 'cream', 0.4),
  turned([[0.0096, -0.0145], [0.009, -0.0065], [0.0056, 0.0005], [0.0012, 0.004], [0.0012, 0.012]], { segments: 26, round: 0.001 }).at(0, -0.022, 0).of('paint', 'tomato', 0.4),
  turned([[0.0099, -0.0162], [0.0101, -0.0145], [0.0099, -0.0128]], { segments: 26, round: 0 }).at(0, -0.022, 0).of('paint', 'oil_black', 0.3),
);

/** It hung from a goat once, and that goat was always found. */
const bell = (): Shape => all(
  string(0.004),
  tube(ring(0.0034, 10).map(([x, y]): P3 => [x, y - 0.0195, 0]), 0.001, { segments: 6, steps: 2, loop: true }).of('brass', 'brass'),
  turned([[0.0098, -0.0245], [0.0128, -0.0272], [0.0134, -0.0262], [0.0114, -0.0215], [0.0094, -0.011], [0.0076, -0.0045], [0.003, -0.0008], [0, 0]], { segments: 30, round: 0.0008 }).at(0, -0.022, 0).of('brass', 'brass'),
  ball(0.0034, 12).at(0.0014, -0.05, 0.001).of('steel', 'iron'),
);

/** Prayer beads, of amber or of something that would like to be amber. */
function beads(): Shape {
  const [wide, high, count] = [0.0125, 0.031, 19];
  const at = (t: number): P3 => [Math.sin(t) * wide, -0.014 - high + Math.cos(t) * high, Math.sin(t * 2) * 0.0016];
  // As far from each other along the string, and not by the angle.
  const fine = Array.from({ length: 721 }, (_, i) => at((i / 720) * Math.PI * 2));
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1]! + Math.hypot(...fine[i]!.map((x, k) => x - fine[i - 1]![k]!)));
  const places = Array.from({ length: count }, (_, i) => fine[far.findIndex((metres) => metres >= (far.at(-1)! * (i + 0.5)) / count)]!);
  const low = -0.014 - high * 2;
  return all(
    string(0.001),
    ...places.map((place) => ball(0.0037, 12).at(...place).of('resin', 'orange', 0.4)),
    turned([[0.0016, -0.0155], [0.0032, -0.013], [0.003, -0.006], [0.0022, -0.001], [0, 0]], { segments: 14, round: 0.0008 }).at(0, low, 0).of('resin', 'orange', 0.4),
    turned([[0.0058, -0.0195], [0.0046, -0.011], [0.0022, -0.0015], [0, 0]], { segments: 14, round: 0.0006 }).at(0, low - 0.015, 0).of('rope', 'sour_cherry'),
  );
}

export const FOBS = { pompom, strap, eye, float, bell, beads } as const;
export type Fob = keyof typeof FOBS;

// ---- On the dashboard, below the glass. The origin is where they stand, and they look along +Z.

/** A rose that needs no water, on something somebody's mother has crocheted. */
function rose(): Shape {
  const petal = (a: number, out: number, up: number, lean: number, size: number): Shape =>
    ball(size, 14).scale(1, 1.12, 0.34).at(0, 0, 0, lean).at(0, up, out).at(0, 0, 0, 0, a);
  const petals = [
    ...[10, 82, 154, 226, 298].map((a) => petal(a, 0.0118, 0.0015, 34, 0.0108)),
    ...[46, 136, 226, 316].map((a) => petal(a, 0.0074, 0.006, 16, 0.0094)),
    ball(0.0062, 14).at(0, 0.0088, 0),
  ];
  return all(
    turned([[0.05, 0], [0.05, 0.0016], [0, 0.0024]], { segments: 30, round: 0.0006 }).of('knit', 'wool_cream'),
    ...ring(0.051, 18).map(([x, z]) => ball(0.0078, 10).scale(1, 0.2, 1).at(x, 0.001, z).of('knit', 'wool_cream')),
    turned([[0.0112, 0.002], [0.0165, 0.013], [0.0138, 0.028], [0.0072, 0.0395], [0.0092, 0.046], [0.0078, 0.0465]], { segments: 26 }).of('porcelain', 'white'),
    turned([[0.0171, 0.0125], [0.0168, 0.0165], [0.0164, 0.0185]], { segments: 26, round: 0 }).of('porcelain', 'blue'),
    tube([[0, 0.03, 0], [0.004, 0.058, 0.003], [0.001, 0.084, 0.007]], 0.0014, { segments: 6 }).of('resin', 'green'),
    ball(0.0125, 14).scale(0.55, 0.16, 1).at(0, 0, 0.012, -24).at(0, 0, 0, 0, 62).at(0.003, 0.06, 0.003).of('resin', 'green'),
    ball(0.0105, 14).scale(0.55, 0.16, 1).at(0, 0, 0.0105, -18).at(0, 0, 0, 0, 205).at(0.003, 0.068, 0.004).of('resin', 'green'),
    all(...petals).at(0, 0, 0, 18).at(0.001, 0.086, 0.007).of('resin', 'red', 0.1),
  );
}

/** Yesterday's paper, folded to the page with the horses, and glasses against the evening sun. */
function papers(): Shape {
  const print = (x: number, z: number, wide: number, deep: number, colour: 'ink' | 'grey_warm' = 'ink'): Shape =>
    block(wide, 0.0008, deep, { round: 0, bow: 0 }).at(x, 0.0136, z).of('paper', colour);
  const glass = (x: number): Shape => all(
    facing([[0, 0.0016], [0.019, 0.0008], [0.021, 0]], { segments: 28 }).at(x, 0, 0).of('lens', 'oil_black', 0.4),
    tube(ring(0.0218, 20).map(([a, b]): P3 => [x + a, b * 0.9, 0]), 0.0022, { segments: 8, steps: 2, loop: true }).of('bakelite', 'walnut', 0.3),
  );
  const glasses = all(
    glass(-0.0262), glass(0.0262),
    tube([[-0.0062, 0.006, 0], [0, 0.0098, 0.0014], [0.0062, 0.006, 0]], 0.0019, { segments: 8 }).of('bakelite', 'walnut', 0.3),
    tube([[-0.047, 0.004, 0], [-0.046, 0.0045, -0.006], [0.018, 0.002, -0.0085], [0.034, -0.006, -0.008]], 0.0018, { segments: 6 }).of('bakelite', 'walnut', 0.3),
    tube([[0.047, 0.004, 0], [0.046, 0.0045, -0.009], [-0.018, 0.001, -0.012], [-0.034, -0.007, -0.011]], 0.0018, { segments: 6 }).of('bakelite', 'walnut', 0.3),
  );
  return all(
    block(0.196, 0.0066, 0.128, { round: 0.003, bow: 0.006 }).at(0, 0.0033, 0).of('paper', 'paper'),
    block(0.192, 0.0066, 0.124, { round: 0.003, bow: 0.006 }).at(0.001, 0.0098, -0.001, 0, 1.6).of('paper', 'paper'),
    print(0, -0.047, 0.15, 0.012), print(-0.05, -0.012, 0.074, 0.044, 'grey_warm'),
    ...[-0.03, -0.021, -0.012, -0.003, 0.006].map((z) => print(0.037, z, 0.082, 0.0034)),
    ...[0.022, 0.031, 0.04, 0.049].flatMap((z) => [print(-0.05, z, 0.074, 0.0034), print(0.037, z, 0.082, 0.0034)]),
    glasses.at(0, 0, 0, -62, 0, 0).at(0.012, 0.033, 0.016, 0, 14),
  );
}

/** The body of a dog that agrees with everything. Its head is `nodding`, below. */
function dog(): Shape {
  const both = (make: (side: 1 | -1) => Shape): Shape => all(make(1), make(-1));
  return all(
    ball(0.028, 24).scale(0.95, 0.84, 1.36).at(0, 0.0235, -0.008).of('felt', 'oak'),
    both((side) => ball(0.0098, 14).scale(1, 0.72, 1.9).at(side * 0.0145, 0.0066, 0.034).of('felt', 'oak')),
    both((side) => ball(0.0165, 16).scale(0.62, 0.95, 1.2).at(side * 0.0215, 0.0145, -0.022).of('felt', 'oak')),
    tube([[0, 0.02, -0.043], [0.007, 0.026, -0.056], [0.017, 0.036, -0.058]], (t) => 0.0046 - 0.002 * t, { segments: 8 }).of('felt', 'brown'),
    turned([[0.0168, 0], [0.0186, 0.0028], [0.0168, 0.0056]], { segments: 26, round: 0.001 }).at(0, 0, 0, 38).at(0, 0.035, 0.0145).of('vinyl', 'tomato'),
  );
}
/** Where its neck is. */
export const NECK: P3 = [0, 0.041, 0.017];
export const nodding = (): Shape => all(
  ball(0.0215, 24).scale(1, 0.92, 1.04).at(0, 0.016, 0.009).of('felt', 'oak'),
  ball(0.012, 18).scale(1.02, 0.78, 1.1).at(0, 0.009, 0.0285).of('felt', 'beige'),
  ball(0.0046, 12).scale(1.15, 0.85, 0.9).at(0, 0.0138, 0.0406).of('resin', 'black', 0.4),
  ...([1, -1] as const).flatMap((side) => [
    ball(0.0031, 10).at(side * 0.0088, 0.0225, 0.0282).of('resin', 'black', 0.6),
    ball(0.0125, 14).scale(0.4, 1.35, 0.78).at(0, -0.009, 0, 0, 0, side * 13).at(side * 0.0198, 0.026, 0.0045).of('felt', 'brown'),
  ]),
);

/** Line for one pound more than he has ever caught, and the tin with the hooks. */
const spool = (): Shape => all(
  turned([[0.0225, 0], [0.026, 0.0012], [0.026, 0.0052], [0.0152, 0.007]], { segments: 30, round: 0.001 }).of('wood', 'pine'),
  turned([[0.0152, 0.0066], [0.0212, 0.0085], [0.0218, 0.019], [0.0212, 0.0295], [0.0152, 0.0314]], { segments: 30 }).of('rope', 'tile_blue'),
  turned([[0.0152, 0.031], [0.026, 0.0328], [0.026, 0.0368], [0.0245, 0.038], [0.006, 0.0374], [0.0048, 0.032]], { segments: 30, round: 0.001 }).of('wood', 'pine'),
  tube([[0.021, 0.026, 0.004], [0.034, 0.012, 0.012], [0.045, 0.001, 0.004], [0.057, 0.0012, 0.016]], 0.0008, { segments: 5 }).of('rope', 'tile_blue'),
  block(0.074, 0.021, 0.05, { round: 0.004, bow: 0 }).at(-0.062, 0.0105, 0.004, 0, 12).of('paint', 'mustard', 0.3),
  block(0.0752, 0.0022, 0.0512, { round: 0.001, bow: 0 }).at(-0.062, 0.0152, 0.004, 0, 12).of('steel', 'zinc'),
);

/** Lemon cologne. Whoever gets a lift gets some into their hands first. */
const cologne = (): Shape => all(
  turned([[0.018, 0], [0.0212, 0.0035], [0.0212, 0.052], [0.0186, 0.064], [0.0078, 0.0735], [0.0072, 0.082]], { segments: 30 }).of('lens', 'yellow', 0.4),
  turned([[0.0216, 0.012], [0.0216, 0.0435]], { segments: 30, round: 0 }).of('paper', 'cream'),
  turned([[0.0218, 0.0145], [0.0218, 0.0168]], { segments: 30, round: 0 }).of('paper', 'green'),
  turned([[0.0218, 0.0388], [0.0218, 0.0411]], { segments: 30, round: 0 }).of('paper', 'green'),
  ball(0.0076, 16).scale(1.3, 1, 0.3).at(0, 0.0277, 0.0214).of('paper', 'yellow'),
  turned([[0.0088, 0.0795], [0.0102, 0.082], [0.0102, 0.0985], [0.0084, 0.1012], [0, 0.102]], { segments: 24, round: 0.001 }).of('chrome', 'chrome'),
);

export const RIDERS = { rose, papers, dog, spool, cologne } as const;
export type Rider = keyof typeof RIDERS;

// ---- On the seat beside the driver.

/** A blanket for somebody's knees, folded in four. */
const blanket = (): Shape => all(...([['tomato', 0], ['wool_cream', -3], ['overall_blue', 2.5]] as const).map(([colour, turn], i) =>
  block(0.25 - i * 0.008, 0.029, 0.2 - i * 0.006, { round: 0.013, bow: 0.012 }).at(0, 0.0145 + i * 0.0265, 0, 0, turn).of('knit', colour)));

/** His cap. He has gone off without it, so he must be in a hurry. */
const cap = (): Shape => all(
  // It is highest at the back and comes down onto its peak in front.
  ball(0.105, 30).bend(([x, y, z]) => [x, (y < 0 ? 0.1 : 0.5) * y + 0.03 - 0.12 * z * (y > 0 ? 1 : 0.2), z]).of('weave', 'grey_warm'),
  ball(0.08, 24).bend(([x, y, z]) => [x, y * 0.13 + 0.027 - 1.6 * x * x, z * 0.8 + 0.104]).of('weave', 'beige'),
  ball(0.0085, 12).scale(1, 0.55, 1).at(0, 0.083, -0.004).of('weave', 'beige'),
).at(0, 0, 0, 0, -22);

/** A ball. Whose it is can be heard from the back seat on every other day. */
function toy(): Shape {
  const r = 0.084;
  const belt = (from: number, to: number): P2[] => Array.from({ length: 9 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const part = (from: number, to: number, colour: ColourName): Shape => turned(belt(from, to), { segments: 40, round: 0 }).of('resin', colour, -0.3);
  return all(part(-90, -14, 'blue'), part(-14, 14, 'white'), part(14, 90, 'tomato')).at(0, 0, 0, 24, 0, -22).at(0, r, 0);
}

/** Two loaves, in the paper of the baker. */
function loaves(): Shape {
  const loaf = (): Shape => all(
    ball(0.041, 26).scale(0.98, 0.8, 2.75).of('clay', 'oak'),
    ...[-0.056, -0.012, 0.034].map((z) => ball(0.017, 16).scale(1.25, 0.34, 0.5).at(0, 0, 0, 0, 34).at(0, 0.0285 - 2 * z * z, z).of('clay', 'beige')),
  );
  return all(
    block(0.225, 0.006, 0.19, { round: 0.002, bow: 0.045, cells: 0.05 }).at(0, 0.008, -0.012, 0, 6).of('paper', 'paper'),
    loaf().at(-0.044, 0.04, 0, 0, 5), loaf().at(0.046, 0.041, 0.006, 0, -8),
  );
}

export const LEFT = { blanket, cap, toy, loaves } as const;
export type Left = keyof typeof LEFT;
