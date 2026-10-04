// Helper to draw onto the body atlas canvas in car-space coordinates (metres).
// side regions: (z, s) where s = arc length below the deck edge (negative = up toward the roof)
// top region:   (z, w) where w = lateral arc from the centre line (+ = car's left)
// end regions:  (x, y) planar front/rear projection
import { ATLAS } from './bodyGeometry.js';

export class AtlasPainter {
  constructor(ctx, W, H, lay) {
    this.g = ctx; this.W = W; this.H = H; this.lay = lay;
    this.sx = (W * (ATLAS.x1 - ATLAS.x0)) / (lay.zMax - lay.zMin); // px per metre along z
    this.sy = (H * (ATLAS.left.y1 - ATLAS.left.y0)) / (lay.sMax - lay.sMin);
    this.ty = (H * (ATLAS.top.y1 - ATLAS.top.y0)) / (2 * lay.wMax);
    this.ex = (W * 0.492) / (2 * ATLAS.endHalfW);
    this.ey = (H * (ATLAS.ends.y1 - ATLAS.ends.y0)) / (ATLAS.endY1 - ATLAS.endY0);
  }
  side(side, z, s) { return [this.lay.sideX(z, side) * this.W, this.lay.sideY(s, side) * this.H]; }
  top(z, w) { return [this.lay.topX(z) * this.W, this.lay.topY(w) * this.H]; }
  end(end, x, y) { return [this.lay.endX(x, end) * this.W, this.lay.endY(y) * this.H]; }
  rect(name) {
    const W = this.W, H = this.H;
    if (name === 'front') return [0, ATLAS.ends.y0 * H - 4, W / 2, (ATLAS.ends.y1 - ATLAS.ends.y0) * H + 8];
    if (name === 'rear') return [W / 2, ATLAS.ends.y0 * H - 4, W / 2, (ATLAS.ends.y1 - ATLAS.ends.y0) * H + 8];
    const R = ATLAS[name];
    return [0, R.y0 * H - 4, W, (R.y1 - R.y0) * H + 8];
  }
  clip(name, fn) {
    const g = this.g; g.save(); g.beginPath(); g.rect(...this.rect(name)); g.clip(); fn(); g.restore();
  }
  fillRegion(name, color) { this.g.fillStyle = color; this.g.fillRect(...this.rect(name)); }

  // polygon from car-space points
  pathSide(side, pts, close = true) { const g = this.g; g.beginPath(); pts.forEach(([z, s], i) => { const p = this.side(side, z, s); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); if (close) g.closePath(); }
  pathTop(pts, close = true) { const g = this.g; g.beginPath(); pts.forEach(([z, w], i) => { const p = this.top(z, w); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); if (close) g.closePath(); }
  pathEnd(end, pts, close = true) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => { const p = this.end(end, x, y); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); if (close) g.closePath(); }

  // Draw in a local metric frame on the side, mirrored so that `d` (distance rearward from the front of the car)
  // keeps its meaning on both sides: shapes look the same relative to the car (text drawn here is mirrored on one side!).
  sideShape(side, fn) {
    const g = this.g; g.save();
    const [x0, y0] = this.side(side, this.lay.zMax, 0);
    g.translate(x0, y0);
    g.scale(side === 'left' ? this.sx : -this.sx, this.sy);
    fn(g); g.restore();
  }
  // Upright, non-mirrored local frame centred at (z, s) on a side: 1 unit = 1 m, x right, y down.
  sideText(side, z, s, fn, skew = 0) {
    const g = this.g; g.save();
    const [x, y] = this.side(side, z, s);
    g.translate(x, y); g.scale(this.sx, this.sy);
    if (skew) g.transform(1, 0, side === 'left' ? -skew : -skew, 1, 0, 0);
    fn(g, side); g.restore();
  }
  // top region; orient: 'front' = readable standing in front of the car, 'rear' = readable from behind/aerial chase,
  //                     'right' = readable from the car's right-hand side, 'left' from its left.
  topText(z, w, orient, fn) {
    const g = this.g; g.save();
    const [x, y] = this.top(z, w);
    g.translate(x, y); g.scale(this.sx, this.ty);
    const rot = { front: -Math.PI / 2, rear: Math.PI / 2, right: Math.PI, left: 0 }[orient] ?? 0;
    g.rotate(rot);
    fn(g); g.restore();
  }
  topShape(fn) { // metric frame: x = z (forward), y = -w (toward the right side)
    const g = this.g; g.save(); const [x, y] = this.top(0, 0); g.translate(x, y); g.scale(this.sx, this.ty); fn(g); g.restore();
  }
  endText(end, x, y, fn) {
    const g = this.g; g.save(); const [px, py] = this.end(end, x, y); g.translate(px, py); g.scale(this.ex, this.ey); fn(g); g.restore();
  }
  endShape(end, fn) { // metric frame: x = viewer's right (front: +X, rear: -X), y = -height (down)
    const g = this.g; g.save(); const [px, py] = this.end(end, 0, 0); g.translate(px, py); g.scale(this.ex, this.ey); fn(g); g.restore();
  }
}
