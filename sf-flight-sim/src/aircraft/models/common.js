// Finalisation shared by all models: textures -> materials -> skinned meshes, disposal.
import * as THREE from 'three';
import { createMaterials } from '../materials.js';

export function finalize(builder, atlas, renderer, { glassColor, glassOpacity } = {}) {
  const tex = atlas.textures(renderer);
  const mats = createMaterials(tex, { glassColor, glassOpacity });
  const built = builder.build(mats);
  const { ext, glass, int } = built.meshes;
  if (ext) {
    ext.castShadow = true;
    ext.receiveShadow = true;
  }
  if (glass) {
    glass.castShadow = false;
    glass.receiveShadow = false;
    glass.renderOrder = 2;
  }
  if (int) {
    int.visible = false;
    int.castShadow = false;
    int.receiveShadow = false;
  }
  const extras = [];
  return {
    ...built,
    materials: mats,
    textures: tex,
    extras,
    dispose() {
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const t of Object.values(tex)) t.dispose();
      built.skeleton.dispose();
      for (const e of extras) {
        e.geometry?.dispose();
        e.material?.map?.dispose();
        e.material?.dispose();
      }
    },
  };
}

/** Semi-transparent motion-blurred propeller disc (texture drawn once). */
export function propDisc(radius, { blades = 2, tipColors = ['#c8202b', '#f2f2f2', '#c8202b'], hubRadius = 0.12 } = {}) {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const cx = S / 2;
  const R = S / 2 - 1;
  const hub = (hubRadius / radius) * R;
  // blur body
  const g = c.createRadialGradient(cx, cx, hub, cx, cx, R);
  g.addColorStop(0, 'rgba(30,30,30,0.0)');
  g.addColorStop(0.15, 'rgba(30,30,30,0.35)');
  g.addColorStop(0.7, 'rgba(40,40,40,0.28)');
  g.addColorStop(0.86, 'rgba(40,40,40,0.18)');
  g.addColorStop(1, 'rgba(40,40,40,0.0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(cx, cx, R, 0, Math.PI * 2);
  c.fill();
  // tip ring (painted tips blur into rings)
  const rings = tipColors.length;
  for (let i = 0; i < rings; i++) {
    const r0 = R * (0.86 + (i * 0.13) / rings);
    const r1 = R * (0.86 + ((i + 1) * 0.13) / rings);
    c.strokeStyle = tipColors[i];
    c.globalAlpha = 0.33;
    c.lineWidth = r1 - r0;
    c.beginPath();
    c.arc(cx, cx, (r0 + r1) / 2, 0, Math.PI * 2);
    c.stroke();
  }
  // faint "strobing" blade ghosts
  c.globalAlpha = 0.22;
  c.fillStyle = '#1a1a1a';
  for (let b = 0; b < blades; b++) {
    c.save();
    c.translate(cx, cx);
    c.rotate((b / blades) * Math.PI * 2);
    c.beginPath();
    c.moveTo(-4, -hub);
    c.quadraticCurveTo(-11, -R * 0.5, -3, -R * 0.97);
    c.lineTo(3, -R * 0.97);
    c.quadraticCurveTo(11, -R * 0.5, 4, -hub);
    c.fill();
    c.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: 0,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), mat);
  mesh.name = 'prop-disc';
  mesh.renderOrder = 3;
  mesh.castShadow = false;
  return mesh;
}

export const D2R = Math.PI / 180;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** piecewise-linear function through [[x, y], ...] */
export function pl(points) {
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (x <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
    }
    return points[points.length - 1][1];
  };
}
