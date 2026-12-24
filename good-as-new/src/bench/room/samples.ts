/** One thing per craft material, about 13 cm wide, standing on y = 0 with its good side towards +Z. */
import { CRAFT_NAMES } from '../../world/render/craft.ts';
import type { CraftName } from '../../world/render/craft.ts';
import type { ColourName } from '../../world/render/palette.ts';
import { all, ball, block, cut, dice, patch, ring, tube, turned, wobble } from '../../world/corner/shape.ts';
import type { P2, P3, Shape } from '../../world/corner/shape.ts';

export interface Sample { name: CraftName; colour: ColourName; ball: Shape; thing: Shape }

const helix = (radius: number, height: number, turns: number, points = turns * 7): P3[] =>
  Array.from({ length: points + 1 }, (_, i) => {
    const t = i / points;
    const a = t * turns * Math.PI * 2;
    return [Math.sin(a) * radius, t * height, Math.cos(a) * radius] as const;
  });

const THINGS: Record<CraftName, () => { colour: ColourName; thing: Shape }> = {
  paint: () => ({ colour: 'mustard', thing: all(
    cut([[-0.06, 0], [0.06, 0], [0.06, 0.02], [0.02, 0.035], [0.012, 0.12], [-0.035, 0.12], [-0.045, 0.03], [-0.06, 0.02]], 0.02, { round: 0.004, corner: 0.012, worn: 0.75, holes: [ring(0.011, 20).map(([x, y]) => [x - 0.014, y + 0.095] as const)] }).at(0, 0, 0.02),
    block(0.12, 0.014, 0.075, { round: 0.004, worn: 0.7 }).at(0, 0.007, 0),
  ).of('paint', 'mustard').add(...[-0.042, 0.042].map((x) => turned([[0, 0.012], [0.012, 0.012], [0.012, 0], [0.0125, 0]].reverse() as unknown as P2[], { segments: 6, round: 0.002 }).at(x, 0.014, -0.012).of('steel', 'steel'))) }),
  enamel: () => ({ colour: 'red', thing: all(
    turned([[0, 0.002], [0.036, 0], [0.042, 0.006], [0.045, 0.085], [0.048, 0.089], [0.044, 0.091], [0.041, 0.086], [0.038, 0.012], [0, 0.009]], { round: 0.003, worn: 0.7 }),
    tube([[0.043, 0.075, 0], [0.066, 0.078, 0], [0.076, 0.055, 0], [0.066, 0.026, 0], [0.041, 0.02, 0]], 0.0055, { flat: 1.7 }),
  ).of('enamel', 'red').wear((p, _n, m) => { if (p[1] > 0.0865) m[1] = 0.85; }) }),
  cast: () => ({ colour: 'iron', thing: all(
    turned([[0, 0], [0.062, 0], [0.062, 0.014], [0.034, 0.02], [0.03, 0.075], [0.04, 0.08], [0.04, 0.095], [0.02, 0.095], [0.018, 0.02], [0, 0.02]], { round: 0.004, worn: 0.45 }),
    ...[0, 1, 2, 3, 4].map((i) => cut([[0.028, 0.012], [0.058, 0.012], [0.036, 0.074], [0.028, 0.074]], 0.009, { round: 0.003 }).at(0, 0, 0, 0, i * 72 + 12)),
  ).of('cast', 'iron').add(...[0, 1, 2, 3, 4].map((i) => turned([[0.0095, 0], [0.0095, 0.008], [0, 0.009]], { segments: 6, round: 0.0015 }).at(0.05, 0.013, 0).at(0, 0, 0, 0, i * 72 + 48).of('steel', 'steel'))) }),
  steel: () => {
    const hex = (r: number, h: number, hole = 0) => cut(ring(r, 6), h, { round: 0.003, worn: 0.5, holes: hole > 0 ? [ring(hole, 28)] : [] }).at(0, 0, 0, -90);
    const thread = Array.from({ length: 11 }, (_, i) => [[0.0165, 0.024 + i * 0.0071], [0.0195, 0.0275 + i * 0.0071]] as const).flat();
    return { colour: 'steel', thing: all(
      hex(0.036, 0.022).at(0, 0.011, 0), turned([[0.021, 0.021], ...thread, [0.0165, 0.103], [0.012, 0.108], [0, 0.108]], { round: 0.0006 }),
      hex(0.034, 0.022, 0.0185).at(0.0, 0.066, 0, 0, 14),
    ).at(-0.02, 0, 0).add(hex(0.03, 0.02, 0.0165).at(0.052, 0.03, 0.03, 78, 0, 20)).of('steel', 'steel') };
  },
  chrome: () => ({ colour: 'chrome', thing: all(
    tube([[-0.052, 0.012, 0], [-0.052, 0.05, 0.004], [-0.034, 0.078, 0.01], [0, 0.084, 0.012], [0.034, 0.078, 0.01], [0.052, 0.05, 0.004], [0.052, 0.012, 0]], 0.0115, { segments: 17, flat: 1.25 }),
    ...[-0.052, 0.052].map((x) => turned([[0, 0], [0.024, 0], [0.025, 0.004], [0.014, 0.012], [0.011, 0.02], [0, 0.02]], { round: 0.002 }).at(x, 0, 0)),
  ).of('chrome', 'chrome') }),
  brass: () => ({ colour: 'brass', thing: all(
    turned([[0, 0], [0.03, 0], [0.03, 0.012], [0.017, 0.018], [0.015, 0.045], [0.023, 0.052], [0.023, 0.07], [0.011, 0.076], [0.009, 0.096], [0, 0.097]], { round: 0.003 }),
    tube([[0, 0.06, 0.018], [0, 0.061, 0.045], [0, 0.052, 0.058], [0, 0.034, 0.06]], (t) => 0.0125 - 0.002 * t, { segments: 14 }),
    tube([[-0.036, 0.101, 0], [-0.018, 0.099, 0], [0.018, 0.099, 0], [0.036, 0.101, 0]], (t) => 0.0055 + 0.005 * Math.abs(t * 2 - 1) ** 3, { segments: 12 }),
  ).of('brass', 'brass') }),
  sheet: () => ({ colour: 'zinc', thing: all(
    turned([[0.009, 0], [0.012, 0.035], [0.058, 0.082], [0.058, 0.098], [0.0605, 0.1], [0.0605, 0.103], [0.057, 0.103], [0.056, 0.084], [0.0105, 0.037], [0.0075, 0.001]], { round: 0.0012, worn: 0.3 }),
    tube([[0.057, 0.093, 0], [0.074, 0.088, 0], [0.072, 0.066, 0], [0.045, 0.066, 0]], 0.0026, { segments: 8, flat: 3 }),
  ).at(0, 0.002, 0).of('sheet', 'zinc') }),
  rust: () => ({ colour: 'rust', thing: tube(helix(0.032, 0.098, 5), 0.0075, { segments: 9, steps: 3 }).at(0, 0.008, 0).of('rust', 'rust') }),
  rubber: () => {
    const lugs = Array.from({ length: 22 }, (_, i) => block(0.034, 0.008, 0.0095, { round: 0.0025, bow: 0, cells: 1 }).at(0, 0.0585, 0, 0, i % 2 ? 14 : -14).at(0, 0, 0, (i / 22) * 360));
    return { colour: 'rubber', thing: all(
      turned([[0.031, -0.018], [0.05, -0.021], [0.058, -0.015], [0.0595, 0], [0.058, 0.015], [0.05, 0.021], [0.031, 0.018], [0.029, 0.0], [0.031, -0.018]], { round: 0.006, segments: 37 }).at(0, 0, 0, 0, 0, 90), ...lugs,
    ).at(0, 0.0625, 0, 0, -62).of('rubber', 'rubber').add(
      turned([[0, -0.013], [0.03, -0.013], [0.031, 0.0], [0.03, 0.013], [0.012, 0.011], [0.01, 0.017], [0, 0.017]], { round: 0.002 }).at(0, 0, 0, 0, 0, -90).at(0, 0.0625, 0, 0, -62).of('paint', 'cream')) };
  },
  bakelite: () => {
    const flutes = Array.from({ length: 54 }, (_, i): P2 => {
      const a = (i / 54) * Math.PI * 2;
      const r = 0.044 + 0.0028 * Math.cos(a * 18);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    return { colour: 'bakelite_brown', thing: all(
      cut(flutes, 0.034, { round: 0.005, corner: 0.0001 }).at(0, 0, 0.018),
      turned([[0.052, 0], [0.054, 0.006], [0.046, 0.01], [0, 0.01]], { round: 0.002 }).at(0, 0, 0, 90),
    ).at(0, 0.054, -0.01, -14).of('bakelite', 'bakelite_brown').add(
      block(0.0035, 0.026, 0.003, { round: 0.001, bow: 0 }).at(0, 0.026, 0.0355).at(0, 0.054, -0.01, -14).of('paint', 'cream')) };
  },
  vinyl: () => {
    const pillow = block(0.125, 0.045, 0.095, { round: 0.02, bow: 0, cells: 0.02 }).bend(([x, y, z]) => {
      const soft = Math.cos((x / 0.125) * Math.PI) * Math.cos((z / 0.095) * Math.PI);
      const button = Math.exp(-((x * x + z * z) / 0.00022));
      return [x, y + (y > 0 ? 1 : 0.3) * (soft * 0.014 - button * 0.016), z];
    });
    const piping = tube(ring(1, 28).map(([a, b]) => [Math.sign(a) * Math.abs(a) ** 0.5 * 0.0615, 0.002, Math.sign(b) * Math.abs(b) ** 0.5 * 0.0465] as const), 0.0032, { segments: 8, steps: 3, loop: true });
    return { colour: 'red', thing: all(pillow.of('vinyl', 'red'), piping.of('vinyl', 'cream'), ball(0.006, 16).scale(1, 0.6, 1).at(0, 0.0215, 0).of('vinyl', 'cream')).at(0, 0.031, 0, 16, 12) };
  },
  felt: () => ({ colour: 'felt_brown', thing: all(
    turned([[0.026, 0.004], [0.06, 0.002], [0.066, 0.007], [0.06, 0.0085], [0.037, 0.012], [0.035, 0.04], [0.031, 0.062], [0.018, 0.064], [0, 0.055]], { round: 0.008, segments: 35 }),
  ).bend(([x, y, z]) => [x * 1.05, y + (x * x * 5 - z * z * 2.2) * (y < 0.02 ? 1 : 0.2) - (y > 0.045 ? Math.exp(-((x / 0.012) ** 2)) * 0.009 : 0), z]).of('felt', 'felt_brown').add(
    turned([[0.0375, 0.0115], [0.0385, 0.016], [0.0372, 0.0235], [0.036, 0.0235]], { round: 0.002 }).bend(([x, y, z]) => [x * 1.05, y + (x * x * 5 - z * z * 2.2) * 0.25, z]).of('weave', 'charcoal')) }),
  knit: () => ({ colour: 'mustard', thing: all(
    turned([[0.04, 0.026], [0.049, 0.03], [0.046, 0.055], [0.034, 0.078], [0.015, 0.09], [0, 0.092]], { round: 0.012, segments: 32 }),
    turned([[0.043, 0.002], [0.053, 0.004], [0.055, 0.02], [0.051, 0.032], [0.045, 0.03]], { round: 0.006, segments: 32 }),
  ).of('knit', 'mustard').add(ball(0.0175, 18).bend(([x, y, z]) => {
    const w = wobble(x * 260, y * 260, z * 260);
    return [x * (1 + w[0] * 0.09), y * (1 + w[1] * 0.09), z * (1 + w[2] * 0.09)];
  }).at(0, 0.104, 0).of('felt', 'wool_cream')) }),
  weave: () => ({ colour: 'overall_blue', thing: patch(22, 36, (v, u) => {
    const a = u * Math.PI * 2;
    const h = v;
    const neck = Math.exp(-(((h - 0.78) / 0.085) ** 2));
    // Above the string the cloth opens like a flower and folds down into its own middle.
    const mouth = h > 0.94 ? (1 - h) / 0.06 : 1;
    const r = (0.052 * Math.min(1, (h * 9) ** 0.5) * (1 + 0.12 * Math.sin(h * 5)) - neck * 0.034 + (h > 0.8 ? (h - 0.8) * 0.05 : 0))
      * (1 + (0.05 + neck * 0.24 + (h > 0.8 ? 0.1 : 0)) * Math.sin(a * 9 + h * 3) + 0.05 * Math.sin(a * 2 + 1)) * mouth ** 0.5;
    return [Math.sin(a) * r, h * 0.125 - (1 - mouth) * 0.012, Math.cos(a) * r];
  }).of('weave', 'overall_blue').add(tube(ring(0.0215, 14).map(([x, z], i) => [x, 0.097 + Math.sin(i) * 0.001, z] as const), 0.0032, { loop: true, steps: 1, segments: 6 }).of('rope', 'wool_cream')) }),
  clay: () => ({ colour: 'skin_2', thing: all(
    ball(0.044, 26).bend(([x, y, z]) => [x * (0.9 + y * 2.2), y * 1.22 - (z > 0 ? 0 : 0.0), z * (0.95 - y * 1.2) + Math.exp(-((x * x + (y - 0.012) ** 2) / 0.00025)) * -0.003]).at(0, 0.06, 0),
    ball(0.0125, 16).scale(0.85, 1.35, 1.25).at(0.0015, 0.055, 0.046, 12),
    ...[-1, 1].map((s) => ball(0.0135, 14).scale(0.38, 1.15, 0.85).at(s * 0.041, 0.062, -0.002, 0, s * 24, s * -8)),
    ...[-1, 1].map((s) => ball(0.0095, 12).scale(1.35, 0.42, 0.7).at(s * 0.0165, 0.0755, 0.0385, 0, 0, s * -9)),
    tube([[-0.016, 0.031, 0.038], [-0.004, 0.028, 0.044], [0.008, 0.0285, 0.043], [0.017, 0.033, 0.036]], (t) => 0.0032 * Math.sin(Math.PI * (0.12 + 0.76 * t)), { segments: 10 }),
  ).of('clay', 'skin_2').add(...[-1, 1].map((s) => ball(0.0042, 10).at(s * 0.0165, 0.067, 0.0415).of('porcelain', 'charcoal'))) }),
  hair: () => {
    const lock = (s: number) => tube([[0, 0.05, 0.004], [s * 0.022, 0.053, 0.008], [s * 0.046, 0.036, 0.004], [s * 0.066, 0.041, -0.004]], (t) => 0.0165 * Math.sin(Math.PI * (0.24 + 0.755 * t)) ** 0.8 + 0.0004, { segments: 14, flat: 0.75 });
    return { colour: 'hair_grey', thing: all(lock(1), lock(-1).at(0, 0.0015, 0, 0, 0, 1.5)).of('hair', 'hair_grey').add(
      turned([[0, 0], [0.026, 0], [0.026, 0.006], [0.006, 0.011], [0.005, 0.04], [0, 0.041]], { round: 0.002 }).at(0, 0, -0.004).of('wood', 'walnut')) };
  },
  wood: () => ({ colour: 'pine', thing: all(
    turned([[0, -0.045], [0.026, -0.045], [0.029, -0.02], [0.029, 0.02], [0.026, 0.045], [0, 0.045]], { round: 0.004, worn: 0.6 }).at(0, 0, 0, 0, 0, 90).at(0, 0.03, 0, 0, 24),
    tube([[0, 0.05, 0], [0.006, 0.085, 0.002], [0.004, 0.125, 0]], (t) => 0.0085 + 0.003 * t * t, { segments: 12 }),
  ).of('wood', 'pine') }),
  wood_painted: () => ({ colour: 'turquoise', thing: all(
    ...[-0.043, 0, 0.044].map((x, i) => block(0.038, 0.118 - i * 0.006, 0.011, { round: 0.003, worn: 0.8, cells: 0.03 }).at(x, 0.06 - i * 0.002, 0.006, 0, 0, [0.8, -0.6, 1.6][i])),
    block(0.128, 0.022, 0.012, { round: 0.003, worn: 0.7, cells: 0.03 }).at(0, 0.036, -0.006, 0, 0, 0.8),
  ).of('wood_painted', 'turquoise').add(...[-0.043, 0, 0.044].map((x) => turned([[0.004, 0], [0.0036, 0.0014], [0, 0.002]], { segments: 12, round: 0.0008 }).at(x, 0.036, 0.0115, 90).of('rust', 'rust'))) }),
  cardboard: () => {
    const side = (w: number) => block(w, 0.07, 0.0034, { round: 0.0012, worn: 0.5, bow: 0.012, cells: 0.03 });
    return { colour: 'card', thing: all(
      side(0.112).at(0, 0.036, 0.04), side(0.112).at(0, 0.036, -0.04), side(0.08).at(0.055, 0.036, 0, 0, 90), side(0.08).at(-0.055, 0.036, 0, 0, 90),
      block(0.11, 0.0034, 0.08, { round: 0.001 }).at(0, 0.003, 0),
      block(0.11, 0.0032, 0.038, { round: 0.0012, bow: 0.012, cells: 0.03 }).at(0, 0, 0.019).at(0, 0.071, 0.041, 38),
      block(0.11, 0.0032, 0.038, { round: 0.0012, bow: 0.012, cells: 0.03 }).at(0, 0, -0.019).at(0, 0.071, -0.041, 24),
      block(0.036, 0.0032, 0.078, { round: 0.0012, bow: 0.01, cells: 0.03 }).at(0.018, 0, 0).at(0.056, 0.071, 0, 0, 0, 12),
    ).at(0, 0, 0, 0, 18).of('cardboard', 'card').add(block(0.02, 0.001, 0.05, { round: 0.0004, bow: 0 }).at(0, 0.0735, 0.055, 38).of('paper', 'paper_yellow')) };
  },
  paper: () => ({ colour: 'paper', thing: all(
    patch(8, 70, (v, u) => {
      const a = u * Math.PI * 2 * 5.2;
      const r = 0.031 - u * 0.02;
      return [Math.sin(a) * r, 0.002 + v * 0.082, Math.cos(a) * r];
    }).at(-0.02, 0, 0),
    patch(8, 16, (v, u) => {
      const s = u * 0.075;
      return [-0.02 + s, 0.002 + v * 0.082, 0.031 - s * 0.1 + Math.sin(s * 40) * 0.006 * u + (v - 0.5) * u * 0.008];
    }),
  ).of('paper', 'paper') }),
  plaster: () => {
    const r = dice(5);
    return { colour: 'white', thing: all(
      turned([[0, 0], [0.052, 0], [0.052, 0.015], [0.044, 0.019], [0.046, 0.027], [0.034, 0.034], [0.03, 0.08], [0.036, 0.086], [0.046, 0.094], [0.046, 0.108], [0, 0.108]], { round: 0.004, segments: 40, worn: 0.35 }),
    ).bend(([x, y, z]) => {
      const a = Math.atan2(x, z);
      const f = y > 0.036 && y < 0.079 ? 1 - 0.055 * Math.abs(Math.cos(a * 8)) : 1;
      const chip = y > 0.085 && Math.cos(a - 0.9) > 0.8 ? 0.72 + r() * 0.03 : 1;
      return [x * f * chip, y, z * f * chip];
    }).of('plaster', 'white') };
  },
  concrete: () => ({ colour: 'concrete', thing: turned([[0, 0.002], [0.02, 0.001], [0.044, 0.02], [0.05, 0.045], [0.038, 0.075], [0.02, 0.094], [0.013, 0.105], [0.009, 0.103], [0, 0.098]], { round: 0.02, segments: 35 })
    .bend(([x, y, z]) => {
      const a = Math.atan2(x, z);
      const k = 1 + 0.05 * Math.cos(a * 5) * Math.min(1, y * 14) + 0.04 * Math.sin(a + 1);
      return [x * k + y * 0.05, y, z * k];
    }).of('concrete', 'concrete') }),
  tile: () => {
    const one = () => block(0.1, 0.1, 0.009, { round: 0.0028, worn: 0.4, bow: 0.002, cells: 0.02 });
    return { colour: 'tile_blue', thing: all(
      one().of('tile', 'tile_blue').at(-0.006, 0.051, 0.0, -13, 8, 0), one().of('tile', 'white').at(0.012, 0.047, -0.022, -17, -4, 4),
      turned([[0, 0.003], [0.02, 0.002], [0.024, 0.004], [0.041, 0.012], [0.042, 0.0135], [0.024, 0.0075], [0, 0.006]], { round: 0.002 }).at(0.026, 0, 0.044).of('tile', 'cream'),
    ) };
  },
  sponge: () => {
    const r = dice(11);
    const puff = (x: number, y: number, z: number, s: number) => ball(s, 18).bend((p) => {
      const w = wobble(p[0] * 150 + x * 90, p[1] * 150, p[2] * 150 + z * 70);
      return [p[0] * (1 + w[0] * 0.14), p[1] * (0.88 + w[1] * 0.12), p[2] * (1 + w[2] * 0.14)];
    }).at(x, y, z, 0, r() * 360);
    return { colour: 'green', thing: all(
      all(puff(0, 0.092, 0, 0.027), puff(-0.026, 0.07, 0.008, 0.025), puff(0.027, 0.073, -0.004, 0.024), puff(0.006, 0.066, 0.022, 0.022), puff(-0.004, 0.07, -0.024, 0.022)).of('sponge', 'green'),
      tube([[0.002, 0.004, 0], [0, 0.03, 0.002], [0.003, 0.062, 0]], (t) => 0.0075 - 0.003 * t, { segments: 10 }).of('wood', 'walnut'),
      turned([[0, 0], [0.026, 0], [0.022, 0.006], [0, 0.009]], { round: 0.003 }).of('sponge', 'olive'),
    ) };
  },
  resin: () => ({ colour: 'oil_old', thing: patch(14, 40, (v, u) => {
    const a = u * Math.PI * 2;
    const edge = 0.047 * (1 + 0.16 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 + 2) + 0.05 * Math.sin(a * 7));
    const r = edge * Math.sin((1 - v) * Math.PI * 0.5);
    const hump = 0.05 * Math.exp(-(((r - 0) / 0.016) ** 2));
    return [Math.sin(a) * r, 0.013 * Math.cos((1 - v) * Math.PI * 0.5) ** 0.6 + hump, Math.cos(a) * r];
  }).of('resin', 'oil_old') }),
  lens: () => ({ colour: 'cream', thing: all(
    patch(8, 40, (v, u) => {
      const a = u * Math.PI * 2;
      const r = 0.05 * Math.cos(v * Math.PI * 0.5);
      return [Math.sin(a) * r, Math.cos(a) * -r, 0.018 * Math.sin(v * Math.PI * 0.5)];
    }).at(0, 0.058, 0.006).of('lens', 'chalk', 0.3),
    turned([[0.049, -0.004], [0.058, -0.006], [0.0585, 0.004], [0.052, 0.011], [0.049, 0.008]], { round: 0.003, segments: 40 }).at(0, 0, 0, 90).at(0, 0.058, 0.004).of('chrome', 'chrome'),
    turned([[0, 0], [0.03, 0.004], [0.052, 0.03], [0.055, 0.036]], { round: 0.006, segments: 29 }).at(0, 0, 0, 90).at(0, 0.058, -0.03).of('paint', 'charcoal'),
  ) }),
  rope: () => {
    const loops = Array.from({ length: 40 }, (_, i): P3 => {
      const a = (i / 8) * Math.PI * 2;
      const layer = i / 8;
      return [Math.sin(a) * (0.046 - layer * 0.0022), 0.009 + layer * 0.0125, Math.cos(a) * (0.046 - layer * 0.0022)];
    });
    return { colour: 'pine', thing: tube([...loops, [0.03, 0.072, 0.05], [0.052, 0.03, 0.068], [0.066, 0.008, 0.066]], 0.0072, { segments: 9, steps: 2 }).of('rope', 'pine') };
  },
  asphalt: () => ({ colour: 'asphalt', thing: block(0.118, 0.055, 0.082, { round: 0.009, bow: 0, cells: 0.012 }).bend(([x, y, z]) => {
    const w = wobble(x * 60, y * 60, z * 60);
    const side = y < 0.02 ? 1 : 0.2;
    return [x + w[0] * 0.0025 * side, y + w[1] * 0.0006, z + w[2] * 0.0025 * side];
  }).at(0, 0.029, 0, 5, 20, -3).of('asphalt', 'asphalt').add(block(0.112, 0.003, 0.014, { round: 0.001, bow: 0, cells: 0.02 }).at(0, 0.0575, 0.012, 5, 20, -3).of('paint', 'chalk').wear((_p, _n, m) => { m[1] = 0.35; })) }),
  foil: () => {
    const r = dice(21);
    const lumps = Array.from({ length: 26 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()] as const);
    return { colour: 'chrome', thing: ball(0.046, 32).bend(([x, y, z]) => {
      const l = Math.hypot(x, y, z);
      let d = 0;
      for (const [a, b, c, s] of lumps) d = Math.max(d, ((x * a + y * b + z * c) / l / Math.hypot(a, b, c)) * (0.9 + s * 0.14));
      const k = 0.62 + 0.42 / Math.max(0.6, d) * 0.9;
      return [x * k, y * k * 0.92, z * k];
    }).at(0, 0.044, 0).of('foil', 'chrome') };
  },
  gasket: () => ({ colour: 'pine', thing: cut([[-0.062, -0.034], [-0.03, -0.044], [0.03, -0.044], [0.062, -0.034], [0.062, 0.03], [0.03, 0.044], [-0.03, 0.044], [-0.062, 0.034]], 0.0042, { round: 0.001, corner: 0.01, holes: [
    ring(0.021, 22).map(([x, y]) => [x - 0.024, y] as const), ring(0.021, 22).map(([x, y]) => [x + 0.024, y] as const),
    ...([[-0.053, 0.02], [0.053, 0.02], [-0.053, -0.024], [0.053, -0.024]] as const).map(([a, b]) => ring(0.0045, 8).map(([x, y]) => [x + a, y + b] as const)),
  ] }).at(0, 0.046, 0, -18, 10).of('gasket', 'pine') }),
  porcelain: () => ({ colour: 'white', thing: all(
    turned([[0.013, 0.036], [0.017, 0.04], [0.0165, 0.056], [0.013, 0.059], [0.0155, 0.0635], [0.0125, 0.068], [0.015, 0.0725], [0.012, 0.077], [0.0142, 0.0815], [0.0095, 0.088], [0.008, 0.108], [0, 0.109]], { round: 0.0022 }).of('porcelain', 'white'),
    turned([[0.004, 0.106], [0.0072, 0.108], [0.0072, 0.115], [0.0045, 0.118], [0, 0.118]], { round: 0.0016 }).of('steel', 'steel'),
    cut(ring(0.0245, 6), 0.015, { round: 0.002, worn: 0.6 }).at(0, 0, 0, -90).at(0, 0.03, 0).of('steel', 'steel'),
    turned([[0, 0], [0.0125, 0], ...Array.from({ length: 8 }, (_, i) => [[0.0128, 0.001 + i * 0.0026], [0.0145, 0.0023 + i * 0.0026]] as const).flat(), [0.0165, 0.0225]], { round: 0.0004 }).of('steel', 'steel'),
  ) }),
  glow: () => ({ colour: 'glow_warm', thing: all(
    turned([[0.0125, 0.038], [0.016, 0.048], [0.03, 0.066], [0.034, 0.083], [0.029, 0.1], [0.016, 0.112], [0, 0.115]], { round: 0.012, segments: 29 }).of('glow', 'glow_warm', 0, 1),
    turned([[0, 0], [0.007, 0.001], [0.0125, 0.006], [0.0142, 0.0095], [0.0125, 0.013], [0.0142, 0.0165], [0.0125, 0.02], [0.0142, 0.0235], [0.0125, 0.027], [0.0145, 0.031], [0.0145, 0.039]], { round: 0.0012 }).of('brass', 'brass'),
  ) }),
};

export function samples(): Sample[] {
  return CRAFT_NAMES.map((name) => {
    const { colour, thing } = THINGS[name]();
    const shape = ball(0.054, 30).of(name, colour, 0, name === 'glow' ? 1 : 0);
    // A wear mark on every ball, so it shows what lies under the surface.
    shape.wear((p, _n, m) => {
      const spot = Math.max(0, 1 - Math.hypot(p[0] + 0.026, p[1] - 0.034, p[2] + 0.034) / 0.026);
      m[1] = spot * 0.9;
    });
    return { name, colour, ball: shape.at(0, 0.054, 0), thing };
  });
}
