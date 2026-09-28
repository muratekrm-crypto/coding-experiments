// Aircraft exterior lights (agent M): nav (red/green/white, sector-limited), beacon, strobes (double
// flash), landing/taxi (max 2 SpotLights + additive glare sprites + faint beam cones), logo lights,
// driven by player.lights + FGProps flash states, scaled for HDR bloom (ARCHITECTURE §6).
// Light definitions come from meta.json `lights` (body frame positions/directions).
import * as THREE from 'three';

let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const s = 128, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.08, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.22, 'rgba(255,255,255,0.35)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  // subtle star streaks
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(0, s / 2 - 1, s, 2); g.fillRect(s / 2 - 1, 0, 2, s);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

const COLORS = { red: new THREE.Color(1.0, 0.06, 0.03), green: new THREE.Color(0.1, 1.0, 0.35), white: new THREE.Color(1, 1, 1),
  strobe: new THREE.Color(0.9, 0.95, 1.0), landing: new THREE.Color(1.0, 0.92, 0.8), logo: new THREE.Color(1, 0.97, 0.9) };

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();

export class AircraftLights {
  constructor(defs, parent, { engine } = {}) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'aircraft-lights';
    parent.add(this.group);
    this.items = [];
    this.spots = [];
    const tex = glowTexture();
    let nspots = 0;
    for (const d of defs || []) {
      const pos = new THREE.Vector3().fromArray(d.pos || [0, 0, 0]);
      const dir = new THREE.Vector3().fromArray(d.dir || [0, 0, -1]).normalize();
      const color = (COLORS[d.color] || COLORS[d.type] || COLORS.white).clone();
      const mat = new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false });
      const spr = new THREE.Sprite(mat);
      spr.position.copy(pos);
      spr.renderOrder = 10;
      spr.frustumCulled = false;
      this.group.add(spr);
      const it = { def: d, type: d.type, pos, dir, color, spr, mat, size: d.size || (d.type === 'strobe' ? 0.9 : d.type === 'landing' || d.type === 'taxi' ? 1.1 : 0.45), spread: d.spread || 180, level: 0 };
      if ((d.type === 'landing' || d.type === 'taxi') && nspots < 2 && d.spot !== false) {
        const sl = new THREE.SpotLight(0xfff1dd, 0, d.range || 600, THREE.MathUtils.degToRad(d.angle || 14), 0.45, 1.6);
        sl.position.copy(pos);
        sl.target.position.copy(pos).addScaledVector(dir, 50);
        sl.castShadow = false;
        this.group.add(sl, sl.target);
        it.spot = sl; nspots++;
        // faint beam cone (visible in haze / at night)
        const len = Math.min(25, (d.range || 600) * 0.04), rad = Math.tan(THREE.MathUtils.degToRad(d.angle || 14)) * len;
        const cg = new THREE.ConeGeometry(rad, len, 24, 1, true);
        cg.translate(0, -len / 2, 0);
        cg.rotateX(Math.PI / 2);         // apex at origin, opening towards -Z; then oriented to dir
        const cm = new THREE.ShaderMaterial({
          uniforms: { uColor: { value: new THREE.Color(1, 0.95, 0.85) }, uI: { value: 0 }, uLen: { value: len } },
          vertexShader: `varying float vD; varying vec3 vN; varying vec3 vV; uniform float uLen;
            #include <common>
            #include <logdepthbuf_pars_vertex>
            void main(){ vD = clamp(-position.z / uLen, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(position,1.0);
              vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;
              #include <logdepthbuf_vertex>
            }`,
          fragmentShader: `varying float vD; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uI;
            #include <logdepthbuf_pars_fragment>
            void main(){
              #include <logdepthbuf_fragment>
              float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
              float a = uI * (1.0 - vD) * (1.0 - vD) * edge * 0.005; gl_FragColor = vec4(uColor * a, 1.0); }`,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        });
        const cone = new THREE.Mesh(cg, cm);
        cone.position.copy(pos);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
        cone.frustumCulled = false;
        cone.renderOrder = 9;
        this.group.add(cone);
        it.cone = cone;
      }
      this.items.push(it);
    }
    this.strobePhase = Math.random();
  }

  /**
   * lights: player.lights; props: FGProps (flash states); camLocal: camera position in model frame;
   * camDist: m; night: 0..1; pxAngle: radians per pixel (for a minimum on-screen size).
   */
  update({ lights = {}, props, camLocal, camDist = 30, night = 0, pxAngle = 0.001, t = 0 }) {
    const V = props?.V || {};
    const vis = 0.35 + 0.65 * night;                   // sprites are subtle in daylight (bloom would wash them out)
    for (const it of this.items) {
      let on = 0, inten = 1;
      switch (it.type) {
        case 'nav': on = lights.nav ? 1 : 0; inten = 35; break;
        case 'beacon': on = lights.beacon ? (V.beacon ?? 0) : 0; inten = 120; break;
        case 'strobe': on = lights.strobe ? (it.def.color === 'white' ? (V.strobe ?? 0) : (V.strobe ?? 0)) : 0; inten = 300; break;
        case 'landing': on = lights.landing ? 1 : 0; inten = 150; break;
        case 'taxi': on = lights.taxi ? 1 : 0; inten = 80; break;
        case 'logo': on = lights.logo ? 1 : 0; inten = 6; break;
        default: on = 0;
      }
      // directional sector falloff (nav lights, landing lights point forward)
      _v.copy(camLocal || _w.set(0, 0, 30)).sub(it.pos);
      const d = Math.max(0.3, _v.length());
      _v.divideScalar(d);
      let sector = 1;
      if (it.type === 'nav' || it.type === 'landing' || it.type === 'taxi' || it.type === 'logo') {
        const c = _v.dot(it.dir), half = THREE.MathUtils.degToRad(it.spread / 2);
        const ang = Math.acos(Math.max(-1, Math.min(1, c)));
        sector = it.type === 'nav' ? THREE.MathUtils.smoothstep(half + 0.12 - ang, 0, 0.24) : Math.pow(Math.max(0, c), it.type === 'logo' ? 0.5 : 6) * 1.0 + 0.04;
      }
      const level = on * sector;
      it.level = level;
      const show = level > 0.002;
      it.spr.visible = show;
      if (show) {
        const k = inten * level * (it.type === 'strobe' || it.type === 'beacon' ? 1 : vis);
        it.mat.color.copy(it.color).multiplyScalar(k);
        // keep a minimum screen size so lights read at distance (MSFS style)
        const minSize = pxAngle * d * (it.type === 'strobe' ? 18 : it.type === 'landing' ? 22 : 9);
        const s = Math.max(it.size * (0.6 + 0.4 * Math.min(1, level)), minSize);
        it.spr.scale.setScalar(s);
      }
      if (it.spot) {
        const sOn = it.type === 'landing' ? (lights.landing ? 1 : 0) : (lights.taxi ? 1 : 0);
        it.spot.intensity = sOn ? (it.type === 'landing' ? 1800 : 700) * (0.3 + 0.7 * night) : 0;   // R: 1 unit ~ 30 klx
        it.spot.visible = sOn > 0;
        if (it.cone) { it.cone.visible = sOn > 0 && night > 0.05; it.cone.material.uniforms.uI.value = sOn * night; }
      }
    }
  }

  dispose() {
    for (const it of this.items) { it.mat.dispose(); it.cone?.geometry.dispose(); it.cone?.material.dispose(); }
    this.group.removeFromParent();
  }
}
