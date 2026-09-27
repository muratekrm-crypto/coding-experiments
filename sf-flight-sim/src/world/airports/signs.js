// Airfield signs in ONE draw call: mandatory runway-holding-position signs (white on red,
// e.g. "10L-28R" with the designators ordered by the side each threshold lies on) beside every
// hold line, and runway distance-remaining signs (white numerals on black, thousands of feet)
// along the runways. Faces come from a canvas atlas; signs are internally lit at night.
import * as THREE from 'three';

const FT = 0.3048;

/** Build the text atlas: returns { texture, uv(label) → [u0, v0, u1, v1], aspect(label) }. */
function buildAtlas(labels, renderer) {
  const cellW = 256;
  const cellH = 64;
  const cols = 4;
  const rows = Math.ceil((labels.length + 1) / cols);
  const c = document.createElement('canvas');
  c.width = cellW * cols;
  c.height = THREE.MathUtils.ceilPowerOfTwo(cellH * rows);
  const g = c.getContext('2d');
  g.fillStyle = '#333';
  g.fillRect(0, 0, c.width, c.height);
  const map = new Map();
  const place = (i) => [(i % cols) * cellW, Math.floor(i / cols) * cellH];
  labels.forEach((l, i) => {
    const [x, y] = place(i);
    const red = l.kind === 'hold';
    g.fillStyle = red ? '#c8102e' : '#111';
    g.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
    g.font = `bold ${red ? 40 : 46}px "Arial Narrow", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = Math.min(g.measureText(l.text).width + 24, cellW - 8);
    if (red) {
      // white outline box around the legend
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.strokeRect(x + (cellW - tw) / 2, y + 7, tw, cellH - 14);
    }
    g.fillStyle = '#fff';
    g.fillText(l.text, x + cellW / 2, y + cellH / 2 + 2, cellW - 20);
    map.set(l.key, { x, y, tw: tw / cellW });
  });
  // solid dark cell for backs / frames
  const [bx, by] = place(labels.length);
  g.fillStyle = '#2a2a2a';
  g.fillRect(bx, by, cellW, cellH);
  map.set('__back', { x: bx, y: by, tw: 1 });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  tex.flipY = false;
  const uv = (key) => {
    const m = map.get(key);
    const pad = (1 - m.tw) / 2;
    return [(m.x + pad * cellW) / c.width, m.y / c.height, (m.x + (1 - pad) * cellW) / c.width, (m.y + cellH) / c.height];
  };
  return { texture: tex, uv };
}

/** Collect sign definitions (pure data; also used by tests). */
export function collectSigns({ strips, data, surfaces }) {
  const signs = [];
  // --- holding position signs -----------------------------------------------------------------
  for (const [name, ap] of Object.entries(data)) {
    const surf = surfaces[name];
    for (const h of ap.holds) {
      const strip = strips.find((s) => s.airport === name && s.ref === h.rwy);
      if (!strip) continue;
      const left = { x: h.dz, z: -h.dx }; // left of an aircraft heading toward the runway
      const off = h.w / 2 + 7;
      const x = h.x + left.x * off - h.dx * 1.5;
      const z = h.z + left.z * off - h.dz * 1.5;
      if (surf.sample(x, z)) continue;
      // designator order: the threshold lying to the viewer's left comes first
      const [eA, eB] = strip.ends;
      const aLeft = (strip.a.x - h.x) * left.x + (strip.a.z - h.z) * left.z > (strip.b.x - h.x) * left.x + (strip.b.z - h.z) * left.z;
      const text = aLeft ? `${eA.id}-${eB.id}` : `${eB.id}-${eA.id}`;
      signs.push({ kind: 'hold', text, x, z, y: ap.elevation, face: { x: -h.dx, z: -h.dz }, height: 0.95, charW: 0.42 });
    }
  }
  // --- distance remaining signs (left side for travel A→B; back face shows B→A) -------------------
  for (const s of strips) {
    if (s.lengthM < 1500) continue;
    const surf = surfaces[s.airport];
    const left = { x: s.u.z, z: -s.u.x };
    const lenFt = s.lengthM / FT;
    for (let k = 1; k * 1000 < lenFt; k++) {
      const t = s.lengthM - k * 1000 * FT; // position where k thousand ft remain (A→B)
      const off = s.widthM / 2 + 22;
      const x = s.a.x + s.u.x * t + left.x * off;
      const z = s.a.z + s.u.z * t + left.z * off;
      if (surf.sample(x, z) || surf.sample(x + s.u.x * 8, z + s.u.z * 8) || surf.sample(x - s.u.x * 8, z - s.u.z * 8)) continue;
      const back = Math.round(t / FT / 1000); // thousands of feet remaining for travel B→A
      signs.push({
        kind: 'drs',
        text: String(k),
        backText: back >= 1 ? String(back) : null,
        x,
        z,
        y: s.elevation,
        face: { x: -s.u.x, z: -s.u.z },
        height: 1.4,
        charW: 0.95,
      });
    }
  }
  return signs;
}

/** Build the merged sign mesh. */
export function buildSigns({ strips, data, surfaces, shared, renderer }) {
  const signs = collectSigns({ strips, data, surfaces });
  const labels = new Map();
  const addLabel = (kind, text) => {
    const key = `${kind}:${text}`;
    if (!labels.has(key)) labels.set(key, { key, kind, text });
    return key;
  };
  for (const s of signs) {
    s.key = addLabel(s.kind, s.text);
    if (s.backText) s.backKey = addLabel(s.kind, s.backText);
  }
  const atlas = buildAtlas([...labels.values()], renderer);
  const pos = [];
  const nrm = [];
  const uvs = [];
  const quad = (p0, p1, p2, p3, n, uv) => {
    // p0 bottom-left, p1 bottom-right, p2 top-right, p3 top-left (as seen from the front)
    const [u0, v0, u1, v1] = uv;
    const V = [p0, p1, p2, p0, p2, p3];
    const U = [[u0, v1], [u1, v1], [u1, v0], [u0, v1], [u1, v0], [u0, v0]];
    for (let i = 0; i < 6; i++) {
      pos.push(...V[i]);
      nrm.push(n.x, 0, n.z);
      uvs.push(...U[i]);
    }
  };
  const backUv = atlas.uv('__back');
  for (const s of signs) {
    const width = Math.max(1.2, s.text.length * s.charW + 0.5);
    // the viewer looks along -face; right of a direction v is (-v.z, v.x) → (face.z, -face.x)
    const right = { x: s.face.z, z: -s.face.x };
    const hw = width / 2;
    const y0 = s.y + 0.45;
    const y1 = y0 + s.height;
    const d = 0.15; // half thickness
    // point `off` meters toward the viewer (front) and `along` meters to the viewer's right
    const at = (off, along, y) => [s.x + right.x * along + s.face.x * off, y, s.z + right.z * along + s.face.z * off];
    // front (faces the viewer: normal = face)
    quad(at(d, -hw, y0), at(d, hw, y0), at(d, hw, y1), at(d, -hw, y1), s.face, atlas.uv(s.key));
    // back
    const nb = { x: -s.face.x, z: -s.face.z };
    quad(at(-d, hw, y0), at(-d, -hw, y0), at(-d, -hw, y1), at(-d, hw, y1), nb, s.backKey ? atlas.uv(s.backKey) : backUv);
    // top + ends
    quad(at(d, -hw, y1), at(d, hw, y1), at(-d, hw, y1), at(-d, -hw, y1), { x: 0, z: 0 }, backUv);
    quad(at(-d, -hw, y0), at(d, -hw, y0), at(d, -hw, y1), at(-d, -hw, y1), { x: -right.x, z: -right.z }, backUv);
    quad(at(d, hw, y0), at(-d, hw, y0), at(-d, hw, y1), at(d, hw, y1), right, backUv);
    // legs
    for (const a of [-hw * 0.6, hw * 0.6]) {
      quad(at(0.02, a - 0.05, s.y), at(0.02, a + 0.05, s.y), at(0.02, a + 0.05, y0), at(0.02, a - 0.05, y0), s.face, backUv);
      quad(at(-0.02, a + 0.05, s.y), at(-0.02, a - 0.05, s.y), at(-0.02, a - 0.05, y0), at(-0.02, a + 0.05, y0), nb, backUv);
    }
  }
  // fix normals of the top faces (pushed as 0,0,0)
  for (let i = 0; i < nrm.length; i += 3) if (nrm[i] === 0 && nrm[i + 2] === 0) nrm[i + 1] = 1;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({
    map: atlas.texture,
    emissiveMap: atlas.texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
    roughness: 0.6,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'airfield-signs';
  mesh.castShadow = true;
  return {
    mesh,
    count: signs.length,
    update() {
      mat.emissiveIntensity = 0.05 + shared.night.value * 0.9;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      atlas.texture.dispose();
    },
  };
}
