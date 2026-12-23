import { clamp, mix, smooth, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { cushion, foot, groundShadow, limb, roots, SUMMER, type Clump, type Leaves } from './plants.ts';
import { firTiers } from './trees.ts';

interface Bough {
  at: Pt;
  to: Pt;
  thick: number;
}

/** A bare crown: every limb bends, forks, and ends in twigs. Returns the limbs, for snow to lie on. */
function branches(pen: Pen, from: Pt, angle: number, long: number, thick: number, depth: number, laid: Bough[]): void {
  const { r } = pen;
  const bow = r.between(-0.22, 0.22);
  const end: Pt = [from[0] + Math.cos(angle) * long, from[1] + Math.sin(angle) * long];
  const mid: Pt = [mix(from[0], end[0], 0.55) - Math.sin(angle) * bow * long, mix(from[1], end[1], 0.55) + Math.cos(angle) * bow * long];
  const thin = thick * 0.6;
  if (depth === 0 || thick * pen.k < 1) {
    pen.touch(from[0], from[1], mid[0], mid[1], end[0], end[1], { w: Math.max(0.5, (thick * pen.k) / pen.nib), press: press.taper });
    return;
  }
  // Children first: the parent covers their joints.
  const forks = r.chance(0.35) ? 3 : 2;
  const spread = r.between(0.42, 0.62);
  for (let i = 0; i < forks; i++) {
    const turn = ((i / (forks - 1)) * 2 - 1) * spread + r.between(-0.14, 0.14);
    // Twigs reach for the light: every fork turns up a little.
    let a = angle + turn;
    a += clamp(-Math.PI / 2 - a, -0.16, 0.16);
    branches(pen, end, a, long * r.between(0.66, 0.84), thin * r.between(0.8, 1), depth - 1, laid);
  }
  if (r.chance(0.75)) {
    const side = r.chance(0.5) ? 1 : -1;
    branches(pen, mid, angle + side * r.between(0.6, 0.95), long * 0.55, thin * 0.6, Math.min(1, depth - 1), laid);
  }
  limb(pen, [from, mid, end], thick, thin);
  laid.push({ at: from, to: end, thick }, { at: mid, to: end, thick: thin });
}

function bare(pen: Pen, snow: boolean): void {
  const { r } = pen;
  groundShadow(pen, 1, 0, 38, 6.5, 0.8);
  const laid: Bough[] = [];
  const lean = r.between(-3, 3);
  const fork: Pt = [lean, -29];
  const arm = (a: number, l: number, t: number) => branches(pen, [fork[0] + Math.cos(a) * 1.4, fork[1] + 3], a + r.between(-0.14, 0.14), l * r.between(0.88, 1.12), t, 3, laid);
  arm(-2.55, 17, 3);
  arm(-0.62, 17, 3);
  const bend = r.between(-1.8, 1.8);
  limb(pen, [[0, 1.2], [bend, -9], [lean * 0.5 - bend * 0.4, -18], [lean, -30]], r.between(6.8, 8.2), 4);
  // The two in the middle grow over the end of the trunk.
  arm(-1.98, 18, 3.4);
  arm(-1.2, 18, 3.6);
  roots(pen, 0, 0.8, 7);
  if (snow) for (const b of laid) snowOn(pen, b);
  foot(pen, 0, 1.4, 16, 4);
}

/** Snow along the upper side of a limb. Steep ones carry none. */
function snowOn(pen: Pen, { at, to, thick }: Bough): void {
  const dx = to[0] - at[0];
  const dy = to[1] - at[1];
  const l = Math.hypot(dx, dy);
  if (Math.abs(dx) / l < 0.4 || l < 5) return;
  const { r } = pen;
  const a: Pt = [mix(at[0], to[0], r.between(0.1, 0.3)), mix(at[1], to[1], 0.2)];
  const b: Pt = [mix(at[0], to[0], r.between(0.75, 0.98)), mix(at[1], to[1], 0.88)];
  const up = thick * 0.35;
  const high = up + r.between(1.1, 2);
  const m: Pt = [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5)];
  const cap = smooth([[a[0], a[1] - up * 0.6], [mix(a[0], m[0], 0.5), mix(a[1], m[1], 0.5) - high], [m[0], m[1] - high * 1.05], [mix(m[0], b[0], 0.55), mix(m[1], b[1], 0.55) - high * 0.9], [b[0], b[1] - up * 0.4], [m[0], m[1] - up * 0.2]], true, 5);
  pen.body(cap, tint('frost', 0.12, 'white'));
  pen.wash(cap, { pigment: 'frostShade', tone: 0.3, rim: 0.6, slip: [0.7, 1] });
  pen.stroke(cap, { closed: true, w: 0.62, light: 0.7, press: press.flat });
}

const treeBare: Picture = { box: [-57, -92, 57, 9], draw: (pen) => bare(pen, false) };

const SNOW: Leaves = { ...SUMMER, pale: 'frost', odd: 'white', shade: 'frostShade', deep: 'slate', size: 3.4, weight: 0.8, light: 0.05, ground: 'white' };

/** The oak in winter: its cushions are snow, dark twigs look out below them. */
const treeSnow: Picture = {
  box: [-51, -92, 53, 9],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 2, 0, 42, 7, 0.9);
    const lean = r.between(-3, 3);
    const crown: Clump = { x: lean, y: -51, rx: 35, ry: 31 };
    const laid: Bough[] = [];
    for (const [a, l] of [[-2.75, 20], [-0.4, 20], [-2.1, 22], [-1.05, 22], [-1.6, 20]]) branches(pen, [lean, -27], a + r.between(-0.1, 0.1), l, 3.2, 2, laid);
    const pad = (x: number, y: number, rx: number): Clump => ({ x: lean + x + r.between(-2, 2), y: y + r.between(-2, 2), rx: rx * r.between(0.88, 1.12), ry: rx * r.between(0.42, 0.52), turn: x * 0.008 });
    limb(pen, [[0, 1.2], [r.between(-1.6, 1.6), -9], [lean * 0.5, -18], [lean, -30], [lean + 1, -48]], 7.8, 1.6, { under: 0.3 });
    const drifts = [pad(-24, -54, 12), pad(24, -53, 12), pad(-13, -68, 13), pad(13, -69, 13), pad(0, -78, 11), pad(-30, -40, 8.5), pad(30, -40, 8.5), pad(1, -57, 13), pad(-13, -44, 9.5), pad(15, -43, 10)];
    for (const c of drifts.sort((a, b) => a.y - b.y)) {
      // Twigs under each load, so that it lies on something.
      for (let i = 0; i < 5; i++) {
        const u = (i / 4) * 2 - 1 + r.between(-0.15, 0.15);
        const x = c.x + u * c.rx * 0.8;
        const y = c.y + c.ry * 0.5;
        pen.touch(mix(x, c.x, 0.6), y + c.ry * 0.9, x, y + c.ry * 0.6, x + u * 3.4, y + c.ry * r.between(0.3, 0.9), { w: 0.75, press: press.taper });
      }
      cushion(pen, c, crown, SNOW);
    }
    roots(pen, 0, 0.8, 7);
    foot(pen, 0, 1.4, 16, 3.6);
  },
};

const spruceSnow: Picture = {
  box: [-31, -108, 40, 9],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 34, 6, 0.9);
    limb(pen, [[0, 1], [0.2, -8], [0, -16]], 4.6, 4, { under: 0.8 });
    roots(pen, 0, 0.6, 4);
    firTiers(pen, { top: -101, low: -7, half: 25, tiers: 7, lean: r.between(-1.5, 1.5), snow: true });
    foot(pen, 0, 1, 14, 3.6);
  },
};

export const winter = { treeBare, treeSnow, spruceSnow } satisfies Record<string, Picture>;
