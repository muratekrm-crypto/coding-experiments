// PBR material tuning for converted FlightGear models (agent M).
// glTF materials from tools/M carry extras (userData): part, tex, effect, glass, reflection, lightmap,
// vertexColors, state, display, plus per-aircraft rules (clearcoat, roughness, metalness, polygonOffset…).
// Goal: MSFS-like look — glossy clear-coated paint, reflective transparent glass, rough tyres/interior,
// normal maps where FlightGear provides them, HDR-capable emissive for lights and backlit panels.
import * as THREE from 'three';

/** Per-aircraft look (texture-name regexes). */
const LOOKS = {
  c172p: {
    paint: /^(fuselage|wing|tail)\.png$/i, paintRough: 0.34, clearcoat: 1.0, clearcoatRoughness: 0.07,
    glassTint: [0.86, 0.92, 0.9], glassOpacity: 0.16,
  },
  a320: {
    paint: /fuselage|engine|CFM|sharklet|wing|stab|Fuse-Main/i, paintRough: 0.3, clearcoat: 1.0, clearcoatRoughness: 0.05,
    glassTint: [0.55, 0.62, 0.62], glassOpacity: 0.55,
  },
  f16: {
    paint: /^(f16|texture|\d\d-\d\d\d\d)\.(png|jpg)$|Liveries/i, paintRough: 0.58, clearcoat: 0.0, clearcoatRoughness: 0.4,
    glassTint: [0.95, 0.85, 0.55], glassOpacity: 0.22,
  },
};

export function tuneMaterial(src, { typeId, maxAniso = 4, part = 'exterior', meta } = {}) {
  const ex = src.userData || {};
  const look = LOOKS[typeId] || LOOKS.c172p;
  const tex = ex.tex || '';
  const isGlass = !!(ex.glass || ex.kind === 'glass' || (src.transparent && !src.map && src.opacity < 0.9 && !ex.state));
  const isPaint = part !== 'cockpit' && !isGlass && look.paint.test(tex) && src.roughness < 0.62 && !src.transparent;
  let mat = src;
  if (isGlass) {
    mat = new THREE.MeshPhysicalMaterial({
      name: src.name, color: new THREE.Color(...(ex.color || look.glassTint)), roughness: 0.04, metalness: 0,
      map: src.map || null, transparent: true, opacity: ex.opacity ?? (part === 'cockpit' ? look.glassOpacity * 0.5 : look.glassOpacity),
      depthWrite: false, side: src.side, envMapIntensity: 1.4, specularIntensity: 1, ior: 1.52,
      vertexColors: false,
    });
    mat.premultipliedAlpha = true;
    patchGlass(mat);
    mat.userData = { ...ex, glass: true };
    src.dispose();
  } else if (isPaint || ex.clearcoat) {
    mat = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(mat, src);
    mat.roughness = ex.roughness ?? Math.min(src.roughness, look.paintRough);
    mat.clearcoat = ex.clearcoat ?? look.clearcoat;
    mat.clearcoatRoughness = ex.clearcoatRoughness ?? look.clearcoatRoughness;
    mat.envMapIntensity = ex.envMapIntensity ?? 1.0;
    mat.userData = { ...ex, paint: true };
    src.dispose();
  } else {
    mat.envMapIntensity = ex.envMapIntensity ?? (part === 'cockpit' ? 0.6 : 0.9);
  }
  if (/^prop/i.test(tex) || /^prop/i.test(src.name || '')) { mat.roughness = 1; mat.metalness = 0; mat.envMapIntensity = 0.15; }
  if (ex.metalness !== undefined) mat.metalness = ex.metalness;
  if (ex.roughness !== undefined && !isGlass) mat.roughness = ex.roughness;
  // textures: anisotropy + colour spaces (GLTFLoader already sets sRGB for colour maps)
  for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap']) {
    const t = mat[k];
    if (t) { t.anisotropy = maxAniso; }
  }
  if (mat.normalMap) mat.normalScale.set(0.8, 0.8);
  // emissive: AC-emissive parts glow a bit; lightmaps start dark (driven at runtime)
  if (ex.lightmap) { mat.emissive.setRGB(1, 0.93, 0.8); mat.emissiveIntensity = 0; }
  else if (ex.emissiveFromAC) { mat.emissiveIntensity = ex.emissiveScale ?? 1.0; if (!mat.emissiveMap && mat.map) mat.emissiveMap = mat.map; }
  if (ex.polygonOffset) { mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2; }
  if (mat.transparent && !isGlass) mat.depthWrite = false;
  if (mat.alphaTest > 0) mat.transparent = false;
  mat.userData = { ...ex, ...(mat.userData || {}) };
  return mat;
}

/** Reflections on glass must not be scaled by opacity: premultiplied output rgb = diffuse*a + specular. */
function patchGlass(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    prev?.call(mat, shader, r);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        float glassA = diffuseColor.a;
        vec3 glassRGB = totalDiffuse * glassA + totalSpecular + totalEmissiveRadiance;
        float spec = clamp(dot(totalSpecular, vec3(0.3333)), 0.0, 1.0);
        gl_FragColor = vec4(glassRGB, clamp(glassA + spec * 0.5, 0.0, 1.0));`)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  mat.customProgramCacheKey = () => 'M-glass';
}
