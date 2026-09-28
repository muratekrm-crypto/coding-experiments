/* WW2 Chronicle — procedural aircraft for the 3D world: fighters, dive bombers, medium and
   heavy bombers, transports; flown along paths with spinning propeller discs, exhaust glow,
   searchlight cones and flak bursts. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null;
  const T = () => (THREE = THREE || W3.T());

  // aircraft classes by type id used in the film briefs
  const CLASS = {
    bf109: 'fighter', spitfire: 'fighter', hurricane: 'fighter', p51: 'fighter', p47: 'fighter', zero: 'fighter', wildcat: 'fighter', hellcat: 'fighter', yak: 'fighter', fw190: 'fighter', mig: 'fighter', il2: 'fighter',
    stuka: 'dive', dauntless: 'dive', val: 'dive', swordfish: 'biplane', kate: 'torpedo', avenger: 'torpedo',
    he111: 'medium', ju88: 'medium', b25: 'medium', wellington: 'medium', do17: 'medium', betty: 'medium', sm79: 'medium',
    lancaster: 'heavy', b17: 'heavy', b24: 'heavy', b29: 'heavy', halifax: 'heavy', stirling: 'heavy',
    c47: 'transport', ju52: 'transport', dc3: 'transport',
  };
  W3.planeClass = (id) => CLASS[id] || 'fighter';

  function lathe(pts, seg = 14) {
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  }
  function wing(span, root, tip, sweep = 0.2, thick = 0.25) {
    const s = new THREE.Shape();
    s.moveTo(0, -root / 2);
    s.lineTo(span, -tip / 2 + sweep);
    s.lineTo(span, tip / 2 + sweep);
    s.lineTo(0, root / 2);
    s.lineTo(0, -root / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: thick * 0.4, bevelThickness: thick * 0.4, bevelSegments: 1 });
    g.rotateX(Math.PI / 2); // span along +x, chord along z, thickness along y
    return g;
  }
  const PLANES = new Map();
  /* returns a Group with +x forward (nose), wings along z, and userData.props (prop discs) */
  function plane(id = 'bf109', o = {}) {
    T();
    const cls = CLASS[id] || id;
    const g = new THREE.Group();
    const col = o.color || (cls === 'heavy' ? '#2e3032' : cls === 'medium' ? '#3a3c36' : '#3c3e3a');
    const M = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.45 });
    const G = new THREE.MeshStandardMaterial({ color: '#1a2028', roughness: 0.1, metalness: 0.6 });
    const big = cls === 'heavy' ? 2.6 : cls === 'medium' || cls === 'transport' ? 1.8 : cls === 'torpedo' || cls === 'dive' ? 1.15 : 1;
    const Lf = 9 * big;
    const fus = new THREE.Mesh(lathe([[0.02, -Lf * 0.5], [0.35 * big, -Lf * 0.45], [0.62 * big, -Lf * 0.25], [0.68 * big, 0], [0.62 * big, Lf * 0.2], [0.4 * big, Lf * 0.42], [0.12 * big, Lf * 0.52]]), M);
    fus.rotation.z = -Math.PI / 2; // lathe axis y -> x
    g.add(fus);
    // canopy
    const can = new THREE.Mesh(new THREE.SphereGeometry(0.5 * big, 12, 8, 0, TAU, 0, Math.PI / 2), G);
    can.scale.set(cls === 'fighter' ? 2.2 : 1.6, 0.9, 0.9);
    can.position.set(cls === 'fighter' ? -0.5 : Lf * 0.3, 0.45 * big, 0);
    g.add(can);
    // wings
    const span = cls === 'heavy' ? 15.5 : cls === 'medium' ? 10.5 : cls === 'transport' ? 14 : cls === 'biplane' ? 6.5 : 5.5 * big;
    const root = cls === 'heavy' ? 5 : cls === 'medium' ? 3.4 : cls === 'transport' ? 4.2 : 2.2 * big;
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wing(span, root, root * 0.45, root * 0.15, 0.2 * big), M);
      w.position.set(cls === 'fighter' ? 0.8 : Lf * 0.08, cls === 'dive' ? -0.35 : -0.2 * big, 0);
      w.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      w.rotation.z = s * 0.05 * (cls === 'dive' ? 2 : 1);
      g.add(w);
      if (cls === 'biplane') {
        const w2 = w.clone();
        w2.position.y += 1.8;
        g.add(w2);
      }
    }
    // tail
    for (const s of [-1, 1]) {
      const tp = new THREE.Mesh(wing(span * 0.3, root * 0.6, root * 0.35, root * 0.12, 0.12 * big), M);
      tp.position.set(-Lf * 0.44, 0.1 * big, 0);
      tp.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(tp);
    }
    const twin = cls === 'heavy' && (id === 'lancaster' || id === 'b24' || id === 'halifax');
    for (const z of twin ? [-span * 0.3, span * 0.3] : [0]) {
      const fin = new THREE.Mesh(wing(1.6 * big, 1.9 * big, 0.9 * big, 0.5 * big, 0.12 * big), M);
      fin.rotation.set(0, 0, Math.PI / 2);
      fin.rotation.order = 'ZYX';
      fin.position.set(-Lf * 0.43, 0.2 * big, z);
      g.add(fin);
    }
    // engines and propellers
    const props = [];
    const discMat = new THREE.MeshBasicMaterial({ color: '#0a0a0a', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const eng = cls === 'heavy' ? [-0.62, -0.3, 0.3, 0.62] : cls === 'medium' || cls === 'transport' ? [-0.38, 0.38] : [];
    if (eng.length) {
      for (const f of eng) {
        const z = f * span;
        const n = new THREE.Mesh(lathe([[0.02, -2.2 * big * 0.5], [0.5 * big * 0.5, -1.6 * big * 0.5], [0.55 * big * 0.5, 0.8], [0.35 * big * 0.5, 1.8]]), M);
        n.rotation.z = -Math.PI / 2;
        n.position.set(Lf * 0.12 + 1.2, -0.25 * big, z);
        g.add(n);
        const d = new THREE.Mesh(new THREE.CircleGeometry(1.6 * (big / 2), 20), discMat);
        d.rotation.y = Math.PI / 2;
        d.position.set(Lf * 0.12 + 2.4, -0.25 * big, z);
        g.add(d);
        props.push(d);
      }
      if (cls === 'transport' || id === 'ju52') {
        const d = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), discMat);
        d.rotation.y = Math.PI / 2;
        d.position.set(Lf * 0.52, 0, 0);
        g.add(d);
      }
    } else {
      const d = new THREE.Mesh(new THREE.CircleGeometry(1.5 * big, 20), discMat);
      d.rotation.y = Math.PI / 2;
      d.position.set(Lf * 0.53, 0, 0);
      g.add(d);
      props.push(d);
    }
    g.traverse((m) => {
      if (m.isMesh && m.material !== discMat) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    g.userData.props = props;
    g.userData.cls = cls;
    g.userData.span = span * 2;
    return g;
  }
  W3.plane = plane;

  /* aircraft on paths: list of {id, path:(t)->{x,y,z,dx,dy,dz, bank}} */
  W3.flights = function (world, list) {
    T();
    const out = list.map((f) => {
      const m = plane(f.id, f);
      if (f.scale) m.scale.setScalar(f.scale);
      world.scene.add(m);
      return { m, f };
    });
    const q = new THREE.Quaternion(), fw = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    world.on((t) => {
      for (const { m, f } of out) {
        const p = f.path(t);
        m.position.set(p.x, p.y, p.z);
        dir.set(p.dx, p.dy, p.dz).normalize();
        // yaw/pitch from the direction, then bank around it
        const mtx = new THREE.Matrix4();
        const z = new THREE.Vector3().crossVectors(dir, up).normalize();
        const y = new THREE.Vector3().crossVectors(z, dir).normalize();
        mtx.makeBasis(dir, y, z);
        m.quaternion.setFromRotationMatrix(mtx);
        if (p.bank) {
          q.setFromAxisAngle(fw, p.bank);
          m.quaternion.multiply(q);
        }
        for (const d of m.userData.props) d.material.opacity = 0.25 + 0.1 * Math.sin(t * 40);
      }
    });
    return out;
  };
  /* straight-line path helper with gentle weave */
  W3.linePath = (x0, y0, z0, dx, dy, dz, speed, seed = 1) => (t) => {
    const l = Math.hypot(dx, dy, dz);
    const ux = dx / l, uy = dy / l, uz = dz / l;
    const w = Math.sin(t * 0.7 + seed) * 2;
    return { x: x0 + ux * speed * t, y: y0 + uy * speed * t + w * 0.4, z: z0 + uz * speed * t + w, dx: ux, dy: uy, dz: uz, bank: Math.sin(t * 0.7 + seed) * 0.06 };
  };

  /* a sea of cloud seen from above or below: fbm alpha plane at altitude y */
  W3.cloudDeck = function (world, o = {}) {
    T();
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      uniforms: Object.assign({ uTime: { value: 0 }, uCol: { value: new THREE.Color(o.color || '#c8ccd4') }, uShade: { value: new THREE.Color(o.shade || '#4a525c') }, uCov: { value: o.cover == null ? 0.55 : o.cover }, uSun: { value: new THREE.Vector3(...(o.sun || [0.5, 0.5, -0.7])).normalize() } }, THREE.UniformsLib.fog),
      vertexShader: 'varying vec3 vW; \n#include <fog_pars_vertex>\n void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n }',
      fragmentShader: `
        uniform float uTime, uCov; uniform vec3 uCol, uShade, uSun; varying vec3 vW;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<6;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
        void main(){
          vec2 uv = vW.xz * 0.0012 + vec2(uTime * 0.004, 0.0);
          float c = fbm(uv);
          float a = smoothstep(1.0 - uCov, 1.0 - uCov + 0.25, c);
          float lit = clamp((fbm(uv + uSun.xz * 0.02) - c) * 6.0 + 0.6, 0.0, 1.0);
          vec3 col = mix(uShade, uCol, lit);
          gl_FragColor = vec4(col, a * 0.95);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1).rotateX(-Math.PI / 2), mat);
    m.position.y = o.y || 1500;
    m.renderOrder = 4;
    world.scene.add(m);
    world.on((t) => (mat.uniforms.uTime.value = t));
    return m;
  };

  /* searchlight beams from the ground: [{x, z, az, el, sweep}] */
  W3.searchlights = function (world, list, o = {}) {
    T();
    const len = o.len || 900;
    const geo = new THREE.ConeGeometry(len * 0.035, len, 20, 1, true);
    geo.translate(0, -len / 2, 0);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uCol: { value: new THREE.Color(o.color || '#cfe0ff') }, uAmt: { value: o.amt || 0.35 }, uLen: { value: len } },
      vertexShader: 'varying float vD; varying vec3 vN; varying vec3 vV; void main(){ vD = position.z; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uAmt; uniform float uLen; varying float vD; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float f = (1.0 - smoothstep(0.0, uLen, vD)) * uAmt * edge; gl_FragColor = vec4(uCol * f, f); }',
    });
    const beams = list.map((s) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(s.x, s.y || 0, s.z);
      world.scene.add(m);
      return { m, s };
    });
    world.on((t) => {
      for (const { m, s } of beams) {
        const az = s.az + Math.sin(t * (s.speed || 0.25) + s.x) * (s.sweep == null ? 0.35 : s.sweep);
        const el = s.el + Math.sin(t * 0.17 + s.z) * 0.08;
        m.rotation.set(0, 0, 0);
        m.lookAt(m.position.x + Math.sin(az) * Math.cos(el), m.position.y + Math.sin(el), m.position.z - Math.cos(az) * Math.cos(el));
      }
    });
  };
  /* flak bursts: dark puffs with a brief flash, scattered in a box */
  W3.flak = function (world, o = {}) {
    T();
    const n = o.count || 40;
    const box = o.box || { x0: -300, x1: 300, y0: 150, y1: 400, z0: -600, z1: -200 };
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 12,
      fn: (i, t, out) => {
        const period = 3 + W3.hash(i * 1.3) * 3;
        const age = (t + W3.hash(i * 2.7) * period) % period;
        const cyc = Math.floor((t + W3.hash(i * 2.7) * period) / period);
        out.x = box.x0 + W3.hash(i * 3.1 + cyc) * (box.x1 - box.x0);
        out.y = box.y0 + W3.hash(i * 4.2 + cyc) * (box.y1 - box.y0);
        out.z = box.z0 + W3.hash(i * 5.3 + cyc) * (box.z1 - box.z0);
        out.w = out.h = 8 + age * 4;
        const fl = age < 0.12 ? 1 - age / 0.12 : 0;
        out.r = 0.05 + fl * 3;
        out.g = 0.05 + fl * 2;
        out.b = 0.05 + fl * 1;
        out.a = Math.max(0, 1 - age / period) * 0.8;
        out.rot = W3.hash(i) * TAU;
      },
    });
  };
})();
