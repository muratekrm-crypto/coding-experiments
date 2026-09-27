// Shared additive camera-facing light-sprite system, used for vehicle headlights & taillights,
// boat navigation lights, aircraft nav/strobe/beacon/landing lights. One draw call per pool.
//
// IMPORTANT: this deliberately does NOT use InstancedMesh. Exhaustive diagnosis while
// integrating found that in this project's render pipeline, an InstancedMesh with a
// *transparent* material renders nothing (verified with a plain, unmodified MeshBasicMaterial +
// instanceColor and no custom shader at all: a non-instanced Mesh with the identical
// transparent+additive material renders correctly, and an InstancedMesh with an *opaque*
// material also renders correctly — isolating the failure to instancing+transparency
// together; reported to the coordinator). The workaround here sidesteps it entirely: a single
// big non-instanced BufferGeometry (capacity*4 vertices), billboarded on the CPU each frame
// (cheap: a handful of vector ops per light, no allocations) using the camera's own right/up
// basis vectors, updated via `position`/`color` BufferAttributes. This is the same proven-good
// "plain transparent Mesh" path, just with a dynamic multi-quad geometry instead of one quad.

import * as THREE from 'three';

const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

function writeCorner(arr, off, cx, cy, cz, rx, ry, rz, ux, uy, uz, sr, su) {
  arr[off] = cx + rx * sr + ux * su;
  arr[off + 1] = cy + ry * sr + uy * su;
  arr[off + 2] = cz + rz * sr + uz * su;
}

/**
 * @param engine  needed to read the current camera basis for CPU billboarding
 * @param capacity max simultaneous sprites
 * @param opts.nightFade  0 = always fully visible (strobe/beacon/landing), 1 = fades in at dusk
 *                        and out at dawn (headlights/taillights/nav lights), with a small
 *                        always-on floor for `floor` (e.g. daytime running lights).
 * @param opts.floor       minimum day-time alpha multiplier when nightFade=1 (default 0)
 * @param opts.soft         glow falloff exponent (higher = tighter core)
 */
export function createLightPool(engine, capacity, { nightFade = 1, floor = 0, soft = 1.6 } = {}) {
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(capacity * 4 * 3);
  const colArr = new Float32Array(capacity * 4 * 3);
  const uvArr = new Float32Array(capacity * 4 * 2);
  const idx = capacity * 4 > 65535 ? new Uint32Array(capacity * 6) : new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    uvArr.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    const b = i * 4;
    idx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
  }
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    fog: false,
    reflectivity: 0,
  });
  mat.customProgramCacheKey = () => `trafficLight_${nightFade}_${floor}_${soft}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = engine.sharedUniforms.uNight;
    // NB: MeshBasicMaterial only declares `vUv` when a texture map is set, so this carries its
    // own varying (from the raw `uv` attribute, which IS always declared when present).
    shader.vertexShader = `varying vec2 vXY;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vXY = uv - 0.5;'
    );
    shader.fragmentShader = `varying vec2 vXY;\nuniform float uNight;\n${shader.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      `
      float _d = length( vXY ) * 2.0;
      float _glow = pow( clamp( 1.0 - _d, 0.0, 1.0 ), ${soft.toFixed(2)} );
      float _nf = ${nightFade.toFixed(2)} > 0.5 ? max( smoothstep( 0.0, 0.6, uNight ), ${floor.toFixed(3)} ) : 1.0;
      gl_FragColor.rgb *= _glow;
      gl_FragColor.a *= _glow * _nf;
      #include <dithering_fragment>
      `
    );
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; // sprites are spread over the whole simulated area
  mesh.renderOrder = 10;

  return {
    mesh,
    capacity,
    /** Place sprite `i` at world (x,y,z) with linear color*intensity and half-size `size` meters. */
    set(i, x, y, z, r, g, b, size) {
      const cam = engine.camera;
      _right.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(size);
      _up.setFromMatrixColumn(cam.matrixWorld, 1).multiplyScalar(size);
      const off = i * 12;
      writeCorner(posArr, off, x, y, z, _right.x, _right.y, _right.z, _up.x, _up.y, _up.z, -1, -1);
      writeCorner(posArr, off + 3, x, y, z, _right.x, _right.y, _right.z, _up.x, _up.y, _up.z, 1, -1);
      writeCorner(posArr, off + 6, x, y, z, _right.x, _right.y, _right.z, _up.x, _up.y, _up.z, 1, 1);
      writeCorner(posArr, off + 9, x, y, z, _right.x, _right.y, _right.z, _up.x, _up.y, _up.z, -1, 1);
      const c = i * 12;
      for (let k = 0; k < 4; k++) { colArr[c + k * 3] = r; colArr[c + k * 3 + 1] = g; colArr[c + k * 3 + 2] = b; }
    },
    hide(i) {
      const off = i * 12;
      for (let k = 0; k < 4; k++) { posArr[off + k * 3] = 0; posArr[off + k * 3 + 1] = 0; posArr[off + k * 3 + 2] = 0; }
    },
    commit() {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
