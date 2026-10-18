// Terrain material: a MeshStandardMaterial whose vertex stage displaces CDLOD grid instances from
// the height atlas and whose fragment stage shades the satellite imagery + land-cover detail
// (shaders.js). Built-in material + onBeforeCompile so three's lights, shadows, log depth and the
// env system's fog chunks keep working.
import * as THREE from 'three';
import { gridUniformsGLSL, gridFunctionsGLSL, VERTEX_PARS, VERTEX_MAIN, FRAGMENT_PARS, samplerPlan } from './shaders.js';
import { BLEND_TEXELS } from './heightfield.js';

/** Sun direction of the Sentinel-2 overpass (~10:45 local solar time, late summer, 37.7 N). */
const SUN_BAKED = (() => {
  const az = THREE.MathUtils.degToRad(152);
  const el = THREE.MathUtils.degToRad(50);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
})();

const boundsVec = (b) => new THREE.Vector4(b.minX, b.minZ, 1 / (b.maxX - b.minX), 1 / (b.maxZ - b.minZ));

/** R16F height atlas (atlas.js buildHeightAtlas: half bits): texelFetch only, exact twin of the layout. */
export function createHeightAtlasTexture(data, layout) {
  const t = new THREE.DataTexture(data, layout.width, layout.height, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 2; // 2-byte texels: rows of an odd width are not 4-byte aligned
  t.colorSpace = THREE.NoColorSpace;
  t.name = 'terrain-height-atlas';
  t.needsUpdate = true;
  return t;
}

/**
 * Linear, mip-mapped RGBA data texture (shading atlas): RGBA8 from a Uint8Array, RGBA4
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
 * Linear, mip-mapped RGBA 2D array texture (one texture unit for several same-size rasters): RGBA8
 * from a Uint8Array, RGBA4 from a Uint16Array. `repeat`: tiling layers (detail), else clamped.
 */
export function createArrayTexture(data, width, height, depth, name, { repeat = false, anisotropy = 4 } = {}) {
  const packed = data instanceof Uint16Array;
  const t = new THREE.DataArrayTexture(data, width, height, depth);
  t.format = THREE.RGBAFormat;
  t.type = packed ? THREE.UnsignedShort4444Type : THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.unpackAlignment = packed ? 2 : 4;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.name = name;
  t.needsUpdate = true;
  return t;
}

/**
 * Shared uniforms of the terrain materials.
 * @param {{grids:object[], layout:{width:number,height:number,tiles:{x:number,y:number}[]},
 *          heightTexture:THREE.Texture, shadingTexture:THREE.Texture, nodeTexture:THREE.Texture,
 *          detailTexture:THREE.Texture, root:{x:number,z:number},
 *          shadingSize?:{width:number,height:number}}} o  shadingSize: of a padded shading texture
 */
export function createTerrainUniforms(o) {
  const L = o.layout;
  const u = {
    tNodes: { value: o.nodeTexture },
    uSelCam: { value: new THREE.Vector3() },
    uRoot: { value: new THREE.Vector2(o.root.x, o.root.z) },
    tH: { value: o.heightTexture },
    tN: { value: o.shadingTexture },
    // 1 / shading texture size: the atlas layout's, or the padded RGTC2 array's (same texel coordinates)
    uAtlasInv: { value: new THREE.Vector2(1 / (o.shadingSize?.width ?? L.width), 1 / (o.shadingSize?.height ?? L.height)) },
    tImgHi: { value: null },
    tImgBase: { value: null },
    tImgFar: { value: null },
    tLc: { value: null },
    uLcScale: { value: new THREE.Vector4(1, 1, 1, 1) },
    tDet: { value: o.detailTexture },
    uCanopyShadowMean: { value: 0 },
    uSunXZ: { value: new THREE.Vector3(0, -1, 1) },
    uSunShare: { value: 0 },
    uWB: { value: new THREE.Vector3(1, 1, 1) },
    uStraw: { value: 1 },
    uStrawHue: { value: 0.6 },
    uInvTone: { value: 0 },
    uImgGain: { value: 1 },
    uImgHiB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgBaseB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgFarB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgS: { value: new THREE.Vector4(1, 1, 1, 1) }, // share of its texture each raster fills: xy hi, zw base
    uImgFarS: { value: new THREE.Vector2(1, 1) },
    uLcHiB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uLcBaseB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uHave: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHaveFar: { value: 0 },
    uCoastCut: { value: 0 },
    uNight: { value: 0 },
    uSunBaked: { value: SUN_BAKED.clone() },
    uDetail: { value: 1 },
    uUrban: { value: 1 },
    uDebug: { value: 0 },
  };
  o.grids.forEach((g, k) => {
    const t = L.tiles[k];
    u[`uG${k}`] = { value: new THREE.Vector4(g.minX, g.minZ, 1 / g.spacing, BLEND_TEXELS) };
    u[`uGS${k}`] = { value: new THREE.Vector4(g.width, g.height, t.x, t.y) };
  });
  return u;
}

/**
 * Points an imagery slot ('ImgHi' | 'ImgBase' | 'ImgFar') at a texture + bounds. `scale`: the share
 * [sx, sy] of the texture the raster fills (a BC1 texture is padded to multiples of 256 texels).
 */
export function setRaster(uniforms, slot, texture, bounds, scale = [1, 1]) {
  uniforms[`t${slot}`].value = texture;
  uniforms[`u${slot}B`].value.copy(boundsVec(bounds));
  const on = texture ? 1 : 0;
  if (slot === 'ImgHi') {
    uniforms.uHave.value.x = on;
    uniforms.uImgS.value.x = scale[0];
    uniforms.uImgS.value.y = scale[1];
  } else if (slot === 'ImgBase') {
    uniforms.uHave.value.y = on;
    uniforms.uImgS.value.z = scale[0];
    uniforms.uImgS.value.w = scale[1];
  } else if (slot === 'ImgFar') {
    uniforms.uHaveFar.value = on;
    uniforms.uImgFarS.value.set(scale[0], scale[1]);
  }
}

/**
 * Points the land cover at its array texture: layers [hi, base] = { bounds, scale: [sx, sy] (the
 * raster's share of the layer) } or null while that raster is missing.
 */
export function setLandcover(uniforms, texture, [hi, base]) {
  uniforms.tLc.value = texture;
  const s = uniforms.uLcScale.value;
  if (hi) {
    uniforms.uLcHiB.value.copy(boundsVec(hi.bounds));
    s.x = hi.scale[0];
    s.y = hi.scale[1];
  }
  if (base) {
    uniforms.uLcBaseB.value.copy(boundsVec(base.bounds));
    s.z = base.scale[0];
    s.w = base.scale[1];
  }
  uniforms.uHave.value.z = hi ? 1 : 0;
  uniforms.uHave.value.w = base ? 1 : 0;
}

// --------------------------------------------------------------------------- texture-unit budget
const SAMPLER_DECL = /\b(?:sampler2D|sampler3D|samplerCube|sampler2DArray|sampler2DShadow|samplerCubeShadow|sampler2DArrayShadow|[iu]sampler(?:2D|3D|Cube|2DArray))\s+(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*;/g;

/** Texture units the (env-replaced) fog chunks declare (uniforms or struct members). */
function fogSamplers() {
  const seen = new Map();
  for (const name of ['fog_pars_vertex', 'fog_pars_fragment']) {
    const src = THREE.ShaderChunk[name] ?? '';
    for (const m of src.matchAll(SAMPLER_DECL)) seen.set(m[1], Number(m[2] ?? 1));
  }
  let n = 0;
  for (const v of seen.values()) n += v;
  return n;
}

/**
 * Texture units three and the env add to the terrain program, from three's program parameters (the
 * `shader` object onBeforeCompile receives): fog chunk samplers, IBL map, the standard material's
 * BRDF LUT, shadow maps and spot-light maps.
 */
export function externalSamplers(p = {}) {
  let n = 1; // dfgLUT (MeshStandardMaterial, always)
  if (p.fog) n += fogSamplers();
  if (p.envMap) n += 1;
  if (p.shadowMapEnabled) n += (p.numDirLightShadows ?? 0) + (p.numSpotLightShadows ?? 0) + (p.numPointLightShadows ?? 0);
  n += p.numSpotLightMaps ?? 0;
  return n;
}

const reported = new Set();

/**
 * One terrain material (the full- and half-density meshes each get one: they differ only in
 * uNodeOffset, and a uniform shared by consecutive draws of the SAME material is not re-uploaded).
 * Every compiled variant fits the GPU's texture units (renderer.capabilities.maxTextures): when fog +
 * IBL + shadows + the terrain's 8 would not, the optional maps are compiled out (shaders.js samplerPlan).
 */
export function createTerrainMaterial(uniforms, nGrids, nodeOffset = 0) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, fog: true });
  mat.name = 'terrain';
  const offset = { value: nodeOffset };
  mat.userData.nodeOffset = offset;
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader, renderer) => {
    const maxUnits = renderer?.capabilities?.maxTextures ?? 16;
    const plan = samplerPlan(maxUnits, externalSamplers(shader));
    mat.userData.samplerPlan = { ...plan, maxUnits };
    const key = `${plan.defines.join(',')}|${plan.units}/${maxUnits}`;
    if (plan.defines.length && !reported.has(key)) {
      reported.add(key);
      if (plan.fits) console.info(`[terrain] ${maxUnits} texture units: compiled without ${plan.defines.join(', ')} (${plan.units} used)`);
      else console.warn(`[terrain] needs ${plan.units} texture units, this GPU has ${maxUnits}`);
    }
    const defines = [...plan.defines];
    if (shadingIsArray(uniforms)) defines.push('TERRAIN_SHADING_RG'); // RGTC2 shading atlas (rgtc.js)
    const defs = defines.map((d) => `#define ${d}`).join('\n');
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.uNodeOffset = offset;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${defs}\n${gridUniformsGLSL(nGrids)}\n${gridFunctionsGLSL(nGrids, { withHeight: true })}\n${VERTEX_PARS}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', VERTEX_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${defs}\n${gridUniformsGLSL(nGrids)}\n${gridFunctionsGLSL(nGrids, { withHeight: true, withShading: true })}\n${FRAGMENT_PARS}`,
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
  // the variant follows from parameters already in three's program key (fog, envMap, shadows) and
  // the renderer's fixed unit count
  mat.customProgramCacheKey = () => `sfsim-terrain-${nGrids}${shadingIsArray(uniforms) ? '-rg' : ''}`;
  return mat;
}

/** True when the shading atlas is the 2-layer RGTC2 array (rgtc.js) rather than an RGBA8 2D texture. */
function shadingIsArray(uniforms) {
  const t = uniforms?.tN?.value;
  return !!(t?.isCompressedArrayTexture || t?.isDataArrayTexture);
}

/**
 * The RGTC2 shading atlas (rgtc.js compressShadingRGTC result): a mip-mapped 2-layer compressed array
 * texture (layer 0 = normal.xz, layer 1 = fine / coarse cavity). The block data is dropped once uploaded.
 */
export function createShadingRGTexture(res, name, anisotropy = 4) {
  const t = new THREE.CompressedArrayTexture(res.mipmaps, res.width, res.height, res.depth, THREE.RED_GREEN_RGTC2_Format, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.anisotropy = anisotropy;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.name = name;
  t.userData.bytes = res.mipmaps.reduce((a, m) => a + m.data.byteLength, 0);
  t.onUpdate = () => {
    t.onUpdate = null;
    t.mipmaps = t.mipmaps.map((m) => ({ width: m.width, height: m.height, data: null }));
  };
  t.needsUpdate = true;
  return t;
}
