// Planar reflections for water quality 'ultra': renders the objects on layer 2 ("reflect":
// terrain, bridges, tall buildings, landmarks) from the camera mirrored across y = 0 into a
// half-resolution HDR target (oblique near plane clips everything below the water). The water
// shader projects it with `wReflMatrix` and composites it over the sky reflection by alpha.

import * as THREE from 'three';

export class PlanarReflection {
  constructor(renderer) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: false });
    this.rt.texture.colorSpace = THREE.NoColorSpace;
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(2);
    this.matrix = new THREE.Matrix4();
    this._v = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this._n = new THREE.Vector3(0, 1, 0);
    this._plane = new THREE.Plane();
    this._clip = new THREE.Vector4();
    this._q = new THREE.Vector4();
    this._clear = new THREE.Color();
    this.scale = 0.5;
  }

  setSize(w, h) {
    const W = Math.max(4, Math.floor(w * this.scale)), H = Math.max(4, Math.floor(h * this.scale));
    if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
  }

  /** Render the mirrored view. Returns false when not applicable (camera below the water). */
  render(scene, camera) {
    if (camera.position.y <= 0.05) return false;
    const c = this.cam;
    const r = this.renderer;
    // mirror position / target / up across y = 0
    c.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const e = camera.matrixWorld.elements;
    this._t.set(-e[8], -e[9], -e[10]).add(camera.position);   // look target (camera looks down -Z)
    this._t.y = -this._t.y;
    c.up.set(e[4], -e[5], e[6]);
    c.lookAt(this._t);
    c.far = camera.far; c.near = camera.near; c.fov = camera.fov; c.aspect = camera.aspect;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // texture matrix (world -> reflection uv)
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrix.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // oblique near plane = water plane (Lengyel), in the mirrored camera's view space
    this._plane.setFromNormalAndCoplanarPoint(this._n, this._v.set(0, 0, 0)).applyMatrix4(c.matrixWorldInverse);
    const cp = this._clip.set(this._plane.normal.x, this._plane.normal.y, this._plane.normal.z, this._plane.constant);
    const pm = c.projectionMatrix.elements;
    const q = this._q.set((Math.sign(cp.x) + pm[8]) / pm[0], (Math.sign(cp.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    cp.multiplyScalar(2 / cp.dot(q));
    pm[2] = cp.x; pm[6] = cp.y; pm[10] = cp.z + 1 - 0.003; pm[14] = cp.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    // render (no shadow-map refresh, no background, transparent clear -> alpha = coverage)
    const prevRT = r.getRenderTarget();
    const prevAuto = r.autoClear;
    const prevShadow = r.shadowMap.autoUpdate;
    const prevBg = scene.background;
    const prevAlpha = r.getClearAlpha();
    r.getClearColor(this._clear);
    r.shadowMap.autoUpdate = false;
    scene.background = null;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.autoClear = true;
    r.clear(true, true, false);
    r.render(scene, c);
    r.setRenderTarget(prevRT);
    r.setClearColor(this._clear, prevAlpha);
    r.autoClear = prevAuto;
    r.shadowMap.autoUpdate = prevShadow;
    scene.background = prevBg;
    return true;
  }

  dispose() { this.rt.dispose(); }
}
