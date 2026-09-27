// Point-sprite lights for the landmarks: aviation obstruction lights (blinking red), sodium deck
// lamps, floodlight glows, navigation lights — thousands of lights in ONE draw call — plus the
// animated "Bay Lights" LED sculpture on the Bay Bridge west span (a second draw call).
//
// Custom ShaderMaterials: include the logdepthbuf chunks (the renderer uses a log depth buffer).
// Lights are additive and fade with distance using an exponential haze estimate (they must not
// be mixed toward the fog colour like surfaces).
import * as THREE from 'three';

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 color;
attribute vec4 params;   // size (m), blink period (s, 0 = steady), phase (0..1), duty (0..1)
attribute vec2 vis;      // x: day visibility (0..1), y: minimum pixel size
uniform float uTime;
uniform float uNight;
uniform float uPixelScale;
uniform float uMaxPx;
uniform float uFogDensity;
uniform float uIntensity;
varying vec3 vColor;
varying float vI;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  float dist = max( -mv.z, 1.0 );
  float on = 1.0;
  if ( params.y > 0.0 ) {
    float t = fract( uTime / params.y + params.z );
    on = smoothstep( 0.0, 0.03, t ) * ( 1.0 - smoothstep( params.w, params.w + 0.03, t ) );
  }
  float dayVis = mix( vis.x, 1.0, uNight );
  float haze = exp( -dist * uFogDensity );
  vI = on * dayVis * haze * uIntensity;
  vColor = color;
  float px = params.x * uPixelScale / dist;
  float minPx = vis.y * ( 0.75 + 0.5 * uNight );
  gl_PointSize = vI < 0.004 ? 0.0 : clamp( max( px, minPx ), 1.0, uMaxPx );
  // keep the energy of sub-pixel lights roughly constant
  vI *= clamp( px / max( minPx, 1.0 ), 0.35, 1.0 ) * mix( 1.0, 1.4, uNight );
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying float vI;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot( c, c );
  if ( r2 > 1.0 ) discard;
  float core = exp( -r2 * 9.0 );
  float halo = exp( -r2 * 2.8 ) * 0.28;
  gl_FragColor = vec4( vColor * vI * ( core * 1.6 + halo ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Common light colours (linear-ish RGB, HDR allowed). */
export const LIGHT = {
  red: [1.0, 0.08, 0.04],
  redBright: [2.2, 0.15, 0.06],
  white: [1.6, 1.55, 1.45],
  sodium: [1.9, 0.95, 0.35],
  warm: [1.6, 1.15, 0.7],
  green: [0.2, 1.4, 0.4],
  cool: [1.2, 1.35, 1.6],
};

/**
 * Collects lights, then builds a single THREE.Points.
 * add({x, y, z, color, size, period, phase, duty, day, minPx})
 *   size: world diameter of the glow (m); period: blink period (s), 0 = steady; duty: on fraction;
 *   day: visibility by day (0 = night only … 1 = always); minPx: minimum sprite size (px).
 */
export class LightPoints {
  constructor() {
    this.pos = [];
    this.col = [];
    this.par = [];
    this.vis = [];
    this.points = null;
    this.material = new THREE.ShaderMaterial({
      name: 'lm-lights',
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: 0 },
        uPixelScale: { value: 500 },
        uMaxPx: { value: 48 },
        uFogDensity: { value: 0.00004 },
        uIntensity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  get count() {
    return this.pos.length / 3;
  }

  add({ x, y, z, color = LIGHT.red, size = 2, period = 0, phase = 0, duty = 0.5, day = 0.25, minPx = 2 }) {
    this.pos.push(x, y, z);
    this.col.push(color[0], color[1], color[2]);
    this.par.push(size, period, phase, duty);
    this.vis.push(day, minPx);
  }

  /** Aviation obstruction light (red, slow blink by default). */
  aviation(x, y, z, { blink = true, phase = Math.random(), size = 3 } = {}) {
    this.add({ x, y, z, color: LIGHT.redBright, size, period: blink ? 1.6 : 0, phase, duty: 0.45, day: 0.35, minPx: 2.5 });
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('params', new THREE.Float32BufferAttribute(this.par, 4));
    g.setAttribute('vis', new THREE.Float32BufferAttribute(this.vis, 2));
    g.computeBoundingSphere();
    const pts = new THREE.Points(g, this.material);
    pts.frustumCulled = true;
    pts.renderOrder = 10;
    pts.name = 'landmark-lights';
    this.points = pts;
    return pts;
  }

  /** Per-frame uniforms. */
  update(ctx, time) {
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uNight.value = ctx.env?.nightFactor ?? 0;
    u.uPixelScale.value = pixelScale(ctx);
    u.uFogDensity.value = hazeDensity(ctx);
  }
}

/** Pixels per metre at 1 m distance (vertical): drawingBufferHeight / (2 tan(fov/2)). */
export function pixelScale(ctx) {
  const h = ctx.renderer?.domElement?.height || 540;
  return h / (2 * Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov) / 2));
}

/** Exponential haze density for light attenuation, from the env visibility when available. */
export function hazeDensity(ctx) {
  const c = ctx.camera.position;
  const vis = ctx.env?.visibilityAt?.(c.x, c.y, c.z);
  if (Number.isFinite(vis) && vis > 0) return 2.2 / vis;
  const f = ctx.scene?.fog;
  if (f?.isFogExp2) return f.density * 0.8;
  if (f?.isFog) return 2.2 / Math.max(f.far, 1000);
  return 0.00003;
}

// ------------------------------------------------------------------------------------------
// The Bay Lights (Leo Villareal): white LEDs on the west span's vertical suspender cables,
// animated with slow sweeping waves, falling "rain" and twinkles. Night only.
// ------------------------------------------------------------------------------------------
const BAY_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 led;   // x: position along the span (0..1), y: height fraction on its cable, z: random
uniform float uTime;
uniform float uNight;
uniform float uPixelScale;
uniform float uFogDensity;
varying float vI;
varying float vTint;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  float dist = max( -mv.z, 1.0 );
  float t = uTime;
  float s = led.x * 60.0;
  // three layered programmes that cross-fade over ~40 s
  float waves = 0.5 + 0.5 * sin( s * 1.3 - t * 0.9 + sin( s * 0.21 + t * 0.13 ) * 2.0 );
  waves = pow( waves, 3.0 );
  float rainPhase = fract( led.y + t * ( 0.25 + 0.2 * led.z ) + led.z * 7.0 );
  float rain = smoothstep( 0.0, 0.05, rainPhase ) * ( 1.0 - smoothstep( 0.05, 0.35, rainPhase ) );
  float spark = step( 0.985, fract( sin( led.z * 91.7 + floor( t * 6.0 ) * 13.1 ) * 43758.5 ) );
  float mixA = 0.5 + 0.5 * sin( t * 0.15 );
  float mixB = 0.5 + 0.5 * sin( t * 0.11 + 2.0 );
  float b = mix( waves, rain, mixA ) * 0.9 + spark * mixB;
  float on = smoothstep( 0.35, 0.75, uNight );
  vI = b * on * exp( -dist * uFogDensity );
  vTint = led.z;
  gl_PointSize = vI < 0.01 ? 0.0 : clamp( 0.9 * uPixelScale / dist, 1.6, 4.0 );
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;
const BAY_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying float vI;
varying float vTint;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot( c, c );
  if ( r2 > 1.0 ) discard;
  float a = exp( -r2 * 3.5 );
  gl_FragColor = vec4( vec3( 1.0, 0.97, 0.92 ) * vI * a * 1.8, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * @param {{x:number,y:number,z:number,s:number,h:number}[]} leds  s: 0..1 along the span, h: 0..1 up the cable
 */
export function createBayLights(leds) {
  const pos = new Float32Array(leds.length * 3);
  const led = new Float32Array(leds.length * 3);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  leds.forEach((p, i) => {
    pos.set([p.x, p.y, p.z], i * 3);
    led.set([p.s, p.h, rnd()], i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('led', new THREE.BufferAttribute(led, 3));
  g.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    name: 'lm-baylights',
    vertexShader: BAY_VERT,
    fragmentShader: BAY_FRAG,
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uPixelScale: { value: 500 }, uFogDensity: { value: 0.00004 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, material);
  pts.name = 'bay-lights';
  pts.renderOrder = 11;
  pts.userData.update = (ctx, time) => {
    const u = material.uniforms;
    u.uTime.value = time;
    u.uNight.value = ctx.env?.nightFactor ?? 0;
    u.uPixelScale.value = pixelScale(ctx);
    u.uFogDensity.value = hazeDensity(ctx);
    pts.visible = u.uNight.value > 0.3;
  };
  return pts;
}
