import { arc, away, curve, ell, flipX, pathOf, PicAtlas, poly, rrect, toned, type Painter, type Pic, type Pts } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';

/**
 * The pictures of the bus. Units are design units. The cab's origin is where its floor meets the belly: x runs forward,
 * y = 0 is the floor of the bus, the chassis ends at CHASSIS.
 */
export const CHASSIS = 66;
/** Line weights: outlines, details, fine. */
export const LINE = 8.5;
const MID = 5.5;
const FINE = 3.4;
export const DARK = mix(TURQUOISE, INK, 0.62);
const GLASS = mix(TURQUOISE, PAPER, 0.62);
const DEEP_RED = mix(TOMATO, INK, 0.42);
const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.2);

/** Places on the cab that move or matter, in its own units. */
export const CAB = {
  eyeNear: { x: 262, y: -122, rx: 47, ry: 52 },
  eyeFar: { x: 361, y: -126, rx: 41, ry: 48 },
  nose: { x: 316, y: -74 },
  mouth: { x: 316, y: -28 },
  bumper: { x: 316, y: 24, half: 118 },
  plate: { x: 316, y: 40 },
  wheel: { x: 112, y: CHASSIS },
  driver: { x: 100, y: -276 },
  steering: { x: 192, y: -226 },
  mirror: { x: 226, y: -318 },
  whistle: { x: 16, y: -380 },
  sign: { x: 122, y: -388 },
} as const;

export const WHEEL_R = 50;

export type BusPic =
  | 'cab' | 'torn' | 'visor' | 'mirror' | 'sign' | 'whistle' | 'puff' | 'wheel' | 'spring' | 'plate' | 'fringe' | 'charm' | 'rack' | 'exhaust'
  | 'window' | 'handle' | 'bench' | 'steering' | 'seat' | 'motto' | 'patch0' | 'patch1' | 'patch2' | 'shard' | 'spark' | `g${string}`;

export const GLYPHS = '0123456789,.-ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ';
export const GLYPH_SIZE = 40;

export interface BusArt {
  canvas: HTMLCanvasElement;
  pics: Record<BusPic, Pic>;
  /** Width of each glyph on the plate. */
  advance: Map<string, number>;
  mottoWidth: number;
}

/** Paint everything. The two Tabela fonts must be loaded. */
export function paintBus(motto: string): BusArt {
  const at = new PicAtlas<BusPic>();
  cab(at);
  bits(at);
  inside(at);
  // The motto along the skirt, between two little scrolls, as a sign painter would set it.
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = '400 46px "Tabela Display"';
  const w = probe.measureText(motto).width;
  const half = w / 2 + 74;
  at.add('motto', [-half, -30, half, 30], (p) => {
    p.text(motto, 0, 16.5, 46, SUNFLOWER, { shadow: 3.4, outline: 2.6, slip: 0.35 });
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 16);
      const f = (pts: Pts): number[] => pts.map((v, i) => (i % 2 ? v : x + v * s));
      p.line(f([4, 2, 18, -12, 32, -4, 26, 8, 16, 2, 24, -4]), MID, { color: PAPER, ends: [0.3, 0.6] });
      p.line(f([10, 8, 30, 17, 48, 4, 52, -8]), MID, { color: PAPER, ends: [0.4, 0.3] });
      p.blot(f(ell(46, -12, 4.5)), SUNFLOWER);
    }
  });
  probe.font = `400 ${GLYPH_SIZE}px "Tabela Display"`;
  const advance = new Map<string, number>();
  for (const c of GLYPHS) {
    const a = probe.measureText(c).width;
    advance.set(c, a);
    at.add(`g${c}`, [-3, -42, a + 3, 14], (p) => void p.text(c, 0, 0, GLYPH_SIZE, INK, { align: 'left' }));
  }
  const canvas = at.print(2048, 1.7);
  return { canvas, pics: at.pics, advance, mottoWidth: half * 2 };
}

const hole = (p: Painter, shape: Pts): void => {
  p.g.save();
  p.g.globalCompositeOperation = 'destination-out';
  p.g.fill(pathOf(shape));
  p.g.restore();
};
/** Paint `draw` only inside a shape. */
const inside_ = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};

function cab(at: PicAtlas<BusPic>): void {
  const box = [-30, -420, 446, 84] as const;
  const arch = arc(CAB.wheel.x, CHASSIS + 4, 66, 64, Math.PI * 2, Math.PI, 9);
  const nose = [214, -206, 246, -222, 316, -230, 380, -216, 412, -168, 420, -96, 418, -24, 408, 34, 384, CHASSIS, 384, CHASSIS];
  const body = [
    -16, CHASSIS, -16, CHASSIS, -16, -330, -10, -364, 16, -382, 90, -389, 168, -384, 204, -364, 232, -308, 258, -240, 258, -240, 276, -226,
    ...nose.slice(4), 200, CHASSIS, CAB.wheel.x + 66, CHASSIS + 4, CAB.wheel.x + 66, CHASSIS + 4, ...arch, CAB.wheel.x - 66, CHASSIS + 4,
  ];
  const window_ = [18, -334, 34, -350, 100, -354, 162, -350, 180, -340, 200, -296, 222, -232, 222, -232, 212, -222, 120, -220, 30, -220, 18, -232];

  at.add('cab', box, (p) => {
    // Shell.
    p.fill(body, TOMATO);
    p.tone(body, toned(TOMATO), (x, y) => Math.max(0, (y + 60) / 190) * 0.6 + Math.max(0, (x - 330) / 160) * 0.5);
    // Painted belt.
    inside_(p, body, () => {
      p.fill([-30, -204, -30, -204, 120, -206, 244, -200, 226, -176, 226, -176, 110, -180, -30, -178, -30, -178], PAPER, { under: null, slip: 0.6 });
      p.line([-30, -168, 110, -170, 222, -166], FINE, { color: SUNFLOWER, ends: [1, 1] });
      // Shine on the roof.
      p.line([20, -370, 90, -377, 150, -373], MID, { color: mix(TOMATO, PAPER, 0.75), ends: [0.3, 0.3] });
    });
    // The snout is a lighter mask, so that the face reads from far away.
    const mask = [204, -150, 212, -190, 240, -212, 316, -222, 380, -208, 407, -166, 414, -96, 412, -26, 402, 30, 380, 60, 300, 62, 226, 62, 206, 30, 200, -60];
    p.fill(mask, SUNFLOWER);
    p.tone(mask, toned(SUNFLOWER), (x, y) => 0.7 * Math.max(0, (y + 40) / 110) + 0.5 * Math.max(0, (x - 370) / 50));
    p.line(mask, MID, { closed: true });
    // Dimples beside the mouth and a crease over the eyes.
    p.line([222, -34, 214, -18, 220, -2], FINE, { ends: [0.2, 0.2] }).line([402, -40, 408, -22, 402, -6], FINE, { ends: [0.2, 0.2] });
    // Side window: a hole; the driver sits behind it.
    p.line(window_, 17, { closed: true, press: 0, uneven: 0.05 }).line(window_, 9, { closed: true, press: 0, uneven: 0.05, color: PAPER });
    hole(p, window_);
    p.line(window_, 4, { closed: true, press: 0 });
    // Windscreen, seen at a slant.
    const screen = [212, -350, 212, -350, 226, -344, 264, -258, 282, -230, 282, -230, 258, -232, 238, -270];
    p.solid(screen, GLASS, MID, { shade: 0.4 }).line([232, -318, 252, -272], FINE, { color: PAPER, ends: [0.4, 0.3] });
    // Door: its line, handle, a hinge.
    p.line([8, -206, 6, -60, 8, 44], FINE, { ends: [0.8, 0.5] }).line([198, -176, 192, -90, 186, 2], FINE, { ends: [0.8, 0.5] });
    const grip = rrect(26, -150, 46, 15, 6);
    p.solid(grip, PAPER, 4, { shade: 0.4, slip: 0.5 });
    // A painted tulip on the door: every bus has its flower.
    const leaf = [104, -52, 78, -66, 66, -96, 66, -96, 94, -86, 106, -62];
    for (const s of [leaf, flipX(leaf, 108)]) p.fill(s, mix(TURQUOISE, PAPER, 0.15), { under: null }).line(s, FINE, { closed: true });
    p.line([108, -40, 107, -100], MID, { ends: [0.6, 0.8] });
    const tulip = [108, -96, 88, -108, 84, -138, 96, -126, 108, -146, 120, -126, 132, -138, 128, -108];
    p.fill(tulip, PAPER, { under: null, slip: 0.7 }).line(tulip, MID, { closed: true });
    // Wheel arch, the outline over everything, rivets along the sill.
    const lip = arc(CAB.wheel.x, CHASSIS + 4, 72, 70, Math.PI * 2, Math.PI, 11);
    p.line(body, LINE, { closed: true, press: 0.3 });
    p.line(lip, MID, { ends: [0.7, 0.7] });
    for (const x of [0, 26, 194]) p.fill(ell(x, 48, 4.4), PAPER, { slip: 0 }).line(ell(x, 48, 4.4), 2.4, { closed: true });
    p.flecks(-20, -390, 440, 470, 0.8);
  }, 1.05);

  // After the burst: the roof is gone, the edge is torn sheet metal, the face is still there.
  const rip = [-16, -128, -16, -128, 2, -172, 2, -172, 14, -136, 14, -136, 38, -190, 38, -190, 52, -150, 52, -150, 84, -176, 84, -176, 98, -138, 98, -138, 130, -196, 130, -196, 146, -150, 146, -150, 176, -210, 176, -210, 190, -164, 190, -164, 214, -206];
  const torn = [-16, CHASSIS, -16, CHASSIS, ...rip, ...nose.slice(2), 200, CHASSIS, CAB.wheel.x + 66, CHASSIS + 4, CAB.wheel.x + 66, CHASSIS + 4, ...arch, CAB.wheel.x - 66, CHASSIS + 4];
  at.add('torn', [-30, -250, 446, 84], (p) => {
    p.fill(torn, TOMATO).tone(torn, toned(TOMATO), (x, y) => Math.max(0, (y + 60) / 190) * 0.6 + Math.max(0, (x - 330) / 160) * 0.5);
    // Bare metal along the tear.
    const edge = curve([...rip, 214, -206], false, 4);
    p.line(edge, 11, { color: PAPER, ends: [1, 1] });
    const mask = [204, -150, 212, -190, 240, -212, 316, -222, 380, -208, 407, -166, 414, -96, 412, -26, 402, 30, 380, 60, 300, 62, 226, 62, 206, 30, 200, -60];
    p.fill(mask, SUNFLOWER).tone(mask, toned(SUNFLOWER), (x, y) => 0.7 * Math.max(0, (y + 40) / 110) + 0.5 * Math.max(0, (x - 370) / 50)).line(mask, MID, { closed: true });
    p.line([222, -34, 214, -18, 220, -2], FINE, { ends: [0.2, 0.2] }).line([402, -40, 408, -22, 402, -6], FINE, { ends: [0.2, 0.2] });
    p.line([8, -120, 6, -60, 8, 44], FINE, { ends: [0.8, 0.5] }).line([190, -150, 192, -90, 186, 2], FINE, { ends: [0.8, 0.5] });
    p.solid(rrect(26, -106, 46, 15, 6), PAPER, 4, { shade: 0.4, slip: 0.5 });
    p.line(torn, LINE, { closed: true, press: 0.3 }).line(arc(CAB.wheel.x, CHASSIS + 4, 72, 70, Math.PI * 2, Math.PI, 11), MID, { ends: [0.7, 0.7] });
    p.line([60, -60, 90, -40, 84, -20, 120, 0], FINE, { ends: [0.4, 0.2] }).line([230, -186, 250, -170, 244, -158], FINE, { ends: [0.4, 0.2] });
    p.flecks(-20, -250, 440, 330, 0.8);
  });
}

function bits(at: PicAtlas<BusPic>): void {
  // Brow over a headlight: a tin visor. Origin in the middle of the eye it belongs to, eye radius 50.
  at.add('visor', [-74, -84, 74, 6], (p) => {
    const s = [-62, -14, -66, -36, -44, -62, 0, -74, 44, -62, 66, -36, 62, -14, 46, -34, 0, -48, -46, -34];
    p.solid(s, TOMATO, 7, { shade: 0.5 }).line([-42, -48, -10, -61, 20, -60], FINE, { color: PAPER, ends: [0.3, 0.3] });
  });
  // A mirror like an ear. Origin at its foot.
  at.add('mirror', [-16, -70, 78, 16], (p) => {
    p.line([0, 4, 20, -14, 36, -16], 10, { ends: [1, 1] }).line([0, 4, 20, -14, 36, -16], 4, { ends: [1, 1], color: PAPER });
    const s = [34, -44, 42, -58, 56, -58, 66, -44, 66, -6, 56, 6, 42, 6, 34, -6];
    p.solid(s, TOMATO, 6.5, { shade: 0.5 }).solid([43, -42, 50, -49, 58, -41, 58, -10, 50, -3, 43, -10], GLASS, 3.4, { shade: 0.3, slip: 0.4 });
  });
  at.add('sign', [-90, -64, 90, 8], (p) => {
    p.line([-40, 2, -40, -10], 9, { ends: [1, 1] }).line([40, 2, 40, -10], 9, { ends: [1, 1] });
    // Room below the line for the cedilla.
    p.solid(rrect(-80, -57, 160, 53, 12), PAPER, 7, { shade: 0.22 }).text('DOLMUŞ', 0, -23, 28, TOMATO, { slip: 0.25 });
  });
  // The kettle whistle on the cab's roof.
  at.add('whistle', [-28, -62, 34, 8], (p) => {
    const b = [-16, 4, -17, -20, -12, -30, 0, -34, 12, -30, 17, -20, 16, 4];
    p.solid(b, SUNFLOWER, 6, { shade: 0.6 }).solid(rrect(-7, -54, 14, 22, 4), SUNFLOWER, 5, { shade: 0.6 });
    p.blot([-14, -14, 14, -14, 12, -7, -12, -7]).solid([6, -48, 6, -48, 28, -56, 28, -56, 28, -44, 28, -44, 6, -41, 6, -41], PAPER, 4, { shade: 0, slip: 0.4 });
  });
  at.add('puff', [-50, -44, 54, 44], (p) => {
    const s = [-40, 6, -40, -14, -22, -20, -14, -34, 8, -34, 18, -22, 34, -22, 44, -6, 36, 10, 40, 24, 22, 32, 8, 26, -6, 36, -24, 30, -28, 18];
    p.solid(s, PAPER, 6, { shade: 0.45 }).line([-14, -14, 0, -20, 12, -12], FINE, { ends: [0.4, 0.2] }).line([10, 10, 20, 6, 26, 12], FINE, { ends: [0.4, 0.2] });
  });
  at.add('wheel', [-60, -60, 60, 60], (p) => {
    p.g.scale(WHEEL_R / 43, WHEEL_R / 43);
    p.fill(ell(0, 0, 45), mix(INK, PINK, 0.16), { slip: 0 }).line(ell(0, 0, 44), 6, { closed: true, press: 0 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line([Math.cos(a) * 36, Math.sin(a) * 36, Math.cos(a) * 45, Math.sin(a) * 45], 3, { color: INK, ends: [1, 1] });
    }
    p.solid(ell(0, 0, 25), PAPER, 5, { shade: 0.45, slip: 0.7 });
    const star: number[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      star.push(...[0, 1].flatMap(() => [Math.sin(a) * (i % 2 ? 8 : 18), -Math.cos(a) * (i % 2 ? 8 : 18)]));
    }
    p.fill(star, TOMATO, { under: null, slip: 0.4 }).solid(ell(0, 0, 5), SUNFLOWER, 3, { shade: 0, slip: 0 });
  });
  // One unit high spring from y = 0 to 40: stretched to fit.
  at.add('spring', [-34, -6, 34, 46], (p) => {
    const z = [-22, 2, 22, 7, -22, 14, 22, 20, -22, 27, 22, 33, -22, 39];
    p.line(z, 11, { ends: [1, 1], uneven: 0.05 }).line(z, 4.6, { ends: [1, 1], uneven: 0.05, color: PAPER });
  });
  // The chin. Origin at the two bolts it hangs from.
  at.add('plate', [-86, -10, 86, 58], (p) => {
    const s = rrect(-76, 0, 152, 48, 9);
    p.fill(s, PAPER);
    inside_(p, s, () => void p.fill(poly(-80, -4, -56, -4, -56, 56, -80, 56), TURQUOISE, { under: null, slip: 0.5 }));
    p.line(s, 7, { closed: true }).blot(ell(-40, 7.5, 2.6)).blot(ell(56, 7.5, 2.6));
    // An amulet eye where other plates have a country.
    p.fill(ell(-66, 25, 7), PAPER, { slip: 0 }).blot(ell(-66, 25, 3.2));
  });
  // Bobble fringe, 120 long, hanging from y = 0. Laid along the roof as often as it fits.
  at.add('fringe', [0, -5, 120, 40], (p) => {
    const colors = [SUNFLOWER, PINK, PAPER, SUNFLOWER, PINK, PAPER];
    for (let i = 0; i < 6; i++) {
      const x = 10 + i * 20;
      p.line([x, 8, x, 20], 3.4, { ends: [1, 1] });
      p.fill(ell(x, 26, 7.6), colors[i]!, { slip: 0.3 }).tone(ell(x, 26, 7.6), toned(colors[i]!), () => 0.25, { pitch: 5 }).line(ell(x, 26, 8), 3.8, { closed: true });
    }
    const trim: number[] = [-2, -4, -2, -4, 122, -4, 122, -4, 122, 6, 122, 6];
    for (let i = 5; i >= 0; i--) trim.push(10 + i * 20, 14, i * 20, 6, i * 20, 6);
    trim.splice(-4, 4, -2, 6, -2, 6);
    p.fill(trim, TURQUOISE, { under: null, slip: 0 });
    const wave: number[] = [];
    for (let i = 0; i < 6; i++) wave.push(i * 20, 6, i * 20, 6, 10 + i * 20, 14);
    wave.push(120, 6, 120, 6);
    p.line(wave, 4.4, { ends: [1, 1], uneven: 0.05 });
  });
  // The evil eye on its string, with a tassel. Hangs from the origin.
  at.add('charm', [-26, -4, 28, 128], (p) => {
    p.line([0, 0, 1, 22, 0, 36], 4, { ends: [1, 1] });
    p.solid(ell(0, 22, 5), SUNFLOWER, 3, { shade: 0, slip: 0.3 });
    p.solid(ell(0, 54, 20, 21), TURQUOISE, 5.5, { shade: 0.5 }).fill(ell(0, 53, 12), PAPER, { slip: 0.3, under: null }).fill(ell(0, 53, 7.4), mix(TURQUOISE, PAPER, 0.35), { slip: 0, under: null }).blot(ell(0, 53, 3.8));
    p.solid(ell(0, 80, 5.5), TOMATO, 3, { shade: 0, slip: 0.3 });
    const t = [-6, 86, 6, 86, 11, 118, 11, 118, 5, 114, 5, 114, 1, 121, 1, 121, -4, 114, -4, 114, -10, 118, -10, 118];
    p.solid(t, TOMATO, 4, { shade: 0.4, slip: 0.4 }).line([0, 92, 0, 110], 2.4).line([-4, 92, -6, 110], 2.4);
  });
  // Everything that did not fit inside. Stands on y = 0, 430 wide.
  at.add('rack', [-226, -112, 226, 12], (p) => {
    // Carpet, seen from its end.
    const roll = [-204, -44, -196, -62, -60, -66, -52, -44, -60, -20, -196, -18];
    p.solid(roll, PINK, 6, { shade: 0.5 });
    for (const x of [-168, -140, -112, -84]) p.line([x, -62, x + 5, -42, x, -20], 6, { color: TOMATO, ends: [1, 1] });
    p.line(roll, 6, { closed: true }).solid(ell(-62, -43, 13, 23), PAPER, 5.5, { shade: 0.3 }).line([-62, -55, -55, -44, -62, -33, -68, -43, -62, -48], 3.4);
    for (let i = 0; i < 4; i++) p.line([-204, -52 + i * 10, -216, -52 + i * 10], 3.4, { ends: [1, 0.6] });
    // Suitcase with a strap.
    const suit = rrect(-34, -82, 128, 70, 13);
    p.line([10, -82, 14, -97, 46, -97, 50, -82], 7, { ends: [1, 1] });
    p.solid(suit, TURQUOISE, 7, { shade: 0.6 }).fill(poly(-10, -80, 6, -80, 6, -14, -10, -14), SUNFLOWER, { slip: 0.4 }).fill(poly(54, -80, 70, -80, 70, -14, 54, -14), SUNFLOWER, { slip: 0.4 });
    for (const x of [-10, 6, 54, 70]) p.line([x, -80, x, -14], 3.4, { ends: [1, 1] });
    p.solid(rrect(20, -62, 22, 16, 3), PAPER, 3, { shade: 0, slip: 0.4 });
    p.line(suit, 7, { closed: true });
    // A watermelon, of course.
    const melon = ell(148, -47, 42, 35);
    p.solid(melon, mix(TURQUOISE, INK, 0.28), 7, { shade: 0.5 });
    inside_(p, melon, () => { for (const k of [-0.75, -0.28, 0.28, 0.75]) p.line([148 + k * 14, -84, 148 + k * 52, -60, 148 + k * 52, -34, 148 + k * 14, -10], 6, { color: mix(TURQUOISE, PAPER, 0.55), ends: [0.6, 0.6], uneven: 0.5 }); });
    p.line(melon, 7, { closed: true }).line([148, -82, 146, -92, 154, -98], 4.4, { ends: [1, 0.4] });
    // Rails and rope.
    for (const x of [-208, -104, 0, 104, 206]) p.line([x, 8, x, -30], 9, { ends: [1, 1] }).line([x, 8, x, -30], 3.6, { ends: [1, 1], color: PAPER });
    p.line([-216, -12, 0, -14, 216, -12], 11, { ends: [1, 1] }).line([-216, -12, 0, -14, 216, -12], 4.6, { ends: [1, 1], color: PAPER });
    p.line([-216, -30, 0, -32, 216, -30], 9, { ends: [1, 1] }).line([-216, -30, 0, -32, 216, -30], 3.4, { ends: [1, 1], color: PAPER });
  });
  at.add('exhaust', [-66, -20, 34, 26], (p) => {
    const s = [26, -14, 0, -12, -20, 0, -56, 2];
    p.line(s, 20, { ends: [1, 1], uneven: 0.05 }).line(s, 9, { ends: [1, 1], uneven: 0.05, color: mix(PAPER, INK, 0.2) }).blot(ell(-57, 2, 4.5, 8));
  });
  // Patches of cloth and rubber, stitched on. 86 square.
  const patch = (name: BusPic, color: number, s: Pts, more: (p: Painter) => void): void =>
    at.add(name, [-56, -54, 58, 56], (p) => {
      p.solid(s, color, 6, { shade: 0.35 });
      inside_(p, s, () => more(p));
      p.line(s, 6, { closed: true });
      const c = curve(s, true, 3);
      for (let i = 0; i < c.length; i += 8) {
        const x = c[i]!;
        const y = c[i + 1]!;
        p.line([x * 0.8, y * 0.8, x * 1.13, y * 1.13], 3.6, { ends: [1, 0.8] });
      }
    });
  patch('patch0', TURQUOISE, [-38, -34, -38, -34, 34, -38, 34, -38, 38, 32, 38, 32, -32, 36, -32, 36], (p) => { for (const [x, y] of [[-18, -16], [14, -20], [-2, 4], [22, 10], [-20, 18]] as const) p.blot(ell(x, y, 6.5), PAPER); });
  patch('patch1', PINK, [-34, -38, -34, -38, 38, -30, 38, -30, 32, 36, 32, 36, -38, 32, -38, 32], (p) => {
    for (const d of [-24, 0, 24]) p.line([d, -44, d, 44], 6.5, { color: TOMATO, ends: [1, 1] }).line([-44, d, 44, d], 3.4, { color: PAPER, ends: [1, 1] });
  });
  patch('patch2', PAPER, ell(0, 0, 38, 36), (p) => { p.line([-22, 0, 22, 0], 7, { color: TOMATO, ends: [1, 1] }).line([0, -22, 0, 22], 7, { color: TOMATO, ends: [1, 1] }); });
  // A torn end of sheet metal. Points to -x, 60 high (y from -30 to 30), joins at x = 0.
  at.add('shard', [-62, -46, 10, 46], (p) => {
    const s = poly(6, -34, -26, -40, -14, -22, -52, -12, -22, -2, -40, 12, -16, 16, -30, 38, 6, 34);
    p.fill(s, TOMATO).tone(s, toned(TOMATO), away(s, 0.6)).line([-26, -40, -14, -22, -52, -12, -22, -2, -40, 12, -16, 16, -30, 38], 7, { color: PAPER, ends: [1, 1] });
    p.line(s.slice(2, -2), LINE, { ends: [1, 1] });
  });
  at.add('spark', [-40, -40, 40, 40], (p) => {
    const s: number[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = i % 2 ? 13 : 28 + 6 * Math.sin(i * 3);
      s.push(...[0, 1].flatMap(() => [Math.cos(a) * r, Math.sin(a) * r]));
    }
    p.solid(s, SUNFLOWER, 4.5, { shade: 0 });
  });
}

function inside(at: PicAtlas<BusPic>): void {
  // A window on the far side, with a curtain. Origin in its middle.
  at.add('window', [-72, -62, 72, 66], (p) => {
    const s = rrect(-60, -50, 120, 96, 22);
    p.fill(s, mix(SUNFLOWER, PAPER, 0.35), { slip: 0 });
    inside_(p, s, () => {
      p.fill([-70, 60, -70, 20, -40, 12, -20, 24, 10, 8, 40, 20, 70, 10, 70, 60], mix(TURQUOISE, PAPER, 0.35), { under: null });
      for (const k of [1, -1]) {
        const c = [-66, -60, -18, -60, -22, -20, -46, 6, -66, 10].map((v, i) => (i % 2 ? v : v * k));
        p.fill(c, PINK, { under: null }).line(c, FINE, { closed: true });
        for (const x of [-48, -34]) p.line([x * k, -52, (x - 6) * k, -10], 2.8, { ends: [0.5, 0.2] });
      }
    });
    p.line(s, 13, { closed: true, press: 0 }).line(s, 5.5, { closed: true, press: 0, color: mix(PAPER, TURQUOISE, 0.4) });
  }, 0.7);
  at.add('handle', [-18, -4, 18, 62], (p) => {
    p.line([0, 0, 0, 28], 9, { ends: [1, 1] }).line([0, 0, 0, 28], 3.6, { ends: [1, 1], color: PAPER });
    const t = [0, 26, 0, 26, 12, 48, 10, 54, -10, 54, -12, 48];
    p.line(t, 9.5, { closed: true, press: 0 }).line(t, 4, { closed: true, press: 0, color: SUNFLOWER });
  }, 0.8);
  at.add('bench', [-76, -92, 76, 8], (p) => {
    p.line([-48, 4, -48, -24], 9, { ends: [1, 1] }).line([48, 4, 48, -24], 9, { ends: [1, 1] });
    p.solid([-60, -84, -44, -88, -36, -80, -30, -40, 52, -38, 62, -30, 58, -18, -42, -16, -56, -24], DEEP_RED, 6.5, { shade: 0.5 });
    p.line([-46, -76, -40, -34], FINE, { color: PINK, ends: [0.4, 0.4] }).line([-26, -30, 44, -29], FINE, { color: PINK, ends: [0.4, 0.4] });
  }, 0.7);
  at.add('steering', [-44, -50, 44, 50], (p) => {
    const o = ell(0, 0, 33, 40, 0.25);
    p.line(o, 15, { closed: true, press: 0 }).line(o, 6, { closed: true, press: 0, color: WOOD });
    p.line([-26, -8, 0, 2, 26, 4], 11, { ends: [1, 1] }).line([-26, -8, 0, 2, 26, 4], 4, { ends: [1, 1], color: PAPER });
    p.solid(ell(0, 1, 10, 12), TOMATO, 5, { shade: 0.3, slip: 0.4 });
  });
  at.add('seat', [-60, -130, 60, 10], (p) => {
    p.solid([-46, 0, -52, -100, -38, -122, -12, -122, 0, -100, 4, -34, 44, -30, 50, 0], WOOD, 7, { shade: 0.5 });
    // Bead cover: no driver goes without.
    for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) p.solid(ell(-34 + i * 13 + j * 0.8, -106 + j * 14, 5), SUNFLOWER, 2.4, { shade: 0, slip: 0.2 });
  }, 0.7);
}
