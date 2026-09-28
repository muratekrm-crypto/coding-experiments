/* WW2 Chronicle — sea for the 3D world: Gerstner-wave ocean with sky reflection and
   moon/sun glitter, procedural ships (battleship, cruiser, destroyer, carrier, merchant,
   U-boat, landing craft, small boats), gun flashes, shell splashes and wakes. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null;
  const T = () => (THREE = THREE || W3.T());

  // ------------------------------------------------------------------ ocean
  // wave set: [dirX, dirZ, wavelength, steepness, speed factor]
  const WAVES = [
    [1, 0.3, 70, 0.16, 1],
    [0.7, -0.7, 37, 0.14, 1],
    [0.2, 1, 19, 0.12, 1],
    [-0.6, 0.8, 9.5, 0.1, 1],
    [0.9, 0.5, 5.3, 0.08, 1],
  ];
  function gerstnerJS(x, z, t, amp) {
    // height only (for floating objects)
    let y = 0;
    for (const [dx, dz, L, st] of WAVES) {
      const l = Math.hypot(dx, dz);
      const k = TAU / L, c = Math.sqrt(9.8 / k);
      const f = k * ((dx / l) * x + (dz / l) * z - c * t);
      y += (st / k) * Math.sin(f) * amp;
    }
    return y;
  }
  W3.seaHeight = gerstnerJS;
  function ocean(world, o = {}) {
    T();
    const amp = o.amp == null ? 1 : o.amp;
    const S = world.skyPreset || W3.SKY.night;
    const size = o.size || 1600;
    const geo = new THREE.PlaneGeometry(size, size, o.seg || 420, o.seg || 420);
    geo.rotateX(-Math.PI / 2);
    const U = Object.assign(
      {
        uTime: { value: 0 },
        uAmp: { value: amp },
        uHor: { value: new THREE.Color(o.hor || S.hor) },
        uTop: { value: new THREE.Color(o.top || S.mid) },
        uDeep: { value: new THREE.Color(o.deep || '#03070a') },
        uLightDir: { value: new THREE.Vector3(...(o.lightDir || [-0.35, 0.3, -1])).normalize() },
        uLightCol: { value: new THREE.Color(o.lightCol || '#c8d4e8') },
        uGlitter: { value: o.glitter == null ? 1 : o.glitter },
        uFoam: { value: o.foam == null ? 0.5 : o.foam },
        uWaves: { value: WAVES.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[3])) },
      },
      THREE.UniformsLib.fog
    );
    const mat = new THREE.ShaderMaterial({
      fog: true,
      uniforms: U,
      vertexShader: `
        uniform float uTime; uniform float uAmp; uniform vec4 uWaves[5];
        varying vec3 vW; varying vec3 vN; varying float vCrest;
        #include <fog_pars_vertex>
        void main(){
          vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 disp = vec3(0.0); vec3 tx = vec3(1.0, 0.0, 0.0); vec3 tz = vec3(0.0, 0.0, 1.0);
          float crest = 0.0;
          for (int i = 0; i < 5; i++) {
            vec4 w = uWaves[i];
            vec2 d = normalize(w.xy);
            float k = 6.2831853 / w.z; float c = sqrt(9.8 / k);
            float a = w.w / k * uAmp;
            float f = k * (dot(d, p.xz) - c * uTime);
            float s = sin(f), co = cos(f);
            disp += vec3(d.x * a * co, a * s, d.y * a * co);
            tx += vec3(-d.x * d.x * w.w * uAmp * s, d.x * w.w * uAmp * co, -d.x * d.y * w.w * uAmp * s);
            tz += vec3(-d.x * d.y * w.w * uAmp * s, d.y * w.w * uAmp * co, -d.y * d.y * w.w * uAmp * s);
            crest += s * w.w;
          }
          p += disp;
          vN = normalize(cross(tz, tx));
          vW = p; vCrest = crest;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uHor, uTop, uDeep, uLightDir, uLightCol; uniform float uGlitter, uFoam, uTime, uAmp;
        varying vec3 vW; varying vec3 vN; varying float vCrest;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          // small ripples
          vec2 q = vW.xz * 0.9 + vec2(uTime * 0.6, uTime * 0.4);
          float dist = length(cameraPosition - vW);
          float rip = 0.18 * (1.0 - smoothstep(60.0, 500.0, dist));
          vec3 N = normalize(vN + (vec3(vn(q) - 0.5, 0.0, vn(q + 31.7) - 0.5) + vec3(vn(q * 3.1) - 0.5, 0.0, vn(q * 3.1 + 9.1) - 0.5) * 0.5) * rip);
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N);
          vec3 sky = mix(uHor, uTop, smoothstep(0.0, 0.35, R.y));
          vec3 col = mix(uDeep, sky, fres);
          // glitter path of the moon / sun
          float sp = max(dot(R, uLightDir), 0.0);
          col += uLightCol * (pow(sp, 700.0) * 3.0 + pow(sp, 50.0) * 0.25) * uGlitter;
          // foam on crests
          float foam = smoothstep(0.45, 0.85, vCrest * uAmp * 1.3 + vn(vW.xz * 0.35 + uTime * 0.1) * 0.3) * uFoam;
          col = mix(col, vec3(0.3, 0.33, 0.35) * (0.35 + 0.65 * uLightCol), foam * 0.45);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(o.x || 0, 0, o.z == null ? -size / 2 + 150 : o.z);
    mesh.receiveShadow = false;
    world.scene.add(mesh);
    // far water to the horizon: same shader, coarse, beyond the detailed patch
    const far = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000, 60, 60).rotateX(-Math.PI / 2), mat);
    far.position.set(0, -0.6, -6000 - size + 150);
    world.scene.add(far);
    world.on((t) => (U.uTime.value = t));
    world.sea = { amp, mat };
    world.height = world.height || ((x, z) => 0);
    return mesh;
  }
  W3.ocean = ocean;

  // ------------------------------------------------------------------ ships
  const steelMat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.35 });
  /* hull lofted along +x (bow), length L, beam Bm, freeboard F, draft D */
  function hullGeo(L, Bm, F, D, o = {}) {
    const N = 40, M = 12; // stations, points per half section
    const pos = [], idx = [];
    const half = (u) => {
      // u: 0 stern .. 1 bow; half-beam factor
      if (u > 0.72) return Math.pow(Math.max(0, (1 - u) / 0.28), o.fine || 0.6);
      if (u < 0.08) return 0.78 + 0.22 * (u / 0.08);
      return 1;
    };
    const sheer = (u) => (o.sheer || 0.06) * F * (Math.pow(Math.max(0, u - 0.6) / 0.4, 2) * 3 + Math.pow(Math.max(0, 0.15 - u) / 0.15, 2));
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = (u - 0.5) * L;
      const hb = (Bm / 2) * half(u);
      const top = F + sheer(u);
      for (let j = 0; j <= M * 2; j++) {
        // j: 0 = starboard deck edge, M = keel, 2M = port deck edge
        const a = (j / (M * 2)) * Math.PI; // 0..pi
        const side = Math.cos(a); // +1 .. -1
        const down = Math.sin(a);
        const y = top - down * (top + D) * (0.55 + 0.45 * Math.abs(side) * 0) ;
        const bilge = Math.pow(down, 3);
        const z = side * hb * (1 - 0.35 * bilge);
        pos.push(x, down > 0.999 ? -D : y, z);
      }
    }
    const R = M * 2 + 1;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < R - 1; j++) {
        const a = i * R + j, b = (i + 1) * R + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    // deck: triangle fan per station pair
    const deckStart = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N, x = (u - 0.5) * L, hb = (Bm / 2) * half(u), top = F + sheer(u);
      pos.push(x, top, hb, x, top, -hb);
    }
    for (let i = 0; i < N; i++) {
      const a = deckStart + i * 2, b = deckStart + (i + 1) * 2;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function turret(mat, barrels = 2, big = 1) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * big, 3.6 * big, 2.6 * big, 16), mat);
    base.position.y = 1.3 * big;
    base.castShadow = true;
    g.add(base);
    const house = W3.box(7.5 * big, 2.6 * big, 6.2 * big, mat, 0.5 * big, 2.6 * big, 0);
    g.add(house);
    for (let i = 0; i < barrels; i++) {
      const b = W3.cyl(0.35 * big, 0.45 * big, 14 * big, mat, 8);
      b.rotation.z = Math.PI / 2 - 0.04;
      b.position.set(11 * big, 2.8 * big, (i - (barrels - 1) / 2) * 1.6 * big);
      g.add(b);
    }
    return g;
  }
  function ship(type = 'destroyer', o = {}) {
    T();
    const g = new THREE.Group();
    const hullC = o.color || '#3a3e44', supC = o.sup || '#474b52';
    const HM = steelMat(hullC, 0.8), SM = steelMat(supC, 0.7), DK = steelMat('#2a2620', 0.95);
    const add = (m) => (g.add(m), m);
    let L, Bm, F, D;
    if (type === 'battleship' || type === 'yamato') {
      [L, Bm, F, D] = type === 'yamato' ? [256, 38, 10, 10] : [230, 33, 9, 9];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.7, sheer: 0.12 }), HM));
      const tpos = [70, 45, -60];
      tpos.forEach((x, i) => {
        const t = turret(SM, 3, 1.25);
        t.position.set(x, F, 0);
        if (x < 0) t.rotation.y = Math.PI;
        if (i === 1) t.position.y = F + 3;
        add(t);
        g.userData.turrets = (g.userData.turrets || []).concat([t]);
      });
      // tower superstructure
      add(W3.box(34, 8, 16, SM, 5, F + 4, 0));
      add(W3.box(18, 10, 11, SM, 12, F + 13, 0));
      add(W3.box(10, 12, 7, SM, 14, F + 24, 0));
      add(W3.box(6, 6, 5, SM, 15, F + 33, 0));
      const fun = W3.cyl(4, 4.8, 16, SM, 14);
      fun.position.set(-8, F + 16, 0);
      fun.rotation.z = type === 'yamato' ? 0.25 : 0;
      add(fun);
      const mast = W3.cyl(0.5, 0.7, 26, SM, 6);
      mast.position.set(-26, F + 20, 0);
      add(mast);
    } else if (type === 'cruiser') {
      [L, Bm, F, D] = [185, 20, 8, 7];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.65, sheer: 0.1 }), HM));
      [55, 38, -52].forEach((x, i) => {
        const t = turret(SM, 3, 0.8);
        t.position.set(x, F + (i === 1 ? 2.5 : 0), 0);
        if (x < 0) t.rotation.y = Math.PI;
        add(t);
      });
      add(W3.box(26, 7, 11, SM, 12, F + 3.5, 0));
      add(W3.box(10, 9, 7, SM, 16, F + 11, 0));
      for (const x of [-4, -16]) {
        const f = W3.cyl(2.6, 3, 12, SM, 12);
        f.position.set(x, F + 11, 0);
        f.rotation.z = 0.12;
        add(f);
      }
      const mast = W3.cyl(0.4, 0.5, 22, SM, 6);
      mast.position.set(8, F + 20, 0);
      add(mast);
    } else if (type === 'carrier') {
      [L, Bm, F, D] = [250, 28, 14, 8];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.6, sheer: 0.05 }), HM));
      add(W3.box(L * 0.98, 1.2, 34, DK, 0, F + 5, 0)); // flight deck
      add(W3.box(L * 0.9, 5, 24, SM, 0, F + 2, 0));
      add(W3.box(24, 12, 7, SM, 10, F + 12, 14));
      const fun = W3.cyl(3, 3.4, 10, SM, 12);
      fun.position.set(4, F + 20, 14);
      add(fun);
    } else if (type === 'merchant' || type === 'liberty' || type === 'liner') {
      [L, Bm, F, D] = type === 'liner' ? [200, 26, 14, 8] : [130, 17, 8, 6];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.5, sheer: 0.14 }), HM));
      if (type === 'liner') {
        add(W3.box(120, 12, 22, SM, -5, F + 6, 0));
        add(W3.box(90, 6, 18, SM, -5, F + 15, 0));
        for (const x of [20, -5, -30]) {
          const f = W3.cyl(4, 4.4, 14, steelMat('#2a2a2a'), 14);
          f.position.set(x, F + 24, 0);
          f.rotation.z = 0.1;
          add(f);
        }
      } else {
        add(W3.box(16, 9, 14, SM, -8, F + 4.5, 0));
        add(W3.box(10, 4, 12, SM, -8, F + 11, 0));
        const f = W3.cyl(2.2, 2.4, 9, steelMat('#26282a'), 12);
        f.position.set(-12, F + 12, 0);
        add(f);
        for (const x of [35, -40]) {
          const mst = W3.cyl(0.35, 0.45, 20, SM, 6);
          mst.position.set(x, F + 10, 0);
          add(mst);
          const boom = W3.cyl(0.2, 0.2, 14, SM, 5);
          boom.rotation.z = 0.9 * Math.sign(-x);
          boom.position.set(x - Math.sign(x) * 5, F + 6, 0);
          add(boom);
        }
        // cargo hatches / deck cargo
        for (const x of [45, 22, -30, -52]) add(W3.box(9, 2, 9, DK, x, F + 1, 0));
      }
    } else if (type === 'uboat') {
      [L, Bm, F, D] = [67, 6.2, 1.2, 4];
      const hull = new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.9, sheer: 0.4 }), HM);
      add(hull);
      add(W3.box(9, 4.2, 3.2, SM, 2, F + 2.1, 0, 0.6)); // conning tower
      const gun = W3.cyl(0.18, 0.2, 4.5, SM, 6);
      gun.rotation.z = Math.PI / 2;
      gun.position.set(14, F + 1.3, 0);
      add(gun);
      const per = W3.cyl(0.15, 0.15, 5, SM, 6);
      per.position.set(2.5, F + 6, 0);
      add(per);
    } else if (type === 'lcvp' || type === 'boat' || type === 'smallboat') {
      [L, Bm, F, D] = type === 'lcvp' ? [11, 3.2, 1.6, 0.6] : [8, 2.6, 0.9, 0.5];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: type === 'lcvp' ? 0.05 : 0.8 }), HM));
      if (type === 'lcvp') add(W3.box(0.3, 2, 3.2, HM, L / 2 - 0.2, 1.4, 0)); // ramp
    } else if (type === 'lst') {
      [L, Bm, F, D] = [100, 15, 7, 3];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.25 }), HM));
      add(W3.box(14, 8, 12, SM, -38, F + 4, 0));
    } else {
      // destroyer
      [L, Bm, F, D] = [110, 11, 6, 4];
      add(new THREE.Mesh(hullGeo(L, Bm, F, D, { fine: 0.75, sheer: 0.18 }), HM));
      for (const [x, rot] of [[38, 0], [28, 0], [-38, Math.PI], [-46, Math.PI]]) {
        const t = new THREE.Group();
        t.add(W3.box(4, 2.4, 3.4, SM, 0.6, 1.2, 0, 0.4));
        const b = W3.cyl(0.14, 0.16, 5.5, SM, 6);
        b.rotation.z = Math.PI / 2;
        b.position.set(3.8, 1.5, 0);
        t.add(b);
        t.position.set(x, F + (x === 28 ? 2 : 0), 0);
        t.rotation.y = rot;
        add(t);
      }
      add(W3.box(14, 5, 8, SM, 18, F + 2.5, 0));
      add(W3.box(7, 4, 6, SM, 20, F + 7, 0));
      for (const x of [4, -8]) {
        const f = W3.cyl(1.6, 1.9, 8, SM, 10);
        f.position.set(x, F + 6, 0);
        f.rotation.z = 0.12;
        add(f);
      }
      const mast = W3.cyl(0.25, 0.35, 16, SM, 6);
      mast.position.set(12, F + 12, 0);
      add(mast);
      // torpedo tubes
      add(W3.box(6, 1, 1.4, SM, -18, F + 0.8, 0));
    }
    g.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    g.userData.L = L;
    g.userData.F = F;
    return g;
  }
  W3.ship = ship;

  /* ships afloat: [{type, x, z, heading, speed, list (roll), sink:{t0, dur, bowUp}}] */
  W3.fleet = function (world, list) {
    T();
    const out = list.map((s) => {
      const m = ship(s.type, s);
      world.scene.add(m);
      return { m, s };
    });
    const amp = world.sea ? world.sea.amp : 1;
    world.on((t) => {
      for (const { m, s } of out) {
        const hd = s.heading || 0;
        const d = (s.speed || 0) * t;
        const x = s.x + Math.cos(hd) * d, z = s.z - Math.sin(hd) * d;
        const L = m.userData.L || 100;
        const yb = gerstnerJS(x + Math.cos(hd) * L * 0.4, z - Math.sin(hd) * L * 0.4, t, amp);
        const ys = gerstnerJS(x - Math.cos(hd) * L * 0.4, z + Math.sin(hd) * L * 0.4, t, amp);
        const yp = gerstnerJS(x + Math.sin(hd) * 8, z + Math.cos(hd) * 8, t, amp), yq = gerstnerJS(x - Math.sin(hd) * 8, z - Math.cos(hd) * 8, t, amp);
        let y = (yb + ys) / 2 - (s.sit || 0);
        let pitch = Math.atan2(yb - ys, L * 0.8);
        let roll = Math.atan2(yp - yq, 16) * 0.6 + (s.list || 0);
        if (s.sink) {
          const k = Math.max(0, Math.min(1, (t - s.sink.t0) / s.sink.dur));
          const e = k * k;
          y -= e * (m.userData.F + 12) * 1.2;
          pitch += (s.sink.bowUp ? 1 : -1) * e * 0.35;
          roll += e * 0.25;
        }
        m.position.set(x, y, z);
        m.rotation.set(roll, hd, pitch, 'YXZ');
        m.rotation.order = 'YZX';
        m.rotation.set(roll, hd, pitch);
      }
    });
    return out;
  };

  /* white water columns from shell hits: [{t, x, z, size}] */
  W3.splashes = function (world, list) {
    T();
    W3.particles(world, {
      count: list.length * 14,
      tex: 'puff',
      order: 11,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 14)], j = i % 14;
        const age = t - e.t;
        if (age < 0 || age > 5) return;
        const sz = e.size || 6;
        const up = Math.min(1, age / 0.7);
        const colH = sz * 7 * (1 - Math.pow(1 - up, 2.5)) - Math.max(0, age - 1.4) * sz * 2.2;
        out.x = e.x + (W3.hash(i) - 0.5) * sz * 0.5;
        out.z = e.z + (W3.hash(i * 3) - 0.5) * sz * 0.5;
        out.y = Math.max(0, colH * (j / 14));
        out.w = sz * (0.7 + age * 0.45) * (1 - j / 20);
        out.h = out.w * 1.8;
        const v = 0.55;
        out.r = out.g = out.b = v;
        out.a = Math.max(0, 1 - age / 5) * 0.9;
        out.rot = W3.hash(i * 7) * TAU;
      },
    });
  };
  /* muzzle flashes of a ship's guns: [{t, obj, off:[x,y,z], size}] */
  W3.gunFlashes = function (world, list) {
    T();
    const tmp = new THREE.Vector3();
    W3.particles(world, {
      count: list.length * 3,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[Math.floor(i / 3)];
        const age = t - f.t;
        if (age < 0 || age > 0.5) return;
        tmp.set(f.off[0], f.off[1], f.off[2]);
        f.obj.localToWorld(tmp);
        const k = 1 - age / 0.5;
        out.x = tmp.x + (i % 3) * 4;
        out.y = tmp.y;
        out.z = tmp.z;
        out.w = out.h = (f.size || 20) * (0.6 + (i % 3) * 0.5) * (0.5 + k);
        out.r = 3 * k;
        out.g = 1.9 * k;
        out.b = 0.9 * k;
        out.a = k;
      },
    });
    const L = new THREE.PointLight('#ffb070', 0, 0, 2);
    world.scene.add(L);
    world.on((t) => {
      let best = 0;
      for (const f of list) {
        const age = t - f.t;
        if (age >= 0 && age < 0.35) {
          const k = 1 - age / 0.35;
          if (k > best) {
            best = k;
            tmp.set(f.off[0], f.off[1], f.off[2]);
            f.obj.localToWorld(tmp);
            L.position.copy(tmp);
          }
        }
      }
      L.intensity = best * 900000;
    });
    const prev = world.flashAt;
    world.flashAt = (t) => {
      let f0 = prev ? prev(t) : 0;
      for (const f of list) {
        const age = t - f.t;
        if (age >= 0 && age < 0.25) f0 = Math.max(f0, (1 - age / 0.25) * 0.6);
      }
      return f0;
    };
  };
  /* wakes: foam trails behind moving ships */
  W3.wakes = function (world, fleetOut) {
    T();
    const per = 30;
    const n = fleetOut.length * per;
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 8,
      fn: (i, t, out) => {
        const { m, s } = fleetOut[Math.floor(i / per)];
        if (!s.speed) return;
        const j = i % per;
        const age = (j / per) * 12;
        const hd = s.heading || 0;
        const L = m.userData.L || 100;
        const bx = m.position.x - Math.cos(hd) * (L * 0.5 + age * s.speed * 0.9);
        const bz = m.position.z + Math.sin(hd) * (L * 0.5 + age * s.speed * 0.9);
        const side = (j % 2 ? 1 : -1) * (2 + age * 1.6);
        out.x = bx + Math.sin(hd) * side;
        out.z = bz + Math.cos(hd) * side;
        out.y = 0.3;
        out.w = out.h = 6 + age * 2.5;
        out.r = out.g = out.b = 0.5;
        out.a = Math.max(0, 0.5 - age / 24);
        out.rot = W3.hash(i) * TAU;
      },
    });
  };
})();
