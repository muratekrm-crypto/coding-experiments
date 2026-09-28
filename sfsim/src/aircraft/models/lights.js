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
  grd.addColorStop(0.06, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.16, 'rgba(255,255,255,0.22)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.04)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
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
      const it = { def: d, type: d.type, pos, dir, color, spr, mat, size: d.size || (d.type === 'strobe' ? 0.5 : d.type === 'landing' || d.type === 'taxi' ? 0.45 : 0.25), spread: d.spread || 180, level: 0 };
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
  update({ lights = {}, props, camLocal, camDist = 30, night = 0, pxAngle = 0.001, t = 0, view = 'external' }) {
    const V = props?.V || {};
    const cockpit = view === 'cockpit';
    // landing/taxi/logo glare exists only in the dark (they are barely visible by day)
    const darkGlare = THREE.MathUtils.smoothstep(night, 0.35, 0.85);
    for (const it of this.items) {
      let on = 0, inten = 1, minPx = 3, maxPx = 24;
      switch (it.type) {
        case 'nav': on = lights.nav ? 1 : 0; inten = 35; minPx = 3; maxPx = 22; break;
        case 'beacon': on = lights.beacon ? (V.beacon ?? 0) : 0; inten = 120; minPx = 3; maxPx = 34; break;
        case 'strobe': on = lights.strobe ? (V.strobe ?? 0) : 0; inten = 300; minPx = 4; maxPx = 56; break;
        case 'landing': on = lights.landing ? darkGlare : 0; inten = 150; minPx = 4; maxPx = 70; break;
        case 'taxi': on = lights.taxi ? darkGlare : 0; inten = 80; minPx = 3; maxPx = 48; break;
        case 'logo': on = lights.logo ? darkGlare : 0; inten = 6; minPx = 2; maxPx = 18; break;
        default: on = 0;
      }
      // never draw the own aircraft's glare from the cockpit (lead request): only tiny nav/strobe cores remain
      if (cockpit && (it.type === 'landing' || it.type === 'taxi' || it.type === 'logo')) on = 0;
      _v.copy(camLocal || _w.set(0, 0, 30)).sub(it.pos);
      const d = Math.max(0.3, _v.length());
      _v.divideScalar(d);
      // angular visibility: nav = its sector; landing/taxi/logo = only when the lamp points at the camera
      let sector = 1;
      const c = _v.dot(it.dir);
      if (it.type === 'nav') {
        const half = THREE.MathUtils.degToRad(it.spread / 2), ang = Math.acos(Math.max(-1, Math.min(1, c)));
        sector = THREE.MathUtils.smoothstep(half + 0.12 - ang, 0, 0.24);
      } else if (it.type === 'landing' || it.type === 'taxi') {
        const cone = Math.cos(THREE.MathUtils.degToRad((it.def.angle || 14) * 1.6));
        sector = c <= cone ? 0 : Math.pow((c - cone) / (1 - cone), 2);
      } else if (it.type === 'logo') {
        sector = Math.max(0, c);
      }
      const level = on * sector;
      it.level = level;
      const show = level > 0.003;
      it.spr.visible = show;
      if (show) {
        const k = inten * level * (it.type === 'strobe' || it.type === 'beacon' ? 1 : (0.35 + 0.65 * night));
        it.mat.color.copy(it.color).multiplyScalar(k);
        // world size, then clamp the projected size in pixels (small cores; bounded glare)
        const px = (it.size * (0.5 + 0.5 * Math.min(1, level))) / Math.max(1e-6, d * pxAngle);
        const maxP = cockpit ? Math.min(maxPx, 8) : maxPx;
        const clamped = Math.min(maxP, Math.max(minPx, px));
        it.spr.scale.setScalar(clamped * d * pxAngle);
      }
      if (it.spot) {
        const sOn = it.type === 'landing' ? (lights.landing ? 1 : 0) : (lights.taxi ? 1 : 0);
        it.spot.intensity = sOn ? (it.type === 'landing' ? 1800 : 700) * (0.05 + 0.95 * night) : 0;   // R: 1 unit ~ 30 klx
        it.spot.visible = sOn > 0;
        if (it.cone) { it.cone.visible = sOn > 0 && darkGlare > 0.01 && !cockpit; it.cone.material.uniforms.uI.value = sOn * darkGlare; }
      }
    }
  }

  dispose() {
    for (const it of this.items) { it.mat.dispose(); it.cone?.geometry.dispose(); it.cone?.material.dispose(); }
    this.group.removeFromParent();
  }
}
