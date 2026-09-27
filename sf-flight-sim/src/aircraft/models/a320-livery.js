// A320neo "Golden Gate Air" livery + detail (height) + ORM painter and atlas layout.
import { pchip, smoothstep } from './core/geom.js';
import { Atlas, makeCanvas, physText, polyPath, rng, FONT } from './core/materials.js';

export const A320_FUS = { z0: -17.9, z1: 19.9, y0: -2.4, y1: 2.25 };

// Cockpit window openings (side projection z, y) — same both sides.
export const A320_COCKPIT = {
  w1: [[-16.16, 0.6], [-15.68, 0.41], [-15.1, 1.46], [-15.16, 2.0], [-16.16, 1.1]],
  w2: [[-15.6, 0.41], [-14.76, 0.43], [-14.74, 1.19], [-15.02, 1.46]],
  w3: [[-14.66, 0.45], [-14.1, 0.52], [-14.12, 1.16], [-14.66, 1.2]],
};
// Door / exit rectangles [zCenter, width, yBottom, height]
export const A320_DOORS = { L1: [-13.15, 0.82, -0.72, 1.86], L4: [14.25, 0.82, -0.72, 1.86], OW1: [-1.05, 0.52, -0.25, 1.02], OW2: [-0.35, 0.52, -0.25, 1.02] };

export function makeA320Atlas() {
  const A = new Atlas(4096, 2048);
  const F = A320_FUS;
  A.panel('fusL', [0, 0, 4096, 560], F.z0, F.z1, F.y0, F.y1, false);
  A.panel('fusR', [0, 560, 4096, 560], F.z0, F.z1, F.y0, F.y1, true);
  A.panel('finL', [0, 1120, 880, 700], 12.4, 19.7, 1.0, 8.15, false);
  A.panel('finR', [880, 1120, 880, 700], 12.4, 19.7, 1.0, 8.15, true);
  A.panel('wT', [1760, 1120, 1170, 440], 0, 18.2, -5.4, 5.6, false);
  A.panel('wB', [2930, 1120, 1166, 440], 0, 18.2, -5.4, 5.6, false);
  A.panel('shRo', [1760, 1560, 300, 260], 2.5, 6.6, -0.3, 2.7, true);
  A.panel('shLo', [2060, 1560, 300, 260], 2.5, 6.6, -0.3, 2.7, false);
  A.panel('shRi', [2360, 1560, 300, 260], 2.5, 6.6, -0.3, 2.7, false);
  A.panel('shLi', [2660, 1560, 300, 260], 2.5, 6.6, -0.3, 2.7, true);
  A.panel('stT', [2960, 1560, 568, 260], 0, 6.5, -19.8, -14.3, false);
  A.panel('stB', [3528, 1560, 568, 260], 0, 6.5, -19.8, -14.3, false);
  A.panel('nac', [0, 1820, 1100, 228], -7.6, -3.2, 0, Math.PI * 2, false);
  A.panel('spin', [1100, 1820, 228, 228], 0, 1, 0, 1, false);
  A.swatchRegion([1340, 1830, 2700, 200], 20);
  return A;
}

/** Window centres along the cabin (z), skipping doors/exits. */
export function cabinWindows() {
  const out = [];
  for (let z = -12.25; z < 13.3; z += 0.533) {
    if (Math.abs(z - -0.7) < 0.55) continue;           // overwing exits
    if (z > 12.9) continue;
    out.push(z);
  }
  return out;
}

export function paintA320(A, def) {
  const L = def.livery, W = A.W, H = A.H;
  const col = makeCanvas(W, H), cg = col.getContext('2d');
  const hgt = makeCanvas(W / 2, H / 2), hg = hgt.getContext('2d');
  const orm = makeCanvas(1024, 512), og = orm.getContext('2d');
  const emi = makeCanvas(512, 256), eg = emi.getContext('2d');
  const HS = 0.5, OS = 1024 / W, ES = 512 / W;
  cg.fillStyle = L.base; cg.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W / 2, H / 2);
  og.fillStyle = 'rgb(255,70,0)'; og.fillRect(0, 0, 1024, 512);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 512, 256);
  const R = rng(320);
  const navy = L.accent, red = L.tail;
  const bellyY = pchip([[-17.9, -0.55], [-16.5, -1.05], [-13, -1.32], [8, -1.32], [13, -1.05], [17, -0.55], [19.9, 0.2]]);
  const cable = pchip([[-6.0, -1.6], [0.0, -1.42], [5.0, -1.05], [9.0, -0.5], [12.0, 0.2], [14.0, 0.95], [15.6, 1.75], [16.6, 2.3]]);

  for (const side of ['fusL', 'fusR']) {
    // ---------------- albedo
    cg.save(); A.begin(cg, side);
    // belly
    cg.beginPath(); cg.moveTo(-18, -2.5);
    for (let z = -18; z <= 20; z += 0.25) cg.lineTo(z, bellyY(z));
    cg.lineTo(20, -2.5); cg.closePath(); cg.fillStyle = L.belly; cg.fill();
    cg.beginPath(); for (let z = -17.5; z <= 19.8; z += 0.25) { const y = bellyY(z) + 0.03; z === -17.5 ? cg.moveTo(z, y) : cg.lineTo(z, y); }
    cg.lineWidth = 0.035; cg.strokeStyle = '#b9c0c7'; cg.stroke();
    // Golden Gate cable sweep (red main cable + navy ribbon below)
    const ribbon = (off, w, color, z0 = -6.0) => {
      cg.beginPath();
      for (let z = z0; z <= 17.2; z += 0.1) { const y = cable(z) + off; z === z0 ? cg.moveTo(z, y) : cg.lineTo(z, y); }
      for (let z = 17.2; z >= z0; z -= 0.1) { const f = smoothstep(z0, z0 + 6, z); cg.lineTo(z, cable(z) + off - w * f); }
      cg.closePath(); cg.fillStyle = color; cg.fill();
    };
    ribbon(-0.08, 0.5, navy, -3.0);
    ribbon(0.06, 0.1, red, -7.0);
    // suspenders (thin vertical lines hanging from the cable) near the tail
    cg.strokeStyle = 'rgba(200,16,46,0.85)'; cg.lineWidth = 0.025;
    for (let z = 9.5; z < 16.2; z += 0.55) { cg.beginPath(); cg.moveTo(z, cable(z) + 0.06); cg.lineTo(z, Math.max(bellyY(z) + 0.1, cable(z) - 0.8)); cg.stroke(); }
    // titles
    {
      const hT = 0.95, dir = side === 'fusL' ? 1 : -1, zc = -5.4, gap = 0.35;
      const meas = (t, w) => { cg.save(); cg.setTransform(1, 0, 0, 1, 0, 0); cg.font = `${w} italic 100px ${FONT}`; const m = cg.measureText(t).width; cg.restore(); return m / 100 * hT * 0.94; };
      const w1 = meas('Golden Gate', '700'), w2 = meas('Air', '300');
      const z0 = zc - dir * (w1 + gap + w2) / 2;
      physText(cg, A, side, 'Golden Gate', z0 + dir * w1 / 2, 1.02, hT, { color: navy, weight: '700', italic: true, stretch: 0.94 });
      physText(cg, A, side, 'Air', z0 + dir * (w1 + gap + w2 / 2), 1.02, hT, { color: red, weight: '300', italic: true, stretch: 0.94 });
    }
    physText(cg, A, side, L.reg, 16.9, 0.55, 0.36, { color: navy, weight: '700' });
    // cabin windows
    for (const z of cabinWindows()) {
      polyPath(cg, [[z - 0.115, 0.22], [z + 0.115, 0.22], [z + 0.115, 0.56], [z - 0.115, 0.56]], 0.1);
      cg.fillStyle = '#1a2129'; cg.fill(); cg.lineWidth = 0.02; cg.strokeStyle = '#8c949c'; cg.stroke();
    }
    // doors
    for (const k in A320_DOORS) {
      if (side === 'fusR' && k.startsWith('L') && false) continue;
      const [zc, w, yb, h] = A320_DOORS[k];
      polyPath(cg, [[zc - w / 2, yb], [zc + w / 2, yb], [zc + w / 2, yb + h], [zc - w / 2, yb + h]], k.startsWith('OW') ? 0.12 : 0.16);
      cg.lineWidth = 0.022; cg.strokeStyle = '#9aa2aa'; cg.stroke();
      if (!k.startsWith('OW')) {
        const zw = zc; polyPath(cg, [[zw - 0.115, yb + 0.95], [zw + 0.115, yb + 0.95], [zw + 0.115, yb + 1.28], [zw - 0.115, yb + 1.28]], 0.1); cg.fillStyle = '#1a2129'; cg.fill();
        cg.fillStyle = '#2d3238'; cg.fillRect(zc - 0.2, yb + 0.72, 0.4, 0.05);
      } else {
        polyPath(cg, [[zc - 0.115, 0.22], [zc + 0.115, 0.22], [zc + 0.115, 0.56], [zc - 0.115, 0.56]], 0.1); cg.fillStyle = '#1a2129'; cg.fill();
      }
    }
    if (side === 'fusR') for (const [zc, w, h] of [[-8.6, 1.8, 1.23], [7.4, 1.8, 1.23]]) {
      polyPath(cg, [[zc - w / 2, -1.95], [zc + w / 2, -1.95], [zc + w / 2, -1.95 + h], [zc - w / 2, -1.95 + h]], 0.1);
      cg.lineWidth = 0.02; cg.strokeStyle = '#a3abb3'; cg.stroke();
    }
    // cockpit windows: black mask + transparent holes
    for (const k in A320_COCKPIT) { polyPath(cg, A320_COCKPIT[k], 0.07); cg.lineWidth = 0.11; cg.strokeStyle = '#101214'; cg.stroke(); }
    cg.globalCompositeOperation = 'destination-out';
    for (const k in A320_COCKPIT) { polyPath(cg, A320_COCKPIT[k], 0.07); cg.fill(); }
    cg.globalCompositeOperation = 'source-over';
    // small details: static ports, probes, APU exhaust soot, registration near tail
    cg.fillStyle = '#6e757c'; for (const z of [-14.4, -13.9]) cg.fillRect(z, -0.2, 0.06, 0.06);
    const soot = cg.createLinearGradient(17.5, 0, 19.9, 0); soot.addColorStop(0, 'rgba(60,60,60,0)'); soot.addColorStop(1, 'rgba(60,60,60,0.35)');
    cg.fillStyle = soot; cg.fillRect(17.5, 0.3, 2.4, 1.0);
    cg.restore();

    // ---------------- height map (panel lines, rivets)
    hg.save(); A.begin(hg, side, HS);
    hg.strokeStyle = 'rgb(88,88,88)'; hg.lineWidth = 0.012;
    for (let z = -16.4; z < 19.5; z += 0.533 * 4) { hg.beginPath(); hg.moveTo(z, -2.4); hg.lineTo(z, 2.3); hg.stroke(); }
    for (const y of [-1.55, -0.85, 1.05, 1.7]) { hg.beginPath(); hg.moveTo(-16.5, y); hg.lineTo(19, y); hg.stroke(); }
    hg.fillStyle = 'rgb(150,150,150)';
    for (let z = -16.4; z < 19.5; z += 0.533) for (let y = -2.3; y < 2.2; y += 0.09) hg.fillRect(z - 0.006, y - 0.006, 0.012, 0.012);
    hg.lineWidth = 0.02; hg.strokeStyle = 'rgb(50,50,50)';
    for (const k in A320_DOORS) { const [zc, w, yb, h] = A320_DOORS[k]; polyPath(hg, [[zc - w / 2, yb], [zc + w / 2, yb], [zc + w / 2, yb + h], [zc - w / 2, yb + h]], 0.14); hg.stroke(); }
    for (const z of cabinWindows()) { polyPath(hg, [[z - 0.14, 0.19], [z + 0.14, 0.19], [z + 0.14, 0.59], [z - 0.14, 0.59]], 0.12); hg.lineWidth = 0.012; hg.stroke(); }
    hg.restore();
    // ---------------- ORM: windows glossy
    og.save(); A.begin(og, side, OS);
    og.fillStyle = 'rgb(255,25,0)';
    for (const z of cabinWindows()) og.fillRect(z - 0.12, 0.21, 0.24, 0.36);
    og.restore();
  }

  // ---------------- fin: red with navy root band, white stylised Golden Gate tower + cables
  for (const side of ['finL', 'finR']) {
    const P = (ctx, s) => {
      ctx.save(); A.begin(ctx, side, s);
      ctx.fillStyle = red; ctx.fillRect(12, 0.8, 8, 7.6);
      const gr = ctx.createLinearGradient(0, 1.2, 0, 3.2); gr.addColorStop(0, navy); gr.addColorStop(1, 'rgba(31,58,110,0)');
      ctx.fillStyle = gr; ctx.fillRect(12, 0.8, 8, 2.4);
      // tower: two legs, portal braces, art-deco setbacks
      const tz = 16.25, base = 1.9, top = 7.55;
      ctx.fillStyle = '#ffffff';
      const leg = (dz) => {
        ctx.beginPath();
        ctx.moveTo(tz + dz - 0.2, base); ctx.lineTo(tz + dz + 0.2, base);
        ctx.lineTo(tz + dz + 0.16, top - 0.3); ctx.lineTo(tz + dz + 0.1, top); ctx.lineTo(tz + dz - 0.1, top); ctx.lineTo(tz + dz - 0.16, top - 0.3); ctx.closePath(); ctx.fill();
      };
      leg(-0.62); leg(0.62);
      for (const [y, h] of [[3.0, 0.22], [4.4, 0.2], [5.6, 0.18], [6.6, 0.16], [7.35, 0.14]]) ctx.fillRect(tz - 0.72, y, 1.44, h);
      // main cables sweeping down from the tower top to both sides + suspenders
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.07;
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(tz + dir * 0.6, 7.45);
        ctx.quadraticCurveTo(tz + dir * 2.2, 3.2, tz + dir * 4.5, 3.1); ctx.stroke();
        ctx.lineWidth = 0.025;
        for (let k = 1; k < 8; k++) { const t = k / 8, zz = tz + dir * (0.6 + 3.9 * t); const yy = (1 - t) * (1 - t) * 7.45 + 2 * (1 - t) * t * 3.2 + t * t * 3.1; ctx.beginPath(); ctx.moveTo(zz, yy); ctx.lineTo(zz, 2.2); ctx.stroke(); }
        ctx.lineWidth = 0.07;
      }
      ctx.restore();
    };
    P(cg, 1);
    P(eg, ES);
    hg.save(); A.begin(hg, side, HS); hg.fillStyle = 'rgb(150,150,150)';
    for (let y = 2.4; y < 7.8; y += 0.55) for (let z = 13; z < 19.5; z += 0.08) hg.fillRect(z, y, 0.012, 0.012);
    hg.restore();
  }
  // emissive = logo light footprint: fade the fin painting from the root upward (multiply keeps alpha = 1)
  eg.save(); eg.globalCompositeOperation = 'multiply';
  for (const side of ['finL', 'finR']) {
    A.begin(eg, side, ES);
    const gr = eg.createLinearGradient(0, 1.5, 0, 7.5); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#8a8a8a'); gr.addColorStop(1, '#1a1a1a');
    eg.fillStyle = gr; eg.fillRect(12, 0.8, 8, 7.6);
  }
  eg.restore();

  // ---------------- wings & stabiliser: light grey, darker leading edges, walkway, markings
  for (const p of ['wT', 'wB', 'stT', 'stB']) {
    cg.save(); A.begin(cg, p);
    cg.fillStyle = '#c3c8cd'; cg.fillRect(-1, -25, 30, 50);
    cg.restore();
  }
  cg.save(); A.begin(cg, 'wT');
  // walkway outline near the root (on upper surface)
  cg.strokeStyle = '#2a2f35'; cg.lineWidth = 0.03;
  cg.beginPath(); cg.moveTo(2.2, 1.2); cg.lineTo(5.6, 1.9); cg.moveTo(2.2, -0.2); cg.lineTo(5.6, 0.2); cg.stroke();
  cg.fillStyle = '#6b737b'; cg.beginPath(); cg.arc(8.2, -0.6, 0.12, 0, 7); cg.fill();
  cg.restore();
  for (const p of ['wT', 'wB']) {
    hg.save(); A.begin(hg, p, HS);
    hg.strokeStyle = 'rgb(95,95,95)'; hg.lineWidth = 0.02;
    for (let x = 2.0; x < 17.2; x += 0.6) { hg.beginPath(); hg.moveTo(x, 6); hg.lineTo(x, -6); hg.stroke(); }
    hg.restore();
  }
  // sharklets: red with white tower mark on outer faces
  for (const p of ['shRo', 'shLo', 'shRi', 'shLi']) {
    cg.save(); A.begin(cg, p);
    cg.fillStyle = p.endsWith('o') ? red : '#c3c8cd'; cg.fillRect(2, -1, 5, 4);
    if (p.endsWith('o')) {
      cg.fillStyle = '#fff';
      cg.fillRect(4.35, 0.9, 0.09, 1.25); cg.fillRect(4.75, 0.9, 0.09, 1.25);
      cg.fillRect(4.3, 1.35, 0.58, 0.06); cg.fillRect(4.3, 1.75, 0.58, 0.06); cg.fillRect(4.32, 2.08, 0.54, 0.05);
    }
    cg.restore();
  }
  // nacelle: navy with a polished lip + red pinstripe + white tower logo both sides
  cg.save(); A.begin(cg, 'nac');
  cg.fillStyle = navy; cg.fillRect(-8, -1, 5, 8);
  cg.fillStyle = '#d9dde1'; cg.fillRect(-7.62, -1, 0.34, 8);      // inlet lip (metal)
  cg.fillStyle = red; cg.fillRect(-7.2, -1, 0.07, 8);
  for (const a of [Math.PI * 0.5, Math.PI * 1.5]) {
    cg.fillStyle = '#fff';
    cg.fillRect(-5.5, a - 0.35, 0.08, 0.7); cg.fillRect(-5.1, a - 0.35, 0.08, 0.7);
    cg.fillRect(-5.56, a - 0.12, 0.54, 0.04); cg.fillRect(-5.56, a + 0.12, 0.54, 0.04);
  }
  cg.fillStyle = '#3b4148'; cg.fillRect(-3.45, -1, 0.3, 8);      // fan nozzle trailing edge darker
  cg.restore();
  og.save(); A.begin(og, 'nac', OS); og.fillStyle = 'rgb(255,70,255)'; og.fillRect(-7.62, -1, 0.34, 8); og.restore();
  // spinner: black with white swirl
  cg.save(); A.begin(cg, 'spin');
  cg.fillStyle = '#16181b'; cg.fillRect(0, 0, 1, 1);
  cg.strokeStyle = '#f2f2f2'; cg.lineWidth = 0.05; cg.beginPath();
  for (let i = 0; i <= 60; i++) { const s = i / 60; const a = s * 0.5 + 0.1; i ? cg.lineTo(a, s) : cg.moveTo(a, s); }
  cg.stroke();
  cg.restore();
  // swatches
  A.paintSwatches(cg, 1, (s) => s.color);
  A.paintSwatches(og, OS, (s) => (s.metal ? 'rgb(255,80,255)' : s.rough ? `rgb(255,${s.rough},0)` : 'rgb(255,70,0)'));
  void R;
  return { col, hgt, orm, emi };
}
