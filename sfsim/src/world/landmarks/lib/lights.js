// Point lights for landmarks (lamps, aviation obstruction lights, beacons): one THREE.Points draw call for
// all of them. Each light is a round HDR sprite that WRITES DEPTH (so R's aerial perspective uses the
// light's own distance), sized in metres with a minimum pixel size so it stays visible far away.
import * as THREE from 'three';

export const MODE = { NIGHT: 0, DUSK: 1, ALWAYS: 2, LIGHTHOUSE: 3 };

export class LightBatch {
  constructor(shared) {
    this.shared = shared;
    this.pos = []; this.col = []; this.par = []; this.par2 = []; this.dir = [];
    this.points = null;
  }
  /**
   * add(p (world Vector3 or [x,y,z]), { color: Color|hex, intensity (HDR), size (m), minPx, blink: {period, duty, phase},
   *   mode: MODE.*, dir: [x,y,z] (lighthouse axis, rotates about Y) })
   */
  add(p, o = {}) {
    const c = new THREE.Color(o.color ?? 0xffd9a0).multiplyScalar(o.intensity ?? 20);
    const x = p.isVector3 ? p.x : p[0], y = p.isVector3 ? p.y : p[1], z = p.isVector3 ? p.z : p[2];
    this.pos.push(x, y, z);
    this.col.push(c.r, c.g, c.b);
    const b = o.blink || null;
    this.par.push(o.size ?? 0.5, o.minPx ?? 1.6, b ? b.period : 0, b ? b.phase ?? 0 : 0);
    this.par2.push(b ? b.duty ?? 0.5 : 0.5, o.mode ?? MODE.NIGHT);
    this.dir.push(...(o.dir || [0, 0, 0]));
    return this;
  }
  get count() { return this.pos.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aParams', new THREE.Float32BufferAttribute(this.par, 4));
    g.setAttribute('aParams2', new THREE.Float32BufferAttribute(this.par2, 2));
    g.setAttribute('aDir', new THREE.Float32BufferAttribute(this.dir, 3));
    g.computeBoundingSphere();
    const s = this.shared;
    const m = new THREE.ShaderMaterial({
      name: 'E:lights',
      uniforms: { uNight: s.uNight, uTime: s.uTime, uResolution: s.uResolution, uLightScale: { value: 1 }, uDistScale: { value: 1 } },
      vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS,
      transparent: false, depthWrite: true, depthTest: true,
    });
    this.material = m;
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false; pts.name = 'E:lights'; pts.renderOrder = 1;
    pts.castShadow = false; pts.receiveShadow = false; pts.layers.enable(1);
    this.points = pts;
    return pts;
  }
}

const LIGHT_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uNight; uniform float uTime; uniform vec2 uResolution; uniform float uLightScale; uniform float uDistScale;
attribute vec3 aColor; attribute vec4 aParams; attribute vec2 aParams2; attribute vec3 aDir;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.1);
  float px = aParams.x * projectionMatrix[1][1] * uResolution.y * 0.5 / depth;
  float minPx = aParams.y * uDistScale;
  float size = max(px, minPx);
  float mode = aParams2.y;
  float gate = mode > 1.5 && mode < 2.5 ? 1.0 : (mode > 0.5 && mode < 1.5 ? smoothstep(0.0, 0.35, uNight) : smoothstep(0.15, 0.7, uNight));
  float blink = 1.0;
  if (aParams.z > 0.0) {
    float ph = fract(uTime / aParams.z + aParams.w);
    blink = smoothstep(0.0, 0.04, ph) * (1.0 - smoothstep(aParams2.x, aParams2.x + 0.06, ph));
  }
  if (mode > 2.5) {
    // lighthouse: beam rotating about Y with period aParams.z; brightness when pointing at the camera
    float an = uTime * 6.2831853 / max(aParams.z, 0.1) + aParams.w * 6.2831853;
    vec3 bd = vec3(cos(an), -0.02, sin(an));
    vec3 toCam = normalize(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz);
    float c = max(dot(bd, toCam), 0.0);
    blink = 0.04 + pow(c, 180.0) * 6.0 + pow(c, 12.0) * 0.4;
    gate = smoothstep(0.1, 0.6, uNight);
  }
  // sub-pixel lights: keep flux roughly constant but never vanish
  float fade = clamp(px / minPx, 0.0, 1.0);
  float k = gate * blink * uLightScale * mix(0.35, 1.0, sqrt(fade));
  vColor = aColor * k;
  gl_PointSize = min(size, 96.0);
  if (k < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}
`;
const LIGHT_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0; float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  gl_FragColor = vec4(vColor * (1.0 - 0.55 * r2), 1.0);
  #include <logdepthbuf_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
