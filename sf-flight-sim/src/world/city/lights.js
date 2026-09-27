// Night lights: street lamps along every drawn road (sodium orange + some white LED, freeways
// brighter) and red aviation obstruction lights blinking on the roofs of tall buildings.
//
// Both are THREE.Points with a size-attenuated glow shader: the projected size is clamped to a few
// pixels (so lamps glitter from 1500 m and never turn into blobs up close), far lamps dim gently,
// and the env's fog ATTENUATES them (additive blending: fog must not add light).
import * as THREE from 'three';
import { RC } from './roadGeometry.js';
import { roadWidth } from './roadGeometry.js';
import { LAMP_SPACING, onPavement } from './roads.js';
import { hash01 } from './geom2d.js';

/** Lamp height above the road (m) per road class. */
const LAMP_HEIGHT = [13, 12, 10, 10, 9, 8.5, 0, 8.5, 0];
/** Glow size (m) per class — the vertex shader turns it into pixels. */
const LAMP_SIZE = [3.4, 3.2, 2.8, 2.7, 2.5, 2.3, 0, 2.3, 0];

const SODIUM = [255, 150, 62];
const SODIUM_DEEP = [255, 128, 40];
const LED = [228, 236, 255];
const LED_WARM = [255, 214, 170];

function lampShader(ctx, { blink = false } = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(ctx.env?.fogUniforms ?? {}),
    uScale: { value: 500 },
    uNight: { value: 0 },
    uPx: { value: new THREE.Vector2(1.6, 7) },
    uTime: { value: 0 },
    uGain: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aLamp; // rgb, size (x 8 m) — normalized bytes
      uniform float uScale;
      uniform float uNight;
      uniform vec2 uPx;
      uniform float uTime;
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec3 transformed = position;
        vec4 worldPosition = modelMatrix * vec4( transformed, 1.0 );
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        float d = max( -mvPosition.z, 1.0 );
        float s = aLamp.w * 8.0 * uScale / d;           // projected glow diameter (px)
        gl_PointSize = clamp( s, uPx.x, uPx.y );
        // far: dim slowly below the minimum size (keeps the glitter); near: fade instead of growing
        vA = uNight * clamp( pow( s / uPx.x, 0.45 ), 0.3, 1.0 ) * smoothstep( 3.0, 14.0, d );
        ${blink ? 'float ph = fract( uTime * 0.5 + fract( sin( dot( position.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5 ) * 0.15 ); vA *= smoothstep( 0.0, 0.08, ph ) * ( 1.0 - smoothstep( 0.3, 0.45, ph ) ) * 0.9 + 0.1;' : ''}
        vCol = aLamp.rgb;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform float uGain;
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot( c, c );
        if ( r2 > 1.0 || vA < 0.002 ) discard;
        float glow = exp( -r2 * 7.0 ) * 2.4 + exp( -r2 * 2.5 ) * 0.35;
        vec3 col = vCol * vCol * glow * vA * uGain;
        #include <logdepthbuf_fragment>
        // fog must DIM additive lights, never add to them: transmittance only
        vec3 cityFogT = vec3( 1.0 );
        #ifdef USE_FOG
          #ifdef ENV_FOG_DISPLAY
            cityFogT = envFogTransmittance( vEnvFogOffset ); // env system's fog (Karl, haze)
          #else
            #ifdef FOG_EXP2
              cityFogT = vec3( exp( - fogDensity * fogDensity * vFogDepth * vFogDepth ) );
            #else
              cityFogT = vec3( 1.0 - smoothstep( fogNear, fogFar, vFogDepth ) );
            #endif
          #endif
        #endif
        gl_FragColor = vec4( col * cityFogT, 1.0 );
      }`,
  });
  return { material, uniforms };
}

/**
 * @param {object} ctx
 * @param {object} R roads data
 * @param {Uint8Array} cls RC class per polyline
 * @param {Uint8Array} draw 1 = polyline is drawn (not a tunnel / bridge over water / path)
 * @param {(x:number, y:number, z:number)=>boolean} [blocked] true when a point is inside a building
 *   (lamps are pulled towards the road until they are clear — the data's carriageway widths are
 *   estimates, so a kerb-side lamp can otherwise end up inside a façade)
 */
export function createStreetLights(ctx, R, cls, draw, blocked = null) {
  const terrain = ctx.world.terrain;
  const heightAt = terrain ? (x, z) => terrain.getHeight(x, z) : () => 0;

  // exact capacity
  let total = 0;
  const seg = (i) => {
    const s = R.start[i];
    let L = 0;
    for (let k = s + 1; k < s + R.length[i]; k++) L += Math.hypot(R.xs[k] - R.xs[k - 1], R.zs[k] - R.zs[k - 1]);
    return L;
  };
  const lengths = new Float32Array(R.count);
  for (let i = 0; i < R.count; i++) {
    if (!draw[i] || !LAMP_SPACING[cls[i]]) continue;
    lengths[i] = seg(i);
    total += Math.floor(lengths[i] / LAMP_SPACING[cls[i]] + 0.5);
  }
  const pos = new Float32Array(Math.max(1, total) * 3);
  const lamp = new Uint8Array(Math.max(1, total) * 4);
  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const lampAttr = new THREE.BufferAttribute(lamp, 4, true);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aLamp', lampAttr);
  geometry.setDrawRange(0, 0);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7); // one draw for the whole map
  const { material, uniforms } = lampShader(ctx);
  const points = new THREE.Points(geometry, material);
  points.name = 'city-street-lights';
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.visible = false;

  // processing order: nearest polylines first (coarse sort by distance to the start camera)
  const order = [];
  for (let i = 0; i < R.count; i++) if (lengths[i] > 0) order.push(i);
  let count = 0;
  let cursor = 0;
  let sorted = false;

  function place(i) {
    const c = cls[i];
    const sp = LAMP_SPACING[c];
    const hw = roadWidth(c, R.lanes ? R.lanes[i] : 0, R.isLink ? R.isLink[i] : 0) / 2 + 0.8;
    const s = R.start[i];
    const e = s + R.length[i];
    let next = sp * 0.5; // lamps at v = (k + ½)·spacing — the road shader's light pools
    let v = 0;
    let side = hash01(i, 3) < 0.5 ? 1 : -1;
    const led = c <= RC.TRUNK ? 0.45 : c === RC.RESIDENTIAL ? 0.3 : 0.22;
    for (let k = s + 1; k < e && count < total; k++) {
      const ax = R.xs[k - 1];
      const az = R.zs[k - 1];
      const dx = R.xs[k] - ax;
      const dz = R.zs[k] - az;
      const L = Math.hypot(dx, dz);
      if (L < 1e-3) continue;
      while (next <= v + L && count < total) {
        const t = (next - v) / L;
        const bx = ax + dx * t;
        const bz = az + dz * t;
        let x = bx + (-dz / L) * hw * side;
        let z = bz + (dx / L) * hw * side;
        let g = heightAt(x, z);
        if (blocked) {
          for (const f of [0.6, 0.25]) {
            if (!blocked(x, g + LAMP_HEIGHT[c] * 0.5, z)) break;
            x = bx + (-dz / L) * hw * side * f;
            z = bz + (dx / L) * hw * side * f;
            g = heightAt(x, z);
          }
        }
        if (g > -1 && !onPavement(ctx, x, z)) {
          const r = hash01(i * 131 + count, 7);
          const col = r < led ? (c <= RC.TRUNK || r < led * 0.5 ? LED : LED_WARM) : r < led + (1 - led) * 0.3 ? SODIUM_DEEP : SODIUM;
          pos[3 * count] = x;
          pos[3 * count + 1] = Math.max(g, 0) + LAMP_HEIGHT[c];
          pos[3 * count + 2] = z;
          lamp[4 * count] = col[0];
          lamp[4 * count + 1] = col[1];
          lamp[4 * count + 2] = col[2];
          lamp[4 * count + 3] = Math.round((LAMP_SIZE[c] * (0.85 + 0.3 * hash01(count, 11)) * 255) / 8);
          count++;
        }
        next += sp;
        if (c > RC.TRUNK) side = -side; // staggered on streets; freeways keep one (median) side
      }
      v += L;
    }
  }

  const cam = new THREE.Vector3();
  function update(camera, { night = 0, unlimited = false, budgetMs = 2, time = 0 } = {}) {
    camera.getWorldPosition(cam);
    if (!sorted) {
      const d = new Float32Array(R.count);
      for (const i of order) {
        const s = R.start[i];
        d[i] = Math.abs(R.xs[s] - cam.x) + Math.abs(R.zs[s] - cam.z);
      }
      order.sort((a, b) => d[a] - d[b]);
      sorted = true;
    }
    if (cursor < order.length) {
      const before = count;
      const deadline = performance.now() + (unlimited ? 1e9 : budgetMs);
      while (cursor < order.length) {
        for (let q = 0; q < 128 && cursor < order.length; q++) place(order[cursor++]);
        if (performance.now() > deadline) break;
      }
      if (count > before) {
        posAttr.addUpdateRange(before * 3, (count - before) * 3);
        lampAttr.addUpdateRange(before * 4, (count - before) * 4);
        posAttr.needsUpdate = true;
        lampAttr.needsUpdate = true;
        geometry.setDrawRange(0, count);
      }
    }
    uniforms.uNight.value = night;
    uniforms.uTime.value = time;
    points.visible = night > 0.02 && count > 0;
  }

  return {
    points,
    uniforms,
    update,
    get count() {
      return count;
    },
    total,
  };
}

/** Red obstruction lights on tall roofs (positions from the building tiles). */
export function createAviationLights(ctx) {
  const { material, uniforms } = lampShader(ctx, { blink: true });
  uniforms.uPx.value.set(2.2, 9);
  uniforms.uGain.value = 1.6;
  const geometry = new THREE.BufferGeometry();
  const points = new THREE.Points(geometry, material);
  points.name = 'city-aviation-lights';
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 2;
  let version = -1;

  function rebuild(chunks) {
    let n = 0;
    for (const a of chunks.values()) n += a.length / 3;
    const pos = new Float32Array(n * 3);
    const col = new Uint8Array(n * 4);
    let o = 0;
    for (const a of chunks.values()) {
      pos.set(a, o * 3);
      for (let k = 0; k < a.length / 3; k++) {
        col.set([255, 36, 20, Math.round((3.2 * 255) / 8)], (o + k) * 4);
      }
      o += a.length / 3;
    }
    geometry.dispose();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('aLamp', new THREE.BufferAttribute(col, 4, true));
    geometry.setDrawRange(0, n);
  }

  function update(buildings, { night = 0, time = 0 } = {}) {
    if (buildings && buildings.lightsVersion !== version) {
      version = buildings.lightsVersion;
      rebuild(buildings.lights);
    }
    uniforms.uNight.value = Math.max(night, 0.0);
    uniforms.uTime.value = time;
    points.visible = night > 0.05 && (geometry.drawRange.count ?? 0) > 0;
  }
  return { points, uniforms, update };
}

/** Pixels per metre at 1 m distance for the current viewport (for the lamp size attenuation). */
export function pointScale(ctx) {
  const h = ctx.renderer.getDrawingBufferSize(_v2).y;
  const fov = THREE.MathUtils.degToRad(ctx.camera.fov);
  return h / (2 * Math.tan(fov / 2));
}
const _v2 = new THREE.Vector2();
