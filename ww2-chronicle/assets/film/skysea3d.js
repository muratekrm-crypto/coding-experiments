/* WW2 Chronicle — the air, sea and city wide shots in 3D, staged scene by scene.
   Overrides NF.KITS.air / naval / city. Every scene of those kits has an entry in a staging table
   keyed '<film id>#<scene index>' that picks a composition (a dive-bomber tipping over above a
   carrier, a bomber stream over a cloud deck, a burning skyline across a river, a periscope view…)
   and its specifics. Built on world3d.js, air3d.js (aircraft) and sea3d.js (ships); this file adds
   its own sky, ocean (with wakes and light reflections), clouds and effects. Every frame is a pure
   function of the scene time. Falls back to the previous kits without WebGL. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  if (!W3) return;
  const W = NF.W, H = NF.H;
  const prevAir = K.air, prevNaval = K.naval, prevCity = K.city;
  const use3D = () => W3.available() && !NF.force2D;
  const TAU = Math.PI * 2;
  let T = null; // THREE, set when a world is built
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const hh = (n) => W3.hash(n);
  const col3 = (c) => new T.Color(c);
  const nrm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const LEAD = 1.1, GAP = 0.3, TAIL = 1.3;
  function sceneDur(scene, minDur) {
    let lt = LEAD;
    for (const L of scene.lines || []) lt += NF.lineDur(L) + GAP;
    return Math.max(minDur || 7, lt - GAP + TAIL);
  }

  /* ================================================================== shot wrapper */
  // flashes (gun flashes, explosions) feed the film's flash and the camera shake
  function addFlash(world, fn) {
    world._fl = world._fl || [];
    world._fl.push(fn);
    world.flashAt = (t) => {
      let f = 0;
      for (const g of world._fl) f = Math.max(f, g(t));
      return f;
    };
  }
  function mkShot(key, build, o) {
    let world = null;
    return {
      minDur: o.minDur || 7,
      grade: o.grade,
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(o.flashMax == null ? 0.14 : o.flashMax, world.flashAt(t) * (o.flashK == null ? 0.18 : o.flashK)) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, () => {
          T = W3.T();
          const w = build();
          return w;
        });
        world.dur = (info && info.dur) || world.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        if (o.overlay) o.overlay(S, t, info, world);
      },
    };
  }

  /* grades: dark, desaturated, contrasty; nights lifted so that they never go black */
  const GRADE = {
    day: { sat: 0.6, contrast: 1.16, bloom: 0.55, thresh: 0.62, exposure: 1.0, ink: 0.1, grain: 0.07, vign: 0.85, lift: [0.01, 0.012, 0.018], htint: [0.02, 0.012, -0.004], stint: [-0.004, 0.006, 0.018] },
    cold: { sat: 0.5, contrast: 1.18, bloom: 0.5, thresh: 0.62, exposure: 1.0, ink: 0.1, grain: 0.07, vign: 0.85, lift: [0.01, 0.014, 0.024], htint: [0.0, 0.008, 0.01], stint: [-0.006, 0.006, 0.024] },
    dawn: { sat: 0.6, contrast: 1.18, bloom: 0.75, thresh: 0.55, exposure: 1.02, ink: 0.1, grain: 0.075, vign: 0.88, lift: [0.014, 0.012, 0.02], htint: [0.045, 0.018, -0.02], stint: [-0.004, 0.006, 0.022] },
    dusk: { sat: 0.62, contrast: 1.2, bloom: 0.8, thresh: 0.52, exposure: 1.02, ink: 0.1, grain: 0.075, vign: 0.88, lift: [0.014, 0.01, 0.016], htint: [0.05, 0.014, -0.022], stint: [-0.004, 0.004, 0.022] },
    night: { sat: 0.58, contrast: 1.12, bloom: 0.95, thresh: 0.46, exposure: 1.18, ink: 0.08, grain: 0.08, vign: 0.82, lift: [0.018, 0.024, 0.04], htint: [0.03, 0.014, -0.01], stint: [-0.006, 0.008, 0.032] },
    fire: { sat: 0.66, contrast: 1.16, bloom: 1.0, thresh: 0.5, exposure: 1.1, ink: 0.08, grain: 0.08, vign: 0.84, lift: [0.02, 0.016, 0.022], htint: [0.05, 0.018, -0.02], stint: [-0.004, 0.006, 0.026] },
    fog: { sat: 0.45, contrast: 1.12, bloom: 0.5, thresh: 0.62, exposure: 1.02, ink: 0.08, grain: 0.075, vign: 0.8, lift: [0.016, 0.018, 0.024], htint: [0.01, 0.008, 0.0], stint: [-0.004, 0.006, 0.02] },
    storm: { sat: 0.45, contrast: 1.16, bloom: 0.7, thresh: 0.55, exposure: 1.1, ink: 0.08, grain: 0.08, vign: 0.84, lift: [0.018, 0.022, 0.032], htint: [0.02, 0.012, 0.0], stint: [-0.006, 0.008, 0.03] },
  };
  const gradeOf = (name, over) => Object.assign({}, GRADE[name] || GRADE.day, over || {});

  /* ================================================================== sky */
  /* A sky dome with a scattering gradient (brighter toward the sun), sun or moon with a halo,
     stars, two cloud layers lit from the sun side with silver linings, a fire glow that lights
     cloud bases from below, northern lights, and a horizon that melts into the scene fog. */
  const SKY_VS = `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
  const NOISE = `
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
    float fbm5(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
    float fbm3(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }`;
  const SKY_FS = `
    varying vec3 vD;
    uniform vec3 uZen, uMid, uHor, uSunDir, uSunCol, uMoonDir, uCloudLit, uCloudDark, uGlowCol, uGlowDir, uFogCol, uAur;
    uniform float uSunAmt, uDisc, uMoon, uStars, uCloud, uCloudScale, uCirrus, uTime, uSeed, uGlowAmt, uGlowUp, uFogAmt, uFogH, uAurAmt, uCloudLo, uMoonSize, uCloudSharp, uHorLift;
    ${NOISE}
    void main(){
      vec3 d = normalize(vD);
      float e = d.y;
      float ea = max(e, 0.0);
      vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.2, e));
      col = mix(col, uZen, smoothstep(0.2, 0.85, e));
      col *= 1.0 - uHorLift * smoothstep(0.0, -0.3, e);
      float sd = max(dot(d, uSunDir), 0.0);
      // scattering: a broad brightening toward the sun, stronger near the horizon
      col += uSunCol * uSunAmt * (pow(sd, 6.0) * 0.1 + pow(sd, 40.0) * 0.18 + pow(sd, 500.0) * 0.6) * (0.6 + 0.4 * smoothstep(0.5, 0.0, e));
      float azs = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4)), 0.0);
      col += uSunCol * uSunAmt * pow(azs, 3.0) * smoothstep(0.35, 0.0, e) * 0.18;
      // fire glow on the horizon
      float ga = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(uGlowDir + 1e-4)), 0.0);
      float glow = pow(ga, 2.5) * uGlowAmt;
      col += uGlowCol * glow * smoothstep(uGlowUp, -0.02, e) * 0.9;
      // stars
      if (uStars > 0.0) {
        vec2 sp = d.xz / (e + 0.35) * 90.0;
        float st = step(0.9965, h2(floor(sp))) * smoothstep(0.04, 0.3, e) * (0.6 + 0.4 * h2(floor(sp) + 7.0));
        col += vec3(0.9, 0.92, 1.0) * st * uStars;
      }
      // northern lights
      if (uAurAmt > 0.0) {
        float az = atan(d.x, -d.z);
        float band = smoothstep(0.03, 0.12, e) * smoothstep(0.62, 0.18, e);
        float curtain = pow(fbm3(vec2(az * 2.2 + uTime * 0.03, uSeed)), 2.0) * 2.6;
        float rays = 0.55 + 0.45 * vn(vec2(az * 70.0, uTime * 0.2));
        float hgt = smoothstep(0.0, 0.5, e);
        vec3 ac = mix(uAur, vec3(0.45, 0.2, 0.55), hgt * 0.8);
        col += ac * band * curtain * rays * uAurAmt * (1.0 - smoothstep(-0.2, 0.2, (vn(vec2(az * 3.0, 3.0)) - 0.5)));
      }
      // moon
      if (uMoon > 0.0) {
        float m = max(dot(d, uMoonDir), 0.0);
        float disc = smoothstep(1.0 - 0.00004 * uMoonSize, 1.0 - 0.00002 * uMoonSize, m);
        col += vec3(1.0, 0.98, 0.92) * (disc * 2.4 + pow(m, 900.0) * 0.35 + pow(m, 60.0) * 0.1 + pow(m, 8.0) * 0.05) * uMoon;
      }
      // sun disc
      col += uSunCol * smoothstep(0.99985, 0.99993, sd) * 3.0 * uDisc;
      // clouds on a plane above: a cumulus layer and high cirrus
      if (e > -0.02 && (uCloud > 0.0 || uCirrus > 0.0)) {
        vec2 uv = d.xz / (e + uCloudLo) * uCloudScale + vec2(uTime * 0.006, uSeed * 1.7);
        float c = fbm5(uv);
        float cov = smoothstep(1.0 - uCloud, 1.0 - uCloud + uCloudSharp, c);
        vec2 sdir = normalize(uSunDir.xz + 1e-4);
        float c2 = fbm5(uv + sdir * 0.09);
        float lit = clamp(0.5 + (c - c2) * 5.0, 0.0, 1.0);
        vec3 cc = mix(uCloudDark, uCloudLit, lit * 0.8 + 0.2 * smoothstep(0.6, 0.0, cov));
        // silver lining toward the sun
        cc += uSunCol * uSunAmt * pow(sd, 8.0) * (1.0 - cov) * 0.6;
        // bases lit by fire below
        cc += uGlowCol * glow * smoothstep(0.45, 0.0, e) * (0.4 + 0.6 * (1.0 - lit)) * 1.2;
        float fade = smoothstep(-0.02, 0.1, e);
        col = mix(col, cc, cov * fade * 0.96);
        // cirrus streaks
        float ci = vn(vec2(uv.x * 0.6, uv.y * 7.0) * 1.4) * vn(uv * 0.5 + 3.0);
        ci = smoothstep(0.35, 0.8, ci) * uCirrus * smoothstep(0.02, 0.2, e) * (1.0 - cov);
        col = mix(col, uCloudLit * 1.05 + uSunCol * uSunAmt * pow(sd, 6.0) * 0.4, ci * 0.6);
      }
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogCol, uFogAmt * smoothstep(uFogH, -0.01, e));
    }`;
  function sky(world, o) {
    const c = (v, d) => new T.Color(v || d);
    const U = {
      uZen: { value: c(o.zen, '#1a2230') }, uMid: { value: c(o.mid, '#3a4656') }, uHor: { value: c(o.hor, '#6a7480') },
      uSunDir: { value: new T.Vector3(...nrm(o.sunDir || [0.3, 0.2, -1])) }, uSunCol: { value: c(o.sunCol, '#ffe0b0') }, uSunAmt: { value: o.sunAmt == null ? 1 : o.sunAmt }, uDisc: { value: o.disc || 0 },
      uMoonDir: { value: new T.Vector3(...nrm(o.moonDir || [-0.3, 0.3, -1])) }, uMoon: { value: o.moon || 0 }, uMoonSize: { value: o.moonSize || 1 }, uStars: { value: o.stars || 0 },
      uCloud: { value: o.cloud == null ? 0.5 : o.cloud }, uCloudScale: { value: o.cloudScale || 1.1 }, uCloudLo: { value: o.cloudLo || 0.1 }, uCloudSharp: { value: o.cloudSharp || 0.3 }, uCirrus: { value: o.cirrus || 0 },
      uCloudLit: { value: c(o.cloudLit, '#8a929c') }, uCloudDark: { value: c(o.cloudDark, '#3a424c') },
      uGlowCol: { value: c(o.glowCol, '#ff6a20') }, uGlowDir: { value: new T.Vector3(...(o.glowDir || [0, 0, -1])) }, uGlowAmt: { value: o.glow || 0 }, uGlowUp: { value: o.glowUp || 0.3 },
      uAur: { value: c(o.aurCol, '#3aff9a') }, uAurAmt: { value: o.aurora || 0 },
      uTime: { value: 0 }, uSeed: { value: (o.seed || 1) % 97 },
      uFogCol: { value: new T.Color().setStyle(o.fogCol || '#000000', T.LinearSRGBColorSpace) }, uFogAmt: { value: o.fogAmt == null ? (o.fogCol ? 0.85 : 0) : o.fogAmt }, uFogH: { value: o.fogH || 0.06 },
      uHorLift: { value: o.horDark == null ? 0.3 : o.horDark },
    };
    const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS });
    const dome = new T.Mesh(new T.SphereGeometry(4000, 48, 24), mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    world.scene.add(dome);
    world.on((t, w) => {
      U.uTime.value = t;
      dome.position.copy(world.camera.position);
    });
    world.sky = U;
    world.skyO = o;
    return U;
  }

  /* ================================================================== lights */
  /* key light (sun or moon), hemisphere fill, and optional rim from the opposite side */
  function lights(world, o) {
    world.hemi.color.set(o.sky || '#8090a0');
    world.hemi.groundColor.set(o.ground || '#202020');
    world.hemi.intensity = o.hemi == null ? 0.8 : o.hemi;
    const key = world.sun(o.dir || [0.5, 0.5, -0.5], o.col || '#ffffff', o.key == null ? 2 : o.key, { shadows: !!o.shadows, extent: o.extent || 150, tz: o.tz || 0, tx: o.tx || 0, map: o.map || 1024 });
    if (o.shadows) {
      key.shadow.camera.far = o.shadowFar || 3000;
      key.position.set((o.dir || [0.5, 0.5, -0.5])[0] * 1000 + (o.tx || 0), (o.dir || [0.5, 0.5, -0.5])[1] * 1000, (o.dir || [0.5, 0.5, -0.5])[2] * 1000 + (o.tz || 0));
      key.shadow.camera.updateProjectionMatrix();
    }
    if (o.rim) {
      const r = new T.DirectionalLight(o.rimCol || '#8090b0', o.rim);
      const d = o.rimDir || [-(o.dir || [0.5])[0], 0.3, -(o.dir || [0, 0, -0.5])[2]];
      r.position.set(d[0] * 400, d[1] * 400, d[2] * 400);
      world.scene.add(r);
      world.rim = r;
    }
    return key;
  }
  /* point lights that the water reflects: [{at(t)->[x,y,z] | x,y,z, col, k(t)|k, r}] */
  function waterLight(world, L) {
    world.wl = world.wl || [];
    world.wl.push(L);
    return L;
  }
  /* a real point light that follows a function of time */
  function pointLight(world, o) {
    const L = new T.PointLight(o.col || '#ff9a50', 0, o.range || 0, 2);
    world.scene.add(L);
    const p = [0, 0, 0];
    world.on((t) => {
      const q = o.at ? o.at(t) : [o.x, o.y, o.z];
      L.position.set(q[0], q[1], q[2]);
      const k = typeof o.k === 'function' ? o.k(t) : o.k == null ? 1 : o.k;
      L.intensity = (o.power || 1000) * Math.max(0, k);
      L.visible = k > 0.001;
    });
    if (o.water !== false) waterLight(world, { at: o.at, x: o.x, y: o.y, z: o.z, col: o.col || '#ff9a50', k: o.k == null ? 1 : o.k, w: o.water || 1 });
    return L;
  }

  /* ================================================================== ocean */
  /* Gerstner swell (six trains) on a grid that is dense near the camera and coarse at the
     horizon; ripples, Fresnel sky reflection matching the dome, the sun or moon path, reflections
     of fires, flares and gun flashes, foam on crests and whitecaps, light through the wave tops. */
  const WAVES = [
    [1, 0.3, 96, 0.13],
    [0.72, -0.7, 57, 0.12],
    [0.25, 1, 33, 0.1],
    [-0.6, 0.8, 19, 0.09],
    [0.93, 0.45, 10.5, 0.075],
    [0.35, -0.94, 6.1, 0.06],
  ].map(([x, z, L, s]) => {
    const l = Math.hypot(x, z);
    return [x / l, z / l, L, s];
  });
  function seaH(sea, x, z, t) {
    if (!sea) return 0;
    let y = 0;
    const amp = sea.amp, ls = sea.len;
    for (const [dx, dz, L0, st] of WAVES) {
      const L = L0 * ls;
      const k = TAU / L, c = Math.sqrt(9.8 / k);
      y += (st / k) * amp * Math.sin(k * (dx * x + dz * z - c * t * sea.speed));
    }
    return y;
  }
  const OCEAN_VS = `
    uniform float uTime, uAmp, uLen, uSpeed, uFar; uniform vec4 uWaves[6];
    varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vFade;
    #include <fog_pars_vertex>
    void main(){
      vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
      float dist = length(p.xz - cameraPosition.xz);
      float fade = 1.0 - smoothstep(uFar * 0.25, uFar, dist);
      vec3 disp = vec3(0.0); vec3 tx = vec3(1.0, 0.0, 0.0); vec3 tz = vec3(0.0, 0.0, 1.0);
      float crest = 0.0;
      for (int i = 0; i < 6; i++) {
        vec4 w = uWaves[i];
        float L = w.z * uLen;
        float k = 6.2831853 / L; float c = sqrt(9.8 / k);
        float st = w.w * uAmp * fade;
        float a = st / k;
        float f = k * (dot(w.xy, p.xz) - c * uTime * uSpeed);
        float s = sin(f), co = cos(f);
        disp += vec3(w.x * a * co, a * s, w.y * a * co);
        tx += vec3(-w.x * w.x * st * s, w.x * st * co, -w.x * w.y * st * s);
        tz += vec3(-w.x * w.y * st * s, w.y * st * co, -w.y * w.y * st * s);
        crest += s * w.w;
      }
      p += disp;
      vN = normalize(cross(tz, tx));
      vW = p; vCrest = crest * uAmp; vFade = fade;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const OCEAN_FS = `
    uniform vec3 uZen, uMid, uHor, uDeep, uSSS, uSunDir, uSunCol, uFoamCol;
    uniform float uGlitter, uSheen, uFoam, uTime, uRip, uCaps;
    uniform vec4 uPL[8]; uniform vec3 uPLC[8]; uniform int uNPL;
    varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vFade;
    #include <fog_pars_fragment>
    ${NOISE}
    vec3 skyAt(vec3 R){
      vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.2, R.y));
      return mix(c, uZen, smoothstep(0.2, 0.85, R.y));
    }
    void main(){
      vec3 toC = cameraPosition - vW;
      float dist = length(toC);
      vec3 V = toC / dist;
      float near = 1.0 - smoothstep(40.0, 900.0, dist);
      vec2 q = vW.xz * 0.35 + vec2(uTime * 0.35, uTime * 0.22);
      vec2 q2 = vW.xz * 1.3 + vec2(-uTime * 0.6, uTime * 0.5);
      vec3 rip = vec3(vn(q) - 0.5, 0.0, vn(q + 31.7) - 0.5) + vec3(vn(q2) - 0.5, 0.0, vn(q2 + 9.1) - 0.5) * 0.6;
      vec3 N = normalize(vN + rip * uRip * (0.25 + 0.75 * near));
      float NV = max(dot(N, V), 0.0);
      float fres = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
      vec3 R = reflect(-V, N);
      R.y = abs(R.y);
      vec3 sky = skyAt(R);
      // body colour: deep water, and light passing through the backs of the waves
      float back = pow(max(dot(V, -uSunDir + vec3(0.0, 0.35, 0.0)), 0.0), 2.0);
      vec3 body = uDeep + uSSS * clamp(vCrest * 1.4 + 0.25, 0.0, 1.4) * (0.35 + back);
      vec3 col = mix(body, sky, fres);
      // the sun or moon: glitter and sheen
      float sp = max(dot(R, uSunDir), 0.0);
      col += uSunCol * (pow(sp, 1400.0) * 9.0 * uGlitter + pow(sp, 160.0) * 0.9 * uSheen + pow(sp, 18.0) * 0.1 * uSheen) * (0.35 + 0.65 * fres * 4.0);
      // fires, flares, flashes
      for (int i = 0; i < 8; i++) {
        if (i >= uNPL) break;
        vec3 Lp = uPL[i].xyz - vW;
        float d = length(Lp);
        vec3 L = Lp / d;
        float s = max(dot(R, L), 0.0);
        float I = uPL[i].w;
        float fall = 1.0 / (1.0 + d * d * 0.00002);
        col += uPLC[i] * I * (pow(s, 600.0) * 5.0 + pow(s, 60.0) * 0.6 + pow(s, 8.0) * 0.05) * fall;
        col += uPLC[i] * I * max(dot(N, L), 0.0) * 0.06 / (1.0 + d * d * 0.0004);
      }
      // foam on the crests and wind whitecaps
      float fn = vn(vW.xz * 0.12 + uTime * 0.05) * 0.6 + vn(vW.xz * 0.45 - uTime * 0.1) * 0.4;
      float foam = smoothstep(0.5, 0.95, vCrest * 0.9 + fn * 0.45) * uFoam;
      float caps = smoothstep(0.78, 0.95, vn(vW.xz * 0.05 + vec2(uTime * 0.02, 0.0)) * 0.6 + vn(vW.xz * 0.6) * 0.4 + vCrest * 0.25) * uCaps;
      foam = clamp(foam + caps, 0.0, 1.0) * vFade;
      col = mix(col, uFoamCol * (0.75 + 0.25 * fn), foam * 0.75);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  function oceanGeo(R, n, p) {
    const pos = new Float32Array((n + 1) * (n + 1) * 3);
    let k = 0;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1;
        pos[k++] = Math.sign(u) * Math.pow(Math.abs(u), p) * R;
        pos[k++] = 0;
        pos[k++] = Math.sign(v) * Math.pow(Math.abs(v), p) * R;
      }
    const idx = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }
  /* o: amp, len, speed, center [x,z], R, n, deep, sss, foam, caps, glitter, sheen, rip, far, sunDir, sunCol, foamCol */
  function ocean(world, o = {}) {
    const S = world.skyO || {};
    const sea = { amp: o.amp == null ? 0.6 : o.amp, len: o.len || 1, speed: o.speed || 1 };
    world.sea = sea;
    const U = Object.assign(
      {
        uTime: { value: 0 }, uAmp: { value: sea.amp }, uLen: { value: sea.len }, uSpeed: { value: sea.speed }, uFar: { value: o.far || 2600 },
        uWaves: { value: WAVES.map((w) => new T.Vector4(w[0], w[1], w[2], w[3])) },
        uZen: { value: new T.Color(o.zen || S.zen || '#1a2230') }, uMid: { value: new T.Color(o.mid || S.mid || '#3a4656') }, uHor: { value: new T.Color(o.hor || S.hor || '#6a7480') },
        uDeep: { value: new T.Color(o.deep || '#050c10') }, uSSS: { value: new T.Color(o.sss || '#0c2a2a') },
        uSunDir: { value: new T.Vector3(...nrm(o.sunDir || S.sunDir || S.moonDir || [0.3, 0.2, -1])) }, uSunCol: { value: new T.Color(o.sunCol || '#ffe8c8') },
        uFoamCol: { value: new T.Color(o.foamCol || '#9aa2a8') },
        uGlitter: { value: o.glitter == null ? 1 : o.glitter }, uSheen: { value: o.sheen == null ? 1 : o.sheen }, uFoam: { value: o.foam == null ? 0.4 : o.foam }, uCaps: { value: o.caps || 0 }, uRip: { value: o.rip == null ? 0.35 : o.rip },
        uPL: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uPLC: { value: Array.from({ length: 8 }, () => new T.Color()) }, uNPL: { value: 0 },
      },
      T.UniformsLib.fog
    );
    const mat = new T.ShaderMaterial({ fog: true, uniforms: U, vertexShader: OCEAN_VS, fragmentShader: OCEAN_FS });
    const c = o.center || [0, -400];
    const m = new T.Mesh(oceanGeo(o.R || 9000, o.n || 300, o.p || 2.6), mat);
    m.position.set(c[0], o.y || 0, c[1]);
    m.frustumCulled = false;
    m.renderOrder = 0;
    world.scene.add(m);
    const tmp = [];
    world.on((t) => {
      U.uTime.value = t;
      // the brightest lights near the camera go to the shader
      const cam = world.camera.position;
      tmp.length = 0;
      for (const L of world.wl || []) {
        const k = typeof L.k === 'function' ? L.k(t) : L.k;
        if (!(k > 0.002)) continue;
        const p = L.at ? L.at(t) : [L.x, L.y, L.z];
        const d = Math.hypot(p[0] - cam.x, p[2] - cam.z);
        tmp.push({ p, k: k * (L.w || 1), c: L.col, s: (k * (L.w || 1)) / (1 + d * 0.002) });
      }
      tmp.sort((a, b) => b.s - a.s);
      const n = Math.min(8, tmp.length);
      for (let i = 0; i < n; i++) {
        U.uPL.value[i].set(tmp[i].p[0], tmp[i].p[1], tmp[i].p[2], tmp[i].k);
        U.uPLC.value[i].set(tmp[i].c);
      }
      U.uNPL.value = n;
    });
    world.oceanU = U;
    world.height = (x, z) => 0;
    return m;
  }
  /* floating: position, pitch and roll of a hull of length L, beam B on the swell */
  function floatPose(world, x, z, hd, L, B, t) {
    const sea = world.sea;
    const cx = Math.cos(hd), sz = Math.sin(hd);
    const yb = seaH(sea, x + cx * L * 0.35, z - sz * L * 0.35, t), ys = seaH(sea, x - cx * L * 0.35, z + sz * L * 0.35, t);
    const yp = seaH(sea, x + sz * B * 0.5, z + cx * B * 0.5, t), yq = seaH(sea, x - sz * B * 0.5, z - cx * B * 0.5, t);
    const damp = L > 60 ? 0.7 : 1;
    return { y: ((yb + ys) / 2) * damp, pitch: Math.atan2(yb - ys, L * 0.7) * damp, roll: -Math.atan2(yp - yq, B) * 0.5 * damp };
  }

  /* ---------------------------------------------------------------- wakes: foam laid on the swell */
  const WAKE_VS = `
    attribute vec3 aW; varying vec3 vW; varying vec3 vP;
    #include <fog_pars_vertex>
    void main(){ vW = aW; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`;
  const WAKE_FS = `
    uniform vec3 uCol; uniform float uAlpha, uTime;
    varying vec3 vW; varying vec3 vP;
    #include <fog_pars_fragment>
    ${NOISE}
    void main(){
      // vW.x: age 0..1 along the wake, vW.y: -1..1 across, vW.z: strength
      float a = vW.x, s = abs(vW.y);
      float n = vn(vP.xz * 0.35 + vec2(uTime * 0.2, 0.0)) * 0.55 + vn(vP.xz * 1.3) * 0.45;
      float core = smoothstep(1.0, 0.25 + 0.4 * n, s);
      float streak = smoothstep(0.45, 0.8, vn(vec2(vW.y * 6.0, a * 30.0)) * 0.7 + n * 0.5);
      float alpha = core * mix(0.9, 0.35 + 0.5 * streak, clamp(a * 2.0, 0.0, 1.0)) * (1.0 - smoothstep(0.35, 1.0, a)) * vW.z;
      alpha *= smoothstep(0.1, 0.5, n + 0.3 - a * 0.3);
      gl_FragColor = vec4(uCol * (0.85 + 0.3 * n), alpha * uAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  /* one wake strip behind a moving thing. path(t) -> {x, z, hd}; o: len (s of history), w0, w1 (width
     at the stern and at the end), off (distance from the reference point back to the stern),
     strength, kelvin (true: add the two diverging arms from the bow), L (hull length) */
  function wake(world, path, o = {}) {
    const NA = o.seg || 36, NX = 4;
    const n = (NA + 1) * (NX + 1);
    const pos = new Float32Array(n * 3), aw = new Float32Array(n * 3);
    const idx = [];
    for (let a = 0; a < NA; a++)
      for (let j = 0; j < NX; j++) {
        const p0 = a * (NX + 1) + j, p1 = p0 + 1, p2 = p0 + NX + 1, p3 = p2 + 1;
        idx.push(p0, p2, p1, p1, p2, p3);
      }
    const g = new T.BufferGeometry();
    const pa = new T.BufferAttribute(pos, 3);
    pa.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', pa);
    g.setAttribute('aW', new T.BufferAttribute(aw, 3));
    g.setIndex(idx);
    const U = Object.assign({ uCol: { value: new T.Color(o.col || world.foamCol || '#b8c0c4') }, uAlpha: { value: o.alpha == null ? 0.9 : o.alpha }, uTime: { value: 0 } }, T.UniformsLib.fog);
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: WAKE_VS, fragmentShader: WAKE_FS, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const m = new T.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 2;
    world.scene.add(m);
    const len = o.len || 40, w0 = o.w0 || 6, w1 = o.w1 || 30, off = o.off || 0, str = o.strength == null ? 1 : o.strength;
    const arms = o.kelvin ? [1, -1].map((sd) => {
      const pos2 = new Float32Array(n * 3), aw2 = new Float32Array(n * 3);
      const g2 = new T.BufferGeometry();
      const pa2 = new T.BufferAttribute(pos2, 3);
      pa2.setUsage(T.DynamicDrawUsage);
      g2.setAttribute('position', pa2);
      g2.setAttribute('aW', new T.BufferAttribute(aw2, 3));
      g2.setIndex(idx);
      const m2 = new T.Mesh(g2, mat);
      m2.frustumCulled = false;
      m2.renderOrder = 2;
      world.scene.add(m2);
      return { sd, pos2, aw2, pa2, g2, m2 };
    }) : [];
    const fillStrip = (P, A, t, fn) => {
      let k = 0;
      for (let a = 0; a <= NA; a++) {
        const age = (a / NA) * len;
        const q = fn(age);
        for (let j = 0; j <= NX; j++) {
          const v = (j / NX) * 2 - 1;
          const x = q.x + q.nx * v * q.w, z = q.z + q.nz * v * q.w;
          P[k * 3] = x;
          P[k * 3 + 1] = seaH(world.sea, x, z, t) + 0.18;
          P[k * 3 + 2] = z;
          A[k * 3] = a / NA;
          A[k * 3 + 1] = v;
          A[k * 3 + 2] = q.s;
          k++;
        }
      }
    };
    world.on((t) => {
      U.uTime.value = t;
      const on = o.on ? o.on(t) : 1;
      m.visible = on > 0.01;
      const cur = path(t);
      const sp = cur.speed == null ? o.speed || 8 : cur.speed;
      fillStrip(pos, aw, t, (age) => {
        const q = path(t - age);
        const cx = Math.cos(q.hd), sz = Math.sin(q.hd);
        const w = w0 + (w1 - w0) * Math.sqrt(age / len);
        return { x: q.x - cx * off, z: q.z + sz * off, nx: sz, nz: cx, w, s: str * on * (q.on == null ? 1 : q.on) };
      });
      pa.needsUpdate = true;
      g.attributes.aW.needsUpdate = true;
      for (const A of arms) {
        fillStrip(A.pos2, A.aw2, t, (age) => {
          const q = path(t - age);
          const cx = Math.cos(q.hd), sz = Math.sin(q.hd);
          const bow = (o.L || 100) * 0.45;
          const spread = sp * age * 0.36 * A.sd + A.sd * (o.B || 10) * 0.5;
          // arm centreline: where the bow wave emitted `age` seconds ago has spread to
          return { x: q.x + cx * bow + sz * spread, z: q.z - sz * bow + cx * spread, nx: sz, nz: cx, w: 1.5 + age * 0.35, s: 0.55 * str * on * (1 - age / len) * (q.on == null ? 1 : q.on) };
        });
        A.pa2.needsUpdate = true;
        A.g2.attributes.aW.needsUpdate = true;
        A.m2.visible = m.visible;
      }
    });
    return m;
  }

  /* ================================================================== ships afloat */
  /* list: [{type, x, z, hd, speed, turn (rad/s), list, sink:{t0, dur, bow, roll, depth}, o (ship opts)}]
     heading hd: 0 = +x (the ship's bow is +x); positions move along the heading */
  function shipPath(s) {
    const hd0 = s.hd || 0, v = s.speed || 0, w = s.turn || 0;
    return (t) => {
      if (s.pathFn) return s.pathFn(t);
      if (Math.abs(w) < 1e-5) return { x: s.x + Math.cos(hd0) * v * t, z: s.z - Math.sin(hd0) * v * t, hd: hd0, speed: v };
      const R = v / w;
      const hd = hd0 + w * t;
      // integrate a circle: d/dt (x,z) = v (cos hd, -sin hd)
      return { x: s.x + R * (Math.sin(hd) - Math.sin(hd0)), z: s.z + R * (Math.cos(hd) - Math.cos(hd0)), hd, speed: v };
    };
  }
  function fleet(world, list, o = {}) {
    const out = [];
    for (const s of list) {
      const m = W3.ship(s.type, Object.assign({ lit: s.lit, night: o.night }, s.o || {}));
      if (s.scale) m.scale.setScalar(s.scale);
      world.scene.add(m);
      const path = shipPath(s);
      const L = (m.userData.L || 100) * (s.scale || 1), B = (m.userData.B || L * 0.12) * (s.scale || 1);
      const rec = { m, s, path, L, B };
      out.push(rec);
      if (s.wake !== false && (s.speed || s.wake)) {
        wake(world, path, Object.assign({ len: s.wakeLen || clamp(260 / Math.max(2, s.speed || 4), 14, 60), w0: B * 0.8, w1: B * 3.2, off: L * 0.47, strength: s.wakeK == null ? 1 : s.wakeK, kelvin: (s.speed || 0) > 5 && L > 25, L, B, speed: s.speed || 6 }, s.wakeO || {}));
        if ((s.speed || 0) > 3) bowWave(world, rec);
      }
    }
    world.on((t) => {
      for (const r of out) {
        const { m, s, path, L, B } = r;
        const q = path(t);
        const fp = world.sea ? floatPose(world, q.x, q.z, q.hd, L, B, t) : { y: 0, pitch: 0, roll: 0 };
        let y = fp.y - (s.sit || 0), pitch = fp.pitch + (s.trim || 0), roll = fp.roll + (s.list || 0);
        if (s.bank && s.turn) roll += -Math.sign(s.turn) * s.bank;
        if (s.sink) {
          const k = clamp((t - s.sink.t0) / s.sink.dur);
          const e = s.sink.ease === 'lin' ? k : k * k;
          y -= e * (s.sink.depth == null ? (m.userData.F || 8) + 14 : s.sink.depth);
          pitch += (s.sink.bow || 0) * e;
          roll += (s.sink.roll || 0) * e;
        }
        m.position.set(q.x, y, q.z);
        m.rotation.set(0, 0, 0);
        m.rotation.order = 'YZX';
        m.rotation.y = q.hd;
        m.rotation.z = pitch;
        m.rotation.x = roll;
        m.updateMatrixWorld(true);
        r.q = q;
      }
    });
    return out;
  }
  /* white water pushed up at the bow of a moving ship */
  function bowWave(world, rec) {
    const tmp = new T.Vector3();
    W3.particles(world, {
      count: 14,
      tex: 'puff',
      order: 8,
      fn: (i, t, out) => {
        const { m, L, B, s } = rec;
        const sp = s.speed || 0;
        const side = i % 2 ? 1 : -1, j = i >> 1;
        const ph = ((t * 1.3 + hh(i * 3.1)) % 1);
        tmp.set(L * (0.47 - j * 0.035) / (s.scale || 1), 0.2, side * (B * 0.3 + ph * B * 0.35) / (s.scale || 1));
        m.localToWorld(tmp);
        out.x = tmp.x;
        out.y = seaH(world.sea, tmp.x, tmp.z, t) + 0.6 + ph * 0.8;
        out.z = tmp.z;
        out.w = out.h = (B * 0.35 + ph * B * 0.4) * clamp(sp / 12, 0.3, 1.3);
        const c = world.foamRGB || [0.7, 0.72, 0.74];
        out.r = c[0];
        out.g = c[1];
        out.b = c[2];
        out.a = (1 - ph) * 0.55 * clamp(sp / 8, 0.2, 1);
        out.rot = hh(i) * TAU + t * 0.3;
      },
    });
  }
  /* a point on a ship (local coords) in world space at time t (after the fleet update) */
  function onShip(rec, lx, ly, lz) {
    const v = new T.Vector3();
    return () => {
      v.set(lx, ly, lz);
      rec.m.localToWorld(v);
      return [v.x, v.y, v.z];
    };
  }

  /* ================================================================== effects */
  const posOf = (s, t) => (s.at ? s.at(t) : [s.x, s.y, s.z]);
  const kOf = (s, t) => (typeof s.k === 'function' ? s.k(t) : s.k == null ? 1 : s.k);
  /* fires: [{x,y,z | at(t), size, k(t)|k, light (power), col}] — flames, a glow, rising embers;
     the brightest few carry real lights and are reflected by the water */
  function fire(world, list, o = {}) {
    const per = o.per || 14;
    W3.particles(world, {
      count: list.length * per,
      tex: 'flame',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const s = list[Math.floor(i / per)];
        const k = kOf(s, t);
        if (k <= 0.01) return;
        const p = posOf(s, t);
        const life = 0.5 + hh(i * 3.1) * 0.6;
        const ph = ((t + hh(i * 7.7) * life) % life) / life;
        const sz = (s.size || 3) * (0.5 + 0.5 * k);
        const lean = s.lean || o.lean || 0.25;
        out.x = p[0] + (hh(i * 1.3) - 0.5) * sz * 0.8 + ph * sz * lean;
        out.z = p[2] + (hh(i * 2.9) - 0.5) * sz * 0.5;
        out.y = p[1] + ph * sz * (1.1 + hh(i * 5.1) * 0.8);
        const q = 1 - ph;
        out.w = sz * (0.45 + 0.5 * hh(i * 9.3)) * (0.45 + 0.75 * q);
        out.h = out.w * 1.8;
        const inten = (s.inten || 1) * (o.inten || 1) * k;
        out.r = 3.0 * inten;
        out.g = Math.max(0, 0.95 - ph * 1.1) * 2.1 * inten;
        out.b = Math.max(0, 0.4 - ph * 1.4) * 1.2 * inten;
        out.a = Math.min(1, ph * 7) * q * 0.85;
        out.rot = (hh(i * 4.4) - 0.5) * 0.5;
      },
    });
    W3.particles(world, {
      count: list.length,
      tex: 'glow',
      additive: true,
      order: 11,
      fn: (i, t, out) => {
        const s = list[i];
        const k = kOf(s, t);
        if (k <= 0.01) return;
        const p = posOf(s, t);
        const sz = (s.size || 3) * (o.glowSize || 4.2);
        const fl = 0.78 + 0.22 * Math.sin(t * 9 + i) * Math.sin(t * 5.3 + i * 2);
        out.x = p[0];
        out.y = p[1] + (s.size || 3) * 0.5;
        out.z = p[2];
        out.w = out.h = sz;
        out.r = 1.3 * fl;
        out.g = 0.5 * fl;
        out.b = 0.16 * fl;
        out.a = (o.glow == null ? 0.5 : o.glow) * k;
      },
    });
    if (o.embers !== false)
      W3.particles(world, {
        count: list.length * 6,
        tex: 'spark',
        additive: true,
        order: 13,
        fn: (i, t, out) => {
          const s = list[Math.floor(i / 6)];
          const k = kOf(s, t);
          if (k <= 0.01) return;
          const p = posOf(s, t);
          const life = 2.5 + hh(i * 2.3) * 2;
          const ph = ((t + hh(i * 5.7) * life) % life) / life;
          const sz = s.size || 3;
          out.x = p[0] + (hh(i * 1.9) - 0.5) * sz + Math.sin(t * 2 + i) * sz * 0.3 + ph * sz * 1.5;
          out.y = p[1] + ph * sz * 6;
          out.z = p[2] + (hh(i * 3.3) - 0.5) * sz;
          out.w = out.h = sz * 0.05 + 0.15;
          out.r = 3;
          out.g = 1.3;
          out.b = 0.4;
          out.a = (1 - ph) * k;
        },
      });
    const lit = list.filter((s) => s.light).sort((a, b) => (b.size || 3) - (a.size || 3)).slice(0, o.lights == null ? 3 : o.lights);
    for (const s of lit)
      pointLight(world, { at: (t) => { const p = posOf(s, t); return [p[0], p[1] + (s.size || 3), p[2]]; }, col: s.col || '#ff8a3a', power: typeof s.light === 'number' ? s.light : 800 * (s.size || 3), k: (t) => kOf(s, t) * (0.82 + 0.18 * Math.sin(t * 11 + (s.size || 3)) * Math.sin(t * 7.3)), water: s.water == null ? 0.6 : s.water });
    for (const s of list) if (!s.light && s.water) waterLight(world, { at: (t) => posOf(s, t), col: '#ff8a3a', k: (t) => kOf(s, t) * s.water });
  }
  /* smoke columns: [{x,y,z | at(t), size, rise, life, dark (albedo), lit (fire glow at the base),
     alpha, k(t), wind [x,z], spread, steam}] shaded by the key light (sun side brighter) */
  function smoke(world, list, o = {}) {
    const per = o.per || 22;
    const sunD = nrm(o.sunDir || (world.skyO && world.skyO.sunDir) || [0.4, 0.5, -0.6]);
    const sunC = new T.Color(o.sunCol || '#ffffff');
    const amb = new T.Color(o.amb || '#50565e');
    const fireC = new T.Color(o.fireCol || '#ff7a2a');
    const wind0 = o.wind || [4, -1];
    W3.particles(world, {
      count: list.length * per,
      tex: 'puff',
      order: o.order || 9,
      fn: (i, t, out) => {
        const s = list[Math.floor(i / per)];
        const k = kOf(s, t);
        if (k <= 0.01) return;
        const p = posOf(s, t);
        const life = (s.life || 16) * (0.8 + hh(i * 1.7) * 0.4);
        const t0 = s.t0 || -life;
        const tt = t - t0;
        const ph = ((tt + hh(i * 3.3) * life) % life) / life;
        const born = tt - ph * life;
        if (born < 0 && s.t0 != null) return;
        const rise = s.rise || 60, sz = s.size || 10;
        const wind = s.wind || wind0;
        const ox = (hh(i * 2.1) - 0.5), oz = (hh(i * 4.2) - 0.5);
        const spread = s.spread || 1;
        out.x = p[0] + ox * sz * 0.6 * spread + wind[0] * ph * life * 0.6 + Math.sin(ph * 5 + i) * sz * 0.15;
        out.z = p[2] + oz * sz * 0.6 * spread + wind[1] * ph * life * 0.6;
        out.y = p[1] + Math.pow(ph, s.curve || 0.8) * rise;
        const grow = s.grow || 2.6;
        out.w = out.h = Math.max(sz * (0.45 + ph * grow), (rise / per) * 1.8 * (0.7 + ph)) * (0.8 + 0.4 * hh(i * 5.5));
        const alb = s.dark == null ? 0.12 : s.dark;
        const side = clamp(0.5 + (ox * sunD[0] + oz * sunD[2]) * 1.4 + ph * 0.25 * sunD[1]);
        const sk = (o.sunK == null ? 0.9 : o.sunK) * side;
        const li = s.lit ? Math.max(0, 1 - ph * (s.litFall || 2.5)) * s.lit : 0;
        out.r = alb * (amb.r + sunC.r * sk) + fireC.r * li;
        out.g = alb * (amb.g + sunC.g * sk) + fireC.g * li;
        out.b = alb * (amb.b + sunC.b * sk) * 1.04 + fireC.b * li;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.25)) * (s.alpha || 0.8) * k * (s.t0 != null ? clamp(tt / 2) : 1);
        out.rot = hh(i * 8.8) * TAU + ph * (hh(i) - 0.5) * 2;
      },
    });
  }
  /* explosions: [{t, x,y,z | at, size, smoke (0..1), kind}] — flash, fireball, debris, lingering smoke */
  function blasts(world, list, o = {}) {
    W3.particles(world, {
      count: list.length * 7,
      tex: 'glow',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 7)], j = i % 7;
        const age = t - e.t;
        if (age < 0 || age > 2.2) return;
        const p = posOf(e, e.t);
        const k = age / 2.2;
        const sz = e.size || 8;
        out.x = p[0] + (hh(i) - 0.5) * sz * 0.7 * (j ? 1 : 0);
        out.y = p[1] + sz * 0.3 + k * sz * 1.1 * (j / 7);
        out.z = p[2] + (hh(i * 3) - 0.5) * sz * 0.7 * (j ? 1 : 0);
        out.w = out.h = sz * (j === 0 ? 4.5 * Math.max(0, 1 - age / 0.3) + 0.5 : 0.8 + k * 2.2);
        const f = j === 0 ? Math.max(0, 1 - age / 0.35) : Math.max(0, 1 - k * 1.25);
        out.r = 1.8 * f;
        out.g = 0.9 * f * (1 - k * 0.5);
        out.b = 0.35 * f * (1 - k);
        out.a = f * (j === 0 ? 0.8 : 0.9);
      },
    });
    W3.particles(world, {
      count: list.length * 16,
      tex: 'flame',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 16)];
        const age = t - e.t;
        if (age < 0 || age > 1.6) return;
        const p = posOf(e, e.t);
        const sz = e.size || 8;
        const a = hh(i * 1.1) * TAU, el = hh(i * 2.3) * 1.4, sp = sz * (1.2 + hh(i * 3.3) * 1.6);
        const d = sp * (1 - Math.exp(-age * 3));
        out.x = p[0] + Math.cos(a) * Math.cos(el) * d;
        out.z = p[2] + Math.sin(a) * Math.cos(el) * d;
        out.y = p[1] + Math.sin(el) * d + age * sz * 0.4;
        out.w = sz * (0.5 + age * 0.9);
        out.h = out.w * 1.4;
        const f = Math.max(0, 1 - age / 1.6);
        out.r = 3 * f;
        out.g = 1.4 * f * f;
        out.b = 0.4 * f * f * f;
        out.a = f;
        out.rot = hh(i) * TAU;
      },
    });
    W3.particles(world, {
      count: list.length * 20,
      tex: 'spark',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 20)];
        const age = t - e.t;
        if (age < 0 || age > 2.4) return;
        const p = posOf(e, e.t);
        const sz = e.size || 8;
        const a = hh(i * 1.7) * TAU, el = 0.25 + hh(i * 2.9) * 1.2, sp = sz * (2.5 + hh(i * 3.9) * 4.5);
        out.x = p[0] + Math.cos(a) * Math.cos(el) * sp * age;
        out.z = p[2] + Math.sin(a) * Math.cos(el) * sp * age;
        out.y = p[1] + Math.sin(el) * sp * age - 9.8 * age * age * 0.8;
        out.w = out.h = sz * 0.1 + 0.2;
        const f = Math.max(0, 1 - age / 2.4);
        out.r = 2.6 * f;
        out.g = 1.3 * f;
        out.b = 0.4 * f;
        out.a = f;
      },
    });
    const sm = list.filter((e) => e.smoke !== 0).map((e) => ({ at: () => posOf(e, e.t), size: (e.size || 8) * 1.2, rise: (e.size || 8) * (e.rise || 6), life: e.life || 10, dark: e.dark == null ? 0.06 : e.dark, lit: o.night ? 0.8 : 0.35, alpha: 0.8 * (e.smoke == null ? 1 : e.smoke), t0: e.t, k: 1, grow: 2.2 }));
    if (sm.length) smoke(world, sm, { per: o.smokePer || 8, sunDir: o.sunDir, sunCol: o.sunCol, amb: o.amb, wind: o.wind });
    const flashK = (e, t) => {
      const age = t - e.t;
      return age >= 0 && age < 0.6 ? (1 - age / 0.6) ** 2 : 0;
    };
    let best = null;
    const L = pointLight(world, {
      at: (t) => {
        best = null;
        let bk = 0;
        for (const e of list) {
          const k = flashK(e, t) * (e.size || 8);
          if (k > bk) {
            bk = k;
            best = e;
          }
        }
        const p = best ? posOf(best, best.t) : [0, -100, 0];
        return [p[0], p[1] + (best ? best.size || 8 : 0), p[2]];
      },
      col: o.col || '#ffb060',
      power: o.power || 60000,
      k: (t) => (best ? flashK(best, t) * clamp((best.size || 8) / 12, 0.3, 2.5) : 0),
      water: 1.5,
    });
    addFlash(world, (t) => {
      let f = 0;
      for (const e of list) {
        const age = t - e.t;
        if (age >= 0 && age < 0.3) f = Math.max(f, (1 - age / 0.3) * Math.min(1, (e.size || 8) / (o.flashSize || 20)) * (e.flash == null ? 1 : e.flash));
      }
      return f;
    });
    return L;
  }
  /* water columns thrown up by bombs, shells and torpedoes: [{t, x, z, size (m across), h (height)}] */
  function columns(world, list, o = {}) {
    const per = 18;
    const c = new T.Color(o.col || '#c8cccc');
    const shade = o.shade || 0.55;
    W3.particles(world, {
      count: list.length * per,
      tex: 'puff',
      order: 11,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / per)], j = i % per;
        const age = t - e.t;
        const life = e.life || 7;
        if (age < 0 || age > life) return;
        const sz = e.size || 10, Hc = e.h || sz * 6;
        const up = 1 - Math.pow(1 - clamp(age / (e.rise || 1.1)), 2.4);
        const fall = Math.max(0, age - (e.rise || 1.1) - 0.6);
        const f = j / per;
        const top = Hc * up - fall * fall * 4.5;
        const ex = e.at ? e.at(e.t)[0] : e.x, ez = e.at ? e.at(e.t)[2] : e.z;
        out.x = ex + (hh(i) - 0.5) * sz * (0.4 + f * 0.6) + age * (o.drift || 1.2);
        out.z = ez + (hh(i * 3) - 0.5) * sz * (0.4 + f * 0.6);
        out.y = Math.max(0.5, top * f) + (j === 0 ? 0 : 0);
        const spread = 1 + fall * 0.35;
        out.w = sz * (0.8 + f * 0.9) * spread * (0.8 + hh(i * 5) * 0.5);
        out.h = out.w * (1.3 + (1 - f) * 0.8);
        const lit = shade + (1 - shade) * (0.6 + 0.4 * f);
        out.r = c.r * lit;
        out.g = c.g * lit;
        out.b = c.b * lit;
        out.a = Math.max(0, 1 - age / life) * (0.95 - f * 0.2) * (age < 0.1 ? age * 10 : 1);
        out.rot = hh(i * 7) * TAU + age * 0.1;
      },
    });
    // spreading base surge
    W3.particles(world, {
      count: list.length * 6,
      tex: 'puff',
      order: 10,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 6)];
        const age = t - e.t - 0.8;
        const life = (e.life || 7) + 2;
        if (age < 0 || age > life) return;
        const sz = e.size || 10;
        const a = (i % 6) / 6 * TAU + hh(i) * 0.8;
        const r = sz * (0.6 + age * 0.8);
        const ex = e.at ? e.at(e.t)[0] : e.x, ez = e.at ? e.at(e.t)[2] : e.z;
        out.x = ex + Math.cos(a) * r * 0.6;
        out.z = ez + Math.sin(a) * r * 0.6;
        out.y = sz * 0.3;
        out.w = sz * (1.5 + age * 0.8);
        out.h = out.w * 0.45;
        out.r = c.r * shade;
        out.g = c.g * shade;
        out.b = c.b * shade;
        out.a = Math.max(0, 1 - age / life) * 0.55;
        out.rot = 0;
      },
    });
    addFlash(world, (t) => 0);
  }
  /* anti-aircraft bursts: puffs with a brief flash. o: box {x0,x1,y0,y1,z0,z1}, count, period,
     night, near: fn(t) -> [x,y,z] to cluster bursts around a moving target */
  function flak(world, o) {
    const n = o.count || 40;
    const box = o.box;
    const night = !!o.night;
    const burst = (b, t, out) => {
      const period = (o.period || 4) * (0.7 + hh(b * 1.3) * 0.6);
      const tt = t + hh(b * 2.7) * period;
      const cyc = Math.floor(tt / period);
      const age = tt - cyc * period;
      let x, y, z;
      if (o.near && hh(b * 9.1 + cyc) < (o.nearK == null ? 0.5 : o.nearK)) {
        const p = o.near(t - age);
        const r = o.nearR || 120;
        x = p[0] + (hh(b * 3.1 + cyc) - 0.5) * r * 2;
        y = p[1] + (hh(b * 4.2 + cyc) - 0.5) * r;
        z = p[2] + (hh(b * 5.3 + cyc) - 0.5) * r * 2;
      } else {
        x = box.x0 + hh(b * 3.1 + cyc) * (box.x1 - box.x0);
        y = box.y0 + hh(b * 4.2 + cyc) * (box.y1 - box.y0);
        z = box.z0 + hh(b * 5.3 + cyc) * (box.z1 - box.z0);
      }
      out.age = age;
      out.life = o.life || period * 0.95;
      out.px = x + age * (o.drift || 2);
      out.py = y + age * 0.5;
      out.pz = z;
    };
    const B = {};
    const sz = o.size || 14;
    W3.particles(world, {
      count: n * 3,
      tex: 'puff',
      order: 12,
      fn: (i, t, out) => {
        const b = Math.floor(i / 3), j = i % 3;
        burst(b, t, B);
        const age = B.age;
        if (age > B.life) return;
        out.x = B.px + (hh(i * 3.7) - 0.5) * sz * 0.5 * (j ? 1 : 0);
        out.y = B.py + (hh(i * 5.1) - 0.5) * sz * 0.4 * (j ? 1 : 0);
        out.z = B.pz + (hh(i * 6.3) - 0.5) * sz * 0.5 * (j ? 1 : 0);
        out.rot = hh(i) * TAU;
        out.w = out.h = sz * (0.3 + Math.min(1, age * 4) * 0.75 + age * 0.12) * (j ? 0.7 : 1);
        const v = night ? 0.06 + (o.lit || 0) : o.puffV || 0.045;
        const hot = age < 0.35 ? 1 - age / 0.35 : 0;
        out.r = v + hot * (night ? 0.9 : 0.35);
        out.g = v + hot * (night ? 0.45 : 0.18);
        out.b = v * 1.05 + hot * 0.05;
        out.a = Math.max(0, 1 - age / B.life) * (night ? 0.55 : 0.9);
      },
    });
    W3.particles(world, {
      count: n,
      tex: 'glow',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        burst(i, t, B);
        const age = B.age;
        const f = age < 0.16 ? 1 - age / 0.16 : 0;
        if (!f) return;
        out.x = B.px;
        out.y = B.py;
        out.z = B.pz;
        out.w = out.h = sz * (night ? 3.2 : 2.2);
        out.r = 3 * f;
        out.g = 1.8 * f;
        out.b = 0.7 * f;
        out.a = f;
      },
    });
  }
  /* star shells and parachute flares: [{t0, x, y0, z, fall, life, size}] with a light each (or one) */
  function flares(world, list, o = {}) {
    const posF = (f, t) => {
      const age = t - f.t0;
      return [f.x + Math.sin(age * 0.6 + f.x) * 3 + age * (o.drift || 1.5), f.y0 - age * (f.fall || 3), f.z];
    };
    const kF = (f, t) => {
      const age = t - f.t0;
      const life = f.life || 30;
      if (age < 0 || age > life) return 0;
      return clamp(age / 0.4) * (1 - sstep(life - 3, life, age)) * (0.88 + 0.12 * Math.sin(t * 19 + f.x) * Math.sin(t * 7.1 + f.z));
    };
    W3.particles(world, {
      count: list.length * 3,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[Math.floor(i / 3)], j = i % 3;
        const k = kF(f, t);
        if (!k) return;
        const p = posF(f, t);
        out.x = p[0];
        out.y = p[1];
        out.z = p[2];
        const sz = f.size || o.size || 1;
        out.w = out.h = (j === 0 ? 5 : j === 1 ? 24 : 70) * sz;
        const a = j === 0 ? 4 : j === 1 ? 0.9 : 0.14;
        out.r = a * k;
        out.g = a * 0.94 * k;
        out.b = a * 0.8 * k;
        out.a = 1;
      },
    });
    // smoke trail above each flare
    W3.particles(world, {
      count: list.length * 10,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const f = list[Math.floor(i / 10)], j = i % 10;
        const age = t - f.t0 - j * 0.5;
        if (age < 0 || kF(f, t) <= 0) return;
        const p = posF(f, t - j * 0.5);
        out.x = p[0];
        out.y = p[1] + 2 + j * 0.3;
        out.z = p[2];
        out.w = out.h = (3 + j * 1.6) * (f.size || o.size || 1);
        const lit = 0.9 / (1 + j * 0.5);
        out.r = 0.15 + lit;
        out.g = 0.15 + lit * 0.92;
        out.b = 0.15 + lit * 0.8;
        out.a = 0.3 * (1 - j / 10);
        out.rot = hh(i) * TAU;
      },
    });
    const n = o.lights == null ? Math.min(2, list.length) : o.lights;
    for (let li = 0; li < n; li++) {
      pointLight(world, {
        at: (t) => {
          // the li-th brightest flare
          const act = list.filter((f) => kF(f, t) > 0).sort((a, b) => b.t0 - a.t0);
          const f = act[li];
          return f ? posF(f, t) : [0, -1000, 0];
        },
        col: o.col || '#fff2d8',
        power: o.power || 3e5,
        k: (t) => {
          const act = list.filter((f) => kF(f, t) > 0).sort((a, b) => b.t0 - a.t0);
          return act[li] ? kF(act[li], t) : 0;
        },
        water: o.water == null ? 0.8 : o.water,
      });
    }
  }
  /* searchlights: [{x,y,z, az, el, sweep, speed, phase, len, r, target: fn(t)->[x,y,z]}] */
  const BEAM_FS = `uniform vec3 uCol; uniform float uAmt; varying float vL; varying vec3 vN; varying vec3 vV;
    #include <fog_pars_fragment>
    void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float a = pow(1.0 - vL, 1.3) * e * uAmt * (0.4 + 0.6 * smoothstep(0.0, 0.03, vL));
      gl_FragColor = vec4(uCol * a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const BEAM_VS = `varying float vL; varying vec3 vN; varying vec3 vV;
    void main(){ vL = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
  function beams(world, list, o = {}) {
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: { uCol: { value: new T.Color(o.col || '#d0dcf0') }, uAmt: { value: o.amt || 0.08 } }, vertexShader: BEAM_VS, fragmentShader: BEAM_FS });
    const dirs = [];
    list.forEach((b, i) => {
      const len = b.len || o.len || 1500, r = b.r || o.r || len * 0.012;
      const g = new T.CylinderGeometry(r, 0.6, len, 24, 1, true);
      g.translate(0, len / 2, 0);
      const m = new T.Mesh(g, mat);
      m.position.set(b.x, b.y || 0, b.z);
      m.renderOrder = 13;
      m.frustumCulled = false;
      world.scene.add(m);
      const d = new T.Vector3();
      dirs.push(d);
      const on = b.on || o.on;
      world.on((t) => {
        const k = on ? on(t, i) : 1;
        m.visible = k > 0.01;
        if (b.from) {
          const f = b.from(t);
          b.x = f[0];
          b.y = f[1];
          b.z = f[2];
          m.position.set(f[0], f[1], f[2]);
        }
        if (b.target) {
          const p = b.target(t);
          d.set(p[0] - b.x, p[1] - (b.y || 0), p[2] - b.z).normalize();
          if (b.jitter) {
            d.x += Math.sin(t * 1.7 + i) * b.jitter;
            d.y += Math.sin(t * 1.3 + i * 2) * b.jitter * 0.5;
            d.normalize();
          }
        } else {
          const az = (b.az || 0) + Math.sin(t * (b.speed || 0.15) + (b.phase || i * 1.7)) * (b.sweep == null ? 0.3 : b.sweep);
          const el = (b.el || 1.1) + Math.sin(t * (b.speed || 0.15) * 0.7 + (b.phase || i)) * (b.elSweep || 0.06);
          d.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
        }
        m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
        m.scale.set(1, 1, 1);
      });
      if (o.lamp !== false) {
        const sp = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: W3.tex('glow'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffffff' }));
        sp.scale.set(o.lampSize || 8, o.lampSize || 8, 1);
        sp.position.set(b.x, (b.y || 0) + 0.5, b.z);
        sp.renderOrder = 14;
        world.scene.add(sp);
        world.on((t) => {
          sp.quaternion.copy(world.camera.quaternion);
          sp.position.set(b.x, (b.y || 0) + 0.5, b.z);
          sp.visible = m.visible;
        });
      }
      if (b.spot) {
        // a real light along the beam: pins what it finds
        const L = new T.SpotLight(o.col || '#e8f0ff', b.spot, 0, Math.atan(r / len) * 1.8, 0.35, 2);
        L.position.set(b.x, b.y || 0, b.z);
        world.scene.add(L, L.target);
        world.on((t) => {
          L.position.set(b.x, b.y || 0, b.z);
          L.target.position.set(b.x + d.x * 500, (b.y || 0) + d.y * 500, b.z + d.z * 500);
          L.visible = m.visible;
        });
      }
    });
    return dirs;
  }
  /* tracer streams (world3d streaks): [{from, to | dir, speed, rate, color, burst, len, phase}] */
  function tracers(world, list) {
    const L = list.map((s) => {
      let dir = s.dir;
      let life = s.life;
      if (s.to) {
        const d = [s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]];
        const l = Math.hypot(d[0], d[1], d[2]);
        dir = [d[0] / l, d[1] / l, d[2] / l];
        life = life || l / (s.speed || 500);
      }
      return Object.assign({ speed: 500, rate: 10, len: 14, width: 0.5, bright: 6, life: life || 2 }, s, { dir, life });
    });
    W3.streaks(world, L, { per: 12 });
  }
  /* salute: rockets rising and bursting into falling stars: [{t, x, z, y (burst), col, n}] */
  function fireworks(world, list, o = {}) {
    const per = o.stars || 40;
    const cols = list.map((f) => new T.Color(f.col || '#ffe0a0'));
    // rising trails
    W3.particles(world, {
      count: list.length * 6,
      tex: 'spark',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[Math.floor(i / 6)], j = i % 6;
        const rise = f.rise || 1.4;
        const age = t - (f.t - rise) - j * 0.03;
        if (age < 0 || age > rise) return;
        const k = age / rise;
        out.x = f.x + Math.sin(k * 3 + f.x) * 2;
        out.y = (f.y0 || 0) + (f.y - (f.y0 || 0)) * (1 - (1 - k) * (1 - k));
        out.z = f.z;
        out.w = out.h = 1.4 - j * 0.15;
        out.r = 3;
        out.g = 2.2;
        out.b = 1.2;
        out.a = 1 - j / 6;
      },
    });
    W3.particles(world, {
      count: list.length * per,
      tex: 'spark',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const fi = Math.floor(i / per), f = list[fi];
        const age = t - f.t;
        const life = f.life || 3.2;
        if (age < 0 || age > life) return;
        const a = hh(i * 1.7) * TAU, b = Math.acos(2 * hh(i * 2.9) - 1);
        const sp = (f.speed || 40) * (0.7 + hh(i * 3.7) * 0.3);
        const d = sp * (1 - Math.exp(-age * 1.8)) / 1.8;
        out.x = f.x + Math.sin(b) * Math.cos(a) * d;
        out.y = f.y + Math.cos(b) * d - 4.9 * age * age * 0.35;
        out.z = f.z + Math.sin(b) * Math.sin(a) * d;
        const k = Math.max(0, 1 - age / life);
        out.w = out.h = (f.star || 2.2) * (0.6 + k * 0.6);
        const c = cols[fi];
        const tw = 0.75 + 0.25 * Math.sin(t * 30 + i);
        out.r = c.r * 4 * k * tw;
        out.g = c.g * 4 * k * tw;
        out.b = c.b * 4 * k * tw;
        out.a = 1;
      },
    });
    W3.particles(world, {
      count: list.length,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[i];
        const age = t - f.t;
        if (age < 0 || age > 1.5) return;
        const k = Math.max(0, 1 - age / 1.5);
        out.x = f.x;
        out.y = f.y;
        out.z = f.z;
        out.w = out.h = (f.speed || 40) * 3.5 * (0.6 + age);
        const c = cols[i];
        out.r = c.r * k * 0.8;
        out.g = c.g * k * 0.8;
        out.b = c.b * k * 0.8;
        out.a = 1;
      },
    });
    const kAt = (f, t) => {
      const age = t - f.t;
      return age < 0 || age > 2.5 ? 0 : Math.exp(-age * 1.6);
    };
    for (let li = 0; li < (o.lights || 2); li++) {
      let cur = null;
      pointLight(world, {
        at: (t) => {
          const act = list.map((f, i) => [kAt(f, t), f, i]).filter((a) => a[0] > 0).sort((a, b) => b[0] - a[0]);
          cur = act[li] || null;
          return cur ? [cur[1].x, cur[1].y, cur[1].z] : [0, -500, 0];
        },
        col: '#fff0e0',
        power: o.power || 3e6,
        k: (t) => (cur ? cur[0] : 0),
        water: 1.5,
      });
    }
    addFlash(world, (t) => {
      let f = 0;
      for (const fw of list) {
        const age = t - fw.t;
        if (age >= 0 && age < 0.25) f = Math.max(f, (1 - age / 0.25) * (o.flash || 0.5));
      }
      return f;
    });
  }
  /* falling paper, lit when it tumbles through a beam: box {x0,x1,y0,y1,z0,z1} */
  function leaflets(world, o) {
    const n = o.count || 600;
    const b = o.box;
    W3.particles(world, {
      count: n,
      tex: 'spark',
      order: 15,
      soft: 0,
      fn: (i, t, out) => {
        const H0 = b.y1 - b.y0;
        const fall = (hh(i * 3.3) * H0 + t * (1.4 + hh(i * 4.4) * 1.2)) % H0;
        out.x = b.x0 + hh(i * 1.1) * (b.x1 - b.x0) + Math.sin(t * 1.3 + i) * 2 + t * (o.wind || 1.5);
        out.y = b.y1 - fall;
        out.z = b.z0 + hh(i * 2.2) * (b.z1 - b.z0) + Math.cos(t * 1.1 + i * 0.7) * 2;
        const flip = Math.abs(Math.sin(t * (3 + hh(i) * 4) + i));
        out.w = (o.size || 0.9) * (0.4 + flip * 0.6);
        out.h = (o.size || 0.9) * 0.7;
        const v = (o.bright || 0.8) * (0.4 + 0.6 * flip);
        out.r = v;
        out.g = v * 0.98;
        out.b = v * 0.92;
        out.a = 0.9;
        out.rot = t * (1 + hh(i * 7)) + i;
      },
    });
  }
  /* weather around the camera */
  /* falling snow around the camera: small flakes, streaked a little by the wind */
  function snow(world, o = {}) {
    const n = o.count || 2600, box = o.box || 60;
    const c = new T.Color(o.col || '#d8dce4');
    W3.particles(world, {
      count: n,
      tex: 'spark',
      order: 20,
      soft: 0,
      fn: (i, t, out) => {
        const cam = world.camera.position;
        const sp = 1.6 + hh(i * 4.4) * 1.4;
        const ox = hh(i * 1.1) * box * 2 - box, oz = hh(i * 2.2) * box * 1.6 - box * 1.4;
        const fall = (hh(i * 3.3) * box + t * sp) % box;
        const wx = (o.wind || 1.5) * t + Math.sin(t * 0.9 + i) * 0.8;
        out.x = cam.x + (((ox + wx) % (box * 2)) + box * 2) % (box * 2) - box;
        out.z = cam.z + oz;
        out.y = cam.y + box * 0.45 - fall;
        const d = Math.hypot(out.x - cam.x, out.z - cam.z, out.y - cam.y);
        const sz = (o.size || 0.07) * (0.6 + hh(i * 5) * 0.8);
        out.w = sz * (1 + (o.wind || 1.5) * 0.15);
        out.h = sz * 1.6;
        const v = (o.bright || 0.75) * clamp(1.3 - d / (box * 0.9));
        out.r = c.r * v;
        out.g = c.g * v;
        out.b = c.b * v;
        out.a = 0.85;
        out.rot = -0.3 * (o.wind || 1.5) / 3;
      },
    });
  }
  function rain(world, o = {}) {
    W3.precip(world, Object.assign({ kind: 'rain', count: o.count || 2600, box: o.box || 50 }, o));
  }
  /* banks of haze or low fog: [x0,x1], [z0,z1], y, size */
  function haze(world, o) {
    const n = o.count || 30;
    const c = new T.Color(o.col || '#6a7078');
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: o.order || 7,
      fn: (i, t, out) => {
        const span = o.x1 - o.x0;
        let x = o.x0 + hh(i * 3.3) * span + (o.wind || 1) * t;
        x = o.x0 + ((((x - o.x0) % span) + span) % span);
        const z = o.z0 + hh(i * 7.1) * (o.z1 - o.z0);
        const sz = (o.size || 60) * (0.6 + hh(i * 5.5) * 0.8);
        out.x = x;
        out.z = z;
        out.y = (o.y || 0) + sz * (o.lift || 0.15) + hh(i * 2.2) * (o.dy || 0);
        out.w = sz * (o.aspect || 2.2);
        out.h = sz;
        const v = 0.85 + hh(i * 9.9) * 0.3;
        out.r = c.r * v;
        out.g = c.g * v;
        out.b = c.b * v;
        out.a = (o.alpha || 0.25) * Math.min(1, Math.min(x - o.x0, o.x1 - x) / (span * 0.1));
        out.rot = (hh(i) - 0.5) * 0.3;
      },
    });
  }

  /* ================================================================== aircraft in flight */
  /* Catmull-Rom path through keys [[t, x, y, z], ...] (times in seconds), extrapolated linearly */
  function keyPath(keys) {
    const n = keys.length;
    const at = (i) => keys[Math.max(0, Math.min(n - 1, i))];
    return (t) => {
      if (t <= keys[0][0]) {
        const a = keys[0], b = keys[1];
        const k = (t - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
      }
      if (t >= keys[n - 1][0]) {
        const a = keys[n - 2], b = keys[n - 1];
        const k = (t - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
      }
      let i = 0;
      while (i < n - 2 && t > keys[i + 1][0]) i++;
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const u = (t - p1[0]) / (p2[0] - p1[0]);
      const u2 = u * u, u3 = u2 * u;
      const out = [0, 0, 0];
      for (let c = 1; c <= 3; c++) {
        // centripetal-ish: tangents scaled by segment durations
        const m1 = ((p2[c] - p0[c]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0]);
        const m2 = ((p3[c] - p1[c]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0]);
        out[c - 1] = (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2;
      }
      return out;
    };
  }
  const linePath = (p0, v) => (t) => [p0[0] + v[0] * t, p0[1] + v[1] * t, p0[2] + v[2] * t];
  /* pose of a flying thing at time t: position, basis (forward, up, right) with auto bank */
  function poseAt(f, t, out) {
    const dt = 0.05;
    const p = f.path(t), a = f.path(t - dt), b = f.path(t + dt);
    let fx = b[0] - a[0], fy = b[1] - a[1], fz = b[2] - a[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl;
    fy /= fl;
    fz /= fl;
    // lateral acceleration → bank
    const ax = (b[0] - 2 * p[0] + a[0]) / (dt * dt), ay = (b[1] - 2 * p[1] + a[1]) / (dt * dt), az = (b[2] - 2 * p[2] + a[2]) / (dt * dt);
    let rx = -fz, rz = fx; // right = f × up (up = +y) → (−fz, 0, fx)
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    const lat = ax * rx + az * rz;
    let bank = f.bankK === 0 ? 0 : Math.atan2(lat, 9.8 + ay) * (f.bankK || 1);
    bank = clamp(bank, -1.35, 1.35);
    const roll = (typeof f.roll === 'function' ? f.roll(t) : f.roll || 0) + bank;
    out.p = p;
    out.f = [fx, fy, fz];
    out.r = [rx, 0, rz];
    out.roll = roll;
    out.speed = fl / (2 * dt);
    return out;
  }
  /* flights: [{id, path(t)->[x,y,z], scale, scheme, roll, bankK, k(t) (visible), trail:{...}, fire}] */
  function fly(world, list, o = {}) {
    const out = [];
    const m4 = new T.Matrix4(), q = new T.Quaternion(), vx = new T.Vector3(), vy = new T.Vector3(), vz = new T.Vector3(), ax = new T.Vector3(1, 0, 0);
    for (const f of list) {
      const m = W3.plane(f.id, { scheme: f.scheme, shadows: f.shadows });
      if (f.scale) m.scale.setScalar(f.scale);
      world.scene.add(m);
      out.push({ m, f, pose: {} });
    }
    world.on((t) => {
      for (const r of out) {
        const { m, f } = r;
        const vis = f.k ? f.k(t) : 1;
        m.visible = vis > 0.01;
        if (!m.visible) continue;
        const P = poseAt(f, t, r.pose);
        vx.set(P.f[0], P.f[1], P.f[2]);
        vz.set(P.r[0], P.r[1], P.r[2]);
        vy.crossVectors(vz, vx).normalize();
        vz.crossVectors(vx, vy).normalize();
        m4.makeBasis(vx, vy, vz);
        m.quaternion.setFromRotationMatrix(m4);
        if (P.roll) {
          q.setFromAxisAngle(ax, P.roll);
          m.quaternion.multiply(q);
        }
        m.position.set(P.p[0], P.p[1], P.p[2]);
        m.updateMatrixWorld(true);
        const pd = m.userData.props;
        for (const d of pd) d.rotation.x = t * 40;
      }
    });
    // trails
    const trails = [];
    for (const r of out) {
      const tr = r.f.trail;
      if (!tr) continue;
      const kinds = Array.isArray(tr) ? tr : [tr];
      for (const k of kinds) {
        const eng = k.engines === 'all' ? r.m.userData.engines : k.engines === 'center' || !r.m.userData.engines.length ? [[-(r.m.userData.L || 10) * 0.5, 0, 0]] : k.engines ? k.engines.map((i) => r.m.userData.engines[i]).filter(Boolean) : r.m.userData.engines;
        for (const e of eng) trails.push({ r, e, k });
      }
    }
    if (trails.length) trailRibbons(world, trails);
    return out;
  }
  /* a camera-facing ribbon through points fn(t, s) for s in 0..1 (0 = newest) */
  const RIB_VS = `
    attribute vec4 aD; varying vec4 vD; varying vec3 vP;
    #include <fog_pars_vertex>
    void main(){ vD = aD; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`;
  const RIB_FS = `
    uniform vec3 uCol, uCol2; uniform float uTime, uNoise, uAdd;
    varying vec4 vD; varying vec3 vP;
    #include <fog_pars_fragment>
    ${NOISE}
    void main(){
      // vD.x: s along (0 new .. 1 old), vD.y: -1..1 across, vD.z: alpha, vD.w: shade (0 dark .. 1 lit)
      float n = vn(vP.xz * 0.06 + vP.y * 0.05 + vec2(uTime * 0.05, 0.0)) * 0.6 + vn(vP.xz * 0.25 - vP.y * 0.2) * 0.4;
      float edge = 1.0 - smoothstep(0.35 + 0.3 * n * uNoise, 1.0, abs(vD.y));
      float a = vD.z * edge * mix(1.0, 0.55 + 0.7 * n, uNoise);
      vec3 c = mix(uCol2, uCol, vD.w) * (0.9 + 0.2 * n);
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  function ribbon(world, n, o) {
    const NS = o.seg || 40;
    const pos = new Float32Array(n * (NS + 1) * 2 * 3), dat = new Float32Array(n * (NS + 1) * 2 * 4);
    const idx = [];
    for (let r = 0; r < n; r++)
      for (let i = 0; i < NS; i++) {
        const a = (r * (NS + 1) + i) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    const g = new T.BufferGeometry();
    const pa = new T.BufferAttribute(pos, 3), da = new T.BufferAttribute(dat, 4);
    pa.setUsage(T.DynamicDrawUsage);
    da.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', pa);
    g.setAttribute('aD', da);
    g.setIndex(idx);
    const U = Object.assign({ uCol: { value: new T.Color(o.col || '#e8ecf0') }, uCol2: { value: new T.Color(o.col2 || '#8a9098') }, uTime: { value: 0 }, uNoise: { value: o.noise == null ? 0.6 : o.noise }, uAdd: { value: 0 } }, T.UniformsLib.fog);
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: RIB_VS, fragmentShader: RIB_FS, transparent: true, depthWrite: false, fog: true, side: T.DoubleSide, blending: o.additive ? T.AdditiveBlending : T.NormalBlending });
    const m = new T.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = o.order || 8;
    world.scene.add(m);
    const P = new T.Vector3(), Q = new T.Vector3(), V = new T.Vector3(), S = new T.Vector3();
    const pt = { x: 0, y: 0, z: 0, w: 1, a: 1, l: 1, skip: false };
    world.on((t) => {
      U.uTime.value = t;
      const cam = world.camera.position;
      for (let r = 0; r < n; r++) {
        let px = 0, py = 0, pz = 0;
        for (let i = 0; i <= NS; i++) {
          const s = i / NS;
          pt.skip = false;
          pt.a = 1;
          pt.l = 1;
          o.fn(r, s, t, pt);
          P.set(pt.x, pt.y, pt.z);
          // tangent from the neighbour
          if (i === 0) {
            o.fn(r, 1 / NS, t, pt);
            Q.set(pt.x, pt.y, pt.z);
            o.fn(r, s, t, pt);
            V.subVectors(Q, P);
          } else V.set(P.x - px, P.y - py, P.z - pz);
          px = P.x;
          py = P.y;
          pz = P.z;
          S.subVectors(cam, P).cross(V).normalize().multiplyScalar(pt.w * 0.5);
          const k = ((r * (NS + 1) + i) * 2);
          pos[k * 3] = P.x + S.x;
          pos[k * 3 + 1] = P.y + S.y;
          pos[k * 3 + 2] = P.z + S.z;
          pos[k * 3 + 3] = P.x - S.x;
          pos[k * 3 + 4] = P.y - S.y;
          pos[k * 3 + 5] = P.z - S.z;
          const al = pt.skip ? 0 : pt.a;
          dat.set([s, -1, al, pt.l, s, 1, al, pt.l], k * 4);
        }
      }
      pa.needsUpdate = true;
      da.needsUpdate = true;
    });
    return m;
  }
  /* contrails and smoke trails behind aircraft engines */
  function trailRibbons(world, trails) {
    const groups = {};
    for (const tr of trails) (groups[tr.k.kind || 'contrail'] = groups[tr.k.kind || 'contrail'] || []).push(tr);
    const tmpPose = {};
    const V = new T.Vector3();
    for (const kind of Object.keys(groups)) {
      const L = groups[kind];
      const smokeK = kind === 'smoke' || kind === 'fire';
      const k0 = L[0].k;
      ribbon(world, L.length, {
        seg: k0.seg || (smokeK ? 30 : 36),
        col: k0.col || (smokeK ? '#2a2826' : '#eef0f2'),
        col2: k0.col2 || (smokeK ? '#0c0b0a' : '#8a929c'),
        noise: smokeK ? 0.9 : 0.55,
        order: smokeK ? 9 : 7,
        fn: (ri, s, t, out) => {
          const tr = L[ri];
          const k = tr.k;
          const len = k.len || (smokeK ? 5 : 22);
          const age = s * len + (k.gap || (smokeK ? 0 : 0.25));
          const f = tr.r.f;
          const t0 = k.t0 == null ? -1e9 : k.t0;
          if (t - age < t0) {
            out.skip = true;
          }
          // position of the engine at time t - age (orientation from that time)
          poseAt(f, t - age, tmpPose);
          const e = tr.e;
          const sc = f.scale || 1;
          const fwd = tmpPose.f, rt = tmpPose.r;
          const up = [rt[1] * fwd[2] - rt[2] * fwd[1], rt[2] * fwd[0] - rt[0] * fwd[2], rt[0] * fwd[1] - rt[1] * fwd[0]];
          const ex = e[0] * sc, ey = e[1] * sc, ez = e[2] * sc;
          const drift = age * (k.drift || (smokeK ? 2 : 1));
          out.x = tmpPose.p[0] + fwd[0] * ex + up[0] * ey + rt[0] * ez + drift * 0.6;
          out.y = tmpPose.p[1] + fwd[1] * ex + up[1] * ey + rt[1] * ez + age * (smokeK ? 1.5 : 0.2);
          out.z = tmpPose.p[2] + fwd[2] * ex + up[2] * ey + rt[2] * ez + drift * 0.3;
          const w0 = k.w0 || (smokeK ? 2.5 : 1.2), w1 = k.w1 || (smokeK ? 30 : 16);
          out.w = (w0 + (w1 - w0) * Math.sqrt(s)) * sc;
          const born = k.fade ? clamp(s * 12) : 1;
          out.a = (k.alpha || (smokeK ? 0.85 : 0.75)) * born * (1 - sstep(0.55, 1, s)) * (k.on ? k.on(t - age) : 1);
          out.l = smokeK ? 0.2 + 0.8 * s : 0.3 + 0.7 * (1 - s * 0.5);
        },
      });
      if (kind === 'fire') {
        // flames licking back from the burning engine
        const list = L.map((tr) => ({ at: (t) => {
          poseAt(tr.r.f, t, tmpPose);
          const e = tr.e, sc = tr.r.f.scale || 1;
          return [tmpPose.p[0] + tmpPose.f[0] * e[0] * sc + tmpPose.r[0] * e[2] * sc, tmpPose.p[1] + tmpPose.f[1] * e[0] * sc + e[1] * sc, tmpPose.p[2] + tmpPose.f[2] * e[0] * sc + tmpPose.r[2] * e[2] * sc];
        }, size: (tr.k.fireSize || 3) * (tr.r.f.scale || 1), k: tr.k.on ? (t) => tr.k.on(t) : 1, light: tr.k.light || false, lean: 0.8 }));
        fire(world, list, { per: 10, embers: false, glowSize: 3 });
      }
    }
  }
  /* parachutes drifting down: list [{x, y, z, t0, fall, drift [x,z], col, cargo}] */
  function parachutes(world, list, o = {}) {
    const n = list.length;
    const cg = new T.SphereGeometry(1, 14, 5, 0, TAU, 0, Math.PI * 0.42);
    cg.scale(1, 0.55, 1);
    // scalloped rim
    const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const a = Math.atan2(z, x);
      if (y < 0.25) p.setY(i, y + Math.cos(a * 14) * 0.03);
    }
    cg.computeVertexNormals();
    const cm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: T.DoubleSide, vertexColors: false });
    const canopy = new T.InstancedMesh(cg, cm, n);
    const lg = new T.BufferGeometry();
    const lp = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      lp.push(Math.cos(a) * 0.93, 0.18, Math.sin(a) * 0.93, 0, -1.7, 0);
    }
    lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
    const lines = new T.InstancedMesh(new T.CylinderGeometry(0.012, 0.012, 1, 3).translate(0, -0.5, 0), new T.MeshBasicMaterial({ color: o.lineCol || '#3a3a36' }), n * 4);
    const body = new T.InstancedMesh(new T.CapsuleGeometry(0.09, 0.55, 3, 6), new T.MeshStandardMaterial({ color: o.bodyCol || '#3a3c32', roughness: 1 }), n);
    const crate = new T.InstancedMesh(new T.BoxGeometry(0.3, 0.3, 0.3), new T.MeshStandardMaterial({ color: '#4a4436', roughness: 1 }), n);
    for (const im of [canopy, lines, body, crate]) {
      im.frustumCulled = false;
      world.scene.add(im);
    }
    const c = new T.Color();
    list.forEach((q, i) => {
      c.set(q.col || o.col || '#d8d4c4');
      canopy.setColorAt(i, c);
    });
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    const m4 = new T.Matrix4(), qu = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0);
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        const q = list[i];
        const age = t - (q.t0 || 0);
        const size = q.size || o.size || 3.6;
        if (age < 0 || (q.land != null && q.y - age * (q.fall || 5) < q.land)) {
          canopy.setMatrixAt(i, zero);
          body.setMatrixAt(i, zero);
          crate.setMatrixAt(i, zero);
          for (let k = 0; k < 4; k++) lines.setMatrixAt(i * 4 + k, zero);
          continue;
        }
        const open = clamp(age / 1.2);
        const dr = q.drift || o.drift || [1, 0];
        const x = q.x + dr[0] * age + Math.sin(age * 0.8 + i) * 0.6;
        const y = q.y - age * (q.fall || o.fall || 5) - (1 - open) * 8;
        const z = q.z + dr[1] * age;
        const sw = Math.sin(age * 1.1 + i * 1.7) * 0.12;
        e.set(sw, i, Math.cos(age * 0.9 + i) * 0.1);
        qu.setFromEuler(e);
        const s = size * (0.15 + 0.85 * open);
        sc.set(s, s * (0.6 + 0.4 * open), s);
        ps.set(x, y, z);
        m4.compose(ps, qu, sc);
        canopy.setMatrixAt(i, m4);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + i;
          const top = new T.Vector3(Math.cos(a) * s * 0.9, 0.1 * s, Math.sin(a) * s * 0.9).applyQuaternion(qu).add(ps);
          const bot = new T.Vector3(0, -size * 1.7, 0).applyQuaternion(qu).add(ps);
          const d = bot.clone().sub(top);
          const len = d.length();
          const lq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize());
          m4.compose(top, lq, new T.Vector3(size / 3.6, len, size / 3.6));
          lines.setMatrixAt(i * 4 + k, m4);
        }
        const hang = new T.Vector3(0, -size * 1.95, 0).applyQuaternion(qu).add(ps);
        m4.compose(hang, qu, new T.Vector3(size / 3.6, size / 3.6, size / 3.6));
        if (q.cargo) {
          crate.setMatrixAt(i, m4.clone().scale(new T.Vector3(3, 3, 3)));
          body.setMatrixAt(i, zero);
        } else {
          body.setMatrixAt(i, m4);
          crate.setMatrixAt(i, zero);
        }
      }
      for (const im of [canopy, lines, body, crate]) im.instanceMatrix.needsUpdate = true;
    });
  }

  /* ================================================================== the ground from the air */
  /* A painted landscape seen from altitude: fields, hedges, roads, rivers, woods, towns; an
     emissive fire map for burning cities at night. Mapped on a large plane (with gentle relief). */
  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function aerialTex(o) {
    const S = o.res || 2048;
    const c = mkCanvas(S, S), g = c.getContext('2d');
    const R = W3.rng(o.seed || 7);
    const E = o.fire ? mkCanvas(S / 2, S / 2) : null, ge = E ? E.getContext('2d') : null;
    if (ge) {
      ge.fillStyle = '#000';
      ge.fillRect(0, 0, S / 2, S / 2);
    }
    const kind = o.kind || 'fields';
    const pal = {
      fields: { base: '#4a5436', f: ['#56603c', '#4a5634', '#6a6a44', '#5c5a3a', '#3e4a2e', '#747250', '#62683e'], wood: '#2a3222', road: '#8a8474', town: '#6a6258' },
      summer: { base: '#56603a', f: ['#6a7040', '#5a6a38', '#8a8250', '#7a7448', '#4a5a30', '#9a9058', '#6e7a42'], wood: '#2e3a24', road: '#9a9280', town: '#8a8070' },
      dutch: { base: '#4e6038', f: ['#5a7040', '#4e6636', '#62783e', '#6a7a48', '#48602e', '#58703a'], wood: '#2e3c26', road: '#8a8470', town: '#6a5048' },
      snow: { base: '#c8ccd0', f: ['#d0d4d8', '#c4c8cc', '#dadee2', '#bcc0c4', '#ccd0d4'], wood: '#3a4034', road: '#8a8c8a', town: '#7a7a78' },
      night: { base: '#0c0e10', f: ['#0e1012', '#101214', '#0c0e0e', '#121414'], wood: '#060808', road: '#1a1a1a', town: '#141414' },
      japan: { base: '#4a5238', f: ['#5a6a3e', '#4e5e36', '#6a7048', '#526238'], wood: '#2a3424', road: '#8a8474', town: '#5a5654' },
    }[o.pal || kind] || {};
    g.fillStyle = pal.base || '#4a5436';
    g.fillRect(0, 0, S, S);
    // field patchwork: rotated rectangles in blocks
    const nb = o.fieldsN || 900;
    for (let i = 0; i < nb; i++) {
      const x = R() * S, y = R() * S, w = S * (0.01 + R() * 0.035), h = S * (0.006 + R() * 0.025), a = (R() - 0.5) * 0.5 + (o.grid ? 0 : R() * 0.4);
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = pal.f[Math.floor(R() * pal.f.length)];
      g.globalAlpha = 0.85;
      g.fillRect(-w / 2, -h / 2, w, h);
      if (o.rows) {
        g.globalAlpha = 0.18;
        g.fillStyle = '#000';
        for (let k = -w / 2; k < w / 2; k += 3) g.fillRect(k, -h / 2, 1, h);
      }
      g.globalAlpha = 0.35;
      g.strokeStyle = pal.wood;
      g.lineWidth = 1.5;
      g.strokeRect(-w / 2, -h / 2, w, h);
      g.restore();
    }
    g.globalAlpha = 1;
    // woods
    for (let i = 0; i < (o.woods || 80); i++) {
      const x = R() * S, y = R() * S, r = S * (0.005 + R() * 0.03);
      g.fillStyle = pal.wood;
      g.globalAlpha = 0.85;
      g.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU, rr = r * (0.6 + R() * 0.6);
        k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8);
      }
      g.fill();
    }
    g.globalAlpha = 1;
    // roads
    g.strokeStyle = pal.road;
    for (let i = 0; i < (o.roads || 16); i++) {
      g.lineWidth = 1 + R() * 2;
      g.globalAlpha = 0.7;
      g.beginPath();
      let x = R() * S, y = R() * S, a = R() * TAU;
      g.moveTo(x, y);
      for (let k = 0; k < 40; k++) {
        a += (R() - 0.5) * 0.4;
        x += Math.cos(a) * S * 0.02;
        y += Math.sin(a) * S * 0.02;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    // rivers / canals: o.rivers [{pts:[[u,v]...] (0..1), w (px)}]
    for (const rv of o.rivers || []) {
      g.strokeStyle = rv.col || o.water || '#2a343a';
      g.lineWidth = rv.w || 10;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      rv.pts.forEach(([u, v], k) => (k ? g.lineTo(u * S, v * S) : g.moveTo(u * S, v * S)));
      g.stroke();
      if (rv.bank) {
        g.strokeStyle = rv.bank;
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    // canal grid (Holland)
    if (o.canals) {
      g.strokeStyle = o.water || '#3a4a4e';
      g.globalAlpha = 0.7;
      for (let i = 0; i < 60; i++) {
        g.lineWidth = 1 + R() * 1.5;
        const y = R() * S;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(S, y + (R() - 0.5) * 60);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    // towns: clusters of blocks
    for (const tw of o.towns || []) {
      const cx = tw.u * S, cy = tw.v * S, r = tw.r * S;
      for (let i = 0; i < (tw.n || 400); i++) {
        const a = R() * TAU, d = Math.pow(R(), 0.7) * r;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * (tw.sq || 1);
        const w = 2 + R() * 6, h = 2 + R() * 5;
        const v = 70 + R() * 60;
        g.fillStyle = tw.col ? tw.col : `rgb(${v},${v * 0.96},${v * 0.9})`;
        g.globalAlpha = 0.9;
        g.fillRect(x, y, w, h);
        if (ge && R() < (tw.burn || 0)) {
          const gr = ge.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, 3 + R() * 8);
          gr.addColorStop(0, 'rgba(255,200,120,1)');
          gr.addColorStop(0.4, 'rgba(255,90,20,0.8)');
          gr.addColorStop(1, 'rgba(120,20,0,0)');
          ge.fillStyle = gr;
          ge.fillRect(x / 2 - 12, y / 2 - 12, 24, 24);
        }
      }
      g.globalAlpha = 1;
    }
    if (o.paint) o.paint(g, S, R, ge);
    // soft large-scale variation
    for (let i = 0; i < 60; i++) {
      const x = R() * S, y = R() * S, r = S * (0.05 + R() * 0.15);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${R() < 0.5 ? '0,0,0' : '255,255,240'},${0.05 + R() * 0.06})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    let etex = null;
    if (E) {
      etex = new T.CanvasTexture(E);
      etex.colorSpace = T.SRGBColorSpace;
    }
    return { tex, etex };
  }
  /* o: size, y, center [x,z], relief fn, kind, fire, seed, ... (see aerialTex) */
  function aerialGround(world, o) {
    const { tex, etex } = aerialTex(o);
    const size = o.size || 30000;
    const seg = o.seg || 120;
    const geo = new T.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    if (o.relief) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, o.relief(p.getX(i) + (o.center ? o.center[0] : 0), p.getZ(i) + (o.center ? o.center[1] : 0)));
      geo.computeVertexNormals();
    }
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, emissiveMap: etex, emissive: etex ? new T.Color(o.fireCol || '#ff8040') : new T.Color('#000000'), emissiveIntensity: etex ? o.fireK || 2.5 : 0 });
    const m = new T.Mesh(geo, mat);
    m.position.set(o.center ? o.center[0] : 0, o.y || 0, o.center ? o.center[1] : 0);
    m.receiveShadow = !!o.shadows;
    world.scene.add(m);
    if (etex) world.on((t) => (mat.emissiveIntensity = (o.fireK || 2.5) * (0.85 + 0.15 * Math.sin(t * 3.1) * Math.sin(t * 1.7))));
    return m;
  }

  /* ================================================================== cloud layers seen from the air */
  const DECK_FS = `
    uniform float uTime, uCov, uScale, uSoft; uniform vec3 uLit, uDark, uSun, uGlow; uniform float uGlowK;
    varying vec3 vW;
    #include <fog_pars_fragment>
    ${NOISE}
    void main(){
      vec2 uv = vW.xz * uScale + vec2(uTime * 0.002, 0.0);
      float c = fbm5(uv);
      float a = smoothstep(1.0 - uCov, 1.0 - uCov + uSoft, c);
      vec2 sd = normalize(uSun.xz + 1e-4);
      float c2 = fbm5(uv + sd * 0.035);
      float lit = clamp(0.55 + (c - c2) * 6.0 + (a - 0.5) * 0.3, 0.0, 1.0);
      vec3 col = mix(uDark, uLit, lit);
      col += uGlow * uGlowK * (1.0 - lit * 0.5);
      gl_FragColor = vec4(col, a * 0.97);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const DECK_VS = `varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`;
  /* a sheet of cloud at height y (seen from above or below). o: cover, scale, lit, dark, sun, glow */
  function cloudDeck(world, o) {
    const U = Object.assign({ uTime: { value: 0 }, uCov: { value: o.cover == null ? 0.5 : o.cover }, uScale: { value: o.scale || 0.0009 }, uSoft: { value: o.soft || 0.22 }, uLit: { value: new T.Color(o.lit || '#d8dce0') }, uDark: { value: new T.Color(o.dark || '#6a727c') }, uSun: { value: new T.Vector3(...nrm(o.sun || [0.4, 0.5, -0.6])) }, uGlow: { value: new T.Color(o.glow || '#000000') }, uGlowK: { value: o.glowK || 0 } }, T.UniformsLib.fog);
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: DECK_VS, fragmentShader: DECK_FS, transparent: true, depthWrite: false, fog: true, side: T.DoubleSide });
    const m = new T.Mesh(new T.PlaneGeometry(o.size || 60000, o.size || 60000).rotateX(-Math.PI / 2), mat);
    m.position.set(o.x || 0, o.y, o.z || 0);
    m.renderOrder = o.order || 3;
    world.scene.add(m);
    world.on((t) => (U.uTime.value = t));
    return m;
  }
  /* cumulus: clusters of lit puffs. list [{x, y (base), z, r (radius), h}] */
  function cumulus(world, list, o = {}) {
    const per = o.per || 22;
    const sun = nrm(o.sun || [0.4, 0.6, -0.6]);
    const lit = new T.Color(o.lit || '#e8e8e4'), dark = new T.Color(o.dark || '#6a7078');
    W3.particles(world, {
      count: list.length * per,
      tex: 'puff',
      order: o.order || 6,
      fn: (i, t, out) => {
        const c = list[Math.floor(i / per)], j = i % per;
        const a = hh(i * 1.3) * TAU, u = hh(i * 2.7);
        const ring = Math.sqrt(u);
        const hgt = (c.h || c.r * 0.9) * (1 - ring * ring) * (0.4 + hh(i * 4.1) * 0.8);
        const ox = Math.cos(a) * ring * c.r, oz = Math.sin(a) * ring * c.r * 0.8;
        out.x = c.x + ox + t * (o.drift || 0);
        out.y = c.y + hgt;
        out.z = c.z + oz;
        const sz = c.r * (0.55 + hh(i * 5.9) * 0.5) * (1 - ring * 0.35);
        out.w = out.h = sz;
        // light: toward the sun and up is lit, the base is dark
        const nx = ox / c.r, ny = hgt / (c.h || c.r) * 1.2 - 0.3, nz = oz / c.r;
        const l = clamp(0.35 + 0.65 * (nx * sun[0] + ny * sun[1] + nz * sun[2]) + ny * 0.2);
        out.r = dark.r + (lit.r - dark.r) * l;
        out.g = dark.g + (lit.g - dark.g) * l;
        out.b = dark.b + (lit.b - dark.b) * l;
        out.a = (o.alpha || 0.85) * (0.7 + 0.3 * hh(i * 7.7));
        out.rot = hh(i * 8.1) * TAU;
      },
    });
  }

  /* ================================================================== camera */
  /* keys: [{t (0..1 of the shot), p:[x,y,z], l:[x,y,z], fov}], o: hand (sway), bob (on the swell),
     shake (with flashes), roll */
  function camKeys(world, keys, o = {}) {
    world.camFn = (t, c) => {
      const d = world.dur || 12;
      const u = clamp(t / d);
      let i = 0;
      while (i < keys.length - 2 && u > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
      const k = b.t > a.t ? (o.linear ? clamp((u - a.t) / (b.t - a.t)) : sstep(a.t, b.t, u)) : 0;
      const fl = world.flashAt ? world.flashAt(t) : 0;
      const hand = o.hand == null ? 1 : o.hand;
      let sx = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * hand, sy = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * hand;
      sx += (hh(Math.floor(t * 24)) - 0.5) * fl * (o.shake == null ? 0.6 : o.shake);
      sy += (hh(Math.floor(t * 24) + 7) - 0.5) * fl * (o.shake == null ? 0.4 : o.shake);
      let px = lerp(a.p[0], b.p[0], k), py = lerp(a.p[1], b.p[1], k), pz = lerp(a.p[2], b.p[2], k);
      if (o.bob && world.sea) py += seaH(world.sea, px, pz, t) * o.bob;
      if (o.follow) {
        const q = o.follow(t);
        px += q[0];
        py += q[1];
        pz += q[2];
      }
      c.position.set(px + sx, py + sy, pz);
      let lx = lerp(a.l[0], b.l[0], k), ly = lerp(a.l[1], b.l[1], k), lz = lerp(a.l[2], b.l[2], k);
      if (o.look) {
        const q = o.look(t);
        lx = q[0];
        ly = q[1];
        lz = q[2];
      }
      c.lookAt(lx, ly, lz);
      if (a.fov || b.fov) {
        c.fov = lerp(a.fov || 34, b.fov || a.fov || 34, k);
        c.updateProjectionMatrix();
      }
      const roll = (o.roll ? o.roll(t) : 0) + (o.bob && world.sea ? (seaH(world.sea, px + 3, pz, t) - seaH(world.sea, px - 3, pz, t)) * 0.03 * o.bob : 0);
      if (roll) c.rotateZ(roll);
    };
  }

  /* ================================================================== sea looks */
  function seaLook(name, over) {
    const L = {
      day: { sky: { zen: '#3a4e64', mid: '#62748a', hor: '#8e98a2', sunCol: '#fff0d8', sunAmt: 0.9, cloud: 0.45, cloudLit: '#c8ccd0', cloudDark: '#6a727c', cirrus: 0.3, disc: 0 }, sun: [0.45, 0.55, -0.7], key: 2.6, keyCol: '#fff4e4', hemiS: '#9aa6b4', hemiG: '#2a3034', hemi: 1.1, fog: '#98a2aa', fogD: 0.00016, deep: '#0c1a22', sss: '#1c3a3e', foam: '#b8c0c4', glitter: 1, sheen: 1, grade: 'day' },
      tropic: { sky: { zen: '#355476', mid: '#6a8298', hor: '#b0b8b6', sunCol: '#fff0d0', sunAmt: 1, cloud: 0.42, cloudLit: '#e0e0da', cloudDark: '#7a8086', cirrus: 0.2 }, sun: [0.3, 0.75, -0.55], key: 3.0, keyCol: '#fff4e0', hemiS: '#9ab0c0', hemiG: '#2a3432', hemi: 1.15, fog: '#a8b0b0', fogD: 0.00014, deep: '#0a2230', sss: '#1c4a4a', foam: '#c8d0d0', glitter: 1, sheen: 1, grade: 'day' },
      overcast: { sky: { zen: '#465058', mid: '#66707a', hor: '#8a9298', sunCol: '#e0e4e8', sunAmt: 0.25, cloud: 0.88, cloudLit: '#8a929a', cloudDark: '#4a525a', cloudSharp: 0.45 }, sun: [0.3, 0.6, -0.6], key: 1.2, keyCol: '#dfe4ea', hemiS: '#8a949e', hemiG: '#2a2e32', hemi: 1.4, fog: '#7a828a', fogD: 0.00032, deep: '#0c161c', sss: '#18282c', foam: '#9aa2a8', glitter: 0.15, sheen: 0.5, grade: 'cold' },
      dawn: { sky: { zen: '#1c2638', mid: '#584e5c', hor: '#d08a5e', sunCol: '#ffb880', sunAmt: 1.3, cloud: 0.5, cloudLit: '#c89880', cloudDark: '#3e3440', cirrus: 0.4, disc: 1 }, sun: [0.55, 0.06, -1], key: 2.2, keyCol: '#ffb880', hemiS: '#6a6878', hemiG: '#2a2224', hemi: 1.0, fog: '#7a6460', fogD: 0.00022, deep: '#0a1016', sss: '#2a2a2a', foam: '#b8a8a0', glitter: 1.2, sheen: 1.3, grade: 'dawn' },
      dusk: { sky: { zen: '#141a2a', mid: '#4a3c48', hor: '#c46a3a', sunCol: '#ff9a58', sunAmt: 1.3, cloud: 0.55, cloudLit: '#b07058', cloudDark: '#2e2430', cirrus: 0.3, disc: 1 }, sun: [-0.6, 0.05, -1], key: 1.8, keyCol: '#ff9a60', hemiS: '#5a5068', hemiG: '#201a1a', hemi: 0.9, fog: '#5a4440', fogD: 0.00024, deep: '#080c12', sss: '#221c1a', foam: '#a0908a', glitter: 1.2, sheen: 1.3, grade: 'dusk' },
      night: { sky: { zen: '#0c1422', mid: '#1c2a40', hor: '#3e5068', sunCol: '#aabcdc', sunAmt: 0.5, moon: 1, stars: 0.8, cloud: 0.45, cloudLit: '#4e5e78', cloudDark: '#141c2a', cloudSharp: 0.35 }, sun: [-0.35, 0.28, -1], key: 0.7, keyCol: '#9ab0d8', hemiS: '#3a4c6c', hemiG: '#0c1016', hemi: 0.75, fog: '#24324a', fogD: 0.00024, deep: '#03080e', sss: '#081820', foam: '#5a6a80', glitter: 1.4, sheen: 1.6, night: 1, grade: 'night' },
      darknight: { sky: { zen: '#080c14', mid: '#121a28', hor: '#26324a', sunCol: '#8a9ab8', sunAmt: 0.3, moon: 0, stars: 0.6, cloud: 0.7, cloudLit: '#2a3448', cloudDark: '#0c1018', cloudSharp: 0.4 }, sun: [-0.3, 0.3, -1], key: 0.4, keyCol: '#8a9cc0', hemiS: '#2a364e', hemiG: '#080a0e', hemi: 0.7, fog: '#18202e', fogD: 0.0003, deep: '#020508', sss: '#06101a', foam: '#4a5668', glitter: 0.6, sheen: 0.8, night: 1, grade: 'night' },
      nightstorm: { sky: { zen: '#0a0e14', mid: '#161e28', hor: '#2c3644', sunCol: '#7a8aa6', sunAmt: 0.25, moon: 0, stars: 0, cloud: 0.95, cloudLit: '#2a3240', cloudDark: '#0c1016', cloudSharp: 0.5 }, sun: [-0.3, 0.35, -1], key: 0.45, keyCol: '#8a9cc0', hemiS: '#2e3a4e', hemiG: '#080a0e', hemi: 0.8, fog: '#1c242e', fogD: 0.0005, deep: '#020508', sss: '#081216', foam: '#5a6674', glitter: 0.3, sheen: 0.5, night: 1, grade: 'storm' },
      storm: { sky: { zen: '#2a323c', mid: '#46505a', hor: '#68727a', sunCol: '#c8d0d8', sunAmt: 0.25, cloud: 0.95, cloudLit: '#5e6870', cloudDark: '#262c34', cloudSharp: 0.5 }, sun: [0.3, 0.5, -0.6], key: 1.0, keyCol: '#d0d8e0', hemiS: '#7a848e', hemiG: '#1e2226', hemi: 1.3, fog: '#5a646c', fogD: 0.0006, deep: '#08121a', sss: '#18282c', foam: '#a8b0b4', glitter: 0.1, sheen: 0.4, grade: 'storm' },
      fog: { sky: { zen: '#6a7076', mid: '#868c90', hor: '#9aa0a2', sunCol: '#f0e8d8', sunAmt: 0.35, cloud: 0.9, cloudLit: '#9aa0a4', cloudDark: '#6a7074', cloudSharp: 0.6 }, sun: [0.4, 0.4, -0.8], key: 1.0, keyCol: '#e8e8e4', hemiS: '#9aa2a8', hemiG: '#3a3e40', hemi: 1.5, fog: '#8e9496', fogD: 0.0011, deep: '#16222a', sss: '#223236', foam: '#aab0b2', glitter: 0.2, sheen: 0.6, grade: 'fog' },
    }[name] || {};
    const o = JSON.parse(JSON.stringify(L));
    if (over) for (const k of Object.keys(over)) o[k] = over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && o[k] ? Object.assign(o[k], over[k]) : over[k];
    return o;
  }
  /* a world with sky, fog, lights and (optionally) the sea for a look */
  function baseWorld(C, look, o = {}) {
    T = W3.T();
    const world = new W3.World({ fov: o.fov || 32, fog: look.fog, fogDensity: look.fogD, skyLight: look.hemiS, groundLight: look.hemiG, hemi: look.hemi });
    world.camera.near = o.near || 0.5;
    world.camera.far = o.far || 30000;
    world.dur = C.dur;
    const sd = look.sun;
    sky(world, Object.assign({ sunDir: sd, moonDir: sd, seed: C.seed % 97, fogCol: look.fog, fogAmt: look.skyFog == null ? 0.75 : look.skyFog, fogH: look.skyFogH || 0.05 }, look.sky));
    world.keyL = lights(world, { dir: sd, col: look.keyCol, key: look.key, sky: look.hemiS, ground: look.hemiG, hemi: look.hemi, shadows: !!o.shadows, extent: o.extent || 200, tx: o.tx || 0, tz: o.tz || 0, map: o.map || 1024, rim: look.rim, rimCol: look.rimCol, rimDir: look.rimDir });
    const fc = new T.Color(look.foam || '#a0a8ac');
    world.foamCol = look.foam;
    world.foamRGB = [fc.r * 1.1, fc.g * 1.1, fc.b * 1.1];
    if (o.sea !== false) ocean(world, Object.assign({ sunDir: look.oceanSun || sd, sunCol: look.oceanSunCol || look.sky.sunCol, deep: look.deep, sss: look.sss, foamCol: look.foam, glitter: look.glitter, sheen: look.sheen, zen: look.sky.zen, mid: look.sky.mid, hor: look.sky.hor }, o.ocean || {}));
    return world;
  }
  /* lightning in a storm: brief sheet flashes that light the clouds and the sea */
  function lightning(world, o = {}) {
    const times = [];
    const R = W3.rng(o.seed || 17);
    for (let t = 0.8 + R() * 2; t < (o.dur || 20); t += 2.5 + R() * 4) times.push([t, R()]);
    const k = (t) => {
      let f = 0;
      for (const [t0, r] of times) {
        const a = t - t0;
        if (a >= 0 && a < 0.5) f = Math.max(f, (a < 0.06 ? 1 : a < 0.12 ? 0.3 : a < 0.18 ? 0.8 : Math.max(0, 1 - a / 0.5) * 0.4) * (0.6 + r * 0.4));
      }
      return f;
    };
    const L = new T.DirectionalLight(o.col || '#c8d4ff', 0);
    const d = o.dir || [0.3, 0.8, -0.5];
    L.position.set(d[0] * 500, d[1] * 500, d[2] * 500);
    world.scene.add(L);
    const U = world.sky;
    const base = U ? U.uCloudLit.value.clone() : null;
    const baseZ = U ? U.uZen.value.clone() : null, baseM = U ? U.uMid.value.clone() : null, baseH = U ? U.uHor.value.clone() : null;
    world.on((t) => {
      const f = k(t);
      L.intensity = f * (o.power || 3);
      if (U) {
        const c = new T.Color(o.col || '#c8d4ff');
        U.uCloudLit.value.copy(base).lerp(c, f * 0.7);
        U.uZen.value.copy(baseZ).lerp(c, f * 0.25);
        U.uMid.value.copy(baseM).lerp(c, f * 0.3);
        U.uHor.value.copy(baseH).lerp(c, f * 0.2);
      }
    });
    addFlash(world, (t) => k(t) * 0.5);
  }
  /* gunfire: [{t, at() -> [x,y,z], dir [x,y,z], size}] — a flash thrown forward, a ball of cordite smoke */
  function gunfire(world, list, o = {}) {
    W3.particles(world, {
      count: list.length * 4,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[i >> 2], j = i & 3;
        const age = t - f.t;
        if (age < 0 || age > 0.45) return;
        const p = f.at(f.t);
        const k = 1 - age / 0.45;
        const sz = f.size || 20;
        const d = f.dir || [1, 0, 0];
        const fw = j * sz * 0.45;
        out.x = p[0] + d[0] * fw;
        out.y = p[1] + d[1] * fw + j * sz * 0.05;
        out.z = p[2] + d[2] * fw;
        out.w = out.h = sz * (j === 0 ? 2.2 : 1.4 - j * 0.2) * (0.5 + k);
        out.r = 3.2 * k * k;
        out.g = 2.0 * k * k;
        out.b = 0.8 * k * k * k;
        out.a = 1;
      },
    });
    smoke(world, list.map((f) => ({ at: () => { const p = f.at(f.t); const d = f.dir || [1, 0, 0]; const s = f.size || 20; return [p[0] + d[0] * s * 0.8, p[1], p[2] + d[2] * s * 0.8]; }, size: (f.size || 20) * 1.1, rise: (f.size || 20) * 1.5, life: 7, dark: o.smokeDark || 0.22, lit: 0.3, alpha: 0.6, t0: f.t, grow: 2.4, spread: 1.4 })), { per: 5, wind: o.wind || [3, -1], sunDir: o.sunDir, amb: o.amb, sunCol: o.sunCol });
    let cur = null;
    pointLight(world, {
      at: (t) => {
        cur = null;
        let bk = 0;
        for (const f of list) {
          const a = t - f.t;
          if (a >= 0 && a < 0.3 && 1 - a / 0.3 > bk) {
            bk = 1 - a / 0.3;
            cur = f;
          }
        }
        return cur ? cur.at(cur.t) : [0, -500, 0];
      },
      col: '#ffb870',
      power: o.power || 4e6,
      k: (t) => (cur ? Math.pow(Math.max(0, 1 - (t - cur.t) / 0.3), 2) * ((cur.size || 20) / 20) : 0),
      water: 2,
    });
    addFlash(world, (t) => {
      let f = 0;
      for (const g of list) {
        const a = t - g.t;
        if (a >= 0 && a < 0.2) f = Math.max(f, (1 - a / 0.2) * (g.flash == null ? o.flash == null ? 0.5 : o.flash : g.flash));
      }
      return f;
    });
  }
  /* torpedo tracks: a foaming line racing across the water. [{t0, from [x,z], to [x,z], speed}] */
  function torpedoTracks(world, list) {
    ribbon(world, list.length, {
      seg: 24,
      col: world.foamCol || '#b8c0c4',
      col2: '#6a7278',
      noise: 0.7,
      order: 3,
      fn: (i, s, t, out) => {
        const q = list[i];
        const len = Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]);
        const sp = q.speed || 22;
        const run = clamp((t - q.t0) * sp / len);
        const back = clamp((t - q.t0) * sp / len - (q.trail || 160) / len);
        const u = run - (run - back) * s;
        out.x = q.from[0] + (q.to[0] - q.from[0]) * u;
        out.z = q.from[1] + (q.to[1] - q.from[1]) * u;
        out.y = seaH(world.sea, out.x, out.z, t) + 0.25;
        out.w = 2.5 + s * 4;
        out.a = t < q.t0 || run >= 1 ? 0 : 0.85 * (1 - s * 0.8) * (q.glow ? 1 : 1);
        out.l = 1 - s * 0.5;
        if (q.flat) {
          // lay the ribbon flat: the ribbon is camera facing, so keep it thin
          out.w *= 0.7;
        }
      },
    });
  }

  /* ================================================================== land for the sea scenes */
  /* terrain from a height function with coast colouring: wet sand, grass or scrub, rock on the
     steep faces, snow above a line. o: h(x,z), size, seg, center, sand, veg, rock, snow, snowLine,
     vegLine, dry */
  function land(world, o) {
    if (NF.__ssdbg && NF.__ssdbg.land) return null;
    const size = o.size || 6000, seg = o.seg || 160;
    const cx = o.center ? o.center[0] : 0, cz = o.center ? o.center[1] : 0;
    const geo = new T.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, o.h(p.getX(i) + cx, p.getZ(i) + cz));
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    const C = (c) => new T.Color(c);
    const sand = C(o.sand || '#6a5e4a'), veg = C(o.veg || '#3a4230'), veg2 = C(o.veg2 || o.veg || '#2e3628'), rock = C(o.rock || '#4a4640'), snow = C(o.snow || '#b8bec4'), wet = C(o.wet || '#2e2a24');
    const tmp = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = p.getY(i);
      const slope = 1 - n.getY(i);
      const nz = W3.fbm(x * 0.004, z * 0.004, 3), nz2 = W3.fbm(x * 0.03 + 5, z * 0.03, 2);
      if (y < 0.4) tmp.copy(wet);
      else if (y < (o.beach || 2.5)) tmp.copy(sand).lerp(wet, clamp(1 - (y - 0.4) / 1.2) * 0.6);
      else {
        tmp.copy(veg).lerp(veg2, nz);
        tmp.lerp(sand, clamp(1 - (y - (o.beach || 2.5)) / 4) * 0.7);
        tmp.lerp(rock, clamp((slope - 0.25) * 2.5 + (y > (o.vegLine || 1e5) ? 1 : 0)));
      }
      if (o.snowLine != null) {
        const sl = o.snowLine + (nz - 0.5) * 60;
        const s = clamp((y - sl) / 25) * clamp(1.2 - slope * 1.6);
        tmp.lerp(snow, s);
      }
      const v = 0.85 + nz2 * 0.3;
      col[i * 3] = tmp.r * v;
      col[i * 3 + 1] = tmp.g * v;
      col[i * 3 + 2] = tmp.b * v;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const bt = W3.tex('ground').clone();
    bt.needsUpdate = true;
    bt.repeat.set(size / 30, size / 30);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: bt, bumpScale: 1.2 });
    const m = new T.Mesh(geo, mat);
    m.position.set(cx, 0, cz);
    m.receiveShadow = true;
    world.scene.add(m);
    return m;
  }
  /* a mountain range rising away from an edge: side 'far' (−z), 'left' (−x) or 'right' (+x) */
  function range(world, o) {
    const m = W3.mountains(world, Object.assign({ seed: 3, height: 600, rise: 700, haze: world.scene.fog ? '#' + world.scene.fog.color.getHexString() : '#6a7480' }, o));
    if (o.side === 'right') {
      m.rotation.y = -Math.PI / 2;
    } else if (o.side === 'left') {
      m.rotation.y = Math.PI / 2;
    }
    if (o.at) m.position.set(o.at[0], o.at[1] || 0, o.at[2] || 0);
    return m;
  }
  /* blocks of buildings with window grids (lit at night): [{x, z, w, d, h, r}] */
  function blocks(world, list, o = {}) {
    const m = new T.MeshStandardMaterial({ color: o.col || '#4a4640', roughness: 0.95 });
    const U = { uLit: { value: o.lit || 0 }, uWin: { value: new T.Color(o.win || '#ffb060') }, uFire: { value: o.fireWin || 0 }, uTime: { value: 0 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWp = (modelMatrix * wq).xyz;
        vec3 nq = objectNormal;
        #ifdef USE_INSTANCING
          nq = mat3(instanceMatrix) * nq;
        #endif
        vWn = normalize(mat3(modelMatrix) * nq);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uLit, uFire, uTime; uniform vec3 uWin;\nfloat bh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float vert = 1.0 - abs(vWn.y);
          vec2 f = abs(vWn.x) > abs(vWn.z) ? vec2(vWp.z, vWp.y) : vec2(vWp.x, vWp.y);
          vec2 cell = floor(f / vec2(3.2, 3.1));
          vec2 fr = fract(f / vec2(3.2, 3.1));
          float win = step(0.32, fr.x) * step(fr.x, 0.7) * step(0.3, fr.y) * step(fr.y, 0.8) * step(1.5, vWp.y) * vert;
          float r = bh(vec3(cell, floor(vWp.x * 0.02) + floor(vWp.z * 0.021)));
          float lit = step(1.0 - uLit, r);
          float fire = step(1.0 - uFire, fract(r * 7.13));
          float fl = 0.75 + 0.25 * sin(uTime * (5.0 + r * 9.0) + r * 40.0);
          diffuseColor.rgb *= mix(1.0, 0.3, win);
          totalEmissiveRadiance += uWin * win * lit * (0.8 + 0.4 * r) + vec3(1.0, 0.35, 0.08) * win * fire * fl * 2.0;
        }`);
    };
    world.on((t) => (U.uTime.value = t));
    const box = new T.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const im = new T.InstancedMesh(box, m, list.length);
    const roofG = new T.CylinderGeometry(0.5, 0.5, 1, 3, 1);
    roofG.rotateZ(Math.PI / 2);
    roofG.rotateY(Math.PI / 2);
    roofG.translate(0, 0.25, 0);
    const rm = o.roofs ? new T.InstancedMesh(roofG, new T.MeshStandardMaterial({ color: o.roofCol || '#3a2e2a', roughness: 0.9 }), list.length) : null;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    list.forEach((b, i) => {
      q.setFromAxisAngle(up, b.r || 0);
      m4.compose(new T.Vector3(b.x, b.y || 0, b.z), q, new T.Vector3(b.w, b.h, b.d));
      im.setMatrixAt(i, m4);
      if (rm) {
        m4.compose(new T.Vector3(b.x, (b.y || 0) + b.h, b.z), q, new T.Vector3(b.w * 1.02, b.rh || Math.min(b.w, b.d) * 0.45, b.d * 1.04));
        rm.setMatrixAt(i, m4);
      }
    });
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
    if (rm) {
      rm.castShadow = rm.receiveShadow = true;
      world.scene.add(rm);
    }
    return { im, rm, U };
  }
  /* distant lights (towns on a shore, a coast): [{x, y, z}] with glow */
  function lightsAt(world, list, o = {}) {
    const c = new T.Color(o.col || '#ffc080');
    W3.particles(world, {
      count: list.length,
      tex: 'glow',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const q = list[i];
        out.x = q.x;
        out.y = q.y;
        out.z = q.z;
        const tw = 0.85 + 0.15 * Math.sin(t * (2 + hh(i) * 3) + i);
        out.w = out.h = (q.s || o.size || 6) * (0.7 + hh(i * 3.1) * 0.6);
        const k = (o.k || 1) * tw * (q.k || 1);
        out.r = c.r * k;
        out.g = c.g * k;
        out.b = c.b * k;
        out.a = 1;
      },
    });
  }

  /* ================================================================== sea scenes: accumulate, then build the effects once */
  function seaCtx(C, lookName, over, wo) {
    const look = seaLook(lookName, over);
    const world = baseWorld(C, look, wo || {});
    const ctx = { C, world, look, R: W3.rng(C.seed || 1), dur: C.dur, night: !!look.night, fires: [], smokes: [], plumes: [], booms: [], cols: [], guns: [], flares: [], trs: [], torps: [], beams: [], F: [] };
    return ctx;
  }
  function ships(ctx, list) {
    const recs = fleet(ctx.world, list, { night: ctx.night });
    ctx.F.push(...recs);
    return recs;
  }
  /* a fire on a ship at (fraction of length from the middle, height above the waterline, side) */
  function fireOn(ctx, rec, u, y, z, size, t0, o = {}) {
    const at = onShip(rec, u * (rec.m.userData.L || 100), y, z || 0);
    const k = t0 == null ? 1 : (t) => sstep(t0, t0 + (o.grow || 2), t) * (o.out ? 1 - sstep(o.out, o.out + 2, t) : 1);
    ctx.fires.push({ at, size, k, light: o.light == null ? size > 5 : o.light, water: 0.8 });
    const rise = o.rise || size * 30;
    if (o.smoke !== false) {
      ctx.smokes.push({ at, size: size * (o.smokeSize || 1.6), rise: Math.min(rise, size * 8), life: 6, dark: o.dark == null ? 0.05 : o.dark, lit: ctx.night ? 1.0 : 0.6, alpha: o.alpha || 0.8, k, wind: o.wind });
      if (o.plume !== false) ctx.plumes.push({ at, h: rise, w0: size * 2.6, w1: size * (o.spread || 9) + rise * 0.22, bend: o.bend || [rise * 0.35, -rise * 0.1], k, fire: true, alpha: o.alpha || 0.95, pow: 0.55 });
    }
  }
  function smokeAt(ctx, s) {
    ctx.smokes.push(s);
  }
  /* salvos: a ship fires at a target (fn(t) → [x,y,z] or a record); splashes land near it */
  function salvos(ctx, rec, o) {
    const tg = o.target;
    const tp = typeof tg === 'function' ? tg : tg && tg.m ? (t) => [tg.m.position.x, 0, tg.m.position.z] : () => tg;
    const trs = rec.m.userData.turrets || [];
    const v = new T.Vector3();
    // aim the turrets
    ctx.world.on((t) => {
      const p = tp(t);
      for (const tr of trs) {
        v.set(p[0], p[1] || 0, p[2]);
        rec.m.worldToLocal(v);
        tr.rotation.y = Math.atan2(-(v.z - tr.position.z), v.x - tr.position.x);
      }
    });
    const list = [];
    for (let t = o.t0 || 0.5; t < ctx.dur + 2; t += o.every || 4) {
      const use = trs.length ? trs : [null];
      use.forEach((tr, k) => {
        if (o.alt && k % 2 !== Math.round(t / (o.every || 4)) % 2) return;
        const tt = t + k * (o.ripple || 0.08);
        list.push({
          t: tt,
          at: () => {
            v.set(tr ? tr.position.x : 0, (tr ? tr.position.y : 8) + 3.5, tr ? tr.position.z : 0);
            rec.m.localToWorld(v);
            const p = tp(tt);
            const dx = p[0] - v.x, dz = p[2] - v.z, l = Math.hypot(dx, dz) || 1;
            const len = o.len || 22;
            return [v.x + (dx / l) * len, v.y + 2, v.z + (dz / l) * len];
          },
          dir: (() => {
            return null;
          })(),
          size: o.size || 26,
        });
      });
      if (o.splash !== false && tg) {
        const n = o.nSplash || 3;
        for (let k = 0; k < n; k++) {
          const ta = t + (o.flight || 6) + k * 0.25;
          const p = tp(ta);
          ctx.cols.push({ t: ta, x: p[0] + (hh(t * 3.1 + k) - 0.5) * (o.spread || 120), z: p[2] + (hh(t * 5.7 + k) - 0.5) * (o.spreadZ || o.spread || 120) * 0.6, size: o.splashSize || 14, h: o.splashH || 70 });
        }
      }
    }
    // direction for the flash streak
    for (const g of list) {
      g.dir = [1, 0, 0];
      const at0 = g.at;
      g.at = (t) => {
        const q = at0(t);
        const p = tp(g.t);
        const dx = p[0] - q[0], dz = p[2] - q[2], l = Math.hypot(dx, dz) || 1;
        g.dir = [dx / l, 0.05, dz / l];
        return q;
      };
    }
    ctx.guns.push(...list);
  }
  /* flashes of guns beyond the horizon: [{x, y, z}] firing every ~every s */
  function farGuns(ctx, pts, o = {}) {
    for (let t = o.t0 || 0.3; t < ctx.dur + 1; t += o.every || 3) {
      pts.forEach((p, k) => {
        const tt = t + k * 0.13 + hh(t + k) * 0.4;
        ctx.guns.push({ t: tt, at: typeof p === 'function' ? () => p(tt) : () => p, dir: o.dir || [1, 0, 0], size: o.size || 40, flash: o.flash == null ? 0.35 : o.flash });
      });
    }
  }
  const DBG = () => NF.__ssdbg || {};
  function finish(ctx, o = {}) {
    const w = ctx.world, L = ctx.look;
    const D = DBG();
    for (const k of ['fires', 'smokes', 'guns', 'booms', 'cols', 'flares', 'trs', 'torps', 'beams']) if (D[k]) ctx[k] = [];
    const sunCol = L.keyCol, amb = L.hemiS;
    if (ctx.fires.length) fire(w, ctx.fires, { lights: o.fireLights == null ? 3 : o.fireLights });
    if (ctx.smokes.length) smoke(w, ctx.smokes, { per: o.smokePer || 20, sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, sunK: ctx.night ? 0.25 : 0.9, wind: o.wind });
    if (ctx.plumes.length) {
      const pc = o.plumeCol || (ctx.night ? { dark: '#040405', lit: '#1a1818', amb: '#101418' } : { dark: '#0e0d0c', lit: L.plumeLit || '#6a645c', amb: '#202428' });
      const fireP = ctx.plumes.filter((q) => q.fire), plainP = ctx.plumes.filter((q) => !q.fire);
      if (fireP.length) plume(w, fireP, Object.assign({ fire: ctx.night ? '#e0501a' : '#5a2410' }, pc));
      if (plainP.length) plume(w, plainP, pc);
    }
    if (ctx.guns.length) gunfire(w, ctx.guns, { sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, flash: o.gunFlash });
    if (ctx.booms.length) blasts(w, ctx.booms, { night: ctx.night, sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, power: o.boomPower });
    if (ctx.cols.length) columns(w, ctx.cols, { col: o.colCol || (ctx.night ? '#6a7688' : '#c4c8c8'), shade: ctx.night ? 0.45 : 0.6 });
    if (ctx.flares.length) flares(w, ctx.flares, { power: o.flarePower || 3e5, lights: o.flareLights == null ? 2 : o.flareLights, water: o.flareWater });
    if (ctx.trs.length) tracers(w, ctx.trs);
    if (ctx.torps.length) torpedoTracks(w, ctx.torps);
    if (ctx.beams.length) beams(w, ctx.beams, o.beamO || { amt: 0.08, len: 2600 });
    return w;
  }

  /* ---------------------------------------------------------------- people at sea */
  const COATS = ['#2a2a2e', '#34302a', '#26282c', '#3a3630', '#2e3238', '#403a32'];
  function civV(n, o = {}) {
    const V = [];
    for (let i = 0; i < n; i++) {
      const w = i % 3 === 1;
      const coat = (o.coats || COATS)[i % (o.coats || COATS).length];
      V.push({ army: o.army || 'civ', pal: Object.assign({ tunic: coat, trousers: coat, boots: '#101010', skin: '#b89078', hair: '#2a2018', dress: w && !o.army }, o.pal || {}), pose: o.pose || 'stand', t: 0.3 + i * 0.07, hat: o.hat === undefined ? (w ? 'headscarf' : i % 2 ? 'flatcap' : undefined) : o.hat, hatCol: '#2a2622', rifle: o.rifle });
    }
    return V;
  }
  /* a crowd standing on a ship or boat (positions in its own frame) */
  function deckCrowd(ctx, rec, pts, o = {}) {
    if (!W3.peopleReady || !W3.peopleReady()) return null;
    const V = o.V || civV(6, o);
    const meshes = W3.crowd(ctx.world, V, pts.map((p, i) => ({ x: p[0], y: p[1], z: p[2], heading: p[3] == null ? hh(i * 3.1) * TAU : p[3], v: i % V.length, s: o.s || 1 })), { shadows: false }) || [];
    for (const m of meshes) {
      ctx.world.scene.remove(m);
      rec.m.add(m);
    }
    return meshes;
  }
  function crowdOnLand(ctx, V, pts, o = {}) {
    if (!W3.peopleReady || !W3.peopleReady()) return null;
    return W3.crowd(ctx.world, V, pts.map((p, i) => ({ x: p[0], y: p[1] || 0, z: p[2], heading: p[3] == null ? hh(i * 3.1) * TAU : p[3], v: i % V.length, s: o.s || 1 })), { shadows: !!o.shadows });
  }
  /* people walking or wading along lines: [{x, z, heading, speed, fn}] */
  function walkers(ctx, V, list, o = {}) {
    if (!W3.peopleReady || !W3.peopleReady()) return null;
    return W3.walkers(ctx.world, V, list, { shadows: !!o.shadows });
  }

  /* ================================================================== the kits */
  const TABLE = {};
  function entry(kit, prev) {
    return function (scene, film) {
      if (!use3D()) return prev(scene, film);
      const idx = film && film.scenes ? film.scenes.indexOf(scene) : -1;
      const id = ((film && film.id) || '?') + '#' + idx;
      let E = TABLE[id];
      if (!E || (E.kit && E.kit !== kit)) E = GENERIC[kit] ? GENERIC[kit](scene, film) : null;
      if (!E) return prev(scene, film);
      const minDur = E.minDur || 7;
      const dur = sceneDur(scene, minDur);
      const C = { id, film, scene, p: scene.params || {}, dur, seed: NF.seedOf(id), E };
      let fb = null;
      const fallback = () => fb || (fb = prev(scene, film));
      const shot = mkShot('ss|' + kit + '|' + id, () => E.make(C), { minDur, grade: gradeOf(E.grade || 'day', E.gradeO), overlay: E.overlay, flashK: E.flashK, flashMax: E.flashMax });
      let failed = false;
      return {
        minDur,
        grade: shot.grade,
        cam: (t, info) => (failed ? fallback().cam(t, info) : {}),
        post: (t, info) => {
          if (failed) return fallback().post ? fallback().post(t, info) : {};
          const p = shot.post(t, info) || {};
          if (E.dip) {
            // a cut inside the shot: dip to black around each time in E.dip (fractions)
            for (const f of E.dip) {
              const tc = f * dur;
              const k = 1 - sstep(0, 0.35, Math.abs(t - tc));
              p.fade = Math.max(p.fade || 0, k);
            }
          }
          return p;
        },
        draw: (S, t, info) => {
          if (failed) return fallback().draw(S, t, info);
          try {
            shot.draw(S, t, info);
          } catch (e) {
            console.error('skysea3d: ' + id + ' failed', e);
            failed = true;
            fallback().draw(S, t, info);
          }
        },
      };
    };
  }
  const GENERIC = {};

  K.air = entry('air', prevAir);
  K.naval = entry('naval', prevNaval);
  K.city = entry('city', prevCity);
  NF.SKYSEA = { TABLE, GENERIC, sky, ocean, fleet, fly, seaLook, baseWorld };

  /* ================================================================== NAVAL scenes */
  const NAV = (id, E) => (TABLE[id] = Object.assign({ kit: 'naval' }, E));
  /* a periscope slipping away with its feather of spray */
  function periscopeProp(ctx, path, o = {}) {
    const g = new T.Group();
    const M = new T.MeshStandardMaterial({ color: '#2a2e30', roughness: 0.6, metalness: 0.4 });
    g.add(new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 5, 10).translate(0, 2.5, 0), M));
    g.add(new T.Mesh(new T.BoxGeometry(0.36, 0.3, 0.26).translate(0.05, 5, 0), M));
    ctx.world.scene.add(g);
    ctx.world.on((t) => {
      const q = path(t);
      g.position.set(q.x, q.y, q.z);
      g.rotation.y = q.hd;
    });
    wake(ctx.world, (t) => {
      const q = path(t);
      return { x: q.x, z: q.z, hd: q.hd, speed: 3, on: clamp((q.y + 3) / 3) };
    }, { len: 18, w0: 0.6, w1: 5, off: 0.3, strength: 0.9 });
    return g;
  }
  NAV('1945-01#5', {
    grade: 'night',
    gradeO: { exposure: 1.3, lift: [0.022, 0.028, 0.045] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'nightstorm', { sky: { hor: '#3a4656', mid: '#1e2836', cloudLit: '#3e4a5e' }, fog: '#26303c', fogD: 0.0004, key: 0.55 }, { fov: 30, ocean: { amp: 1.0, len: 1.3, caps: 0.25, foam: 0.55 } });
      const w = ctx.world;
      const [lin] = ships(ctx, [{ type: 'liner', x: -30, z: -260, hd: 0.32, speed: 0.3, list: 0.2, lit: 1, wake: false, sink: { t0: 0, dur: d * 1.6, roll: 0.28, bow: -0.05, depth: 5, ease: 'lin' }, o: { sup: '#6e706e', color: '#4a4c4e' } }]);
      w.on((t) => lin.m.userData.setLit((0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 3.1)) * (1 - 0.7 * sstep(d * 0.45, d * 0.8, t))));
      // deck lights and a searchlight from the bridge
      ctx.fires.push({ at: onShip(lin, 50, 26, 0), size: 1.4, k: 1, light: 30000, col: '#fff0d0', water: 0.6 });
      // distress rockets and flares hanging over her
      for (let k = 0; k < 4; k++) ctx.flares.push({ t0: -8 + k * (d / 3), x: -60 + (k % 2 ? 120 : -90), y0: 300 + (k % 3) * 40, z: -380 + (k % 2) * 40, fall: 3.5, life: 30, size: 0.9 });
      // people crowding the listing boat deck
      deckCrowd(ctx, lin, Array.from({ length: 60 }, (_, i) => [-40 + (i % 20) * 4.2, 21.8, (i < 20 ? 1 : i < 40 ? -1 : 0.3) * 10 + (hh(i) - 0.5) * 2]), { s: 1 });
      periscopeProp(ctx, (t) => ({ x: 44 + t * 1.2, y: 1.2 - 3.5 * sstep(d * 0.45, d * 0.9, t), z: -60, hd: 0.2 }));
      snow(w, { count: 3400, box: 80, wind: 3.5 });
      camKeys(w, [{ t: 0, p: [70, 3.2, 40], l: [-40, 16, -260], fov: 34 }, { t: 1, p: [58, 3.0, 26], l: [-45, 14, -260], fov: 31 }], { bob: 0.5 });
      return finish(ctx, { flarePower: 1.6e5, flareWater: 0.5 });
    },
  });
  NAV('1942-08#2', {
    grade: 'night',
    gradeO: { exposure: 1.28 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'nightstorm', { sky: { hor: '#303c4c', cloud: 0.85, cloudLit: '#3a4658' }, fogD: 0.00028, key: 0.5 }, { fov: 30, ocean: { amp: 0.65, len: 1.1, foam: 0.4 } });
      const w = ctx.world;
      land(w, { h: (x, z) => 480 * Math.exp(-Math.pow(Math.hypot(x - 1900, (z + 6200) * 1.2) / 1500, 1.6)) - 8, size: 7000, seg: 90, center: [1900, -6200], veg: '#1e2620', veg2: '#141a16', rock: '#2a2a28' });
      const F = ships(ctx, [
        { type: 'portland', x: -560, z: -860, hd: 0.06, speed: 6 },
        { type: 'county', x: 140, z: -980, hd: 0.06, speed: 6 },
        { type: 'destroyer', x: 760, z: -900, hd: 0.06, speed: 7 },
      ]);
      // flares from the floatplanes, hanging beyond the cruisers
      for (let k = 0; k < 5; k++) ctx.flares.push({ t0: -12 + k * 3.5, x: -1300 + k * 650, y0: 300, z: -1750 - (k % 2) * 200, fall: 3, life: 40, size: 1.3 });
      // Japanese searchlights snap on from the dark to the right
      const on = (t) => sstep(d * 0.18, d * 0.2, t);
      ctx.beams.push({ x: 3800, y: 25, z: -2900, target: (t) => [F[0].m.position.x, 12, F[0].m.position.z], jitter: 0.004, on, spot: 2e6, len: 5200, r: 45 });
      ctx.beams.push({ x: 4200, y: 25, z: -3100, target: (t) => [F[1].m.position.x, 12, F[1].m.position.z], jitter: 0.004, on: (t) => sstep(d * 0.22, d * 0.24, t), spot: 2e6, len: 5200, r: 45 });
      farGuns(ctx, [[3900, 20, -2950], [4300, 20, -3150], [4700, 18, -3300]], { t0: d * 0.25, every: 2.6, size: 55 });
      // torpedo tracks racing in, then the cruisers erupt
      ctx.torps.push({ t0: d * 0.2, from: [2600, -2000], to: [-900 + d * 0.6 * 6, -1250], speed: 24 }, { t0: d * 0.24, from: [2700, -2100], to: [80 + d * 0.6 * 6, -1380], speed: 24 });
      for (const [i, tt] of [[0, 0.52], [1, 0.62]]) {
        ctx.booms.push({ t: d * tt, at: onShip(F[i], 20, 6, 8), size: 40, smoke: 1, dark: 0.04 });
        ctx.cols.push({ t: d * tt, at: onShip(F[i], 20, 0, 12), size: 26, h: 110 });
        fireOn(ctx, F[i], 0.1, 12, 0, 14, d * tt + 0.3, { light: true });
        fireOn(ctx, F[i], -0.15, 9, 4, 10, d * tt + 1.2, { light: false });
      }
      for (let k = 0; k < 10; k++) ctx.cols.push({ t: d * 0.3 + k * 1.1, x: -1200 + hh(k * 3.3) * 2400, z: -1100 - hh(k * 5.7) * 400, size: 12, h: 60 });
      rain(w, { count: 2200, box: 60 });
      lightning(w, { dur: d + 2, seed: 5, power: 1.2 });
      camKeys(w, [{ t: 0, p: [-160, 7, 60], l: [100, 60, -1400], fov: 31 }, { t: 1, p: [-120, 6.5, 30], l: [140, 50, -1400], fov: 29 }], { bob: 0.4 });
      const res = finish(ctx, { flarePower: 4e5 });
      return res;
    },
  });

  /* aircraft helpers for the sea scenes */
  const mk = (id, keys, o = {}) => Object.assign({ id, path: keyPath(keys) }, o);
  /* a dive: from p0 (high) steep down to the pull-out point p1 at time t1, then away */
  function divePath(t0, p0, p1, t1, exit) {
    const e = exit || [p1[0] + (p1[0] - p0[0]) * 0.4, p1[1] + 60, p1[2] + (p1[2] - p0[2]) * 0.4];
    return keyPath([[t0 - 3, p0[0] - (p1[0] - p0[0]) * 0.25, p0[1] + 30, p0[2] - (p1[2] - p0[2]) * 0.25], [t0, p0[0], p0[1], p0[2]], [t1, p1[0], p1[1], p1[2]], [t1 + 3, e[0], e[1], e[2]], [t1 + 8, e[0] + (e[0] - p1[0]) * 2, e[1] + 200, e[2] + (e[2] - p1[2]) * 2]]);
  }
  NAV('1941-12#1', {
    grade: 'day',
    gradeO: { htint: [0.035, 0.016, -0.012], exposure: 1.02, sat: 0.62 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.62, 0.24, -0.75], key: 2.8, keyCol: '#ffe2b8', sky: { zen: '#3a5068', mid: '#7a8c9a', hor: '#c0b8a8', sunCol: '#ffd8a8', cloud: 0.5, cloudLit: '#e0d4c4', cloudDark: '#6a6e74', cirrus: 0.2 }, fog: '#aaa8a0', fogD: 0.0002, deep: '#0e2226', sss: '#20403a' }, { fov: 32, ocean: { amp: 0.14, len: 0.6, foam: 0.1, rip: 0.5, R: 6000 } });
      const w = ctx.world;
      // Ford Island and the hills; the Koolau range beyond
      land(w, { h: (x, z) => {
        const fi = 3.5 - Math.max(0, Math.hypot((x - 0) / 1.8, z + 1350) - 380) * 0.08;
        const hills = (W3.fbm(x * 0.0012, z * 0.0012, 4) - 0.35) * 260 * sstep(-2200, -4200, z) + (z < -2600 ? 20 : -10);
        return Math.max(fi, hills);
      }, size: 16000, seg: 170, center: [0, -5000], veg: '#4a5a36', veg2: '#3a4a2c', sand: '#8a8068', rock: '#5a5448', beach: 1.5 });
      range(w, { z0: -7000, z1: -16000, x0: -9000, x1: 9000, height: 950, rise: 2600, seed: 8, veg: '#3e5230', vegAmt: 0.9, vegLine: 900, rock: '#6a6454', rock2: '#4a463c', hazeDensity: 0.00012, haze: '#a8aca8' });
      // hangars on Ford Island
      blocks(w, [[-900, -1480, 60, 40, 14], [-780, -1500, 60, 40, 14], [300, -1560, 50, 30, 10], [-200, -1600, 40, 30, 9], [650, -1520, 70, 36, 12]].map(([x, z, ww, dd, h]) => ({ x, z, w: ww, d: dd, h, y: 3 })), { col: '#8a867a' });
      // Battleship Row, receding along Ford Island
      const hd = 0.28;
      const row = (k, off) => [-520 + k * 340 * Math.cos(hd) + off * Math.sin(hd), -760 - k * 340 * Math.sin(hd) + off * Math.cos(hd)];
      const S0 = [[0, 0, {}], [1, 0, { sink: { t0: d * 0.33, dur: d * 2.5, depth: 7, roll: 0.03, bow: -0.02 } }], [2, -40, {}], [2, 16, { sink: { t0: 0, dur: d * 3, depth: 6, roll: 0.05 } }], [3, -40, {}], [3, 16, { list: 0.25, sink: { t0: 0, dur: d * 1.2, roll: 1.3, depth: 5, ease: 'lin' } }], [4, 0, { list: 0.06 }]];
      const F = ships(ctx, S0.map(([k, off, ex]) => Object.assign({ type: 'arizona', x: row(k, off)[0], z: row(k, off)[1], hd, speed: 0, wake: false }, ex)));
      // Arizona blows up; West Virginia and Oklahoma burn
      ctx.booms.push({ t: d * 0.33, at: onShip(F[1], 40, 12, 0), size: 90, smoke: 1, dark: 0.03, rise: 12, life: 18, flash: 1 });
      fireOn(ctx, F[1], 0.18, 10, 0, 22, d * 0.34, { rise: 900, smokeSize: 3, life: 26, dark: 0.03 });
      fireOn(ctx, F[3], -0.05, 9, 2, 12, null, { rise: 700, life: 22 });
      fireOn(ctx, F[5], 0.2, 6, 0, 9, null, { rise: 600 });
      fireOn(ctx, F[6], 0.05, 9, 0, 8, null, { rise: 600 });
      smokeAt(ctx, { x: -120, y: 5, z: -1400, size: 50, rise: 1100, life: 28, dark: 0.03, alpha: 0.9 });
      // torpedo planes low over the harbour, dive-bombers out of the cloud, fighters
      const planes = [];
      for (let k = 0; k < 4; k++) {
        const t0 = k * (d / 4.5) - 2, x0 = -1800 - k * 150, z0 = -400 - k * 120;
        planes.push(mk('kate', [[t0, x0, 30, z0], [t0 + 12, x0 + 1300, 18, z0 - 480], [t0 + 20, x0 + 2400, 160, z0 - 900]], { scheme: 'ijn' }));
        ctx.torps.push({ t0: t0 + 11, from: [x0 + 1200, z0 - 440], to: [x0 + 1900, z0 - 720], speed: 20 });
      }
      for (let k = 0; k < 4; k++) {
        const t1 = d * (0.2 + k * 0.2);
        const tx = -300 + k * 320, tz = -1050 - k * 30;
        planes.push({ id: 'val', scheme: 'ijngrey', path: divePath(t1 - 6, [tx - 500, 1300, tz + 700], [tx, 180, tz + 60], t1) });
        ctx.cols.push({ t: t1 + 1.2, x: tx + 40, z: tz + 90, size: 16, h: 70 });
      }
      for (let k = 0; k < 3; k++) planes.push(mk('zero', [[-3 + k * 4, 1400, 220 + k * 30, -600 - k * 100], [6 + k * 4, 0, 80, -900], [14 + k * 4, -1600, 260, -1300]], { scheme: 'ijngrey' }));
      fly(w, planes);
      flak(w, { count: 36, box: { x0: -1400, x1: 1400, y0: 250, y1: 900, z0: -1600, z1: -600 }, size: 22, period: 4 });
      for (let k = 0; k < 6; k++) ctx.trs.push({ from: [-600 + k * 260, 20, -1000 - k * 30], to: [-400 + k * 300 + (hh(k) - 0.5) * 300, 700, -900 - k * 100], speed: 600, rate: 9, color: k % 2 ? '#ffd080' : '#ff9a60', burst: [1.2, 1.4], phase: k, len: 18 });
      camKeys(w, [{ t: 0, p: [-760, 9, -180], l: [60, 90, -1150], fov: 34 }, { t: 1, p: [-720, 8, -240], l: [100, 100, -1150], fov: 32 }], { bob: 0.2 });
      return finish(ctx, { wind: [6, -2] });
    },
  });
  NAV('1939-12#1', {
    grade: 'day',
    gradeO: { exposure: 1.02 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'day', { sun: [-0.75, 0.4, -0.2], sky: { cloud: 0.5 } }, { fov: 30, ocean: { amp: 0.8, len: 1.1, foam: 0.45, caps: 0.12 } });
      const w = ctx.world;
      const hdA = Math.PI / 2 + 0.55, vA = 14;
      const F = ships(ctx, [
        { type: 'leander', x: 60, z: -330, hd: hdA, speed: vA },
        { type: 'leander', x: 700, z: -1500, hd: hdA - 0.1, speed: vA },
        { type: 'cruiser', x: -1300, z: -2300, hd: Math.PI + 0.9, speed: 9, turn: 0.012, list: 0.05, bank: 0.04 },
        { type: 'grafspee', x: -5200, z: -6800, hd: Math.PI + 0.25, speed: 12 },
      ]);
      const [ajax, achilles, exeter, spee] = F;
      salvos(ctx, ajax, { target: spee, t0: 1.2, every: 4.2, size: 22, splash: false, ripple: 0.12 });
      salvos(ctx, achilles, { target: spee, t0: 2.6, every: 4.6, size: 20, splash: false });
      salvos(ctx, spee, { target: ajax, t0: 0.2, every: 3.4, size: 60, flight: 3.5, spread: 220, nSplash: 4, splashSize: 18, splashH: 95 });
      salvos(ctx, spee, { target: exeter, t0: 1.9, every: 5.1, size: 60, flight: 3, spread: 160, nSplash: 3, splashSize: 16, splashH: 80 });
      fireOn(ctx, exeter, 0.28, 10, 0, 12, null, { rise: 500, dark: 0.04, life: 22 });
      fireOn(ctx, exeter, 0.05, 12, 3, 9, null, { rise: 400, dark: 0.05 });
      fireOn(ctx, spee, 0.05, 12, 0, 6, null, { rise: 300, dark: 0.06 });
      camKeys(w, [{ t: 0, p: [-60, 9, 20], l: [-120, 30, -1500], fov: 30 }, { t: 1, p: [-50, 8, 0], l: [-220, 30, -1600], fov: 30 }], { bob: 0.35, follow: (t) => [Math.cos(hdA) * vA * t * 0.92, 0, -Math.sin(hdA) * vA * t * 0.92] });
      return finish(ctx);
    },
  });

  /* ================================================================== smoke plumes */
  /* Tall smoke columns as camera-facing strips with billowing noise that rolls upward: continuous
     at any distance (particles alone break into chains of blobs). list: [{x,y,z | at(t), h, w0, w1,
     bend [x,z] (drift at the top), dark (albedo), fire (glow at the base), alpha, k(t), speed}] */
  const PLUME_VS = `
    attribute vec4 aD; varying vec4 vD; varying vec3 vP;
    #include <fog_pars_vertex>
    void main(){ vD = aD; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`;
  const PLUME_FS = `
    uniform vec3 uDark, uLit, uFire, uAmb; uniform float uTime;
    varying vec4 vD; varying vec3 vP;
    #include <fog_pars_fragment>
    ${NOISE}
    void main(){
      // vD.x: s (0 base .. 1 top), vD.y: across (-1..1), vD.z: alpha, vD.w: seed + width/height ratio packed
      float s = vD.x, v = vD.y;
      float seed = floor(vD.w);
      float asp = fract(vD.w) * 10.0;
      vec2 q = vec2(v * 1.3, s * asp * 1.2 - uTime * 0.1) + seed * 7.3;
      float n = fbm5(q * 1.5);
      float n2 = fbm5(q * 3.7 + vec2(3.0, -uTime * 0.08));
      float bil = n * 0.65 + n2 * 0.35;
      float edge = abs(v) * (0.9 + 0.2 * s) + (bil - 0.5) * 1.1;
      float a = 1.0 - smoothstep(0.45, 0.95, edge);
      a *= smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.72, 1.0, s + (n - 0.5) * 0.35));
      a *= vD.z;
      // billows catch the light on one side and on their tops
      float lit = clamp(0.4 + v * 0.3 + (n2 - n) * 1.6 + (bil - 0.5) * 0.8, 0.0, 1.0);
      vec3 c = mix(uDark, uLit, lit * lit) + uAmb * 0.12;
      c += uFire * exp(-s * 9.0) * (0.4 + 1.0 * n2) * (1.0 - abs(v) * 0.6);
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  function plume(world, list, o = {}) {
    const NS = 26;
    const n = list.length;
    const pos = new Float32Array(n * (NS + 1) * 2 * 3), dat = new Float32Array(n * (NS + 1) * 2 * 4);
    const idx = [];
    for (let r = 0; r < n; r++)
      for (let i = 0; i < NS; i++) {
        const a = (r * (NS + 1) + i) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    const g = new T.BufferGeometry();
    const pa = new T.BufferAttribute(pos, 3), da = new T.BufferAttribute(dat, 4);
    pa.setUsage(T.DynamicDrawUsage);
    da.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', pa);
    g.setAttribute('aD', da);
    g.setIndex(idx);
    const U = Object.assign({ uDark: { value: new T.Color(o.dark || '#0a0908') }, uLit: { value: new T.Color(o.lit || '#4a4640') }, uFire: { value: new T.Color(o.fire || '#000000') }, uAmb: { value: new T.Color(o.amb || '#000000') }, uTime: { value: 0 } }, T.UniformsLib.fog);
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: PLUME_VS, fragmentShader: PLUME_FS, transparent: true, depthWrite: false, fog: true, side: T.DoubleSide });
    const m = new T.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = o.order || 9;
    world.scene.add(m);
    const P = new T.Vector3(), V = new T.Vector3(), S = new T.Vector3();
    world.on((t) => {
      U.uTime.value = t;
      const cam = world.camera.position;
      for (let r = 0; r < n; r++) {
        const q = list[r];
        const b = q.at ? q.at(t) : [q.x, q.y || 0, q.z];
        const k = typeof q.k === 'function' ? q.k(t) : q.k == null ? 1 : q.k;
        const Hh = q.h * (q.grow ? clamp(q.grow(t)) : 1);
        const bend = q.bend || o.bend || [Hh * 0.25, 0];
        let px = b[0], py = b[1], pz = b[2];
        for (let i = 0; i <= NS; i++) {
          const s = i / NS;
          const x = b[0] + bend[0] * s * s + Math.sin(s * 5 + t * 0.2 + r) * q.w1 * 0.06;
          const y = b[1] + Hh * s;
          const z = b[2] + bend[1] * s * s;
          P.set(x, y, z);
          if (i === 0) V.set(bend[0] * 0.02, Hh / NS, bend[1] * 0.02);
          else V.set(x - px, y - py, z - pz);
          px = x;
          py = y;
          pz = z;
          const wdt = q.w0 + (q.w1 - q.w0) * Math.pow(s, q.pow || 0.7);
          S.subVectors(cam, P).cross(V).normalize().multiplyScalar(wdt * 0.5);
          const kk = (r * (NS + 1) + i) * 2;
          pos[kk * 3] = x + S.x;
          pos[kk * 3 + 1] = y + S.y;
          pos[kk * 3 + 2] = z + S.z;
          pos[kk * 3 + 3] = x - S.x;
          pos[kk * 3 + 4] = y - S.y;
          pos[kk * 3 + 5] = z - S.z;
          const pack = r * 3 + (hh(r) * 50 | 0) + Math.min(0.99, (Hh / Math.max(1, (q.w0 + q.w1) * 0.5)) / 10);
          const al = (q.alpha || 0.9) * k;
          dat.set([s, -1, al, pack, s, 1, al, pack], kk * 4);
        }
      }
      pa.needsUpdate = true;
      da.needsUpdate = true;
    });
    return m;
  }

  /* ================================================================== harbour props */
  let _stone = null;
  function stoneMat(col) {
    const S3 = NF.STREET3D;
    if (S3 && S3.surfMat) return S3.surfMat('ashlar', 0.25, { bump: 1, mat: { color: col || '#8a867e', roughness: 0.92 } });
    return new T.MeshStandardMaterial({ color: col || '#8a867e', roughness: 0.92 });
  }
  function woodMat(col) {
    const S3 = NF.STREET3D;
    if (S3 && S3.surfMat) return S3.surfMat('wood', 0.5, { bump: 0.8, mat: { color: col || '#6a5a48', roughness: 0.9 } });
    return new T.MeshStandardMaterial({ color: col || '#6a5a48', roughness: 0.9 });
  }
  /* a quay or mole: a stone slab from (x0,z0) to (x1,z1), width w, height h above the water */
  function quay(world, x0, z0, x1, z1, w, h, o = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = new T.BoxGeometry(len, h + 6, w);
    const m = new T.Mesh(g, o.mat || stoneMat(o.col));
    const uvs = g.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * len / 4, uvs.getY(i) * (h + 6) / 4);
    m.position.set((x0 + x1) / 2, h / 2 - 3, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    m.castShadow = m.receiveShadow = true;
    world.scene.add(m);
    return m;
  }
  /* a harbour crane: lattice tower and jib */
  function crane(world, x, y, z, rot, o = {}) {
    const g = new T.Group();
    const M = new T.MeshStandardMaterial({ color: o.col || '#2a2a28', roughness: 0.7, metalness: 0.4 });
    const H0 = o.h || 22;
    const parts = [];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(new T.CylinderGeometry(0.25, 0.3, H0, 5).translate(a * 2.5, H0 / 2, b * 2.5));
    for (let k = 1; k < 6; k++) parts.push(new T.BoxGeometry(5.4, 0.25, 0.25).translate(0, (k * H0) / 6, 2.5), new T.BoxGeometry(5.4, 0.25, 0.25).translate(0, (k * H0) / 6, -2.5), new T.BoxGeometry(0.25, 0.25, 5.4).translate(2.5, (k * H0) / 6, 0), new T.BoxGeometry(0.25, 0.25, 5.4).translate(-2.5, (k * H0) / 6, 0));
    parts.push(new T.BoxGeometry(6, 4, 5).translate(0, H0 + 2, 0));
    const jl = o.jib || 26;
    const jib = new T.BoxGeometry(jl, 0.8, 1.2).translate(jl / 2 - 3, 0, 0);
    jib.rotateZ(o.lift || 0.45);
    jib.translate(0, H0 + 3, 0);
    parts.push(jib);
    const mesh = new T.Mesh(W3.mergeGeos(parts), M);
    mesh.castShadow = true;
    g.add(mesh);
    g.position.set(x, y, z);
    g.rotation.y = rot || 0;
    world.scene.add(g);
    return g;
  }
  /* barrage balloons on their cables: [{x, y, z}] */
  function balloons(world, list, o = {}) {
    const bg = new T.SphereGeometry(1, 16, 10);
    bg.scale(9, 3.6, 3.6);
    const fins = [];
    for (const r of [0, 2.1, -2.1]) {
      const f = new T.BoxGeometry(3.6, 3.2, 0.2);
      f.translate(-8.5, 0, 0);
      f.rotateX(r);
      fins.push(f);
    }
    const geo = W3.mergeGeos([bg.toNonIndexed(), ...fins.map((f) => f.toNonIndexed())]);
    const M = new T.MeshStandardMaterial({ color: o.col || '#8a8e90', roughness: 0.6, metalness: 0.1 });
    const lp = [];
    const ms = list.map((b, i) => {
      const m = new T.Mesh(geo, M);
      m.position.set(b.x, b.y, b.z);
      m.rotation.y = o.hd == null ? 0.4 : o.hd;
      world.scene.add(m);
      lp.push(b.x, b.y - 3, b.z, b.x + (b.cx || 0), b.base || 0, b.z + (b.cz || 0));
      return m;
    });
    const lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
    world.scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#1a1a1a', transparent: true, opacity: 0.5 })));
    world.on((t) => ms.forEach((m, i) => (m.position.y = list[i].y + Math.sin(t * 0.5 + i) * 1.2)));
    return ms;
  }
  /* a shoreline that rises from the water at z = zs (land toward +z unless o.dir = -1) */
  function shore(world, o) {
    const zs = o.z, dir = o.dir || 1;
    return land(world, Object.assign({
      h: (x, z) => {
        const d = (z - zs) * dir + (o.wig ? Math.sin(x * 0.004) * o.wig : 0);
        const base = d * (o.slope || 0.02) - 1.2;
        const hills = d > 0 ? (W3.fbm(x * (o.freq || 0.004) + 3, z * (o.freq || 0.004), 4) - 0.3) * (o.hills || 30) * clamp(d / (o.ramp || 200)) : 0;
        return Math.min(o.max || 1e5, base + Math.max(0, hills));
      },
    }, o));
  }

  /* a lantern or lamp: a warm glow and a light, k(t) */
  function lantern(ctx, at, o = {}) {
    const kf = o.k || (() => 1);
    ctx.fires.push({ at, size: o.size || 0.25, k: (t) => kf(t) * 0.6, light: false, inten: 0.6 });
    W3.particles(ctx.world, {
      count: 2,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const k = kf(t);
        if (k <= 0.01) return;
        const p = at(t);
        out.x = p[0];
        out.y = p[1];
        out.z = p[2];
        out.w = out.h = (i ? 6 : 1.2) * (o.glow || 1);
        const c = i ? 0.35 : 3;
        out.r = c * k;
        out.g = c * 0.72 * k;
        out.b = c * 0.4 * k;
        out.a = 1;
      },
    });
    pointLight(ctx.world, { at, col: o.col || '#ffb060', power: o.power || 400, k: kf, water: o.water == null ? 0.3 : o.water });
  }
  /* mountain walls on both sides of a fjord running along −z. o: w (half width), z0, z1, height, snowLine */
  function fjord(world, o) {
    const zA = o.z1 || -9000, zB = o.z0 || 1500;
    const common = { height: o.height || 700, rise: o.rise || 900, snowLine: o.snowLine == null ? 250 : o.snowLine, rock: o.rock || '#5a5854', rock2: o.rock2 || '#3a3a38', veg: o.veg || '#2a3228', vegAmt: o.vegAmt == null ? 0.4 : o.vegAmt, vegLine: o.vegLine || 300, snow: o.snow || '#c8ccd4', hazeDensity: o.haze || 0.00018, segX: 200, segZ: 70 };
    const R1 = W3.mountains(world, Object.assign({}, common, { seed: (o.seed || 3) + 1, z0: -(o.wR || o.w || 400), z1: -(o.wR || o.w || 400) - 4200, x0: zA, x1: zB, peaks: o.peaksR || [] }));
    R1.rotation.y = -Math.PI / 2;
    const R2 = W3.mountains(world, Object.assign({}, common, { seed: (o.seed || 3) + 7, z0: -(o.wL || o.w || 400), z1: -(o.wL || o.w || 400) - 4200, x0: -zB, x1: -zA, peaks: o.peaksL || [] }));
    R2.rotation.y = Math.PI / 2;
    if (o.end) W3.mountains(world, Object.assign({}, common, { seed: (o.seed || 3) + 11, z0: zA + 600, z1: zA - 5000, x0: -9000, x1: 9000, height: (o.height || 700) * 1.3 }));
    return [R1, R2];
  }
  /* ice floes on the water: [x0,x1] [z0,z1] count */
  function floes(world, o) {
    const n = o.count || 60;
    const g = new T.CylinderGeometry(1, 1, 0.5, 7);
    const im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: o.col || '#c8ccd0', roughness: 0.8 }), n);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), R = W3.rng(o.seed || 5);
    const L = [];
    for (let i = 0; i < n; i++) {
      const x = o.x0 + R() * (o.x1 - o.x0), z = o.z0 + R() * (o.z1 - o.z0), s = (o.size || 6) * (0.3 + R() * R() * 1.5);
      L.push({ x, z, s, r: R() * 6, sx: 0.6 + R() * 0.8 });
    }
    world.scene.add(im);
    world.on((t) => {
      L.forEach((f, i) => {
        q.setFromEuler(new T.Euler(0, f.r, 0));
        m4.compose(new T.Vector3(f.x, seaH(world.sea, f.x, f.z, t) + 0.05, f.z), q, new T.Vector3(f.s * f.sx, 1, f.s));
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    });
    return im;
  }
  NAV('1939-10#4', {
    grade: 'night',
    gradeO: { exposure: 1.32, lift: [0.016, 0.03, 0.03], stint: [-0.006, 0.014, 0.02] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { aurora: 1.2, aurCol: '#44ffaa', zen: '#060a12', mid: '#0e1c24', hor: '#1c3432', stars: 1.1, cloud: 0.22, cloudLit: '#1c2e2c', cloudDark: '#060a0c' }, sun: [0.12, 0.3, -1], key: 0.5, keyCol: '#7ad8b0', fog: '#0c181a', fogD: 0.00022, hemiS: '#2a4a46', hemi: 0.8, rim: 0.3, rimCol: '#5ac8a0', rimDir: [0.1, 0.3, -1] }, { fov: 32, ocean: { amp: 0.22, len: 0.8, foam: 0.08, hor: '#2c5a48', mid: '#12282a', sunCol: '#6affb8', sheen: 0.7, glitter: 0.6 } });
      const w = ctx.world;
      land(w, { h: (x, z) => { const r = Math.hypot(x, (z + 1800) * 1.2); return (r - 4200) * 0.035 + (W3.fbm(x * 0.0015, z * 0.0015, 4) - 0.4) * 90 * clamp((r - 4000) / 800); }, size: 16000, seg: 120, center: [0, -1800], veg: '#1a2420', veg2: '#121a16', sand: '#2a2a26', rock: '#262624' });
      const F = ships(ctx, [
        { type: 'uboat', x: -58, z: -58, hd: 0, speed: 2.6, sit: 0.6 },
        { type: 'hulk', x: -230, z: -330, hd: 0.9, speed: 0, list: 0.32, sit: 3.5, wake: false },
        { type: 'hulk', x: 300, z: -520, hd: -0.6, speed: 0, list: -0.22, sit: 4.2, wake: false },
        { type: 'royaloak', x: 520, z: -1700, hd: 2.9, speed: 0, wake: false, sink: { t0: d * 0.35, dur: d * 0.75, roll: 2.3, depth: 6, ease: 'lin' } },
      ]);
      ctx.booms.push({ t: d * 0.3, at: onShip(F[3], 20, 4, 14), size: 36, smoke: 0.8 });
      ctx.cols.push({ t: d * 0.3, at: onShip(F[3], 20, 0, 16), size: 22, h: 90 });
      fireOn(ctx, F[3], 0.05, 10, 0, 6, d * 0.32, { rise: 260 });
      // a few men on the conning tower
      deckCrowd(ctx, F[0], [[1.5, 3.2, 0.5, -1.4], [0.2, 3.2, -0.6, -1.2], [-1.2, 3.2, 0.3, -1.6]], { V: civV(3, { army: 'sailor', pal: { tunic: '#1a1c22', trousers: '#1a1c22' }, hat: 'cap' }) });
      camKeys(w, [{ t: 0, p: [-10, 2.4, 22], l: [140, 14, -800], fov: 32 }, { t: 1, p: [4, 2.2, 14], l: [180, 14, -800], fov: 31 }], { bob: 0.5 });
      return finish(ctx);
    },
  });
  NAV('1939-11#4', {
    grade: 'dusk',
    gradeO: { exposure: 1.06 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'dusk', { sun: [-0.85, 0.035, -0.55], sky: { cloud: 0.62, hor: '#b85a34', mid: '#40323c' }, fog: '#4a3a38', fogD: 0.0002 }, { fov: 30, ocean: { amp: 0.9, len: 1.2, caps: 0.15, foam: 0.45 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'rawalpindi', x: -160, z: -760, hd: 0.95, speed: 7, turn: -0.008 },
        { type: 'scharnhorst', x: 2600, z: -5400, hd: Math.PI - 0.1, speed: 11 },
        { type: 'scharnhorst', x: 3700, z: -5900, hd: Math.PI - 0.1, speed: 11 },
      ]);
      const [raw, s1, s2] = F;
      salvos(ctx, s1, { target: raw, t0: 0.4, every: 3.6, size: 55, flight: 3, spread: 150, nSplash: 3, splashSize: 16, splashH: 90 });
      salvos(ctx, s2, { target: raw, t0: 1.9, every: 4.1, size: 55, flight: 3, spread: 160, nSplash: 3, splashSize: 16, splashH: 90 });
      salvos(ctx, raw, { target: s1, t0: 1.0, every: 2.6, size: 10, splash: false });
      fireOn(ctx, raw, 0.1, 14, 0, 9, d * 0.28, { rise: 500 });
      fireOn(ctx, raw, -0.18, 12, 3, 12, d * 0.45, { rise: 600 });
      fireOn(ctx, raw, 0.3, 10, -2, 8, d * 0.6, { rise: 400 });
      ctx.booms.push({ t: d * 0.27, at: onShip(raw, 20, 14, 0), size: 22 }, { t: d * 0.44, at: onShip(raw, -30, 12, 0), size: 26 });
      camKeys(w, [{ t: 0, p: [-40, 6, 40], l: [700, 40, -2400], fov: 30 }, { t: 1, p: [-20, 5.5, 10], l: [600, 40, -2400], fov: 28 }], { bob: 0.4 });
      return finish(ctx);
    },
  });
  NAV('1940-02#2', {
    grade: 'night',
    gradeO: { exposure: 1.25 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [-0.3, 0.42, -1], key: 0.95, keyCol: '#a8bce0', sky: { cloud: 0.3, hor: '#3a4a62' }, fog: '#1c2636', fogD: 0.00022 }, { fov: 32, ocean: { amp: 0.12, len: 0.5, foam: 0.05, rip: 0.4 } });
      const w = ctx.world;
      fjord(w, { w: 330, height: 520, rise: 500, snowLine: 0, seed: 4, vegAmt: 0.25, veg: '#1c221c', end: true, z1: -4200 });
      floes(w, { x0: -330, x1: 330, z0: -1400, z1: -200, count: 70, size: 7 });
      const F = ships(ctx, [
        { type: 'tanker', x: 170, z: -930, hd: Math.PI / 2 + 0.25, speed: 0, list: 0.07, trim: 0.03, wake: false, o: { color: '#4a4e50', sup: '#6a6c68' } },
        { type: 'tribal', x: 105, z: -900, hd: Math.PI / 2 + 0.3, speed: 0.4, wake: false },
      ]);
      const [alt, cos] = F;
      ctx.beams.push({ from: onShip(cos, 18, 16, 0), target: (t) => { const p = onShip(alt, -30 + Math.sin(t * 0.4) * 30, 8, 0)(); return p; }, spot: 4e5, len: 900, r: 14 });
      ctx.beams.push({ from: onShip(cos, 18, 16, 0), target: (t) => [-200 + t * 20, 40, -1300], len: 1500, r: 20, on: (t) => 1 - sstep(d * 0.15, d * 0.2, t) });
      deckCrowd(ctx, alt, Array.from({ length: 24 }, (_, i) => [-50 + i * 3.4, 6.2, (hh(i) - 0.5) * 8]), { V: civV(4) });
      camKeys(w, [{ t: 0, p: [-90, 12, 100], l: [120, 12, -900], fov: 30 }, { t: 1, p: [-70, 11, 60], l: [130, 10, -900], fov: 28 }], { bob: 0.2 });
      return finish(ctx, { beamO: { amt: 0.14 } });
    },
  });
  NAV('1940-04#2', {
    grade: 'night',
    gradeO: { exposure: 1.28 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [-0.5, 0.3, -1], key: 0.7, sky: { cloud: 0.55, hor: '#34425a' }, fog: '#1e2838', fogD: 0.00045 }, { fov: 34, ocean: { amp: 0.1, len: 0.5, foam: 0.05 } });
      const w = ctx.world;
      // the island under the camera and the far shore of the narrows
      const hf = (x, z) => { const isl = 21 - Math.max(0, Math.hypot(x * 0.8, z - 40) - 60) * 0.35; const far = (-(z + 760)) * 0.25 + (W3.fbm(x * 0.004, z * 0.004, 4) - 0.4) * 70; return Math.max(isl, Math.min(far, 180)); };
      land(w, { h: hf, size: 5000, seg: 160, center: [0, -600], veg: '#1e2620', veg2: '#262c24', rock: '#4a4844', snow: '#aab2bc', snowLine: 25, beach: 1 });
      w.height = (x, z) => Math.max(0, hf(x, z));
      W3.trees(w, { kind: 'conifer', snow: true, count: 500, seed: 9, x0: -1500, x1: 1500, z0: -1500, z1: -830, scale: 1.4, density: 0.6, noImpostors: false });
      // parapet and the old gun
      const stone = stoneMat('#6a6862');
      const par = new T.Mesh(new T.BoxGeometry(30, 2.4, 2), stone);
      par.position.set(0, 21.2, -6);
      w.scene.add(par);
      const gunM = new T.MeshStandardMaterial({ color: '#1a1c1c', roughness: 0.5, metalness: 0.6 });
      const gun = new T.Mesh(new T.CylinderGeometry(0.25, 0.42, 11, 16).rotateX(Math.PI / 2).translate(0, 0, -5.5), gunM);
      gun.position.set(-7, 23.2, -4);
      gun.rotation.y = 0.25;
      w.scene.add(gun);
      const shield = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 2.4, 20, 1, true, -1.2, 2.4), gunM);
      shield.position.set(-7, 23, -3.5);
      w.scene.add(shield);
      if (W3.peopleReady()) W3.people(w, 'civ', 'stand', [{ x: 3.2, z: -4.2, heading: Math.PI + 0.2, speed: 0 }], { pal: { tunic: '#23252a', trousers: '#23252a', boots: '#0e0e0e', skin: '#c49a80', helmet: 'kepi', helmetCol: '#1e2024' }, rifle: false, pack: false });
      const [blu] = ships(ctx, [{ type: 'hipper', x: -900, z: -480, hd: 0.02, speed: 4.2, sink: { t0: d * 0.4, dur: d * 1.4, roll: 0.55, depth: 4, ease: 'lin' } }]);
      const flashes = [0.2, 0.26, 0.5].map((f) => f * d);
      for (const tf of flashes) ctx.guns.push({ t: tf, at: () => [-7 - Math.sin(0.25) * 11, 23.3, -4 - Math.cos(0.25) * 11], dir: [-0.25, 0.05, -1], size: 14, flash: 0.9 });
      ctx.booms.push({ t: d * 0.22, at: onShip(blu, 30, 16, 0), size: 26 }, { t: d * 0.28, at: onShip(blu, -20, 12, 0), size: 22 }, { t: d * 0.52, at: onShip(blu, 5, 6, 10), size: 30 });
      ctx.cols.push({ t: d * 0.62, at: onShip(blu, -40, 0, 12), size: 20, h: 70 });
      fireOn(ctx, blu, 0.15, 14, 0, 9, d * 0.23, { rise: 280, light: true });
      fireOn(ctx, blu, -0.1, 10, 2, 7, d * 0.3, { rise: 200 });
      camKeys(w, [{ t: 0, p: [6, 23.6, 2], l: [-300, 8, -500], fov: 36 }, { t: 1, p: [8, 23.5, 1], l: [-60, 8, -500], fov: 34 }], { hand: 0.6, shake: 1.2 });
      return finish(ctx, { gunFlash: 0.8 });
    },
  });
  NAV('1940-04#4', {
    grade: 'storm',
    gradeO: { exposure: 1.08 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'storm', { fog: '#7a8288', fogD: 0.00055, sky: { hor: '#8a9298', mid: '#5a646c' } }, { fov: 32, ocean: { amp: 0.7, len: 0.8, caps: 0.2, foam: 0.5 } });
      const w = ctx.world;
      fjord(w, { w: 700, height: 900, rise: 700, snowLine: 40, seed: 6, vegAmt: 0.2, end: true, z1: -9000, haze: 0.00022 });
      const F = ships(ctx, [
        { type: 'tribal', x: -40, z: -260, hd: Math.PI / 2 + 0.06, speed: 15 },
        { type: 'tribal', x: 160, z: -700, hd: Math.PI / 2 + 0.03, speed: 15 },
        { type: 'warspite', x: -80, z: -3000, hd: Math.PI / 2, speed: 5 },
        { type: 'destroyer', x: -500, z: -5200, hd: 1.2, speed: 0, list: 0.2, wake: false, sit: 2 },
        { type: 'merchant', x: 450, z: -5600, hd: 2, speed: 0, list: -0.25, wake: false, sit: 3 },
      ]);
      salvos(ctx, F[2], { target: [-300, 0, -6200], t0: 0.8, every: 5, size: 60, splash: false });
      salvos(ctx, F[1], { target: [300, 0, -6000], t0: 1.6, every: 3.3, size: 16, splash: false });
      fireOn(ctx, F[3], 0.1, 8, 0, 10, null, { rise: 600 });
      fireOn(ctx, F[4], 0, 9, 0, 12, null, { rise: 700 });
      for (let k = 0; k < 6; k++) ctx.booms.push({ t: 1.5 + k * (d / 6), x: -600 + hh(k) * 1200, y: 2, z: -6000 - hh(k * 3) * 800, size: 30 });
      snow(w, { count: 3600, box: 70, wind: 5, bright: 0.9, size: 0.09 });
      camKeys(w, [{ t: 0, p: [-70, 8, 40], l: [40, 40, -1600], fov: 32 }, { t: 1, p: [-60, 7.5, 10], l: [30, 40, -1700], fov: 31 }], { bob: 0.5, follow: (t) => [0, 0, -15 * t * 0.9] });
      return finish(ctx);
    },
  });

  /* columns of men wading out from a beach: rows of walkers from (x, zBeach) heading −z to zEnd */
  function wadingLines(ctx, lines, o = {}) {
    const V = o.V || [0, 1, 2].map((k) => ({ army: o.army || 'uk', pose: 'walk', hat: o.hat || (W3.ARMY[o.army || 'uk'] || {}).helmet, hatCol: (W3.ARMY[o.army || 'uk'] || {}).helmetCol, rifle: o.rifle !== false, pal: o.pal }));
    const list = [];
    lines.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        const z0 = L.z0 - i * (L.gap || 1.6);
        const x0 = L.x + (hh(li * 31 + i) - 0.5) * 1.2;
        const sp = L.speed == null ? 0.25 : L.speed;
        list.push({ x: x0, z: z0, heading: Math.PI + (hh(i * 7 + li) - 0.5) * 0.2, speed: sp, phase: hh(i * 3 + li * 11), v: i % V.length, fn: (t, out) => {
          let z = z0 - sp * t;
          if (z < L.zEnd) z = L.zEnd - ((L.zEnd - z) % 1) * 0;
          out.x = x0;
          out.z = Math.max(L.zEnd, z);
          out.moving = z > L.zEnd ? 1 : 0;
          const hgt = ctx.world.height(out.x, out.z);
          out.y = Math.max(hgt, -1.15);
          out.heading = Math.PI;
        } });
      }
    });
    return walkers(ctx, V, list);
  }
  NAV('1940-05#6', {
    grade: 'day',
    gradeO: { sat: 0.5, contrast: 1.2, exposure: 1.0, htint: [0.03, 0.018, 0.0] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'overcast', { sun: [0.55, 0.35, -0.5], key: 1.6, keyCol: '#f0e4d0', sky: { zen: '#3e464e', mid: '#626a72', hor: '#8a8a86', cloud: 0.7, cloudLit: '#9a968e', cloudDark: '#3a3a3a', sunAmt: 0.5, sunCol: '#e8d8c0' }, fog: '#8a8880', fogD: 0.00032, hemi: 1.3 }, { fov: 34, ocean: { amp: 0.28, len: 0.6, foam: 0.35, rip: 0.4, deep: '#1a2a2c', sss: '#2a3c38' } });
      const w = ctx.world;
      const hf = (x, z) => { const d0 = z + 30; let h = d0 * 0.022 - 0.9; if (d0 > 90) h += (d0 - 90) * 0.06 + (W3.fbm(x * 0.02, z * 0.02, 3) - 0.3) * 6 * clamp((d0 - 90) / 40); return h; };
      land(w, { h: hf, size: 3000, seg: 200, center: [0, 400], sand: '#9a8c70', wet: '#5a5244', veg: '#6a6848', veg2: '#7a7658', rock: '#8a7e66', beach: 3 });
      w.height = (x, z) => hf(x, z);
      // the columns wading out, small boats at their heads, the destroyers waiting offshore
      wadingLines(ctx, [{ x: -60, z0: 60, zEnd: -46, n: 38 }, { x: -18, z0: 50, zEnd: -58, n: 42 }, { x: 26, z0: 64, zEnd: -40, n: 36 }, { x: 74, z0: 56, zEnd: -52, n: 34 }], { army: 'uk' });
      const F = ships(ctx, [
        { type: 'smallboat', x: -58, z: -58, hd: 1.2, speed: 0, wake: false },
        { type: 'lifeboat', x: -16, z: -70, hd: 1.7, speed: 0, wake: false },
        { type: 'fishing', x: 30, z: -60, hd: 1.4, speed: 0, wake: false },
        { type: 'smallboat', x: 70, z: -66, hd: 2.0, speed: 0.4 },
        { type: 'paddle', x: -240, z: -420, hd: 0.3, speed: 1.5 },
        { type: 'destroyer', x: -620, z: -1100, hd: 0.15, speed: 0, wake: false },
        { type: 'destroyer', x: 200, z: -1350, hd: -0.2, speed: 3 },
        { type: 'tribal', x: 900, z: -1000, hd: 2.6, speed: 0, wake: false },
        { type: 'merchant', x: -1400, z: -1900, hd: 0.4, speed: 0, list: 0.3, sit: 3, wake: false },
      ]);
      fireOn(ctx, F[8], 0, 8, 0, 14, null, { rise: 700 });
      // the East Mole
      quay(w, 700, 160, 520, -1500, 8, 3.5, { col: '#6a665e' });
      // oil smoke from the burning town rolling across the sky
      ctx.plumes.push({ x: 2600, y: 0, z: 300, h: 1700, w0: 260, w1: 1500, bend: [-3800, -900], alpha: 0.95, pow: 0.6 });
      ctx.plumes.push({ x: 2100, y: 0, z: 150, h: 1300, w0: 180, w1: 900, bend: [-2600, -700], alpha: 0.9, pow: 0.6 });
      for (let k = 0; k < 3; k++) ctx.booms.push({ t: d * (0.25 + k * 0.28), x: -300 + k * 380, y: 0, z: -300 - k * 100, size: 10, smoke: 0.3 });
      for (let k = 0; k < 3; k++) ctx.cols.push({ t: d * (0.25 + k * 0.28), x: -300 + k * 380, z: -300 - k * 100, size: 12, h: 45 });
      const planes = [0, 1].map((k) => mk('stuka', [[-6 + k * 5, -1800 + k * 300, 900, -2000], [8 + k * 5, 200 + k * 200, 700 - k * 100, -1300], [20 + k * 5, 2200, 900, -900]]));
      fly(w, planes);
      camKeys(w, [{ t: 0, p: [-120, 6.5, 120], l: [30, 3, -300], fov: 36 }, { t: 1, p: [-110, 6.0, 100], l: [60, 5, -300], fov: 34 }], { hand: 0.6 });
      return finish(ctx, { plumeCol: { dark: '#0c0b0a', lit: '#4a4640', amb: '#1a1c1e' } });
    },
  });
  NAV('1940-07#1', {
    grade: 'dusk',
    gradeO: { exposure: 1.05 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'dusk', { sun: [-0.75, 0.1, 0.55], key: 2.3, keyCol: '#ffae70', sky: { hor: '#c8784a', mid: '#5a4a50', zen: '#1e2434', cloud: 0.45, cloudLit: '#c89070', cloudDark: '#4a3a3e' }, fog: '#6a5048', fogD: 0.00018, oceanSun: [-0.75, 0.1, 0.55] }, { fov: 32, ocean: { amp: 0.15, len: 0.6, foam: 0.1 } });
      const w = ctx.world;
      const hf = (x, z) => { const d0 = -(z + 1250); let h = d0 * 0.06 - 1 + (W3.fbm(x * 0.002, z * 0.002, 5) - 0.35) * 260 * clamp(d0 / 700); const hill = 330 * Math.exp(-Math.pow(Math.hypot(x + 700, z + 2000) / 700, 1.8)); return Math.max(h, hill - 20 + d0 * 0.02); };
      land(w, { h: hf, size: 9000, seg: 170, center: [0, -4000], veg: '#6a5a40', veg2: '#5a5038', sand: '#9a8664', rock: '#8a7458', beach: 1.5 });
      // the mole and Fort Santon on its hill
      quay(w, -1300, -1180, 900, -1260, 22, 4, { col: '#8a7e6a' });
      const fort = blocks(w, [{ x: -700, z: -2000, w: 60, d: 40, h: 14, y: hf(-700, -2000) - 4 }, { x: -670, z: -1980, w: 20, d: 20, h: 22, y: hf(-700, -2000) - 4 }], { col: '#9a8a70' });
      const F = ships(ctx, [
        { type: 'bretagne', x: -520, z: -1080, hd: -Math.PI / 2 - 0.05, speed: 0, wake: false, sink: { t0: d * 0.32, dur: d * 0.7, roll: 2.6, depth: 8, ease: 'lin' } },
        { type: 'strasbourg', x: -120, z: -1060, hd: -Math.PI / 2 + 0.03, speed: 0, wake: false },
        { type: 'strasbourg', x: 260, z: -1070, hd: -Math.PI / 2, speed: 0, wake: false },
        { type: 'bretagne', x: 640, z: -1090, hd: -Math.PI / 2 + 0.05, speed: 0, wake: false, list: 0.04 },
      ]);
      ctx.booms.push({ t: d * 0.3, at: onShip(F[0], -20, 10, 0), size: 80, smoke: 1, rise: 14, life: 20, flash: 1 });
      fireOn(ctx, F[0], -0.1, 8, 0, 20, d * 0.31, { rise: 900, spread: 12 });
      fireOn(ctx, F[2], 0.2, 12, 0, 8, d * 0.5, { rise: 500 });
      // burning oil spreading on the water round the Bretagne
      for (let k = 0; k < 7; k++) ctx.fires.push({ x: -520 + (hh(k) - 0.5) * 140, y: 0.5, z: -1000 + (hh(k * 3) - 0.5) * 120, size: 6 + hh(k * 5) * 6, k: (t) => sstep(d * 0.36 + k * 0.4, d * 0.4 + k * 0.4, t), water: 0.6 });
      for (let k = 0; k < 14; k++) {
        const tt = 0.6 + k * (d / 13);
        ctx.cols.push({ t: tt, x: -700 + hh(k * 1.7) * 1500, z: -950 - hh(k * 2.9) * 250, size: 16, h: 85 });
      }
      camKeys(w, [{ t: 0, p: [-200, 9, 150], l: [0, 80, -1100], fov: 32 }, { t: 1, p: [-160, 8, 110], l: [40, 80, -1100], fov: 30 }], { bob: 0.2 });
      return finish(ctx);
    },
  });
  NAV('1940-11#1', {
    grade: 'night',
    gradeO: { exposure: 1.25 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [0.35, 0.4, -1], key: 0.85, sky: { cloud: 0.35, hor: '#3a4a64' }, fog: '#1e2a3c', fogD: 0.00025 }, { fov: 32, ocean: { amp: 0.1, len: 0.5, foam: 0.05 } });
      const w = ctx.world;
      shore(w, { z: -1500, slope: 0.03, hills: 60, size: 9000, seg: 120, center: [0, -4000], veg: '#1e2420', veg2: '#262a22', sand: '#3a3630' });
      const F = ships(ctx, [
        { type: 'roma', x: -380, z: -980, hd: 0.25, speed: 0, wake: false, sink: { t0: d * 0.46, dur: d * 1.8, roll: 0.3, depth: 5, ease: 'lin' } },
        { type: 'roma', x: 280, z: -1120, hd: 0.2, speed: 0, wake: false },
        { type: 'cruiser', x: 800, z: -900, hd: 0.3, speed: 0, wake: false },
      ]);
      ctx.cols.push({ t: d * 0.45, at: onShip(F[0], 30, 0, 20), size: 24, h: 100 });
      ctx.booms.push({ t: d * 0.45, at: onShip(F[0], 30, 2, 18), size: 18, smoke: 0.4 });
      balloons(w, [[-900, 260, -1300], [-300, 300, -1600], [300, 280, -1450], [900, 320, -1700], [1500, 260, -1200], [-1500, 300, -1500]].map(([x, y, z]) => ({ x, y, z })), { col: '#5a5e62' });
      for (let k = 0; k < 5; k++) ctx.flares.push({ t0: -14 + k * 4, x: 700 + k * 260, y0: 520, z: -1500 - (k % 2) * 300, fall: 3, life: 45, size: 1.1 });
      const planes = [];
      for (let k = 0; k < 3; k++) {
        const t0 = -2 + k * (d / 3.2);
        planes.push(mk('swordfish', [[t0, -60 - k * 30, 14, 160 - k * 10], [t0 + 8, -250 + k * 60, 10, -560], [t0 + 12, -330 + k * 60, 40, -900], [t0 + 20, -400, 260, -1400]], { scheme: 'rafcoastal' }));
      }
      fly(w, planes);
      for (let k = 0; k < 14; k++) {
        const x = -1500 + hh(k * 1.3) * 3000, z = -1300 - hh(k * 2.1) * 500;
        ctx.trs.push({ from: [x, 5, z], to: [x + (hh(k * 3) - 0.5) * 900, 300 + hh(k * 5) * 500, z + 600], speed: 500, rate: 8, color: ['#ff6a3a', '#ffd070', '#ff4020', '#ffe0a0'][k % 4], burst: [1 + hh(k) * 2, 0.8 + hh(k * 7)], phase: k, len: 20, bright: 7 });
      }
      camKeys(w, [{ t: 0, p: [60, 4, 120], l: [-100, 40, -1000], fov: 32 }, { t: 1, p: [40, 3.8, 80], l: [-60, 40, -1000], fov: 30 }], { bob: 0.2 });
      return finish(ctx, { flarePower: 5e5 });
    },
  });
  NAV('1940-12#4', {
    grade: 'storm',
    gradeO: { exposure: 1.3, lift: [0.02, 0.026, 0.04] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'nightstorm', { sky: { hor: '#2e3846', mid: '#18202a' }, fog: '#1a222c', fogD: 0.00045 }, { fov: 36, ocean: { amp: 1.25, len: 0.55, caps: 0.3, foam: 0.7 } });
      const w = ctx.world;
      shore(w, { z: -1800, slope: 0.04, hills: 90, size: 9000, seg: 110, center: [0, -4500], veg: '#141a18', veg2: '#1a1e1a', sand: '#24221e' });
      lightsAt(w, [[-900, 8, -1850], [-860, 10, -1900], [-820, 7, -1870], [-300, 12, -1950], [420, 9, -1880], [460, 14, -1920]].map(([x, y, z]) => ({ x, y, z })), { size: 10, k: 0.5 });
      const [boat] = ships(ctx, [{ type: 'schooner', x: -4, z: -52, hd: 0.8, speed: 1.1, o: {} }]);
      deckCrowd(ctx, boat, Array.from({ length: 34 }, (_, i) => [-11 + (i % 12) * 1.9, 2.3, ((i / 12) | 0) * 1.5 - 1.5 + (hh(i) - 0.5) * 0.5]), { V: civV(6) });
      lantern(ctx, onShip(boat, 5, 12.5, 0), { power: 900, k: (t) => (t < d * 0.68 ? 0.85 + 0.15 * Math.sin(t * 17) : t < d * 0.72 ? (Math.sin(t * 60) > 0 ? 0.6 : 0.1) : 0) });
      rain(w, { count: 2600, box: 50 });
      lightning(w, { dur: d + 2, seed: 11, power: 2.2 });
      camKeys(w, [{ t: 0, p: [22, 2.2, 8], l: [-4, 5, -52], fov: 36 }, { t: 1, p: [18, 2.0, 2], l: [-2, 4, -52], fov: 34 }], { bob: 0.9 });
      return finish(ctx);
    },
  });

  /* @@END@@ */
})();
