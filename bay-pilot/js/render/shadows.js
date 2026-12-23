import * as THREE from '../../vendor/three.min.js';
import { U } from './uniforms.js';
import { HEAD } from './glsl.js';

// Four sun-shadow cascades in one depth atlas. Everything is drawn relative to
// the camera; far cascades refresh less often and are shifted in between.
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const BIASR = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1);
export const DEPTH_FRAG = HEAD + 'out vec4 o; void main(){ o=vec4(1.); }';

export class Shadows {
  constructor(renderer, { res = 2048, radii = [9, 130, 850, 5200], every = [1, 1, 3, 9] } = {}) {
    this.r = renderer; this.radii = radii; this.rev = renderer.reversed; this.n = 0; U.uShadowR.value.fromArray(radii); this.resize(res, every);
    this.c = radii.map((R, i) => {
      const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 1); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; if (this.rev) cam._reversedDepth = true;
      return { i, R, cam, scene: new THREE.Scene(), base: new THREE.Matrix4(), at: new THREE.Vector3(1e9, 0, 0), sun: new THREE.Vector3(), depth: [40, 600, 2600, 9000][i], frustum: new THREE.Frustum(), on: true, users: [] };
    });
    for (const c of this.c) c.scene.matrixWorldAutoUpdate = true;
    this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3(); this.p = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.t = new THREE.Matrix4();
  }
  resize(res, every = this.every) {
    this.every = every; if (res === this.res) return; this.res = res; this.n = 0; this.fresh = true; if (this.target) { this.target.depthTexture.dispose(); this.target.dispose(); }
    const d = new THREE.DepthTexture(res * 2, res * 2, this.rev ? THREE.FloatType : THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.LinearFilter; d.compareFunction = this.rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare;
    this.target = new THREE.WebGLRenderTarget(res * 2, res * 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: d, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    U.tShadow.value = d; U.uShadowRes.value = res * 2; U.uShadowTexel.value.fromArray(this.radii.map(r => 2 * r / res));
  }
  // prepare(view) lets each world system choose what it draws into a cascade
  update(cam, fwd, prepare, focus) {
    const r = this.r, sun = U.uSunDir.value, on = U.uSunCol.value.x + U.uSunCol.value.y > 0.004 && sun.y > 0.012; this.n++;
    U.uShadowOn.value = on ? 1 : 0; if (this.fresh) { r.setRenderTarget(this.target); r.clear(true, true, false); r.setRenderTarget(null); this.fresh = false; } if (!on) return;   // a map made at night must exist too, or nothing at all is drawn
    this.z.copy(sun); this.x.set(0, 1, 0).cross(this.z); if (this.x.lengthSq() < 1e-4) this.x.set(1, 0, 0); this.x.normalize(); this.y.crossVectors(this.z, this.x);
    for (const c of this.c) {
      if (!c.on) { U.uShadowTexel.value.setComponent(c.i, 0); continue; }
      const moved = c.sun.distanceToSquared(sun) > 2e-6, far = c.at.distanceTo(cam) > c.R * 0.12;
      if ((this.n + c.i) % this.every[c.i] && !far && !moved && this.n > 3) { this.set(c, cam); continue; }
      const s = 2 * c.R / this.res; const p = this.p;
      if (c.i === 0 && focus) p.copy(focus); else p.copy(cam).addScaledVector(fwd, c.R * 0.55);
      // snap to whole texels so edges do not crawl
      const u = Math.round(p.dot(this.x) / s) * s, v = Math.round(p.dot(this.y) / s) * s, w = p.dot(this.z);
      p.set(0, 0, 0).addScaledVector(this.x, u).addScaledVector(this.y, v).addScaledVector(this.z, w).sub(cam);
      const D = c.depth, k = c.cam; k.near = 0; k.far = 2 * D; k.updateProjectionMatrix();
      k.matrixWorld.makeBasis(this.x, this.y, this.z).setPosition(p.x + this.z.x * D, p.y + this.z.y * D, p.z + this.z.z * D); k.matrix.copy(k.matrixWorld); k.matrixWorldInverse.copy(k.matrixWorld).invert();
      this.m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); c.frustum.setFromProjectionMatrix(this.m, THREE.WebGLCoordinateSystem, this.rev);
      c.base.multiplyMatrices(this.rev ? BIASR : BIAS, this.m); c.at.copy(cam); c.sun.copy(sun);
      prepare(c, c.frustum);
      const q = this.res, ox = (c.i & 1) * q, oy = (c.i >> 1) * q; this.target.viewport.set(ox, oy, q, q); this.target.scissor.set(ox, oy, q, q); this.target.scissorTest = true;
      r.setRenderTarget(this.target); r.clear(true, true, false); const ac = r.autoClear; r.autoClear = false; r.render(c.scene, k); r.autoClear = ac;
      this.set(c, cam);
    }
    r.setRenderTarget(null);
  }
  set(c, cam) { this.t.makeTranslation(cam.x - c.at.x, cam.y - c.at.y, cam.z - c.at.z); U.uShadowM.value[c.i].multiplyMatrices(c.base, this.t); U.uShadowTexel.value.setComponent(c.i, 2 * c.R / this.res); }
  force() { this.n = 0; }
}
