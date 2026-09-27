// Motion-blurred propeller / fan disc: a flat transparent ring whose shader shows the averaged
// blades (with a slow stroboscopic sweep) and the tip stripes as faint rings. Opacity follows RPM:
// solid blades are drawn by the model at low RPM, the disc takes over as they blur.
import * as THREE from 'three';
import { fxMaterial, VERT_HEAD, VERT_TAIL, FRAG_HEAD, FRAG_LOGDEPTH, FRAG_TAIL } from '../build/shader.js';

const vertexShader = /* glsl */ `
${VERT_HEAD}
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
${VERT_TAIL}
}`;

const fragmentShader = /* glsl */ `
${FRAG_HEAD}
uniform float uRadius;
uniform float uHub;
uniform float uBlades;
uniform float uAngle;
uniform float uOpacity;
uniform float uTip;
uniform vec3 uColor;
uniform vec3 uTipColor;
varying vec2 vLocal;
void main() {
${FRAG_LOGDEPTH}
  float r = length(vLocal) / uRadius;
  if (r > 1.0 || r < uHub) discard;
  float a = atan(vLocal.y, vLocal.x);
  // blade density: chord is wider near the root, the tip fades out (rounded tips)
  float density = mix(0.9, 0.55, r) * smoothstep(1.0, 0.94, r) * smoothstep(uHub, uHub + 0.06, r);
  // stroboscopic sweep: a few soft darker sectors rotating slowly
  float sweep = pow(0.5 + 0.5 * cos(uBlades * (a - uAngle)), 6.0);
  float alpha = density * (0.55 + 0.45 * sweep);
  vec3 col = uColor;
  // painted tip bands show up as rings
  float tipBand = uTip * smoothstep(0.855, 0.87, r) * (1.0 - smoothstep(0.985, 1.0, r));
  col = mix(col, uTipColor, tipBand * 0.85);
  alpha = max(alpha, tipBand * 0.55);
  gl_FragColor = vec4(col, alpha * uOpacity);
${FRAG_TAIL}
}`;

/**
 * @param {{radius:number, hub?:number, blades:number, color?:number[], tip?:boolean, env?:object}} o
 * @returns {THREE.Mesh} disc facing +Z of its local frame (orient it with the prop axis)
 */
export function createPropDisc({ radius, hub = 0.12, blades = 2, color = [0.08, 0.08, 0.08], tip = false, tipColor = [0.9, 0.9, 0.88], env = null }) {
  const geo = new THREE.RingGeometry(radius * hub, radius, 48, 1);
  const mat = fxMaterial({
    uniforms: {
      uRadius: { value: radius },
      uHub: { value: hub },
      uBlades: { value: blades },
      uAngle: { value: 0 },
      uOpacity: { value: 0 },
      uTip: { value: tip ? 1 : 0 },
      uColor: { value: new THREE.Color(...color) },
      uTipColor: { value: new THREE.Color(...tipColor) },
    },
    vertexShader,
    fragmentShader,
    fog: true,
    env,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'propDisc';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}
