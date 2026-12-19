// Point lights drawn as physically sized glowing sprites (runway and taxiway lights, street lamps, obstruction lights).
// Each light keeps its real size up close, never shrinks below a couple of pixels far away (so a lit city reads as a
// carpet of lights from altitude), fades with atmospheric extinction, and can be a PAPI unit or a sequenced flasher.
import * as THREE from 'three';
import { GU } from '../core/materials.js';
import { scene } from '../core/engine.js';

const all = [];
const scaleU = { value: 800 };
/** list: flat arrays { pos, col, size, papi?, seq? }; col is linear HDR colour */
/** seq: -1 steady, -2 anti-collision beacon (1 Hz), -3 strobe (double flash), >= 0 sequenced flasher index */
export function makeLightPoints(name, { pos, col, size, papi, seq }, { day = 0.18, maxPx = 48, minPx = 2, parent = scene, fade = 1.4e-5 } = {}) {
  const n = pos.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('aPapi', new THREE.Float32BufferAttribute(papi || new Float32Array(n), 1));
  g.setAttribute('aSeq', new THREE.Float32BufferAttribute(seq || new Float32Array(n).fill(-1), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uNight: GU.night, uTime: GU.time, uScale: scaleU, uDay: { value: day } },
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uNight, uTime, uScale, uDay; attribute vec3 color; attribute float aSize, aPapi, aSeq; varying vec3 vCol;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float d = max(-mv.z, 1.);
        vec3 c = color;
        if (aPapi > 0.) { float ang = degrees(atan(cameraPosition.y - position.y, length(cameraPosition.xz - position.xz))); c = ang > aPapi ? vec3(5., 4.7, 4.2) : vec3(5., .2, .1); }
        float on = mix(uDay, 1., uNight);
        if (aSeq >= 0.) { float ph = fract(uTime * .5) * 60. - aSeq; on = ph > 0. && ph < 1.2 ? 2.5 : 0.; }
        else if (aSeq < -2.5) { float ph = fract(uTime * .85 + position.x * .013); on = (ph < .04 || (ph > .1 && ph < .14)) ? 3. : 0.; }
        else if (aSeq < -1.5) { float ph = fract(uTime + .3); on = ph < .12 ? 1.6 : 0.; }
        float px = aSize * uScale / d;
        gl_PointSize = clamp(px * 3., ${minPx.toFixed(1)}, ${maxPx.toFixed(1)});
        vCol = c * on * clamp(px * 1.5, .1, 1.) * exp(-d * ${fade.toExponential(3)});
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard;
        gl_FragColor = vec4(vCol * (exp(-r2 * 7.) + .15 * exp(-r2 * 2.)), 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = name; pts.renderOrder = 10; pts.matrixAutoUpdate = parent !== scene;
  parent.add(pts); all.push(pts);
  return pts;
}
/** keep sprites at their physical size for the current resolution and field of view */
export function updateLights(camera, renderer) {
  const h = renderer.getDrawingBufferSize(tmp).y;
  scaleU.value = h / (2 * Math.tan(camera.fov * Math.PI / 360));
}
const tmp = new THREE.Vector2();
