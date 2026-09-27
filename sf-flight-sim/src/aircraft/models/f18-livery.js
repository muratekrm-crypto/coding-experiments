// F/A-18E Super Hornet — Blue Angels livery (blue with yellow trim, "U.S. NAVY", numbers).
import { Atlas, makeCanvas, physText, polyPath, FONT } from './core/materials.js';

export const F18_FUS = { z0: -9.7, z1: 8.8, y0: -1.25, y1: 1.5 };

export function makeF18Atlas() {
  const A = new Atlas(4096, 2048);
  const F = F18_FUS;
  A.panel('fusL', [0, 0, 4096, 600], F.z0, F.z1, F.y0, F.y1, false);
  A.panel('fusR', [0, 600, 4096, 600], F.z0, F.z1, F.y0, F.y1, true);
  A.panel('wTR', [0, 1200, 720, 300], 0, 7.0, -4.0, 1.4, false);
  A.panel('wTL', [720, 1200, 720, 300], 0, 7.0, -4.0, 1.4, false);
  A.panel('wBR', [1440, 1200, 720, 300], 0, 7.0, -4.0, 1.4, true);
  A.panel('wBL', [2160, 1200, 720, 300], 0, 7.0, -4.0, 1.4, false);
  A.panel('lexT', [2880, 1200, 600, 420], 0, 2.3, -0.8, 7.3, false);
  A.panel('lexB', [3480, 1200, 600, 420], 0, 2.3, -0.8, 7.3, false);
  A.panel('finLo', [0, 1500, 520, 330], 4.3, 8.0, 0.3, 2.8, false);
  A.panel('finLi', [520, 1500, 520, 330], 4.3, 8.0, 0.3, 2.8, true);
  A.panel('finRo', [1040, 1500, 520, 330], 4.3, 8.0, 0.3, 2.8, true);
  A.panel('finRi', [1560, 1500, 520, 330], 4.3, 8.0, 0.3, 2.8, false);
  A.panel('stT', [2080, 1500, 400, 260], 0, 3.6, -8.9, -5.4, false);
  A.panel('stB', [2480, 1500, 400, 260], 0, 3.6, -8.9, -5.4, false);
  A.swatchRegion([2880, 1640, 1200, 200], 20);
  return A;
}

export function paintF18(A, def) {
  const L = def.livery, W = A.W, H = A.H;
  const blue = L.base, gold = L.accent;
  const col = makeCanvas(W, H), cg = col.getContext('2d');
  const hgt = makeCanvas(W / 2, H / 2), hg = hgt.getContext('2d');
  const orm = makeCanvas(1024, 512), og = orm.getContext('2d');
  const HS = 0.5, OS = 1024 / W;
  cg.fillStyle = blue; cg.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W / 2, H / 2);
  og.fillStyle = 'rgb(255,62,0)'; og.fillRect(0, 0, 1024, 512);
  for (const side of ['fusL', 'fusR']) {
    cg.save(); A.begin(cg, side);
    // yellow chine stripe from the nose, sweeping into the LEX line
    cg.beginPath(); cg.moveTo(-9.45, 0.0); cg.lineTo(-6.6, 0.1); cg.lineTo(-3.0, 0.14); cg.lineTo(-3.0, 0.02); cg.lineTo(-6.6, -0.03); cg.lineTo(-9.45, -0.06); cg.closePath();
    cg.fillStyle = gold; cg.fill();
    // lower gold "cheek" band below the canopy toward the intakes
    cg.beginPath(); cg.moveTo(-6.4, -0.12); cg.bezierCurveTo(-5.0, -0.2, -3.5, -0.32, -2.3, -0.62); cg.lineTo(-2.3, -0.5); cg.bezierCurveTo(-3.6, -0.22, -5.0, -0.08, -6.4, -0.05); cg.closePath(); cg.fill();
    physText(cg, A, side, 'U.S. NAVY', -0.6, -0.36, 0.3, { color: gold, weight: '800', stretch: 1.05 });
    physText(cg, A, side, 'BLUE ANGELS', -5.0, 0.42, 0.15, { color: gold, weight: '700' });
    physText(cg, A, side, L.number, -7.95, -0.28, 0.42, { color: gold, weight: '800' });
    // canopy sill trim + pilot name placard
    cg.fillStyle = gold; cg.fillRect(-6.7, 0.66, 3.4, 0.035);
    cg.fillStyle = '#e8e8e8'; cg.fillRect(-5.9, 0.52, 0.7, 0.06);
    // exhaust soot toward the nozzles
    const gr = cg.createLinearGradient(6.5, 0, 8.8, 0); gr.addColorStop(0, 'rgba(10,10,14,0)'); gr.addColorStop(1, 'rgba(10,10,14,0.45)');
    cg.fillStyle = gr; cg.fillRect(6.5, -1.2, 2.4, 2.6);
    cg.restore();
    // panel lines & fasteners
    hg.save(); A.begin(hg, side, HS);
    hg.strokeStyle = 'rgb(84,84,84)'; hg.lineWidth = 0.01;
    for (const z of [-7.35, -6.75, -3.3, -1.6, 0.4, 2.2, 4.1, 5.6, 7.2]) { hg.beginPath(); hg.moveTo(z, -1.2); hg.lineTo(z, 1.4); hg.stroke(); }
    for (const y of [-0.55, 0.3]) { hg.beginPath(); hg.moveTo(-7.3, y); hg.lineTo(8.5, y); hg.stroke(); }
    for (const [z, y, w, h] of [[-8.9, -0.45, 1.0, 0.35], [-2.2, 0.35, 0.8, 0.3], [1.2, -0.3, 0.9, 0.5], [3.6, 0.2, 1.1, 0.35], [5.9, -0.4, 0.8, 0.4]]) { polyPath(hg, [[z, y], [z + w, y], [z + w, y + h], [z, y + h]], 0.05); hg.stroke(); }
    hg.fillStyle = 'rgb(155,155,155)';
    for (let z = -7.3; z < 8.4; z += 0.06) for (const y of [-0.53, 0.32]) hg.fillRect(z, y - 0.005, 0.01, 0.01);
    hg.restore();
  }
  // wings: yellow leading edge bands; "U.S. NAVY" under each wing
  for (const p of ['wTR', 'wTL', 'wBR', 'wBL']) {
    cg.save(); A.begin(cg, p);
    cg.fillStyle = gold;
    cg.beginPath(); cg.moveTo(1.2, 1.28); cg.lineTo(6.5, -0.62); cg.lineTo(6.5, -0.86); cg.lineTo(1.2, 1.04); cg.closePath(); cg.fill();
    if (p[1] === 'B') {
      cg.save(); cg.translate(4.0, -1.1); cg.rotate(0.12 * (p === 'wBR' ? -1 : 1));
      cg.restore();
      physText(cg, A, p, 'U.S. NAVY', 3.85, -1.2, 0.55, { color: gold, weight: '800', stretch: 0.95 });
    }
    cg.restore();
    hg.save(); A.begin(hg, p, HS); hg.strokeStyle = 'rgb(84,84,84)'; hg.lineWidth = 0.012;
    hg.beginPath(); hg.moveTo(4.55, 2); hg.lineTo(4.55, -3); hg.stroke();                  // wing fold line
    for (let x = 1.6; x < 6.4; x += 0.5) { hg.beginPath(); hg.moveTo(x, 2); hg.lineTo(x, -3); hg.stroke(); }
    hg.restore();
  }
  // LEX: yellow leading edge
  for (const p of ['lexT', 'lexB']) {
    cg.save(); A.begin(cg, p);
    cg.strokeStyle = gold; cg.lineWidth = 0.16;
    cg.beginPath(); const pts = [[0.56, 6.8], [0.75, 6.0], [1.0, 5.0], [1.25, 4.0], [1.5, 3.0], [1.78, 2.0], [2.02, 1.3]];
    pts.forEach(([x, b], i) => (i ? cg.lineTo(x - 0.05, b) : cg.moveTo(x - 0.05, b))); cg.stroke();
    cg.restore();
  }
  // fins: yellow LE band + number + crest disc
  for (const p of ['finLo', 'finLi', 'finRo', 'finRi']) {
    cg.save(); A.begin(cg, p);
    cg.fillStyle = gold;
    cg.beginPath(); cg.moveTo(4.45, 0.3); cg.lineTo(6.35, 2.75); cg.lineTo(6.7, 2.75); cg.lineTo(4.85, 0.3); cg.closePath(); cg.fill();
    cg.fillRect(6.2, 2.62, 1.4, 0.14);
    if (p.endsWith('o')) {
      cg.beginPath(); cg.arc(6.25, 1.35, 0.42, 0, Math.PI * 2); cg.fill();
      cg.fillStyle = blue; cg.beginPath(); cg.arc(6.25, 1.35, 0.34, 0, Math.PI * 2); cg.fill();
      cg.strokeStyle = gold; cg.lineWidth = 0.05; cg.beginPath(); cg.moveTo(5.95, 1.2); cg.lineTo(6.25, 1.62); cg.lineTo(6.55, 1.2); cg.stroke();
      physText(cg, A, p, L.number, 6.95, 2.25, 0.42, { color: gold, weight: '800' });
    }
    cg.restore();
  }
  for (const p of ['stT', 'stB']) {
    cg.save(); A.begin(cg, p); cg.fillStyle = gold;
    cg.beginPath(); cg.moveTo(1.0, -5.72); cg.lineTo(3.5, -7.8); cg.lineTo(3.5, -7.95); cg.lineTo(1.0, -5.87); cg.closePath(); cg.fill();
    cg.restore();
  }
  // cockpit opening: the fuselage top under the canopy is cut away (alpha) for the exterior shell;
  // the tub (interior BackSide shell) uses a matching alpha map (green channel = alpha).
  const tub = makeCanvas(1024, 512), tg = tub.getContext('2d');
  tg.fillStyle = '#ffffff'; tg.fillRect(0, 0, 1024, 512);
  const hole = [[-6.66, 0.69], [-3.38, 0.69], [-3.38, 1.0], [-6.66, 1.0]];
  for (const side of ['fusL', 'fusR']) {
    cg.save(); A.begin(cg, side); cg.globalCompositeOperation = 'destination-out'; polyPath(cg, hole, 0); cg.fill(); cg.restore();
    tg.save(); A.begin(tg, side, 1024 / W); tg.fillStyle = '#000'; polyPath(tg, hole, 0); tg.fill(); tg.restore();
  }
  A.paintSwatches(cg, 1, (s) => s.color);
  A.paintSwatches(og, OS, (s) => (s.metal ? `rgb(255,${s.rough || 90},255)` : s.rough ? `rgb(255,${s.rough},0)` : 'rgb(255,62,0)'));
  void FONT;
  return { col, hgt, orm, tub };
}
