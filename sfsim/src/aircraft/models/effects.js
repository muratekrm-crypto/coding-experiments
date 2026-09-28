// Visual effects attached to aircraft models (agent M): F-16 afterburner flame (additive, animated,
// shock diamonds), scaled with throttle/afterburner. HDR radiance per ARCHITECTURE §6 / R's table.
import * as THREE from 'three';

export class AfterburnerFlame {
  constructor(parent, { pos = [0, 0, 5.4], radius = 0.42, length = 4.2 } = {}) {
    const geo = new THREE.CylinderGeometry(radius * 0.35, radius, length, 32, 24, true);
    geo.translate(0, -length / 2, 0);
    geo.rotateX(-Math.PI / 2);                  // axis -> +Z (aft), apex at z = length
    this.uniforms = { uT: { value: 0 }, uI: { value: 0 }, uLen: { value: length } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uT, uI, uLen;
        #include <logdepthbuf_pars_fragment>
        float h(float n){ return fract(sin(n) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h(i.x+i.y*57.0), h(i.x+1.0+i.y*57.0), f.x), mix(h(i.x+(i.y+1.0)*57.0), h(i.x+1.0+(i.y+1.0)*57.0), f.x), f.y); }
        void main(){
          #include <logdepthbuf_fragment>
          float z = clamp(vP.z / uLen, 0.0, 1.0);
          float ang = atan(vP.y, vP.x);
          float n = noise(vec2(ang * 3.0, vP.z * 3.0 - uT * 40.0)) * 0.5 + noise(vec2(ang * 7.0, vP.z * 9.0 - uT * 70.0)) * 0.5;
          float diamonds = 0.55 + 0.45 * pow(abs(sin(z * 18.0 - 0.6)), 6.0) * (1.0 - z);
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.2);
          float core = (1.0 - rim) * (1.0 - z);
          float fall = pow(1.0 - z, 1.6);
          vec3 hot = vec3(1.0, 0.75, 0.45), blue = vec3(0.35, 0.55, 1.0);
          vec3 col = mix(hot, blue, core * 0.7) * (0.6 + 0.8 * n) * diamonds;
          float a = uI * fall * (0.35 + 0.65 * (1.0 - rim));
          gl_FragColor = vec4(col * a * 18.0, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.fromArray(pos);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
    parent.add(this.mesh);
    this.level = 0;
  }
  update(dt, ab, throttle) {
    const target = ab ? 0.55 + 0.45 * Math.max(0, (throttle - 0.85) / 0.15) : 0;
    this.level += (target - this.level) * (1 - Math.exp(-dt / 0.25));
    this.uniforms.uT.value = (this.uniforms.uT.value + dt) % 100;
    this.uniforms.uI.value = this.level;
    this.mesh.visible = this.level > 0.01;
    this.mesh.scale.set(1, 1, 0.75 + 0.25 * this.level);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
