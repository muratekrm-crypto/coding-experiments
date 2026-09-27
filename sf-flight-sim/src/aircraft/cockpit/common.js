// Shared helpers for the cockpit builders.
import * as THREE from 'three';

/** Standard interior materials. */
export function interiorMaterials({ map, panelTex, name }) {
  const interior = new THREE.MeshStandardMaterial({
    name: `${name}-interior`,
    map,
    roughness: 0.85,
    metalness: 0.05,
    alphaTest: 0.5,
    envMapIntensity: 0.6,
  });
  const panel = new THREE.MeshStandardMaterial({
    name: `${name}-panel`,
    map: panelTex,
    emissive: new THREE.Color(1, 1, 1),
    emissiveMap: panelTex,
    emissiveIntensity: 0.4,
    roughness: 0.55,
    metalness: 0.1,
  });
  return { interior, panel };
}

/** CanvasTexture helper (sRGB, mipmapped, anisotropic). */
export function canvasTexture(canvas, renderer, { mipmaps = true } = {}) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  t.generateMipmaps = mipmaps;
  t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

/** Cuts polygons (model-space points in a Region) out of the colour canvas (alpha = 0). */
export function cutWindows(region, polys) {
  region.paint((g) => {
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (const pts of polys) {
      region.path(g, pts);
      g.fillStyle = '#000';
      g.fill();
    }
    g.restore();
  });
}
