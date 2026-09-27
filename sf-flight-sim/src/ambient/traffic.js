// GPU road traffic: every vehicle is an instance whose position is computed in the vertex shader from
// the packed path texture (roads.js) and a shared "drive clock" — the CPU only updates three uniforms per
// frame. Cars + trucks are one draw call (the shader collapses the unused variant); head/tail lights are a
// second instanced draw (points) that only renders at night.
import * as THREE from 'three';
import { patchVehicleMaterial } from './materials.js';
import { buildRoadVehicles } from './models/misc.js';
import { DEPTH_BIAS_GLSL } from '../core/depth.js';
import { LOOP_GAP } from './roads.js';
import { markRange } from './fleet.js';

const vehicleGlsl = (width) => /* glsl */ `
uniform sampler2D uPaths;
uniform float uDrive;
uniform float uDensity;
attribute vec4 aVPath;   // start texel, samples, step (m), length (m)
attribute vec4 aVCar;    // s0 (m), speed (m/s), lateral offset (m), rank
attribute vec4 aVLook;   // paint rgb (linear), type (0 car, 1 truck)
vec3 ambPathTexel(float i) {
  int ii = int(i + 0.5);
  return texelFetch(uPaths, ivec2(ii % ${width}, ii / ${width}), 0).xyz;
}
void ambVehicle(out vec3 pos, out vec3 fwd, out vec3 right, out float vis) {
  float L = aVPath.w;
  float s = mod(aVCar.x + aVCar.y * uDrive, L + ${LOOP_GAP.toFixed(1)});
  vis = step(s, L) * step(aVCar.w, uDensity);
  s = min(s, L);
  float fi = s / aVPath.z;
  float i0 = min(floor(fi), aVPath.y - 2.0);
  float f = clamp(fi - i0, 0.0, 1.0);
  vec3 p0 = ambPathTexel(aVPath.x + i0);
  vec3 p1 = ambPathTexel(aVPath.x + i0 + 1.0);
  vec3 d = p1 - p0;
  float dl = length(d.xz);
  fwd = dl > 1e-4 ? normalize(d) : vec3(0.0, 0.0, -1.0);
  right = dl > 1e-4 ? vec3(-d.z, 0.0, d.x) / dl : vec3(1.0, 0.0, 0.0);
  pos = mix(p0, p1, f) + right * aVCar.z;
}
`;

const LIGHT_VERT = (width) => /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
${vehicleGlsl(width)}
attribute float aWhich;  // 0 headlights, 1 tail lights
uniform float uScale;
uniform float uMinPx;
uniform float uMaxPx;
uniform float uNight;
varying vec3 vColor;
void main() {
  vec3 vPos, vFwd, vRight;
  float vVis;
  ambVehicle(vPos, vFwd, vRight, vVis);
  float truck = aVLook.w;
  float half_ = truck > 0.5 ? 8.05 : 2.3;
  float front = aWhich < 0.5 ? 1.0 : -1.0;
  vec3 transformed = vPos + vFwd * (half_ * front) + vec3(0.0, truck > 0.5 ? 0.95 : 0.72, 0.0);
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 0.05);
  float px = 1.5 * uScale / dist;
  float size = clamp(px, uMinPx, uMaxPx);
  float dim = px < uMinPx ? pow(max(px / uMinPx, 1e-4), 0.3) : 1.0;
  vec3 toCam = normalize(cameraPosition - transformed);
  float facing = dot(toCam, vFwd * front);
  float dirF = 0.06 + 0.94 * smoothstep(-0.25, 0.55, facing);
  vec3 col = aWhich < 0.5 ? vec3(1.0, 0.86, 0.66) * 3.0 : vec3(1.0, 0.06, 0.025) * 2.3;
  vColor = col * dim * dirF * vVis * uNight;
  gl_PointSize = size;
  if (vVis < 0.5 || uNight < 0.01) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const LIGHT_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uDepthBias;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 7.0) + (1.0 - r2) * 0.12;
  #include <logdepthbuf_fragment>
  ${DEPTH_BIAS_GLSL}
  vec3 T = vec3(1.0);
  #ifdef USE_FOG
  {
    gl_FragColor = vec4(1.0);
    #include <fog_fragment>
    T = gl_FragColor.rgb;
  }
  {
    gl_FragColor = vec4(0.0);
    #include <fog_fragment>
    T -= gl_FragColor.rgb;
  }
  #endif
  gl_FragColor = vec4(vColor * a * clamp(T, 0.0, 1.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * @param {{pack: object, alloc: object, fogUniforms?: object}} opts pack from roads.packPaths; alloc = a
 *   vehicle selector (roads.createVehicleSelector) or a one-shot allocation ({count, path, car, look}).
 */
export function createTrafficRenderer({ pack, alloc, fogUniforms = null }) {
  const tex = new THREE.DataTexture(pack.data, pack.width, pack.height, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;

  const shared = {
    uPaths: { value: tex },
    uDrive: { value: 0 },
    uDensity: { value: 1 },
    uNight: { value: 0 },
  };
  const aVPath = new THREE.InstancedBufferAttribute(alloc.path, 4).setUsage(THREE.DynamicDrawUsage);
  const aVCar = new THREE.InstancedBufferAttribute(alloc.car, 4).setUsage(THREE.DynamicDrawUsage);
  const aVLook = new THREE.InstancedBufferAttribute(alloc.look, 4).setUsage(THREE.DynamicDrawUsage);

  // --- vehicles
  const base = buildRoadVehicles();
  const geo = new THREE.InstancedBufferGeometry();
  for (const [name, attr] of Object.entries(base.attributes)) geo.setAttribute(name, attr);
  geo.setAttribute('aVPath', aVPath);
  geo.setAttribute('aVCar', aVCar);
  geo.setAttribute('aVLook', aVLook);
  geo.instanceCount = alloc.count;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  // reuse the vehicle patch for lamps/emissive + dither, then swap in the path-driven transform
  const vu = patchVehicleMaterial(material, {});
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, shared);
    prev.call(material, shader, renderer);
    shader.uniforms.uNight = shared.uNight;
    let vs = shader.vertexShader.replace('#include <common>', `#include <common>\n${vehicleGlsl(pack.width)}`);
    // the vehicle patch declared `iState`; road vehicles have none → constant defaults
    vs = vs.replace('attribute vec4 iState;', 'const vec4 iState = vec4(1.0, 0.0, 1.0, 0.0);');
    vs = vs.replace(
      'vec3 objectNormal = ambIs(1.0) ? normal : ambPartRot() * normal;',
      /* glsl */ `
      vec3 vcPos, vcFwd, vcRight;
      float vcVis;
      ambVehicle(vcPos, vcFwd, vcRight, vcVis);
      vec3 vcUp = normalize(cross(vcRight, vcFwd));
      mat3 vcR = mat3(vcRight, vcUp, -vcFwd);
      vec3 objectNormal = vcR * normal;`,
    );
    vs = vs.replace(
      'vec3 transformed = ambTransform(position);',
      /* glsl */ `
      bool vcKeep = abs(aParam - aVLook.w) < 0.5 && vcVis > 0.5;
      vec3 transformed = vcKeep ? vcPos + vcR * position : vcPos;`,
    );
    vs = vs.replace('vColor.rgb = mix(vColor.rgb, instanceColor.rgb, aAccent);', '');
    vs = vs.replace(
      'vEmit = ambIs(5.0) ? uWindow * uNight : vec3(0.0);',
      /* glsl */ `
      vColor.rgb = mix(vColor.rgb, aVLook.rgb, aAccent);
      vEmit = ambIs(9.0) ? vec3(1.0, 0.93, 0.8) * 2.2 * uNight : ambIs(10.0) ? vec3(1.0, 0.05, 0.02) * 1.8 * uNight : vec3(0.0);`,
    );
    shader.vertexShader = vs;
  };
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${prevKey()}|ambientRoadVehicles`;
  vu.uNight = shared.uNight;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'ambient-road-vehicles';
  mesh.frustumCulled = false;

  // --- head / tail lights (night only)
  const lgeo = new THREE.InstancedBufferGeometry();
  lgeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  lgeo.setAttribute('aWhich', new THREE.Float32BufferAttribute([0, 1], 1));
  lgeo.setAttribute('aVPath', aVPath);
  lgeo.setAttribute('aVCar', aVCar);
  lgeo.setAttribute('aVLook', aVLook);
  lgeo.instanceCount = alloc.count;
  const lmat = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...(fogUniforms ?? {}),
      ...shared,
      uScale: { value: 600 },
      uMinPx: { value: 1.35 },
      uMaxPx: { value: 22 },
      uDepthBias: { value: 0.002 },
    },
    vertexShader: LIGHT_VERT(pack.width),
    fragmentShader: LIGHT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const lights = new THREE.Points(lgeo, lmat);
  lights.name = 'ambient-road-lights';
  lights.frustumCulled = false;
  lights.renderOrder = 9;

  const group = new THREE.Group();
  group.name = 'ambient-traffic';
  group.add(mesh, lights);

  const api = {
    group,
    mesh,
    lights,
    uniforms: shared,
    count: alloc.count,
    /** The selector's arrays changed (camera moved): upload the used range and draw `alloc.count`. */
    refresh() {
      const n = alloc.count;
      api.count = n;
      geo.instanceCount = n;
      lgeo.instanceCount = n;
      if (n > 0) {
        markRange(aVPath, n * 4);
        markRange(aVCar, n * 4);
        markRange(aVLook, n * 4);
      }
    },
    /**
     * @param {number} drive accumulated drive time (s)
     * @param {number} density share of vehicles shown 0..1
     * @param {number} night night factor 0..1 (lamps)
     * @param {number} scale light-sprite pixel scale
     */
    update(drive, density, night, scale) {
      shared.uDrive.value = drive;
      shared.uDensity.value = density;
      shared.uNight.value = night;
      lmat.uniforms.uScale.value = scale;
      lights.visible = night > 0.02;
    },
    dispose() {
      tex.dispose();
      geo.dispose();
      lgeo.dispose();
      material.dispose();
      lmat.dispose();
      base.dispose();
    },
  };
  return api;
}
