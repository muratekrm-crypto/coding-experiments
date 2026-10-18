// Terrain material: a MeshStandardMaterial whose vertex stage displaces CDLOD grid instances from
// the height textures and whose fragment stage shades the satellite imagery + land-cover detail
// (shaders.js). Built-in material + onBeforeCompile so three's lights, shadows, log depth and the
// env system's fog chunks keep working.
import * as THREE from 'three';
import { gridUniformsGLSL, gridFunctionsGLSL, VERTEX_PARS, VERTEX_MAIN, FRAGMENT_PARS } from './shaders.js';
import { BLEND_TEXELS } from './heightfield.js';

/** Sun direction of the Sentinel-2 overpass (~10:45 local solar time, late summer, 37.7 N). */
const SUN_BAKED = (() => {
  const az = THREE.MathUtils.degToRad(152);
  const el = THREE.MathUtils.degToRad(50);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
})();

const boundsVec = (b) => new THREE.Vector4(b.minX, b.minZ, 1 / (b.maxX - b.minX), 1 / (b.maxZ - b.minZ));

/** R32F height texture of one grid (texelFetch only: exact, matches getHeight()). */
export function createHeightTexture(grid) {
  const t = new THREE.DataTexture(grid.data, grid.width, grid.height, THREE.RedFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.name = `terrain-height-${grid.name}`;
  t.needsUpdate = true;
  return t;
}

/**
 * Linear, mip-mapped RGBA data texture (shading maps, land cover): RGBA8 from a Uint8Array, RGBA4
 * (UNSIGNED_SHORT_4_4_4_4, jobs.js packRGBA4) from a Uint16Array.
 */
export function createDataTexture(data, width, height, name, anisotropy = 4) {
  const packed = data instanceof Uint16Array;
  const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, packed ? THREE.UnsignedShort4444Type : THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.unpackAlignment = packed ? 2 : 4; // RGBA4 rows of an odd width are not 4-byte aligned
  t.colorSpace = THREE.NoColorSpace;
  t.name = name;
  t.needsUpdate = true;
  return t;
}

/**
 * Shared uniforms of the terrain materials.
 * @param {{grids:object[], heightTextures:THREE.Texture[], shadingTextures:THREE.Texture[], nodeTexture:THREE.Texture,
 *          detailTexture:THREE.Texture, canopyTexture?:THREE.Texture, grassTexture?:THREE.Texture,
 *          root:{x:number,z:number}}} o
 */
export function createTerrainUniforms(o) {
  const u = {
    tNodes: { value: o.nodeTexture },
    uSelCam: { value: new THREE.Vector3() },
    uRoot: { value: new THREE.Vector2(o.root.x, o.root.z) },
    tImgHi: { value: null },
    tImgBase: { value: null },
    tImgFar: { value: null },
    tLcHi: { value: null },
    tLcBase: { value: null },
    tDetail: { value: o.detailTexture },
    tCanopy: { value: o.canopyTexture ?? o.detailTexture },
    tGrass: { value: o.grassTexture ?? o.detailTexture },
    uCanopyShadowMean: { value: 0 },
    uSunXZ: { value: new THREE.Vector3(0, -1, 1) },
    uSunShare: { value: 0 },
    uWB: { value: new THREE.Vector3(1, 1, 1) },
    uInvTone: { value: 0 },
    uImgGain: { value: 1 },
    uImgHiB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgBaseB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgFarB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uLcHiB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uLcBaseB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uHave: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHaveFar: { value: 0 },
    uCoastCut: { value: 0 },
    uNight: { value: 0 },
    uSunBaked: { value: SUN_BAKED.clone() },
    uDetail: { value: 1 },
    uDebug: { value: 0 },
  };
  o.grids.forEach((g, k) => {
    u[`tH${k}`] = { value: o.heightTextures[k] };
    u[`tN${k}`] = { value: o.shadingTextures[k] };
    u[`uG${k}`] = { value: new THREE.Vector4(g.minX, g.minZ, 1 / g.spacing, BLEND_TEXELS) };
    u[`uGS${k}`] = { value: new THREE.Vector4(g.width, g.height, 1 / g.width, 1 / g.height) };
  });
  return u;
}

/** Points a raster slot ('ImgHi' | 'ImgBase' | 'ImgFar' | 'LcHi' | 'LcBase') at a texture + bounds. */
export function setRaster(uniforms, slot, texture, bounds) {
  uniforms[`t${slot}`].value = texture;
  uniforms[`u${slot}B`].value.copy(boundsVec(bounds));
  const have = uniforms.uHave.value;
  const on = texture ? 1 : 0;
  if (slot === 'ImgHi') have.x = on;
  else if (slot === 'ImgBase') have.y = on;
  else if (slot === 'LcHi') have.z = on;
  else if (slot === 'LcBase') have.w = on;
  else if (slot === 'ImgFar') uniforms.uHaveFar.value = on;
}

/**
 * One terrain material (the full- and half-density meshes each get one: they differ only in
 * uNodeOffset, and a uniform shared by consecutive draws of the SAME material is not re-uploaded).
 */
export function createTerrainMaterial(uniforms, nGrids, nodeOffset = 0) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, fog: true });
  mat.name = 'terrain';
  const offset = { value: nodeOffset };
  mat.userData.nodeOffset = offset;
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.uNodeOffset = offset;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${gridUniformsGLSL(nGrids)}\n${gridFunctionsGLSL(nGrids, { withHeight: true })}\n${VERTEX_PARS}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', VERTEX_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${gridUniformsGLSL(nGrids)}\n${gridFunctionsGLSL(nGrids, { withHeight: true, withShading: true })}\n${FRAGMENT_PARS}`,
      )
      .replace('#include <map_fragment>', 'terrainSurface();\n\tdiffuseColor.rgb *= tAlbedo;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n\tnormal = normalize((viewMatrix * vec4(tNormalW, 0.0)).xyz);\n\tnonPerturbedNormal = normal;',
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += tEmissive;')
      .replace('#include <opaque_fragment>', 'outgoingLight = tStrawLit(outgoingLight, tStrawK);\n\t#include <opaque_fragment>')
      // the satellite imagery already contains the real ground's sheen and sky light: keep only a
      // little of the material's own specular (it showed as a blue veil over the land)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.directSpecular *= tSpec;\n\treflectedLight.indirectSpecular *= tSpec;');
  };
  mat.customProgramCacheKey = () => `sfsim-terrain-${nGrids}`;
  return mat;
}
