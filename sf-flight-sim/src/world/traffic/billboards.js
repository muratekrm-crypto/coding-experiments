// Shared additive/blended camera-facing light-sprite system, used for vehicle headlights &
// taillights, boat navigation lights, aircraft nav/strobe/beacon/landing lights and the wake
// foam trail. One InstancedMesh (one draw call) per pool. Billboarding and the soft radial glow
// are done in the vertex/fragment shader (onBeforeCompile patch on MeshBasicMaterial, so log
// depth + instancing are handled by the built-in chunks automatically).
//
// Layout choice: instanceMatrix carries translation (world anchor) + uniform scale (sprite half
// size in meters); instanceColor carries linear HDR color * intensity. Rotation in instanceMatrix
// is ignored by the shader (billboards always face the camera), so callers may leave it identity.

import * as THREE from 'three';
import { sharedUniforms } from '../../core/env.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * @param capacity max simultaneous sprites
 * @param opts.nightFade  0 = always fully visible (strobe/beacon/landing), 1 = fades in at dusk
 *                        and out at dawn (headlights/taillights/nav lights), with a small
 *                        always-on floor for `floor` (e.g. daytime running lights).
 * @param opts.floor       minimum day-time alpha multiplier when nightFade=1 (default 0)
 * @param opts.soft         glow falloff exponent (higher = tighter core)
 */
export function createLightPool(capacity, { nightFade = 1, floor = 0, soft = 1.6 } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geo, makeMaterial(nightFade, floor, soft), capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // instances are spread over the whole simulated area
  mesh.renderOrder = 10;
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < capacity; i++) { mesh.setColorAt(i, white); }
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  // Every instance starts hidden (zero scale) until a subsystem places it this frame.
  _s.set(0, 0, 0);
  for (let i = 0; i < capacity; i++) { _m.compose(_zero(), _q.identity(), _s); mesh.setMatrixAt(i, _m); }

  return {
    mesh,
    capacity,
    /** Place sprite `i` at world (x,y,z) with linear color*intensity and half-size `size` meters. */
    set(i, x, y, z, r, g, b, size) {
      _s.set(size, size, size);
      _m.compose(_pos(x, y, z), _q.identity(), _s);
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _c.setRGB(r, g, b));
    },
    hide(i) {
      _m.compose(_zero(), _q.identity(), _s.set(0, 0, 0));
      mesh.setMatrixAt(i, _m);
    },
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { geo.dispose(); mesh.material.dispose(); },
  };
}

const _zeroV = new THREE.Vector3();
function _zero() { return _zeroV.set(0, 0, 0); }
const _posV = new THREE.Vector3();
function _pos(x, y, z) { return _posV.set(x, y, z); }

// NB (found by exhaustive diagnosis while integrating): in this project's render pipeline, an
// InstancedMesh with a *transparent* material silently renders nothing (verified with a plain,
// unmodified MeshBasicMaterial + instanceColor, no custom shader at all — a non-instanced Mesh
// with the identical transparent+additive material renders correctly, and an InstancedMesh with
// an opaque material also renders correctly, isolating the failure to instancing+transparency
// together). Reported to the coordinator. Workaround here: render the sprites **opaque**
// (depthWrite/depthTest on) and `discard` outside the soft circle / when fully faded, instead of
// alpha-blending — the bloom pass still turns the bright opaque disc into a soft glow (confirmed
// visually), so the look is essentially the same.
function makeMaterial(nightFade, floor, soft) {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    fog: false,
    reflectivity: 0, // scene.environment (IBL) must not tint/replace these emissive sprites
    envMapIntensity: 0,
  });
  mat.customProgramCacheKey = () => `trafficLight_${nightFade}_${floor}_${soft}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);
    // NB: MeshBasicMaterial only declares `vUv` when a texture map is set, so this billboard
    // (which has none) carries its own local-quad-coordinate varying instead.
    shader.vertexShader = `varying vec2 vXY;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      `
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
      float _billSize = length( instanceMatrix[0].xyz );
      mvPosition.xy += position.xy * _billSize;
      gl_Position = projectionMatrix * mvPosition;
      vXY = position.xy;
      `
    );
    shader.fragmentShader = `varying vec2 vXY;\nuniform float uNight;\n${shader.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      `
      float _d = length( vXY ) * 2.0;
      float _glow = pow( clamp( 1.0 - _d, 0.0, 1.0 ), ${soft.toFixed(2)} );
      float _nf = ${nightFade.toFixed(2)} > 0.5 ? max( smoothstep( 0.0, 0.6, uNight ), ${floor.toFixed(3)} ) : 1.0;
      float _vis = _glow * _nf;
      if ( _vis < 0.035 ) discard;
      gl_FragColor.rgb *= _vis;
      gl_FragColor.a = 1.0;
      #include <dithering_fragment>
      `
    );
  };
  return mat;
}
