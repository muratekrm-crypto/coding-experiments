// F — apt.dat taxiway signs (row 20) as lit sign boxes: mandatory (red/white), location (black/yellow),
// direction (yellow/black), distance remaining (black/white). One atlas texture, one draw call.
import * as THREE from 'three';

const STYLE = {
  Y: { bg: '#f2b705', fg: '#101010' }, R: { bg: '#b8141c', fg: '#ffffff', outline: '#000' },
  L: { bg: '#0c0c0c', fg: '#f2c200', border: '#f2c200' }, B: { bg: '#0c0c0c', fg: '#ffffff' },
};
const ROW = 64, COLW = 1024, ROWS = 32;
const HEIGHT = { 1: 0.62, 2: 0.8, 3: 1.0, 4: 1.2, 5: 0.8 };

function cellWidth(g) { if (g === '|') return 0.14; if (g.startsWith('^')) return 0.95; if (g === '-' ) return 0.45; if (g === '.' || g === ',') return 0.3; if (g.startsWith('{')) return 1.0; return 0.62; }

function drawArrow(c, x, w, code, fg) {
  const cx = x + w / 2, cy = ROW / 2, s = ROW * 0.34;
  const d = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0], lu: [-0.707, -0.707], ru: [0.707, -0.707], ld: [-0.707, 0.707], rd: [0.707, 0.707] }[code.slice(1)] || [1, 0];
  c.save(); c.translate(cx, cy); c.rotate(Math.atan2(d[1], d[0]));
  c.fillStyle = fg; c.beginPath();
  c.moveTo(s, 0); c.lineTo(s * 0.1, -s * 0.72); c.lineTo(s * 0.1, -s * 0.26); c.lineTo(-s, -s * 0.26); c.lineTo(-s, s * 0.26); c.lineTo(s * 0.1, s * 0.26); c.lineTo(s * 0.1, s * 0.72);
  c.closePath(); c.fill(); c.restore();
}

function drawFace(c, x0, y0, cells) {
  let x = x0;
  const total = cells.reduce((a, [, g]) => a + cellWidth(g) * ROW, 0);
  c.save(); c.translate(0, y0);
  // group consecutive L cells for the location border
  for (let i = 0; i < cells.length; i++) {
    const [st, g] = cells[i], S = STYLE[st] || STYLE.Y, w = cellWidth(g) * ROW;
    c.fillStyle = g === '|' ? (st === 'L' ? '#0c0c0c' : '#101010') : S.bg; c.fillRect(x, 0, w + 0.5, ROW);
    if (g === '|') { c.fillStyle = st === 'Y' ? '#101010' : st === 'L' ? '#f2c200' : '#fff'; c.fillRect(x + w * 0.3, ROW * 0.08, w * 0.4, ROW * 0.84); }
    else if (g.startsWith('^')) drawArrow(c, x, w, g, S.fg);
    else if (!g.startsWith('{')) {
      c.font = `bold ${Math.round(ROW * 0.78)}px "DejaVu Sans Condensed", "Arial Narrow", Arial, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (S.outline) { c.lineWidth = 4; c.strokeStyle = S.outline; c.strokeText(g, x + w / 2, ROW * 0.54, w * 0.95); }
      c.fillStyle = S.fg; c.fillText(g, x + w / 2, ROW * 0.54, w * 0.95);
    }
    if (st === 'L') { c.strokeStyle = STYLE.L.border; c.lineWidth = 4; const prevL = i > 0 && cells[i - 1][0] === 'L', nextL = i < cells.length - 1 && cells[i + 1][0] === 'L';
      c.beginPath(); c.moveTo(x, 4); c.lineTo(x + w, 4); c.moveTo(x, ROW - 4); c.lineTo(x + w, ROW - 4);
      if (!prevL) { c.moveTo(x + 4, 4); c.lineTo(x + 4, ROW - 4); } if (!nextL) { c.moveTo(x + w - 4, 4); c.lineTo(x + w - 4, ROW - 4); } c.stroke(); }
    x += w;
  }
  c.restore();
  return total;
}

export function buildSigns(engine, signs, ground) {
  if (!signs.length) return null;
  const cv = document.createElement('canvas'); cv.width = COLW * 2; cv.height = ROW * ROWS;
  const c = cv.getContext('2d');
  c.fillStyle = '#141414'; c.fillRect(0, 0, cv.width, cv.height);
  let slot = 1;   // slot 0 = plain dark (box sides, blank backs)
  const faces = [];
  const place = (cells) => {
    if (!cells.length || slot >= ROWS * 2) return null;
    const col = slot % 2, row = Math.floor(slot / 2); slot++;
    const wpx = Math.min(COLW, drawFace(c, col * COLW, row * ROW, cells));
    return { u0: (col * COLW) / cv.width, u1: (col * COLW + wpx) / cv.width, v0: 1 - ((row + 1) * ROW) / cv.height, v1: 1 - (row * ROW) / cv.height, w: wpx / ROW };
  };
  const dark = { u0: 0.001, u1: 0.01, v0: 1 - (ROW - 2) / cv.height, v1: 1 - 2 / cv.height };
  const pos = [], nrm = [], uv = [], idx = [];
  const quad = (p0, p1, p2, p3, n, r) => {
    const b = pos.length / 3;
    pos.push(...p0, ...p1, ...p2, ...p3); for (let k = 0; k < 4; k++) nrm.push(...n);
    uv.push(r.u0, r.v0, r.u1, r.v0, r.u1, r.v1, r.u0, r.v1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const s of signs) {
    const fr = place(s.front), bk = place(s.back);
    const H = HEIGHT[s.size] || 0.9, Wd = Math.max(fr?.w || 1, bk?.w || 1) * H, T = 0.22;
    const h = (s.hdg * Math.PI) / 180, fx = Math.sin(h), fz = -Math.cos(h);   // viewer's forward
    const nx = -fx, nz = -fz;                                                  // front face normal
    const rx = -nz, rz = nx;   // along the board (to the viewer's right)
    const y0 = ground(s.x, s.z) + 0.45, y1 = y0 + H;
    const P = (a, b, y) => [s.x + rx * a + nx * b, y, s.z + rz * a + nz * b];
    const hw = Wd / 2;
    // front (faces the viewer): left→right as seen by the viewer = -r ... +r? viewer looks along f; right of viewer = (cos h, sin h)
    const vr = [Math.cos(h), Math.sin(h)];
    const Q = (a, b, y) => [s.x + vr[0] * a + nx * b, y, s.z + vr[1] * a + nz * b];
    quad(Q(-hw, T / 2, y0), Q(hw, T / 2, y0), Q(hw, T / 2, y1), Q(-hw, T / 2, y1), [nx, 0, nz], fr || dark);
    quad(Q(hw, -T / 2, y0), Q(-hw, -T / 2, y0), Q(-hw, -T / 2, y1), Q(hw, -T / 2, y1), [-nx, 0, -nz], bk || dark);
    quad(Q(-hw, -T / 2, y1), Q(-hw, T / 2, y1), Q(hw, T / 2, y1), Q(hw, -T / 2, y1), [0, 1, 0], dark);
    quad(Q(-hw, -T / 2, y0), Q(-hw, T / 2, y0), Q(-hw, T / 2, y1), Q(-hw, -T / 2, y1), [-vr[0], 0, -vr[1]], dark);
    quad(Q(hw, T / 2, y0), Q(hw, -T / 2, y0), Q(hw, -T / 2, y1), Q(hw, T / 2, y1), [vr[0], 0, vr[1]], dark);
    // legs
    for (const a of [-hw * 0.7, hw * 0.7]) {
      const g0 = y0 - 0.45;
      quad(Q(a - 0.04, 0.04, g0), Q(a + 0.04, 0.04, g0), Q(a + 0.04, 0.04, y0), Q(a - 0.04, 0.04, y0), [nx, 0, nz], dark);
      quad(Q(a + 0.04, -0.04, g0), Q(a - 0.04, -0.04, g0), Q(a - 0.04, -0.04, y0), Q(a + 0.04, -0.04, y0), [-nx, 0, -nz], dark);
    }
    void P;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55, metalness: 0 });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'airport-signs'; mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, count: signs.length, update() { mat.emissiveIntensity = 0.3 * engine.env.nightFactor; } };
}
