// Particle effects + skid marks driven directly by vehicle state (see docs/ARCHITECTURE.md Vehicle contract).
//   - tyre smoke / dust : THREE.Points ring buffer with a procedural soft-puff shader
//   - sparks            : additive HDR line segments (bloom-friendly), emitted on wall/car impacts
//   - skid marks        : ring buffer of ribbon quads laid on the asphalt (+ optional world.rubber stamping)
import * as THREE from 'three';
import { CAR } from '../data/dims.js';
import { SURFACE } from '../track/Track.js';

const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

export class Effects {
  constructor(scene, track, { smoke = 2200, sparks = 900, skidQuads = 36000 } = {}) {
    this.scene = scene; this.track = track;
    this.rubber = null;
    this._initSmoke(smoke);
    this._initSparks(sparks);
    this._initSkids(skidQuads);
    this.camPos = new THREE.Vector3();
    this.sunTint = new THREE.Color(1, 0.97, 0.92);
    this.density = 1;        // quality scaling for emission
    this.wheelState = new Map(); // key -> {active,lastX,lastY,lastZ}
    this._g = {};
  }

  setRubber(r) { this.rubber = r; }
  setDensity(d) { this.density = d; }
  setSunTint(c, intensity = 1) { this.sunTint.copy(c).multiplyScalar(intensity); this.smokeMat.uniforms.uTint.value.copy(this.sunTint); }

  // ------------------------------------------------------------------ smoke
  _initSmoke(n) {
    this.smokeN = n; this.smokeHead = 0;
    this.sPos = new Float32Array(n * 3); this.sVel = new Float32Array(n * 3);
    this.sAge = new Float32Array(n).fill(2); this.sLife = new Float32Array(n).fill(1);
    this.sSize = new Float32Array(n); this.sSeed = new Float32Array(n); this.sCol = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAge', new THREE.BufferAttribute(this.sAge, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.sSize, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(this.sSeed, 1));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.sCol, 3));
    this.smokeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true,
      uniforms: { uScale: { value: 600 }, uTint: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: /* glsl */`
        attribute float aAge; attribute float aSize; attribute float aSeed; attribute vec3 aCol;
        varying float vAge; varying float vSeed; varying vec3 vCol;
        uniform float uScale;
        void main(){
          vAge = aAge; vSeed = aSeed; vCol = aCol;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float grow = 0.55 + 2.4 * clamp(aAge, 0.0, 1.0);
          gl_PointSize = clamp(aSize * grow * uScale / max(-mv.z, 0.5), 0.0, 300.0);
          gl_Position = projectionMatrix * mv;
          if (aAge >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // dead -> clipped
        }`,
      fragmentShader: /* glsl */`
        varying float vAge; varying float vSeed; varying vec3 vCol;
        uniform vec3 uTint;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float c = cos(vSeed * 6.283), s = sin(vSeed * 6.283);
          vec2 q = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
          float r = length(q);
          float n = noise(q * 2.6 + vSeed * 31.0) * 0.6 + noise(q * 5.5 + vSeed * 17.0) * 0.4;
          float a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.55);
          float fade = smoothstep(0.0, 0.08, vAge) * (1.0 - smoothstep(0.35, 1.0, vAge));
          a *= fade * 0.55;
          if (a < 0.004) discard;
          vec3 col = vCol * uTint * (0.85 + 0.15 * n);
          gl_FragColor = vec4(col, a);
        }`,
    });
    this.smoke = new THREE.Points(g, this.smokeMat);
    this.smoke.frustumCulled = false; this.smoke.renderOrder = 5;
    this.scene.add(this.smoke);
  }

  _emitSmoke(x, y, z, vx, vy, vz, size, life, r, g, b) {
    const i = this.smokeHead; this.smokeHead = (i + 1) % this.smokeN;
    const k = i * 3;
    this.sPos[k] = x; this.sPos[k + 1] = y; this.sPos[k + 2] = z;
    this.sVel[k] = vx; this.sVel[k + 1] = vy; this.sVel[k + 2] = vz;
    this.sAge[i] = 0; this.sLife[i] = life; this.sSize[i] = size; this.sSeed[i] = Math.random();
    this.sCol[k] = r; this.sCol[k + 1] = g; this.sCol[k + 2] = b;
  }

  // ------------------------------------------------------------------ sparks
  _initSparks(n) {
    this.sparkN = n; this.sparkHead = 0;
    this.kPos = new Float32Array(n * 3); this.kVel = new Float32Array(n * 3); this.kLife = new Float32Array(n);
    this.kAgeMax = new Float32Array(n).fill(0.0001); this.kAge = new Float32Array(n).fill(9);
    this.kSegPos = new Float32Array(n * 6); this.kSegCol = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.kSegPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.kSegCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkMat = new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
    this.sparks = new THREE.LineSegments(g, this.sparkMat);
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 6;
    this.scene.add(this.sparks);
  }

  _emitSpark(x, y, z, vx, vy, vz, life) {
    const i = this.sparkHead; this.sparkHead = (i + 1) % this.sparkN; const k = i * 3;
    this.kPos[k] = x; this.kPos[k + 1] = y; this.kPos[k + 2] = z;
    this.kVel[k] = vx; this.kVel[k + 1] = vy; this.kVel[k + 2] = vz;
    this.kAge[i] = 0; this.kAgeMax[i] = life;
  }

  burstSparks(x, y, z, vx, vy, vz, count, spread = 6) {
    count = Math.floor(count * this.density);
    for (let i = 0; i < count; i++) {
      const sp = 0.25 + Math.random();
      this._emitSpark(x + rnd(0.2), y + Math.random() * 0.3, z + rnd(0.2),
        vx * 0.25 * sp + rnd(spread), Math.random() * spread * 0.8 + 1, vz * 0.25 * sp + rnd(spread), 0.35 + Math.random() * 0.7);
    }
  }

  // ------------------------------------------------------------------ skid marks
  _initSkids(quads) {
    this.skidN = quads; this.skidHead = 0; this.skidCount = 0;
    this.skPos = new Float32Array(quads * 4 * 3); this.skCol = new Float32Array(quads * 4 * 4);
    const idx = new Uint32Array(quads * 6);
    for (let q = 0; q < quads; q++) { const b = q * 4; idx.set([b, b + 1, b + 2, b + 2, b + 1, b + 3], q * 6); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.skPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.skCol, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setDrawRange(0, 0);
    this.skidMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0b, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
    this.skids = new THREE.Mesh(g, this.skidMat);
    this.skids.frustumCulled = false; this.skids.renderOrder = 2;
    this.scene.add(this.skids);
    this._skidDirty = false;
  }

  _skidSegment(ax, ay, az, bx, by, bz, nx, ny, nz, width, alpha) {
    // ribbon perpendicular to travel direction within the surface plane
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    // side = d x n
    let sx = dy * nz - dz * ny, sy = dz * nx - dx * nz, sz = dx * ny - dy * nx;
    const l = Math.hypot(sx, sy, sz) || 1; sx = sx / l * width * 0.5; sy = sy / l * width * 0.5; sz = sz / l * width * 0.5;
    const lift = 0.012;
    const q = this.skidHead; this.skidHead = (q + 1) % this.skidN; this.skidCount = Math.min(this.skidN, this.skidCount + 1);
    const p = q * 12, c = q * 16;
    const P = this.skPos;
    P[p] = ax - sx + nx * lift; P[p + 1] = ay - sy + ny * lift; P[p + 2] = az - sz + nz * lift;
    P[p + 3] = ax + sx + nx * lift; P[p + 4] = ay + sy + ny * lift; P[p + 5] = az + sz + nz * lift;
    P[p + 6] = bx - sx + nx * lift; P[p + 7] = by - sy + ny * lift; P[p + 8] = bz - sz + nz * lift;
    P[p + 9] = bx + sx + nx * lift; P[p + 10] = by + sy + ny * lift; P[p + 11] = bz + sz + nz * lift;
    for (let v = 0; v < 4; v++) { const o = c + v * 4; this.skCol[o] = 1; this.skCol[o + 1] = 1; this.skCol[o + 2] = 1; this.skCol[o + 3] = alpha; }
    this._skidDirty = true;
  }

  // ------------------------------------------------------------------ per-frame update
  update(dt, vehicles, camera) {
    dt = Math.min(dt, 0.05);
    this.camPos.copy(camera.position);
    this.smokeMat.uniforms.uScale.value = (this._viewportH || 720) * 0.5 / Math.tan((camera.fov * Math.PI) / 360);
    const dens = this.density;
    for (let vi = 0; vi < vehicles.length; vi++) {
      const v = vehicles[vi];
      const dx = v.position.x - this.camPos.x, dz = v.position.z - this.camPos.z;
      const near = dx * dx + dz * dz < 250 * 250;
      for (let w = 0; w < 4; w++) {
        const wh = v.wheels[w]; const key = vi * 4 + w;
        let st = this.wheelState.get(key); if (!st) { st = { active: false, x: 0, y: 0, z: 0, acc: 0 }; this.wheelState.set(key, st); }
        const c = wh.contact || wh;
        const onGround = wh.onGround !== false;
        const surf = wh.surface;
        const speed = Math.abs(v.speed || 0);
        const skid = wh.skid || 0;
        if (near && onGround) {
          // smoke / dust
          let rate = 0, r = 0.92, g = 0.92, b = 0.94, size = 1.3, rise = 0.9;
          if ((surf === SURFACE.ASPHALT || surf === SURFACE.APRON || surf === SURFACE.PIT) && skid > 0.3) { rate = (skid - 0.25) * 110 * Math.min(1, speed / 25); }
          else if (surf === SURFACE.GRASS || surf === SURFACE.SAND) {
            rate = Math.min(1, speed / 30) * 70 * (0.4 + skid); r = 0.52; g = 0.45; b = 0.32; size = 1.7; rise = 0.5;
            if (surf === SURFACE.GRASS) { r = 0.38; g = 0.36; b = 0.24; }
          }
          st.acc += rate * dens * dt;
          while (st.acc >= 1) {
            st.acc -= 1;
            this._emitSmoke(c.x + rnd(0.15), c.y + 0.12, c.z + rnd(0.15), (v.velocity.x * 0.12) + rnd(0.5), rise * (0.6 + Math.random() * 0.8), (v.velocity.z * 0.12) + rnd(0.5), size * (0.7 + Math.random() * 0.6), 1.3 + Math.random() * 1.4, r, g, b);
          }
          // skid marks (asphalt only)
          if (skid > 0.32 && (surf === SURFACE.ASPHALT || surf === SURFACE.APRON)) {
            if (st.active) {
              const sx = c.x - st.x, sz = c.z - st.z;
              if (sx * sx + sz * sz > 0.35) {
                const g2 = this.track.groundAt(c.x, c.z, v.s, this._g);
                this._skidSegment(st.x, st.y, st.z, c.x, g2.y, c.z, g2.nx, g2.ny, g2.nz, CAR.tireWidth * 0.8, Math.min(0.7, 0.18 + skid * 0.5));
                if (this.rubber) this.rubber.stamp(g2.s, g2.n, CAR.tireWidth * 0.5, Math.min(1, skid));
                st.x = c.x; st.y = g2.y; st.z = c.z;
              }
            } else { st.active = true; st.x = c.x; st.y = c.y; st.z = c.z; }
          } else st.active = false;
        } else st.active = false;
      }
      // sparks on fresh impacts
      const li = v.lastImpact;
      if (li && li.type && li.t !== undefined && li.t !== v._fxImpactT) {
        v._fxImpactT = li.t;
        const sp = li.speed || 10;
        this.burstSparks(li.x, li.y, li.z, v.velocity.x, v.velocity.y, v.velocity.z, Math.min(160, 12 + sp * 3.0));
        for (let k = 0; k < Math.min(18, 3 + sp * 0.4); k++) this._emitSmoke(li.x + rnd(0.3), li.y + 0.3, li.z + rnd(0.3), rnd(1.4), 0.6 + Math.random(), rnd(1.4), 1.7, 1.5 + Math.random(), 0.7, 0.7, 0.72);
      }
      // continuous scrape sparks while grinding the wall
      if (v.scraping) {
        const p = v.scrapePoint || v.position;
        if (Math.random() < 0.7) this.burstSparks(p.x, p.y, p.z, v.velocity.x, 0, v.velocity.z, 3, 4);
      }
    }
    this._step(dt);
  }

  _step(dt) {
    const n = this.smokeN, P = this.sPos, V = this.sVel, A = this.sAge, L = this.sLife;
    for (let i = 0; i < n; i++) {
      if (A[i] >= 1) continue;
      A[i] += dt / L[i];
      const k = i * 3;
      V[k] *= 1 - 0.9 * dt; V[k + 1] += (0.25 - 0.25 * A[i]) * dt; V[k + 2] *= 1 - 0.9 * dt;
      P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
    }
    this.smoke.geometry.attributes.position.needsUpdate = true;
    this.smoke.geometry.attributes.aAge.needsUpdate = true;
    this.smoke.geometry.attributes.aSize.needsUpdate = true;
    this.smoke.geometry.attributes.aSeed.needsUpdate = true;
    this.smoke.geometry.attributes.aCol.needsUpdate = true;

    // sparks
    const sn = this.sparkN, KP = this.kPos, KV = this.kVel, KA = this.kAge, KM = this.kAgeMax, SP = this.kSegPos, SC = this.kSegCol;
    for (let i = 0; i < sn; i++) {
      const o = i * 6;
      if (KA[i] >= KM[i]) { SP[o] = SP[o + 1] = SP[o + 2] = SP[o + 3] = SP[o + 4] = SP[o + 5] = 0; SC[o] = SC[o + 1] = SC[o + 2] = SC[o + 3] = SC[o + 4] = SC[o + 5] = 0; continue; }
      KA[i] += dt;
      const k = i * 3;
      KV[k + 1] -= 9.81 * dt;
      KP[k] += KV[k] * dt; KP[k + 1] += KV[k + 1] * dt; KP[k + 2] += KV[k + 2] * dt;
      if (KP[k + 1] < this._floorY(KP[k], KP[k + 2])) { KP[k + 1] = this._floorY(KP[k], KP[k + 2]); KV[k + 1] *= -0.35; KV[k] *= 0.7; KV[k + 2] *= 0.7; }
      const t = KA[i] / KM[i], f = 1 - t;
      SP[o] = KP[k]; SP[o + 1] = KP[k + 1]; SP[o + 2] = KP[k + 2];
      SP[o + 3] = KP[k] - KV[k] * 0.035; SP[o + 4] = KP[k + 1] - KV[k + 1] * 0.035; SP[o + 5] = KP[k + 2] - KV[k + 2] * 0.035;
      // HDR orange -> deep red as they cool (values >1 feed the bloom)
      SC[o] = 9 * f; SC[o + 1] = 3.6 * f * f; SC[o + 2] = 0.6 * f * f * f;
      SC[o + 3] = 3 * f; SC[o + 4] = 1.0 * f * f; SC[o + 5] = 0.1 * f * f * f;
    }
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.sparks.geometry.attributes.color.needsUpdate = true;

    if (this._skidDirty) {
      const g = this.skids.geometry;
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      g.setDrawRange(0, this.skidCount * 6);
      this._skidDirty = false;
    }
  }

  _floorY(x, z) { return this.track.groundAt(x, z, undefined, this._g2 || (this._g2 = {})).y + 0.02; }

  clear() {
    this.sAge.fill(2); this.kAge.fill(9); this.skidCount = 0; this.skidHead = 0; this.skids.geometry.setDrawRange(0, 0);
    this.wheelState.clear();
  }

  dispose() {
    for (const o of [this.smoke, this.sparks, this.skids]) { this.scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
  }
}
