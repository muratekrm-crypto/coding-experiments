// Airfield signs (FAA AC 150/5345-44): red mandatory runway-holding signs with white inscriptions
// ("28R-10L") and black/yellow taxiway location signs at every holding position, black runway
// distance-remaining signs every 1,000 ft. One InstancedMesh per airport with a canvas-generated atlas;
// internally lit at night.
import * as THREE from 'three';
import { runwayXZ } from './layout.js';

const FT = 0.3048;

/** Sign placements (pure): [{x, z, yaw, text, style: 'mandatory'|'location'|'distance', back?}] */
export function planSigns(layout) {
  const out = [];
  for (const h of layout.holds) {
    // left of the taxiing direction (toward the runway): (dz, -dx)
    const lx = h.dz;
    const lz = -h.dx;
    const off = h.w / 2 + 9;
    const yaw = Math.atan2(-h.dx, -h.dz); // sign face (+z local) toward the approaching aircraft
    out.push({ x: h.x + lx * off - h.dx * 1.5, z: h.z + lz * off - h.dz * 1.5, yaw, text: h.sign, style: 'mandatory' });
    if (h.taxiway) {
      const w = 0.5 + h.sign.length * 0.36;
      out.push({ x: h.x + lx * (off + w / 2 + 0.9) - h.dx * 1.5, z: h.z + lz * (off + w / 2 + 0.9) - h.dz * 1.5, yaw, text: h.taxiway, style: 'location' });
    }
  }
  // distance remaining signs, left side of end A's landing direction; back face serves end B
  for (const r of layout.runways) {
    if (r.length < 1500) continue;
    const kft = Math.floor(r.length / (1000 * FT));
    for (let k = 1; k < kft; k++) {
      const u = r.length - k * 1000 * FT; // k thousand feet remaining for A-traffic
      const p = runwayXZ(r, u, -(r.width / 2 + 17));
      const yaw = Math.atan2(-r.dx, -r.dz);
      const back = Math.round(u / (1000 * FT));
      if (back < 1) continue;
      out.push({ x: p.x, z: p.z, yaw, text: String(k), back: String(back), style: 'distance' });
    }
  }
  return out;
}

const STYLE = {
  mandatory: { bg: '#c8102e', fg: '#ffffff', border: '#000000' },
  location: { bg: '#111111', fg: '#ffd200', border: '#ffd200' },
  distance: { bg: '#111111', fg: '#ffffff', border: null },
};

/** Atlas: one cell per unique (style, text), 64 px tall. Returns {texture, rects: Map(key -> [u0,v0,u1,v1, aspect])}. */
function buildAtlas(entries) {
  const H = 64;
  const W = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  const g = canvas.getContext('2d');
  const font = `bold ${Math.round(H * 0.7)}px "DejaVu Sans Condensed", "Arial Narrow", "Liberation Sans Narrow", sans-serif`;
  g.font = font;
  const cells = [];
  let x = 0;
  let y = 0;
  for (const [key, { text, style }] of entries) {
    const tw = g.measureText(text).width;
    const w = Math.ceil(Math.max(tw + H * 0.5, H * 0.9));
    if (x + w > W) {
      x = 0;
      y += H + 2;
    }
    cells.push({ key, text, style, x, y, w });
    x += w + 2;
  }
  canvas.height = THREE.MathUtils.ceilPowerOfTwo(y + H + 2);
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rects = new Map();
  for (const c of cells) {
    const s = STYLE[c.style];
    g.fillStyle = s.bg;
    g.fillRect(c.x, c.y, c.w, H);
    if (s.border) {
      g.strokeStyle = s.border;
      g.lineWidth = 4;
      g.strokeRect(c.x + 4, c.y + 4, c.w - 8, H - 8);
    }
    g.fillStyle = s.fg;
    if (c.style === 'mandatory') {
      g.lineWidth = 5;
      g.strokeStyle = '#000';
      g.strokeText(c.text, c.x + c.w / 2, c.y + H / 2 + 2);
    }
    g.fillText(c.text, c.x + c.w / 2, c.y + H / 2 + 2);
    rects.set(c.key, [c.x / W, 1 - (c.y + H) / canvas.height, (c.x + c.w) / W, 1 - c.y / canvas.height, c.w / H]);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, rects };
}

/** Box with a face attribute: 1 = front (+z), 2 = back (-z), 0 = sides. Size 1x1x1. */
function signBox() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const face = new Float32Array(24);
  for (let i = 16; i < 20; i++) face[i] = 1;
  for (let i = 20; i < 24; i++) face[i] = 2;
  g.setAttribute('aFace', new THREE.BufferAttribute(face, 1));
  g.translate(0, 0.5, 0);
  return g;
}

export function createSigns(layout, uniforms) {
  const plan = planSigns(layout);
  if (!plan.length || typeof document === 'undefined') return null;
  const entries = new Map();
  for (const p of plan) {
    entries.set(`${p.style}|${p.text}`, { text: p.text, style: p.style });
    if (p.back) entries.set(`${p.style}|${p.back}`, { text: p.back, style: p.style });
  }
  const atlas = buildAtlas(entries);
  const n = plan.length;
  const front = new Float32Array(n * 4);
  const back = new Float32Array(n * 4);
  const geometry = signBox();
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, map: atlas.texture });
  material.name = 'airport-signs';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aFace;\nattribute vec4 aFront;\nattribute vec4 aBack;\nvarying float vFace;',
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vFace = aFace;
        #ifdef USE_MAP
        vec4 rr = aFace > 1.5 ? aBack : aFront;
        vMapUv = mix(rr.xy, rr.zw, uv);
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vFace;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (vFace < 0.5) diffuseColor.rgb = vec3(0.06);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vFace > 0.5) totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.9;`,
      );
  };
  material.customProgramCacheKey = () => 'airport-signs-v1';
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const y0 = layout.elevation;
  plan.forEach((sg, i) => {
    const rf = atlas.rects.get(`${sg.style}|${sg.text}`);
    const rb = sg.back ? atlas.rects.get(`${sg.style}|${sg.back}`) : rf;
    front.set(rf.slice(0, 4), i * 4);
    back.set(rb.slice(0, 4), i * 4);
    const hgt = sg.style === 'distance' ? 1.25 : 1.0;
    const w = Math.max(rf[4], rb[4]) * hgt;
    q.setFromAxisAngle(up, sg.yaw);
    p.set(sg.x, y0 + 0.35, sg.z);
    s.set(w, hgt, 0.32);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  geometry.setAttribute('aFront', new THREE.InstancedBufferAttribute(front, 4));
  geometry.setAttribute('aBack', new THREE.InstancedBufferAttribute(back, 4));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = `signs-${layout.code}`;
  mesh.castShadow = true;
  return mesh;
}
