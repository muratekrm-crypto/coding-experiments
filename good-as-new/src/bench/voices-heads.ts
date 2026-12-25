/** Twenty people cut out of coloured paper, so that a voice has a face to come out of. */
import type { VoiceId } from '../content/voices.ts';
import type { Moment, MouthShape } from '../audio/voice.ts';

type Pen = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];

interface Head {
  /** Half the width of the face, its height, and how much of it is jowl. */
  face: readonly [half: number, height: number, jowl: number];
  skin: string;
  nose: readonly [wide: number, long: number];
  brows: readonly [color: string, thick: number, slant: number];
  hair?: readonly [style: 'side' | 'bald' | 'bun' | 'set' | 'curls' | 'quiff' | 'slick' | 'swept', color: string];
  hat?: readonly [kind: 'cap' | 'beret' | 'wool' | 'scarf', color: string, second?: string];
  beard?: readonly [kind: 'thick' | 'thin' | 'white' | 'hint' | 'stubble' | 'full', color: string];
  glasses?: 'round' | 'thick' | 'up';
  coat: string;
  shirt: string;
  worn?: 'bow' | 'tie' | 'pearls' | 'chain' | 'pens' | 'shawl' | 'sequins' | 'fleece' | 'apron' | 'knit';
  lips?: string;
  pencil?: true;
  gap?: true;
  ears?: number;
  /** The card they are stuck on. */
  card: string;
}

const PALE = '#e3b795';
const WARM = '#d6a079';
const BROWN = '#bd8359';
const OLIVE = '#c99670';

const HEADS: Readonly<Record<VoiceId, Head>> = {
  sabri: { face: [0.29, 0.86, 0.1], skin: PALE, nose: [0.1, 0.24], brows: ['#efe9da', 0.05, 0.1], hat: ['cap', '#6a6c69'], beard: ['white', '#efe7d2'], glasses: 'round', coat: '#8b8d88', shirt: '#3c5a86', ears: 1.7, card: '#3f5f63' },
  melek: { face: [0.32, 0.68, 0.16], skin: PALE, nose: [0.075, 0.13], brows: ['#7b6a5a', 0.022, 0.12], hat: ['scarf', '#b8412f', '#e8c14a'], coat: '#d0812a', shirt: '#4f7d5a', worn: 'knit', lips: '#b5564c', card: '#456b58' },
  zeyno: { face: [0.27, 0.72, 0], skin: OLIVE, nose: [0.06, 0.15], brows: ['#2c221d', 0.03, 0.05], hair: ['bun', '#33251f'], coat: '#3d5c8f', shirt: '#d9cba7', pencil: true, gap: true, lips: '#a8584a', card: '#c08a2b' },
  cengiz: { face: [0.29, 0.78, 0.02], skin: WARM, nose: [0.07, 0.18], brows: ['#201c1c', 0.032, 0], hair: ['side', '#1f1c1e'], coat: '#efece2', shirt: '#7fa3b5', worn: 'pens', card: '#6c8b93' },
  seref: { face: [0.24, 0.84, 0], skin: OLIVE, nose: [0.075, 0.23], brows: ['#3a2c24', 0.028, 0.16], hair: ['slick', '#3c2f28'], beard: ['thin', '#33271f'], coat: '#efe8d6', shirt: '#8f3f36', worn: 'apron', card: '#7b3a34' },
  nurten: { face: [0.29, 0.74, 0.1], skin: PALE, nose: [0.07, 0.15], brows: ['#6d5b4c', 0.022, -0.05], hair: ['set', '#8d7a66'], glasses: 'round', coat: '#5d4a68', shirt: '#d8cdb4', worn: 'knit', lips: '#9d5a53', card: '#8a7a4e' },
  riza: { face: [0.38, 0.74, 0.28], skin: WARM, nose: [0.12, 0.17], brows: ['#4a382b', 0.04, 0.1], hair: ['bald', '#54412f'], beard: ['stubble', '#7b6353'], coat: '#8c5f37', shirt: '#c9b583', worn: 'fleece', card: '#51633b' },
  vahit: { face: [0.31, 0.78, 0.08], skin: WARM, nose: [0.1, 0.2], brows: ['#cfc8ba', 0.045, 0.06], hat: ['beret', '#2c3245'], beard: ['stubble', '#b8ad9b'], glasses: 'thick', coat: '#6b4429', shirt: '#7e8b94', card: '#a2673c' },
  hayri: { face: [0.27, 0.82, 0.02], skin: PALE, nose: [0.075, 0.2], brows: ['#d9d3c4', 0.03, 0.2], hair: ['bald', '#d8d2c2'], coat: '#7a4b3a', shirt: '#ede6d3', worn: 'bow', card: '#9fa36a' },
  fikret: { face: [0.33, 0.8, 0.12], skin: BROWN, nose: [0.11, 0.21], brows: ['#251c19', 0.052, -0.06], hair: ['slick', '#241d1c'], beard: ['stubble', '#5b4133'], glasses: 'up', coat: '#d3a22c', shirt: '#efe6cf', worn: 'chain', card: '#2f4a63' },
  bayram: { face: [0.4, 0.8, 0.32], skin: WARM, nose: [0.13, 0.17], brows: ['#2c211b', 0.055, 0.14], hair: ['side', '#2d231e'], beard: ['thick', '#2a1f1a'], coat: '#8b3b2d', shirt: '#dfd3ae', worn: 'knit', pencil: true, card: '#5c7a3a' },
  perihan: { face: [0.26, 0.76, 0.02], skin: PALE, nose: [0.055, 0.17], brows: ['#8b7f74', 0.018, 0.08], hair: ['set', '#cfc9c0'], coat: '#1f4a3c', shirt: '#e7dfcf', worn: 'pearls', lips: '#a63a3c', card: '#b7a58c' },
  rustu: { face: [0.27, 0.78, 0.04], skin: PALE, nose: [0.07, 0.19], brows: ['#54493f', 0.026, 0], hair: ['side', '#5b4e43'], beard: ['thin', '#5b4e43'], coat: '#777873', shirt: '#eee9da', worn: 'tie', card: '#8d8f86' },
  gulizar: { face: [0.29, 0.74, 0.04], skin: OLIVE, nose: [0.07, 0.16], brows: ['#3c2a22', 0.03, 0.1], hair: ['bun', '#4a3026'], coat: '#c7a35e', shirt: '#7d3b41', lips: '#a55048', card: '#a5483a' },
  anahit: { face: [0.25, 0.86, 0], skin: PALE, nose: [0.06, 0.23], brows: ['#a59d95', 0.02, 0.18], hair: ['swept', '#d6d4d0'], coat: '#3b3a4f', shirt: '#9a8db0', worn: 'shawl', lips: '#a45058', card: '#7990a6' },
  onur: { face: [0.25, 0.76, 0], skin: OLIVE, nose: [0.08, 0.19], brows: ['#2b211c', 0.034, 0.12], hair: ['curls', '#2d221d'], beard: ['hint', '#6d5344'], coat: '#2a2624', shirt: '#c3c0b3', ears: 1.25, card: '#b9674a' },
  adem: { face: [0.28, 0.76, 0.02], skin: BROWN, nose: [0.08, 0.18], brows: ['#2d211b', 0.036, 0.24], hat: ['wool', '#35706d', '#e2d4ae'], beard: ['stubble', '#6a4c3b'], coat: '#4d5a6b', shirt: '#b58a4a', card: '#5f8f8c' },
  nevzat: { face: [0.34, 0.76, 0.18], skin: WARM, nose: [0.1, 0.18], brows: ['#2a2320', 0.045, -0.14], hair: ['slick', '#292424'], coat: '#c69c63', shirt: '#2f3340', worn: 'tie', card: '#4b3a3a' },
  salih: { face: [0.31, 0.8, 0.06], skin: BROWN, nose: [0.1, 0.2], brows: ['#b7b1a4', 0.05, 0.08], hat: ['wool', '#2f4157'], beard: ['full', '#c4beb0'], coat: '#7a6a35', shirt: '#46586a', card: '#38505f' },
  zeki: { face: [0.31, 0.78, 0.12], skin: WARM, nose: [0.08, 0.17], brows: ['#7c3a22', 0.026, 0.22], hair: ['quiff', '#c4562b'], coat: '#5b2948', shirt: '#eadfc8', worn: 'sequins', lips: '#a94f4c', card: '#d08a96' },
  bride: { face: [0.29, 0.78, 0.04], skin: WARM, nose: [0.075, 0.2], brows: ['#2c1d18', 0.034, 0.02], hair: ['bun', '#3a241c'], coat: '#f4efe2', shirt: '#efe6d2', worn: 'pearls', gap: true, lips: '#c5402f', card: '#6f9aa0' },
  bride_father: { face: [0.31, 0.8, 0.12], skin: WARM, nose: [0.1, 0.23], brows: ['#b9b2a6', 0.044, 0.3], hair: ['bald', '#a9a196'], beard: ['thick', '#1f1a1a'], coat: '#6c8896', shirt: '#f1ede2', worn: 'tie', ears: 1.4, card: '#8a5a3f' },
};

/** One number in, the same small unevenness out: scissors, not a printer. */
const rough = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

export interface Pose extends Pick<Moment, 'open' | 'round' | 'shape' | 'stress' | 'loud' | 'pitch'> {
  /** Lids: 0 open, 1 shut. */
  blink: number;
  /** Where the eyes go, -1 to 1. */
  look: Point;
}

type Cut = (color: string, points: readonly Point[], depth?: number) => void;
type Oval = (color: string, x: number, y: number, rx: number, ry: number, depth?: number, turn?: number) => void;

/** Cuts and lays down paper. `size`: pixels of one unit, `small` ones have no shadows and don't tremble. */
function scissors(pen: Pen, size: number, seed: number, small: boolean): { cut: Cut; oval: Oval } {
  let piece = seed;
  const wobble = small ? 0 : 0.0032;
  const shade = (depth: number): void => {
    const by = depth * size * (pen.canvas.width / Math.max(1, pen.canvas.clientWidth));
    pen.shadowColor = `rgb(20 12 8 / ${small ? 0 : 0.42})`;
    pen.shadowBlur = by * 0.016;
    pen.shadowOffsetX = by * 0.006;
    pen.shadowOffsetY = by * 0.011;
  };
  /** A piece of paper with a soft outline through these points. */
  const cut: Cut = (color, points, depth = 1) => {
    piece++;
    const p = points.map(([x, y], i): Point => [x + wobble * rough(piece * 17 + i), y + wobble * rough(piece * 23 + i + 99)]);
    pen.beginPath();
    const n = p.length;
    const half = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    pen.moveTo(...half(p[n - 1]!, p[0]!));
    for (let i = 0; i < n; i++) pen.quadraticCurveTo(...p[i]!, ...half(p[i]!, p[(i + 1) % n]!));
    pen.closePath();
    shade(depth);
    pen.fillStyle = color;
    pen.fill();
    pen.shadowColor = 'transparent';
  };
  const oval: Oval = (color, x, y, rx, ry, depth = 0, turn = 0) => cut(color, Array.from({ length: 9 }, (_, i): Point => {
    const a = (i / 9) * 2 * Math.PI;
    const [u, v] = [Math.cos(a) * rx * 1.07, Math.sin(a) * ry * 1.07];
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  }), depth);
  return { cut, oval };
}

/** Only a mouth, `wide` pixels from corner to corner when it grins, around x, y. */
export function drawLips(pen: Pen, x: number, y: number, wide: number, pose: Pick<Pose, 'shape' | 'open' | 'round'>, take: number, small = false): void {
  const size = wide / 0.4;
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  const { cut, oval } = scissors(pen, size, take * 31, small);
  drawMouth(cut, oval, pose, 0, 0, 0.18, { lips: '#a8433a', skin: WARM });
  pen.restore();
}

/** Draws somebody into a square of side `size`. The paper is cut anew for each `take`, as in a film of cut-outs. */
export function drawHead(pen: Pen, id: VoiceId, size: number, pose: Pose, take: number, small = false): void {
  const head = HEADS[id];
  const { cut, oval } = scissors(pen, size, take * 31 + id.length * 7, small);
  /** Both sides at once. */
  const pair = (draw: (side: -1 | 1) => void): void => { draw(-1); draw(1); };

  const [half, height, jowl] = head.face;
  pen.save();
  pen.scale(size, size);
  pen.fillStyle = head.card;
  pen.fillRect(0, 0, 1, 1);
  // Heads of different length all stand on the same collar.
  const chin = 0.8;
  const top = chin - height * 0.77;
  const eyes = top + height * 0.36;

  // Shoulders don't talk.
  const wide = 0.3 + half * 0.42;
  cut(head.coat, [[0.5 - wide, 1.1], [0.5 - wide - 0.02, 0.92], [0.5 - 0.2, 0.83], [0.5, 0.86], [0.5 + 0.2, 0.83], [0.5 + wide + 0.02, 0.92], [0.5 + wide, 1.1]]);
  cut(head.shirt, [[0.4, 0.83], [0.6, 0.83], [0.55, 0.98], [0.5, 1.06], [0.45, 0.98]], 0.4);

  pen.translate(0.5, 0.82);
  pen.rotate(0.045 * pose.stress * (rough(take * 3) > 0 ? 1 : -1) + 0.012 * rough(take));
  pen.translate(-0.5, -0.82 + 0.018 * pose.stress - 0.012 * Math.min(1, Math.max(0, pose.pitch) / 14));

  const { hair, hat } = head;
  if (hair?.[0] === 'bun' || hair?.[0] === 'swept' || hair?.[0] === 'set') {
    const [style, color] = hair;
    if (style === 'bun') oval(color, 0.5 + 0.03, top - 0.05, 0.13, 0.11, 1);
    if (style === 'swept') cut(color, [[0.5 - half - 0.05, 0.62], [0.5 - half - 0.08, 0.3], [0.5 - 0.16, top - 0.12], [0.5 + 0.2, top - 0.14], [0.5 + half + 0.1, 0.26], [0.5 + half + 0.06, 0.66]]);
    if (style === 'set') cut(color, [[0.5 - half - 0.07, 0.6], [0.5 - half - 0.11, 0.36], [0.5 - half * 0.7, top - 0.06], [0.5, top - 0.11], [0.5 + half * 0.7, top - 0.06], [0.5 + half + 0.11, 0.36], [0.5 + half + 0.07, 0.6]]);
  }
  if (hat?.[0] === 'scarf') cut(hat[1], [[0.5 - half - 0.08, 0.78], [0.5 - half - 0.1, 0.4], [0.5 - 0.24, top - 0.07], [0.5, top - 0.12], [0.5 + 0.24, top - 0.07], [0.5 + half + 0.1, 0.4], [0.5 + half + 0.08, 0.78], [0.5, 0.96]]);

  const ear = 0.055 * (head.ears ?? 1);
  if (hat?.[0] !== 'scarf') pair((side) => {
    oval(head.skin, 0.5 + side * (half + ear * 0.35), eyes + 0.075, ear, ear * 1.55, 0.6, side * 0.2);
    oval('rgb(120 60 40 / 0.28)', 0.5 + side * (half + ear * 0.45), eyes + 0.08, ear * 0.45, ear * 0.9);
  });

  // The jaw goes down with the mouth, and the face gets longer.
  const drop = 0.055 * pose.open;
  const cheek = half * (1 + 0.03 * Math.max(0, -pose.round));
  cut(head.skin, [
    [0.5, top - 0.03], [0.5 + half * 0.82, top + 0.01], [0.5 + cheek * 1.08, eyes], [0.5 + cheek * (1.02 + jowl * 0.35), eyes + 0.22],
    [0.5 + half * (0.72 + jowl), chin - 0.045 + drop], [0.5, chin + 0.045 + drop], [0.5 - half * (0.72 + jowl), chin - 0.045 + drop],
    [0.5 - cheek * (1.02 + jowl * 0.35), eyes + 0.22], [0.5 - cheek * 1.08, eyes], [0.5 - half * 0.82, top + 0.01],
  ]);
  if (head.lips) pair((side) => oval('rgb(196 78 60 / 0.2)', 0.5 + side * half * 0.68, eyes + 0.17, half * 0.24, half * 0.18));

  const mouthAt = eyes + height * 0.33 + 0.012;
  const [beard, beardColor] = head.beard ?? [];
  if (beard === 'stubble') {
    pen.globalAlpha = 0.34;
    cut(beardColor!, [[0.5 - cheek * 0.99, eyes + 0.13], [0.5 - cheek * 0.8, eyes + 0.21], [0.5 - half * 0.4, mouthAt - 0.055], [0.5, mouthAt - 0.075], [0.5 + half * 0.4, mouthAt - 0.055], [0.5 + cheek * 0.8, eyes + 0.21], [0.5 + cheek * 0.99, eyes + 0.13], [0.5 + cheek * 0.97, eyes + 0.24], [0.5 + half * (0.7 + jowl), chin - 0.04 + drop], [0.5, chin + 0.035 + drop], [0.5 - half * (0.7 + jowl), chin - 0.04 + drop], [0.5 - cheek * 0.97, eyes + 0.24]], 0);
    pen.globalAlpha = 1;
  }
  if (beard === 'full') cut(beardColor!, [[0.5 - cheek * 1.03, eyes + 0.12], [0.5 - half * 0.5, mouthAt - 0.075], [0.5, mouthAt - 0.085], [0.5 + half * 0.5, mouthAt - 0.075], [0.5 + cheek * 1.03, eyes + 0.12], [0.5 + half * 0.95, chin + drop], [0.5, chin + 0.12 + drop], [0.5 - half * 0.95, chin + drop]], 0.7);

  drawMouth(cut, oval, pose, 0.5, mouthAt, 0.115 + 0.12 * half, head);
  if (beard === 'thick' || beard === 'white') {
    const lift = 0.018 * pose.open;
    pair((side) => cut(side < 0 && beard === 'white' ? '#e2c987' : beardColor!, [[0.5 - side * 0.01, mouthAt - 0.085 - lift], [0.5 + side * 0.1, mouthAt - 0.07 - lift], [0.5 + side * (beard === 'thick' ? 0.2 : 0.17), mouthAt + 0.012 - lift], [0.5 + side * 0.09, mouthAt - 0.012 - lift], [0.5 - side * 0.01, mouthAt - 0.022 - lift]], 0.6));
  }
  if (beard === 'thin' || beard === 'hint') {
    pen.globalAlpha = beard === 'hint' ? 0.4 : 1;
    pair((side) => cut(beardColor!, [[0.5 + side * 0.012, mouthAt - 0.062], [0.5 + side * 0.09, mouthAt - 0.05], [0.5 + side * 0.105, mouthAt - 0.037], [0.5 + side * 0.012, mouthAt - 0.046]], 0.3));
    pen.globalAlpha = 1;
  }

  const [nw, nl] = head.nose;
  cut(shadeOf(head.skin, 0.9), [[0.5 - nw * 0.32, eyes - 0.005], [0.5 + nw * 0.32, eyes - 0.005], [0.5 + nw * 0.62, eyes + nl * 0.6], [0.5 + nw * 1.05, eyes + nl * 0.92], [0.5 + nw * 0.35, eyes + nl * 1.06], [0.5 - nw * 0.35, eyes + nl * 1.06], [0.5 - nw * 1.05, eyes + nl * 0.92], [0.5 - nw * 0.62, eyes + nl * 0.6]], 0.8);

  // High notes are made with the eyebrows.
  const strain = pose.shape === 'ciyk' ? 1 : Math.min(1, Math.max(0, pose.pitch) / 16) * Math.min(1, pose.loud * 3);
  const raise = 0.026 * pose.stress + 0.05 * strain;
  const apart = half * 0.5;
  pair((side) => {
    const x = 0.5 + side * apart;
    const lid = Math.max(pose.blink, 0.72 * strain);
    oval('#f3ecdb', x, eyes, 0.05, 0.037 * (1 - 0.85 * lid), 0.2);
    if (lid < 0.8) oval('#241a17', x + 0.017 * pose.look[0], eyes + 0.011 * pose.look[1], 0.021, Math.min(0.021, 0.03 * (1 - lid)));
    if (lid > 0.3) oval(shadeOf(head.skin, 0.84), x, eyes - 0.026 + 0.012 * lid, 0.056, 0.012 + 0.014 * lid);
    const [color, thick, slant] = head.brows;
    const y = eyes - 0.068 - raise;
    cut(color, [[x - side * 0.055, y - thick * 0.5 - slant * 0.1], [x + side * 0.02, y - thick * 0.75 - slant * 0.02], [x + side * 0.075, y + slant * 0.14], [x + side * 0.02, y + thick * 0.35], [x - side * 0.055, y + thick * 0.45 - slant * 0.1]], 0.4);
  });
  if (head.glasses === 'round' || head.glasses === 'thick') {
    const r = head.glasses === 'thick' ? 0.085 : 0.075;
    pen.lineWidth = head.glasses === 'thick' ? 0.02 : 0.009;
    pen.strokeStyle = head.glasses === 'thick' ? '#2b221d' : '#8a6b32';
    pair((side) => {
      pen.beginPath();
      pen.ellipse(0.5 + side * apart, eyes + 0.008, r, r * 0.88, 0, 0, 7);
      pen.fillStyle = 'rgb(235 245 240 / 0.16)';
      pen.fill();
      pen.stroke();
    });
    pen.beginPath();
    pen.moveTo(0.5 - apart + r, eyes);
    pen.quadraticCurveTo(0.5, eyes - 0.025, 0.5 + apart - r, eyes);
    pen.stroke();
  }

  if (hair) drawHair(cut, oval, hair[0], hair[1], half, top, eyes);
  if (hat) drawHat(cut, oval, hat, half, top, eyes);
  if (head.glasses === 'up') pair((side) => oval('#1b1a20', 0.5 + side * half * 0.42, top + 0.015, half * 0.4, 0.045, 0.6, side * 0.12));
  if (head.pencil) {
    pen.save();
    pen.translate(0.5 + half + 0.02, eyes + 0.02);
    pen.rotate(-0.55);
    cut('#e0b031', [[-0.012, -0.17], [0.012, -0.17], [0.012, 0.1], [-0.012, 0.1]], 0.5);
    cut('#2c2320', [[-0.006, -0.2], [0.006, -0.2], [0.004, -0.17], [-0.004, -0.17]], 0);
    pen.restore();
  }
  if (id === 'gulizar') cut('#2f5c9a', [[0.4, top - 0.1], [0.42, top - 0.115], [0.7, top + 0.0], [0.69, top + 0.02]], 0.5);
  pen.restore();

  pen.save();
  pen.scale(size, size);
  drawWorn(cut, oval, head);
  pen.restore();
}

/** `by` below 1 darkens. */
function shadeOf(color: string, by: number): string {
  const n = Number.parseInt(color.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * by)).join(' ')})`;
}

/** Ten mouths, as in the puppets' box. */
function drawMouth(cut: Cut, oval: Oval, { shape, open, round }: Pick<Pose, 'shape' | 'open' | 'round'>, x: number, y: number, w: number, { lips, gap, skin }: Pick<Head, 'lips' | 'gap' | 'skin'>): void {
  const lip = lips ?? shadeOf(skin, 0.72);
  const dark = '#3a1414';
  const teeth = '#f4ecd9';
  const tongue = '#c25a50';
  const line = (up: number, wide: number, thick = 0.011): void => cut(lip, [[x - wide, y - up], [x - wide * 0.4, y - thick + up * 0.3], [x + wide * 0.4, y - thick + up * 0.3], [x + wide, y - up], [x + wide * 0.4, y + thick + up * 0.5], [x - wide * 0.4, y + thick + up * 0.5]], 0.2);
  const hole = (wide: number, tall: number, corners: number): void => {
    const edge = (s: number, t: number): Point[] => [[x - s, y - corners], [x - s * 0.55, y - t * 0.85], [x, y - t], [x + s * 0.55, y - t * 0.85], [x + s, y - corners], [x + s * 0.62, y + t * 1.15], [x, y + t * 1.45], [x - s * 0.62, y + t * 1.15]];
    cut(lip, edge(wide + 0.016, tall + 0.014), 0.3);
    cut(dark, edge(wide, tall), 0);
    if (tall > 0.028) oval(tongue, x, y + tall * 0.95, wide * 0.55, tall * 0.42);
    if (tall > 0.022) cut(teeth, [[x - wide * 0.6, y - tall * 0.92], [x + wide * 0.6, y - tall * 0.92], [x + wide * 0.5, y - tall * 0.42], [x - wide * 0.5, y - tall * 0.42]], 0);
    if (gap && tall > 0.022) cut(dark, [[x - 0.006, y - tall], [x + 0.006, y - tall], [x + 0.006, y - tall * 0.4], [x - 0.006, y - tall * 0.4]], 0);
  };
  const row = (wide: number, tall: number, corners: number): void => {
    cut(lip, [[x - wide - 0.014, y - corners], [x, y - tall - 0.016], [x + wide + 0.014, y - corners], [x, y + tall + 0.018]], 0.3);
    cut(teeth, [[x - wide, y - corners], [x - wide * 0.5, y - tall], [x + wide * 0.5, y - tall], [x + wide, y - corners], [x + wide * 0.5, y + tall], [x - wide * 0.5, y + tall]], 0);
    cut('#8d7f6c', [[x - wide * 0.8, y - 0.0025], [x + wide * 0.8, y - 0.0025], [x + wide * 0.8, y + 0.0025], [x - wide * 0.8, y + 0.0025]], 0);
    for (const at of [-0.5, 0, 0.5]) cut(at === 0 && gap ? dark : '#a99a83', [[x + at * wide - 0.002, y - tall * 0.8], [x + at * wide + (at === 0 && gap ? 0.008 : 0.001), y - tall * 0.8], [x + at * wide + 0.001, y + tall * 0.8], [x + at * wide - 0.002, y + tall * 0.8]], 0);
  };
  switch (shape satisfies MouthShape) {
    case 'closed': return line(0.004, w * 0.62);
    case 'pressed': return line(-0.006, w * 0.5, 0.006);
    case 'half': return cut(lip, [[x - w * 0.6, y + 0.004], [x, y - 0.006], [x + w * 0.72, y - 0.034], [x + w * 0.2, y + 0.014], [x - w * 0.3, y + 0.014]], 0.2);
    case 'small': return hole(w * (round > 0.3 ? 0.2 : 0.36), 0.013 + 0.03 * open, 0);
    case 'round': return hole(w * 0.34, 0.03 + 0.05 * open, -0.01);
    case 'open': return hole(w * 0.58, 0.018 + 0.052 * open, 0.004);
    case 'wide': return hole(w * 0.78, 0.024 + 0.062 * open, 0.008);
    case 'smile': return hole(w * 0.86, 0.014 + 0.028 * open, 0.028);
    case 'teeth': return row(w * 0.66, 0.02, 0.006);
    case 'ciyk': return row(w * 1.12, 0.034, 0.036);
  }
}

function drawHair(cut: Cut, oval: Oval, style: NonNullable<Head['hair']>[0], color: string, half: number, top: number, eyes: number): void {
  const [l, r] = [0.5 - half, 0.5 + half];
  switch (style) {
    case 'side': return cut(color, [[l - 0.035, eyes + 0.02], [l - 0.04, top + 0.05], [l + 0.08, top - 0.09], [0.5 + 0.05, top - 0.11], [r - 0.02, top - 0.07], [r + 0.04, top + 0.06], [r + 0.03, eyes + 0.02], [r - 0.02, top + 0.11], [0.5 + 0.1, top + 0.05], [0.5 - 0.12, top + 0.09], [l + 0.02, top + 0.14]]);
    case 'slick': return cut(color, [[l - 0.02, eyes - 0.01], [l - 0.02, top + 0.02], [l + 0.12, top - 0.075], [0.5, top - 0.085], [r - 0.12, top - 0.075], [r + 0.02, top + 0.02], [r + 0.02, eyes - 0.01], [r - 0.05, top + 0.06], [0.5, top + 0.025], [l + 0.05, top + 0.06]]);
    case 'bald': return [-1, 1].forEach((side) => cut(color, [[0.5 + side * (half - 0.02), eyes + 0.07], [0.5 + side * (half + 0.05), eyes + 0.02], [0.5 + side * (half + 0.045), eyes - 0.1], [0.5 + side * (half - 0.03), eyes - 0.13], [0.5 + side * (half - 0.005), eyes - 0.02]], 0.7));
    case 'bun': return cut(color, [[l - 0.02, eyes + 0.03], [l - 0.03, top + 0.03], [l + 0.1, top - 0.07], [0.5, top - 0.085], [r - 0.1, top - 0.07], [r + 0.03, top + 0.03], [r + 0.02, eyes + 0.03], [r - 0.03, top + 0.1], [0.5 + 0.02, top + 0.04], [l + 0.04, top + 0.1]]);
    case 'swept': case 'set': return cut(color, [[l - 0.03, eyes + 0.1], [l - 0.06, top + 0.06], [l + 0.1, top - 0.08], [0.5, top - 0.09], [r - 0.1, top - 0.08], [r + 0.06, top + 0.06], [r + 0.03, eyes + 0.1], [r - 0.02, top + 0.13], [0.5 + 0.06, top + 0.035], [0.5 - 0.1, top + 0.085], [l + 0.03, top + 0.15]]);
    case 'curls': {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.06 + (0.88 * i) / 8);
        oval(color, 0.5 + Math.cos(a) * (half + 0.02), top + 0.17 + Math.sin(a) * 0.22, 0.075, 0.07, 0.5);
      }
      return cut(color, [[l + 0.02, top + 0.09], [l + 0.05, top - 0.04], [0.5, top - 0.07], [r - 0.05, top - 0.04], [r - 0.02, top + 0.09], [0.5, top + 0.05]], 0);
    }
    case 'quiff': return cut(color, [[l - 0.025, eyes + 0.04], [l - 0.03, top + 0.04], [l + 0.02, top - 0.1], [0.5 - 0.02, top - 0.2], [r + 0.03, top - 0.17], [r + 0.02, top - 0.06], [r + 0.035, top + 0.05], [r + 0.025, eyes + 0.04], [r - 0.03, top + 0.08], [0.5 + 0.08, top + 0.0], [0.5 - 0.1, top + 0.045], [l + 0.03, top + 0.1]]);
  }
}

function drawHat(cut: Cut, oval: Oval, [kind, color, second]: NonNullable<Head['hat']>, half: number, top: number, eyes: number): void {
  const [l, r] = [0.5 - half, 0.5 + half];
  switch (kind) {
    case 'cap': {
      cut(color, [[l - 0.04, top + 0.09], [l - 0.07, top - 0.02], [l + 0.08, top - 0.12], [0.5 + 0.06, top - 0.13], [r + 0.05, top - 0.06], [r + 0.06, top + 0.06], [0.5, top + 0.05]]);
      return cut(shadeOf(color, 0.72), [[l - 0.05, top + 0.07], [0.5, top + 0.035], [r + 0.05, top + 0.07], [r - 0.03, top + 0.115], [0.5, top + 0.095], [l + 0.03, top + 0.115]], 1.2);
    }
    case 'beret': {
      cut(color, [[l - 0.03, top + 0.07], [l - 0.12, top - 0.01], [l + 0.02, top - 0.13], [0.5 + 0.06, top - 0.14], [r + 0.05, top - 0.06], [r + 0.03, top + 0.06], [0.5, top + 0.03]]);
      return oval(color, 0.5 - 0.02, top - 0.135, 0.014, 0.025);
    }
    case 'wool': {
      cut(color, [[l - 0.02, top + 0.07], [l - 0.02, top - 0.03], [l + 0.13, top - 0.15], [r - 0.13, top - 0.15], [r + 0.02, top - 0.03], [r + 0.02, top + 0.07]]);
      cut(second ?? shadeOf(color, 0.8), [[l - 0.035, top + 0.085], [l - 0.035, top + 0.01], [0.5, top - 0.01], [r + 0.035, top + 0.01], [r + 0.035, top + 0.085], [0.5, top + 0.065]], 0.9);
      if (second) for (let i = 0; i < 6; i++) oval(color, l + 0.03 + (i * 2 * half - i * 0.06) / 5, top + 0.038, 0.012, 0.017);
      return;
    }
    case 'scarf': {
      cut(color, [[l - 0.03, eyes + 0.12], [l - 0.05, top + 0.08], [l + 0.08, top - 0.07], [0.5, top - 0.09], [r - 0.08, top - 0.07], [r + 0.05, top + 0.08], [r + 0.03, eyes + 0.12], [r - 0.045, top + 0.12], [0.5, top + 0.02], [l + 0.045, top + 0.12]]);
      const flowers: readonly Point[] = [[-0.2, 0.06], [-0.08, -0.035], [0.06, -0.045], [0.19, 0.03], [0.285, 0.17], [-0.29, 0.19]];
      for (const [x, y] of flowers) {
        for (let k = 0; k < 5; k++) oval(second!, 0.5 + x + 0.017 * Math.cos(k * 1.257), top + y + 0.017 * Math.sin(k * 1.257), 0.011, 0.011);
        oval('#f2ead6', 0.5 + x, top + y, 0.008, 0.008);
      }
      // The knot under the chin.
      return cut(shadeOf(color, 0.86), [[0.44, 0.86], [0.5, 0.84], [0.56, 0.86], [0.6, 0.96], [0.5, 0.91], [0.4, 0.96]], 0.8);
    }
  }
}

function drawWorn(cut: Cut, oval: Oval, { worn, coat, shirt }: Head): void {
  switch (worn) {
    case 'bow': return [-1, 1].forEach((side) => cut('#a4342a', [[0.5, 0.9], [0.5 + side * 0.075, 0.865], [0.5 + side * 0.08, 0.945], [0.5, 0.915]], 0.6));
    case 'tie': return cut(coat === '#777873' ? '#4a5a52' : '#a53a30', [[0.478, 0.88], [0.522, 0.88], [0.535, 1.06], [0.465, 1.06]], 0.5);
    case 'pearls': for (let i = 0; i < 9; i++) oval('#f4efe4', 0.5 + (i - 4) * 0.026, 0.885 + 0.05 * (1 - ((i - 4) / 4.4) ** 2), 0.014, 0.014, 0.4); return;
    case 'chain': for (let i = 0; i < 13; i++) oval('#e6bf4c', 0.5 + (i - 6) * 0.016, 0.88 + 0.075 * (1 - ((i - 6) / 6.6) ** 2), 0.008, 0.01, 0.3); return;
    case 'pens': ['#a53a30', '#2f5c9a', '#2c2320', '#3f7a4c'].forEach((c, i) => cut(c, [[0.68 + i * 0.022, 0.93], [0.69 + i * 0.022, 0.93], [0.69 + i * 0.022, 1.0], [0.68 + i * 0.022, 1.0]], 0.3)); return;
    case 'shawl': return cut(shirt, [[0.3, 0.86], [0.42, 0.82], [0.5, 0.9], [0.58, 0.82], [0.7, 0.86], [0.6, 0.98], [0.56, 1.1], [0.44, 1.1], [0.43, 0.96]], 0.9);
    case 'sequins': for (let i = 0; i < 34; i++) oval(['#f0c9d6', '#e0a83a', '#f6efe0'][i % 3]!, 0.5 + (i % 2 ? 1 : -1) * (0.13 + 0.26 * Math.abs(rough(i * 3))), 0.9 + 0.09 * Math.abs(rough(i * 5 + 1)), 0.0085, 0.0085); return;
    case 'fleece': for (let i = 0; i < 11; i++) oval('#e7dcc0', 0.29 + i * 0.042, 0.88 + 0.075 * (1 - Math.abs(i - 5) / 5) + 0.012 * rough(i), 0.05 + 0.008 * rough(i + 40), 0.05, 0); return;
    case 'apron': return cut('#7b8f86', [[0.27, 0.845], [0.31, 0.84], [0.36, 0.95], [0.5, 0.965], [0.64, 0.95], [0.69, 0.84], [0.73, 0.845], [0.71, 1.02], [0.7, 1.2], [0.3, 1.2], [0.29, 1.02]], 0.4);
    case 'knit': for (let i = 0; i < 9; i++) cut(shadeOf(coat, i % 2 ? 0.8 : 1.18), [[0.2 + i * 0.07, 0.955], [0.235 + i * 0.07, 0.975], [0.27 + i * 0.07, 0.955], [0.235 + i * 0.07, 0.99]], 0); return;
    case undefined:
  }
}
