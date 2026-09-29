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
        float curtain = pow(fbm3(vec2(az * 2.2 + uTime * 0.03, uSeed)), 2.5) * 1.6;
        float rays = 0.55 + 0.45 * vn(vec2(az * 70.0, uTime * 0.2));
        float hgt = smoothstep(0.0, 0.5, e);
        vec3 ac = mix(uAur, vec3(0.45, 0.2, 0.55), hgt * 0.8);
        col += ac * band * curtain * rays * uAurAmt * (1.0 - smoothstep(-0.2, 0.2, (vn(vec2(az * 3.0, 3.0)) - 0.5)));
      }
      // moon
      if (uMoon > 0.0) {
        float m = max(dot(d, uMoonDir), 0.0);
        float disc = smoothstep(1.0 - 0.00004 * uMoonSize, 1.0 - 0.00002 * uMoonSize, m);
        col += vec3(1.0, 0.98, 0.92) * (disc * 0.55 + pow(m, 900.0) * 0.08 + pow(m, 60.0) * 0.025 + pow(m, 6.0) * 0.02) * uMoon;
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
      uMoonDir: { value: new T.Vector3(...nrm(o.moonDir || [-0.3, 0.3, -1])) }, uMoon: { value: Math.min(0.5, o.moon || 0) }, uMoonSize: { value: Math.min(0.7, o.moonSize || 0.7) }, uStars: { value: o.stars || 0 },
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
      // the light stays in the scene when dark (intensity 0): a changing light count would make
      // every material recompile in the middle of the shot
      L.intensity = (o.power || 1000) * Math.max(0, k);
      L.visible = true;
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
  /* where a ship is at time t, computed directly (for cameras, which run before the updates) */
  function shipPose(world, rec, t) {
    const q = rec.path(t);
    const fp = world.sea ? floatPose(world, q.x, q.z, q.hd, rec.L, rec.B, t) : { y: 0, pitch: 0, roll: 0 };
    return { x: q.x, y: fp.y - (rec.s.sit || 0), z: q.z, hd: q.hd, pitch: fp.pitch, roll: fp.roll + (rec.s.list || 0) };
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
        const inten = (s.inten || 1) * (o.inten || 1) * k / (1 + Math.max(0, (s.size || 3) - 6) * 0.05);
        out.r = 2.3 * inten;
        out.g = Math.max(0, 0.9 - ph * 1.1) * 1.45 * inten;
        out.b = Math.max(0, 0.35 - ph * 1.4) * 0.7 * inten;
        out.a = Math.min(1, ph * 7) * q * 0.72;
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
        out.w = out.h = sz * (j === 0 ? 2.6 * Math.max(0, 1 - age / 0.3) + 0.5 : 0.8 + k * 2.2);
        const f = (j === 0 ? Math.max(0, 1 - age / 0.35) : Math.max(0, 1 - k * 1.25)) / (1 + sz / 40);
        out.r = 1.6 * f;
        out.g = 0.8 * f * (1 - k * 0.5);
        out.b = 0.28 * f * (1 - k);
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
        const f = Math.max(0, 1 - age / 1.6) / (1 + sz / 28);
        out.r = 2.4 * f;
        out.g = 0.95 * f * f;
        out.b = 0.22 * f * f * f;
        out.a = Math.min(1, f * 3);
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
    const sunD = o.sunDir ? nrm(o.sunDir) : null;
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
        let lit = shade + (1 - shade) * (0.6 + 0.4 * f);
        if (sunD) lit *= 0.45 + 1.1 * clamp(0.5 + ((hh(i) - 0.5) * sunD[0] + (hh(i * 3) - 0.5) * sunD[2]) * 1.8 + f * 0.2 * sunD[1]);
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
        out.w = out.h = sz * (night ? 2.4 : 2.0);
        out.r = (night ? 1.7 : 2.2) * f;
        out.g = (night ? 0.95 : 1.3) * f;
        out.b = (night ? 0.35 : 0.5) * f;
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
  /* camera-facing quads like W3.particles, but scaled before they are rotated, so elongated
     sprites (tracer rounds) line up with their motion */
  function parts2(world, o) {
    const n = o.count;
    const geo = new T.InstancedBufferGeometry();
    const quad = new T.PlaneGeometry(1, 1);
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const pos = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const sz = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    const col = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const rot = new T.InstancedBufferAttribute(new Float32Array(n), 1);
    for (const a of [pos, sz, col, rot]) a.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('iPos', pos);
    geo.setAttribute('iSize', sz);
    geo.setAttribute('iCol', col);
    geo.setAttribute('iRot', rot);
    geo.instanceCount = n;
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: o.additive === false ? T.NormalBlending : T.AdditiveBlending,
      uniforms: { uTex: { value: o.tex && typeof o.tex === 'object' ? o.tex : W3.tex(o.tex || 'glow') } },
      vertexShader: `attribute vec3 iPos; attribute vec2 iSize; attribute vec4 iCol; attribute float iRot; varying vec2 vUv; varying vec4 vCol;
        void main(){ vUv = uv; vCol = iCol; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); vec2 q = position.xy * iSize; float c = cos(iRot), s = sin(iRot); mv.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec2 vUv; varying vec4 vCol;
        void main(){ vec2 d = vUv - 0.5; float a = texture2D(uTex, vUv).a; gl_FragColor = vec4(vCol.rgb * a * vCol.a, vCol.a * a); if (gl_FragColor.a < 0.003) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = o.order || 14;
    world.scene.add(mesh);
    const P = pos.array, S = sz.array, Cc = col.array, RT = rot.array;
    const out = { x: 0, y: 0, z: 0, w: 1, h: 1, r: 1, g: 1, b: 1, a: 0, rot: 0 };
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        out.a = 0;
        o.fn(i, t, out);
        P[i * 3] = out.x;
        P[i * 3 + 1] = out.y;
        P[i * 3 + 2] = out.z;
        S[i * 2] = out.w;
        S[i * 2 + 1] = out.h;
        Cc[i * 4] = out.r;
        Cc[i * 4 + 1] = out.g;
        Cc[i * 4 + 2] = out.b;
        Cc[i * 4 + 3] = out.a;
        RT[i] = out.rot;
      }
      pos.needsUpdate = sz.needsUpdate = col.needsUpdate = rot.needsUpdate = true;
    });
    return mesh;
  }
  /* tracer streams: [{from, to | dir, speed, rate, color, burst [on, off], len, width, phase, drop}]
     each round a bright streak along its flight; bursts of fire with pauses */
  function tracers(world, list) {
    const per = 14;
    const L = list.map((s) => {
      let dir = s.dir;
      let life = s.life;
      if (s.to) {
        const d = [s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]];
        const l = Math.hypot(d[0], d[1], d[2]);
        dir = [d[0] / l, d[1] / l, d[2] / l];
        life = life || l / (s.speed || 500);
      }
      return Object.assign({ speed: 500, rate: 10, len: 30, width: 2.2, bright: 5, life: life || 2 }, s, { dir, life, c: new T.Color(s.color || '#ffb050') });
    });
    const tmp = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
    parts2(world, {
      count: L.length * per,
      tex: 'glow',
      fn: (i, t, out) => {
        const si = Math.floor(i / per), s = L[si], j = i % per;
        const period = per / s.rate;
        const tt = t + (s.phase || 0) + j / s.rate;
        const k = Math.floor(tt / period);
        const age = tt - k * period;
        if (age > s.life) return;
        if (s.burst) {
          const cyc = s.burst[0] + s.burst[1];
          const fired = t + (s.phase || 0) - age;
          if ((((fired % cyc) + cyc) % cyc) > s.burst[0]) return;
        }
        const sp = s.spread == null ? 0.015 : s.spread;
        const dx = s.dir[0] + (hh(si * 31.7 + k * 7.7 + j) - 0.5) * sp, dy = s.dir[1] + (hh(si * 13.3 + k * 3.1 + j) - 0.5) * sp, dz = s.dir[2] + (hh(si * 5.9 + k * 9.3 + j) - 0.5) * sp;
        const d = s.speed * age;
        const drop = s.drop ? 4.9 * age * age : 0;
        out.x = s.from[0] + dx * d;
        out.y = s.from[1] + dy * d - drop;
        out.z = s.from[2] + dz * d;
        // orientation on screen: project the start and end of the streak
        a.set(out.x, out.y, out.z).applyMatrix4(world.camera.matrixWorldInverse);
        b.set(out.x - dx * s.len, out.y - dy * s.len, out.z - dz * s.len).applyMatrix4(world.camera.matrixWorldInverse);
        tmp.subVectors(a, b);
        const lxy = Math.hypot(tmp.x, tmp.y);
        out.w = Math.max(s.width, lxy);
        out.h = s.width;
        out.rot = Math.atan2(tmp.y, tmp.x);
        out.x -= dx * s.len * 0.5;
        out.y -= dy * s.len * 0.5;
        out.z -= dz * s.len * 0.5;
        const f = s.bright * Math.min(1, (s.life - age) * 4);
        out.r = s.c.r * f;
        out.g = s.c.g * f;
        out.b = s.c.b * f;
        out.a = 1;
      },
    });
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
        out.w = out.h = (f.speed || 40) * (o.glowSize || 3.5) * (0.6 + age);
        const c = cols[i];
        const gk = o.glowK == null ? 0.8 : o.glowK;
        out.r = c.r * k * gk;
        out.g = c.g * k * gk;
        out.b = c.b * k * gk;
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
    if (NF.__ssdbg && NF.__ssdbg.planes) return out;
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
      float n3 = vn(vP.xz * 0.02 + vP.y * 0.03 + vec2(0.0, uTime * 0.1));
      float edge = 1.0 - smoothstep(0.3 + 0.35 * n * uNoise, 1.0, abs(vD.y) + (n3 - 0.5) * 0.5 * uNoise);
      float a = vD.z * edge * mix(1.0, 0.35 + 0.9 * n * smoothstep(0.2, 0.7, n3 + 0.2), uNoise);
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
          S.subVectors(cam, P).cross(V);
          if (S.lengthSq() < 1e-8 * (V.lengthSq() + 1e-6) * (cam.distanceToSquared(P) + 1)) S.set(-V.z, 0, V.x);
          S.normalize().multiplyScalar(pt.w * 0.5);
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
    // canopy: a deep dome in 28 gores, seams and the apex vent darker, the skirt scalloped
    const NG = 28;
    const cg = new T.SphereGeometry(1, NG, 9, 0, TAU, 0, Math.PI * 0.47);
    cg.scale(1, 0.66, 1);
    const p = cg.attributes.position;
    const vc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const a = Math.atan2(z, x);
      if (y < 0.2) p.setY(i, y + Math.cos(a * NG) * 0.035);
      const g = (a / TAU + 1) * NG;
      const f = g - Math.floor(g);
      const seam = Math.min(f, 1 - f) < 0.08 ? 0.82 : 1;
      const panel = Math.floor(g) % 2 ? 0.93 : 1;
      const vent = y > 0.62 ? 0.7 : 1;
      const v = seam * panel * vent;
      vc[i * 3] = vc[i * 3 + 1] = vc[i * 3 + 2] = v;
    }
    cg.setAttribute('color', new T.BufferAttribute(vc, 3));
    cg.computeVertexNormals();
    const cm = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9, side: T.DoubleSide, emissive: new T.Color(o.glow || '#4a443a') });
    const canopy = new T.InstancedMesh(cg, cm, n);
    const NL = 8;
    const lines = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.018, 1, 3).translate(0, -0.5, 0), new T.MeshBasicMaterial({ color: o.lineCol || '#3a3a36' }), n * NL);
    // the jumper: smock, helmet, legs together, arms up to the risers (1.8 m, hands at the origin)
    const fig = [
      new T.CapsuleGeometry(0.2, 0.52, 3, 8).translate(0, -0.95, 0),
      new T.SphereGeometry(0.15, 10, 8).translate(0, -0.5, 0.02),
      new T.SphereGeometry(0.17, 10, 6, 0, TAU, 0, Math.PI * 0.55).translate(0, -0.47, 0.01),
      new T.CapsuleGeometry(0.085, 0.72, 3, 6).translate(-0.1, -1.62, 0.04),
      new T.CapsuleGeometry(0.085, 0.72, 3, 6).translate(0.1, -1.62, 0.04),
      new T.CapsuleGeometry(0.06, 0.5, 3, 6).rotateZ(0.35).translate(-0.2, -0.38, 0),
      new T.CapsuleGeometry(0.06, 0.5, 3, 6).rotateZ(-0.35).translate(0.2, -0.38, 0),
      new T.CapsuleGeometry(0.1, 0.14, 3, 6).translate(-0.1, -2.02, 0.07),
      new T.CapsuleGeometry(0.1, 0.14, 3, 6).translate(0.1, -2.02, 0.07),
    ];
    const figG = W3.mergeColor(fig, (i) => ['#5e604e', '#b08a6c', '#43453c', '#555848', '#555848', '#5e604e', '#5e604e', '#1e1c18', '#1e1c18'][i]);
    const body = new T.InstancedMesh(figG, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), n);
    const crate = new T.InstancedMesh(W3.mergeColor([new T.CylinderGeometry(0.24, 0.24, 1.6, 10).translate(0, -1.0, 0), new T.CylinderGeometry(0.26, 0.26, 0.12, 10).translate(0, -0.3, 0), new T.CylinderGeometry(0.26, 0.26, 0.12, 10).translate(0, -1.7, 0)], (i) => (i ? '#2a2c26' : '#4a4c3c')), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), n);
    for (const im of [canopy, lines, body, crate]) {
      im.frustumCulled = false;
      world.scene.add(im);
    }
    const c = new T.Color();
    const cargoCols = ['#a8483a', '#c8a44a', '#5a7a4a'];
    list.forEach((q, i) => {
      c.set(q.col || (q.cargo ? cargoCols[i % 3] : o.col || '#e2dccb'));
      if (!q.col && !q.cargo) c.multiplyScalar(0.94 + hh(i * 3.7) * 0.1);
      canopy.setColorAt(i, c);
    });
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    const m4 = new T.Matrix4(), qu = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0);
    const top = new T.Vector3(), bot = new T.Vector3(), dv = new T.Vector3(), lq = new T.Quaternion(), dn = new T.Vector3(0, -1, 0), ls = new T.Vector3();
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        const q = list[i];
        const age = t - (q.t0 || 0);
        const size = q.size || o.size || 3.6;
        if (age < 0 || (q.land != null && q.y - age * (q.fall || 5) < q.land)) {
          canopy.setMatrixAt(i, zero);
          body.setMatrixAt(i, zero);
          crate.setMatrixAt(i, zero);
          for (let k = 0; k < NL; k++) lines.setMatrixAt(i * NL + k, zero);
          continue;
        }
        const open = clamp(age / 1.2);
        const dr = q.drift || o.drift || [1, 0];
        const x = q.x + dr[0] * age + Math.sin(age * 0.8 + i) * 0.6;
        const y = q.y - age * (q.fall || o.fall || 5) - (1 - open) * 8;
        const z = q.z + dr[1] * age;
        // the man swings under his canopy like a pendulum; the canopy breathes as it fills
        const sw = Math.sin(age * 1.25 + i * 1.7) * 0.16 * (0.4 + 0.6 * open), sw2 = Math.cos(age * 0.95 + i) * 0.11;
        e.set(sw, hh(i * 5.1) * TAU + age * 0.05, sw2);
        qu.setFromEuler(e);
        const breathe = 1 + Math.sin(age * 2.3 + i) * 0.03 * open;
        const s = size * (0.15 + 0.85 * open);
        sc.set(s * breathe, s * (0.55 + 0.45 * open) / breathe, s * breathe);
        ps.set(x, y, z);
        m4.compose(ps, qu, sc);
        canopy.setMatrixAt(i, m4);
        const drop = size * 1.75;
        bot.set(0, -drop, 0).applyQuaternion(qu).add(ps);
        for (let k = 0; k < NL; k++) {
          const a = (k / NL) * TAU + 0.2;
          top.set(Math.cos(a) * s * 0.96, 0.03 * s, Math.sin(a) * s * 0.96).applyQuaternion(qu).add(ps);
          dv.subVectors(bot, top);
          const len = dv.length();
          lq.setFromUnitVectors(dn, dv.normalize());
          m4.compose(top, lq, ls.set(1, len, 1));
          lines.setMatrixAt(i * NL + k, m4);
        }
        m4.compose(bot, qu, ls.set(1, 1, 1));
        if (q.cargo) {
          crate.setMatrixAt(i, m4);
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
    const c = mkCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
    const R = W3.rng(o.seed || 7);
    const E = o.fire ? mkCanvas(S / 2, S / 2) : null, ge = E ? E.getContext('2d', { willReadFrequently: true }) : null;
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
      moon: { base: '#262a2c', f: ['#2a2e30', '#23272a', '#2e3234', '#212528', '#282a2a'], wood: '#121517', road: '#3a3a38', town: '#2e2c2a' },
      japan: { base: '#4a5238', f: ['#5a6a3e', '#4e5e36', '#6a7048', '#526238'], wood: '#2a3424', road: '#8a8474', town: '#5a5654' },
    }[o.pal || kind] || {};
    g.fillStyle = pal.base || '#4a5436';
    g.fillRect(0, 0, S, S);
    // field patchwork: rotated rectangles in blocks
    const nb = o.fieldsN || 900;
    for (let i = 0; i < nb; i++) {
      const fs = o.fieldScale || 1;
      const x = R() * S, y = R() * S, w = S * (0.01 + R() * 0.035) * fs, h = S * (0.006 + R() * 0.025) * fs, a = (R() - 0.5) * 0.5 + (o.grid ? 0 : R() * 0.4);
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
    tex.anisotropy = NF.__ssdbg && NF.__ssdbg.aniso != null ? NF.__ssdbg.aniso : 8;
    if (NF.__ssdbg && NF.__ssdbg.nomip) {
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
    }
    let etex = null;
    if (E) {
      etex = new T.CanvasTexture(E);
      etex.colorSpace = T.SRGBColorSpace;
    }
    // water is smooth: a roughness map so the moon or sun glints off rivers
    let rtex = null;
    if (o.rough && (o.rivers || []).length) {
      const RC = mkCanvas(S / 2, S / 2), rg = RC.getContext('2d', { willReadFrequently: true });
      rg.fillStyle = '#ffffff';
      rg.fillRect(0, 0, S / 2, S / 2);
      for (const rv of o.rivers) {
        rg.strokeStyle = o.roughWater || '#4a4a4a';
        rg.lineWidth = (rv.w || 10) / 2;
        rg.lineCap = 'round';
        rg.lineJoin = 'round';
        rg.beginPath();
        rv.pts.forEach(([u, v], k) => (k ? rg.lineTo((u * S) / 2, (v * S) / 2) : rg.moveTo((u * S) / 2, (v * S) / 2)));
        rg.stroke();
      }
      rtex = new T.CanvasTexture(RC);
    }
    return { tex, etex, rtex };
  }
  /* o: size, y, center [x,z], relief fn, kind, fire, seed, ... (see aerialTex) */
  function aerialGround(world, o) {
    if (NF.__ssdbg && NF.__ssdbg.aerial) return new T.Group();
    const { tex, etex, rtex } = aerialTex(o);
    const size = o.size || 30000;
    const seg = o.seg || 120;
    const geo = new T.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    if (o.relief) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, o.relief(p.getX(i) + (o.center ? o.center[0] : 0), p.getZ(i) + (o.center ? o.center[1] : 0)));
      geo.computeVertexNormals();
    }
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 1, roughnessMap: rtex, metalness: 0, emissiveMap: etex, emissive: etex ? new T.Color(o.fireCol || '#ff8040') : new T.Color('#000000'), emissiveIntensity: etex ? o.fireK || 2.5 : 0 });
    const m = new T.Mesh(geo, mat);
    m.position.set(o.center ? o.center[0] : 0, o.y || 0, o.center ? o.center[1] : 0);
    m.receiveShadow = !!o.shadows;
    world.scene.add(m);
    if (etex) world.on((t) => (mat.emissiveIntensity = (o.fireK || 2.5) * (0.85 + 0.15 * Math.sin(t * 3.1) * Math.sin(t * 1.7))));
    return m;
  }

  /* ================================================================== cloud layers seen from the air */
  const DECK_FS = `
    uniform float uTime, uCov, uScale, uSoft, uStr; uniform vec3 uLit, uDark, uSun, uGlow; uniform float uGlowK;
    varying vec3 vW;
    #include <fog_pars_fragment>
    ${NOISE}
    void main(){
      vec2 uv = vW.xz * uScale * vec2(1.0, uStr) + vec2(uTime * 0.002, 0.0);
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
    const U = Object.assign({ uTime: { value: 0 }, uStr: { value: o.stretch || 1 }, uCov: { value: o.cover == null ? 0.5 : o.cover }, uScale: { value: o.scale || 0.0009 }, uSoft: { value: o.soft || 0.22 }, uLit: { value: new T.Color(o.lit || '#d8dce0') }, uDark: { value: new T.Color(o.dark || '#6a727c') }, uSun: { value: new T.Vector3(...nrm(o.sun || [0.4, 0.5, -0.6])) }, uGlow: { value: new T.Color(o.glow || '#000000') }, uGlowK: { value: o.glowK || 0 } }, T.UniformsLib.fog);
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
      night: { sky: { zen: '#0c1422', mid: '#1c2a40', hor: '#3e5068', sunCol: '#aabcdc', sunAmt: 0.1, moon: 1, stars: 0.8, cloud: 0.45, cloudLit: '#4e5e78', cloudDark: '#141c2a', cloudSharp: 0.35 }, sun: [-0.35, 0.28, -1], key: 0.7, keyCol: '#9ab0d8', hemiS: '#3a4c6c', hemiG: '#0c1016', hemi: 0.75, fog: '#24324a', fogD: 0.00024, deep: '#03080e', sss: '#081820', foam: '#5a6a80', glitter: 0.6, sheen: 0.5, night: 1, grade: 'night' },
      darknight: { sky: { zen: '#080c14', mid: '#121a28', hor: '#26324a', sunCol: '#8a9ab8', sunAmt: 0.06, moon: 0, stars: 0.6, cloud: 0.7, cloudLit: '#2a3448', cloudDark: '#0c1018', cloudSharp: 0.4 }, sun: [-0.3, 0.3, -1], key: 0.4, keyCol: '#8a9cc0', hemiS: '#2a364e', hemiG: '#080a0e', hemi: 0.7, fog: '#18202e', fogD: 0.0003, deep: '#020508', sss: '#06101a', foam: '#4a5668', glitter: 0.5, sheen: 0.35, night: 1, grade: 'night' },
      nightstorm: { sky: { zen: '#0a0e14', mid: '#161e28', hor: '#2c3644', sunCol: '#7a8aa6', sunAmt: 0.06, moon: 0, stars: 0, cloud: 0.95, cloudLit: '#2a3240', cloudDark: '#0c1016', cloudSharp: 0.5 }, sun: [-0.3, 0.35, -1], key: 0.45, keyCol: '#8a9cc0', hemiS: '#2e3a4e', hemiG: '#080a0e', hemi: 0.8, fog: '#1c242e', fogD: 0.0005, deep: '#020508', sss: '#081216', foam: '#5a6674', glitter: 0.3, sheen: 0.5, night: 1, grade: 'storm' },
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
      if (y < 0.4 && !(o.beach != null && o.beach < 0)) tmp.copy(wet);
      else if (y < (o.beach || 2.5)) tmp.copy(sand).lerp(wet, clamp(1 - (y - 0.4) / 1.2) * 0.6);
      else {
        tmp.copy(veg).lerp(veg2, nz);
        tmp.lerp(sand, clamp(1 - (y - (o.beach || 2.5)) / 4) * 0.7);
        tmp.lerp(rock, clamp((slope - 0.25) * 2.5 + (y > (o.vegLine || 1e5) ? 1 : 0)));
      }
      if (o.colFn) o.colFn(x, z, y, tmp, nz, nz2);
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
    if (NF.__ssdbg && NF.__ssdbg.blocks) list = [];
    const m = new T.MeshStandardMaterial({ color: o.col || '#4a4640', roughness: 0.95 });
    const U = { uLit: { value: o.lit || 0 }, uWin: { value: new T.Color(o.win || '#ffb060') }, uFire: { value: o.fireWin || 0 }, uFireK: { value: o.fireK == null ? 1 : o.fireK }, uTime: { value: 0 } };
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
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uLit, uFire, uFireK, uTime; uniform vec3 uWin;\nfloat bh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float vert = 1.0 - abs(vWn.y);
          vec2 f = abs(vWn.x) > abs(vWn.z) ? vec2(vWp.z, vWp.y) : vec2(vWp.x, vWp.y);
          vec2 cell = floor(f / vec2(3.2, 3.1));
          vec2 fr = fract(f / vec2(3.2, 3.1));
          float win = step(0.36, fr.x) * step(fr.x, 0.66) * step(0.34, fr.y) * step(fr.y, 0.78) * step(1.5, vWp.y) * vert;
          float r = bh(vec3(cell, floor(vWp.x * 0.02) + floor(vWp.z * 0.021)));
          float lit = step(1.0 - uLit, r);
          float r2 = fract(r * 7.13);
          float fire = step(1.0 - uFire, r2) * step(0.5, fract(r * 13.7 + floor(vWp.y / 3.1) * 0.37));
          float fl = 0.55 + 0.45 * sin(uTime * (5.0 + r * 9.0) + r * 40.0) * sin(uTime * (3.1 + r2 * 5.0) + r2 * 20.0);
          diffuseColor.rgb *= mix(1.0, 0.3, win);
          totalEmissiveRadiance += uWin * win * lit * (0.5 + 0.5 * r) + vec3(1.0, 0.32, 0.07) * win * fire * fl * (0.8 + 1.2 * r2) * uFireK;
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
    const tp = typeof tg === 'function' ? tg : tg && tg.path ? (t) => { const q = tg.path(t); return [q.x, 0, q.z]; } : () => tg;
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
    if (ctx.fires.length > 40 && w.camFn) {
      const cam = new T.PerspectiveCamera();
      w.camFn((w.dur || 10) * 0.5, cam);
      const cp = cam.position;
      for (const f of ctx.fires) if (!f.at && !f.light && Math.hypot(f.x - cp.x, f.z - cp.z) > (o.liteR || 380)) f.lite = true;
    }
    const fullF = ctx.fires.filter((f) => !f.lite), liteF = ctx.fires.filter((f) => f.lite);
    if (fullF.length) fire(w, fullF, { lights: o.fireLights == null ? 3 : o.fireLights });
    if (liteF.length) fire(w, liteF, { per: 4, embers: false, lights: 0 });
    if (ctx.smokes.length) smoke(w, ctx.smokes, { per: o.smokePer || 20, sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, sunK: ctx.night ? 0.25 : 0.9, wind: o.wind });
    if (ctx.plumes.length) {
      const pc = o.plumeCol || (ctx.night ? { dark: '#040405', lit: '#1a1818', amb: '#101418' } : { dark: '#0e0d0c', lit: L.plumeLit || '#6a645c', amb: '#202428' });
      const fireP = ctx.plumes.filter((q) => q.fire), plainP = ctx.plumes.filter((q) => !q.fire);
      if (fireP.length) plume(w, fireP, Object.assign({ fire: ctx.night ? '#e0501a' : '#5a2410' }, pc));
      if (plainP.length) plume(w, plainP, pc);
    }
    if (ctx.guns.length) gunfire(w, ctx.guns, { sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, flash: o.gunFlash });
    if (ctx.booms.length) blasts(w, ctx.booms, { night: ctx.night, sunDir: L.sun, sunCol, amb: ctx.night ? '#2a3040' : amb, power: o.boomPower });
    if (ctx.cols.length) columns(w, ctx.cols, { col: o.colCol || (ctx.night ? '#6a7688' : '#c4c8c8'), shade: ctx.night ? 0.45 : 0.6, sunDir: o.colShade ? L.sun : null });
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
          if (E.expoAt && shot.grade) {
            if (shot.grade.__e0 == null) shot.grade.__e0 = shot.grade.exposure;
            shot.grade.exposure = shot.grade.__e0 * E.expoAt(t, dur);
          }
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
      const ctx = seaCtx(C, 'nightstorm', { sky: { hor: '#3a4656', mid: '#1e2836', cloudLit: '#3e4a5e' }, fog: '#36404c', fogD: 0.0013, key: 0.5 }, { fov: 22, ocean: { amp: 0.8, len: 1.3, caps: 0.4, foam: 0.7, glitter: 0.2, sheen: 0.35 } });
      const w = ctx.world;
      // the liner broadside on, far off in the blizzard, listing, her lights failing
      const [lin] = ships(ctx, [{ type: 'gustloff', x: 20, z: -470, hd: 0.95, speed: 0.2, list: -0.38, lit: 1, wake: false, sit: 0.5, sink: { t0: 0, dur: d * 2.2, roll: -0.16, bow: -0.05, depth: 3.5, ease: 'lin' }, o: { sup: '#6a6e72', color: '#3e4246' } }]);
      w.on((t) => lin.m.userData.setLit((0.6 + 0.15 * Math.sin(t * 13) * Math.sin(t * 3.1)) * (1 - 0.85 * sstep(d * 0.45, d * 0.75, t))));
      ctx.fires.push({ at: onShip(lin, 72, 24.5, 0), size: 0.5, k: 1, light: false, col: '#fff0d0' });
      // distress flares hanging over her, drifting down
      for (let k = 0; k < 4; k++) ctx.flares.push({ t0: -10 + k * (d / 3.2), x: -110 + k * 80, y0: 190 + (k % 3) * 35, z: -330 - (k % 2) * 60, fall: 3.2, life: 30, size: 0.8 });
      // a boat pulling away from her, rafts and wreckage near us
      const KB = Arch(w);
      KB.box('wood', 7.5, 1.0, 2.2, 0, -0.4, 0, 0, '#4a4640');
      KB.box('wood', 2.2, 0.8, 1.2, 1, 0.4, 0, 0, '#2a2826');
      const boat = new T.Group();
      w.scene.add(boat);
      for (const m of KB.flush()) {
        w.scene.remove(m);
        boat.add(m);
      }
      w.on((t) => {
        const x = -90 + t * 0.8, z = -300;
        boat.position.set(x, seaH(w.sea, x, z, t) - 0.1, z);
        boat.rotation.set(Math.sin(t * 0.9) * 0.12, 0.5, Math.sin(t * 1.3) * 0.08);
      });
      // blizzard: close snow driving across, and a deeper curtain of it
      const vd = [18 - 40, -470 - 60], vl = Math.hypot(vd[0], vd[1]);
      blizzard(w, { count: 6500, near: 3.5, far: 60, wind: 12, fall: 2.4, size: 0.03, streak: 6, bright: 0.75, dir: [vd[0] / vl, vd[1] / vl] });
      blizzard(w, { count: 4000, near: 40, far: 420, wind: 12, fall: 2.4, size: 0.26, streak: 3, bright: 0.2, dir: [vd[0] / vl, vd[1] / vl] });
      camKeys(w, [{ t: 0, p: [40, 2.4, 60], l: [18, 14, -470], fov: 22 }, { t: 1, p: [36, 2.3, 52], l: [14, 12, -470], fov: 20.5 }], { bob: 0.5 });
      return finish(ctx, { flarePower: 1.4e5, flareWater: 0.2 });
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
    gradeO: { htint: [0.035, 0.016, -0.012], exposure: 0.92, sat: 0.62 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.62, 0.24, -0.75], key: 2.8, keyCol: '#ffe2b8', sky: { zen: '#34485e', mid: '#6e8090', hor: '#b0a898', sunCol: '#ffd8a8', sunAmt: 0.55, cloud: 0.5, cloudLit: '#d0c4b4', cloudDark: '#62666c', cirrus: 0.2 }, fog: '#9e9c94', fogD: 0.0002, deep: '#0e2226', sss: '#20403a', glitter: 0.6 }, { fov: 32, ocean: { amp: 0.14, len: 0.6, foam: 0.1, rip: 0.5, R: 6000 } });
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
      vec2 q = vec2(v * 2.2, s * asp * 2.0 - uTime * 0.12) + seed * 7.3;
      float n = fbm5(q * 1.1);
      float n2 = fbm5(q * 2.6 + vec2(3.0, -uTime * 0.08));
      float bil = n * 0.65 + n2 * 0.35;
      float edge = abs(v) * (0.9 + 0.2 * s) + (bil - 0.5) * 1.1;
      float a = 1.0 - smoothstep(0.45, 0.95, edge);
      a *= smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.72, 1.0, s + (n - 0.5) * 0.35));
      a *= vD.z;
      // billows catch the light on one side and on their tops
      float lit = clamp(0.4 + v * 0.3 + (n2 - n) * 1.6 + (bil - 0.5) * 0.8, 0.0, 1.0);
      vec3 c = mix(uDark, uLit, lit * lit) + uAmb * 0.12;
      c += uFire * exp(-s * 12.0) * (0.3 + 1.0 * n2) * (1.0 - abs(v) * 0.7);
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
    const lp = new Float32Array(list.length * 6);
    const ms = list.map((b, i) => {
      const m = new T.Mesh(geo, M);
      m.position.set(b.x, b.y, b.z);
      m.rotation.y = o.hd == null ? 0.4 : o.hd;
      world.scene.add(m);
      return m;
    });
    const lg = new T.BufferGeometry();
    const la = new T.BufferAttribute(lp, 3);
    la.setUsage(T.DynamicDrawUsage);
    lg.setAttribute('position', la);
    const lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#1a1a1a', transparent: true, opacity: 0.5 }));
    lines.frustumCulled = false;
    world.scene.add(lines);
    world.on((t) => {
      ms.forEach((m, i) => {
        const b = list[i];
        const base = b.at ? b.at(t) : [b.x + (b.cx || 0), b.base || 0, b.z + (b.cz || 0)];
        const x = b.at ? base[0] - 20 : b.x, z = b.at ? base[2] + 10 : b.z;
        const y = b.y + Math.sin(t * 0.5 + i) * 1.2;
        m.position.set(x, y, z);
        lp.set([x, y - 3, z, base[0], base[1], base[2]], i * 6);
      });
      la.needsUpdate = true;
    });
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
    if (o.light !== false) pointLight(ctx.world, { at, col: o.col || '#ffb060', power: o.power || 400, k: kf, water: o.water == null ? 0.3 : o.water });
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
    gradeO: { exposure: 1.3, lift: [0.014, 0.02, 0.026], stint: [-0.004, 0.006, 0.014] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { glitter: 0.35, sky: { aurora: 0.12, aurCol: '#3ab884', zen: '#060a12', mid: '#101c26', hor: '#1e2e36', stars: 1.1, cloud: 0.22, cloudLit: '#1e2a30', cloudDark: '#060a0c' }, sun: [0.12, 0.3, -1], key: 0.5, keyCol: '#9ab0c4', fog: '#0e161c', fogD: 0.00022, hemiS: '#2a3a46', hemi: 0.85, rim: 0.3, rimCol: '#6a9ab0', rimDir: [0.1, 0.3, -1] }, { fov: 32, ocean: { amp: 0.22, len: 0.8, foam: 0.08, hor: '#243e44', mid: '#10202a', sunCol: '#7aa8a0', sheen: 0.6, glitter: 0.35 } });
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
      camKeys(w, [{ t: 0, p: [-40, 9, -480], l: [130, 14, -915], fov: 32 }, { t: 1, p: [-20, 8.5, -520], l: [135, 12, -915], fov: 30 }], { bob: 0.2 });
      return finish(ctx, { beamO: { amt: 0.16 } });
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
      const hf = (x, z) => { const isl = 21 - Math.max(0, Math.hypot(x * 0.8, z - 40) - 60) * 0.35; const far = (-(z + 560)) * 0.25 + (W3.fbm(x * 0.004, z * 0.004, 4) - 0.4) * 70; return Math.max(isl, Math.min(far, 180)); };
      land(w, { h: hf, size: 5000, seg: 160, center: [0, -600], veg: '#1e2620', veg2: '#262c24', rock: '#4a4844', snow: '#aab2bc', snowLine: 25, beach: 1 });
      w.height = (x, z) => Math.max(0, hf(x, z));
      W3.trees(w, { kind: 'conifer', snow: true, count: 700, seed: 9, x0: -1500, x1: 1500, z0: -1300, z1: -610, scale: 1.5, density: 0.6, noImpostors: false });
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
      const [blu] = ships(ctx, [{ type: 'hipper', x: -520, z: -320, hd: 0.02, speed: 4.2, sink: { t0: d * 0.4, dur: d * 1.4, roll: 0.55, depth: 4, ease: 'lin' } }]);
      // the old gun fires beside the camera: a hard flash that must not white out the whole frame
      const flashes = [0.2, 0.26, 0.47].map((f) => f * d);
      for (const tf of flashes) ctx.guns.push({ t: tf, at: () => [-7 - Math.sin(0.25) * 11, 23.3, -4 - Math.cos(0.25) * 11], dir: [-0.25, 0.05, -1], size: 8, flash: 0.5 });
      ctx.booms.push({ t: d * 0.22, at: onShip(blu, 30, 16, 0), size: 26 }, { t: d * 0.28, at: onShip(blu, -20, 12, 0), size: 22 }, { t: d * 0.52, at: onShip(blu, 5, 6, 10), size: 30 });
      ctx.cols.push({ t: d * 0.62, at: onShip(blu, -40, 0, 12), size: 20, h: 70 });
      fireOn(ctx, blu, 0.15, 14, 0, 9, d * 0.23, { rise: 280, light: true });
      fireOn(ctx, blu, -0.1, 10, 2, 7, d * 0.3, { rise: 200 });
      camKeys(w, [{ t: 0, p: [6, 24.4, 1], l: [-260, 12, -330], fov: 38 }, { t: 1, p: [8, 24.2, 0], l: [-120, 12, -330], fov: 36 }], { hand: 0.6, shake: 1.2 });
      return finish(ctx, { gunFlash: 0.5 });
    },
  });
  NAV('1940-04#4', {
    grade: 'storm',
    gradeO: { exposure: 1.08 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'storm', { fog: '#7a8288', fogD: 0.00055, sky: { hor: '#8a9298', mid: '#5a646c' } }, { fov: 32, ocean: { amp: 0.7, len: 0.8, caps: 0.2, foam: 0.5 } });
      const w = ctx.world;
      fjord(w, { w: 700, height: 900, rise: 700, snowLine: 180, seed: 6, vegAmt: 0.55, veg: '#1a201a', rock: '#3a3a38', rock2: '#262624', vegLine: 260, end: true, z1: -9000, haze: 0.00022 });
      const F = ships(ctx, [
        { type: 'tribal', x: -30, z: -170, hd: Math.PI / 2 + 0.06, speed: 15 },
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
      ctx.plumes.push({ x: 700, y: 0, z: -900, h: 1500, w0: 240, w1: 1300, bend: [-2600, -800], alpha: 0.96, pow: 0.55 });
      ctx.plumes.push({ x: 1100, y: 0, z: -700, h: 1100, w0: 160, w1: 800, bend: [-1900, -600], alpha: 0.9, pow: 0.55 });
      for (let k = 0; k < 3; k++) ctx.booms.push({ t: d * (0.25 + k * 0.28), x: -300 + k * 380, y: 0, z: -300 - k * 100, size: 10, smoke: 0.3 });
      for (let k = 0; k < 3; k++) ctx.cols.push({ t: d * (0.25 + k * 0.28), x: -300 + k * 380, z: -300 - k * 100, size: 12, h: 45 });
      const planes = [0, 1].map((k) => mk('stuka', [[-6 + k * 5, -1800 + k * 300, 900, -2000], [8 + k * 5, 200 + k * 200, 700 - k * 100, -1300], [20 + k * 5, 2200, 900, -900]]));
      fly(w, planes);
      camKeys(w, [{ t: 0, p: [-100, 12, 95], l: [10, 2, -80], fov: 38 }, { t: 1, p: [-92, 11, 80], l: [20, 3, -80], fov: 36 }], { hand: 0.6 });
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
      camKeys(w, [{ t: 0, p: [-160, 10, -380], l: [0, 70, -1100], fov: 34 }, { t: 1, p: [-120, 9, -420], l: [40, 70, -1100], fov: 32 }], { bob: 0.2 });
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
        { type: 'roma', x: -300, z: -640, hd: 0.25, speed: 0, wake: false, sink: { t0: d * 0.46, dur: d * 1.8, roll: 0.3, depth: 5, ease: 'lin' } },
        { type: 'roma', x: 260, z: -780, hd: 0.2, speed: 0, wake: false },
        { type: 'cruiser', x: 700, z: -620, hd: 0.3, speed: 0, wake: false },
      ]);
      ctx.cols.push({ t: d * 0.45, at: onShip(F[0], 30, 0, 20), size: 24, h: 100 });
      ctx.booms.push({ t: d * 0.45, at: onShip(F[0], 30, 2, 18), size: 18, smoke: 0.4 });
      balloons(w, [[-900, 260, -1300], [-300, 300, -1600], [300, 280, -1450], [900, 320, -1700], [1500, 260, -1200], [-1500, 300, -1500]].map(([x, y, z]) => ({ x, y, z })), { col: '#5a5e62' });
      for (let k = 0; k < 5; k++) ctx.flares.push({ t0: -14 + k * 4, x: 400 + k * 200, y0: 420, z: -1100 - (k % 2) * 200, fall: 3, life: 45, size: 1.1 });
      const planes = [];
      for (let k = 0; k < 3; k++) {
        const t0 = -2 + k * (d / 3.2);
        planes.push(mk('swordfish', [[t0, 60 - k * 30, 60, 260 - k * 10], [t0 + 3, 20 - k * 20, 14, 40], [t0 + 8, -200 + k * 60, 10, -400], [t0 + 12, -300 + k * 60, 40, -760], [t0 + 20, -400, 260, -1300]], { scheme: 'rafcoastal' }));
      }
      fly(w, planes);
      for (let k = 0; k < 14; k++) {
        const x = -1500 + hh(k * 1.3) * 3000, z = -1300 - hh(k * 2.1) * 500;
        ctx.trs.push({ from: [x, 5, z], to: [x + (hh(k * 3) - 0.5) * 900, 300 + hh(k * 5) * 500, z + 600], speed: 500, rate: 8, color: ['#ff6a3a', '#ffd070', '#ff4020', '#ffe0a0'][k % 4], burst: [1 + hh(k) * 2, 0.8 + hh(k * 7)], phase: k, len: 20, bright: 7 });
      }
      camKeys(w, [{ t: 0, p: [60, 4, 120], l: [-60, 30, -700], fov: 36 }, { t: 1, p: [40, 3.8, 80], l: [-40, 30, -700], fov: 34 }], { bob: 0.2 });
      return finish(ctx, { flarePower: 2.5e5 });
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
      lightsAt(w, [[-900, 8, -1850], [-860, 10, -1900], [-820, 7, -1870], [-300, 12, -1950], [420, 9, -1880], [460, 14, -1920], [490, 11, -1900]].map(([x, y, z]) => ({ x, y, z })), { size: 26, k: 0.9 });
      const [boat] = ships(ctx, [{ type: 'schooner', x: -4, z: -52, hd: 0.8, speed: 1.1, o: {} }]);
      deckCrowd(ctx, boat, Array.from({ length: 34 }, (_, i) => [-11 + (i % 12) * 1.9, 2.3, ((i / 12) | 0) * 1.5 - 1.5 + (hh(i) - 0.5) * 0.5]), { V: civV(6) });
      lantern(ctx, onShip(boat, 5, 12.5, 0), { power: 900, k: (t) => (t < d * 0.68 ? 0.85 + 0.15 * Math.sin(t * 17) : t < d * 0.72 ? (Math.sin(t * 60) > 0 ? 0.6 : 0.1) : 0) });
      rain(w, { count: 2600, box: 50 });
      lightning(w, { dur: d + 2, seed: 11, power: 2.2 });
      camKeys(w, [{ t: 0, p: [18, 1.8, -10], l: [-4, 5, -52], fov: 38 }, { t: 1, p: [15, 1.7, -16], l: [-2, 4, -52], fov: 36 }], { bob: 0.9 });
      return finish(ctx);
    },
  });

  /* spray bursting over a bow in a heavy sea */
  function bowSpray(ctx, rec, o = {}) {
    const tmp = new T.Vector3();
    W3.particles(ctx.world, {
      count: 40,
      tex: 'puff',
      order: 11,
      fn: (i, t, out) => {
        const per = o.period || 2.2;
        const cyc = Math.floor((t + hh(i >> 3) * per) / per);
        const age = (t + hh(i >> 3) * per) % per;
        if (age > 1.6) return;
        const L = rec.m.userData.L, B = rec.m.userData.B;
        const side = (i % 2 ? 1 : -1) * (0.4 + hh(i + cyc) * 0.8);
        tmp.set(L * 0.42, 0.5, side * B * 0.5);
        rec.m.localToWorld(tmp);
        const up = age * (6 + hh(i * 3 + cyc) * 5) - 4.9 * age * age;
        out.x = tmp.x + (hh(i * 5 + cyc) - 0.5) * 4 + age * 3;
        out.y = tmp.y + up;
        out.z = tmp.z + side * age * 3;
        out.w = out.h = (o.size || 2.5) * (0.6 + age);
        const c = ctx.world.foamRGB || [0.7, 0.72, 0.74];
        out.r = c[0];
        out.g = c[1];
        out.b = c[2];
        out.a = (1 - age / 1.6) * 0.7;
        out.rot = hh(i) * TAU;
      },
    });
  }
  NAV('1941-03#5', {
    grade: 'night',
    gradeO: { exposure: 1.3 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { hor: '#1e2838', mid: '#10161f', cloud: 0.5 }, fogD: 0.0002, key: 0.35 }, { fov: 36, ocean: { amp: 0.35, len: 0.9, foam: 0.25 } });
      const w = ctx.world;
      const hd = 0.2, v = 8;
      const F = ships(ctx, [
        { type: 'warspite', x: 0, z: 0, hd, speed: v },
        { type: 'hipper', x: -520, z: -1500, hd: Math.PI - 0.15, speed: 2.5, o: { sup: '#8a8e90' } },
        { type: 'hipper', x: 380, z: -1650, hd: Math.PI - 0.1, speed: 2.5, o: { sup: '#8a8e90' } },
        { type: 'destroyer', x: -300, z: -300, hd, speed: v },
      ]);
      const [ws, z1, z2, dd] = F;
      const on = (t) => sstep(d * 0.12, d * 0.14, t);
      ctx.beams.push({ from: onShip(dd, 12, 14, 0), target: (t) => { const q = z1.path(t); return [q.x, 10, q.z]; }, on, spot: 3e6, len: 1600, r: 20, jitter: 0.002 });
      ctx.beams.push({ from: onShip(ws, 20, 30, 6), target: (t) => { const q = z2.path(t); return [q.x, 10, q.z]; }, on: (t) => sstep(d * 0.15, d * 0.17, t), spot: 3e6, len: 2000, r: 22, jitter: 0.002 });
      // (the camera is on Warspite's own deck: her flashes are scaled so they do not fill the frame)
      salvos(ctx, ws, { target: z2, t0: d * 0.26, every: d * 0.22, size: 24, flight: 2, spread: 60, nSplash: 2, splashSize: 18, splashH: 80, ripple: 0.05 });
      salvos(ctx, dd, { target: z1, t0: d * 0.3, every: 2.6, size: 14, flight: 1.5, spread: 60, splashSize: 8, splashH: 30 });
      for (const [rec, t0] of [[z2, 0.34], [z2, 0.56], [z1, 0.45], [z1, 0.7]]) ctx.booms.push({ t: d * t0, at: onShip(rec, (hh(t0 * 7) - 0.5) * 80, 10, 0), size: 26 });
      fireOn(ctx, z2, 0.1, 12, 0, 10, d * 0.35, { rise: 300 });
      fireOn(ctx, z1, -0.1, 10, 0, 9, d * 0.46, { rise: 280 });
      camKeys(w, [{ t: 0, p: [-12, 27, 10], l: [-60, 8, -1500], fov: 38 }, { t: 1, p: [-10, 27, 8], l: [0, 8, -1500], fov: 36 }], { hand: 0.4, shake: 1.5, follow: (t) => { const q = ws.path(t); return [q.x, 0, q.z]; } });
      return finish(ctx, { gunFlash: 0.5, beamO: { amt: 0.14 } });
    },
  });
  NAV('1941-04#4', {
    grade: 'night',
    gradeO: { exposure: 1.28 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [0.12, 0.22, -1], key: 0.8, sky: { cloud: 0.35, hor: '#40506a' }, fog: '#1e2838', fogD: 0.00022 }, { fov: 34, ocean: { amp: 0.18, len: 0.6, foam: 0.2 } });
      const w = ctx.world;
      const hf = (x, z) => { const d0 = z + 20; let h = d0 * 0.03 - 0.9; if (d0 > 60) h += (d0 - 60) * 0.08 + (W3.fbm(x * 0.01, z * 0.01, 3) - 0.3) * 10; return h; };
      land(w, { h: hf, size: 3000, seg: 160, center: [0, 500], sand: '#6a6250', wet: '#3a3630', veg: '#2e3424', veg2: '#3a3a2c', beach: 2.5 });
      w.height = hf;
      W3.trees(w, { kind: 'broadleaf', count: 220, seed: 4, x0: -700, x1: -120, z0: 70, z1: 400, scale: 0.8, density: 0.7 });
      wadingLines(ctx, [{ x: -40, z0: 40, zEnd: -38, n: 34 }, { x: 10, z0: 44, zEnd: -46, n: 36 }, { x: 60, z0: 38, zEnd: -34, n: 30 }], { army: 'uk' });
      ships(ctx, [
        { type: 'smallboat', x: -36, z: -52, hd: 1.4, speed: 0, wake: false },
        { type: 'lifeboat', x: 14, z: -60, hd: 1.7, speed: 0, wake: false },
        { type: 'smallboat', x: 62, z: -48, hd: 1.9, speed: 0.5 },
        { type: 'destroyer', x: -500, z: -800, hd: 0.2, speed: 0, wake: false },
        { type: 'destroyer', x: 380, z: -1000, hd: -0.1, speed: 0, wake: false },
        { type: 'liner', x: 1500, z: -1900, hd: 0.3, speed: 0, wake: false },
      ]);
      // burning lorries among the olive trees
      for (const [x, z] of [[-260, 110], [-190, 150], [-330, 170]]) {
        const tk = W3.truck();
        tk.position.set(x, hf(x, z), z);
        tk.rotation.y = hh(x) * 6;
        tk.traverse((m) => m.isMesh && m.material && (m.material = m.material.clone(), m.material.color.multiplyScalar(0.3)));
        w.scene.add(tk);
        ctx.fires.push({ x, y: hf(x, z) + 1.5, z, size: 3.5, light: 3000, water: 0.4 });
        ctx.plumes.push({ x, y: hf(x, z) + 3, z, h: 160, w0: 6, w1: 45, bend: [60, -30], fire: true, alpha: 0.85 });
      }
      camKeys(w, [{ t: 0, p: [-70, 4.5, 75], l: [0, 1, -500], fov: 36 }, { t: 1, p: [-60, 4.2, 65], l: [20, 1, -500], fov: 34 }], { hand: 0.5 });
      return finish(ctx);
    },
  });
  NAV('1941-05#4', {
    grade: 'dawn',
    gradeO: { exposure: 1.02, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'dawn', { sun: [0.75, 0.04, -0.65], key: 1.6, sky: { zen: '#202a3a', mid: '#4e5462', hor: '#a88878', cloud: 0.62, cloudLit: '#a89090', cloudDark: '#3a3a44', sunAmt: 0.9 }, fog: '#6a6a70', fogD: 0.0002, deep: '#0a141a', sss: '#1e2a2c' }, { fov: 30, ocean: { amp: 0.95, len: 1.3, caps: 0.2, foam: 0.5 } });
      const w = ctx.world;
      const hdH = Math.PI / 2 + 0.3, v = 14;
      const F = ships(ctx, [
        { type: 'hood', x: -300, z: -1250, hd: hdH, speed: v, sink: { t0: d * 0.42, dur: d * 0.5, bow: 0.7, roll: 0.3, depth: 40 } },
        { type: 'kgv', x: 180, z: -320, hd: hdH, speed: v },
        { type: 'bismarck', x: -4800, z: -8200, hd: Math.PI + 0.1, speed: 14 },
        { type: 'hipper', x: -3600, z: -8600, hd: Math.PI + 0.1, speed: 14 },
      ]);
      const [hood, pow, bis, pe] = F;
      salvos(ctx, hood, { target: bis, t0: 0.4, every: 4, size: 45, splash: false });
      salvos(ctx, pow, { target: bis, t0: 1.6, every: 4.4, size: 45, splash: false });
      salvos(ctx, bis, { target: hood, t0: 0.2, every: 3.2, size: 60, flight: 4, spread: 200, nSplash: 4, splashSize: 18, splashH: 110 });
      salvos(ctx, pe, { target: hood, t0: 1.3, every: 3.8, size: 40, flight: 4, spread: 160, splashSize: 12, splashH: 70 });
      ctx.booms.push({ t: d * 0.4, at: onShip(hood, -50, 20, 0), size: 130, smoke: 1, rise: 10, life: 22, flash: 1 });
      ctx.plumes.push({ at: onShip(hood, -40, 5, 0), h: 1300, w0: 150, w1: 500, bend: [260, -120], k: (t) => sstep(d * 0.4, d * 0.46, t), grow: (t) => sstep(d * 0.4, d * 0.62, t), alpha: 0.95, pow: 0.5 });
      fireOn(ctx, hood, -0.15, 12, 0, 18, d * 0.4, { rise: 400, plume: false });
      camKeys(w, [{ t: 0, p: [60, 9, 60], l: [-420, 60, -1500], fov: 30 }, { t: 1, p: [70, 9, 30], l: [-400, 80, -1500], fov: 29 }], { bob: 0.4, follow: (t) => [Math.cos(hdH) * v * t, 0, -Math.sin(hdH) * v * t] });
      snow(w, { count: 1200, box: 60, wind: 4, bright: 0.6 });
      return finish(ctx);
    },
  });
  NAV('1941-08#6', {
    grade: 'fog',
    gradeO: { exposure: 1.04 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'fog', { fogD: 0.0022, fog: '#8c9294', sky: { hor: '#9aa0a2' } }, { fov: 36, ocean: { amp: 0.04, len: 0.3, foam: 0.02, rip: 0.6, deep: '#1c2624', sss: '#24302c' } });
      const w = ctx.world;
      // far bank, the quay, sheds and cranes
      shore(w, { z: -600, dir: -1, slope: 0.03, hills: 8, size: 6000, seg: 90, center: [0, -2500], veg: '#3a4234', veg2: '#2e3628' });
      const qm = woodMat('#5a4a3a');
      const deck = new T.Mesh(new T.BoxGeometry(260, 1.2, 24), qm);
      deck.position.set(0, 1.6, 14);
      deck.receiveShadow = true;
      w.scene.add(deck);
      for (let x = -120; x <= 120; x += 6) {
        const pile = new T.Mesh(new T.CylinderGeometry(0.3, 0.35, 5, 8), qm);
        pile.position.set(x, -0.8, 2.2);
        w.scene.add(pile);
      }
      for (const x of [-60, -20, 30, 70]) {
        const b = new T.Mesh(new T.CylinderGeometry(0.35, 0.4, 0.7, 10), new T.MeshStandardMaterial({ color: '#1e1e1e', roughness: 0.6, metalness: 0.5 }));
        b.position.set(x, 2.5, 3.5);
        w.scene.add(b);
      }
      blocks(w, [{ x: -60, z: 40, w: 50, d: 16, h: 9, y: 2 }, { x: 10, z: 42, w: 40, d: 18, h: 11, y: 2 }, { x: 80, z: 40, w: 46, d: 16, h: 8, y: 2 }], { col: '#4a3e32', roofs: true, roofCol: '#2e2a26' });
      crane(w, -10, 2.2, 10, Math.PI / 2 + 0.3, { h: 18, jib: 22, lift: 0.5, col: '#262422' });
      crane(w, 60, 2.2, 10, Math.PI / 2 - 0.2, { h: 18, jib: 22, lift: 0.4, col: '#262422' });
      // crates landed on the quay
      for (const [x, z, s] of [[-40, 12, 1], [-37, 13.5, 0.8], [-38.5, 12.6, 0.9], [25, 11, 1], [28, 12.5, 1.1]]) {
        const crate = new T.Mesh(new T.BoxGeometry(2.4 * s, 1.6 * s, 1.8 * s), woodMat('#6a5a44'));
        crate.position.set(x, 2.2 + 0.8 * s, z);
        crate.rotation.y = x * 0.1;
        w.scene.add(crate);
      }
      if (W3.peopleReady()) {
        const V = civV(5, { army: 'worker', pal: { tunic: '#3a3a36', trousers: '#2e2e2c' }, hat: 'flatcap' });
        crowdOnLand(ctx, V, [[-30, 2.2, 8, Math.PI], [-27, 2.2, 9, Math.PI + 0.3], [-24, 2.2, 7.5, Math.PI - 0.2], [16, 2.2, 8, Math.PI + 0.1], [19, 2.2, 9, Math.PI], [22, 2.2, 7, Math.PI + 0.4], [44, 2.2, 9, Math.PI - 0.1]]);
      }
      ships(ctx, [
        { type: 'merchant', x: -140, z: -90, hd: 0, speed: 2.2, o: { color: '#343230' } },
        { type: 'merchant', x: -460, z: -150, hd: 0, speed: 2.2 },
        { type: 'liberty', x: -760, z: -110, hd: 0, speed: 2.2 },
        { type: 'destroyer', x: 60, z: -300, hd: 0.05, speed: 2.5 },
        { type: 'corvette', x: -1000, z: -260, hd: 0, speed: 2.5 },
      ]);
      camKeys(w, [{ t: 0, p: [-44, 5.2, 22], l: [30, 6, -140], fov: 38 }, { t: 1, p: [-38, 5.0, 20], l: [60, 6, -140], fov: 36 }], { hand: 0.5 });
      return finish(ctx);
    },
  });

  NAV('1941-10#3', {
    grade: 'night',
    gradeO: { exposure: 1.3 },
    make(C) {
      const d = C.dur;
      const fx = -900, fz = -3300;
      const ctx = seaCtx(C, 'darknight', { sky: { glow: 0.55, glowCol: '#ff6a24', glowDir: [fx / 3420, 0, fz / 3420], glowUp: 0.18, hor: '#1a2230', cloud: 0.6, cloudLit: '#242c3a' }, fogD: 0.00018 }, { fov: 32, ocean: { amp: 0.6, len: 1.1, foam: 0.3 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'merchant', x: fx, z: fz, hd: 0.3, speed: 0, list: 0.12, wake: false },
        { type: 'fletcher', x: 160, z: -560, hd: Math.PI * 0.62, speed: 9, turn: 0.012 },
        { type: 'merchant', x: -1900, z: -2400, hd: 0.1, speed: 4 },
        { type: 'merchant', x: -300, z: -2600, hd: 0.1, speed: 4 },
        { type: 'tanker', x: 700, z: -2300, hd: 0.1, speed: 4 },
        { type: 'merchant', x: 1500, z: -2700, hd: 0.1, speed: 4 },
        { type: 'corvette', x: -1100, z: -1700, hd: 0.3, speed: 6 },
      ]);
      const [burn, kearny] = F;
      fireOn(ctx, burn, 0.1, 8, 0, 30, null, { rise: 700, light: true, spread: 7 });
      fireOn(ctx, burn, -0.2, 6, 0, 18, null, { rise: 400 });
      const hit = d * 0.62;
      const kq = kearny.path(hit);
      ctx.torps.push({ t0: hit - 9, from: [kq.x + 220, kq.z + 60], to: [kq.x + 8, kq.z + 2], speed: 24, trail: 200 });
      ctx.cols.push({ t: hit, at: onShip(kearny, 8, 0, 6), size: 18, h: 80 });
      ctx.booms.push({ t: hit, at: onShip(kearny, 8, 3, 4), size: 24, smoke: 0.6 });
      fireOn(ctx, kearny, 0.05, 6, 2, 6, hit + 0.3, { rise: 160 });
      camKeys(w, [{ t: 0, p: [-40, 5, 60], l: [-200, 20, -1600], fov: 32 }, { t: 1, p: [-30, 4.6, 30], l: [-100, 20, -1600], fov: 30 }], { bob: 0.45 });
      return finish(ctx);
    },
  });
  NAV('1941-11#4', {
    grade: 'dusk',
    gradeO: { exposure: 1.04 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'dusk', { sun: [-0.7, 0.06, -0.72], sky: { cloud: 0.4, cirrus: 0.5 } }, { fov: 30, ocean: { amp: 0.28, len: 0.8, foam: 0.15 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'leander', x: -260, z: -760, hd: -0.05, speed: 4 },
        { type: 'kormoran', x: 330, z: -1130, hd: -0.05, speed: 4, o: { color: '#34302c' } },
      ]);
      const [syd, kor] = F;
      salvos(ctx, kor, { target: syd, t0: d * 0.14, every: 2.2, size: 16, flight: 1, spread: 30, nSplash: 2, splashSize: 8, splashH: 30 });
      salvos(ctx, syd, { target: kor, t0: d * 0.3, every: 3.1, size: 26, flight: 1.2, spread: 40, nSplash: 2, splashSize: 10, splashH: 40 });
      ctx.booms.push({ t: d * 0.18, at: onShip(syd, 40, 14, 0), size: 16 }, { t: d * 0.24, at: onShip(syd, 20, 10, 4), size: 14 }, { t: d * 0.4, at: onShip(kor, -20, 10, 0), size: 20 }, { t: d * 0.52, at: onShip(kor, 10, 8, 0), size: 16 });
      fireOn(ctx, syd, 0.18, 14, 0, 9, d * 0.19, { rise: 420 });
      fireOn(ctx, syd, -0.05, 9, 2, 6, d * 0.5, { rise: 260 });
      fireOn(ctx, kor, -0.1, 10, 0, 11, d * 0.42, { rise: 480 });
      fireOn(ctx, kor, 0.15, 8, 2, 7, d * 0.6, { rise: 300 });
      camKeys(w, [{ t: 0, p: [-40, 6, 80], l: [80, 25, -950], fov: 31 }, { t: 1, p: [-20, 5.5, 50], l: [60, 25, -950], fov: 29 }], { bob: 0.3 });
      return finish(ctx);
    },
  });
  NAV('1941-12#5', {
    grade: 'day',
    gradeO: { exposure: 1.0, contrast: 1.2 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.2, 0.8, -0.45], key: 3.2 }, { fov: 32, ocean: { amp: 0.5, len: 1.0, foam: 0.3, caps: 0.08 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'kgv', x: -260, z: -820, hd: 0.2, speed: 12, turn: 0.022, bank: 0.06 },
        { type: 'hood', x: 480, z: -1350, hd: 0.9, speed: 3, list: 0.35, sink: { t0: 0, dur: d * 1.3, roll: 1.2, depth: 14, ease: 'lin' } },
        { type: 'destroyer', x: 900, z: -1150, hd: 2.4, speed: 4 },
        { type: 'destroyer', x: -900, z: -1700, hd: 0.6, speed: 12 },
      ]);
      const [pow, rep] = F;
      fireOn(ctx, rep, 0.1, 8, 0, 10, null, { rise: 600 });
      fireOn(ctx, pow, -0.25, 9, 0, 7, null, { rise: 500 });
      const bombers = [];
      for (let k = 0; k < 6; k++) {
        const t0 = -4 + k * 1.2 + (k > 2 ? d * 0.45 : 0);
        const z0 = -600 - k * 90, y = 40 + (k % 3) * 8;
        bombers.push(mk('betty', [[t0, 2600, y, z0], [t0 + 14, 500, y - 10, z0 - 160], [t0 + 24, -1200, y + 60, z0 - 300]], { scheme: 'ijn' }));
        ctx.torps.push({ t0: t0 + 13, from: [620, z0 - 150], to: [-200, z0 - 250], speed: 22 });
      }
      fly(w, bombers);
      flak(w, { count: 34, box: { x0: -500, x1: 1800, y0: 60, y1: 600, z0: -1500, z1: -500 }, size: 18, period: 3 });
      for (let k = 0; k < 8; k++) ctx.trs.push({ from: [-260 + (hh(k) - 0.5) * 80, 20, -820], to: [600 + k * 160, 40 + k * 20, -700 - k * 70], speed: 700, rate: 10, color: k % 2 ? '#ffd080' : '#ff8a50', burst: [1, 1.2], phase: k * 0.7, len: 24 });
      for (let k = 0; k < 8; k++) ctx.cols.push({ t: 0.8 + k * (d / 8), x: -260 + (hh(k * 3.1) - 0.5) * 400, z: -820 + (hh(k * 5.1) - 0.5) * 300, size: 16, h: 80 });
      camKeys(w, [{ t: 0, p: [-60, 8, 60], l: [120, 40, -1000], fov: 33 }, { t: 1, p: [-40, 7.5, 30], l: [160, 40, -1000], fov: 31 }], { bob: 0.35 });
      return finish(ctx);
    },
  });
  /* the view through a periscope: a round field, a reticle with range ticks, the lens vignette,
     and the sea washing over the glass now and then */
  function periscopeOverlay(S, t, info, world) {
    S.screen((g) => {
      const cx = W / 2, cy = H / 2, R = H * 0.47;
      g.save();
      // wash of water across the lens
      const wash = Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1)) ;
      if (wash > 0.5) {
        const k = (wash - 0.5) * 2;
        const gy = cy + R * (1 - k * 1.6);
        const gr = g.createLinearGradient(0, gy - 40, 0, gy + 60);
        gr.addColorStop(0, 'rgba(10,20,26,0)');
        gr.addColorStop(0.5, `rgba(14,26,32,${0.7 * k})`);
        gr.addColorStop(1, `rgba(6,12,16,${0.9 * k})`);
        g.fillStyle = gr;
        g.fillRect(0, gy - 40, W, H);
      }
      const vg = g.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.85, 'rgba(0,0,0,0.35)');
      vg.addColorStop(1, 'rgba(0,0,0,0.9)');
      g.fillStyle = vg;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.fill();
      g.fillStyle = '#000';
      g.beginPath();
      g.rect(0, 0, W, H);
      g.arc(cx, cy, R, 0, TAU, true);
      g.fill('evenodd');
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - R, cy);
      g.lineTo(cx + R, cy);
      g.moveTo(cx, cy - R);
      g.lineTo(cx, cy + R * 0.2);
      for (let i = -8; i <= 8; i++) {
        if (!i) continue;
        const L = i % 2 ? 7 : 14;
        g.moveTo(cx + i * 40, cy - L);
        g.lineTo(cx + i * 40, cy + L);
      }
      for (let i = 1; i <= 4; i++) {
        g.moveTo(cx - 10, cy - i * 60);
        g.lineTo(cx + 10, cy - i * 60);
      }
      g.stroke();
      g.strokeStyle = 'rgba(20,20,18,0.9)';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.stroke();
      g.restore();
    });
  }
  NAV('1942-01#2', {
    grade: 'night',
    gradeO: { exposure: 1.35, sat: 0.4, vign: 0.3 },
    overlay: periscopeOverlay,
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { glow: 0.5, glowCol: '#d8a060', glowDir: [0, 0, -1], glowUp: 0.12, hor: '#2a2e36', cloud: 0.55, cloudLit: '#3a3a3e', stars: 0.4 }, fog: '#1a1c22', fogD: 0.00012 }, { fov: 16, ocean: { amp: 0.55, len: 0.9, foam: 0.25, sunCol: '#d8a060', sheen: 0.5 } });
      const w = ctx.world;
      // the lit coast of Long Island
      shore(w, { z: -5200, dir: -1, slope: 0.01, hills: 12, size: 20000, seg: 100, center: [0, -9000], veg: '#101210', veg2: '#141614', sand: '#1a1a18' });
      const L = [];
      const R = W3.rng(7);
      for (let i = 0; i < 260; i++) {
        const town = Math.floor(R() * 6);
        const tx = -3500 + town * 1400 + (R() - 0.5) * 700;
        L.push({ x: tx, y: 4 + R() * 12, z: -5250 - R() * 400, s: 10 + R() * 14, k: 0.5 + R() * 0.6 });
      }
      lightsAt(w, L, { col: '#ffc88a', size: 14 });
      const [tk] = ships(ctx, [{ type: 'tanker', x: -520, z: -1500, hd: 0, speed: 5, o: { color: '#1c1c1c', sup: '#2a2a28' } }]);
      ctx.booms.push({ t: d * 0.72, x: 2400, y: 4, z: -4600, size: 70, smoke: 0.5 });
      ctx.fires.push({ x: 2400, y: 4, z: -4600, size: 30, k: (t) => sstep(d * 0.73, d * 0.8, t), light: false, water: 1 });
      camKeys(w, [{ t: 0, p: [0, 1.9, 0], l: [-300, 12, -1500], fov: 16 }, { t: 1, p: [0, 1.9, 0], l: [-120, 12, -1500], fov: 16 }], { bob: 1.0, hand: 0.4 });
      return finish(ctx);
    },
  });
  NAV('1942-02#6', {
    grade: 'night',
    gradeO: { exposure: 1.32 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { hor: '#1e2634', cloud: 0.55 }, fogD: 0.00018 }, { fov: 32, ocean: { amp: 0.3, len: 0.8, foam: 0.2 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'leander', x: -160, z: -760, hd: 0.35, speed: 0.8, list: 0.12, sink: { t0: 0, dur: d * 1.6, roll: 0.35, bow: -0.06, depth: 6, ease: 'lin' }, o: { sup: '#6a6e70' } },
        { type: 'cruiser', x: 900, z: -1900, hd: 0.5, speed: 0, list: -0.2, sit: 3, wake: false },
      ]);
      fireOn(ctx, F[0], 0.05, 10, 0, 16, null, { rise: 500, light: true });
      fireOn(ctx, F[0], -0.2, 8, 3, 9, null, { rise: 300 });
      fireOn(ctx, F[1], 0, 7, 0, 14, null, { rise: 500 });
      farGuns(ctx, [[2600, 20, -5600], [3200, 20, -5900], [3800, 18, -6100], [4300, 18, -6200]], { every: 2.8, size: 60 });
      ctx.beams.push({ x: 3000, y: 25, z: -5700, target: (t) => [-160 + Math.sin(t * 0.3) * 200, 10, -760], jitter: 0.004, len: 6000, r: 50 });
      for (let k = 0; k < 4; k++) ctx.flares.push({ t0: -10 + k * 4, x: -600 + k * 450, y0: 360, z: -1300 - (k % 2) * 300, fall: 3, life: 40, size: 1.1 });
      for (let k = 0; k < 9; k++) ctx.cols.push({ t: 0.6 + k * (d / 9), x: -600 + hh(k * 1.9) * 1400, z: -700 - hh(k * 2.3) * 600, size: 14, h: 70 });
      camKeys(w, [{ t: 0, p: [80, 4.5, 60], l: [-80, 25, -760], fov: 33 }, { t: 1, p: [60, 4.2, 30], l: [-60, 25, -760], fov: 31 }], { bob: 0.4 });
      return finish(ctx, { flarePower: 3e5 });
    },
  });
  NAV('1942-03#1', {
    grade: 'storm',
    gradeO: { exposure: 1.32, lift: [0.02, 0.026, 0.04] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'nightstorm', { hemi: 1.3, hemiS: '#44526a', key: 0.7, foam: '#7a8a9c', sky: { hor: '#4a5666', mid: '#222a36', cloudLit: '#3a4656' }, fog: '#2a3440', fogD: 0.00032 }, { fov: 40, ocean: { amp: 1.05, len: 0.9, caps: 0.3, foam: 0.75 } });
      const w = ctx.world;
      const v = 13, hd = Math.PI / 2;
      const F = ships(ctx, [
        { type: 'pt', x: 0, z: 0, hd, speed: v, wakeK: 1.2 },
        { type: 'pt', x: -30, z: -170, hd, speed: v },
        { type: 'pt', x: 25, z: -340, hd, speed: v },
        { type: 'pt', x: -10, z: -520, hd, speed: v },
      ]);
      for (const r of F) bowSpray(ctx, r, { period: 1.8, size: 2.2 });
      if (W3.peopleReady()) {
        const P = W3.people(w, 'civ', 'stand', [{ x: 0, z: 0, heading: Math.PI / 2, speed: 0 }], { pal: { tunic: '#5a5440', trousers: '#4a4636', boots: '#1a1612', skin: '#c49a80', helmet: 'kepi', helmetCol: '#5a5440' }, rifle: false, pack: false });
        if (P && P[0]) {
          w.scene.remove(P[0].holder);
          F[0].m.add(P[0].holder);
          P[0].holder.position.set(3.2, 1.7, 1.9);
          P[0].holder.rotation.y = -Math.PI / 2 + 0.3;
          w.on(() => P[0].holder.position.set(3.2, 1.7, 1.9));
        }
      }
      rain(w, { count: 2400, box: 40 });
      lightning(w, { dur: d + 2, seed: 3, power: 2.4 });
      camKeys(w, [{ t: 0, p: [-7, 5.2, 16], l: [-14, 0, -400], fov: 44 }, { t: 1, p: [-7, 5.0, 15], l: [-10, 1, -420], fov: 42 }], { hand: 0.8, shake: 0.4, follow: (t) => { const q = shipPose(w, F[0], t); return [q.x, q.y + Math.sin(q.pitch) * 9, q.z]; }, roll: (t) => shipPose(w, F[0], t).roll * 0.8 });
      return finish(ctx);
    },
  });

  /* a signal lamp flashing Morse: a hard white point with a halo */
  function signalLamp(ctx, at, o = {}) {
    const code = o.code || '.-.. ..--. ...  -.-. --- -. ...- --- -.--  ... -.-. .- - - . .-.';
    const seq = [];
    let tt = 0;
    for (const ch of code) {
      if (ch === '.') seq.push([tt, tt + 0.22]), (tt += 0.44);
      else if (ch === '-') seq.push([tt, tt + 0.66]), (tt += 0.88);
      else tt += 0.66;
    }
    const period = tt + 1.5;
    const k = (t) => {
      const u = ((t - (o.t0 || 0)) % period + period) % period;
      for (const [a, b] of seq) if (u >= a && u < b) return 1;
      return 0;
    };
    W3.particles(ctx.world, {
      count: 2,
      tex: 'glow',
      additive: true,
      order: 15,
      fn: (i, t, out) => {
        const kk = k(t);
        if (!kk) return;
        const p = at(t);
        out.x = p[0];
        out.y = p[1];
        out.z = p[2];
        out.w = out.h = i ? (o.halo || 26) : (o.core || 3);
        const c = i ? 0.5 : 5;
        out.r = out.g = c;
        out.b = c * 0.95;
        out.a = 1;
      },
    });
    return k;
  }
  NAV('1942-03#5', {
    grade: 'night',
    gradeO: { exposure: 1.3 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { hor: '#1c2230', cloud: 0.6, cloudLit: '#262e3c' }, fogD: 0.00035 }, { fov: 34, ocean: { amp: 0.08, len: 0.4, foam: 0.05 } });
      const w = ctx.world;
      land(w, { h: (x, z) => { const bank = Math.abs(x) - 260; return bank * 0.05 - 1 + (bank > 0 ? 6 : 0); }, size: 5000, seg: 90, center: [0, -1000], veg: '#1a1c1c', veg2: '#202222', sand: '#262624', rock: '#2a2a28' });
      // the dock gate under the camera, warehouses and the U-boat pens along the banks
      const steel = new T.MeshStandardMaterial({ color: '#2a2c2c', roughness: 0.6, metalness: 0.6 });
      const gate = new T.Mesh(new T.BoxGeometry(80, 16, 10), steel);
      gate.position.set(0, 0, 18);
      w.scene.add(gate);
      for (let x = -38; x <= 38; x += 4) {
        const rib = new T.Mesh(new T.BoxGeometry(0.4, 16, 10.6), steel);
        rib.position.set(x, 0, 18);
        w.scene.add(rib);
      }
      blocks(w, [{ x: -330, z: -300, w: 60, d: 90, h: 22, y: 5 }, { x: -340, z: -600, w: 60, d: 120, h: 18, y: 5 }, { x: 350, z: -250, w: 90, d: 200, h: 28, y: 5 }, { x: 330, z: -700, w: 60, d: 120, h: 20, y: 5 }, { x: -360, z: -950, w: 70, d: 140, h: 24, y: 5 }], { col: '#2e2e2c', lit: 0 });
      const [camp, ml1, ml2] = ships(ctx, [
        { type: 'fourstack', x: 10, z: -430, hd: -Math.PI / 2 + 0.02, speed: 9 },
        { type: 'smallboat', x: -120, z: -520, hd: -1.2, speed: 1, scale: 2.2 },
        { type: 'smallboat', x: 160, z: -700, hd: -2.0, speed: 1, scale: 2.2 },
      ]);
      fireOn(ctx, ml1, 0, 1, 0, 6, null, { rise: 160, light: true });
      fireOn(ctx, ml2, 0, 1, 0, 5, null, { rise: 140 });
      fireOn(ctx, camp, 0.3, 6, 0, 4, d * 0.4, { rise: 120 });
      const campAt = (t) => { const q = camp.path(t); return [q.x, 8, q.z]; };
      const beamsSrc = [[-300, 12, -200], [300, 12, -150], [-320, 12, -700], [310, 14, -600], [-290, 12, -1100]];
      beamsSrc.forEach((b, i) => ctx.beams.push(i < 3 ? { x: b[0], y: b[1], z: b[2], target: campAt, jitter: 0.01, spot: i < 2 ? 6e5 : 0, len: 900, r: 12 } : { x: b[0], y: b[1], z: b[2], az: i % 2 ? -0.6 : 0.6, el: 0.25, sweep: 0.4, speed: 0.3, len: 1400, r: 16 }));
      for (let k = 0; k < 12; k++) {
        const side = k % 2 ? 1 : -1;
        const from = [side * (280 + hh(k) * 60), 8, -200 - hh(k * 3) * 800];
        ctx.trs.push({ from, to: [hh(k * 7) * 40 - 20, 6 + hh(k * 5) * 20, -420 + hh(k * 9) * 200], speed: 450, rate: 9, color: ['#ff6a3a', '#9aff90', '#ffd070'][k % 3], burst: [1.2, 0.8], phase: k * 0.7, len: 18, width: 1.2 });
      }
      for (let k = 0; k < 4; k++) ctx.trs.push({ from: [0, 12, -400], to: [side2(k) * 300, 20, -300 - k * 150], speed: 450, rate: 8, color: '#ffb060', burst: [1, 1], phase: k, len: 18, width: 1.2 });
      function side2(k) {
        return k % 2 ? 1 : -1;
      }
      camKeys(w, [{ t: 0, p: [-8, 11, 16], l: [8, 6, -400], fov: 36 }, { t: 1, p: [-6, 10.5, 16], l: [10, 7, -300], fov: 36 }], { hand: 0.7 });
      return finish(ctx, { beamO: { amt: 0.14 } });
    },
  });
  NAV('1942-04#1', {
    grade: 'day',
    gradeO: { exposure: 0.88, contrast: 1.2, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.3, 0.7, -0.6], key: 2.2, sky: { zen: '#626c76', mid: '#8a9098', hor: '#aaaca8', cloud: 0.75, cloudLit: '#c4c4c0', cloudDark: '#7e8284', sunAmt: 0.4, cloudSharp: 0.5 }, fog: '#a4a6a2', fogD: 0.00022, glitter: 0.5 }, { fov: 32, ocean: { amp: 0.4, len: 0.9, foam: 0.25 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'county', x: -240, z: -760, hd: 0.45, speed: 9, list: 0.1, sink: { t0: 0, dur: d * 1.4, roll: 0.55, depth: 6, ease: 'lin' } },
        { type: 'county', x: 420, z: -1220, hd: 0.5, speed: 8, list: 0.15, sink: { t0: 0, dur: d * 1.1, roll: 0.9, depth: 10, ease: 'lin' } },
      ]);
      fireOn(ctx, F[0], 0.1, 12, 0, 9, null, { rise: 420 });
      fireOn(ctx, F[1], -0.1, 10, 0, 11, null, { rise: 480 });
      const planes = [];
      for (let k = 0; k < 7; k++) {
        const tgt = F[k % 2];
        const t1 = 1 + k * (d / 7);
        const q = tgt.path(t1);
        planes.push({ id: 'val', scheme: 'ijngrey', path: divePath(t1 - 6, [q.x - 700 + k * 60, 1500, q.z + 600], [q.x + 30, 160, q.z + 40], t1) });
        ctx.cols.push({ t: t1 + 1.1, x: q.x + (hh(k) - 0.5) * 90, z: q.z + (hh(k * 3) - 0.5) * 60, size: 20, h: 120 });
        ctx.cols.push({ t: t1 + 1.3, x: q.x + (hh(k * 5) - 0.5) * 120, z: q.z + (hh(k * 7) - 0.5) * 80, size: 16, h: 90 });
      }
      fly(w, planes);
      flak(w, { count: 20, box: { x0: -600, x1: 900, y0: 300, y1: 1200, z0: -1500, z1: -600 }, size: 16, period: 3.5 });
      camKeys(w, [{ t: 0, p: [-80, 8, 40], l: [100, 50, -1000], fov: 33 }, { t: 1, p: [-60, 7.5, 10], l: [120, 60, -1000], fov: 31 }], { bob: 0.35 });
      return finish(ctx);
    },
  });
  NAV('1942-07#3', {
    grade: 'fog',
    gradeO: { exposure: 0.9, htint: [0.03, 0.02, 0.0] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'fog', { sun: [0.3, 0.05, -1], fogD: 0.0008, fog: '#9a9a96', sky: { sunCol: '#fff0d0', sunAmt: 0.5, disc: 0.3, hor: '#a4a29c', mid: '#848890' }, key: 1.4, keyCol: '#f0e4d0', oceanSunCol: '#fff0d8' }, { fov: 32, ocean: { amp: 0.35, len: 0.8, foam: 0.2, glitter: 0.6, sheen: 1 } });
      const w = ctx.world;
      floes(w, { x0: -800, x1: 800, z0: -1800, z1: -150, count: 80, size: 8 });
      const F = ships(ctx, [
        { type: 'tribal', x: 160, z: -420, hd: Math.PI / 2 - 0.4, speed: 15, turn: 0.035, bank: 0.08 },
        { type: 'merchant', x: -420, z: -900, hd: Math.PI / 2 + 0.5, speed: 4, turn: 0.008 },
        { type: 'liberty', x: 60, z: -1250, hd: Math.PI / 2, speed: 4 },
        { type: 'tanker', x: 560, z: -1100, hd: Math.PI / 2 - 0.5, speed: 4, turn: -0.008 },
        { type: 'merchant', x: -1100, z: -1600, hd: Math.PI / 2 + 0.8, speed: 4 },
        { type: 'merchant', x: 1100, z: -1700, hd: Math.PI / 2 - 0.8, speed: 4 },
        { type: 'destroyer', x: 700, z: -800, hd: -0.2, speed: 15, turn: 0.02 },
      ]);
      signalLamp(ctx, onShip(F[0], 20, 13, 3), { t0: 0.5 });
      camKeys(w, [{ t: 0, p: [-60, 9, 60], l: [60, 10, -900], fov: 33 }, { t: 1, p: [-40, 8.5, 30], l: [80, 10, -900], fov: 31 }], { bob: 0.35 });
      return finish(ctx);
    },
  });
  NAV('1942-09#5', {
    grade: 'day',
    gradeO: { exposure: 1.0, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [-0.4, 0.55, -0.7], sky: { cloud: 0.35, cirrus: 0.4 }, fogD: 0.00016 }, { fov: 34, ocean: { amp: 0.12, len: 0.6, foam: 0.06, rip: 0.5 } });
      const w = ctx.world;
      const F = ships(ctx, [{ type: 'uboat', x: -10, z: -110, hd: 0.12, speed: 1.4, sit: 0.2, wakeK: 0.6 }]);
      const ub = F[0];
      // survivors on deck and the Red Cross flag over the gun platform
      deckCrowd(ctx, ub, Array.from({ length: 46 }, (_, i) => [-26 + (i % 23) * 2.3, 1.55, (i < 23 ? 1 : -1) * (0.7 + hh(i) * 0.5)]), { V: civV(6, { coats: ['#c8c4b8', '#5a5a52', '#3a3a3a', '#8a8070', '#d0ccc0'] }) });
      const fc = document.createElement('canvas');
      fc.width = fc.height = 64;
      const fg = fc.getContext('2d');
      fg.fillStyle = '#e8e4dc';
      fg.fillRect(0, 0, 64, 64);
      fg.fillStyle = '#b01a14';
      fg.fillRect(24, 8, 16, 48);
      fg.fillRect(8, 24, 48, 16);
      const ftex = new T.CanvasTexture(fc);
      ftex.colorSpace = T.SRGBColorSpace;
      const flag = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshStandardMaterial({ map: ftex, roughness: 0.9, side: T.DoubleSide }));
      flag.rotation.x = -Math.PI / 2 + 0.05;
      flag.position.set(13, 2.0, 0);
      ub.m.add(flag);
      // the lifeboats in tow
      const tow = [];
      for (let k = 0; k < 4; k++) tow.push({ type: 'lifeboat', x: 0, z: 0, hd: 0, speed: 0.1, wake: false, pathFn: ((kk) => (t) => { const q = ub.path(t - 5 - kk * 4.5); return { x: q.x - 30 - kk * 3, z: q.z + 2 + (kk % 2) * 3, hd: q.hd, speed: 1.4 }; })(k) });
      const boats = ships(ctx, tow);
      boats.forEach((b, k) => deckCrowd(ctx, b, Array.from({ length: 9 }, (_, i) => [-3 + (i % 5) * 1.4, 0.7, (i < 5 ? 0.6 : -0.6)]), { V: civV(5), s: 0.95 }));
      // the bomber
      fly(w, [mk('b24', [[d * 0.5, -3200, 1400, -2600], [d * 0.8, -800, 700, -900], [d + 3, 300, 400, -300]], { scheme: 'usaaf' })]);
      camKeys(w, [{ t: 0, p: [40, 3.2, -40], l: [-10, 3, -112], fov: 36 }, { t: 1, p: [48, 3.0, -60], l: [-20, 20, -140], fov: 38 }], { bob: 0.3, look: (t) => { const k = sstep(d * 0.55, d * 0.9, t); const q = ub.path(t); return [lerp(q.x, -900, k * 0.25), lerp(3, 300, k * 0.22), lerp(q.z, -900, k * 0.4)]; } });
      return finish(ctx);
    },
  });
  NAV('1942-10#2', {
    grade: 'night',
    gradeO: { exposure: 1.28 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [-0.2, 0.3, -1], key: 0.55, sky: { cloud: 0.45, stars: 1, hor: '#2a3448' }, fog: '#1a2230', fogD: 0.00022 }, { fov: 36, ocean: { amp: 0.3, len: 0.8, foam: 0.2 } });
      const w = ctx.world;
      const hf = (x, z) => (z > -1100 ? 2.4 + (W3.fbm(x * 0.02, z * 0.02, 3) - 0.5) * 1.5 - (z < -1000 ? (-1000 - z) * 0.03 : 0) : -1 - (-1100 - z) * 0.02);
      land(w, { h: hf, size: 4000, seg: 150, center: [0, -600], veg: '#262a1c', veg2: '#1e2218', sand: '#3a3628', beach: 3 });
      w.height = (x, z) => Math.max(0, hf(x, z));
      W3.trees(w, { kind: 'palm', count: 70, seed: 3, x0: -500, x1: 500, z0: -900, z1: -40, scale: 1.2, damaged: 0.5, density: 0.8 });
      W3.trees(w, { kind: 'palm', count: 8, seed: 5, x0: -30, x1: 30, z0: -30, z1: -6, scale: 1.3, damaged: 0.4, avoid: (x, z) => Math.abs(x) < 7 });
      // the foxhole: sandbags round the camera, two Marines pressed down
      const sb = new T.CapsuleGeometry(0.26, 0.5, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.6, 1);
      const sbm = new T.InstancedMesh(sb, new T.MeshStandardMaterial({ color: '#5a5240', roughness: 1 }), 40);
      for (let i = 0; i < 40; i++) {
        const a = -Math.PI * 0.95 + (i % 20) * (Math.PI * 0.9 / 19), r = 2.6, row = Math.floor(i / 20);
        sbm.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(Math.cos(a) * r, 2.4 + row * 0.28, Math.sin(a) * r - 1), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -a + Math.PI / 2), new T.Vector3(1, 1, 1)));
      }
      w.scene.add(sbm);
      crowdOnLand(ctx, [{ army: 'us', pose: 'kneel', t: 0.3, hat: 'us', hatCol: '#3e4230' }], [[-1.8, 2.1, -1.8, Math.PI + 0.3], [1.5, 2.1, -2.2, Math.PI - 0.2]]);
      // wrecked aircraft burning on the field, a fuel dump
      for (const [id, x, z, r] of [['wildcat', -120, -300, 0.4], ['dauntless', 90, -420, 2.2], ['wildcat', 260, -260, 4]]) {
        const p = W3.plane(id);
        p.position.set(x, hf(x, z) + 1, z);
        p.rotation.set(0.1, r, 0.25);
        w.scene.add(p);
        ctx.fires.push({ x, y: hf(x, z) + 1, z, size: 4, light: 20000, water: 0.2 });
        ctx.plumes.push({ x, y: hf(x, z) + 2, z, h: 180, w0: 8, w1: 60, bend: [50, -20], fire: true, alpha: 0.85 });
      }
      ctx.booms.push({ t: d * 0.42, x: -260, y: 3, z: -560, size: 45, smoke: 1, rise: 8, flash: 1 });
      ctx.fires.push({ x: -260, y: 3, z: -560, size: 16, k: (t) => sstep(d * 0.43, d * 0.5, t), light: 80000 });
      ctx.plumes.push({ x: -260, y: 5, z: -560, h: 500, w0: 30, w1: 180, bend: [150, -60], fire: true, alpha: 0.9, k: (t) => sstep(d * 0.43, d * 0.55, t) });
      for (let k = 0; k < 8; k++) ctx.booms.push({ t: 0.5 + k * (d / 8), x: -400 + hh(k * 3.3) * 800, y: 2, z: -200 - hh(k * 5.1) * 600, size: 18 });
      // the battleships offshore
      const F = ships(ctx, [{ type: 'kongo', x: -900, z: -3600, hd: 0.05, speed: 5 }, { type: 'kongo', x: 300, z: -3900, hd: 0.05, speed: 5 }]);
      salvos(ctx, F[0], { target: [-200, 0, -500], t0: 0.3, every: 3.4, size: 70, splash: false });
      salvos(ctx, F[1], { target: [100, 0, -400], t0: 1.7, every: 3.7, size: 70, splash: false });
      for (let k = 0; k < 4; k++) ctx.flares.push({ t0: -12 + k * 5, x: -300 + k * 220, y0: 380, z: -500 - (k % 2) * 200, fall: 3.2, life: 40, size: 1 });
      camKeys(w, [{ t: 0, p: [0.2, 3.9, 0.4], l: [-60, 10, -900], fov: 38 }, { t: 1, p: [0.4, 3.8, 0.2], l: [-20, 12, -900], fov: 37 }], { hand: 0.5, shake: 1.2 });
      return finish(ctx, { flarePower: 2.5e5 });
    },
  });

  /* AA fire from a ship: streams of tracer climbing from its sides, aimed at a moving point */
  function aaFire(ctx, rec, aim, o = {}) {
    const n = o.n || 6;
    const L = rec.m.userData.L || 150;
    for (let k = 0; k < n; k++) {
      const lx = (k / Math.max(1, n - 1) - 0.5) * L * 0.6, lz = (k % 2 ? 1 : -1) * (rec.m.userData.B || 20) * 0.4;
      const src = onShip(rec, lx, (rec.m.userData.F || 8) + 4, lz);
      const p0 = rec.path(0);
      const a = aim(k);
      ctx.trs.push({ from: [p0.x + lx, (rec.m.userData.F || 8) + 5, p0.z + lz], to: a, speed: o.speed || 650, rate: o.rate || 9, color: o.cols ? o.cols[k % o.cols.length] : k % 3 ? '#ffc070' : '#ff6a40', burst: [0.8 + hh(k) * 1.5, 0.5 + hh(k * 3) * 1.2], phase: k * 0.37, len: o.len || 26, width: o.width || 2 });
    }
  }
  NAV('1942-10#6', {
    grade: 'day',
    gradeO: { exposure: 0.9, contrast: 1.2 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.5, 0.6, -0.6], sky: { cloud: 0.5, sunAmt: 0.6, cloudLit: '#d0d0cc' }, fog: '#9ca0a0', fogD: 0.00018, glitter: 0.6 }, { fov: 32, ocean: { amp: 0.45, len: 1.0, foam: 0.3 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'carrier', x: -180, z: -900, hd: 0.25, speed: 2.5, list: 0.12 },
        { type: 'destroyer', x: 380, z: -700, hd: 0.3, speed: 8 },
        { type: 'portland', x: -900, z: -1300, hd: 0.2, speed: 6 },
        { type: 'destroyer', x: 700, z: -1500, hd: 0.2, speed: 8 },
      ]);
      const cv = F[0];
      fireOn(ctx, cv, 0.25, 17, 0, 14, null, { rise: 700, spread: 8 });
      fireOn(ctx, cv, -0.1, 16, 6, 10, null, { rise: 500 });
      fireOn(ctx, cv, 0.05, 30, 14, 6, null, { rise: 300 });
      const tgt = (t) => { const q = cv.path(t); return [q.x, 900, q.z + 300]; };
      aaFire(ctx, F[1], (k) => [-200 + k * 140, 700 + k * 60, -900 + k * 40]);
      aaFire(ctx, F[2], (k) => [-100 + k * 100, 800, -700 - k * 60]);
      aaFire(ctx, cv, (k) => [-400 + k * 180, 900, -600 - k * 50], { n: 4 });
      flak(w, { count: 70, box: { x0: -1200, x1: 1000, y0: 250, y1: 1500, z0: -1800, z1: -500 }, size: 26, period: 3.2, puffV: 0.035 });
      const planes = [];
      for (let k = 0; k < 3; k++) {
        const t1 = d * (0.35 + k * 0.25);
        const q = cv.path(t1);
        planes.push({ id: 'val', scheme: 'ijngrey', path: divePath(t1 - 7, [q.x - 900, 1700, q.z + 400], [q.x + 20, 140, q.z + 20], t1), trail: k === 0 ? { kind: 'fire', len: 4, on: (t) => 1 } : null });
        ctx.cols.push({ t: t1 + 1.1, x: q.x + 60 * (k - 1), z: q.z + 60, size: 18, h: 90 });
      }
      for (let k = 0; k < 5; k++) planes.push(mk('kate', [[-4, 2800 + k * 90, 900 + k * 30, -5600 - k * 80], [d + 4, -3200 + k * 90, 1000 + k * 30, -6400 - k * 80]], { scheme: 'ijn', scale: 1 }));
      fly(w, planes);
      camKeys(w, [{ t: 0, p: [-60, 12, 80], l: [-100, 90, -900], fov: 34 }, { t: 1, p: [-40, 11, 40], l: [-60, 110, -900], fov: 32 }], { bob: 0.35 });
      return finish(ctx);
    },
  });
  NAV('1942-11#4', {
    grade: 'night',
    gradeO: { exposure: 1.3 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'darknight', { sky: { hor: '#1c2432', cloud: 0.5 }, fogD: 0.0002 }, { fov: 32, ocean: { amp: 0.35, len: 0.8, foam: 0.3 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'kongo', x: -140, z: -1000, hd: 0.35, speed: 2 },
        { type: 'fletcher', x: -700, z: -520, hd: -0.3, speed: 15, turn: 0.02 },
        { type: 'fletcher', x: 520, z: -620, hd: Math.PI + 0.4, speed: 15, turn: -0.02 },
        { type: 'destroyer', x: 700, z: -1400, hd: Math.PI - 0.2, speed: 12 },
        { type: 'portland', x: -1100, z: -1500, hd: 0.2, speed: 6 },
      ]);
      const [hiei] = F;
      fireOn(ctx, hiei, 0.18, 22, 0, 12, null, { rise: 500, light: true });
      fireOn(ctx, hiei, -0.05, 14, 4, 9, null, { rise: 300 });
      fireOn(ctx, hiei, 0.3, 10, -3, 6, null, { rise: 200 });
      salvos(ctx, hiei, { target: F[4], t0: 0.3, every: 3, size: 50, flight: 1.5, spread: 80, splashSize: 14, splashH: 70 });
      salvos(ctx, F[1], { target: hiei, t0: 0.8, every: 2, size: 14, flight: 1, spread: 60, splashSize: 8, splashH: 30 });
      salvos(ctx, F[2], { target: hiei, t0: 1.4, every: 2.2, size: 14, flight: 1, spread: 60, splashSize: 8, splashH: 30 });
      salvos(ctx, F[4], { target: hiei, t0: 1.1, every: 3.3, size: 36, flight: 1.5, spread: 70, splashSize: 12, splashH: 55 });
      ctx.beams.push({ from: onShip(hiei, 40, 30, 0), target: (t) => { const q = F[1].path(t); return [q.x, 8, q.z]; }, spot: 1.2e6, len: 1400, r: 16, jitter: 0.003 });
      ctx.beams.push({ from: onShip(F[4], 20, 22, 0), target: (t) => { const q = hiei.path(t); return [q.x, 20, q.z]; }, spot: 1.5e6, len: 1800, r: 18, jitter: 0.003 });
      for (let k = 0; k < 3; k++) ctx.flares.push({ t0: -10 + k * 6, x: -400 + k * 400, y0: 380, z: -1300, fall: 3, life: 40, size: 1 });
      for (let k = 0; k < 5; k++) ctx.booms.push({ t: 1 + k * (d / 5), at: onShip(hiei, (hh(k) - 0.5) * 150, 14, 0), size: 20 });
      camKeys(w, [{ t: 0, p: [60, 5, 60], l: [-120, 30, -1000], fov: 33 }, { t: 1, p: [40, 4.6, 30], l: [-100, 30, -1000], fov: 31 }], { bob: 0.4 });
      return finish(ctx, { beamO: { amt: 0.14 } });
    },
  });
  NAV('1942-11#6', {
    grade: 'dawn',
    gradeO: { exposure: 1.02 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'dawn', { sun: [0.55, 0.07, -0.85], key: 1.6, sky: { hor: '#c88a64', mid: '#5a5058', cloud: 0.45 }, fog: '#7a6660', fogD: 0.00028 }, { fov: 34, ocean: { amp: 0.05, len: 0.4, foam: 0.03, rip: 0.5 } });
      const w = ctx.world;
      const hf = (x, z) => { const d0 = -(z + 1200); let h = d0 * 0.05 - 1 + Math.max(0, (W3.fbm(x * 0.0012, z * 0.0012, 5) - 0.3) * 700 * clamp((d0 - 400) / 1500)); return h; };
      land(w, { h: hf, size: 10000, seg: 150, center: [0, -4200], veg: '#4a4a36', veg2: '#3a3e2c', rock: '#7a7264', sand: '#6a645a', beach: 2 });
      const R = W3.rng(21);
      const town = [];
      for (let i = 0; i < 90; i++) {
        const x = -1400 + R() * 2800, z = -1260 - R() * 500;
        town.push({ x, z, w: 12 + R() * 16, d: 10 + R() * 12, h: 8 + R() * 14, y: Math.max(0, hf(x, z)) - 1, r: (R() - 0.5) * 0.3 });
      }
      blocks(w, town, { col: '#8a7a68', roofs: true, roofCol: '#7a4a3a' });
      quay(w, -900, -1150, 900, -1180, 30, 3, { col: '#7a7266' });
      quay(w, -700, 10, 200, 12, 30, 3, { col: '#7a7266' });
      const F = ships(ctx, [
        { type: 'strasbourg', x: -260, z: -700, hd: 0.08, speed: 0, wake: false, sit: 4.5, list: 0.05 },
        { type: 'cruiser', x: 330, z: -880, hd: 0.1, speed: 0, wake: false, sink: { t0: 0, dur: d * 1.4, roll: 0.35, depth: 5, ease: 'lin' } },
        { type: 'destroyer', x: 640, z: -1050, hd: -0.1, speed: 0, wake: false, sink: { t0: 0, dur: d * 1.2, roll: -0.4, depth: 4, ease: 'lin' } },
        { type: 'destroyer', x: -780, z: -1050, hd: 0.2, speed: 0, wake: false, list: 0.3, sit: 3 },
      ]);
      fireOn(ctx, F[0], 0.05, 12, 0, 16, null, { rise: 800, spread: 10 });
      fireOn(ctx, F[1], -0.1, 10, 0, 12, null, { rise: 600 });
      fireOn(ctx, F[2], 0.1, 6, 0, 8, d * 0.3, { rise: 400 });
      fireOn(ctx, F[3], 0, 6, 0, 9, null, { rise: 450 });
      for (let k = 0; k < 7; k++) ctx.booms.push({ t: 0.6 + k * (d / 7), x: -900 + k * 280 + hh(k) * 60, y: 4, z: -1160, size: 26 + hh(k * 3) * 10 });
      const tk = W3.tank('panzer', '#3a3c36');
      tk.position.set(-395, 3, 46);
      tk.rotation.y = -0.5;
      w.scene.add(tk);

      camKeys(w, [{ t: 0, p: [-400, 6.5, 70], l: [-100, 30, -800], fov: 36 }, { t: 1, p: [-392, 6.2, 60], l: [-60, 30, -800], fov: 34 }], { hand: 0.5 });
      return finish(ctx);
    },
  });
  NAV('1943-02#2', {
    grade: 'night',
    gradeO: { exposure: 1.3 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [-0.15, 0.22, -1], key: 0.6, sky: { cloud: 0.55, hor: '#344258' }, fog: '#1a2232', fogD: 0.0002 }, { fov: 34, ocean: { amp: 0.15, len: 0.6, foam: 0.12 } });
      const w = ctx.world;
      const hf = (x, z) => { const d0 = z + 20; let h = d0 * 0.03 - 0.9; if (d0 > 50) h += (d0 - 50) * 0.05; return h; };
      land(w, { h: hf, size: 3000, seg: 150, center: [0, 500], sand: '#3a3a32', wet: '#22221e', veg: '#1a2016', veg2: '#141a12', beach: 2 });
      w.height = hf;
      W3.trees(w, { kind: 'palm', count: 120, seed: 8, x0: -400, x1: 400, z0: 40, z1: 300, scale: 1.2, density: 0.85, damaged: 0.2 });
      wadingLines(ctx, [{ x: -30, z0: 36, zEnd: -30, n: 26 }, { x: 20, z0: 40, zEnd: -36, n: 28 }], { army: 'jp', pal: { tunic: '#4a4632', trousers: '#44402e', boots: '#1a1610', skin: '#a8845e', helmet: 'jp', helmetCol: '#4a4a34' } });
      ships(ctx, [
        { type: 'daihatsu', x: -28, z: -46, hd: -1.5, speed: 0, wake: false },
        { type: 'daihatsu', x: 22, z: -52, hd: -1.6, speed: 0.3 },
        { type: 'daihatsu', x: 90, z: -150, hd: -1.2, speed: 2 },
        { type: 'destroyer', x: -300, z: -700, hd: 0.1, speed: 0, wake: false },
        { type: 'destroyer', x: 320, z: -860, hd: -0.2, speed: 0, wake: false },
        { type: 'destroyer', x: 900, z: -1100, hd: 0.1, speed: 1 },
      ]);
      camKeys(w, [{ t: 0, p: [-50, 3.4, 60], l: [10, 2, -500], fov: 36 }, { t: 1, p: [-44, 3.2, 52], l: [20, 2, -500], fov: 34 }], { hand: 0.5 });
      return finish(ctx);
    },
  });
  NAV('1943-03#1', {
    grade: 'storm',
    gradeO: { exposure: 1.3, lift: [0.02, 0.024, 0.036] },
    make(C) {
      const d = C.dur;
      const fx = 1100, fz = -3300;
      const ctx = seaCtx(C, 'nightstorm', { sky: { glow: 0.55, glowCol: '#ff7028', glowDir: [fx / 3480, 0, fz / 3480], glowUp: 0.2, hor: '#28303a' }, fog: '#1c2228', fogD: 0.0005 }, { fov: 34, ocean: { amp: 1.5, len: 1.9, caps: 0.45, foam: 0.8 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'merchant', x: -100, z: -380, hd: 0.25, speed: 4 },
        { type: 'tanker', x: fx, z: fz, hd: 0.5, speed: 0, list: 0.15, wake: false },
        { type: 'corvette', x: 420, z: -760, hd: 0.1, speed: 6 },
        { type: 'merchant', x: -900, z: -1400, hd: 0.25, speed: 4 },
        { type: 'liberty', x: 300, z: -1800, hd: 0.25, speed: 4 },
      ]);
      bowSpray(ctx, F[0], { period: 2.6, size: 4 });
      bowSpray(ctx, F[2], { period: 2, size: 3 });
      fireOn(ctx, F[1], 0, 6, 0, 34, null, { rise: 600, light: true, spread: 6 });
      signalLamp(ctx, onShip(F[2], 8, 12, 2), { t0: 0.3, halo: 22 });
      snow(w, { count: 3600, box: 70, wind: 6, bright: 0.8, size: 0.09 });
      camKeys(w, [{ t: 0, p: [-30, 6, 40], l: [160, 16, -1000], fov: 35 }, { t: 1, p: [-20, 6, 20], l: [200, 16, -1000], fov: 33 }], { bob: 0.9 });
      return finish(ctx);
    },
  });
  NAV('1943-05#5', {
    grade: 'storm',
    gradeO: { exposure: 1.06 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'storm', { sky: { cloud: 0.97, hor: '#6a747c', mid: '#4a525a' }, fog: '#5e686e', fogD: 0.00045 }, { fov: 32, ocean: { amp: 1.2, len: 1.3, caps: 0.4, foam: 0.7 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'uboat', x: -40, z: -210, hd: 0.3, speed: 5, sit: 0.25 },
        { type: 'destroyer', x: 900, z: -1800, hd: 2.6, speed: 14 },
        { type: 'corvette', x: -900, z: -2000, hd: 0.8, speed: 8 },
      ]);
      bowSpray(ctx, F[0], { period: 1.8, size: 2.2 });
      const ub = F[0];
      const tHit = d * 0.55;
      const q = ub.path(tHit);
      fly(w, [mk('b24', [[0, -2600, 700, -1800], [tHit - 3, q.x - 300, 120, q.z - 200], [tHit, q.x + 60, 70, q.z + 30], [tHit + 6, q.x + 900, 260, q.z + 500]], { scheme: 'rafcoastal', scale: 1 })]);
      for (let k = 0; k < 4; k++) ctx.cols.push({ t: tHit + 0.8 + k * 0.25, x: q.x - 40 + k * 30, z: q.z - 10 + k * 12, size: 20, h: 60, life: 6 });
      for (let k = 0; k < 6; k++) ctx.trs.push({ from: [q.x, 6, q.z], to: [q.x - 400 + k * 40, 250 + k * 20, q.z - 300], speed: 500, rate: 8, color: '#ffc070', burst: [1, 1.4], phase: k, len: 20, width: 1.5 });
      camKeys(w, [{ t: 0, p: [-160, 13, 30], l: [-40, 30, -300], fov: 34 }, { t: 1, p: [-150, 12.5, 0], l: [-20, 30, -300], fov: 32 }], { bob: 0.7 });
      return finish(ctx, { colCol: '#8a9296', colShade: true });
    },
  });

  /* a spire and church tower (for harbour skylines): returns a group */
  function spireTower(o = {}) {
    const g = new T.Group();
    const M = o.mat || stoneMat(o.col || '#6a6258');
    const Cu = new T.MeshStandardMaterial({ color: o.copper || '#3e5a4e', roughness: 0.6, metalness: 0.3 });
    const h = o.h || 40, wdt = o.w || 9;
    g.add(new T.Mesh(new T.BoxGeometry(wdt, h, wdt).translate(0, h / 2, 0), M));
    if (o.spiral) {
      for (let k = 0; k < 10; k++) {
        const r = (wdt * 0.45) * (1 - k / 10);
        const seg = new T.Mesh(new T.CylinderGeometry(r * 0.85, r, 3.2, 8), k % 2 ? Cu : M);
        seg.position.set(0, h + 1.6 + k * 3.2, 0);
        seg.rotation.y = k * 0.4;
        g.add(seg);
      }
      g.add(new T.Mesh(new T.ConeGeometry(0.6, 5, 6).translate(0, h + 35, 0), Cu));
    } else {
      g.add(new T.Mesh(new T.ConeGeometry(wdt * 0.62, o.sh || h * 0.9, o.sides || 8).translate(0, h + (o.sh || h * 0.9) / 2, 0), Cu));
    }
    if (o.nave) g.add(new T.Mesh(new T.BoxGeometry(o.nave, h * 0.55, wdt * 2).translate(-o.nave / 2 - wdt / 2, h * 0.275, 0), M));
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    return g;
  }
  NAV('1943-08#6', {
    grade: 'fog',
    gradeO: { exposure: 1.02, htint: [0.025, 0.015, 0.0] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'fog', { sun: [0.5, 0.12, -0.8], fogD: 0.0016, fog: '#8e8a84', sky: { hor: '#a8a29a', sunCol: '#f0dcc0', sunAmt: 0.6 }, key: 1.2, keyCol: '#f0e0cc' }, { fov: 36, ocean: { amp: 0.04, len: 0.3, foam: 0.02, rip: 0.6 } });
      const w = ctx.world;
      quay(w, -300, 12, 300, 12, 20, 2.5, { col: '#7a7470' });
      quay(w, -700, -520, 700, -560, 40, 3, { col: '#7a7470' });
      const R = W3.rng(4);
      const L = [];
      for (let i = 0; i < 26; i++) L.push({ x: -700 + i * 55 + R() * 20, z: -600 - R() * 60, w: 30 + R() * 20, d: 20, h: 12 + R() * 10, y: 1 });
      blocks(w, L, { col: '#6a4a3e', roofs: true, roofCol: '#3a3230' });
      const sp = spireTower({ h: 45, w: 10, spiral: true });
      sp.position.set(260, 1, -700);
      w.scene.add(sp);
      const sp2 = spireTower({ h: 38, w: 8, sh: 40, nave: 40 });
      sp2.position.set(-320, 1, -760);
      w.scene.add(sp2);
      const F = ships(ctx, [
        { type: 'cruiser', x: -160, z: -260, hd: 0.08, speed: 0, wake: false, scale: 0.5, sink: { t0: 0, dur: d * 1.5, roll: 0.3, depth: 3, ease: 'lin' } },
        { type: 'destroyer', x: 170, z: -300, hd: -0.1, speed: 0, wake: false, scale: 0.65, sink: { t0: 0, dur: d * 1.2, roll: -0.35, bow: 0.05, depth: 2.5, ease: 'lin' } },
        { type: 'destroyer', x: 420, z: -380, hd: 0.2, speed: 0, wake: false, scale: 0.6, list: 0.25, sit: 2 },
        { type: 'uboat', x: -420, z: -330, hd: 0.2, speed: 0, wake: false, sit: 1.2, list: 0.2 },
      ]);
      for (const r of F.slice(0, 3)) ctx.smokes.push({ at: onShip(r, 0, 4, 0), size: 6, rise: 40, life: 10, dark: 0.3, alpha: 0.5 });
      crowdOnLand(ctx, [{ army: 'de', pose: 'stand', t: 0.3, hat: 'de', hatCol: '#3e4238', rifle: true }], Array.from({ length: 9 }, (_, i) => [-80 + i * 3.2 + hh(i) * 2, 2.6, 6 + hh(i * 3) * 2, Math.PI + (hh(i * 5) - 0.5) * 0.4]));
      camKeys(w, [{ t: 0, p: [-110, 5.5, 30], l: [30, 6, -320], fov: 38 }, { t: 1, p: [-100, 5.2, 24], l: [60, 6, -320], fov: 36 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  NAV('1943-09#2', {
    grade: 'day',
    gradeO: { exposure: 1.0 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'day', { sun: [-0.5, 0.55, -0.65], sky: { cloud: 0.4, cirrus: 0.3 } }, { fov: 32, ocean: { amp: 0.5, len: 1.0, foam: 0.3 } });
      const w = ctx.world;
      const tB = d * 0.3;
      const F = ships(ctx, [
        { type: 'roma', x: -260, z: -1500, hd: 0.08, speed: 8, sink: { t0: tB + 2, dur: d * 0.9, bow: -0.2, roll: 0.5, depth: 20 } },
        { type: 'roma', x: 240, z: -380, hd: 0.08, speed: 9 },
        { type: 'roma', x: 700, z: -1300, hd: 0.08, speed: 9 },
        { type: 'hipper', x: -1400, z: -1700, hd: 0.08, speed: 9 },
        { type: 'destroyer', x: 1500, z: -900, hd: 0.08, speed: 10 },
      ]);
      const roma = F[0];
      ctx.booms.push({ t: tB, at: onShip(roma, 30, 20, 0), size: 110, smoke: 1, rise: 12, life: 22, flash: 1 });
      ctx.plumes.push({ at: onShip(roma, 30, 5, 0), h: 1600, w0: 110, w1: 520, bend: [240, -80], k: (t) => sstep(tB, tB + 1, t), grow: (t) => sstep(tB, tB + d * 0.35, t), alpha: 0.96, pow: 0.45 });
      fireOn(ctx, roma, 0.1, 14, 0, 18, tB, { plume: false });
      fly(w, [mk('do17', [[-2, -2600, 2400, -2500], [d + 2, 2600, 2500, -2200]], { scale: 1 })]);
      camKeys(w, [{ t: 0, p: [60, 9, 60], l: [-200, 150, -1500], fov: 32 }, { t: 1, p: [60, 9, 30], l: [-150, 250, -1500], fov: 32 }], { bob: 0.35, follow: (t) => [Math.cos(0.08) * 9 * t, 0, -Math.sin(0.08) * 9 * t] });
      return finish(ctx);
    },
  });
  NAV('1943-10#1', {
    grade: 'night',
    gradeO: { exposure: 1.35 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [0.3, 0.3, -1], key: 0.5, sky: { cloud: 0.7, hor: '#2c3646', moon: 0.4 }, fog: '#202a36', fogD: 0.00055 }, { fov: 36, ocean: { amp: 0.12, len: 0.5, foam: 0.06 } });
      const w = ctx.world;
      const wm = woodMat('#4a3e30');
      const jetty = new T.Mesh(new T.BoxGeometry(6, 0.5, 60), wm);
      jetty.position.set(-14, 1.4, -10);
      w.scene.add(jetty);
      for (let z = -38; z <= 18; z += 4) for (const x of [-16.6, -11.4]) {
        const pile = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 4, 7), wm);
        pile.position.set(x, -0.2, z);
        w.scene.add(pile);
      }
      shore(w, { z: 40, slope: 0.05, hills: 10, size: 3000, seg: 80, center: [0, 1200], veg: '#1a1e1a', veg2: '#141814' });
      blocks(w, [{ x: -60, z: 70, w: 12, d: 8, h: 6, y: 1 }, { x: -40, z: 76, w: 10, d: 8, h: 5, y: 1.5 }, { x: 20, z: 80, w: 14, d: 9, h: 7, y: 2 }], { col: '#3a3632', roofs: true, lit: 0.08 });
      // the lights of Sweden across the Sound, shimmering in the mist
      const Ls = [];
      for (let i = 0; i < 120; i++) Ls.push({ x: -3000 + hh(i * 1.7) * 6000, y: 4 + hh(i * 2.9) * 20, z: -4200 - hh(i * 3.1) * 300, s: 30 + hh(i * 4.3) * 40, k: 0.5 + hh(i * 5.7) * 0.5 });
      lightsAt(w, Ls, { col: '#ffcc90' });
      const F = ships(ctx, [
        { type: 'fishing', x: -2, z: -40, hd: Math.PI / 2 + 0.1, speed: 1.8 },
        { type: 'fishing', x: 30, z: -140, hd: Math.PI / 2 - 0.1, speed: 2.2 },
        { type: 'fishing', x: -60, z: -260, hd: Math.PI / 2 + 0.2, speed: 2.2 },
      ]);
      F.forEach((r, k) => {
        deckCrowd(ctx, r, Array.from({ length: 8 }, (_, i) => [-4 + (i % 4) * 1.6, 1.4, i < 4 ? 0.8 : -0.8]), { V: civV(5) });
        lantern(ctx, onShip(r, 1.5, 6, 0), { power: k ? 250 : 500, glow: 0.8, k: () => 0.6 });
      });
      camKeys(w, [{ t: 0, p: [-10, 3.4, 20], l: [10, 3, -200], fov: 38 }, { t: 1, p: [-12, 3.3, 14], l: [12, 3, -200], fov: 36 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  NAV('1943-12#5', {
    grade: 'storm',
    gradeO: { exposure: 1.3, lift: [0.02, 0.024, 0.036] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'nightstorm', { sky: { hor: '#2a323e' }, fog: '#1c2228', fogD: 0.00035 }, { fov: 32, ocean: { amp: 1.2, len: 1.5, caps: 0.35, foam: 0.7 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'scharnhorst', x: -120, z: -900, hd: 0.4, speed: 3, list: 0.15, sink: { t0: 0, dur: d * 1.25, roll: 0.9, bow: -0.12, depth: 16, ease: 'lin' } },
        { type: 'kgv', x: 3400, z: -6000, hd: Math.PI - 0.3, speed: 8 },
        { type: 'destroyer', x: 1200, z: -2400, hd: 2.4, speed: 14 },
      ]);
      const [sch, doy] = F;
      fireOn(ctx, sch, 0.05, 14, 0, 16, null, { rise: 500, light: true });
      fireOn(ctx, sch, -0.2, 10, 3, 10, null, { rise: 300 });
      fireOn(ctx, sch, 0.3, 10, -2, 7, null, { rise: 200 });
      salvos(ctx, doy, { target: sch, t0: 0.4, every: 3.8, size: 60, flight: 4, spread: 120, nSplash: 4, splashSize: 16, splashH: 90 });
      salvos(ctx, F[2], { target: sch, t0: 1.2, every: 2.5, size: 14, flight: 2, spread: 80, splashSize: 8, splashH: 40 });
      for (let k = 0; k < 6; k++) ctx.flares.push({ t0: -12 + k * 4.5, x: -600 + k * 260, y0: 360, z: -1100 + (k % 2) * 200, fall: 3, life: 40, size: 1.1 });
      snow(w, { count: 3000, box: 70, wind: 5, bright: 0.8 });
      camKeys(w, [{ t: 0, p: [80, 6, 60], l: [-100, 25, -900], fov: 33 }, { t: 1, p: [60, 5.6, 30], l: [-80, 22, -900], fov: 31 }], { bob: 0.7 });
      return finish(ctx, { flarePower: 3e5 });
    },
  });
  NAV('1944-04#6', {
    grade: 'night',
    gradeO: { exposure: 1.28 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'night', { sun: [0.1, 0.24, -1], key: 0.75, sky: { cloud: 0.35, hor: '#3a4a64' }, fog: '#1c2636', fogD: 0.00018 }, { fov: 32, ocean: { amp: 0.2, len: 0.7, foam: 0.1 } });
      const w = ctx.world;
      const L = [];
      for (let k = 0; k < 6; k++) L.push({ type: 'lst', x: -1100 + k * 420, z: -900 - k * 30, hd: 0.07, speed: 4 });
      L.push({ type: 'eboat', x: 1300, z: -520, hd: Math.PI + 0.25, speed: 18 }, { type: 'eboat', x: 1600, z: -700, hd: Math.PI + 0.2, speed: 18 });
      const F = ships(ctx, L);
      const hits = [[2, 0.42], [4, 0.6]];
      for (const [i, f] of hits) {
        const q = F[i].path(d * f);
        ctx.torps.push({ t0: d * f - 8, from: [q.x + 260, q.z + 180], to: [q.x + 6, q.z + 4], speed: 22 });
        ctx.cols.push({ t: d * f, at: onShip(F[i], 0, 0, 7), size: 22, h: 90 });
        ctx.booms.push({ t: d * f, at: onShip(F[i], 0, 5, 3), size: 40, flash: 1 });
        fireOn(ctx, F[i], 0, 8, 0, 16, d * f + 0.3, { rise: 500, light: true });
      }
      for (const k of [6, 7]) ctx.trs.push({ from: [F[k].s.x, 4, F[k].s.z], to: [-200, 10, -900], speed: 500, rate: 7, color: '#ffc070', burst: [1, 2], phase: k, len: 20, width: 1.4 });
      camKeys(w, [{ t: 0, p: [-100, 5, 80], l: [100, 15, -900], fov: 33 }, { t: 1, p: [-80, 4.6, 50], l: [120, 15, -900], fov: 31 }], { bob: 0.35 });
      return finish(ctx);
    },
  });
  NAV('1944-06#3', {
    grade: 'storm',
    gradeO: { exposure: 1.1, lift: [0.014, 0.018, 0.026] },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'storm', { sun: [0.25, 0.06, -1], key: 0.9, keyCol: '#c8ccd4', hemi: 1.0, sky: { zen: '#1e242c', hor: '#6a727a', mid: '#3a424c', cloud: 0.85, sunAmt: 0.3, cloudLit: '#5a626c', cloudDark: '#1e242a' }, fog: '#4a525a', fogD: 0.00024, deep: '#0a1216', sss: '#14222a' }, { fov: 38, ocean: { amp: 1.0, len: 1.3, caps: 0.3, foam: 0.55, sheen: 0.7, glitter: 0.3 } });
      const w = ctx.world;
      const L = [];
      const R = W3.rng(66);
      const types = ['lst', 'lct', 'transport', 'lst', 'lct', 'lst', 'destroyer', 'liberty'];
      for (let c = 0; c < 6; c++)
        for (let r = 0; r < 7; r++) {
          const x = -1300 + c * 480 + R() * 80, z = -160 - r * 380 - R() * 80;
          if (Math.abs(x) < 120 && z > -300) continue;
          L.push({ type: types[(c * 3 + r) % types.length], x, z, hd: 0.08 + (R() - 0.5) * 0.05, speed: 4.5, wakeLen: 30 });
        }
      const F = ships(ctx, L);
      const bl = [];
      F.forEach((r, i) => {
        if (i % 2 === 0) bl.push({ x: r.s.x - 20, y: 120 + (i % 3) * 30, z: r.s.z + 10, at: onShip(r, -r.L * 0.3, 8, 0) });
      });
      balloons(w, bl, { col: '#4a4e52', hd: 0.1 });
      camKeys(w, [{ t: 0, p: [-60, 18, 120], l: [60, 30, -1600], fov: 40 }, { t: 1, p: [-40, 17.5, 100], l: [80, 30, -1600], fov: 38 }], { bob: 0.25, roll: (t) => Math.sin(t * 0.5) * 0.02 });
      rain(w, { count: 1600, box: 60 });
      return finish(ctx);
    },
  });

  NAV('1944-10#5', {
    grade: 'day',
    gradeO: { exposure: 0.94, contrast: 1.2, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'tropic', { sun: [0.45, 0.45, -0.75], key: 2.2, sky: { cloud: 0.75, cloudDark: '#4a5058', zen: '#2e4052', mid: '#56646e', hor: '#8a9290', sunAmt: 0.4 }, fog: '#7a8480', fogD: 0.00016, glitter: 0.4 }, { fov: 34, ocean: { amp: 0.55, len: 1.1, foam: 0.35 } });
      const w = ctx.world;
      // Johnston charging across the frame under a smoke screen; the Japanese battle line beyond the squalls
      const hdJ = Math.PI - 0.12, vJ = 16;
      const F = ships(ctx, [
        { type: 'fletcher', x: 260, z: -380, hd: hdJ, speed: vJ },
        { type: 'fletcher', x: 820, z: -760, hd: hdJ + 0.05, speed: vJ },
        { type: 'escort', x: -900, z: -1300, hd: 0.2, speed: 8 },
        { type: 'yamato', x: -700, z: -3800, hd: 0.25, speed: 10 },
        { type: 'kongo', x: 700, z: -4100, hd: 0.3, speed: 10 },
        { type: 'myoko', x: 1900, z: -3700, hd: 0.3, speed: 11 },
      ]);
      const [joh, hoel, cve, yam, kon, myo] = F;
      bowSpray(ctx, joh, { period: 1.4, size: 3 });
      for (const r of [joh, hoel]) {
        ctx.plumes.push({ at: onShip(r, -r.L * 0.05, 10, 0), h: 50, w0: 8, w1: 70, bend: [700, -120], alpha: 0.9, pow: 0.4 });
        ctx.smokes.push({ at: onShip(r, -r.L * 0.45, 3, 0), size: 26, rise: 30, life: 20, dark: 0.3, alpha: 0.55, spread: 2.5, wind: [3.5, -0.6] });
      }
      salvos(ctx, yam, { target: joh, t0: 0.5, every: 4.2, size: 70, flight: 5, spread: 160, nSplash: 4, splashSize: 18, splashH: 110 });
      salvos(ctx, kon, { target: hoel, t0: 2, every: 4.6, size: 60, flight: 5, spread: 180, nSplash: 3, splashSize: 16, splashH: 90 });
      salvos(ctx, myo, { target: cve, t0: 1.2, every: 3.5, size: 40, flight: 4, spread: 160, nSplash: 3, splashSize: 14, splashH: 70 });
      salvos(ctx, joh, { target: kon, t0: 0.9, every: 2.4, size: 14, splash: false });
      haze(w, { x0: -3500, x1: 3500, z0: -3300, z1: -2600, y: 0, count: 18, size: 420, aspect: 1.3, lift: 0.35, col: '#6a727a', alpha: 0.2, wind: 3, order: 8 });
      rain(w, { count: 500, box: 60 });
      camKeys(w, [{ t: 0, p: [-60, 7, 120], l: [120, 30, -1400], fov: 34 }, { t: 1, p: [-40, 6.5, 100], l: [-40, 30, -1400], fov: 32 }], { bob: 0.35 });
      const w2 = finish(ctx, { colShade: true });
      // the dye-loaded splashes: some columns tinted, muted by the grey light
      const dye = [];
      for (let k = 0; k < 9; k++) {
        const tt = 1 + k * (d / 9);
        const q = joh.path(tt);
        dye.push({ t: tt, x: q.x + (hh(k * 3.3) - 0.5) * 260, z: q.z - 60 - hh(k * 5.5) * 160, size: 18, h: 100 });
      }
      columns(w, dye.filter((_, i) => i % 3 === 0), { col: '#a8807a', shade: 0.55, sunDir: [0.45, 0.45, -0.75] });
      columns(w, dye.filter((_, i) => i % 3 === 1), { col: '#8a9a88', shade: 0.55, sunDir: [0.45, 0.45, -0.75] });
      columns(w, dye.filter((_, i) => i % 3 === 2), { col: '#a8a07a', shade: 0.55, sunDir: [0.45, 0.45, -0.75] });
      return w2;
    },
  });
  NAV('1945-04#1', {
    grade: 'fog',
    gradeO: { exposure: 1.02, contrast: 1.2 },
    make(C) {
      const d = C.dur;
      const ctx = seaCtx(C, 'overcast', { sun: [0.3, 0.55, -0.7], key: 1.1, sky: { cloud: 0.97, cloudLo: 0.12, zen: '#3e464e', mid: '#5a626a', hor: '#7a8288', cloudDark: '#353c44' }, fog: '#6e767c', fogD: 0.0005 }, { fov: 32, ocean: { amp: 0.7, len: 1.2, foam: 0.4, caps: 0.12 } });
      const w = ctx.world;
      const tX = d * 0.78;
      const F = ships(ctx, [
        { type: 'yamato', x: -160, z: -860, hd: 0.35, speed: 6, list: 0.08, sink: { t0: 0, dur: tX * 1.05, roll: 0.3, depth: 3, ease: 'lin' } },
        { type: 'destroyer', x: 900, z: -1500, hd: 0.3, speed: 10 },
      ]);
      const yam = F[0];
      fireOn(ctx, yam, -0.2, 14, 0, 10, null, { rise: 500 });
      fireOn(ctx, yam, 0.1, 16, 4, 7, null, { rise: 300 });
      aaFire(ctx, yam, (k) => [-600 + k * 180, 700, -700 - k * 40], { n: 8, rate: 10 });
      flak(w, { count: 40, box: { x0: -900, x1: 700, y0: 150, y1: 600, z0: -1300, z1: -500 }, size: 18, period: 2.6 });
      const planes = [];
      for (let k = 0; k < 6; k++) {
        const t1 = 1.5 + k * (tX / 6.5);
        const q = yam.path(t1);
        planes.push({ id: k % 2 ? 'avenger' : 'dauntless', scheme: 'usnblue', path: divePath(t1 - 5, [q.x - 600 + k * 120, 650, q.z + 500], [q.x + 20, 120, q.z + 30], t1) });
        ctx.cols.push({ t: t1 + 1, x: q.x + (hh(k) - 0.5) * 120, z: q.z + (hh(k * 3) - 0.5) * 80, size: 20, h: 110 });
      }
      fly(w, planes);
      ctx.booms.push({ t: tX, at: onShip(yam, 60, 10, 0), size: 120, smoke: 1, rise: 10, life: 20, flash: 0.7 });
      ctx.plumes.push({ at: onShip(yam, 50, 0, 0), h: 1800, w0: 180, w1: 700, bend: [300, -100], k: (t) => sstep(tX, tX + 1, t), grow: (t) => sstep(tX, tX + d * 0.25, t), alpha: 0.97, pow: 0.4 });
      camKeys(w, [{ t: 0, p: [-60, 12, 80], l: [-100, 50, -860], fov: 33 }, { t: 1, p: [-40, 11, 40], l: [-60, 90, -860], fov: 34 }], { bob: 0.4 });
      return finish(ctx);
    },
  });
  NAV('1945-07#6', {
    grade: 'night',
    gradeO: { exposure: 1.25 },
    dip: [0.52],
    expoAt: (t, d) => (t < d * 0.52 ? 1 : 0.58),
    make(C) {
      const d = C.dur;
      const tc = d * 0.52;
      const ctx = seaCtx(C, 'night', { sun: [-0.3, 0.3, -1], key: 0.75, sky: { cloud: 0.4 }, fog: '#1c2636', fogD: 0.00022 }, { fov: 32, ocean: { amp: 0.35, len: 0.9, foam: 0.2 } });
      const w = ctx.world;
      const [ind] = ships(ctx, [{ type: 'portland', x: -60, z: -700, hd: 0.3, speed: 1.5, list: 0.25, sink: { t0: 0, dur: tc * 1.05, bow: -0.3, roll: 0.5, depth: 30, ease: 'lin' } }]);
      fireOn(ctx, ind, 0.3, 8, 0, 9, -5, { rise: 260, light: true, out: tc - 2.05 });
      fireOn(ctx, ind, 0.1, 10, 3, 6, -5, { rise: 160, out: tc - 2.05 });
      // dawn: the men in the water
      const men = [];
      for (let i = 0; i < 22; i++) men.push([-40 + i * 4.2 + (hh(i) - 0.5) * 2.5, -1.25, -30 - i * 1.8 + (hh(i * 3) - 0.5) * 6, Math.PI * 0.8 + (hh(i * 5) - 0.5)]);
      const mm = crowdOnLand(ctx, [{ army: 'civ', pose: 'stand', t: 0.3, pal: { tunic: '#8a7a4a', trousers: '#2a2a2a', boots: '#111', skin: '#b08a70', hair: '#2a2018' } }, { army: 'civ', pose: 'reach', t: 0.4, pal: { tunic: '#7a6c44', trousers: '#2a2a2a', boots: '#111', skin: '#b89078', hair: '#1a1410' } }], men) || [];
      // switch the world from night to a grey dawn at the cut
      const U = w.sky, O = w.oceanU;
      const night = { zen: U.uZen.value.clone(), mid: U.uMid.value.clone(), hor: U.uHor.value.clone(), fog: w.scene.fog.color.clone() };
      const dawn = { zen: new T.Color('#3a4656'), mid: new T.Color('#7a8490'), hor: new T.Color('#b0a8a0'), fog: new T.Color('#8a8a88') };
      const keyN = w.keyL.intensity, hemiN = w.hemi.intensity;
      w.on((t) => {
        const B = t > tc;
        const S2 = B ? dawn : night;
        U.uZen.value.copy(S2.zen);
        U.uMid.value.copy(S2.mid);
        U.uHor.value.copy(S2.hor);
        U.uMoon.value = B ? 0 : 1;
        U.uStars.value = B ? 0 : 0.8;
        U.uSunDir.value.set(0.6, 0.08, -0.8).normalize();
        if (!B) U.uSunDir.value.set(-0.3, 0.3, -1).normalize();
        U.uSunCol.value.set(B ? '#f0d8c0' : '#aabcdc');
        O.uZen.value.copy(S2.zen);
        O.uMid.value.copy(S2.mid);
        O.uHor.value.copy(S2.hor);
        O.uDeep.value.set(B ? '#16262c' : '#03080e');
        O.uSunCol.value.set(B ? '#e8d0b8' : '#aabcdc');
        O.uSunDir.value.copy(U.uSunDir.value);
        w.scene.fog.color.copy(S2.fog);
        U.uFogCol.value.copy(S2.fog);
        w.keyL.intensity = B ? 1.4 : keyN;
        w.keyL.color.set(B ? '#f0dcc8' : '#9ab0d8');
        w.keyL.position.set(B ? 240 : -120, B ? 40 : 120, B ? -320 : -400);
        w.hemi.intensity = B ? 1.2 : hemiN;
        w.hemi.color.set(B ? '#9aa4ae' : '#3a4c6c');
        ind.m.visible = !B;
        for (const m of mm) m.visible = B;
      });
      camKeys(w, [{ t: 0, p: [60, 5, 60], l: [-60, 20, -700], fov: 32 }, { t: 0.518, p: [45, 4.6, 40], l: [-60, 16, -700], fov: 31 }, { t: 0.522, p: [8, 2.2, 14], l: [-10, -0.5, -40], fov: 40 }, { t: 1, p: [4, 2.0, 8], l: [-14, -0.5, -46], fov: 38 }], { bob: 0.5 });
      return finish(ctx);
    },
  });

  /* ================================================================== AIR scenes */
  const AIR = (id, E) => (TABLE[id] = Object.assign({ kit: 'air' }, E));
  /* a world for the air: sky, light, thin aerial haze over kilometres; o.sea: ocean below */
  function airCtx(C, lookName, over, wo = {}) {
    const look = seaLook(lookName, Object.assign({ fogD: 0.00006 }, over || {}));
    const world = baseWorld(C, look, Object.assign({ sea: !!wo.sea, far: 80000, near: 1 }, wo, { ocean: Object.assign({ R: 40000, n: 320, p: 2.8, far: 9000 }, wo.ocean || {}) }));
    return { C, world, look, R: W3.rng(C.seed || 1), dur: C.dur, night: !!look.night, fires: [], smokes: [], plumes: [], booms: [], cols: [], guns: [], flares: [], trs: [], torps: [], beams: [], F: [] };
  }
  /* a formation flying along a lead path: offsets [[dx, dy, dz]...] in the lead's frame (x forward, z right) */
  function formation(lead, offs, o = {}) {
    return offs.map((off, i) => {
      const weave = o.weave == null ? 1 : o.weave;
      const path = (t) => {
        const p = lead(t), a = lead(t - 0.5), b = lead(t + 0.5);
        let fx = b[0] - a[0], fz = b[2] - a[2];
        const fl = Math.hypot(fx, fz) || 1;
        fx /= fl;
        fz /= fl;
        const rx = -fz, rz = fx;
        const w1 = Math.sin(t * 0.6 + i * 1.7) * 2 * weave, w2 = Math.sin(t * 0.45 + i * 2.3) * 1.2 * weave;
        return [p[0] + fx * off[0] + rx * (off[2] + w1), p[1] + off[1] + w2, p[2] + fz * off[0] + rz * (off[2] + w1)];
      };
      return Object.assign({ id: o.id || 'b17', path, scheme: o.scheme, trail: o.trail ? JSON.parse(JSON.stringify(o.trail)) : null, bankK: o.bankK == null ? 0.5 : o.bankK }, o.each ? o.each(i) : {});
    });
  }
  /* a camera travelling with a moving frame: keys relative to base(t) */
  function camWith(world, base, keys, o = {}) {
    camKeys(world, keys, Object.assign({}, o, { follow: (t) => base(t), look: o.lookAbs ? o.lookAbs : (t) => {
      // look target relative to the moving base
      const d = world.dur || 12;
      const u = clamp(t / d);
      let i = 0;
      while (i < keys.length - 2 && u > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
      const k = b.t > a.t ? sstep(a.t, b.t, u) : 0;
      const q = base(t);
      return [lerp(a.l[0], b.l[0], k) + q[0], lerp(a.l[1], b.l[1], k) + q[1], lerp(a.l[2], b.l[2], k) + q[2]];
    } }));
  }
  const CONTRAIL = { kind: 'contrail', engines: 'all', len: 26, w0: 1.2, w1: 16, gap: 0.35 };
  AIR('1939-12#4', {
    grade: 'cold',
    gradeO: { exposure: 1.0, contrast: 1.24 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [0.75, 0.22, -0.55], key: 2.4, keyCol: '#fff0dc', sky: { zen: '#1e3450', mid: '#4e6680', hor: '#909aa4', cloud: 0.1, sunAmt: 0.6, cirrus: 0.25, disc: 0 }, fog: '#8a949e', fogD: 0.00005, deep: '#0c1c26', sss: '#142c34' }, { sea: true, fov: 34, ocean: { amp: 0.3, len: 0.5, glitter: 0.7, sheen: 0.8, rip: 0.7, center: [0, -8000] } });
      const w = ctx.world;
      const V = 80, H0 = 2800;
      const lead = (t) => [0, H0, -V * t];
      const base = (t) => [0, 0, -V * t];
      const wel = formation(lead, [[0, 0, 0], [-34, -6, -36], [-34, 5, 36], [-80, -12, -10], [-112, -18, -48], [-112, -6, 32]], { id: 'wellington', scheme: 'raf', each: (i) => (i === 4 ? { trail: { kind: 'smoke', engines: [0], len: 5, w0: 3, w1: 24 } } : {}) });
      const fighters = [];
      for (let k = 0; k < 4; k++) {
        const t0 = 1.2 + k * (d / 4.2);
        const x0 = (k % 2 ? 1 : -1) * (80 + k * 20);
        fighters.push({ id: 'bf109', scheme: 'lw', path: keyPath([[t0 - 4, x0 * 3, H0 + 900, -V * (t0 - 4) - 1600], [t0, x0, H0 + 120, -V * t0 - 260], [t0 + 1.6, -x0 * 0.3, H0 - 40, -V * (t0 + 1.6) + 40], [t0 + 5, -x0 * 2, H0 - 600, -V * (t0 + 5) + 800]]) });
        ctx.trs.push({ from: [x0 * 1.4, H0 + 280, -V * (t0 - 0.9) - 500], to: [0, H0, -V * (t0 + 0.2)], speed: 700, rate: 12, color: '#ffd080', burst: [0.9, 99], phase: -(t0 - 0.9) + 99 * 0, len: 20, width: 1.5, life: 0.8 });
      }
      fly(w, [...wel, ...fighters]);
      cumulus(w, Array.from({ length: 16 }, (_, i) => ({ x: -5000 + hh(i * 3.1) * 10000, y: 600, z: -3000 - hh(i * 5.3) * 12000, r: 300 + hh(i) * 300, h: 240 })), { sun: [0.12, 0.2, -1], lit: '#e8e4dc', dark: '#6a7280', alpha: 0.75 });
      camWith(w, base, [{ t: 0, p: [70, H0 + 40, 140], l: [-40, H0 - 260, -1400], fov: 34 }, { t: 1, p: [60, H0 + 36, 120], l: [-30, H0 - 250, -1400], fov: 32 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  /* a dive-bomber shot: the camera rides above and behind a bomber that tips over into its dive;
     the target ship far below with her wake, splashes and flak all around */
  function diveShot(C, o) {
    const d = C.dur;
    const ctx = airCtx(C, o.look || 'day', Object.assign({ deep: '#12324a', sss: '#1c4a5a' }, o.lookO || {}), { sea: true, fov: o.fov || 40, ocean: Object.assign({ amp: 0.35, len: 0.45, rip: 0.6, center: [0, -2000] }, o.ocean || {}) });
    const w = ctx.world;
    const F = ships(ctx, o.ships);
    const tgt = F[0];
    const tq = (t) => { const q = tgt.path(t); return [q.x, 0, q.z]; };
    const H0 = o.alt || 2400;
    // the lead bomber: level flight, then over into a 70° dive toward the target
    const tTip = d * (o.tip || 0.25);
    const aim = tq(d * 0.9);
    const start = [aim[0] - 1400, H0, aim[2] + 900];
    const bomber = (dx, dz, dt, tip) => {
      const t1 = tip + dt;
      const pTip = [start[0] + dx + 70 * t1 * 0.6, H0 + dz * 0.2, start[2] + dz - 45 * t1 * 0.6];
      const pEnd = [aim[0] + dx * 0.2, 450, aim[2] + dz * 0.2];
      return keyPath([[-6, pTip[0] - 70 * (t1 + 6) * 0.6, H0 + dz * 0.2, pTip[2] + 45 * (t1 + 6) * 0.6], [t1, pTip[0], pTip[1], pTip[2]], [t1 + 1.2, pTip[0] + 60, pTip[1] - 40, pTip[2] - 38], [t1 + 9, pEnd[0], pEnd[1], pEnd[2]], [t1 + 11, pEnd[0] + 200, 200, pEnd[2] - 150]]);
    };
    const planes = [];
    const n = o.n || 5;
    const paths = [];
    for (let k = 0; k < n; k++) {
      const dx = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40, dz = Math.ceil(k / 2) * 30;
      const p = bomber(dx, dz, -k * 1.6 + 0.2, tTip);
      paths.push(p);
      planes.push({ id: o.id || 'stuka', scheme: o.scheme, path: p, roll: (t) => (t > tTip - k * 1.6 && t < tTip - k * 1.6 + 1.5 ? Math.sin(clamp((t - tTip + k * 1.6) / 1.5) * Math.PI) * 1.4 : 0) });
      // bombs released at the bottom of the dive raise columns around the ship
      const tb = tTip - k * 1.6 + 0.2 + 9 + 3;
      const q = tq(tb);
      if (tb > 0) ctx.cols.push({ t: tb, x: q[0] + (hh(k * 3.1) - 0.5) * 160, z: q[2] + (hh(k * 5.7) - 0.5) * 120, size: 22, h: 120 });
    }
    // columns already rising when the shot opens
    for (let k = 0; k < 4; k++) {
      const tb = -2 + k * (d / 3.5);
      const q = tq(tb);
      ctx.cols.push({ t: tb, x: q[0] + (hh(k * 7.1) - 0.5) * 220, z: q[2] + (hh(k * 9.3) - 0.5) * 160, size: 20, h: 110 });
    }
    if (o.hits) for (const [i, f, u] of o.hits) {
      ctx.booms.push({ t: d * f, at: onShip(F[i], u * F[i].L, 16, 0), size: 40 });
      fireOn(ctx, F[i], u, 16, 0, 16, d * f, { rise: 700, spread: 8 });
    }
    if (o.burning) for (const [i, u, sz] of o.burning) fireOn(ctx, F[i], u, 16, 0, sz, null, { rise: 800, spread: 8 });
    fly(w, planes);
    flak(w, { count: o.flak || 50, box: { x0: aim[0] - 1400, x1: aim[0] + 900, y0: 500, y1: H0 + 200, z0: aim[2] - 900, z1: aim[2] + 900 }, size: 26, period: 3, near: (t) => paths[0](t), nearR: 260, nearK: 0.35 });
    if (o.clouds) cumulus(w, o.clouds, { sun: ctx.look.sun, lit: '#f0ece4', dark: '#7a828a', alpha: 0.82 });
    for (const [i, n2] of o.aa || []) aaFire(ctx, F[i], (k) => [aim[0] - 400 + k * 150, 900 + k * 90, aim[2] + 200 - k * 60], { n: n2, len: 30, width: 3 });
    if (o.extra) o.extra(ctx, w, { lead: paths[0], tq, aim, H0, F });
    // camera: riding above and behind the lead bomber, looking down past it at the ship
    const lead = paths[0];
    camKeys(w, [{ t: 0, p: [0, 0, 0], l: [0, 0, 0], fov: o.fov || 40 }, { t: 1, p: [0, 0, 0], l: [0, 0, 0], fov: (o.fov || 40) - 2 }], {
      hand: 0.4,
      follow: (t) => {
        const tt = Math.min(t, tTip + 0.8);
        const p = lead(tt), q = lead(tt - 0.4);
        if (o.camStay) {
          // the camera keeps its level flight while the bombers peel off below it
          const u = Math.max(0, t - tTip - 0.8);
          const fx0 = p[0] - q[0], fz0 = p[2] - q[2], fl0 = Math.hypot(fx0, fz0) || 1;
          return [p[0] - (fx0 / fl0) * 38 + (fx0 / fl0) * 60 * u, p[1] + 14, p[2] - (fz0 / fl0) * 38 + 6 + (fz0 / fl0) * 60 * u];
        }
        const k = sstep(tTip - 0.5, tTip + 3, t);
        const pd = lead(t);
        const fx = p[0] - q[0], fy = p[1] - q[1], fz = p[2] - q[2], fl = Math.hypot(fx, fy, fz) || 1;
        // before the dive: behind and above; in the dive: the camera tips over after it
        return [lerp(p[0] - (fx / fl) * 38, pd[0] - 34, k), lerp(p[1] + 14, pd[1] + 40, k), lerp(p[2] - (fz / fl) * 38 + 6, pd[2] + 28, k)];
      },
      look: (t) => {
        const k = sstep(tTip - 1.5, tTip + 2, t);
        const p = lead(t);
        const s = tq(t);
        return [lerp(p[0] + (s[0] - p[0]) * 0.35, s[0], k), lerp(p[1] - 200, 0, k), lerp(p[2] + (s[2] - p[2]) * 0.35, s[2], k)];
      },
    });
    return finish(ctx);
  }
  AIR('1941-01#2', {
    grade: 'day',
    gradeO: { exposure: 1.02, contrast: 1.2 },
    make(C) {
      return diveShot(C, {
        look: 'tropic',
        lookO: { sun: [0.4, 0.8, -0.4], key: 3, sky: { zen: '#2e4a66', mid: '#6a88a0', hor: '#b0bcc0', cloud: 0.2 }, fog: '#a8b4bc', fogD: 0.00007 },
        ships: [
          { type: 'illustrious', x: 0, z: -2600, hd: 0.5, speed: 13, turn: 0.012 },
          { type: 'warspite', x: -900, z: -3400, hd: 0.45, speed: 13 },
          { type: 'destroyer', x: 700, z: -2200, hd: 0.5, speed: 14 },
          { type: 'destroyer', x: -500, z: -1700, hd: 0.5, speed: 14 },
          { type: 'destroyer', x: 1100, z: -3300, hd: 0.5, speed: 14 },
        ],
        id: 'stuka', scheme: 'lw', alt: 2400, n: 5, tip: 0.22,
        hits: [[0, 0.55, 0.1], [0, 0.72, -0.2]],
        aa: [[1, 5], [2, 3], [3, 3]],
      });
    },
  });
  AIR('1942-06#2', {
    grade: 'day',
    gradeO: { exposure: 1.02, contrast: 1.2 },
    make(C) {
      return diveShot(C, {
        look: 'tropic',
        lookO: { sun: [0.3, 0.75, -0.55], key: 3, sky: { zen: '#30485e', mid: '#6a8294', hor: '#aab4b4', cloud: 0.5 }, fog: '#a4aeb0', fogD: 0.00007 },
        ships: [
          { type: 'jcarrier', x: 0, z: -2500, hd: 0.9, speed: 13, turn: 0.015 },
          { type: 'jcarrier', x: -1600, z: -3600, hd: 0.8, speed: 12, turn: 0.01 },
          { type: 'jcarrier', x: 1500, z: -4200, hd: 0.7, speed: 12 },
          { type: 'kongo', x: -700, z: -1600, hd: 0.8, speed: 13 },
          { type: 'destroyer', x: 900, z: -1900, hd: 0.8, speed: 14 },
          { type: 'destroyer', x: -2200, z: -2600, hd: 0.8, speed: 14 },
        ],
        id: 'dauntless', scheme: 'usn', alt: 3000, n: 6, tip: 0.2,
        hits: [[0, 0.62, 0.05], [0, 0.78, -0.25]],
        burning: [[1, 0.1, 20], [2, -0.1, 16]],
        clouds: Array.from({ length: 12 }, (_, i) => ({ x: -3000 + hh(i * 3.3) * 6000, y: 1400, z: -600 - hh(i * 7.7) * 5000, r: 260 + hh(i) * 200, h: 200 })),
        aa: [[3, 5], [4, 3]],
      });
    },
  });
  AIR('1942-05#2', {
    grade: 'day',
    gradeO: { exposure: 1.02, contrast: 1.2 },
    make(C) {
      return diveShot(C, {
        look: 'tropic',
        lookO: { sun: [-0.3, 0.7, -0.6], key: 3, sky: { zen: '#2e4a60', mid: '#6a8496', hor: '#acb6b6', cloud: 0.45 }, fog: '#a6b0b2', fogD: 0.00007 },
        ships: [
          { type: 'shoho', x: 0, z: -2300, hd: 0.2, speed: 13, turn: 0.035 },
          { type: 'myoko', x: -1500, z: -3600, hd: 0.4, speed: 13 },
          { type: 'destroyer', x: 1300, z: -3000, hd: 0.3, speed: 14 },
        ],
        id: 'dauntless', scheme: 'usn', alt: 2600, n: 5, tip: 0.24,
        hits: [[0, 0.5, 0.15], [0, 0.66, -0.1], [0, 0.8, 0.3]],
        clouds: Array.from({ length: 10 }, (_, i) => ({ x: -2500 + hh(i * 3.1) * 5000, y: 1200, z: -900 - hh(i * 6.7) * 4000, r: 240 + hh(i) * 180, h: 180 })),
      });
    },
  });

  AIR('1940-07#4', {
    grade: 'day',
    gradeO: { exposure: 1.0, contrast: 1.18, sat: 0.5 },
    make(C) {
      return diveShot(C, {
        look: 'day',
        lookO: { sun: [0.5, 0.6, -0.6], key: 2.6, sky: { zen: '#34506a', mid: '#6e8498', hor: '#a0a8ae', cloud: 0.3, cirrus: 0.4 }, deep: '#1a3440', sss: '#2a4a4a', fog: '#9aa2a8', fogD: 0.00008 },
        ocean: { amp: 0.7, len: 1.0, caps: 0.12 },
        ships: [
          { type: 'coaster', x: 0, z: -2200, hd: 0.1, speed: 4 },
          { type: 'coaster', x: -420, z: -2140, hd: 0.1, speed: 4 },
          { type: 'coaster', x: 420, z: -2260, hd: 0.1, speed: 4 },
          { type: 'coaster', x: 840, z: -2320, hd: 0.1, speed: 4 },
          { type: 'coaster', x: -840, z: -2080, hd: 0.1, speed: 4 },
          { type: 'destroyer', x: 200, z: -1800, hd: 0.1, speed: 8 },
        ],
        id: 'stuka', scheme: 'lw', alt: 1800, n: 4, tip: 0.28, camStay: true,
        hits: [[1, 0.6, 0]],
        extra: (ctx, w, q) => {
          // Hurricanes falling on the Stukas out of the bright sky, contrails knotting above
          const hur = [];
          for (let k = 0; k < 3; k++) {
            const t0 = C.dur * (0.35 + k * 0.12);
            const p = q.lead(t0 + 2);
            hur.push({ id: 'hurricane', scheme: 'raf', path: keyPath([[t0 - 5, p[0] + 900, p[1] + 1400, p[2] - 600], [t0, p[0] + 200, p[1] + 300, p[2] - 100], [t0 + 3, p[0] - 200, p[1] - 300, p[2] + 100], [t0 + 8, p[0] - 1000, p[1] - 700, p[2] + 300]]) });
          }
          const hi = [];
          for (let k = 0; k < 5; k++) {
            const cx = -600 + k * 400, cz = -2500 - k * 200, r = 400 + k * 90, sp = 0.18 + k * 0.03;
            hi.push({ id: k % 2 ? 'spitfire' : 'bf109', scheme: k % 2 ? 'raf' : 'lw', path: (t) => [cx + Math.cos(t * sp + k) * r, 5200 + Math.sin(t * sp * 2 + k) * 200, cz + Math.sin(t * sp + k) * r * 0.6], trail: { kind: 'contrail', engines: 'center', len: 40, w0: 2, w1: 30, gap: 0.2 }, scale: 1 });
          }
          fly(w, [...hur, ...hi]);
          shore(w, { z: -9000, dir: -1, slope: 0.5, max: 110, hills: 30, size: 30000, seg: 120, center: [0, -16000], veg: '#5a6a44', veg2: '#4a5a3a', sand: '#d8d4c8', rock: '#d0ccc0', beach: 4 });
        },
      });
    },
  });
  AIR('1944-10#6', {
    grade: 'storm',
    gradeO: { exposure: 1.04, contrast: 1.2, sat: 0.45 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'overcast', { sun: [0.3, 0.6, -0.7], key: 1.3, sky: { cloud: 0.96, cloudLo: 0.12, zen: '#3a424a', mid: '#586068', hor: '#7a8286', cloudDark: '#30363c' }, fog: '#6a7276', fogD: 0.00035 }, { sea: true, fov: 34, ocean: { amp: 0.6, len: 1.1, foam: 0.4, caps: 0.1, R: 9000, n: 300, p: 2.6, center: [0, -600], far: 2600 } });
      const w = ctx.world;
      const F = ships(ctx, [
        { type: 'escort', x: -80, z: -720, hd: 0.25, speed: 8 },
        { type: 'escort', x: -900, z: -1500, hd: 0.25, speed: 8 },
        { type: 'destroyer', x: 500, z: -900, hd: 0.3, speed: 12 },
        { type: 'destroyer', x: -1300, z: -700, hd: 0.2, speed: 12 },
      ]);
      const [stlo, cve2, de1, de2] = F;
      fireOn(ctx, cve2, 0.1, 13, 0, 10, null, { rise: 500 });
      const tHit = d * 0.66;
      const hitP = onShip(stlo, 10, 13, 0);
      const q = stlo.path(tHit);
      const zp = { id: 'zero', scheme: 'ijngrey', path: keyPath([[tHit - 9, q.x + 1500, 900, q.z - 900], [tHit - 5, q.x + 700, 600, q.z - 400], [tHit, q.x + 5, 15, q.z + 2], [tHit + 1, q.x - 60, -40, q.z + 40]]), trail: { kind: 'fire', engines: 'center', len: 3.5, w0: 3, w1: 30, fireSize: 3 }, k: (t) => (t < tHit + 0.05 ? 1 : 0) };
      const z2 = { id: 'zero', scheme: 'ijngrey', path: keyPath([[-2, 2600, 700, -2600], [d * 0.5, -400, 180, -1600], [d, -2600, 120, -600]]), trail: { kind: 'smoke', engines: 'center', len: 5, w0: 3, w1: 30 } };
      fly(w, [zp, z2]);
      ctx.booms.push({ t: tHit, at: hitP, size: 60, smoke: 1, rise: 10, flash: 1 });
      fireOn(ctx, stlo, 0.05, 13, 0, 16, tHit, { rise: 700, spread: 9 });
      for (const r of [stlo, de1, de2]) aaFire(ctx, r, (k) => { const p = zp.path(tHit - 5 + k * 0.4); return [p[0] + 60, p[1] + 60, p[2]]; }, { n: 5, rate: 11, cols: ['#ffc070', '#ff7040', '#ffe0a0'] });
      flak(w, { count: 40, box: { x0: -600, x1: 1600, y0: 200, y1: 700, z0: -1600, z1: -400 }, size: 16, period: 2.8 });
      for (const r of [de1, de2]) ctx.plumes.push({ at: onShip(r, -r.L * 0.1, 10, 0), h: 70, w0: 10, w1: 90, bend: [-700, 250], alpha: 0.85, pow: 0.4 });
      camKeys(w, [{ t: 0, p: [180, 11, -140], l: [-20, 110, -720], fov: 36 }, { t: 1, p: [190, 11, -170], l: [-40, 60, -720], fov: 34 }], { bob: 0.5, follow: (t) => { const p = shipPose(w, de1, t); const p0 = de1.path(0); return [p.x - p0.x, p.y, p.z - p0.z]; } });
      return finish(ctx);
    },
  });
  AIR('1943-03#3', {
    grade: 'day',
    gradeO: { exposure: 1.02, contrast: 1.18, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'tropic', { sun: [0.5, 0.5, -0.7], key: 2.8, sky: { cloud: 0.5, hor: '#b4b8b0' }, fog: '#a8aca6', fogD: 0.00022 }, { sea: true, fov: 36, ocean: { amp: 0.4, len: 0.9, foam: 0.25, R: 12000, n: 300, p: 2.6, center: [0, -1500], far: 3000 } });
      const w = ctx.world;
      const V = 90;
      const F = ships(ctx, [
        { type: 'transport', x: -300, z: -1800, hd: 0.9, speed: 3, list: 0.1 },
        { type: 'transport', x: 250, z: -2100, hd: 0.9, speed: 3 },
        { type: 'transport', x: 800, z: -2500, hd: 0.9, speed: 2, list: 0.25, sit: 2 },
        { type: 'transport', x: -900, z: -2600, hd: 0.9, speed: 3 },
        { type: 'destroyer', x: 1400, z: -2000, hd: 0.8, speed: 10 },
      ]);
      fireOn(ctx, F[0], 0.1, 10, 0, 12, null, { rise: 500 });
      fireOn(ctx, F[2], 0, 9, 0, 16, null, { rise: 700 });
      fireOn(ctx, F[3], -0.2, 10, 0, 9, d * 0.3, { rise: 400 });
      ctx.booms.push({ t: d * 0.62, at: onShip(F[1], 0, 10, 0), size: 70, smoke: 1, flash: 1 });
      fireOn(ctx, F[1], 0, 10, 0, 18, d * 0.62, { rise: 800 });
      for (let k = 0; k < 8; k++) ctx.cols.push({ t: 0.5 + k * (d / 8), x: -600 + hh(k * 2.1) * 1400, z: -1700 - hh(k * 3.3) * 700, size: 16, h: 60 });
      const lead = (t) => [-40 + 20 * t, 45, 600 - V * t];
      const b25 = formation(lead, [[0, 0, 0], [-40, 6, 60], [-60, 2, -70]], { id: 'b25', scheme: 'usaaf', weave: 0.6 });
      const b17 = formation((t) => [-400 + 20 * t, 700, 200 - 80 * t], [[0, 0, 0], [-60, 10, 60], [-60, -8, -60]], { id: 'b17', scheme: 'usaaf' });
      const zs = [0, 1].map((k) => ({ id: 'zero', scheme: 'ijn', path: (t) => [600 + Math.cos(t * 0.3 + k * 3) * 700, 1400 + k * 200, -1600 + Math.sin(t * 0.3 + k * 3) * 500] }));
      fly(w, [...b25, ...b17, ...zs]);
      for (let k = 0; k < 4; k++) ctx.trs.push({ from: [-100 + k * 300, 10, -1900 - k * 100], to: [0, 120 + k * 30, -600], speed: 500, rate: 8, color: '#ffb070', burst: [1, 1.5], phase: k, len: 24, width: 2 });
      camWith(w, (t) => [20 * t, 0, 600 - V * t], [{ t: 0, p: [-50, 58, 70], l: [-30, 40, -400], fov: 36 }, { t: 1, p: [-50, 58, 70], l: [-20, 35, -400], fov: 36 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  AIR('1944-03#5', {
    grade: 'night',
    gradeO: { exposure: 1.25 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'night', { sun: [-0.5, 0.32, -1], key: 1.0, keyCol: '#b8c8e8', sky: { cloud: 0, stars: 1, moon: 1, moonSize: 1.3, zen: '#0a1220', mid: '#1c2a42', hor: '#34465e', sunAmt: 0.08 }, fog: '#26344a', fogD: 0.00004 }, { fov: 36 });
      const w = ctx.world;
      const V = 75, H0 = 6000;
      cloudDeck(w, { y: H0 - 2400, cover: 0.55, scale: 0.0006, lit: '#7a8aa4', dark: '#1c2436', sun: [-0.5, 0.32, -1], soft: 0.3 });
      const lead = (t) => [0, H0, -V * t];
      const L = formation(lead, [[0, 0, 0], [-260, 30, -120], [240, -40, -260], [520, 20, -60], [820, -10, -300], [1150, 40, -120], [1500, 0, -340], [1900, 30, -180]], { id: 'lancaster', scheme: 'rafnight', trail: { kind: 'contrail', engines: 'all', len: 3.5, w0: 0.6, w1: 4, gap: 0.35, col: '#d0d8e8', col2: '#4a5a78', alpha: 0.35 } });
      const falls = [0.25, 0.6].map((f, k) => {
        const t0 = d * f;
        const x0 = -400 - k * 300;
        return { id: 'lancaster', scheme: 'rafnight', path: keyPath([[t0 - 6, x0, H0 - 60, -V * (t0 - 6) - 900 - k * 400], [t0, x0, H0 - 180, -V * t0 - 950 - k * 400], [t0 + 8, x0 - 150, H0 - 1400, -V * (t0 + 8) - 700 - k * 400], [t0 + 14, x0 - 250, H0 - 2600, -V * (t0 + 14) - 600 - k * 400]]), roll: (t) => Math.max(0, t - t0) * 0.25, trail: [{ kind: 'fire', engines: [1], len: 4, w0: 3, w1: 22, fireSize: 5, light: 60000 }] };
      });
      const nf = { id: 'ju88', scheme: 'lwnight', path: keyPath([[-2, -600, H0 - 500, -V * -2 - 500], [d * 0.5, -150, H0 - 120, -V * d * 0.5 - 300], [d + 2, 500, H0 + 100, -V * (d + 2) - 150]]) };
      fly(w, [...L, ...falls, nf]);
      flak(w, { count: 16, night: true, box: { x0: -1500, x1: 1500, y0: H0 - 600, y1: H0 + 300, z0: -3000, z1: -600 }, size: 22, period: 3.5 });
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [-320, H0 + 70, 520], l: [400, H0 - 260, -1400], fov: 36 }, { t: 1, p: [-300, H0 + 64, 500], l: [420, H0 - 250, -1420], fov: 34 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  AIR('1943-10#4', {
    grade: 'cold',
    gradeO: { exposure: 0.88, contrast: 1.24 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [0.5, 0.4, -0.75], key: 2.6, sky: { zen: '#0e2240', mid: '#34506e', hor: '#7a8a9c', cloud: 0, cirrus: 0.3, sunAmt: 0.6 }, fog: '#7e8c9c', fogD: 0.00003 }, { fov: 40 });
      const w = ctx.world;
      const V = 75, H0 = 7200;
      cloudDeck(w, { y: H0 - 3000, cover: 0.38, scale: 0.0005, lit: '#b8c0ca', dark: '#5a6676', sun: [0.5, 0.4, -0.75], soft: 0.3 });
      aerialGround(w, { size: 60000, seg: 30, center: [0, -20000], res: 1024, kind: 'fields', pal: 'fields', seed: 23, fieldsN: 6000, fieldScale: 0.3, woods: 200, towns: [{ u: 0.5, v: 0.4, r: 0.02, n: 1500 }, { u: 0.3, v: 0.6, r: 0.015, n: 900 }] });
      const farG = new T.Mesh(new T.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3e4636', roughness: 1 }));
      farG.position.set(0, -400, 0);
      w.scene.add(farG);
      const lead = (t) => [0, H0, -V * t];
      const offs = [[0, 0, 0], [-40, -12, 50], [-40, 12, -50], [-90, -30, 0], [-130, 20, 60], [-130, -24, -70], [60, 40, 110], [30, 30, 170], [20, 50, -160], [-200, 10, 20], [-220, -30, 120], [100, -50, -110]];
      const B = formation(lead, offs, { id: 'b17', scheme: 'metal', trail: { kind: 'contrail', engines: 'all', len: 6, w0: 0.8, w1: 6, gap: 0.4, alpha: 0.35 } });
      const tF = d * 0.4;
      const falling = { id: 'b17', scheme: 'metal', path: keyPath([[-4, 90, H0 - 20, -V * -4 - 300], [tF, 90, H0 - 40, -V * tF - 300], [tF + 6, 160, H0 - 500, -V * (tF + 6) - 150], [tF + 12, 260, H0 - 1500, -V * (tF + 12)]]), roll: (t) => Math.max(0, t - tF) * 0.18, trail: [{ kind: 'fire', engines: [0], len: 4, w0: 3, w1: 26, fireSize: 4 }] };
      const fighters = [];
      for (let k = 0; k < 5; k++) {
        const t0 = 1 + k * (d / 5);
        const sx = k % 2 ? 1 : -1;
        fighters.push({ id: k % 2 ? 'fw190' : 'bf109', scheme: 'lw', path: keyPath([[t0 - 4, sx * 500, H0 + 700, -V * (t0 - 4) - 1400], [t0, sx * 120, H0 + 60, -V * t0 - 300], [t0 + 2, -sx * 80, H0 - 150, -V * (t0 + 2) + 60], [t0 + 6, -sx * 600, H0 - 900, -V * (t0 + 6) + 800]]) });
        ctx.trs.push({ from: [sx * 180, H0 + 180, -V * (t0 - 0.6) - 500], to: [0, H0, -V * (t0 + 0.1) - 100], speed: 800, rate: 12, color: '#ffd080', burst: [0.7, 99], phase: -(t0 - 0.6), len: 18, width: 1.4, life: 0.7 });
      }
      fly(w, [...B, falling, ...fighters]);
      flak(w, { count: 36, box: { x0: -900, x1: 900, y0: H0 - 400, y1: H0 + 250, z0: -2600, z1: -300 }, size: 20, period: 3.2, near: (t) => lead(t), nearR: 260, nearK: 0.4 });
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [-160, H0 + 30, 120], l: [60, H0 - 80, -500], fov: 40 }, { t: 1, p: [-150, H0 + 26, 100], l: [80, H0 - 60, -520], fov: 38 }], { hand: 0.5 });
      return finish(ctx);
    },
  });
  AIR('1944-02#1', {
    grade: 'cold',
    gradeO: { exposure: 0.9, contrast: 1.24 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [-0.5, 0.35, -0.8], key: 2.6, sky: { zen: '#0c1e3a', mid: '#2a4668', hor: '#6e84a0', cloud: 0, cirrus: 0.1, sunAmt: 0.6 }, fog: '#7e90a6', fogD: 0.000025 }, { fov: 40 });
      const w = ctx.world;
      const V = 75, H0 = 7800;
      cloudDeck(w, { y: H0 - 4600, cover: 0.4, scale: 0.0004, lit: '#b8c2ce', dark: '#5a6a7c', sun: [-0.5, 0.35, -0.8] });
      aerialGround(w, { size: 60000, seg: 30, center: [0, -24000], res: 1024, kind: 'fields', pal: 'fields', seed: 31, fieldsN: 6000, fieldScale: 0.3, woods: 200, towns: [{ u: 0.45, v: 0.45, r: 0.02, n: 1500 }] });
      const farG = new T.Mesh(new T.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3e4636', roughness: 1 }));
      farG.position.set(0, -400, 0);
      w.scene.add(farG);
      const all = [];
      for (let b = 0; b < 5; b++) {
        const bx = -500 - b * 700, bz = -1200 - b * 1500 + (b % 2) * 300, by = H0 + 150 - b * 60;
        const lead = (t) => [bx, by, bz - V * t];
        all.push(...formation(lead, [[0, 0, 0], [-50, -15, 60], [-50, 15, -60], [-110, -25, 10], [-160, 10, 80], [-160, -20, -80]], { id: b % 2 ? 'b24' : 'b17', scheme: b % 2 ? 'usaaf' : 'metal', trail: { kind: 'contrail', engines: 'center', len: 7, w0: 1.2, w1: 12, gap: 0.3, alpha: 0.45 } }));
      }
      const mus = [];
      for (let k = 0; k < 4; k++) {
        const t0 = d * (0.2 + k * 0.1);
        mus.push({ id: 'p51', scheme: 'metal', path: keyPath([[-3, 60 + k * 36, H0 + 60 + k * 6, -V * -3 - 220 - k * 30], [t0, 60 + k * 36, H0 + 60 + k * 6, -V * t0 - 220 - k * 30], [t0 + 3, 260 + k * 36, H0 - 150, -V * (t0 + 3) - 280], [t0 + 9, 800, H0 - 1400, -V * (t0 + 9) - 700]]), trail: { kind: 'contrail', engines: 'center', len: 7, w0: 0.8, w1: 6, gap: 0.3, alpha: 0.45 } });
      }
      const g = [0, 1, 2].map((k) => ({ id: 'bf109', scheme: 'lw', path: (t) => [900 + k * 120, H0 - 2200 + t * 30, -1400 - k * 90 - 50 * t] }));
      fly(w, [...all, ...mus, ...g]);
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [30, H0 + 90, 40], l: [-500, H0 - 60, -1600], fov: 40 }, { t: 1, p: [20, H0 + 80, 30], l: [-450, H0 - 80, -1600], fov: 38 }], { hand: 0.4 });
      return finish(ctx);
    },
  });
  /* ================================================================== architecture */
  /* A kit that accumulates geometry per material (with a tint per piece) and flushes it as a few
     merged meshes. UVs are planar in metres so the street textures tile at their true scale. */
  function uvMetres(g) {
    const p = g.attributes.position, n = g.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ny > nx && ny > nz) {
        uv[i * 2] = x;
        uv[i * 2 + 1] = z;
      } else if (nx > nz) {
        uv[i * 2] = z;
        uv[i * 2 + 1] = y;
      } else {
        uv[i * 2] = x;
        uv[i * 2 + 1] = y;
      }
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return g;
  }
  const MATC = {};
  function archMat(name) {
    if (MATC[name] && MATC[name].__T === T) return MATC[name];
    const S3 = NF.STREET3D;
    const surf = (n, per, o) => (S3 && S3.surfMat ? S3.surfMat(n, per, { bump: o.bump || 1, mat: Object.assign({ vertexColors: true, roughness: o.r || 0.92 }, o.mat || {}) }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: o.r || 0.92 }));
    let m;
    if (name === 'plaster') m = surf('plaster', 0.25, { bump: 0.6 });
    else if (name === 'brick') m = surf('brick', 0.5, { bump: 1.2 });
    else if (name === 'stone') m = surf('ashlar', 0.5, { bump: 1.1 });
    else if (name === 'slate') m = surf('slate', 0.5, { bump: 1.2, r: 0.75 });
    else if (name === 'wood') m = surf('wood', 0.6, { bump: 0.8 });
    else if (name === 'tile') m = surf('slate', 0.35, { bump: 1.4, r: 0.85 });
    else if (name === 'copper') m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
    else if (name === 'gold') m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45, emissive: new T.Color('#1a1204') });
    else if (name === 'lead') m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 });
    else if (name === 'mud') m = surf('plaster', 0.18, { bump: 1.6, r: 1 });
    else if (name === 'win') m = new T.MeshBasicMaterial({ vertexColors: true });
    else m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    m.__T = T;
    MATC[name] = m;
    return m;
  }
  function Arch(world, o = {}) {
    const acc = {};
    const put = (mat, g, col, jit) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const gg = g.index ? g.toNonIndexed() : g;
      uvMetres(gg);
      const c = new T.Color(col || '#ffffff');
      const n = gg.attributes.position.count;
      const a = new Float32Array(n * 3);
      const v = 1 + ((jit == null ? hh(n * 0.37 + c.r * 91) : jit) - 0.5) * 0.12;
      for (let i = 0; i < n; i++) {
        a[i * 3] = c.r * v;
        a[i * 3 + 1] = c.g * v;
        a[i * 3 + 2] = c.b * v;
      }
      gg.setAttribute('color', new T.BufferAttribute(a, 3));
      (acc[mat] = acc[mat] || []).push(gg);
      return gg;
    };
    const K = {
      put,
      box(mat, w, h, d, x, y, z, ry, col) {
        const g = new T.BoxGeometry(w, h, d);
        if (ry) g.rotateY(ry);
        g.translate(x, y + h / 2, z);
        return put(mat, g, col);
      },
      cyl(mat, r0, r1, h, x, y, z, seg, col, open) {
        const g = new T.CylinderGeometry(r0, r1, h, seg || 16, 1, !!open);
        g.translate(x, y + h / 2, z);
        return put(mat, g, col);
      },
      cone(mat, r, h, x, y, z, seg, col, ry) {
        const g = new T.ConeGeometry(r, h, seg || 12);
        if (ry) g.rotateY(ry);
        g.translate(x, y + h / 2, z);
        return put(mat, g, col);
      },
      dome(mat, r, x, y, z, sq, col, seg, part) {
        const g = new T.SphereGeometry(r, seg || 24, Math.max(6, (seg || 24) >> 1), 0, TAU, 0, (part || 0.5) * Math.PI);
        g.scale(1, sq || 1, 1);
        g.translate(x, y, z);
        return put(mat, g, col);
      },
      onion(mat, r, x, y, z, col) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const rr = r * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 + 0.25 * Math.sin(u * Math.PI)) * (1 - u * 0.2);
          pts.push(new T.Vector2(Math.max(0.02, rr), u * r * 2.2));
        }
        const g = new T.LatheGeometry(pts, 16);
        g.translate(x, y, z);
        return put(mat, g, col);
      },
      /* pitched roof over w (along x) × d, ridge along x */
      gable(mat, w, d, h, x, y, z, ry, col, hip) {
        const s = new T.Shape();
        s.moveTo(-d / 2 - 0.3, 0);
        s.lineTo(d / 2 + 0.3, 0);
        s.lineTo(0, h);
        s.closePath();
        const g = new T.ExtrudeGeometry(s, { depth: w + 0.6, bevelEnabled: false });
        g.translate(0, 0, -(w + 0.6) / 2);
        g.rotateY(Math.PI / 2);
        if (hip) {
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.99) p.setX(i, p.getX(i) * (1 - hip));
          g.computeVertexNormals();
        }
        if (ry) g.rotateY(ry);
        g.translate(x, y, z);
        return put(mat, g, col);
      },
      pyramid(mat, w, d, h, x, y, z, ry, col) {
        const g = new T.ConeGeometry(Math.SQRT1_2, 1, 4);
        g.rotateY(Math.PI / 4);
        g.scale(w, h, d);
        if (ry) g.rotateY(ry);
        g.translate(x, y + h / 2, z);
        return put(mat, g, col);
      },
      flush(opts = {}) {
        const out = [];
        for (const k of Object.keys(acc)) {
          const g = W3.mergeGeos(acc[k]);
          const m = new T.Mesh(g, opts.mat && opts.mat[k] ? opts.mat[k] : archMat(k));
          m.castShadow = opts.shadows !== false;
          m.receiveShadow = true;
          world.scene.add(m);
          out.push(m);
          acc[k] = [];
        }
        return out;
      },
    };
    return K;
  }
  /* ---------------------------------------------------------------- landmarks (at x, y, z; facing +z) */
  function minaret(K, x, y, z, h, o = {}) {
    const r = o.r || 1.6;
    const col = o.col || '#d8d0c0';
    K.cyl('stone', r * 1.3, r * 1.4, h * 0.12, x, y, z, 12, col);
    K.cyl('stone', r, r * 1.1, h * 0.72, x, y + h * 0.12, z, 12, col);
    for (const f of o.balc || [0.62, 0.8]) {
      K.cyl('stone', r * 1.7, r * 1.25, 0.9, x, y + h * f, z, 12, col);
      K.cyl('stone', r * 1.75, r * 1.75, 0.7, x, y + h * f + 0.9, z, 12, col, true);
    }
    K.cyl('stone', r * 0.85, r, h * 0.12, x, y + h * 0.84, z, 12, col);
    K.cone(o.capMat || 'lead', r * 1.05, h * (o.cap || 0.18), x, y + h * 0.96, z, 12, o.capCol || '#5a646c');
    K.cyl('gold', 0.12, 0.12, 2.4, x, y + h * (0.96 + (o.cap || 0.18)), z, 6, '#c8a860');
  }
  function mosque(K, x, y, z, o = {}) {
    const s = o.s || 1, col = o.col || '#cfc6b4', lc = o.lead || '#56606a';
    const R = 16 * s;
    K.box('stone', R * 2.6, R * 1.2, R * 2.6, x, y, z, 0, col);
    K.cyl('stone', R * 0.95, R, R * 0.35, x, y + R * 1.2, z, 24, col);
    K.dome('lead', R * 0.92, x, y + R * 1.55, z, 0.8, lc, 28);
    K.cyl('gold', 0.2, 0.2, 4 * s, x, y + R * 1.55 + R * 0.72, z, 6, '#c8a860');
    // semi-domes and corner domes
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.dome('lead', R * 0.55, x + dx * R * 0.9, y + R * 1.2, z + dz * R * 0.9, 0.7, lc, 18);
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      K.cyl('stone', R * 0.3, R * 0.32, R * 0.3, x + dx * R * 1.05, y + R * 1.2, z + dz * R * 1.05, 12, col);
      K.dome('lead', R * 0.3, x + dx * R * 1.05, y + R * 1.5, z + dz * R * 1.05, 0.8, lc, 12);
    }
    // courtyard arcade
    if (o.court !== false) {
      K.box('stone', R * 2.6, R * 0.55, R * 0.4, x, y, z + R * 3.2, 0, col);
      for (let i = -3; i <= 3; i++) K.dome('lead', R * 0.2, x + i * R * 0.36, y + R * 0.55, z + R * 3.2, 0.9, lc, 10);
    }
    const mh = (o.mh || 64) * s;
    const mins = o.minarets || [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]];
    for (const [mx, mz] of mins) minaret(K, x + mx * R, y, z + mz * R, mh, { r: 1.5 * s, col, balc: o.six ? [0.58, 0.72, 0.84] : [0.62, 0.8] });
  }
  function hagiaSophia(K, x, y, z, o = {}) {
    const s = o.s || 1, col = o.col || '#b48a6a', lc = o.lead || '#58626a';
    const R = 17 * s;
    K.box('stone', R * 4.2, R * 1.5, R * 3.4, x, y, z, 0, col);
    for (const dx of [-1, 1]) K.box('stone', R * 0.6, R * 2.1, R * 3.6, x + dx * R * 1.2, y, z, 0, col);
    K.cyl('stone', R * 1.05, R * 1.1, R * 0.45, x, y + R * 1.5, z, 32, col);
    K.dome('lead', R * 1.02, x, y + R * 1.95, z, 0.45, lc, 32);
    for (const dx of [-1, 1]) K.dome('lead', R * 0.95, x + dx * R * 1.35, y + R * 1.5, z, 0.45, lc, 20, 0.5);
    for (const [mx, mz] of [[2.3, 1.9], [-2.3, 1.9], [2.3, -1.9], [-2.3, -1.9]]) minaret(K, x + mx * R, y, z + mz * R, 58 * s, { r: 1.5 * s, col: '#d8d0c0' });
  }
  function church(K, x, y, z, o = {}) {
    const s = o.s || 1, col = o.col || '#8a8274', rc = o.roof || '#3a3e40';
    const L = (o.len || 60) * s, Wd = (o.w || 20) * s, Hn = (o.hn || 20) * s;
    const mat = o.mat || 'stone';
    K.box(mat, Wd, Hn, L, x, y, z - L / 2, 0, col);
    if (!o.roofless) K.gable(o.roofMat || 'slate', L, Wd, Hn * 0.55, x, y + Hn, z - L / 2, Math.PI / 2, rc);
    K.cyl(mat, Wd * 0.5, Wd * 0.5, Hn, x, y, z - L, 12, col);
    if (!o.roofless) K.cone(o.roofMat || 'slate', Wd * 0.52, Hn * 0.5, x, y + Hn, z - L, 12, rc);
    // tower(s)
    const towers = o.twin ? [-Wd * 0.45, Wd * 0.45] : [0];
    const th = (o.th || 45) * s, tw = (o.tw || 11) * s;
    for (const tx of towers) {
      K.box(mat, tw, th, tw, x + tx, y, z + tw * 0.2, 0, col);
      for (const [px, pz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) K.cone(mat, tw * 0.1, tw * 0.9, x + tx + px * tw * 0.45, y + th, z + tw * 0.2 + pz * tw * 0.45, 6, col);
      if (o.spire === 'broken') {
        K.cone(mat, tw * 0.5, th * 0.35, x + tx, y + th, z + tw * 0.2, 8, col);
      } else if (o.spire === 'onion') {
        K.onion('copper', tw * 0.45, x + tx, y + th, z + tw * 0.2, '#3e5a4e');
      } else if (o.spire !== false) {
        K.cone(o.spireMat || mat, tw * 0.5, (o.sh || th * 1.1) * 1, x + tx, y + th, z + tw * 0.2, 8, o.spireCol || col);
      }
    }
  }
  /* a big dome on a drum with a lantern (St Paul's, Frauenkirche, St Isaac's) */
  function domeChurch(K, x, y, z, o = {}) {
    const s = o.s || 1, col = o.col || '#a8a090', dc = o.domeCol || '#5a6268';
    const R = (o.R || 16) * s;
    const baseH = (o.baseH || 24) * s;
    K.box('stone', (o.bw || 50) * s, baseH, (o.bd || 70) * s, x, y, z, 0, col);
    if (o.bw2) K.box('stone', o.bw2 * s, baseH * 0.9, (o.bd2 || 30) * s, x, y, z, 0, col);
    K.cyl('stone', R * 1.05, R * 1.1, R * 0.9, x, y + baseH, z, 28, col);
    // colonnade round the drum
    if (o.colonnade !== false)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        K.cyl('stone', 0.7 * s, 0.7 * s, R * 0.75, x + Math.cos(a) * R * 1.22, y + baseH, z + Math.sin(a) * R * 1.22, 6, col);
      }
    K.cyl('stone', R * 1.3, R * 1.3, R * 0.12, x, y + baseH + R * 0.75, z, 28, col);
    K.cyl('stone', R * 0.92, R * 0.96, R * 0.35, x, y + baseH + R * 0.87, z, 28, col);
    const dy = y + baseH + R * 1.2;
    K.dome(o.domeMat || 'lead', R * 0.95, x, dy, z, o.sq || 1.15, dc, 32);
    K.cyl('stone', R * 0.16, R * 0.2, R * 0.55, x, dy + R * 0.95 * (o.sq || 1.15), z, 10, col);
    K.cone(o.domeMat === 'gold' ? 'gold' : 'lead', R * 0.18, R * 0.4, x, dy + R * 0.95 * (o.sq || 1.15) + R * 0.55, z, 10, dc);
    K.cyl('gold', 0.25 * s, 0.25 * s, R * 0.3, x, dy + R * 0.95 * (o.sq || 1.15) + R * 0.95, z, 6, '#c8a860');
    for (const tw of o.towers || []) {
      K.box('stone', 9 * s, tw[2] * s, 9 * s, x + tw[0] * s, y, z + tw[1] * s, 0, col);
      K.cyl('stone', 3.5 * s, 4.2 * s, 10 * s, x + tw[0] * s, y + tw[2] * s, z + tw[1] * s, 12, col);
      K.cone('lead', 3.6 * s, 7 * s, x + tw[0] * s, y + tw[2] * s + 10 * s, z + tw[1] * s, 12, dc);
    }
    for (const sd of o.small || []) {
      K.cyl('stone', 3.4 * s, 3.4 * s, 6 * s, x + sd[0] * s, y + baseH, z + sd[1] * s, 12, col);
      K.dome(o.domeMat || 'lead', 3.3 * s, x + sd[0] * s, y + baseH + 6 * s, z + sd[1] * s, 1.2, dc, 14);
    }
  }
  /* a tall needle spire on a tower (Peter and Paul, the Admiralty) */
  function needleSpire(K, x, y, z, o = {}) {
    const s = o.s || 1, col = o.col || '#c8b890';
    const tw = 12 * s, th = (o.th || 40) * s;
    K.box('stone', tw, th, tw, x, y, z, 0, col);
    K.box('stone', tw * 0.8, th * 0.35, tw * 0.8, x, y + th, z, 0, col);
    K.box('stone', tw * 0.6, th * 0.25, tw * 0.6, x, y + th * 1.35, z, 0, col);
    K.cone('gold', tw * 0.32, (o.sh || 70) * s, x, y + th * 1.6, z, 8, '#c8a24a');
    K.cyl('gold', 0.2 * s, 0.2 * s, 6 * s, x, y + th * 1.6 + (o.sh || 70) * s, z, 4, '#c8a24a');
    if (o.body) K.box('stone', o.body[0] * s, o.body[1] * s, o.body[2] * s, x, y, z - (o.body[2] * s) / 2 - tw / 2, 0, col);
  }
  /* houses of a town: list of {x, z, w, d, h, ry, style, ruin, roof} */
  function townHouses(K, list, o = {}) {
    for (const b of list) {
      const st = b.style || o.style || 'plaster';
      const col = b.col || o.col || '#b0a48c';
      const wallMat = st === 'mud' ? 'mud' : st === 'brick' ? 'brick' : st === 'stone' ? 'stone' : st === 'wood' ? 'wood' : 'plaster';
      if (b.ruin) {
        // broken walls: two or three standing pieces and a heap
        const R = W3.rng((b.x * 13 + b.z * 7) | 0);
        const hs = b.h * (0.3 + R() * 0.5);
        const wl = [[b.w, 0.5, 0, -b.d / 2], [0.5, b.d, -b.w / 2, 0], [b.w * (0.3 + R() * 0.5), 0.5, (R() - 0.5) * b.w * 0.3, b.d / 2]];
        wl.forEach(([ww, dd, ox, oz], k) => {
          if (R() < 0.25 * (k + 1)) return;
          const hh2 = hs * (0.5 + R() * 0.6);
          const g = new T.BoxGeometry(ww, hh2, dd);
          // jagged top
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - R() * hh2 * 0.5);
          g.computeVertexNormals();
          g.translate(ox, hh2 / 2, oz);
          g.rotateY(b.ry || 0);
          g.translate(b.x, b.y || 0, b.z);
          K.put(wallMat, g, col);
        });
        // fallen roof beams
        for (let k = 0; k < 4; k++) {
          const g = new T.BoxGeometry(b.w * 0.8, 0.25, 0.3);
          g.rotateZ((R() - 0.5) * 0.8);
          g.rotateY(R() * 3);
          g.translate(b.x + (R() - 0.5) * b.w * 0.6, (b.y || 0) + R() * 1.5, b.z + (R() - 0.5) * b.d * 0.6);
          K.put('wood', g, '#3a2e24');
        }
        continue;
      }
      K.box(wallMat, b.w, b.h, b.d, b.x, b.y || 0, b.z, b.ry || 0, col);
      const roof = b.roof || o.roof || 'gable';
      if (roof === 'gable') K.gable(o.roofMat || 'tile', b.w, b.d, Math.min(b.w, b.d) * (o.pitch || 0.45), b.x, (b.y || 0) + b.h, b.z, b.ry || 0, b.roofCol || o.roofCol || '#7a4a38', b.hip == null ? o.hip : b.hip);
      else if (roof === 'hip') K.gable(o.roofMat || 'tile', b.w, b.d, Math.min(b.w, b.d) * 0.3, b.x, (b.y || 0) + b.h, b.z, b.ry || 0, b.roofCol || o.roofCol || '#7a4a38', 0.35);
      else if (roof === 'flat') K.box(wallMat, b.w + 0.4, 0.5, b.d + 0.4, b.x, (b.y || 0) + b.h, b.z, b.ry || 0, b.roofCol || '#8a7a64');
    }
  }

  /* ================================================================== CITY scenes */
  const CITY = (id, E) => (TABLE[id] = Object.assign({ kit: 'city' }, E));
  function cityLook(name, over) {
    const L = {
      firenight: { sky: { zen: '#08070a', mid: '#1c1210', hor: '#5a2a18', sunCol: '#8a9ab8', sunAmt: 0.04, moon: 0, stars: 0.2, cloud: 0.7, cloudLit: '#3a2620', cloudDark: '#0e0a0a', glow: 1.0, glowCol: '#ff6a24', glowDir: [0, 0, -1], glowUp: 0.35 }, sun: [-0.3, 0.3, -1], key: 0.25, keyCol: '#8a9ab8', hemiS: '#5a3a30', hemiG: '#0a0808', hemi: 0.55, fog: '#2a1812', fogD: 0.0011, deep: '#050404', sss: '#140a06', foam: '#6a5a50', glitter: 0.2, sheen: 0.2, night: 1, grade: 'fire' },
      night: { sky: { zen: '#0a1220', mid: '#1a2638', hor: '#34445a', sunCol: '#aabcdc', sunAmt: 0.08, moon: 1, stars: 0.8, cloud: 0.45, cloudLit: '#3a4a62', cloudDark: '#101824' }, sun: [-0.4, 0.3, -1], key: 0.7, keyCol: '#9ab0d8', hemiS: '#3a4c6c', hemiG: '#0c1016', hemi: 0.8, fog: '#1e2838', fogD: 0.0012, deep: '#03080e', sss: '#081820', foam: '#5a6a80', glitter: 0.8, sheen: 0.5, night: 1, grade: 'night' },
      snownight: { sky: { zen: '#0c1220', mid: '#222e42', hor: '#46546a', sunCol: '#aabcdc', sunAmt: 0.08, moon: 1, stars: 0.4, cloud: 0.6, cloudLit: '#4a5870', cloudDark: '#141c28' }, sun: [-0.35, 0.35, -1], key: 0.85, keyCol: '#aabee4', hemiS: '#4a5c7c', hemiG: '#2a3040', hemi: 0.95, fog: '#2a3446', fogD: 0.0014, deep: '#03080e', sss: '#081820', foam: '#6a7a90', glitter: 0.6, sheen: 0.4, night: 1, grade: 'night' },
      day: { sky: { zen: '#3a4e64', mid: '#66788c', hor: '#98a2aa', sunCol: '#fff0d8', sunAmt: 0.8, cloud: 0.5, cloudLit: '#c8ccd0', cloudDark: '#6a727c', cirrus: 0.3 }, sun: [0.45, 0.6, -0.5], key: 2.6, keyCol: '#fff2e0', hemiS: '#9aa6b4', hemiG: '#3a3630', hemi: 1.1, fog: '#8e969e', fogD: 0.0012, deep: '#0c1a22', sss: '#1c3a3e', foam: '#b8c0c4', glitter: 1, sheen: 1, grade: 'day' },
      overcast: { sky: { zen: '#4a525a', mid: '#6a727a', hor: '#8e949a', sunCol: '#e0e4e8', sunAmt: 0.25, cloud: 0.9, cloudLit: '#8a929a', cloudDark: '#4a525a', cloudSharp: 0.45 }, sun: [0.3, 0.6, -0.6], key: 1.2, keyCol: '#dfe4ea', hemiS: '#8a949e', hemiG: '#3a3a38', hemi: 1.45, fog: '#7e868c', fogD: 0.0016, deep: '#0c161c', sss: '#18282c', foam: '#9aa2a8', glitter: 0.15, sheen: 0.5, grade: 'cold' },
      snowday: { sky: { zen: '#5a626c', mid: '#7a828a', hor: '#9aa2aa', sunCol: '#e8ecf0', sunAmt: 0.2, cloud: 0.9, cloudLit: '#a4acb4', cloudDark: '#6a727c', cloudSharp: 0.5 }, sun: [0.3, 0.6, -0.6], key: 1.1, keyCol: '#e8ecf2', hemiS: '#a4acb8', hemiG: '#6a6e74', hemi: 1.5, fog: '#9aa2aa', fogD: 0.0018, grade: 'cold' },
      dawn: { sky: { zen: '#1e2838', mid: '#5a5260', hor: '#d08a60', sunCol: '#ffb880', sunAmt: 1.1, cloud: 0.45, cloudLit: '#c89880', cloudDark: '#3e3440', cirrus: 0.3, disc: 1 }, sun: [0.6, 0.08, -0.8], key: 2.2, keyCol: '#ffb880', hemiS: '#6a6878', hemiG: '#2a2224', hemi: 1.0, fog: '#7a6460', fogD: 0.0012, deep: '#0a1016', sss: '#2a2a2a', foam: '#b8a8a0', glitter: 1.2, sheen: 1.3, grade: 'dawn' },
      dusk: { sky: { zen: '#141a2a', mid: '#4a3c48', hor: '#c06a3e', sunCol: '#ff9a58', sunAmt: 1.1, cloud: 0.5, cloudLit: '#b07058', cloudDark: '#2e2430', cirrus: 0.3, disc: 1 }, sun: [-0.6, 0.06, -0.8], key: 1.8, keyCol: '#ff9a60', hemiS: '#5a5068', hemiG: '#201a1a', hemi: 0.9, fog: '#5a4440', fogD: 0.0012, deep: '#080c12', sss: '#221c1a', foam: '#a0908a', glitter: 1.2, sheen: 1.3, grade: 'dusk' },
    }[name] || {};
    const o = JSON.parse(JSON.stringify(L));
    if (over) for (const k of Object.keys(over)) o[k] = over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && o[k] ? Object.assign(o[k], over[k]) : over[k];
    return o;
  }
  function cityCtx(C, lookName, over, wo = {}) {
    const look = cityLook(lookName, over);
    const world = baseWorld(C, look, Object.assign({ sea: !!wo.water, far: 20000, near: 0.3 }, wo, { ocean: Object.assign({ amp: 0.05, len: 0.3, foam: 0.03, rip: 0.6, R: 6000, n: 220, p: 2.4 }, wo.ocean || {}) }));
    return { C, world, look, R: W3.rng(C.seed || 1), dur: C.dur, night: !!look.night, fires: [], smokes: [], plumes: [], booms: [], cols: [], guns: [], flares: [], trs: [], torps: [], beams: [], F: [] };
  }
  /* a district of buildings as instanced blocks with roofs and window fires; fires on the
     roofs and plumes above; returns the list for landmarks to avoid */
  function district(ctx, o) {
    const R = W3.rng(o.seed || 5);
    const L = [];
    const h = o.h || ((x, z) => 0);
    for (let i = 0; i < (o.n || 200); i++) {
      const x = o.x0 + R() * (o.x1 - o.x0), z = o.z0 + R() * (o.z1 - o.z0);
      if (o.avoid && o.avoid(x, z)) continue;
      const w = (o.w || 16) * (0.6 + R() * 0.8), d = (o.d || 14) * (0.6 + R() * 0.8), hg = (o.hMin || 10) + R() * ((o.hMax || 24) - (o.hMin || 10));
      L.push({ x, z, w, d, h: hg, y: h(x, z) - 0.5, r: o.grid ? 0 : (R() - 0.5) * 0.3, rh: Math.min(w, d) * (o.pitch || 0.4) });
    }
    const B = blocks(ctx.world, L, { col: o.col || '#3a3430', lit: o.lit || 0, fireWin: o.fireWin || 0, roofs: o.roofs !== false, roofCol: o.roofCol || '#221c1a', win: o.win });
    const burnK = o.burn || 0;
    const fires = [];
    for (const b of L)
      if (R() < burnK) {
        const f = { x: b.x + (R() - 0.5) * b.w * 0.5, y: b.y + b.h + 1, z: b.z + (R() - 0.5) * b.d * 0.5, size: (o.fireSize || 6) * (0.6 + R() * 0.8), light: false, water: o.water || 0.5 };
        ctx.fires.push(f);
        fires.push(f);
        if (R() < (o.plumeK == null ? 0.1 : o.plumeK)) ctx.plumes.push({ x: f.x, y: f.y + 2, z: f.z, h: (o.plumeH || 300) * (0.6 + R() * 0.8), w0: f.size * 3, w1: f.size * 10 + 80, bend: o.bend || [160, -40], fire: true, alpha: 0.9 });
      }
    // a few real lights for the biggest fires
    fires.sort((a, b) => b.size - a.size).slice(0, o.lights == null ? 3 : o.lights).forEach((f) => (f.light = o.lightPower || 40000));
    return { L, B, fires };
  }
  /* embers whirling up from a burning area */
  function embers(world, o) {
    W3.particles(world, {
      count: o.count || 300,
      tex: 'spark',
      additive: true,
      order: 15,
      fn: (i, t, out) => {
        const life = 5 + hh(i) * 6;
        const ph = ((t + hh(i * 3) * life) % life) / life;
        const r = hh(i * 9) * (o.r || 200);
        const a = hh(i * 11) * TAU + ph * (o.swirl || 2);
        out.x = o.x + Math.cos(a) * r + ph * (o.wind || 30);
        out.y = (o.y || 0) + ph * (o.h || 150);
        out.z = o.z + Math.sin(a) * r * 0.6;
        out.w = out.h = (o.size || 0.8) * (0.5 + hh(i * 13));
        out.r = 3;
        out.g = 1.3;
        out.b = 0.35;
        out.a = (1 - ph) * (0.6 + 0.4 * Math.sin(t * 20 + i));
      },
    });
  }
  /* firemen silhouetted against the flames, with jets of water arcing into the fire */
  function firemen(ctx, list, o = {}) {
    if (!W3.peopleReady || !W3.peopleReady()) return;
    const pal = { tunic: '#1a1c20', trousers: '#1a1c20', boots: '#0a0a0a', skin: '#8a6a58', helmet: 'uk', helmetCol: '#1a1a1a' };
    crowdOnLand(ctx, [{ army: 'civ', pal, pose: 'aim', t: 0.3, hat: 'uk', hatCol: '#1a1a1a' }, { army: 'civ', pal, pose: 'stand', t: 0.3, hat: 'uk', hatCol: '#1a1a1a' }], list.map((p) => [p[0], p[1], p[2], p[3]]));
    // the jets
    const jets = list.filter((p) => p[4]);
    ribbon(ctx.world, jets.length, {
      seg: 20,
      col: '#e8e4dc',
      col2: '#8a7a70',
      noise: 0.8,
      order: 12,
      fn: (i, s, t, out) => {
        const p = jets[i];
        const hd = p[3], v = p[4];
        const dist = s * v;
        out.x = p[0] + Math.sin(hd) * dist;
        out.z = p[2] + Math.cos(hd) * dist;
        out.y = p[1] + 1.4 + dist * 0.55 - dist * dist * 0.012 + Math.sin(t * 7 + i) * 0.1;
        out.w = 0.25 + s * 2.2;
        out.a = 0.55 * (1 - s * 0.6);
        out.l = 0.9;
      },
    });
  }

  /* a river crossing the view: banks at zNear and zFar, city ground at gh */
  function riverGround(zNear, zFar, gh, o = {}) {
    return (x, z) => {
      const d = Math.min(z - zFar, zNear - z) + (o.wig ? Math.sin(x * 0.004) * o.wig : 0);
      if (d > 0) return -3.5 + Math.min(0, -d * 0.01);
      return gh + (o.rise ? Math.max(0, zFar - z) * o.rise : 0) + (W3.fbm(x * 0.01, z * 0.01, 2) - 0.5) * (o.rough || 0.6);
    };
  }
  function bankWalls(world, xs, zNear, zFar, gh, col) {
    quay(world, xs[0], zNear + 2, xs[1], zNear + 2, 4, gh, { col: col || '#4a4640' });
    quay(world, xs[0], zFar - 2, xs[1], zFar - 2, 4, gh, { col: col || '#4a4640' });
  }
  /* stepped brick gables (Hanseatic houses): list of {x, z, w, h} facing +z */
  function steppedGables(K, list, col) {
    for (const b of list) {
      K.box('brick', b.w, b.h, b.d || 14, b.x, b.y || 0, b.z, 0, col || b.col || '#5a3a2e');
      const steps = 5;
      for (let k = 0; k < steps; k++) {
        const ww = b.w * (1 - k / steps), hh2 = (b.w * 0.9) / steps;
        K.box('brick', ww, hh2, 0.8, b.x, (b.y || 0) + b.h + k * hh2, b.z + (b.d || 14) / 2 - 0.4, 0, col || b.col || '#5a3a2e');
      }
      K.gable('tile', b.d || 14, b.w, b.w * 0.85, b.x, (b.y || 0) + b.h, b.z, Math.PI / 2, '#3a2a24');
    }
  }
  CITY('1940-09#2', {
    grade: 'fire',
    gradeO: { exposure: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { glow: 1.1, glowUp: 0.45 }, fogD: 0.0009 }, { water: true, fov: 38 });
      const w = ctx.world;
      const hf = riverGround(-6, -150, 3.2);
      land(w, { h: hf, size: 5000, seg: 160, center: [0, -800], veg: '#1e1a18', veg2: '#262220', sand: '#2a2622', rock: '#2a2622', wet: '#1a1816', beach: 0.5 });
      w.height = hf;
      bankWalls(w, [-900, 900], -6, -150, 3.2, '#3a3632');
      // warehouses along the far bank, burning from end to end
      const R = W3.rng(9);
      const wh = [];
      for (let x = -700; x < 700; x += 34 + R() * 10) wh.push({ x, z: -190 - R() * 20, w: 30 + R() * 6, d: 36, h: 18 + R() * 12, y: 3 });
      blocks(w, wh, { col: '#3a2c26', fireWin: 0.3, fireK: 0.55, lit: 0, roofs: false });
      for (const b of wh) {
        ctx.fires.push({ x: b.x, y: b.y + b.h, z: b.z, size: 9 + R() * 6, water: 0.8 });
        if (R() < 0.18) ctx.plumes.push({ x: b.x, y: b.y + b.h + 3, z: b.z, h: 420 + R() * 300, w0: 30, w1: 200, bend: [200, -60], fire: true, alpha: 0.92 });
      }
      [...wh].sort(() => R() - 0.5).slice(0, 3).forEach((b) => (ctx.fires.push({ x: b.x, y: b.y + 6, z: b.z + 18, size: 12, light: 90000, water: 1 })));
      const tn = gridCity({ x0: -1400, x1: 1400, z0: -1600, z1: -260, c: [0, 0], block: 60, street: 14, depth: 13, hMin: 10, hMax: 20, seed: 3, ruin: 0.2 });
      blocks(w, tn, { col: '#2a2420', fireWin: 0.1, fireK: 0.5, lit: 0, roofs: true, roofCol: '#161210' });
      tn.forEach((b, i) => { if (hh(i * 1.3) < 0.08) ctx.fires.push({ x: b.x, y: b.h, z: b.z, size: 7 + hh(i) * 6 }); });
      for (const x of [-420, -130, 240, 520]) crane(w, x, 3, -160, Math.PI / 2 + (R() - 0.5), { h: 24, jib: 26, col: '#141210' });
      firemen(ctx, [[-14, 3.2, 2, Math.PI + 0.1, 60], [-10, 3.2, 3, Math.PI - 0.05, 55], [8, 3.2, 1, Math.PI + 0.2, 58], [12, 3.2, 3, Math.PI], [26, 3.2, 2, Math.PI - 0.15, 62]]);
      embers(w, { x: 0, y: 20, z: -250, r: 500, h: 220, count: 400, wind: 40 });
      fly(w, formation((t) => [-1600 + 60 * t, 1500, -1400], [[0, 0, 0], [-60, 20, 70], [-60, -10, -70], [-130, 10, 20], [-200, 30, 90], [-200, -20, -60]], { id: 'he111', scheme: 'lw' }));
      camKeys(w, [{ t: 0, p: [-30, 5.2, 26], l: [20, 40, -300], fov: 40 }, { t: 1, p: [-20, 5.0, 20], l: [40, 45, -300], fov: 38 }], { hand: 0.6 });
      return finish(ctx, { plumeCol: { dark: '#060403', lit: '#2a1a14', amb: '#1a0e0a' } });
    },
  });
  CITY('1940-12#5', {
    grade: 'fire',
    gradeO: { exposure: 1.1, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { glow: 0.9, glowUp: 0.4, cloud: 0.8 }, fogD: 0.0014, fog: '#2e1c14' }, { fov: 34 });
      const w = ctx.world;
      land(w, { h: () => 0, size: 4000, seg: 20, veg: '#1a1614', veg2: '#1a1614', sand: '#1a1614' });
      const K = Arch(w);
      domeChurch(K, 0, 0, -420, { s: 1.05, R: 16.5, baseH: 26, bw: 40, bd: 150, bw2: 75, bd2: 30, col: '#9a9488', domeCol: '#4a5054', towers: [[-16, 58, 60], [16, 58, 60]] });
      K.flush();
      // the City burning all round it; rooftops in front, silhouettes
      const tn = gridCity({ x0: -900, x1: 900, z0: -1000, z1: -240, c: [0, 0], block: 50, street: 12, depth: 12, hMin: 14, hMax: 26, seed: 7, avoid: (x, z, r) => Math.abs(x) < 70 + r && z < -300 + r && z > -560 - r });
      blocks(w, tn, { col: '#2e2622', fireWin: 0.12, fireK: 0.55, lit: 0, roofs: true, roofCol: '#161212' });
      tn.forEach((b, i) => { if (hh(i * 1.7) < 0.16) ctx.fires.push({ x: b.x, y: b.h, z: b.z, size: 6 + hh(i * 3) * 6, inten: 0.5, light: i % 40 === 0 ? 8e4 : false }); });
      tn.forEach((b, i) => { if (hh(i * 2.3) < 0.02) ctx.plumes.push({ x: b.x, y: b.h, z: b.z, h: 420, w0: 30, w1: 220, bend: [160, -40], fire: true, alpha: 0.9 }); });
      const R = W3.rng(3);
      const front = [];
      for (let i = 0; i < 40; i++) front.push({ x: -300 + R() * 600, z: -60 - R() * 170, w: 14 + R() * 20, d: 12 + R() * 14, h: 16 + R() * 12, y: 0, r: (R() - 0.5) * 0.2, rh: 5 });
      blocks(w, front, { col: '#241e1a', lit: 0, fireWin: 0.05, fireK: 0.5, roofs: true, roofCol: '#141010' });
      // smoke swirling round the dome, lit from below
      for (let k = 0; k < 6; k++) ctx.plumes.push({ x: (k % 2 ? 1 : -1) * (70 + k * 30), y: 5, z: -470 - (k % 3) * 60, h: 420, w0: 70, w1: 260, bend: [160, -30], fire: true, alpha: 0.9 });
      for (let k = 0; k < 5; k++) ctx.smokes.push({ x: -120 + k * 60, y: 6, z: -330 - (k % 2) * 30, size: 40, rise: 26, life: 14, dark: 0.12, lit: 0.9, alpha: 0.55, spread: 3 });
      embers(w, { x: 0, y: 30, z: -420, r: 300, h: 200, count: 300, wind: 30 });
      camKeys(w, [{ t: 0, p: [-20, 34, 60], l: [0, 62, -420], fov: 24 }, { t: 1, p: [-14, 33, 48], l: [0, 64, -420], fov: 22 }], { hand: 0.4 });
      return finish(ctx, { plumeCol: { dark: '#0a0605', lit: '#3a241a', amb: '#1a0e0a' } });
    },
  });
  CITY('1940-11#4', {
    grade: 'fire',
    gradeO: { exposure: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { moon: 0.45, moonSize: 0.9, stars: 0.5, cloud: 0.35, glow: 0.8, zen: '#0a0c14', mid: '#1a1418' }, sun: [0.3, 0.45, 0.8], key: 0.7, keyCol: '#aab8d4', hemiS: '#6a4030', hemi: 1.0, fogD: 0.0012 }, { fov: 40 });
      const w = ctx.world;
      land(w, { h: () => 0, size: 3000, seg: 20, veg: '#1c1816', veg2: '#1c1816', sand: '#1c1816' });
      const K = Arch(w);
      // St Michael's: the tower and spire, the burning roofless nave
      church(K, 0, 0, -200, { s: 1, len: 60, w: 30, hn: 18, th: 48, tw: 10, sh: 44, roofless: true, col: '#6a5446', mat: 'stone' });
      // medieval street leading to it: timber-framed houses, some burning
      const R = W3.rng(11);
      const hs = [];
      for (const sd of [-1, 1])
        for (let z = -10; z > -150; z -= 9 + R() * 3) hs.push({ x: sd * (11 + R()), z, w: 8, d: 10, h: 6 + R() * 3, ry: sd > 0 ? -Math.PI / 2 : Math.PI / 2, style: 'plaster', col: '#8a7a64', roofCol: '#2a2220' });
      townHouses(K, hs, { roof: 'gable', pitch: 0.7 });
      // dark timber framing on the plaster
      for (const b of hs)
        for (let k = 0; k < 4; k++) {
          const g = new T.BoxGeometry(0.3, b.h, 0.3);
          g.translate(0, b.h / 2, (k - 1.5) * 2.4);
          g.translate(b.x - Math.sign(b.x) * 5, 0, b.z);
          K.put('wood', g, '#1a1410');
        }
      K.flush();
      for (const b of hs) if (R() < 0.45) ctx.fires.push({ x: b.x - Math.sign(b.x) * 3, y: b.h, z: b.z, size: 4 + R() * 3, water: 0 });
      ctx.fires.push({ x: 0, y: 10, z: -235, size: 14, light: 150000 }, { x: -5, y: 8, z: -210, size: 10 }, { x: 6, y: 12, z: -250, size: 12 });
      ctx.plumes.push({ x: 0, y: 18, z: -230, h: 400, w0: 30, w1: 180, bend: [100, -40], fire: true, alpha: 0.9 });
      const tn = gridCity({ x0: -700, x1: 700, z0: -900, z1: -260, c: [0, 0], block: 40, street: 9, depth: 10, hMin: 8, hMax: 14, seed: 5, ruin: 0.3, pitch: 0.6, avoid: (x, z, r) => Math.abs(x) < 40 + r && z > -300 - r });
      blocks(w, tn, { col: '#3a302a', fireWin: 0.1, fireK: 0.55, lit: 0, roofs: true, roofCol: '#1a1614' });
      tn.forEach((b, i) => { if (hh(i * 1.9) < 0.18) ctx.fires.push({ x: b.x, y: b.h, z: b.z, size: 6 + hh(i) * 6, light: i % 50 === 0 ? 8e4 : false }); });
      embers(w, { x: 0, y: 20, z: -220, r: 80, h: 160, count: 260, wind: 10 });
      camKeys(w, [{ t: 0, p: [2, 2.2, 40], l: [0, 30, -200], fov: 42 }, { t: 1, p: [1.5, 2.2, 30], l: [0, 34, -200], fov: 40 }], { hand: 0.6 });
      return finish(ctx, { plumeCol: { dark: '#0a0605', lit: '#3a241a', amb: '#1a0e0a' } });
    },
  });
  CITY('1942-03#6', {
    grade: 'fire',
    gradeO: { exposure: 1.1 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { glow: 1.2, glowUp: 0.5 }, fogD: 0.0008 }, { water: true, fov: 36 });
      const w = ctx.world;
      const hf = riverGround(-4, -80, 2.8);
      land(w, { h: hf, size: 4000, seg: 150, center: [0, -600], veg: '#1a1614', veg2: '#201a16', sand: '#221c18', rock: '#221c18', beach: 0.4 });
      w.height = hf;
      const K = Arch(w);
      const R = W3.rng(17);
      const gl = [];
      for (let x = -260; x < 260; x += 10 + R() * 5) gl.push({ x, z: -100 - R() * 6, w: 9 + R() * 3, h: 10 + R() * 6, d: 14, y: 2.8 });
      steppedGables(K, gl, '#3a241e');
      church(K, -60, 2.8, -300, { s: 1.2, len: 70, w: 24, hn: 30, th: 70, tw: 12, sh: 55, twin: true, col: '#4a2e24', mat: 'brick', spireMat: 'copper', spireCol: '#2a3a34' });
      church(K, 210, 2.8, -260, { s: 1, len: 50, w: 20, hn: 22, th: 55, tw: 11, sh: 50, col: '#4a2e24', mat: 'brick', spireMat: 'copper', spireCol: '#2a3a34' });
      K.flush();
      for (const b of gl) if (R() < 0.55) ctx.fires.push({ x: b.x, y: b.y + b.h + 3, z: b.z - 4, size: 5 + R() * 4 });
      district(ctx, { x0: -900, x1: 900, z0: -900, z1: -140, n: 220, hMin: 10, hMax: 18, burn: 0.6, fireSize: 10, plumeK: 0.08, plumeH: 420, col: '#1c1614', seed: 21, lights: 3, lightPower: 90000, avoid: (x, z) => (Math.abs(x + 60) < 40 && z < -260) || (Math.abs(x - 210) < 30 && z < -230) });
      embers(w, { x: 0, y: 20, z: -200, r: 400, h: 240, count: 500, wind: 25 });
      camKeys(w, [{ t: 0, p: [-40, 4.6, 40], l: [20, 45, -250], fov: 38 }, { t: 1, p: [-30, 4.4, 30], l: [30, 48, -250], fov: 36 }], { hand: 0.5 });
      return finish(ctx, { plumeCol: { dark: '#060403', lit: '#301c14', amb: '#1a0e0a' } });
    },
  });
  CITY('1943-07#6', {
    grade: 'fire',
    gradeO: { exposure: 1.1 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { glow: 1.3, glowUp: 0.6, hor: '#7a3418' }, fogD: 0.0008, fog: '#3a1a10' }, { water: true, fov: 38 });
      const w = ctx.world;
      const hf = riverGround(-4, -40, 2.4);
      land(w, { h: hf, size: 4000, seg: 150, center: [0, -600], veg: '#1a1614', veg2: '#201a16', sand: '#221c18', rock: '#221c18', beach: 0.3 });
      w.height = hf;
      bankWalls(w, [-600, 600], -4, -40, 2.4, '#2a2622');
      const R = W3.rng(23);
      const wh = [];
      for (let x = -300; x < 300; x += 22 + R() * 8) wh.push({ x, z: -62 - R() * 8, w: 20, d: 30, h: 14 + R() * 10, y: 2.4 });
      blocks(w, wh, { col: '#2a221e', fireWin: 0.28, fireK: 0.55, roofs: false });
      const tn = gridCity({ x0: -1400, x1: 1400, z0: -1500, z1: -90, c: [0, 0], block: 60, street: 14, depth: 13, hMin: 12, hMax: 22, seed: 31, ruin: 0.3 });
      blocks(w, tn, { col: '#241c18', fireWin: 0.16, fireK: 0.6, lit: 0, roofs: true, roofCol: '#140e0c' });
      tn.forEach((b, i) => { if (hh(i * 1.1) < 0.3) ctx.fires.push({ x: b.x, y: b.h * 0.8, z: b.z, size: 8 + hh(i * 5) * 8, light: i % 60 === 0 ? 1.2e5 : false, water: 0.4 }); });
      // the firestorm: smoke drawn inward into one roaring column
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        ctx.plumes.push({ x: 60 + Math.cos(a) * 380, y: 10, z: -700 + Math.sin(a) * 260, h: 900, w0: 60, w1: 200, bend: [-Math.cos(a) * 340, -Math.sin(a) * 240], fire: true, alpha: 0.85 });
      }
      ctx.plumes.push({ x: 60, y: 10, z: -700, h: 2200, w0: 300, w1: 900, bend: [200, -100], alpha: 0.95, pow: 0.5 });
      for (let k = 0; k < 7; k++) ctx.fires.push({ x: 60 + (hh(k) - 0.5) * 600, y: 8, z: -700 + (hh(k * 3) - 0.5) * 360, size: 20 + hh(k * 5) * 10, inten: 0.45, light: k < 2 ? 1.2e5 : false, water: 1 });
      embers(w, { x: 60, y: 30, z: -700, r: 500, h: 500, count: 600, wind: 0, swirl: 6 });
      // people fleeing along the canal
      if (W3.peopleReady()) walkers(ctx, civV(6, { pose: 'run' }), Array.from({ length: 14 }, (_, i) => ({ x: -60 + i * 7 + hh(i) * 3, z: 4 + hh(i * 3) * 3, heading: -Math.PI / 2 - 0.2, speed: 3, phase: hh(i * 7), v: i % 6, y: 2.4 })));
      camKeys(w, [{ t: 0, p: [30, 4, 24], l: [0, 60, -600], fov: 40 }, { t: 1, p: [20, 4, 18], l: [20, 70, -600], fov: 38 }], { hand: 0.6 });
      return finish(ctx, { plumeCol: { dark: '#080403', lit: '#3a1c10', amb: '#1a0a06' } });
    },
  });
  CITY('1945-02#2', {
    grade: 'fire',
    gradeO: { exposure: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { sky: { glow: 1.25, glowUp: 0.5, hor: '#6a2a16' }, fogD: 0.0007 }, { water: true, fov: 34 });
      const w = ctx.world;
      const hf = riverGround(-20, -260, 4, { wig: 30 });
      land(w, { h: hf, size: 6000, seg: 170, center: [0, -900], veg: '#1a1614', veg2: '#201a16', sand: '#2a2420', rock: '#221c18', beach: 0.5 });
      w.height = hf;
      bankWalls(w, [-1200, 1200], -20, -260, 4, '#3a3430');
      const K = Arch(w);
      domeChurch(K, 60, 4, -430, { s: 1, R: 13, baseH: 34, bw: 42, bd: 42, colonnade: false, col: '#5a5048', domeCol: '#4a4238', domeMat: 'stone', sq: 1.5, small: [[-20, -20], [20, -20], [-20, 20], [20, 20]] });
      // the Hofkirche tower and the long baroque fronts along the terrace
      K.box('stone', 16, 50, 16, -150, 4, -320, 0, '#4a4038');
      K.cyl('stone', 6, 7.5, 16, -150, 54, -320, 12, '#4a4038');
      K.cyl('stone', 4.5, 5.5, 12, -150, 70, -320, 12, '#4a4038');
      K.cone('copper', 4, 16, -150, 82, -320, 12, '#2a3a34');
      K.box('stone', 90, 22, 30, -110, 4, -340, 0, '#4a4038');
      K.gable('slate', 90, 30, 12, -110, 26, -340, 0, '#1e2024');
      K.box('stone', 260, 18, 20, 180, 4, -300, 0, '#4a4038');
      K.box('stone', 70, 30, 60, -320, 4, -380, 0, '#4a4038');
      K.dome('lead', 22, -320, 34, -380, 0.6, '#3a3e42', 20);
      K.flush();
      district(ctx, { x0: -1400, x1: 1400, z0: -1500, z1: -330, n: 320, hMin: 12, hMax: 24, burn: 0.65, fireSize: 12, plumeK: 0.05, plumeH: 500, fireWin: 0.3, col: '#1a1412', seed: 41, lights: 3, lightPower: 150000, avoid: (x, z) => (Math.abs(x - 60) < 40 && Math.abs(z + 430) < 40) || (Math.abs(x + 150) < 20 && Math.abs(z + 320) < 20) });
      for (let k = 0; k < 4; k++) ctx.plumes.push({ x: -500 + k * 330, y: 20, z: -800 - (k % 2) * 200, h: 1200, w0: 200, w1: 600, bend: [260, -60], fire: true, alpha: 0.92 });
      embers(w, { x: 0, y: 30, z: -500, r: 700, h: 400, count: 500, wind: 40 });
      camKeys(w, [{ t: 0, p: [-60, 7, 30], l: [0, 60, -400], fov: 36 }, { t: 1, p: [-40, 6.8, 20], l: [20, 62, -400], fov: 34 }], { hand: 0.5 });
      return finish(ctx, { plumeCol: { dark: '#060403', lit: '#301c14', amb: '#1a0e0a' } });
    },
  });

  /* ---------------------------------------------------------------- air scenes seen from the ground */
  function groundCtx(C, lookName, over, wo = {}) {
    const look = seaLook(lookName, over || {});
    const world = baseWorld(C, look, Object.assign({ sea: !!wo.sea, far: 60000, near: 0.3 }, wo, { ocean: Object.assign({ R: 20000, n: 260, p: 2.6 }, wo.ocean || {}) }));
    return { C, world, look, R: W3.rng(C.seed || 1), dur: C.dur, night: !!look.night, fires: [], smokes: [], plumes: [], booms: [], cols: [], guns: [], flares: [], trs: [], torps: [], beams: [], F: [] };
  }
  /* dust thrown up by something skidding along the ground */
  function dustTrail(world, path, o = {}) {
    W3.particles(world, {
      count: 60,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const age = (i / 60) * (o.len || 5);
        const tt = t - age;
        const on = o.on ? o.on(tt) : 1;
        if (on <= 0) return;
        const p = path(tt);
        out.x = p[0] + (hh(i) - 0.5) * 6 + age * 1.5;
        out.y = (o.y || 0) + 1 + age * 1.2;
        out.z = p[2] + (hh(i * 3) - 0.5) * 6;
        out.w = out.h = (o.size || 5) * (0.6 + age * 0.9);
        const c = o.col || [0.4, 0.38, 0.34];
        out.r = c[0];
        out.g = c[1];
        out.b = c[2];
        out.a = (1 - age / (o.len || 5)) * 0.5 * on;
        out.rot = hh(i) * TAU;
      },
    });
  }
  AIR('1940-05#1', {
    grade: 'dawn',
    gradeO: { exposure: 1.06, sat: 0.45 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'dawn', { sun: [0.7, 0.07, -0.7], key: 1.6, sky: { zen: '#1c2434', mid: '#4a4a58', hor: '#b08a72', cloud: 0.6, cloudLit: '#a88878', cloudDark: '#3a3640', sunAmt: 0.9 }, fog: '#6a625e', fogD: 0.0011, hemi: 1.1 }, { fov: 38 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.01, z * 0.01, 3) - 0.5) * 1.5 + (z < -600 ? (z + 600) * 0.08 : 0);
      land(w, { h: hf, size: 3000, seg: 120, veg: '#4a5236', veg2: '#3e462e', rock: '#4a4842', beach: -10 });
      w.height = hf;
      W3.tufts && W3.tufts(w, { seed: 5, count: 1500, x0: -40, x1: 40, z0: -60, z1: 6, density: 0.8, size: 0.7 });
      const K = Arch(w);
      const conc = '#8a867c';
      K.box('stone', 14, 3.2, 9, -34, hf(-34, -40) - 0.5, -40, 0.2, conc);
      K.box('stone', 22, 4.5, 10, 46, hf(46, -150) - 0.5, -150, -0.3, conc);
      K.box('stone', 10, 2.6, 8, -80, hf(-80, -220) - 0.4, -220, 0.1, conc);
      for (const [x, z, r] of [[-8, -14, 2.6], [22, -70, 3.2], [-60, -120, 2.8], [80, -260, 3]]) {
        K.cyl('stone', r * 1.4, r * 1.6, 1.4, x, hf(x, z) - 0.2, z, 20, conc);
        K.dome('lead', r, x, hf(x, z) + 1.2, z, 0.7, '#3a3c3a', 20);
      }
      K.flush();
      // the gliders: one down and skidding, one landing, one more on its approach
      const tL = d * 0.45;
      const g1 = { id: 'dfs230', path: keyPath([[-10, 400, 160, -700], [tL - 6, 150, 60, -280], [tL, 40, 1.6, -110], [tL + 3, 10, 1.3, -80], [tL + 6, 4, 1.3, -76], [d + 10, 3.2, 1.3, -75.4]]), bankK: 0.3 };
      const g2 = { id: 'dfs230', path: keyPath([[-10, 900, 300, -1400], [d * 0.6, 300, 120, -700], [d + 4, 120, 50, -380]]), bankK: 0.3 };
      fly(w, [g1, g2]);
      const g0 = W3.plane('dfs230');
      g0.position.set(-24, hf(-24, -30) + 1.1, -30);
      g0.rotation.set(0.05, 0.6, 0.1);
      w.scene.add(g0);
      dustTrail(w, (t) => g1.path(t), { on: (t) => (t > tL && t < tL + 5 ? 1 : 0), len: 5, size: 6 });
      const ju = formation((t) => [1200 - 40 * t, 420, -1800 - 10 * t], [[0, 0, 0], [-60, 20, 60], [-60, -10, -60]], { id: 'ju52', scheme: 'lw' });
      fly(w, ju);
      // pioneers running from the glider that is already down
      if (W3.peopleReady()) walkers(ctx, [{ army: 'de', pose: 'run', hat: 'de', hatCol: '#3e4238', rifle: true }], Array.from({ length: 7 }, (_, i) => ({ x: -26 + i * 1.8, z: -34 + (hh(i) - 0.5) * 3, heading: 2.2 + (hh(i * 3) - 0.5) * 0.4, speed: 3.2, phase: hh(i * 5), fn: (t, out) => { const hd = 2.4 + (hh(i * 3) - 0.5) * 0.5; out.x = -24 + i * 1.6 + Math.sin(hd) * 3.2 * t; out.z = -30 + Math.cos(hd) * 3.2 * t; out.y = hf(out.x, out.z); out.heading = hd; } })));
      camKeys(w, [{ t: 0, p: [-4, 1.7, 6], l: [30, 12, -160], fov: 40 }, { t: 1, p: [-3, 1.7, 3], l: [20, 6, -120], fov: 38 }], { hand: 0.6 });
      return finish(ctx);
    },
  });
  /* an oast house: round brick kiln with a conical roof and a white cowl, beside a barn */
  function oastHouse(K, x, y, z, ry) {
    const c = Math.cos(ry || 0), s2 = Math.sin(ry || 0);
    const at = (dx, dz) => [x + dx * c + dz * s2, z - dx * s2 + dz * c];
    for (const dk of [-5.5, 5.5]) {
      const [kx, kz] = at(dk, -7);
      K.cyl('brick', 3.4, 3.6, 7, kx, y, kz, 16, '#8a5a44');
      K.cone('tile', 3.8, 7, kx, y + 7, kz, 16, '#6a3e30');
      K.box('wood', 1.2, 1.8, 1.6, kx, y + 13.4, kz, 0, '#d8d4c8');
      K.pyramid('wood', 1.3, 1.7, 0.8, kx, y + 15.2, kz, 0, '#d8d4c8');
    }
    const [bx, bz] = at(0, 2);
    K.box('brick', 18, 6, 8, bx, y, bz, ry, '#7a5242');
    K.gable('tile', 18, 8, 4, bx, y + 6, bz, ry, '#5a3a2e');
  }
  AIR('1940-08#2', {
    grade: 'day',
    gradeO: { exposure: 1.02, sat: 0.58, contrast: 1.18 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'day', { sun: [0.75, 0.55, 0.2], key: 2.8, sky: { zen: '#2e4a6c', mid: '#6a88a6', hor: '#a8b8c0', cloud: 0.42, cloudLit: '#e8e8e4', cloudDark: '#7a8490', cirrus: 0.2 }, fog: '#a4acb0', fogD: 0.0007 }, { fov: 42, shadows: true, extent: 80, tz: -20, map: 1024 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.003, z * 0.003, 4) - 0.5) * 40 * clamp((-z - 60) / 500) + (W3.fbm(x * 0.03, z * 0.03, 2) - 0.5) * 0.5;
      // the Weald in August: a patchwork of stubble, standing wheat, pasture and plough between hedgerows
      const fieldAt = (x, z) => {
        const u = x * 0.9 + z * 0.25, v = z * 0.95 - x * 0.2;
        const fx = Math.floor((u + 40) / 190), fz = Math.floor((v + 75) / 160);
        return hh(fx * 17.3 + fz * 31.7);
      };
      const crop = ['#b8a468', '#c4aa5c', '#6e7c46', '#7a8a4c', '#8a7050', '#b0a060', '#5e6c3e'];
      land(w, { h: hf, size: 6000, seg: 260, veg: '#6a7440', veg2: '#5e6a3a', rock: '#6a6446', beach: -20, colFn: (x, z, y, c, nz) => {
        if (z > -75 && z < 70 && Math.abs(x) < 160) return c.set('#a8965e');
        c.set(crop[Math.floor(fieldAt(x, z) * crop.length)]).multiplyScalar(0.9 + nz * 0.2);
      } });
      w.height = hf;
      // the stubble underfoot, in detail, and the stooks standing in rows
      {
        const pg = new T.PlaneGeometry(320, 150, 160, 75);
        pg.rotateX(-Math.PI / 2);
        const p = pg.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, hf(p.getX(i), p.getZ(i) - 5) + 0.04);
        pg.computeVertexNormals();
        const uv = pg.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 160, uv.getY(i) * 75);
        const pm = new T.Mesh(pg, stubbleMat());
        pm.position.set(0, 0, -5);
        pm.receiveShadow = true;
        w.scene.add(pm);
        const st = [];
        for (let r = 0; r < 7; r++)
          for (let c = 0; c < 22; c++) {
            const x = -80 + c * 7.4 + (hh(r * 31 + c) - 0.5) * 1.6 + (r % 2) * 3.7, z = 6 - r * 9.5 + (hh(r * 7 + c * 3) - 0.5) * 1.4;
            if (Math.hypot(x - 2, z - 16) < 7 || Math.hypot(x + 6, z + 6) < 6 || Math.hypot(x + 60, z + 55) < 26) continue;
            st.push([x, z]);
          }
        stookCards(w, st);
      }
      // the hedgerow closing the field: thorn and hazel, oaks standing out of it, a gate
      W3.trees(w, { kind: 'broadleaf', count: 230, seed: 31, x0: -180, x1: 180, z0: -79, z1: -73, scale: 0.36, density: 1, cam: [0, 2, 20], avoid: (x) => Math.abs(x - 34) < 3 });
      if (NF.STREET3D && NF.STREET3D.leafyTrees) NF.STREET3D.leafyTrees(w, [-150, -96, -30, 70, 128].map((x, i) => [x, hf(x, -77) - 0.2, -77 - i % 2, 1.7 + hh(x) * 0.4]), 37, { leafTint: '#7e8e58' });
      {
        const KG = Arch(w);
        for (let k = 0; k < 5; k++) KG.box('wood', 3.6, 0.1, 0.08, 34, hf(34, -76) + 0.25 + k * 0.28, -76, 0, '#8a8272');
        for (const dx of [-1.9, 1.9]) KG.box('wood', 0.2, 1.5, 0.2, 34 + dx, hf(34, -76), -76, 0, '#5a4e40');
        KG.flush();
      }
      // further hedgerows as dark bands, oaks in the fields
      treeWall(w, [
        { x0: -1400, x1: 1400, zf: (x) => -235 + x * 0.21, h: 7, col: '#2a3620', sp: 8 },
        { x0: -1600, x1: 1600, zf: (x) => -420 + x * 0.21, h: 8, col: '#34402a', sp: 9, gap: 0.3 },
        { x0: -2000, x1: 2000, zf: (x) => -640 + x * 0.2, h: 9, col: '#46503a', sp: 10 },
        { x0: -2600, x1: 2600, zf: (x) => -950 + x * 0.2, h: 12, col: '#5a6452', sp: 12, gap: 0.25 },
      ], { kind: 'broadleaf' });
      W3.trees(w, { kind: 'broadleaf', count: 90, seed: 12, x0: -900, x1: 900, z0: -900, z1: -110, scale: 1.3, density: 0.5, cam: [0, 2, 20], avoid: (x, z) => Math.hypot(x - 70, z + 170) < 30 || Math.hypot(x + 120, z + 270) < 30 });
      // the farm: oast houses with their white cowls, the barn
      const K = Arch(w);
      oastHouse(K, -52, hf(-52, -58), -58, Math.PI + 0.75);
      oastHouse(K, 120, hf(120, -260), -260, Math.PI - 0.3);
      K.box('wood', 16, 4.5, 8, -92, hf(-92, -78), -78, 0.35, '#3a3028');
      K.gable('tile', 16, 8, 3.6, -92, hf(-92, -78) + 4.5, -78, 0.35, '#5a3a2e');
      K.flush();
      // harvesters stopped in the stubble, watching the sky
      if (W3.peopleReady && W3.peopleReady()) {
        const pal = (k) => ({ tunic: ['#d8d2c0', '#8a7a5a', '#5a5a4a', '#c8c0a8'][k % 4], trousers: ['#3a3630', '#4a4232', '#2e2c28', '#5a4e3a'][k % 4], boots: '#2a2018', skin: '#c49a78', hair: '#3a2a1e', dress: k === 3 });
        const V = [0, 1, 2, 3].map((k) => ({ army: 'civ', pal: pal(k), pose: k === 1 ? 'point' : 'lookup', t: 0.3 + k * 0.1, hat: k === 3 ? 'headscarf' : k === 0 ? 'flatcap' : undefined, hatCol: '#4a4034' }));
        crowdOnLand(ctx, V, [[-6, hf(-6, 6), 6, 2.7], [-3.6, hf(-3.6, 4.4), 4.4, 2.3], [-8.2, hf(-8.2, 3), 3, 3.0], [9, hf(9, -8), -8, 2.5]], { shadows: true });
      }
      // contrails scrawled across the sky by fighters wheeling high up
      const hi = [];
      for (let k = 0; k < 7; k++) {
        const cx = -1500 + k * 520, cz = -3000 - (k % 3) * 900, r = 500 + k * 70, sp = (k % 2 ? 1 : -1) * (0.16 + k * 0.02), y0 = 5600 + (k % 3) * 400;
        hi.push({ id: k % 2 ? 'spitfire' : 'bf109', scheme: k % 2 ? 'raf' : 'lw', path: (t) => [cx + Math.cos(t * sp + k) * r + t * 20, y0 + Math.sin(t * sp * 1.7 + k) * 250, cz + Math.sin(t * sp + k) * r * 0.7], trail: { kind: 'contrail', engines: 'center', len: 70, w0: 3, w1: 40, gap: 0.2, alpha: 0.8 }, scale: 1.4 });
      }
      // the Stuka going down smoking beyond the hedges
      const tC = d * 0.75;
      const stuka = { id: 'stuka', scheme: 'lw', path: keyPath([[-3, 900, 1400, -1600], [tC - 6, 350, 700, -1000], [tC, -260, 10, -560], [tC + 1, -300, -40, -520]]), roll: (t) => t * 0.6, trail: [{ kind: 'smoke', engines: 'center', len: 8, w0: 4, w1: 40 }, { kind: 'fire', engines: 'center', len: 1.5, w0: 2, w1: 8, fireSize: 3 }], k: (t) => (t < tC ? 1 : 0) };
      const hur = [0, 1].map((k) => ({ id: 'hurricane', scheme: 'raf', path: keyPath([[-2 + k * 0.6, 1400, 520 - k * 20, -900 + k * 40], [d * 0.5 + k * 0.6, 100, 360, -300], [d + 3, -1500, 560, 200]]) }));
      fly(w, [...hi, stuka, ...hur]);
      ctx.booms.push({ t: tC, x: -260, y: hf(-260, -560), z: -560, size: 30, smoke: 1 });
      ctx.plumes.push({ x: -260, y: hf(-260, -560), z: -560, h: 500, w0: 20, w1: 140, bend: [120, -40], k: (t) => sstep(tC, tC + 1, t), grow: (t) => sstep(tC, tC + 6, t), fire: true, alpha: 0.9 });
      camKeys(w, [{ t: 0, p: [2, hf(2, 20) + 1.6, 20], l: [-40, 38, -200], fov: 44 }, { t: 1, p: [1, hf(1, 17) + 1.6, 17], l: [-55, 42, -200], fov: 42 }], { hand: 0.6 });
      return finish(ctx);
    },
  });
  AIR('1940-09#5', {
    grade: 'day',
    gradeO: { exposure: 1.0, sat: 0.5, contrast: 1.2 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [0.3, 0.6, -0.6], key: 2.6, sky: { zen: '#2e4a66', mid: '#62788e', hor: '#98a0a6', cloud: 0.25, cirrus: 0.4 }, fog: '#949a9e', fogD: 0.00004 }, { fov: 40, near: 3 });
      const w = ctx.world;
      const farG = new T.Mesh(new T.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#4a5040', roughness: 1 }));
      farG.position.set(0, -300, 0);
      w.scene.add(farG);
      const H0 = 4400, V = 80;
      // London from above: the Thames looping round the Isle of Dogs, docks, streets
      const pts = [[0.05, 0.4], [0.2, 0.44], [0.33, 0.4], [0.42, 0.45], [0.47, 0.55], [0.52, 0.62], [0.58, 0.6], [0.6, 0.5], [0.57, 0.42], [0.62, 0.36], [0.72, 0.38], [0.82, 0.46], [0.95, 0.44]];
      aerialGround(w, {
        size: 24000, seg: 60, center: [0, -5000], res: 1536, kind: 'fields', pal: 'fields', seed: 4, fieldsN: 300, woods: 20,
        towns: [{ u: 0.5, v: 0.5, r: 0.48, n: 9000, col: null }],
        rivers: [{ pts, w: 26, col: '#2e3a40' }],
        paint: (g, S, R) => {
          g.fillStyle = '#2a343a';
          for (let i = 0; i < 9; i++) g.fillRect(S * (0.5 + (i % 3) * 0.018), S * (0.5 + Math.floor(i / 3) * 0.015), S * 0.012, S * 0.006);
          for (let i = 0; i < 18; i++) {
            g.fillStyle = `rgba(${40 + R() * 30},${40 + R() * 30},${36 + R() * 20},0.9)`;
            g.fillRect(S * (0.3 + R() * 0.4), S * (0.35 + R() * 0.3), S * 0.02, S * 0.01);
          }
        },
      });
      // the docks burning: smoke towers
      for (const [u, v] of [[0.52, 0.52], [0.56, 0.57], [0.6, 0.46], [0.46, 0.5], [0.66, 0.4]]) ctx.plumes.push({ x: (u - 0.5) * 24000, y: 0, z: (v - 0.5) * 24000 - 5000, h: 2600, w0: 200, w1: 900, bend: [900, -400], alpha: 0.9, pow: 0.55 });
      const lead = (t) => [-300 + 0.3 * V * t, H0, -3000 - V * t];
      const hes = formation(lead, [[0, 0, 0], [-60, -10, -70], [-60, 12, 70], [-130, -20, -20], [-190, 10, 60], [-190, -14, -90], [40, 30, 150], [-20, 20, 210]], { id: 'he111', scheme: 'lw' });
      const tS = d * 0.3;
      const spiral = { id: 'he111', scheme: 'lw', path: (t) => { const u = Math.max(0, t - tS); const q = lead(Math.min(t, tS)); return [q[0] + 200 + Math.cos(u * 0.8) * 120 * Math.min(1, u / 3) + 0.3 * V * Math.min(u, 4), q[1] - 30 - u * u * 18, q[2] - 100 + Math.sin(u * 0.8) * 120 * Math.min(1, u / 3) - V * Math.min(u, 4)]; }, trail: [{ kind: 'smoke', engines: [1], len: 7, w0: 4, w1: 40 }] };
      const spits = [];
      for (let k = 0; k < 4; k++) {
        const t0 = 1.5 + k * (d / 4.5);
        const q = lead(t0);
        spits.push({ id: k % 2 ? 'hurricane' : 'spitfire', scheme: 'raf', path: keyPath([[t0 - 4, q[0] + 800, q[1] + 900, q[2] + 1200], [t0, q[0] + 60, q[1] + 60, q[2] + 100], [t0 + 2, q[0] - 150, q[1] - 200, q[2] - 200], [t0 + 7, q[0] - 700, q[1] - 1100, q[2] - 900]]) });
      }
      fly(w, [...hes, spiral, ...spits]);
      flak(w, { count: 24, box: { x0: -1500, x1: 1500, y0: H0 - 300, y1: H0 + 200, z0: -6000, z1: -2800 }, size: 20, period: 3.5 });
      camWith(w, (t) => [0.3 * V * t, 0, -V * t], [{ t: 0, p: [-430, H0 + 45, -2760], l: [-250, H0 - 1500, -6600], fov: 42 }, { t: 1, p: [-420, H0 + 40, -2770], l: [-230, H0 - 1500, -6600], fov: 40 }], { hand: 0.4 });
      return finish(ctx, { plumeCol: { dark: '#1a1918', lit: '#6a6660', amb: '#2a2c2e' } });
    },
  });

  /* sticks of paratroopers leaving aircraft: for each flight, n chutes from t0 at interval dt */
  function sticks(flights, o) {
    const L = [];
    flights.forEach((f, k) => {
      const n = o.n || 10;
      for (let i = 0; i < n; i++) {
        const t0 = (o.t0 || 0) + k * (o.stagger || 1.3) + i * (o.dt || 0.35);
        const p = f.path(t0);
        L.push({ x: p[0], y: p[1] - 4, z: p[2], t0, fall: o.fall || 5, drift: o.drift || [1.5, 0], col: o.cols ? o.cols[(i + k) % o.cols.length] : o.col, cargo: o.cargo ? i % 3 === 0 : false, size: o.size, land: o.land });
      }
    });
    return L;
  }
  AIR('1941-05#3', {
    grade: 'dawn',
    gradeO: { exposure: 1.0, sat: 0.55, contrast: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'dawn', { sun: [0.85, 0.15, -0.45], key: 2.0, sky: { zen: '#1c2a40', mid: '#56607a', hor: '#c49a7a', cloud: 0.42, cloudLit: '#dab49c', cloudDark: '#3a3844', cirrus: 0.35, sunAmt: 0.85 }, fog: '#8a7e74', fogD: 0.00045, hemi: 1.0 }, { sea: true, fov: 50, ocean: { amp: 0.2, len: 0.6, center: [0, -5000] } });
      const w = ctx.world;
      // a terraced olive slope falling toward the plain and the sea
      const hf = (x, z) => {
        const d0 = -z;
        let h = 70 - d0 * 0.03 + (W3.fbm(x * 0.003, z * 0.003, 4) - 0.5) * 60;
        const terr = Math.floor(h / 2.5) * 2.5;
        h = lerp(h, terr, 0.7 * clamp(1 - d0 / 800));
        return h;
      };
      land(w, { h: hf, size: 9000, seg: 180, center: [0, -2500], veg: '#6a6a48', veg2: '#7a7050', rock: '#8a7a64', sand: '#8a7a60', beach: 2 });
      w.height = (x, z) => hf(x, z);
      const cy = hf(0, 30) + 1.7;
      W3.trees(w, { kind: 'broadleaf', count: 640, seed: 21, x0: -700, x1: 700, z0: -1000, z1: -66, scale: 0.7, density: 0.7, cam: [0, cy, 30] });
      // the grove about us: old olives in rows along the terraces, two framing the shot
      const ol = [[13, 12, 1.45, 0.4], [-14, 14, 1.35, 2.2]];
      for (let r = 0; r < 2; r++)
        for (let k = 0; k < 9; k++) {
          const x = -120 + k * 30 + (hh(r * 13 + k) - 0.5) * 10 + (r % 2) * 15, z = -12 - r * 26 + (hh(r * 7 + k * 3) - 0.5) * 6;
          if (Math.abs(x) < 8 && z > -30) continue;
          ol.push([x, z, 1.05 + hh(r * 3 + k) * 0.35]);
        }
      oliveTrees(w, ol.map(([x, z, s, ry]) => [x, hf(x, z) - 0.15, z, s, ry]), { seed: 7 });
      // dry-stone terrace walls across the slope below us
      {
        const KW = Arch(w);
        for (const [z0, x0, x1] of [[4, -60, 50], [-22, -90, 80], [-50, -120, 110]])
          for (let x = x0; x < x1; x += 1.1) {
            const z = z0 + Math.sin(x * 0.05) * 2 + (hh(x * 3.1) - 0.5) * 0.3;
            const hgt = 0.8 + hh(x * 1.7) * 0.35;
            KW.box('stone', 1.1 + hh(x) * 0.2, hgt, 0.7, x, hf(x, z) - hgt * 0.4, z, (hh(x * 5.3) - 0.5) * 0.15, ['#8a8272', '#7a7466', '#968c7a', '#6e6a5e'][Math.floor(hh(x * 9.1) * 4)]);
          }
        KW.flush({ mat: { stone: rockMat({ rep: 0.8, bump: 3, tone: 'warm' }) } });
      }
      range(w, { z0: -3400, z1: -9000, x0: -9000, x1: -600, height: 900, rise: 1800, snowLine: 700, seed: 13, rock: '#8a8074', rock2: '#5a544a', veg: '#4a4a36', vegAmt: 0.5, hazeDensity: 0.00016, haze: '#9a8e82', segX: 420, segZ: 150, peaks: [{ x: -300, z: -6000, h: -1100, r: 2600, pow: 2 }] });
      // waves of Ju 52s crossing low, dropping their sticks
      const W = [
        { z: -240, y: 150, x0: -420, v: 50 },
        { z: -500, y: 195, x0: -760, v: 52 },
        { z: -820, y: 235, x0: -260, v: 50 },
        { z: -1400, y: 275, x0: -1150, v: 50 },
      ];
      const waves = [];
      W.forEach((q, k) => {
        const lead = (t) => [q.x0 + q.v * t, q.y + Math.sin(t * 0.3 + k) * 2, q.z + t * 3];
        waves.push(formation(lead, k === 3 ? [[0, 0, 0], [-40, 4, 50], [-40, -4, -50], [-80, 6, 100], [-80, -2, -100]] : [[0, 0, 0], [-38, 5, 42], [-38, -5, -42]], { id: 'ju52', scheme: 'lw', weave: 0.5, bankK: 0.2 }));
      });
      fly(w, [].concat(...waves));
      const chutes = [].concat(
        sticks(waves[0], { n: 9, t0: 1.6, stagger: 0.5, dt: 0.4, fall: 5.5, drift: [3, 1.2], size: 4.2 }),
        sticks(waves[1], { n: 8, t0: 6, stagger: 0.5, dt: 0.42, fall: 5.5, drift: [3, 1.2], size: 4 }),
        sticks(waves[2], { n: 7, t0: -6, stagger: 0.6, dt: 0.45, fall: 5.5, drift: [3, 1.2], size: 3.4 }),
        sticks(waves[3], { n: 6, t0: 2, stagger: 0.7, dt: 0.5, fall: 5.5, drift: [3, 1.2], size: 3.4 })
      );
      // two sticks drifting down close by: canopies filled, the men swinging beneath, a weapons container
      const t1 = d * 0.3, t2 = d * 0.8;
      const hero = [
        { t0: t1 - 14, x: -92, y: cy + 117, z: -86.8, size: 4.2 },
        { t0: t1 - 13.4, x: -70, y: cy + 128, z: -118, size: 4.2 },
        { t0: t1 - 12.8, x: -48, y: cy + 136, z: -140, size: 4.2, cargo: true },
        { t0: t2 - 12, x: 4, y: cy + 86, z: -44.4, size: 4.2 },
        { t0: t2 - 11.5, x: 28, y: cy + 104, z: -70, size: 4.2 },
        { t0: t2 - 11, x: 52, y: cy + 118, z: -96, size: 4.2, cargo: true },
      ].map((q) => Object.assign({ fall: 5.5, drift: [3, 1.2] }, q));
      parachutes(w, chutes.concat(hero), { col: '#e4ddcb' });
      // the defenders fire up from the olive groves
      for (let k = 0; k < 6; k++) {
        const gx = -260 + k * 95, gz = -160 - k * 45;
        ctx.trs.push({ from: [gx, hf(gx, gz) + 2, gz], to: [gx + 80 + k * 20, 230, -480 - k * 60], speed: 650, rate: 7, color: k % 2 ? '#ffd070' : '#ff8050', burst: [1.1, 1.2], phase: k * 0.6, len: 20, width: 1.1 });
      }
      camKeys(w, [{ t: 0, p: [0, cy, 30], l: [-70, 135, -400], fov: 50 }, { t: 1, p: [3, cy - 0.2, 26], l: [60, 150, -410], fov: 47 }], { hand: 0.5 });
      return finish(ctx);
    },
  });
  AIR('1942-10#1', {
    grade: 'dusk',
    gradeO: { exposure: 1.05, sat: 0.5, contrast: 1.15 },
    dip: [0.5],
    make(C) {
      const d = C.dur;
      const tc = d * 0.5;
      const ctx = groundCtx(C, 'dusk', { sun: [-0.85, 0.14, -0.45], key: 1.9, keyCol: '#ffb888', hemi: 1.15, hemiG: '#3a3028', sky: { zen: '#16223a', mid: '#46506a', hor: '#c08868', cloud: 0.4, cloudLit: '#d4a08a', cloudDark: '#302c38', sunAmt: 0.7, disc: 0.25, cirrus: 0.45 }, fog: '#62585e', fogD: 0.00045 }, { sea: true, fov: 16, ocean: { amp: 0.25, len: 0.7, center: [0, -4200] } });
      const w = ctx.world;
      const sx = 0, sz = -230;
      const CA = [-70, 0, sz + 175], CB = [-480, 0, 520];
      const hf = (x, z) => {
        const r = Math.hypot((x - sx) / 1.4, z - sz);
        const back = sstep(40, -60, z - sz);
        const ring = 9 * Math.exp(-Math.pow((r - 85) / 20, 2)) * (0.2 + 0.8 * back);
        const coast = z < -1700 ? (z + 1700) * 0.05 : 0;
        return 1.5 + ring + coast + (W3.fbm(x * 0.01, z * 0.01, 3) - 0.5) * 3 * clamp((r - 110) / 150);
      };
      land(w, { h: hf, size: 7000, seg: 200, center: [0, -800], veg: '#565a42', veg2: '#6a6448', sand: '#9a8e72', rock: '#6a6454', beach: 3.5 });
      w.height = hf;
      treeWall(w, [
        { x0: -900, x1: 900, z: sz - 150, h: 17, col: '#20261d' },
        { x0: -1400, x1: 1400, z: -600, h: 18, col: '#262c24' },
        { x0: -2200, x1: 2200, z: -980, h: 19, col: '#2c3029' },
        { x0: -3000, x1: -260, z: sz + 40, h: 16, col: '#20261d' },
        { x0: 300, x1: 3000, z: sz + 60, h: 16, col: '#20261d', gap: 0.3 },
      ]);
      CA[1] = hf(CA[0], CA[2]) + 5;
      CB[1] = hf(CB[0], CB[2]) + 1.65;
      const seg = (x, z, a, b) => {
        const vx = b[0] - a[0], vz = b[2] - a[2], L2 = vx * vx + vz * vz;
        const u = clamp(((x - a[0]) * vx + (z - a[2]) * vz) / L2);
        return Math.hypot(x - a[0] - vx * u, z - a[2] - vz * u);
      };
      W3.trees(w, { kind: 'conifer', count: 700, seed: 5, x0: -700, x1: 900, z0: -370, z1: 700, scale: 1.3, density: 0.9, pine: 0.6, lodFar: 260, cam: CA, avoid: (x, z) => Math.hypot((x - sx) / 1.4, z - sz) < 130 || seg(x, z, CA, [sx, 0, sz]) < 50 || seg(x, z, CB, [sx, 0, sz]) < 70 || Math.hypot(x - CB[0], z - CB[2]) < 60 });
      const K = Arch(w);
      // the firing table, the service gantry, the cable mast and the bunker
      K.cyl('stone', 30, 30, 0.4, sx, 1.3, sz, 40, '#6e6a62');
      K.box('stone', 8, 0.35, 190, sx - 40, 1.35, sz + 110, 0.38, '#6e6a62');
      K.box('stone', 5, 0.6, 5, sx, 3, sz, 0, '#5a5852');
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) K.box('stone', 0.5, 3, 0.5, sx + a, 0, sz + b, 0, '#4a4844');
      K.cone('stone', 1.6, 2.2, sx, 0.4, sz, 12, '#3a3834');
      const gx = sx + 13, gz = sz - 3;
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) K.box('lead', 0.45, 24, 0.45, gx + a, 0, gz + b, 0, '#2a2c2e');
      for (let y = 3; y < 24; y += 3.5) {
        K.box('lead', 6.4, 0.3, 0.3, gx, y, gz - 3, 0, '#2a2c2e');
        K.box('lead', 6.4, 0.3, 0.3, gx, y, gz + 3, 0, '#2a2c2e');
        K.box('lead', 0.3, 0.3, 6.4, gx - 3, y, gz, 0, '#2a2c2e');
        K.box('lead', 0.3, 0.3, 6.4, gx + 3, y, gz, 0, '#2a2c2e');
      }
      for (let y = 6; y < 22; y += 5) K.box('lead', 7, 0.25, 1.2, gx - 5.5, y, gz, 0, '#2a2c2e');
      K.box('lead', 0.35, 17, 0.35, sx - 7, 0, sz + 2, 0, '#2a2c2e');
      K.box('stone', 22, 4.5, 12, sx - 95, hf(sx - 95, sz + 70) - 0.5, sz + 70, 0.3, '#6a6860');
      K.box('stone', 3, 0.6, 0.4, sx - 90, hf(sx - 95, sz + 70) + 2.6, sz + 64.2, 0.3, '#15161a');
      K.flush();
      // the A4: waits on the table, lifts off, climbs and pitches over toward the sea
      const tL = d * 0.2;
      const rkt = W3.plane('v2');
      w.scene.add(rkt);
      const pos = (t) => {
        const u = Math.max(0, t - tL);
        const y = 10.5 + 4.9 * u * u + 0.35 * u * u * u;
        const tilt = clamp((u - 4) * 0.035, 0, 0.45);
        return [sx + Math.sin(tilt) * (y - 10.5) * 0.45, y, sz - Math.sin(tilt) * (y - 10.5) * 0.12];
      };
      const dirAt = (t) => {
        const p = pos(t), q = pos(t + 0.05);
        const v = [q[0] - p[0], Math.max(1e-3, q[1] - p[1]), q[2] - p[2]];
        return t < tL + 0.05 ? [0, 1, 0] : nrm(v);
      };
      const X = new T.Vector3(1, 0, 0), D3 = new T.Vector3();
      w.on((t) => {
        const p = pos(t), dd = dirAt(t);
        rkt.position.set(p[0], p[1], p[2]);
        rkt.quaternion.setFromUnitVectors(X, D3.set(dd[0], dd[1], dd[2]));
      });
      const thrust = (t) => (t < tL - 1.6 ? 0 : t < tL ? 0.35 : 1);
      const tail = (t, back) => { const p = pos(t), dd = dirAt(t); return [p[0] - dd[0] * (7 + back), p[1] - dd[1] * (7 + back), p[2] - dd[2] * (7 + back)]; };
      // the exhaust: a hot core, a long flame, and its glow
      W3.particles(w, {
        count: 12,
        tex: 'glow',
        additive: true,
        order: 15,
        fn: (i, t, out) => {
          const on = thrust(t);
          if (!on) return;
          const fl = 0.85 + 0.15 * Math.sin(t * 37 + i * 2.1) * Math.sin(t * 23 + i);
          if (i < 9) {
            const k = 1 - i / 9;
            const p = tail(t, (i + 0.6) * 2.1 * (0.5 + 0.5 * on));
            out.x = p[0];
            out.y = p[1];
            out.z = p[2];
            out.w = out.h = (2.4 + i * 0.55) * (0.6 + 0.4 * on);
            out.r = 1.9 * fl * on * (0.6 + 0.4 * k);
            out.g = 1.3 * fl * on * k * k + 0.2 * on;
            out.b = 0.7 * fl * on * k * k * k;
            out.a = 1;
          } else {
            const p = tail(t, 6);
            const S = [14, 34, 80][i - 9], A = [0.5, 0.16, 0.045][i - 9];
            out.x = p[0];
            out.y = p[1];
            out.z = p[2];
            out.w = out.h = S;
            out.r = 1.2 * A * fl * on;
            out.g = 0.62 * A * fl * on;
            out.b = 0.3 * A * fl * on;
            out.a = 1;
          }
        },
      });
      pointLight(w, { at: (t) => tail(t, 4), col: '#ffae60', power: 3500, k: (t) => thrust(t) * (0.85 + 0.15 * Math.sin(t * 31)), water: false });
      // the launch cloud rolling out of the flame pit, lit from inside
      for (const [wx, wz] of [[-7, 2], [6, 3], [-3, -5], [4, -4], [0, 7]])
        ctx.smokes.push({ x: sx + wx * 0.6, y: 1.5, z: sz + wz * 0.6, size: 9, rise: 16, life: 7, dark: 0.5, lit: 0.22, litFall: 2, alpha: 0.7, spread: 2.2, t0: tL - 1.4, k: (t) => (t > tL - 1.4 ? 1 - sstep(tL + 10, tL + 16, t) * 0.7 : 0), wind: [wx, wz], grow: 3.2 });
      // the trail: thick near the ground, thinning to a white thread
      ribbon(w, 1, {
        seg: 48,
        col: '#f2e6dc',
        col2: '#6a6270',
        noise: 0.55,
        order: 8,
        fn: (i, s, t, out) => {
          const u = Math.max(0.01, t - tL);
          const age = s * u;
          const p = tail(t - age, 3);
          out.x = p[0] + age * 3.5 * (1 + p[1] / 400);
          out.y = p[1];
          out.z = p[2] + age * 1.2;
          out.w = 2.5 + age * 3.2 + clamp(1 - p[1] / 60) * 10;
          out.a = t > tL + 0.2 ? 0.9 * clamp((s * u) / 0.3) * clamp((p[1] - 14) / 20) : 0;
          out.l = 0.75;
        },
      });
      // watchers on the dune, for the wide shot
      const V = civV(6, { coats: ['#2a2826', '#3a3632', '#26282a'], hat: 'cap' });
      const vd = nrm([sx - CB[0], 0, sz - CB[2]]), hd = Math.atan2(vd[0], vd[2]);
      crowdOnLand(ctx, V, [[-6, 15], [-4, 17.5], [-1, 16], [2, 14.5], [4.5, 17], [6.5, 15.5]].map(([a, b]) => { const x = CB[0] + vd[0] * b - vd[2] * a, z = CB[2] + vd[2] * b + vd[0] * a; return [x, hf(x, z), z, hd + (hh(a) - 0.5) * 0.4]; }));
      const cut = (t) => t >= tc;
      w.camFn = (t, c) => {
        const hand = 0.35;
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * hand, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * hand;
        const P = pos(t);
        if (!cut(t)) {
          c.position.set(CA[0] + sx2, CA[1] + sy2, CA[2]);
          const k = sstep(tL + 0.3, tL + 4.5, t);
          c.lookAt(sx + P[0] * k * 0.5, lerp(11, P[1] - 18, k), sz);
          c.fov = lerp(15, 42, sstep(tL + 0.5, tc, t));
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(CB[0] + sx2 - u * 3, CB[1] + sy2, CB[2] + u * 2);
          c.lookAt(sx + 60, 250 + Math.max(0, P[1] - 700) * 0.55, sz);
          c.fov = 52;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx);
    },
  });
  AIR('1943-05#4', {
    grade: 'night',
    gradeO: { exposure: 1.2 },
    dip: [0.6],
    make(C) {
      const d = C.dur;
      const tc = d * 0.6;
      const ctx = groundCtx(C, 'night', { sun: [0.55, 0.38, -0.75], key: 1.0, keyCol: '#a8bce0', sky: { moon: 0.5, moonSize: 0.7, cloud: 0.3, stars: 0.7, zen: '#0c1422', mid: '#1c2a40', hor: '#34465c', sunAmt: 0.05 }, fog: '#1e2838', fogD: 0.0004, hemi: 0.85 }, { sea: true, fov: 40, ocean: { amp: 0.05, len: 0.3, rip: 0.4, center: [0, -300], R: 1000, n: 220, p: 1.3, glitter: 0.7, sheen: 0.6 } });
      const w = ctx.world;
      const zD = -1290;
      const damZ = (x) => zD + 30 * (1 - (x / 470) * (x / 470));
      const hf = (x, z) => {
        const half = 300 + Math.max(0, z - zD) * 0.1 + Math.sin(z * 0.004) * 50;
        const dd = Math.abs(x) - half;
        let h = dd < 0 ? -8 : dd * 0.3 + (W3.fbm(x * 0.004, z * 0.004, 4) - 0.35) * 60 * clamp(dd / 120);
        if (z < damZ(x) - 12) h = Math.min(h, -40 + Math.max(0, Math.abs(x) - 110) * 0.3 + (W3.fbm(x * 0.01, z * 0.01, 3) - 0.5) * 8);
        return h;
      };
      land(w, { h: hf, size: 6000, seg: 200, center: [0, -900], veg: '#0e140e', veg2: '#121812', rock: '#20241f', sand: '#22221e', beach: 1 });
      w.height = (x, z) => hf(x, z);
      W3.trees(w, { kind: 'conifer', count: 2600, seed: 8, x0: -1000, x1: 1000, z0: -1800, z1: -300, scale: 1.4, density: 0.85, cam: [-260, 35, -1050], avoid: (x, z) => hf(x, z) < 3 || (z < damZ(x) + 20 && z > damZ(x) - 30 && Math.abs(x) < 480) });
      // the dam: a curved masonry wall with its road, parapets and two valve towers
      const K = Arch(w);
      const prof = [[0, -12], [0, 20.5], [0.8, 20.5], [0.8, 18.5], [6.4, 18.5], [6.4, 20.5], [7.2, 20.5], [7.2, 17], [42, -42], [0, -42]];
      const N = 64, pts = [];
      for (let i = 0; i < N; i++) {
        const x0 = -480 + (i / N) * 960, x1 = -480 + ((i + 1) / N) * 960;
        for (let j = 0; j < prof.length; j++) {
          const a = prof[j], b = prof[(j + 1) % prof.length];
          const A0 = [x0, a[1], damZ(x0) - a[0]], B0 = [x0, b[1], damZ(x0) - b[0]], A1 = [x1, a[1], damZ(x1) - a[0]], B1 = [x1, b[1], damZ(x1) - b[0]];
          pts.push(...A0, ...A1, ...B0, ...B0, ...A1, ...B1);
        }
      }
      const dg = new T.BufferGeometry();
      dg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      dg.computeVertexNormals();
      K.put('stone', dg, '#8a867e');
      // the crest arches (a row of small openings in the parapet)
      for (let i = 0; i < 40; i++) {
        const x = -440 + i * 22;
        K.box('stone', 1.4, 3.2, 1.2, x, 18.5, damZ(x) - 0.4, 0, '#7a766e');
      }
      for (const x of [-120, 120]) {
        const z = damZ(x) - 3.6;
        K.box('stone', 11, 16, 11, x, 18.5, z, 0, '#8a867e');
        K.box('stone', 12, 1, 12, x, 34.5, z, 0, '#7a766e');
        K.pyramid('slate', 13, 13, 9, x, 35.5, z, 0, '#30343a');
        K.box('stone', 1.4, 3, 0.3, x, 27, z + 5.6, 0, '#101216');
      }
      K.flush();
      // the Lancaster, sixty feet over the water; the mine skips on toward the wall
      const tDrop = d * 0.56;
      const zR = zD + 390;
      const zAt = (t) => zR - 100 * (t - tDrop);
      const lanc = { id: 'lancaster', scheme: 'rafnight', path: (t) => { const u = Math.max(0, t - tDrop - 1.2); return [Math.sin(t * 0.3) * 6, 19 + Math.sin(t * 0.8) * 0.6 + u * u * 3.2, zAt(t)]; }, bankK: 0.2 };
      fly(w, [lanc]);
      for (const sd of [-1, 1]) ctx.beams.push({ from: (t) => { const p = lanc.path(t); return [p[0] + sd * 2, p[1] - 1.8, p[2] + sd * 7]; }, target: (t) => { const p = lanc.path(t); return [p[0], 0, p[2] - 28]; }, len: 60, r: 1.3, on: (t) => (t < tDrop + 0.6 ? 1 : 0) });
      W3.particles(w, {
        count: 2,
        tex: 'glow',
        additive: true,
        order: 12,
        fn: (i, t, out) => {
          if (t > tDrop + 0.6) return;
          const p = lanc.path(t);
          out.x = p[0] + (i ? 1.2 : -1.2);
          out.y = 0.3;
          out.z = p[2] - 28;
          out.w = 7;
          out.h = 3;
          out.r = out.g = 0.4;
          out.b = 0.38;
          out.a = 0.8;
        },
      });
      // the mine: a spinning drum that drops, skips and sinks against the wall
      const bounces = [0, 0.7, 1.35, 1.9, 2.35, 2.7, 3.0];
      const mine = new T.Mesh(new T.CylinderGeometry(0.76, 0.76, 1.52, 16).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.6, metalness: 0.3 }));
      w.scene.add(mine);
      const mz = (t) => zR - 28 - 100 * (t - tDrop) * Math.max(0.3, 1 - (t - tDrop) * 0.12);
      w.on((t) => {
        const u = t - tDrop;
        mine.visible = u > 0 && u < 3.1;
        if (!mine.visible) return;
        let y = 0;
        if (u < 0.6) y = 17 * (1 - (u / 0.6) * (u / 0.6));
        else for (let j = 1; j < bounces.length - 1; j++) if (u >= bounces[j] && u < bounces[j + 1]) { const s = (u - bounces[j]) / (bounces[j + 1] - bounces[j]); y = 4 * (5 - j) * 0.35 * s * (1 - s); }
        mine.position.set(0, y + 0.4, mz(t));
        mine.rotation.x = -t * 50;
      });
      for (let j = 1; j < bounces.length; j++) ctx.cols.push({ t: tDrop + bounces[j], x: 0, z: mz(tDrop + bounces[j]), size: 4 - j * 0.35, h: 16 - j * 1.6, life: 2.6, rise: 0.6 });
      // flak from the towers and the wall
      for (let k = 0; k < 6; k++) ctx.trs.push({ from: [k < 3 ? -120 : 120, 30, damZ(k < 3 ? -120 : 120) - 2], to: [(hh(k) - 0.5) * 70, 18 + hh(k * 3) * 40, -500 - k * 70], speed: 450, rate: 7, color: k % 2 ? '#ffd070' : '#b0ff8a', burst: [1.4, 0.6], phase: k * 0.4, len: 20, width: 1.4, k: (t) => (t > d * 0.22 ? 1 : 0) });
      // the wall goes: a column of water a thousand feet high
      const tB = tDrop + 4.6;
      ctx.cols.push({ t: tB, x: 0, z: damZ(0) + 14, size: 60, h: 300, life: 14, rise: 1.6 }, { t: tB + 0.25, x: -45, z: damZ(-45) + 24, size: 44, h: 190, life: 12, rise: 1.3 }, { t: tB + 0.2, x: 50, z: damZ(50) + 22, size: 44, h: 210, life: 12, rise: 1.3 }, { t: tB + 0.5, x: 10, z: damZ(10) + 40, size: 50, h: 90, life: 12, rise: 1.2 });
      pointLight(w, { x: 0, y: -6, z: damZ(0) + 20, col: '#c8d8ff', power: 3e4, k: (t) => (t > tB && t < tB + 0.35 ? 1 - (t - tB) / 0.35 : 0), water: 1 });
      haze(w, { count: 26, x0: -700, x1: 700, z0: -1700, z1: -1340, y: -40, size: 90, lift: 0.2, alpha: 0.2, col: '#3a4a60', wind: 1.5 });
      const CB = [-280, 34, -1040];
      w.camFn = (t, c) => {
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * 0.3, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * 0.3;
        if (t < tc) {
          const p = lanc.path(t);
          c.position.set(p[0] + 11 + sx2, p[1] + 3 + sy2, p[2] + 44);
          c.lookAt(p[0] * 0.5 + 5, 14, p[2] - 420);
          c.fov = 40;
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(CB[0] + u * 20 + sx2, CB[1] + sy2, CB[2] - u * 10);
          c.lookAt(60, 24 + sstep(tB - 0.5, tB + 3, t) * 60, damZ(60) + 10);
          c.fov = 40;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx, { beamO: { amt: 0.12, lamp: false }, colCol: '#6a7890', colShade: true });
    },
  });

  /* a distant tree line as a cheap jagged strip facing the camera: rows [{x0, x1, z | zf(x), h, col}],
     conifer tips or rounded crowns along the top; far cheaper than thousands of trees */
  function treeWall(world, rows, o = {}) {
    const pos = [], col = [];
    const base = o.base || ((x, z) => (world.height ? world.height(x, z) : 0));
    const con = o.kind !== 'broadleaf';
    const cTop = new T.Color(), cBot = new T.Color();
    rows.forEach((r, ri) => {
      const step = r.step || 0.9;
      const N = Math.ceil((r.x1 - r.x0) / step);
      const zf = r.zf || (() => r.z);
      const sp = r.sp || (con ? 4.2 : 9);
      cTop.set(r.col || o.col || '#1c2219');
      cBot.copy(cTop).multiplyScalar(0.55);
      const top = (x) => {
        const n = W3.fbm(x * 0.012 + ri * 7, ri * 3.1, 3);
        const u = x / sp + W3.fbm(x * 0.05, ri, 2) * 1.6;
        const f = u - Math.floor(u);
        const tree = 0.75 + 0.5 * hh(Math.floor(u) + ri * 131);
        const shape = con ? 1 - 0.62 * Math.abs(f * 2 - 1) : 0.72 + 0.28 * Math.sqrt(Math.max(0, 1 - Math.pow(f * 2 - 1, 2)));
        return r.h * (0.55 + 0.6 * n) * shape * tree * (r.gap && n < r.gap ? 0.05 : 1);
      };
      for (let i = 0; i < N; i++) {
        const xa = r.x0 + i * step, xb = xa + step;
        const za = zf(xa), zb = zf(xb);
        const ya = base(xa, za) - 3, yb = base(xb, zb) - 3;
        const ta = ya + 3 + top(xa), tb = yb + 3 + top(xb);
        pos.push(xa, ya, za, xb, yb, zb, xa, ta, za, xa, ta, za, xb, yb, zb, xb, tb, zb);
        col.push(cBot.r, cBot.g, cBot.b, cBot.r, cBot.g, cBot.b, cTop.r, cTop.g, cTop.b, cTop.r, cTop.g, cTop.b, cBot.r, cBot.g, cBot.b, cTop.r, cTop.g, cTop.b);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const nn = new Float32Array(pos.length);
    for (let i = 0; i < nn.length; i += 3) {
      nn[i] = 0;
      nn[i + 1] = 0.45;
      nn[i + 2] = 0.89;
    }
    g.setAttribute('normal', new T.BufferAttribute(nn, 3));
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }));
    m.frustumCulled = false;
    world.scene.add(m);
    return m;
  }

  /* ---------------------------------------------------------------- burning cities from the air */
  /* o: center [x,z], size, river [[x,z]...], riverW (m), towns [{x, z, r, n, sq}], fires [{x, z, s}]
     painted into the emissive map (already burning), pal, seed */
  function airCity(ctx, o) {
    const w = ctx.world, S = o.size || 16000, cx = o.center[0], cz = o.center[1];
    const uv = (x, z) => [(x - cx) / S + 0.5, (z - cz) / S + 0.5];
    const res = o.res || 1536;
    const m = aerialGround(w, {
      size: S, seg: 40, center: [cx, cz], res, kind: 'fields', pal: o.pal || 'night', seed: o.seed || 3, fire: true, fieldsN: o.fieldsN || 500, woods: o.woods == null ? 40 : o.woods, roads: 30, rough: !!o.river,
      towns: (o.towns || []).map((t) => { const [u, v] = uv(t.x, t.z); return { u, v, r: t.r / S, n: t.n || 4000, sq: t.sq || 1, burn: t.burn || 0, col: t.col }; }),
      rivers: o.river ? [{ pts: o.river.map(([x, z]) => uv(x, z)), w: ((o.riverW || 300) / S) * res, col: o.riverCol || '#141c26' }] : [],
      roughWater: o.roughWater || '#3a3a3a',
      fireCol: o.fireCol || '#ffa050',
      fireK: o.fireK || 1.4,
      paint: (g, SS, R, ge) => {
        if (!ge) return;
        for (const f of o.fires || []) {
          const [u, v] = uv(f.x, f.z);
          const x = (u * SS) / 2, y = (v * SS) / 2, r = Math.max(4, ((f.s || 60) / S) * (SS / 2) * (o.fireR || 5));
          const gr = ge.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(255,190,110,1)');
          gr.addColorStop(0.3, 'rgba(240,110,40,0.8)');
          gr.addColorStop(1, 'rgba(80,20,0,0)');
          ge.fillStyle = gr;
          ge.fillRect(x - r, y - r, 2 * r, 2 * r);
          // the streets glow between the blocks
          g.fillStyle = 'rgba(40,24,16,0.5)';
          g.fillRect(u * SS - r, v * SS - r, 2 * r, 2 * r);
        }
        if (o.riverGlow && o.river) {
          ge.strokeStyle = o.riverGlow;
          ge.lineWidth = ((o.riverW || 300) / S) * (SS / 2);
          ge.lineCap = 'round';
          ge.beginPath();
          o.river.forEach(([x, z], k) => { const [u, v] = uv(x, z); k ? ge.lineTo((u * SS) / 2, (v * SS) / 2) : ge.moveTo((u * SS) / 2, (v * SS) / 2); });
          ge.stroke();
        }
        for (const gl of o.glows || []) {
          const [u, v] = uv(gl.x, gl.z);
          const x = (u * SS) / 2, y = (v * SS) / 2, r = (gl.r / S) * (SS / 2);
          const gr = ge.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, `rgba(150,60,18,${gl.a || 0.5})`);
          gr.addColorStop(1, 'rgba(40,10,0,0)');
          ge.fillStyle = gr;
          ge.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        if (o.paint) o.paint(g, SS, R, ge, uv);
      },
    });
    const far = new T.Mesh(new T.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: o.farCol || '#1a1c1e', roughness: 1 }));
    far.position.set(cx, -60, cz);
    w.scene.add(far);
    return m;
  }
  /* Cologne cathedral (x, y, z at the west front; the nave runs along +x rotated by ry) */
  function kolnDom(K, x, y, z, ry, o = {}) {
    const col = o.col || '#4a4644', roof = o.roof || '#2a2c2e', s = o.s || 1;
    const P = (lx, lz) => [x + (Math.cos(ry) * lx + Math.sin(ry) * lz) * s, z + (-Math.sin(ry) * lx + Math.cos(ry) * lz) * s];
    let a, b;
    [a, b] = P(84, 0);
    K.box('stone', 116 * s, 43 * s, 40 * s, a, y, b, ry, col);
    K.gable('slate', 116 * s, 40 * s, 19 * s, a, y + 43 * s, b, ry, roof);
    for (const sd of [-1, 1]) {
      [a, b] = P(84, sd * 29);
      K.box('stone', 116 * s, 21 * s, 18 * s, a, y, b, ry, col);
      for (let i = 0; i < 10; i++) {
        const [pa, pb] = P(30 + i * 11, sd * 38);
        K.cone('stone', 1.1 * s, 12 * s, pa, y + 21 * s, pb, 6, col);
        const [qa, qb] = P(30 + i * 11, sd * 21.5);
        K.cone('stone', 0.9 * s, 9 * s, qa, y + 43 * s, qb, 6, col);
      }
    }
    [a, b] = P(96, 0);
    K.box('stone', 30 * s, 43 * s, 86 * s, a, y, b, ry, col);
    K.gable('slate', 86 * s, 30 * s, 19 * s, a, y + 43 * s, b, ry + Math.PI / 2, roof);
    K.cone('lead', 3 * s, 34 * s, a, y + 58 * s, b, 8, roof);
    [a, b] = P(142, 0);
    K.cyl('stone', 20 * s, 20 * s, 43 * s, a, y, b, 12, col);
    K.cone('slate', 21 * s, 19 * s, a, y + 43 * s, b, 12, roof);
    // the west front and its twin towers
    [a, b] = P(10, 0);
    K.box('stone', 20 * s, 58 * s, 20 * s, a, y, b, ry, col);
    for (const sd of [-1, 1]) {
      [a, b] = P(11, sd * 20);
      K.box('stone', 22 * s, 64 * s, 21 * s, a, y, b, ry, col);
      K.cyl('stone', 9.5 * s, 11 * s, 38 * s, a, y + 64 * s, b, 8, col);
      K.cone('stone', 9.8 * s, 52 * s, a, y + 102 * s, b, 8, col);
      K.cone('stone', 1.4 * s, 5 * s, a, y + 154 * s, b, 8, col);
      for (let k = 0; k < 4; k++) {
        const [pa, pb] = P(11 + (k % 2 ? 9 : -9), sd * 20 + (k < 2 ? 9 : -9));
        K.cone('stone', 1.8 * s, 20 * s, pa, y + 64 * s, pb, 6, col);
      }
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * TAU;
        K.cone('stone', 0.9 * s, 12 * s, a + Math.cos(ang) * 10 * s, y + 102 * s, b + Math.sin(ang) * 10 * s, 5, col);
      }
    }
  }
  AIR('1942-05#6', {
    grade: 'night',
    gradeO: { exposure: 1.2, contrast: 1.14 },
    dip: [0.55],
    make(C) {
      const d = C.dur;
      const tc = d * 0.55;
      const ctx = airCtx(C, 'night', { sun: [-0.35, 0.33, -1], key: 0.95, keyCol: '#aabcdc', hemiS: '#3a4a66', hemiG: '#4a2414', hemi: 0.9, sky: { moon: 0.55, moonSize: 0.8, stars: 0.7, cloud: 0.22, cloudLit: '#4a5670', zen: '#0a1220', mid: '#1a2840', hor: '#34445c', sunAmt: 0.06, glow: 0.28, glowCol: '#c04818', glowDir: [0.1, 0, -1], glowUp: 0.08 }, fog: '#1c2434', fogD: 0.00012 }, { fov: 42 });
      const w = ctx.world;
      const V = 70, H0 = 1500;
      const rz = (x) => -4700 + Math.sin(x * 0.00045) * 700 + Math.sin(x * 0.0013 + 1) * 150;
      const river = [];
      for (let i = 0; i <= 30; i++) {
        const x = -9000 + i * 600;
        river.push([x, rz(x)]);
      }
      const domX = 250, domZ = rz(250) - 330;
      const R = W3.rng(11);
      const fires = [];
      for (let i = 0; i < 110; i++) {
        const a = R() * Math.PI, r = 220 + Math.pow(R(), 0.8) * 2800;
        const x = domX - 200 + Math.cos(a) * r * 1.3, z = domZ - 120 - Math.sin(a) * r * 0.8;
        if (z > rz(x) - 200) continue;
        fires.push({ x, z, s: 25 + R() * 60, t0: R() < 0.6 ? -30 : R() * d * 0.9 });
      }
      // the old town around the cathedral in 3D: streets of perimeter blocks, burning
      const town = gridCity({ x0: -1300, x1: 1100, z0: -1500, z1: 300, c: [domX, domZ], cam: [domX, domZ], near: 520, ang: 0.12, block: 62, street: 13, depth: 12, hMin: 11, hMax: 20, seed: 7, avoid: (x, z, r) => z > rz(x) - 60 - r || (Math.abs(x - domX - 70) < 100 + r && Math.abs(z - domZ) < 60 + r) || Math.hypot(x - domX, z - domZ) > 1500 });
      blocks(w, town, { col: '#34302c', fireWin: 0.04, lit: 0, roofs: true, roofCol: '#1c1a1a' });
      town.forEach((b, i) => {
        if (hh(i * 1.37) > 0.045) return;
        const f = { x: b.x, y: b.y + b.h + 1, z: b.z, size: 6 + hh(i * 3.1) * 10, k: 1 };
        ctx.fires.push(f);
        fires.push({ x: b.x, z: b.z, s: 9, t0: -30 });
      });
      airCity(ctx, { center: [0, -6500], size: 16000, pal: 'moon', river, riverW: 420, roughWater: '#b4b4b4', towns: [{ x: domX - 300, z: domZ - 1600, r: 3000, n: 12000 }, { x: 1500, z: rz(1500) + 1300, r: 1500, n: 3000 }, { x: -2600, z: rz(-2600) - 900, r: 1200, n: 2500 }], fires: fires.filter((f) => f.t0 < 0), glows: [{ x: domX - 300, z: domZ - 1200, r: 2600, a: 0.3 }, { x: domX + 800, z: domZ - 2200, r: 1500, a: 0.25 }], fireR: 4 });
      for (const f of fires) ctx.fires.push({ x: f.x, y: 3, z: f.z, size: f.s * 0.7, k: (t) => sstep(f.t0, f.t0 + 3, t) });
      fires.slice(0, 10).forEach((f, i) => ctx.plumes.push({ x: f.x, y: 0, z: f.z, h: 1200 + i * 90, w0: 60, w1: 420, bend: [260, 160], fire: true, alpha: 0.8, pow: 0.5, k: (t) => sstep(f.t0, f.t0 + 5, t) }));
      const K = Arch(w);
      kolnDom(K, domX, 0, domZ, 0, { col: '#5a5550', roof: '#262626' });
      K.flush({ shadows: false });
      for (const [fx, fz] of [[domX - 60, domZ - 110], [domX + 170, domZ - 90], [domX + 60, domZ + 90]]) {
        ctx.fires.push({ x: fx, y: 18, z: fz, size: 14, light: 1.2e5, k: 1 });
      }
      // the stream: Lancasters, Wellingtons, Stirlings and Halifaxes strung out over kilometres
      const base = (t) => [0, 0, -V * t];
      const types = ['lancaster', 'wellington', 'stirling', 'halifax'];
      const Rb = W3.rng(4);
      const bombers = [];
      for (let i = 0; i < 22; i++) {
        const near = i < 4;
        const ox = near ? [-46, 70, -170, 160][i] : (Rb() - 0.5) * 1300, oy = near ? [16, 44, 10, 70][i] : -10 + Rb() * 150, oz = near ? [10, -180, -320, -450][i] : -500 - Rb() * 2600;
        const ph = Rb() * 6;
        bombers.push({ id: types[i % 4], scheme: 'rafnight', path: (t) => [ox + Math.sin(t * 0.2 + ph) * 12, H0 + oy + Math.sin(t * 0.3 + ph) * 5, oz - V * t] });
      }
      fly(w, bombers);
      for (let i = 0; i < 12; i++) {
        const x = domX - 3000 + hh(i * 3.7) * 6000, z = domZ - 400 - hh(i * 5.1) * 3000;
        ctx.beams.push({ x, y: 0, z, az: (hh(i) - 0.5) * 1.6 + Math.PI, el: 1.0 + hh(i * 2) * 0.35, sweep: 0.35, speed: 0.1 + hh(i * 7) * 0.12, phase: i * 1.9 });
      }
      flak(w, { count: 26, night: true, box: { x0: -1600, x1: 1600, y0: H0 - 250, y1: H0 + 450, z0: -3600, z1: -700 }, size: 18, period: 3 });
      w.camFn = (t, c) => {
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * 0.35, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * 0.35;
        if (t < tc) {
          const b = base(t), u = t / tc;
          c.position.set(-20 + b[0] + sx2 * 4, H0 + 30 + sy2 * 4, 120 + b[2]);
          c.lookAt(60 + u * 60, H0 - 300, b[2] - 2600);
          c.fov = 38;
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(domX + 420 - u * 100 + sx2, 620 - u * 20 + sy2, domZ + 900 - u * 40);
          c.lookAt(domX + 20, 50, domZ - 60);
          c.fov = 27;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx, { beamO: { amt: 0.045, len: 5200, r: 100, lamp: false } });
    },
  });

  /* a city of perimeter blocks on a street grid (rotated by o.ang about o.c), as a list for blocks():
     o: x0, x1, z0, z1 (grid-local), block, street, depth, hMin, hMax, h(x,z), avoid(x,z), ruin (0..1), seed */
  function gridCity(o) {
    const R = W3.rng(o.seed || 3);
    const L = [];
    const bs = o.block || 70, st = o.street || 14, dp = o.depth || 12;
    const ang = o.ang || 0, ca = Math.cos(ang), sa = Math.sin(ang);
    const c = o.c || [0, 0];
    const toW = (lx, lz) => [c[0] + ca * lx + sa * lz, c[1] - sa * lx + ca * lz];
    const hf = o.h || (() => 0);
    const cam = o.cam || [0, 20], near = o.near || 420;
    for (let gx = o.x0; gx < o.x1; gx += bs + st)
      for (let gz = o.z0; gz < o.z1; gz += bs + st) {
        const bw = bs * (0.75 + R() * 0.5), bd = bs * (0.75 + R() * 0.5);
        const cxl = gx + bw / 2, czl = gz + bd / 2;
        const [bx, bz] = toW(cxl, czl);
        if (o.avoid && o.avoid(bx, bz, Math.max(bw, bd) / 2)) continue;
        if (o.square && R() < o.square) continue;
        const hBlock = (o.hMin || 12) + R() * ((o.hMax || 22) - (o.hMin || 12));
        if (Math.hypot(bx - cam[0], bz - cam[1]) > near) {
          const ruin = o.ruin && R() < o.ruin;
          L.push({ x: bx, z: bz, w: bw, d: bd, h: hBlock * (ruin ? 0.5 + R() * 0.3 : 0.9 + R() * 0.2), y: hf(bx, bz) - 0.5, r: ang, rh: ruin ? 0.01 : Math.min(bw, bd) * (o.pitch || 0.5) * 0.35, ruin });
          continue;
        }
        for (let side = 0; side < 4; side++) {
          const alongX = side % 2 === 0;
          const len = alongX ? bw : bd;
          let s = 0;
          while (s < len - 5) {
            const lot = Math.min(len - s, 9 + R() * 15);
            const mid = s + lot / 2 - len / 2;
            let lx, lz;
            if (side === 0) { lx = cxl + mid; lz = gz + dp / 2; }
            else if (side === 2) { lx = cxl + mid; lz = gz + bd - dp / 2; }
            else if (side === 1) { lx = gx + dp / 2; lz = czl + mid; }
            else { lx = gx + bw - dp / 2; lz = czl + mid; }
            const [x, z] = toW(lx, lz);
            s += lot;
            if (o.avoid && o.avoid(x, z, lot / 2)) continue;
            const ruin = o.ruin && R() < o.ruin;
            if (ruin && R() < 0.35) continue;
            const hg = Math.max(4, hBlock * (0.8 + R() * 0.4) * (ruin ? 0.35 + R() * 0.4 : 1));
            L.push({ x, z, w: dp, d: lot - 0.4, h: hg, y: hf(x, z) - 0.5, r: ang + (alongX ? Math.PI / 2 : 0), rh: ruin ? 0.01 : dp * (o.pitch || 0.5), ruin });
          }
        }
      }
    return L;
  }

  /* a Dutch tower mill: tapered brick body, stage, cap and four sails turning (a group) */
  function dutchMill(w, K, x, y, z, ry, o = {}) {
    const col = o.col || '#4a3a30';
    K.cyl('brick', 3.4, 5.2, 15, x, y, z, 8, col);
    K.cyl('wood', 7, 7, 0.35, x, y + 5.5, z, 8, '#3a322a');
    K.cyl('wood', 3.3, 3.5, 2, x, y + 15, z, 8, '#2e2a26');
    K.dome('wood', 3.6, x, y + 17, z, 0.9, '#2a2622', 12);
    const hub = new T.Group();
    hub.position.set(x + Math.sin(ry) * 3.8, y + 17.5, z + Math.cos(ry) * 3.8);
    hub.rotation.y = ry;
    const sm = new T.MeshStandardMaterial({ color: o.sail || '#2e2822', roughness: 0.9 });
    for (let k = 0; k < 4; k++) {
      const arm = new T.Group();
      arm.rotation.z = (k / 4) * TAU;
      const stock = new T.Mesh(new T.BoxGeometry(0.35, 12.5, 0.3).translate(0, 6.2, 0), sm);
      const frame = new T.Mesh(new T.BoxGeometry(2.2, 9.5, 0.12).translate(1.2, 7.6, 0), sm);
      frame.material = new T.MeshStandardMaterial({ color: o.sailCloth || '#8a8272', roughness: 0.95, transparent: true, opacity: 0.85 });
      arm.add(stock, frame);
      hub.add(arm);
    }
    w.scene.add(hub);
    w.on((t) => (hub.children.forEach((a, k) => (a.rotation.z = (k / 4) * TAU + t * (o.speed == null ? 0.5 : o.speed)))));
    return hub;
  }
  AIR('1944-09#4', {
    grade: 'day',
    gradeO: { exposure: 1.0, sat: 0.6, contrast: 1.16 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'day', { sun: [0.55, 0.62, -0.5], key: 2.7, keyCol: '#fff2e2', sky: { zen: '#2c4a70', mid: '#62809e', hor: '#a6b4bc', cloud: 0.3, cloudLit: '#f0f0ec', cloudDark: '#8a949e', cirrus: 0.2, sunAmt: 0.8 }, fog: '#a6b0b6', fogD: 0.00035, hemi: 1.1 }, { sea: true, fov: 48, ocean: { amp: 0.02, len: 0.2, rip: 0.4, foam: 0, center: [0, -300], R: 3000, n: 160, p: 2.2, glitter: 0.5, sheen: 0.8 } });
      const w = ctx.world;
      // a polder: flat fields, a canal across the foreground and ditches, tree lines
      const hf = (x, z) => {
        const canal = Math.abs(z - 8) < 7 ? -1.2 : 0.9;
        const ditch = Math.abs(((x + 1000) % 160) - 80) < 1.6 && z < -40 ? -0.6 : 0;
        return (canal < 0 ? canal : 0.9 + ditch) + (W3.fbm(x * 0.02, z * 0.02, 2) - 0.5) * 0.25;
      };
      land(w, { h: hf, size: 8000, seg: 220, center: [0, -2000], veg: '#56703c', veg2: '#6a7a42', sand: '#6a6a48', rock: '#5a5a40', wet: '#3a4230', beach: 0.3 });
      w.height = (x, z) => Math.max(0.9, hf(x, z));
      for (const z0 of [-260, -520, -900]) W3.trees(w, { kind: 'broadleaf', count: 70, seed: 3 + z0, x0: -1400, x1: 1400, z0: z0 - 6, z1: z0 + 6, scale: 1.1, density: 0.5, cam: [0, 2, 20] });
      const K = Arch(w);
      dutchMill(w, K, -150, 0.9, -210, 0.5);
      K.box('brick', 16, 5, 11, 170, 0.9, -330, 0.3, '#6a4a3c');
      K.gable('tile', 16, 11, 8, 170, 5.9, -330, 0.3, '#5a3a30');
      K.box('wood', 22, 7, 13, 205, 0.9, -345, 0.3, '#4a3e32');
      K.gable('tile', 22, 13, 7, 205, 7.9, -345, 0.3, '#3a3430');
      K.flush();
      // the air armada: C-47s in vics dropping sticks, Horsas on tow, P-47s above
      const W = [
        { z: -380, y: 200, x0: -560, v: 55 },
        { z: -620, y: 230, x0: -900, v: 55 },
        { z: -900, y: 250, x0: -420, v: 55 },
        { z: -1400, y: 270, x0: -1300, v: 55 },
      ];
      const waves = W.map((q, k) => formation((t) => [q.x0 + q.v * t, q.y, q.z + t * 2], k === 3 ? [[0, 0, 0], [-45, 4, 55], [-45, -4, -55], [-90, 6, 110], [-90, -3, -110]] : [[0, 0, 0], [-42, 5, 48], [-42, -5, -48]], { id: 'c47', scheme: 'usaaf', weave: 0.4, bankK: 0.2 }));
      const tugs = [0, 1].map((k) => ({ id: 'stirling', scheme: 'raf', path: (t) => [-1100 + k * 300 + 60 * t, 320 + k * 30, -1100 - k * 250] }));
      const gl = tugs.map((g) => ({ id: 'horsa', scheme: 'raf', path: (t) => { const p = g.path(t); return [p[0] - 110, p[1] - 8, p[2]]; } }));
      const jugs = [0, 1, 2].map((k) => ({ id: 'p47', scheme: 'usaaf', path: (t) => [-400 + k * 500 + Math.cos(t * 0.25 + k * 2) * 500, 900 + k * 80 + Math.sin(t * 0.4 + k) * 60, -900 - k * 200 + Math.sin(t * 0.25 + k * 2) * 300] }));
      fly(w, [].concat(...waves, tugs, gl, jugs));
      const tow = new T.BufferGeometry();
      tow.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(12), 3));
      const towL = new T.LineSegments(tow, new T.LineBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: 0.6 }));
      towL.frustumCulled = false;
      w.scene.add(towL);
      w.on((t) => {
        const a = tow.attributes.position;
        tugs.forEach((g, k) => { const p = g.path(t), q = gl[k].path(t); a.setXYZ(k * 2, p[0] - 12, p[1] - 1, p[2]); a.setXYZ(k * 2 + 1, q[0] + 10, q[1], q[2]); });
        a.needsUpdate = true;
      });
      const cols = ['#b8b4a0', '#8a8a6a', '#b8b4a0', '#c8c4b4', '#7a7a5a', '#b8b4a0', '#c0403a', '#d8b848', '#3a5a9a'];
      const chutes = [].concat(
        sticks(waves[0], { n: 12, t0: 0.5, stagger: 0.4, dt: 0.36, fall: 5.8, drift: [2.5, 1], size: 4.2, cols }),
        sticks(waves[1], { n: 12, t0: 4.5, stagger: 0.4, dt: 0.36, fall: 5.8, drift: [2.5, 1], size: 4.2, cols }),
        sticks(waves[2], { n: 10, t0: -7, stagger: 0.5, dt: 0.4, fall: 5.8, drift: [2.5, 1], size: 4, cols }),
        sticks(waves[3], { n: 8, t0: -2, stagger: 0.6, dt: 0.45, fall: 5.8, drift: [2.5, 1], size: 4, cols })
      );
      parachutes(w, chutes, { col: '#b8b4a0' });
      camKeys(w, [{ t: 0, p: [0, 2.6, 26], l: [-60, 150, -500], fov: 48 }, { t: 1, p: [4, 2.6, 22], l: [60, 165, -500], fov: 46 }], { hand: 0.45 });
      return finish(ctx);
    },
  });
  /* a volcano on the horizon, hazed by distance (no scene fog: it would swallow it) */
  function farPeak(w, o) {
    const g = new T.ConeGeometry(o.r, o.h, 64, 12, true);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 4);
    const hz = new T.Color(o.haze || '#9aa6b4'), rk = new T.Color(o.rock || '#4a5058'), sn = new T.Color(o.snow || '#f0f2f4'), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + o.h / 2;
      const a = Math.atan2(p.getZ(i), p.getX(i));
      // concave flanks
      const u = y / o.h;
      const rr = Math.pow(1 - u, 1.6) * o.r + o.r * 0.04;
      p.setX(i, Math.cos(a) * rr);
      p.setZ(i, Math.sin(a) * rr);
      const snowLine = 0.55 + Math.sin(a * 9) * 0.06 + Math.sin(a * 23) * 0.03;
      c.copy(rk).lerp(sn, clamp((u - snowLine) * 12));
      c.lerp(hz, (o.hazeK == null ? 0.55 : o.hazeK) + (1 - u) * 0.25);
      col[i * 4] = c.r;
      col[i * 4 + 1] = c.g;
      col[i * 4 + 2] = c.b;
      col[i * 4 + 3] = sstep(o.fade == null ? 0.3 : o.fade, (o.fade == null ? 0.3 : o.fade) + 0.3, u);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 4));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, transparent: true, depthWrite: false }));
    m.position.set(o.x, o.y + o.h / 2, o.z);
    m.renderOrder = -5;
    w.scene.add(m);
    return m;
  }
  AIR('1944-11#6', {
    grade: 'cold',
    gradeO: { exposure: 0.98, contrast: 1.2, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [0.45, 0.5, 0.6], key: 2.6, keyCol: '#fff4e6', sky: { zen: '#0e2240', mid: '#2a4668', hor: '#8a9aaa', cloud: 0, cirrus: 0.2, sunAmt: 0.5 }, fog: '#8e9cac', fogD: 0.000028 }, { fov: 40, near: 6 });
      const w = ctx.world;
      const V = 90, H0 = 9000;
      aerialGround(w, { size: 50000, seg: 40, center: [0, -24000], res: 1024, kind: 'fields', pal: 'japan', seed: 9, fieldsN: 7000, fieldScale: 0.28, woods: 160, towns: [{ u: 0.45, v: 0.55, r: 0.16, n: 30000 }] });
      const far = new T.Mesh(new T.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3e4a44', roughness: 1 }));
      far.position.set(0, -400, 0);
      w.scene.add(far);
      cloudDeck(w, { y: 2400, cover: 0.64, scale: 0.00028, stretch: 4, lit: '#eef0f2', dark: '#8a96a4', sun: [0.45, 0.5, 0.6], soft: 0.3 });
      farPeak(w, { x: -55000, y: 0, z: -62000, r: 20000, h: 3776, haze: '#a0acba', rock: '#5a6470', snow: '#f4f6f8', hazeK: 0.55 });
      const lead = (t) => [-260, H0 + Math.sin(t * 0.7) * 6, -150 - V * t];
      const offs = [[0, 0, 0], [-70, -16, 80], [-70, 14, -80], [-150, -26, 10], [-220, -10, 100], [-220, 18, -100], [70, 30, -170], [20, 26, -250], [-300, -34, -180]];
      const B = formation(lead, offs, { id: 'b29', scheme: 'metal', weave: 2.2, bankK: 0.8 });
      fly(w, B);
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [40, H0 + 30, 60], l: [-900, H0 - 500, -2400], fov: 40 }, { t: 1, p: [30, H0 + 26, 50], l: [-950, H0 - 520, -2400], fov: 38 }], { hand: 1.8, roll: (t) => Math.sin(t * 1.1) * 0.025 + Math.sin(t * 2.7) * 0.012 });
      return finish(ctx);
    },
  });
  AIR('1945-03#1', {
    grade: 'fire',
    gradeO: { exposure: 1.1, contrast: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'night', { sun: [0.3, 0.25, -1], key: 0.5, keyCol: '#9aaccc', hemiS: '#4a2a1c', hemiG: '#b04a18', hemi: 1.3, sky: { moon: 0, stars: 0.3, cloud: 0.35, cloudLit: '#6a3a22', cloudDark: '#140c0a', zen: '#08080c', mid: '#20120e', hor: '#3a1c10', sunAmt: 0.03, glow: 0.12, glowCol: '#ff6a24', glowDir: [0, 0, -1], glowUp: 0.1 }, fog: '#3a1c10', fogD: 0.00018, skyFog: 0.9 }, { fov: 40, near: 3 });
      const w = ctx.world;
      const V = 80, H0 = 2100;
      const sx = (z) => 350 + Math.sin(z * 0.0006) * 500 + Math.sin(z * 0.0019) * 120;
      const river = [];
      for (let i = 0; i <= 30; i++) {
        const z = 2000 - i * 700;
        river.push([sx(z), z]);
      }
      const R = W3.rng(21);
      const fires = [];
      for (let i = 0; i < 520; i++) {
        const x = -5200 + R() * 10400, z = -700 - R() * 8200;
        if (Math.abs(x - sx(z)) < 240) continue;
        fires.push({ x, z, s: 40 + R() * 90 });
      }
      airCity(ctx, { center: [0, -5000], size: 22000, pal: 'moon', seed: 12, river, riverW: 300, riverGlow: 'rgba(200,60,14,0.55)', roughWater: '#4a4a4a', towns: [{ x: -600, z: -4500, r: 5200, n: 22000 }], fires, glows: [{ x: -500, z: -4500, r: 5600, a: 1 }, { x: 800, z: -3000, r: 3000, a: 0.8 }, { x: -2000, z: -2500, r: 2500, a: 0.7 }], fireR: 4, fireK: 2.0, farCol: '#3a1c10' });
      fires.slice(0, 90).forEach((f, i) => ctx.fires.push({ x: f.x, y: 4, z: f.z, size: f.s * 0.8, k: 1 }));
      fires.slice(0, 14).forEach((f, i) => ctx.plumes.push({ x: f.x, y: 0, z: f.z, h: 2400 + i * 100, w0: 120, w1: 900, bend: [500, 300], fire: true, alpha: 0.85, pow: 0.45 }));
      haze(w, { count: 50, x0: -6000, x1: 6000, z0: -9000, z1: -1000, y: 200, size: 900, lift: 0.4, alpha: 0.2, col: '#6a2a12', wind: 3 });
      const lead = (t) => [-200, H0, 600 - V * t];
      const B = [
        { id: 'b29', scheme: 'metal', path: (t) => { const p = lead(t); return [p[0], p[1] + Math.sin(t * 0.5) * 4, p[2]]; } },
        { id: 'b29', scheme: 'metal', path: (t) => { const p = lead(t); return [p[0] + 420, p[1] + 120, p[2] - 700]; } },
        { id: 'b29', scheme: 'metal', path: (t) => { const p = lead(t); return [p[0] - 520, p[1] - 150, p[2] - 1300]; } },
        { id: 'b29', scheme: 'metal', path: (t) => { const p = lead(t); return [p[0] + 900, p[1] - 60, p[2] - 2100]; } },
      ];
      fly(w, B);
      for (let i = 0; i < 10; i++) {
        const x = -4000 + hh(i * 3.3) * 8000, z = -2000 - hh(i * 4.7) * 6000;
        ctx.beams.push({ x, y: 0, z, az: (hh(i) - 0.5) * 1.4 + Math.PI, el: 0.9 + hh(i * 2) * 0.45, sweep: 0.3, speed: 0.12 + hh(i * 7) * 0.1, phase: i * 2.1 });
      }
      flak(w, { count: 18, night: true, lit: 0.08, box: { x0: -1500, x1: 1500, y0: H0 - 300, y1: H0 + 300, z0: -3000, z1: -300 }, size: 16, period: 3.2 });
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [-150, H0 + 26, 725], l: [-230, H0 - 700, -1400], fov: 40 }, { t: 1, p: [-145, H0 + 22, 712], l: [-210, H0 - 720, -1400], fov: 38 }], { hand: 0.6 });
      return finish(ctx, { beamO: { amt: 0.04, len: 5000, r: 90, lamp: false }, plumeCol: { dark: '#0c0908', lit: '#3a2418', amb: '#2a1610' } });
    },
  });
  AIR('1944-05#4', {
    grade: 'cold',
    gradeO: { exposure: 0.98, contrast: 1.2, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = airCtx(C, 'day', { sun: [0.5, 0.55, 0.45], key: 2.6, sky: { zen: '#16304e', mid: '#3e5a78', hor: '#8e9cac', cloud: 0, cirrus: 0.25, sunAmt: 0.6 }, fog: '#8e9aa8', fogD: 0.000032 }, { fov: 44, near: 6 });
      const w = ctx.world;
      const V = 75, H0 = 7400;
      const cx = 1500, cz = -21000;
      const G = 40000, gz = -16000;
      aerialGround(w, {
        size: G, seg: 40, center: [0, gz], res: 1024, kind: 'fields', pal: 'summer', seed: 17, fieldsN: 5000, fieldScale: 0.35, woods: 140,
        towns: [{ u: 0.5 + (cx - 3000) / G, v: 0.5 + (cz - gz + 2500) / G, r: 0.02, n: 1500 }, { u: 0.5 + (cx + 6000) / G, v: 0.5 + (cz - gz - 5000) / G, r: 0.03, n: 2500 }],
        rivers: [{ pts: [[0.3, 0.05], [0.4, 0.2], [0.47, 0.3], [0.5, 0.45], [0.55, 0.7], [0.6, 0.95]], w: 5, col: '#2e3a40' }],
        paint: (g, S) => {
          // the works: halls, tank farms, cooling towers and sidings, much of it cratered and burning
          const X = (0.5 + cx / G) * S, Y = (0.5 + (cz - gz) / G) * S, Wd = S * 0.085, Hd = S * 0.05;
          g.fillStyle = '#4a4640';
          g.fillRect(X - Wd / 2, Y - Hd / 2, Wd, Hd);
          const RR = W3.rng(5);
          for (let i = 0; i < 420; i++) {
            const x = X - Wd / 2 + RR() * Wd, y = Y - Hd / 2 + RR() * Hd;
            const k = RR();
            if (k < 0.2) {
              g.fillStyle = k < 0.1 ? '#8a867e' : '#5a5650';
              g.beginPath();
              g.arc(x, y, 1.2 + RR() * 2.2, 0, TAU);
              g.fill();
            } else {
              g.fillStyle = k < 0.6 ? '#6e6a62' : k < 0.85 ? '#34322e' : '#8a847a';
              g.fillRect(x, y, 2 + RR() * 7, 1.5 + RR() * 3);
            }
          }
          g.fillStyle = 'rgba(14,12,10,0.7)';
          for (let i = 0; i < 90; i++) {
            g.beginPath();
            g.arc(X - Wd / 2 + RR() * Wd, Y - Hd / 2 + RR() * Hd, 1 + RR() * 2.5, 0, TAU);
            g.fill();
          }
        },
      });
      const far = new T.Mesh(new T.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#4a5240', roughness: 1 }));
      far.position.set(0, -400, 0);
      w.scene.add(far);
      for (let i = 0; i < 10; i++) {
        const x = cx - 1500 + (i / 9) * 3000 + (hh(i * 3.1) - 0.5) * 400, z = cz - 500 + hh(i * 5.7) * 1000;
        ctx.plumes.push({ x, y: 0, z, h: 2400 + hh(i) * 1800, w0: 60, w1: 700, bend: [1400, 600], fire: true, alpha: 0.92, pow: 0.55 });
        ctx.fires.push({ x, y: 5, z, size: 45 });
      }
      for (let i = 0; i < 16; i++) ctx.booms.push({ t: 0.4 + i * (d / 16), x: cx - 1300 + hh(i * 9.1) * 2600, y: 0, z: cz - 500 + hh(i * 7.3) * 1000, size: 80, smoke: 0.8 });
      const lead = (t) => [60, H0 - 70, -260 - V * t];
      const offs = [[0, 0, 0], [-45, -12, 55], [-45, 12, -55], [-100, -30, 5], [-150, 18, 70], [-150, -24, -70], [120, 40, -140], [80, 30, -200], [70, 50, 150], [-230, 10, 20], [-260, -35, 130], [180, -50, 90]];
      const B = formation(lead, offs, { id: 'b17', scheme: 'metal', weave: 0.6 });
      const esc = [0, 1].map((k) => ({ id: 'p51', scheme: 'metal', path: (t) => [-500 + k * 90 + Math.sin(t * 0.3 + k) * 80, H0 + 500 + k * 40, -V * t - 900 + Math.cos(t * 0.3 + k) * 150], trail: { kind: 'contrail', engines: 'center', len: 8, w0: 0.8, w1: 5, gap: 0.3, alpha: 0.35 } }));
      fly(w, [...B, ...esc]);
      flak(w, { count: 36, box: { x0: -900, x1: 1100, y0: H0 - 500, y1: H0 + 200, z0: -2600, z1: -400 }, size: 22, period: 3.2, near: (t) => lead(t), nearR: 300, nearK: 0.35 });
      camWith(w, (t) => [0, 0, -V * t], [{ t: 0, p: [-120, H0 + 20, 60], l: [800, H0 - 7000, -19000], fov: 44 }, { t: 1, p: [-110, H0 + 15, 40], l: [900, H0 - 7100, -19000], fov: 42 }], { hand: 0.5 });
      return finish(ctx, { plumeCol: { dark: '#0c0b0a', lit: '#4a4642', amb: '#2a2e32' } });
    },
  });

  /* a steel bowstring-arch bridge from (x0, z0) to (x1, z1), deck at y; o: spans, width, rise, col */
  function archBridge(w, x0, z0, x1, z1, y, o = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
    const n = o.spans || 3, W = o.width || 12, rise = o.rise || 22;
    const geos = [];
    const box = (l, h, d, x, yy, z, rz) => {
      const g = new T.BoxGeometry(l, h, d);
      if (rz) g.rotateZ(rz);
      g.translate(x, yy, z);
      geos.push(g);
    };
    box(len, 1.8, W, len / 2, y, 0);
    const sl = len / n;
    for (let s = 0; s < n; s++) {
      for (const side of [-W / 2, W / 2]) {
        const N = 16;
        for (let k = 0; k < N; k++) {
          const u0 = k / N, u1 = (k + 1) / N;
          const xa = s * sl + u0 * sl, xb = s * sl + u1 * sl;
          const ya = y + rise * 4 * u0 * (1 - u0), yb = y + rise * 4 * u1 * (1 - u1);
          box(Math.hypot(xb - xa, yb - ya) + 0.3, 1.4, 0.9, (xa + xb) / 2, (ya + yb) / 2, side, Math.atan2(yb - ya, xb - xa));
          if (k > 0) box(0.3, ya - y, 0.3, xa, (ya + y) / 2, side);
          if (k > 0 && k % 2 === 0) box(0.25, 0.25, W, xa, ya - 0.5, 0);
        }
      }
      box(7, y + 10, W + 5, s * sl, (y - 10) / 2, 0);
    }
    box(7, y + 10, W + 5, len, (y - 10) / 2, 0);
    const g = W3.mergeGeos(geos);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: o.col || '#1c1e20', roughness: 0.75, metalness: 0.25 }));
    m.position.set(x0, 0, z0);
    m.rotation.y = -ang;
    w.scene.add(m);
    return m;
  }
  /* a coned bomber: several beams hold it; it glints white */
  function conedBomber(ctx, f, sources) {
    for (const s of sources) ctx.beams.push({ x: s[0], y: 0, z: s[1], target: (t) => f.path(t), jitter: 0.004 });
    W3.particles(ctx.world, {
      count: 1,
      tex: 'glow',
      additive: true,
      order: 16,
      fn: (i, t, out) => {
        const p = f.path(t);
        out.x = p[0];
        out.y = p[1];
        out.z = p[2];
        out.w = out.h = 90;
        out.r = out.g = 0.5;
        out.b = 0.55;
        out.a = 1;
      },
    });
  }
  AIR('1943-06#1', {
    grade: 'fire',
    gradeO: { exposure: 1.12, contrast: 1.14 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { hemiS: '#6a3a26', hemi: 0.95, sky: { glow: 0.9, glowUp: 0.35, cloud: 0.55 }, fogD: 0.0006, fog: '#2e1a12' }, { water: true, fov: 36, ocean: { amp: 0.16, len: 0.35, rip: 1.3, R: 6000, n: 260, p: 2.4, glitter: 0.9, sheen: 1.1 } });
      const w = ctx.world;
      const zN = -5, zF = -430;
      const hf = riverGround(zN, zF, 6, { rough: 0.4 });
      land(w, { h: hf, size: 6000, seg: 180, center: [0, -800], veg: '#1e1a18', veg2: '#262220', sand: '#2a2622', rock: '#2a2622', wet: '#1a1816', beach: 0.5 });
      w.height = hf;
      bankWalls(w, [-1500, 1500], zN, zF, 6, '#3a3430');
      const domX = -190, domZ = -560;
      const town = gridCity({ x0: -1400, x1: 1400, z0: -1500, z1: -40, c: [0, -470], ang: 0.05, block: 58, street: 12, depth: 12, hMin: 13, hMax: 24, seed: 3, h: () => 6, avoid: (x, z, r) => z > zF - 25 - r || (x > domX - 30 - r && x < domX + 160 + r && Math.abs(z - domZ) < 60 + r) || (Math.abs(x + 30) < 18 + r && z > -520) });
      const B = blocks(w, town, { col: '#2e2826', lit: 0, fireWin: 0.05, roofs: true, roofCol: '#161212' });
      town.forEach((b, i) => {
        if (hh(i * 2.13) > 0.07) return;
        ctx.fires.push({ x: b.x, y: b.y + b.h, z: b.z, size: 7 + hh(i) * 9, water: 0.35 });
      });
      for (let i = 0; i < 12; i++) {
        const x = -1100 + hh(i * 4.1) * 2200, z = -700 - hh(i * 2.7) * 700;
        ctx.plumes.push({ x, y: 10, z, h: 700 + hh(i) * 500, w0: 40, w1: 300, bend: [200, -120], fire: true, alpha: 0.85, pow: 0.5 });
        ctx.fires.push({ x, y: 25, z, size: 30, water: 0.6, light: i < 3 ? 1.5e5 : false });
      }
      const K = Arch(w);
      kolnDom(K, domX, 6, domZ, 0, { col: '#3e3a36', roof: '#1a1a1c' });
      K.flush({ shadows: false });
      for (const dz of [-13, 0, 13]) archBridge(w, -30 + dz * 0.2, zF - 12, -30, zN + 4, 14, { spans: 3, width: 10, rise: 20 });
      // searchlights criss-crossing, one bomber coned, others passing
      const bmb = { id: 'lancaster', scheme: 'rafnight', path: (t) => [-900 + 70 * t, 3200, -1500 + 10 * t] };
      const others = [0, 1, 2, 3].map((k) => ({ id: k % 2 ? 'halifax' : 'lancaster', scheme: 'rafnight', path: (t) => [-1400 + k * 500 + 70 * t, 3000 + k * 150, -2200 - k * 300] }));
      fly(w, [bmb, ...others]);
      conedBomber(ctx, bmb, [[-600, -900], [200, -1200], [-300, -700]]);
      for (let i = 0; i < 8; i++) ctx.beams.push({ x: -1200 + i * 330, y: 0, z: i % 2 ? -900 : 300, az: (i % 2 ? 0.3 : -0.4) + (hh(i) - 0.5), el: 0.95 + hh(i * 3) * 0.4, sweep: 0.35, speed: 0.1 + hh(i * 5) * 0.1, phase: i * 1.3 });
      flak(w, { count: 30, night: true, lit: 0.06, box: { x0: -1800, x1: 1500, y0: 2200, y1: 3600, z0: -2500, z1: -900 }, size: 26, period: 3 });
      embers(w, { x: -100, y: 30, z: -800, r: 700, h: 300, count: 260, wind: 40 });
      for (let i = 0; i < 8; i++) waterLight(w, { x: -760 + i * 210, y: 12, z: zF - 30, col: '#ff7a30', k: 1.5, w: 1.5 });
      camKeys(w, [{ t: 0, p: [285, 7.6, 2], l: [-120, 60, -560], fov: 36 }, { t: 1, p: [262, 7.6, -1], l: [-130, 68, -560], fov: 34 }], { hand: 0.3 });
      return finish(ctx, { beamO: { amt: 0.05, len: 4200, r: 70, lamp: true, lampSize: 20 } });
    },
  });
  /* the Kaiser Wilhelm Memorial Church with its spire broken off (facing +z = its west front) */
  function kwgChurch(K, x, y, z, ry, o = {}) {
    const col = o.col || '#3e3a36', roof = o.roof || '#1c1c1e';
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    let a, b;
    [a, b] = P(0, 0);
    K.box('stone', 17, 48, 17, a, y, b, ry, col);
    K.box('stone', 13, 14, 13, a, y + 48, b, ry, col);
    // the broken top: jagged stumps of the spire
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * TAU;
      const [pa, pb] = P(Math.cos(ang) * 5, Math.sin(ang) * 5);
      K.box('stone', 2.2, 3 + hh(k * 3.7) * 9, 2.2, pa, y + 62, pb, ry + ang, col);
    }
    for (const [sx, sz] of [[-9.5, 9.5], [9.5, 9.5], [-9.5, -9.5], [9.5, -9.5]]) {
      [a, b] = P(sx, sz);
      K.box('stone', 4.5, 30, 4.5, a, y, b, ry, col);
      K.pyramid('slate', 5, 5, 9, a, y + 30, b, ry, roof);
    }
    [a, b] = P(0, -34);
    K.box('stone', 26, 24, 40, a, y, b, ry, col);
    K.gable('slate', 40, 26, 12, a, y + 24, b, ry + Math.PI / 2, roof);
    [a, b] = P(0, -40);
    K.box('stone', 44, 22, 14, a, y, b, ry, col);
    K.gable('slate', 44, 14, 10, a, y + 22, b, ry, roof);
    [a, b] = P(0, -58);
    K.cyl('stone', 11, 11, 20, a, y, b, 10, col);
    K.cone('slate', 12, 10, a, y + 20, b, 10, roof);
    for (const sx of [-15, 15]) {
      [a, b] = P(sx, -50);
      K.box('stone', 6, 32, 6, a, y, b, ry, col);
      K.pyramid('slate', 6.5, 6.5, 12, a, y + 32, b, ry, roof);
    }
  }
  AIR('1943-11#4', {
    grade: 'fire',
    gradeO: { exposure: 1.0, contrast: 1.16 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'firenight', { hemiS: '#6a3a28', hemi: 0.9, sky: { glow: 0.9, glowUp: 0.4, cloud: 0.7 }, fogD: 0.0009, fog: '#34201a' }, { fov: 40 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.3;
      land(w, { h: hf, size: 4000, seg: 120, center: [0, -500], veg: '#2e2a26', veg2: '#3a342e', sand: '#34302a', rock: '#2e2a26', beach: -10 });
      w.height = hf;
      const cz = -200;
      // the square around the church, ruined and burning blocks beyond
      const town = gridCity({ x0: -1000, x1: 1000, z0: -1300, z1: 400, c: [0, cz], block: 60, street: 16, depth: 12, hMin: 14, hMax: 22, seed: 9, ruin: 0.45, avoid: (x, z, r) => Math.hypot(x, (z - cz) * 0.8) < 150 + r || (z > cz + 40 && Math.abs(x) < 60 + r) });
      blocks(w, town, { col: '#3a322c', lit: 0, fireWin: 0.16, fireK: 0.45, roofs: true, roofCol: '#161212' });
      town.forEach((b, i) => {
        if (hh(i * 1.71) > 0.16) return;
        ctx.fires.push({ x: b.x, y: b.y + b.h * 0.7, z: b.z, size: 8 + hh(i * 3) * 12 });
      });
      // the sea of fire beyond the church
      for (let i = 0; i < 46; i++) ctx.fires.push({ x: -800 + hh(i * 5.3) * 1600, y: 4, z: cz - 170 - hh(i * 3.9) * 700, size: 12 + hh(i) * 14 });
      for (const [fx, fz] of [[-120, cz - 90], [140, cz - 120], [30, cz + 140]]) ctx.fires.push({ x: fx, y: 6, z: fz, size: 10, light: 2.2e4 });
      for (let i = 0; i < 10; i++) ctx.plumes.push({ x: -650 + i * 140 + hh(i) * 60, y: 10, z: cz - 260 - hh(i * 7) * 500, h: 900, w0: 50, w1: 380, bend: [180, -60], fire: true, alpha: 0.85, pow: 0.5 });
      const K = Arch(w);
      kwgChurch(K, 0, 0, cz, 0, { col: '#4a443e' });
      // rubble heaps in the square
      for (let i = 0; i < 26; i++) K.box('stone', 2 + hh(i) * 5, 0.6 + hh(i * 3) * 1.6, 2 + hh(i * 7) * 4, -60 + hh(i * 5) * 120, -0.3, cz + 40 + hh(i * 9) * 120, hh(i * 11) * 3, '#3a3430');
      K.flush({ shadows: false });
      const bmb = { id: 'lancaster', scheme: 'rafnight', path: (t) => [-700 + 70 * t, 3200, -1600] };
      const others = [0, 1, 2, 3, 4].map((k) => ({ id: k % 2 ? 'halifax' : 'lancaster', scheme: 'rafnight', path: (t) => [-1200 + k * 400 + 70 * t, 3000 + k * 180, -1200 - k * 400] }));
      fly(w, [bmb, ...others]);
      conedBomber(ctx, bmb, [[-500, -1000], [400, -1300], [-100, -800]]);
      for (let i = 0; i < 8; i++) ctx.beams.push({ x: -1400 + i * 400, y: 0, z: -800 - (i % 3) * 400, az: (hh(i) - 0.5) * 1.2, el: 0.9 + hh(i * 3) * 0.45, sweep: 0.4, speed: 0.1 + hh(i * 5) * 0.1, phase: i * 1.7 });
      flak(w, { count: 30, night: true, lit: 0.06, box: { x0: -1500, x1: 1500, y0: 2400, y1: 3800, z0: -2500, z1: -800 }, size: 26, period: 3 });
      embers(w, { x: 0, y: 10, z: cz - 150, r: 500, h: 260, count: 300, wind: 30 });
      ctx.smokes.push({ x: -40, y: 2, z: cz + 110, size: 26, rise: 50, life: 14, dark: 0.12, lit: 0.3, alpha: 0.3, spread: 5, wind: [3, -1] });
      firemen(ctx, [[-14, 0, cz + 160, Math.PI + 0.3, 0], [-10, 0, cz + 158, Math.PI + 0.2, 16], [12, 0, cz + 175, Math.PI - 0.2, 0]]);
      camKeys(w, [{ t: 0, p: [18, 1.7, cz + 215], l: [0, 32, cz], fov: 42 }, { t: 1, p: [14, 1.7, cz + 200], l: [0, 36, cz], fov: 40 }], { hand: 0.5 });
      return finish(ctx, { beamO: { amt: 0.05, len: 4600, r: 70, lamp: false } });
    },
  });

  /* a Japanese town house (machiya): dark timber ground floor, plastered upper floor, tiled hip roof
     with deep eaves and a pent roof over the street front; street side faces +z, rotated by ry */
  function machiya(K, x, y, z, ry, w, d, o = {}) {
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    const h1 = 3.1, h2 = o.one ? 0 : 2.7;
    const wood = o.wood || '#46382c', plaster = o.plaster || '#8a8478', tile = o.tile || '#34363a';
    K.box('wood', w, h1, d, x, y, z, ry, wood);
    let a, b;
    if (h2) {
      [a, b] = P(0, -d * 0.06);
      K.box('plaster', w * 0.98, h2, d * 0.88, a, y + h1, b, ry, plaster);
      K.gable('tile', w + 1.4, d * 0.88 + 1.8, 2.3, a, y + h1 + h2, b, ry, tile, 0.28);
    } else K.gable('tile', w + 1.4, d + 1.8, 2.4, x, y + h1, z, ry, tile, 0.28);
    // pent roof over the shop front, and the lattice (koshi) as dark slats
    const pr = new T.BoxGeometry(w + 0.4, 0.14, 1.3);
    pr.rotateX(0.38);
    pr.rotateY(ry);
    [a, b] = P(0, d / 2 + 0.5);
    pr.translate(a, y + h1 + 0.1, b);
    K.put('tile', pr, tile);
    for (let k = 0; k < Math.floor(w / 0.5); k++) {
      [a, b] = P(-w / 2 + 0.25 + k * 0.5, d / 2 + 0.05);
      K.box('wood', 0.07, h1 * 0.62, 0.07, a, y + 0.3, b, ry, '#1e1a16');
    }
  }
  /* a sheet of paper for leaflets (alpha only) */
  let PAPER = null;
  function paperTex() {
    if (PAPER && PAPER.__T === T) return PAPER;
    const c = mkCanvas(32, 32), g = c.getContext('2d');
    g.clearRect(0, 0, 32, 32);
    g.fillStyle = '#ffffff';
    g.fillRect(5, 9, 22, 14);
    PAPER = new T.CanvasTexture(c);
    PAPER.__T = T;
    return PAPER;
  }
  /* the direction of a sweeping searchlight (mirrors beams() for az/el beams) */
  function beamDirAt(b, i, t) {
    const az = (b.az || 0) + Math.sin(t * (b.speed || 0.15) + (b.phase || i * 1.7)) * (b.sweep == null ? 0.3 : b.sweep);
    const el = (b.el || 1.1) + Math.sin(t * (b.speed || 0.15) * 0.7 + (b.phase || i)) * (b.elSweep || 0.06);
    return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  }
  AIR('1945-07#5', {
    grade: 'night',
    gradeO: { exposure: 1.3, contrast: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'night', { sun: [0.4, 0.45, -0.8], key: 0.85, sky: { moon: 0.35, moonSize: 0.6, stars: 0.6, cloud: 0.3 }, hemi: 1.05, fogD: 0.0007 }, { fov: 44 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.08, z * 0.08, 2) - 0.5) * 0.12;
      land(w, { h: hf, size: 3000, seg: 100, center: [0, -600], veg: '#2e2c28', veg2: '#34322c', sand: '#3a3630', rock: '#2e2c28', beach: -10 });
      w.height = hf;
      // a street of dark wooden houses, telegraph poles and wires
      const K = Arch(w);
      for (const sd of [-1, 1]) {
        let z = 30;
        let k = 0;
        while (z > -420) {
          const wd = 6 + hh(k * 3.1 + sd) * 4;
          machiya(K, sd * 10.5, 0, z - wd / 2, sd > 0 ? -Math.PI / 2 : Math.PI / 2, wd, 10, { one: hh(k * 7.7 + sd) < 0.25, plaster: hh(k * 5 + sd) < 0.5 ? '#8a8478' : '#7a746a' });
          z -= wd + 0.4;
          k++;
        }
      }
      const town = gridCity({ x0: -700, x1: 700, z0: -900, z1: 100, c: [0, -300], block: 40, street: 8, depth: 9, hMin: 5, hMax: 8, seed: 5, pitch: 0.4, avoid: (x, z, r) => Math.abs(x) < 24 + r && z > -440 });
      blocks(w, town, { col: '#2a2622', lit: 0, roofs: true, roofCol: '#1e2024' });
      const poles = [], wires = [];
      for (let z = 20; z > -420; z -= 28) {
        K.box('wood', 0.28, 9, 0.28, 6.2, 0, z, 0, '#241e18');
        K.box('wood', 2.4, 0.16, 0.16, 6.2, 8.2, z, 0, '#241e18');
        poles.push(z);
      }
      K.flush();
      for (let i = 0; i < poles.length - 1; i++)
        for (const ox of [-1, -0.3, 0.4, 1]) {
          const z0 = poles[i], z1 = poles[i + 1];
          for (let s = 0; s < 8; s++) {
            const u0 = s / 8, u1 = (s + 1) / 8;
            wires.push(6.2 + ox, 8.3 - Math.sin(u0 * Math.PI) * 0.7, lerp(z0, z1, u0), 6.2 + ox, 8.3 - Math.sin(u1 * Math.PI) * 0.7, lerp(z0, z1, u1));
          }
        }
      const wg = new T.BufferGeometry();
      wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
      w.scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#0e0e10', transparent: true, opacity: 0.8 })));
      // searchlights, the bombers high above, and the leaflets
      const BL = [];
      for (let i = 0; i < 7; i++) BL.push({ x: -900 + i * 300, y: 0, z: -700 - (i % 3) * 500, az: (hh(i) - 0.5) * 1.2, el: 1.0 + hh(i * 3) * 0.35, sweep: 0.35, speed: 0.08 + hh(i * 5) * 0.08, phase: i * 1.9, len: 3800 });
      ctx.beams.push(...BL);
      const b29 = [0, 1, 2].map((k) => ({ id: 'b29', scheme: 'metal', path: (t) => [-1600 + k * 350 + 60 * t, 2300 + k * 120, -1100 - k * 300] }));
      fly(w, b29);
      // leaflets: fluttering down the street in the moonlight, and glittering high up in the beams
      const paper = paperTex();
      parts2(w, {
        count: 1400,
        tex: paper,
        additive: false,
        order: 15,
        fn: (i, t, out) => {
          const H = 130;
          const fall = (hh(i * 3.3) * H + t * (1.1 + hh(i * 4.4) * 0.9)) % H;
          const zz = 22 - Math.pow(hh(i * 2.2), 1.6) * 260;
          out.x = (hh(i * 1.1) - 0.5) * (30 + (22 - zz) * 0.6) - 10 + Math.sin(t * 1.3 + i) * 1.2 + t * 0.6;
          out.y = 100 - fall;
          out.z = zz + Math.cos(t * 1.1 + i * 0.7) * 1.2;
          const flip = Math.abs(Math.sin(t * (2.5 + hh(i) * 4) + i));
          const big = 1 + Math.max(0, 22 - out.z) * 0.012;
          out.w = 0.5 * big * (0.3 + flip * 0.7);
          out.h = 0.36 * big;
          const v = 0.3 + 0.5 * flip;
          out.r = v * 0.95;
          out.g = v * 0.98;
          out.b = v;
          out.a = out.y > 0.05 ? 0.95 : 0;
          out.rot = t * (0.8 + hh(i * 7)) + i;
        },
      });
      const per = 150;
      parts2(w, {
        count: BL.length * per,
        tex: paper,
        order: 16,
        fn: (i, t, out) => {
          const bi = Math.floor(i / per), b = BL[bi];
          const dd = beamDirAt(b, bi, t);
          const s = 180 + hh(i * 1.7) * 2400;
          const r = (8 + s * 0.016) * Math.sqrt(hh(i * 2.9)) * 0.8, a = hh(i * 3.7) * TAU + t * 0.1;
          // two axes across the beam
          const ux = -dd[2], uz = dd[0], ul = Math.hypot(ux, uz) || 1;
          const vx = dd[1] * uz / ul, vy = dd[2] * (ux / ul) - dd[0] * (uz / ul), vz = -dd[1] * ux / ul;
          out.x = b.x + dd[0] * s + (ux / ul) * Math.cos(a) * r + vx * Math.sin(a) * r;
          out.y = b.y + dd[1] * s + vy * Math.sin(a) * r;
          out.z = b.z + dd[2] * s + (uz / ul) * Math.cos(a) * r + vz * Math.sin(a) * r;
          const flip = Math.abs(Math.sin(t * (3 + hh(i) * 5) + i));
          const sz = 2.5 + s * 0.004;
          out.w = sz * (0.3 + flip * 0.7);
          out.h = sz * 0.7;
          const v = (0.5 + flip) * (1 - s / 3000);
          out.r = v;
          out.g = v * 0.98;
          out.b = v * 0.92;
          out.a = 1;
          out.rot = t * 2 + i;
        },
      });
      camKeys(w, [{ t: 0, p: [0.5, 1.6, 26], l: [3, 38, -200], fov: 50 }, { t: 1, p: [0.3, 1.6, 12], l: [5, 44, -200], fov: 48 }], { hand: 0.4 });
      return finish(ctx, { beamO: { amt: 0.06, len: 3800, r: 60, lamp: false } });
    },
  });
  /* a jeep (Willys MB), facing +x */
  function jeep(w, x, y, z, ry, o = {}) {
    const g = new T.Group();
    const M = new T.MeshStandardMaterial({ color: o.col || '#3e4230', roughness: 0.85 });
    const D = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.9 });
    const add = (geo, m, px, py, pz) => { const q = new T.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = true; g.add(q); return q; };
    add(new T.BoxGeometry(2.1, 0.55, 1.45), M, -0.25, 0.85, 0);
    add(new T.BoxGeometry(1.05, 0.42, 1.2), M, 1.2, 0.95, 0);
    add(new T.BoxGeometry(0.06, 0.45, 1.3), M, 0.62, 1.35, 0).rotation.z = 0.15;
    add(new T.BoxGeometry(0.5, 0.32, 1.35), M, -0.7, 1.28, 0);
    for (const [wx, wz] of [[1.05, 0.7], [1.05, -0.7], [-1.0, 0.7], [-1.0, -0.7]]) add(new T.CylinderGeometry(0.4, 0.4, 0.28, 14).rotateX(Math.PI / 2), D, wx, 0.4, wz);
    add(new T.CylinderGeometry(0.38, 0.38, 0.22, 14).rotateZ(Math.PI / 2), D, -1.4, 0.95, 0);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    w.scene.add(g);
    return g;
  }
  AIR('1944-12#5', {
    grade: 'cold',
    gradeO: { exposure: 1.0, contrast: 1.15, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'day', { sun: [0.62, 0.22, -0.55], key: 2.3, keyCol: '#ffdcbc', hemiS: '#7a94ba', hemiG: '#6a6e76', hemi: 1.05, sky: { zen: '#1a3a6a', mid: '#4a6a94', hor: '#a8b8c8', cloud: 0.05, cloudLit: '#f4f0ea', cirrus: 0.12, sunAmt: 0.55 }, fog: '#a8b6c6', fogD: 0.00016 }, { fov: 44 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.0022, z * 0.0022, 4) - 0.5) * 60 * clamp(-z / 300) + (W3.fbm(x * 0.02, z * 0.02, 2) - 0.5) * 1.2;
      land(w, { h: hf, size: 9000, seg: 200, center: [0, -2500], veg: '#dfe3e8', veg2: '#d2d8e0', sand: '#d8dce2', rock: '#8e9096', wet: '#b8bcc4', beach: -100, snowLine: -100, snow: '#e8ecf0' });
      w.height = hf;
      W3.trees(w, { kind: 'conifer', snow: true, count: 1100, seed: 13, x0: -2200, x1: 2200, z0: -2600, z1: -250, scale: 1.3, density: 0.55, cam: [0, 2, 30] });
      W3.trees(w, { kind: 'conifer', snow: true, count: 5, seed: 4, x0: -34, x1: -18, z0: -6, z1: 14, scale: 1.2, cam: [0, 2, 30] });
      W3.trees(w, { kind: 'conifer', snow: true, count: 4, seed: 6, x0: 22, x1: 40, z0: -20, z1: 0, scale: 1.3, cam: [0, 2, 30] });
      treeWall(w, [{ x0: -3000, x1: -500, z: -1500, h: 20, col: '#27302a' }, { x0: 1000, x1: 3500, z: -1900, h: 22, col: '#2c342e' }, { x0: -3500, x1: 3500, z: -2900, h: 24, col: '#3a4440', gap: 0.35 }]);
      // Bastogne on its ridge: houses and the church tower
      const K = Arch(w);
      const tx = 380, tz = -1300, ty = hf(tx, tz);
      const H = [];
      for (let i = 0; i < 70; i++) {
        const a = hh(i * 3.1) * TAU, r = Math.sqrt(hh(i * 5.7)) * 220;
        const x = tx + Math.cos(a) * r * 1.4, z = tz + Math.sin(a) * r * 0.6;
        H.push({ x, z, y: hf(x, z) - 0.5, w: 8 + hh(i) * 6, d: 7 + hh(i * 2) * 4, h: 6 + hh(i * 4) * 5, ry: hh(i * 9) * 0.6, col: hh(i * 11) < 0.5 ? '#a8a298' : '#8e887c', roofCol: '#4a4c52', ruin: hh(i * 13) < 0.15 });
      }
      townHouses(K, H, { roofMat: 'slate', pitch: 0.55 });
      church(K, tx - 40, ty, tz + 10, { s: 0.8, col: '#8a847a', roof: '#3e4248', len: 40, w: 16, hn: 15, th: 32, tw: 9 });
      K.flush();
      jeep(w, 6, hf(6, 12), 12, 0.6);
      if (W3.peopleReady && W3.peopleReady()) {
        crowdOnLand(ctx, [{ army: 'us', pose: 'lookup', t: 0.4, pal: { tunic: '#4a4636', trousers: '#3e3a2e' } }], [[4.6, hf(4.6, 13.6), 13.6, -2.4]]);
        crowdOnLand(ctx, [{ army: 'us', pose: 'stand', t: 0.2 }, { army: 'us', pose: 'lookup', t: 0.5 }], [[9, hf(9, 10), 10, -2.1], [10.2, hf(10.2, 13), 13, -2.6]]);
      }
      // the drop: C-47s and coloured supply chutes
      const W = [{ z: -330, y: 190, x0: -700, v: 55 }, { z: -640, y: 250, x0: -1250, v: 55 }, { z: -1050, y: 300, x0: -600, v: 55 }];
      const waves = W.map((q, k) => formation((t) => [q.x0 + q.v * t, q.y + hf(0, q.z), q.z], [[0, 0, 0], [-45, 5, 50], [-45, -5, -50]], { id: 'c47', scheme: 'usaaf', weave: 0.4, bankK: 0.2 }));
      const cols = ['#b83a30', '#d8b440', '#3a5a9a', '#d87a2e', '#4a7a44', '#e8e4d8', '#b83a30', '#d8b440'];
      const chutes = [].concat(
        sticks(waves[0], { n: 8, t0: 4, stagger: 0.5, dt: 0.5, fall: 4.5, drift: [2, 0.5], size: 4.5, cols, cargo: true }),
        sticks(waves[1], { n: 8, t0: 13, stagger: 0.5, dt: 0.5, fall: 4.5, drift: [2, 0.5], size: 4.5, cols, cargo: true }),
        sticks(waves[2], { n: 8, t0: 2, stagger: 0.5, dt: 0.5, fall: 4.5, drift: [2, 0.5], size: 4.5, cols, cargo: true })
      );
      chutes.forEach((c) => (c.cargo = true));
      parachutes(w, chutes, { col: '#d8b440' });
      // P-47s diving on a German column on the far road
      const P = [0, 1, 2].map((k) => {
        const t1 = d * (0.3 + k * 0.22);
        const gx = -1500 + k * 250, gz = -2200 - k * 100, gy = hf(gx, gz);
        ctx.booms.push({ t: t1 + 0.4, x: gx, y: gy, z: gz, size: 40, smoke: 1 });
        ctx.plumes.push({ x: gx, y: gy, z: gz, h: 420, w0: 20, w1: 150, bend: [120, 40], fire: true, alpha: 0.9, k: (t) => sstep(t1 + 0.4, t1 + 1.5, t), grow: (t) => sstep(t1 + 0.4, t1 + 8, t) });
        return { id: 'p47', scheme: 'usaaf', path: keyPath([[t1 - 6, gx + 1400, gy + 1600, gz + 900], [t1 - 2, gx + 500, gy + 600, gz + 300], [t1, gx + 60, gy + 90, gz + 30], [t1 + 3, gx - 700, gy + 600, gz - 300]]) };
      });
      fly(w, [].concat(...waves, P));
      camKeys(w, [{ t: 0, p: [-2, hf(-2, 26) + 2.2, 26], l: [40, 95, -600], fov: 44 }, { t: 1, p: [0, hf(0, 22) + 2.2, 22], l: [90, 110, -600], fov: 42 }], { hand: 0.4 });
      return finish(ctx, { plumeCol: { dark: '#141210', lit: '#5a5650', amb: '#3a4048' } });
    },
  });

  AIR('1944-11#2', {
    grade: 'cold',
    gradeO: { exposure: 1.02, contrast: 1.16, sat: 0.5 },
    dip: [0.45],
    make(C) {
      const d = C.dur, tc = d * 0.45;
      const ctx = airCtx(C, 'dawn', { sun: [0.55, 0.035, -0.85], key: 1.7, keyCol: '#ffc4a4', hemiS: '#7a8cb0', hemiG: '#4a5060', hemi: 1.2, sky: { zen: '#1a2c4c', mid: '#5a6488', hor: '#c89c86', sunAmt: 0.45, disc: 0, cloud: 0.18, cloudLit: '#e8b8a0', cloudDark: '#4a4a5a' }, fog: '#8a90a8', fogD: 0.00007, deep: '#0c1620', sss: '#1a2a30', glitter: 0.5, sheen: 0.8 }, { sea: true, fov: 38, near: 2, ocean: { amp: 0.04, len: 0.3, rip: 0.3, foam: 0, R: 20000, n: 280, p: 2.6, center: [0, -4000] } });
      const w = ctx.world;
      const FW = fjord(w, { w: 1700, height: 950, rise: 1300, snowLine: 40, z1: -16000, z0: 3000, end: true, seed: 7, rock: '#4a4c52', rock2: '#34363c', snow: '#dde2ea', veg: '#2a3028', vegAmt: 0.2, haze: 0.00005 });

      // high country beyond the fjord walls, so the view from altitude is mountains to the horizon
      const mh = (x, z) => {
        const ax = Math.abs(x);
        if (ax < 1400 && z > -15000) return -60;
        const r = 1 - Math.abs(2 * W3.fbm(x * 0.00016 + 3, z * 0.00016, 5) - 1);
        return (300 + 1400 * Math.pow(r, 1.6) + (W3.fbm(x * 0.0015, z * 0.0015, 3) - 0.5) * 200) * sstep(1400, 3200, ax + (z < -15000 ? 8000 : 0)) - 60;
      };
      const ML = land(w, { h: mh, size: 60000, seg: 260, center: [0, 8000], snowLine: 40, snow: '#dde2ea', rock: '#4a4c54', veg: '#2c3230', veg2: '#34383a', sand: '#5a5c62', beach: -100 });
      // seen from the shore through a long lens, the far wall of the fjord in fine detail: ridges,
      // gullies and strata, birch scrub dark along the foot, snow on the heights, the haze of distance
      const HR = W3.mountains(w, { seed: 8, height: 150, rise: 900, freq: 0.0019, snowLine: 70, rock: '#62646a', rock2: '#34363c', snow: '#e4e8ee', veg: '#262a28', vegAmt: 0.6, vegLine: 85, haze: '#8a90a8', hazeDensity: 0.00015, hazeMax: 0.72, z0: -850, z1: -3400, x0: -6200, x1: -800, segX: 480, segZ: 150 });
      HR.rotation.y = -Math.PI / 2;
      const HF = W3.mountains(w, { seed: 12, height: 760, rise: 2600, freq: 0.00085, snowLine: 240, rock: '#6a6c74', rock2: '#3a3c44', snow: '#e8eaf0', veg: '#2a2e2e', vegAmt: 0.4, vegLine: 190, haze: '#8a90a8', hazeDensity: 0.00016, hazeMax: 0.78, z0: -3300, z1: -11000, x0: -7600, x1: -300, segX: 520, segZ: 200, peaks: [{ x: -4600, z: -7600, h: 380, r: 1600, pow: 1.4 }, { x: -1500, z: -8800, h: 260, r: 1400, pow: 1.5 }] });
      HF.rotation.y = -Math.PI / 2;
      const kp = w.keyL ? w.keyL.position.clone() : null;
      w.on((t) => {
        if (ML) ML.visible = t < tc;
        FW[0].visible = false;
        FW[1].visible = t >= tc;
        HR.visible = HF.visible = t >= tc;
        // on the shore the low sun comes over our shoulder and lays its pink light along the far wall
        if (kp) {
          if (t >= tc) w.keyL.position.set(-820, 70, 260);
          else w.keyL.position.copy(kp);
        }
      });
      const zS = -3500, xS = 250;
      const tHit = tc + 1.5;
      const [tir] = ships(ctx, [{ type: 'bismarck', x: xS, z: zS, hd: 0.25, speed: 0, wake: false, sink: { t0: tHit + 0.4, dur: d * 0.62, roll: 2.5, depth: 6, ease: 'lin' } }]);
      [[0, -170, 90], [1, 130, -150], [2, -70, -230], [3, 280, 70]].forEach(([k, dx, dz]) => ctx.cols.push({ t: tc + 0.5 + k * 0.75, x: xS + dx, z: zS + dz, size: 44, h: 270, life: 11, rise: 1.8 }));
      ctx.booms.push({ t: tHit, at: onShip(tir, 20, 12, 0), size: 80, smoke: 1, flash: 0.8 });
      fireOn(ctx, tir, -0.18, 10, 0, 10, tHit, { rise: 320, spread: 6 });
      const V = 75, H0 = 4300;
      const base = (t) => [0, 0, 12000 - V * t];
      const L = formation((t) => [-80, H0, 12000 - V * t - 260], [[0, 0, 0], [-60, -10, 70], [-60, 10, -70], [-140, -20, 20], [-200, 5, 110], [-220, -15, -100], [-300, 20, 40]], { id: 'lancaster', scheme: 'raf', weave: 0.6 });
      fly(w, L);
      aaFire(ctx, tir, (k) => [xS + (k - 2) * 300, 3000 + k * 150, zS + 2500 + k * 300], { n: 5, rate: 6, cols: ['#ffc070', '#ff8050'] });
      // the bombers seen from the shore, high over the fjord
      fly(w, [0, 1, 2].map((k) => ({ id: 'lancaster', scheme: 'raf', path: (t) => [xS - 400 + k * 260, 3900 + k * 60, zS + 3800 - V * (t - tc) - k * 200] })));
      const CB = [-1250, 14, zS + 900];
      w.camFn = (t, c) => {
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * 0.4, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * 0.4;
        if (t < tc) {
          const b = base(t);
          c.position.set(70 + sx2 * 3, H0 - 25 + sy2 * 3, b[2] + 60);
          c.lookAt(-140, H0 - 120, b[2] - 4000);
          c.fov = 36;
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(CB[0] + u * 30 + sx2, CB[1] + sy2, CB[2] - u * 20);
          c.lookAt(xS + 20, 115, zS);
          c.fov = 12;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx);
    },
  });
  /* a refinery: tank farms in rows, clusters of cracking towers on pipe racks, stacks and halls;
     tall things keep out of the flight lanes; returns the tanks [x, z, r] */
  function refinery(K0, x0, x1, z0, z1, o = {}) {
    const Yb = o.y || 0;
    const K = { box: (m, w, h, d, x, y, z, ry, c) => K0.box(m, w, h, d, x, y + Yb, z, ry, c), cyl: (m, a, b, h, x, y, z, s, c) => K0.cyl(m, a, b, h, x, y + Yb, z, s, c), cone: (m, r, h, x, y, z, s, c) => K0.cone(m, r, h, x, y + Yb, z, s, c) };
    const R = W3.rng(o.seed || 3);
    const Y = o.y || 0;
    const lanes = o.lanes || [];
    const free = (x, r) => lanes.every((l) => Math.abs(x - l) > r + 20);
    const tanks = [];
    // tank farms
    for (let f = 0; f < 5; f++) {
      const fx = x0 + R() * (x1 - x0 - 120), fz = z0 + R() * (z1 - z0 - 100);
      const r = 8 + R() * 5;
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          if (R() < 0.15) continue;
          const x = fx + i * (2 * r + 8), z = fz + j * (2 * r + 8);
          K.cyl('lead', r, r, 9 + R() * 3, x, 0, z, 28, R() < 0.5 ? '#8e8e88' : '#7a7a74');
          K.box('stone', 2 * r + 6, 1.2, 2 * r + 6, x, 0, z, 0, '#5a5650');
          tanks.push([x, z, r]);
        }
    }
    // cracking units: towers on a pipe rack
    for (let u = 0; u < 7; u++) {
      const ux = x0 + R() * (x1 - x0), uz = z0 + R() * (z1 - z0);
      if (!free(ux, 30)) continue;
      K.box('lead', 60, 1.0, 5, ux, 7, uz, 0, '#3a3a38');
      for (let k = 0; k < 5; k++) {
        const r = 1.3 + R() * 1.3, h = 24 + R() * 20, x = ux - 26 + k * 13, z = uz + (k % 2 ? 6 : -6);
        K.cyl('lead', r, r, h, x, 0, z, 12, '#6a6864');
        for (let y = 8; y < h; y += 8) K.cyl('lead', r + 0.8, r + 0.8, 0.3, x, y, z, 12, '#3a3a38');
        K.cone('lead', r, 2, x, h, z, 12, '#5a5854');
      }
      K.box('brick', 22, 9, 14, ux, 0, uz + 18, 0, '#6a5448');
    }
    // stacks, halls and pipe runs
    for (let i = 0; i < 14; i++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
      if (i < 5) {
        if (free(x, 4)) K.cyl('brick', 1.5, 2.3, 55, x, 0, z, 12, '#5a4a40');
      } else if (i < 10) K.box('brick', 26 + R() * 20, 9 + R() * 5, 16 + R() * 10, x, 0, z, R() * 0.2, '#6e5a4c');
      else K.box('lead', 120 + R() * 80, 1.0, 1.4, x, 5, z, R() < 0.5 ? 0 : Math.PI / 2, '#3a3a38');
    }
    return tanks;
  }
  AIR('1943-08#2', {
    grade: 'day',
    gradeO: { exposure: 1.0, contrast: 1.18, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = groundCtx(C, 'day', { sun: [0.35, 0.72, -0.45], key: 2.8, keyCol: '#fff0d8', sky: { zen: '#3e5a78', mid: '#7a8ca0', hor: '#b8b4a8', cloud: 0.2, cloudLit: '#eceae4', cirrus: 0.2, sunAmt: 0.8 }, fog: '#b0a898', fogD: 0.00055, hemi: 1.1, hemiG: '#5a5040' }, { fov: 44 });
      const w = ctx.world;
      const hf = (x, z) => 6 + (W3.fbm(x * 0.002, z * 0.002, 3) - 0.5) * 8 + (W3.fbm(x * 0.03, z * 0.03, 2) - 0.5) * 0.6;
      land(w, { h: hf, size: 9000, seg: 160, center: [0, -1500], veg: '#a09462', veg2: '#7a8048', rock: '#8a8060', sand: '#9a9068', beach: -30 });
      w.height = hf;
      for (const z0 of [300, -200, -1500, -2100]) W3.trees(w, { kind: 'broadleaf', count: 60, seed: 11 + z0, x0: -1500, x1: 1500, z0: z0 - 5, z1: z0 + 5, scale: 1.2, density: 0.6, cam: [0, 50, 600] });
      const lanes = [-150, -65, 20, 110, 195];
      const K = Arch(w);
      const tanks = refinery(K, -650, 650, -1300, -560, { seed: 5, lanes, y: 6 });
      K.flush();
      tanks.filter((q, i) => i % 4 === 1).slice(0, 8).forEach(([x, z, r], i) => {
        ctx.fires.push({ x, y: 17, z, size: r * 1.8, light: i < 2 ? 5e4 : false });
        ctx.plumes.push({ x, y: 16, z, h: 900 + i * 60, w0: r * 2.6, w1: 460, bend: [260, 140], fire: true, alpha: 0.95, pow: 0.5 });
      });
      for (let i = 0; i < 6; i++) ctx.booms.push({ t: 1 + i * (d / 6), x: -400 + hh(i * 3.3) * 800, y: 6, z: -700 - hh(i * 5.1) * 450, size: 40, smoke: 0.9 });
      // the Liberators, line abreast at fifty feet; one burning and turning away
      const V = 88, tF = d * 0.45;
      const B = lanes.map((x, k) => ({ id: 'b24', scheme: 'usaaf', path: (t) => [x + Math.sin(t * 0.5 + k) * 4, 58 + k % 2 * 8 + Math.sin(t * 0.7 + k) * 2, 700 - V * t - (k % 2) * 60] }));
      B[0].path = keyPath([[-2, lanes[0], 60, 700 + 2 * V], [tF, lanes[0], 62, 700 - V * tF], [tF + 3, lanes[0] - 120, 90, 700 - V * (tF + 3) + 40], [tF + 7, lanes[0] - 600, 140, 700 - V * (tF + 7) + 300]]);
      B[0].trail = [{ kind: 'smoke', engines: [0], len: 6, w0: 3, w1: 30 }, { kind: 'fire', engines: [0], len: 1.4, w0: 2, w1: 8, fireSize: 3.2 }];
      fly(w, B);
      for (let k = 0; k < 6; k++) ctx.trs.push({ from: [-600 + k * 240, 4, -900 - (k % 2) * 200], to: [lanes[k % 5], 60, 200 - k * 150], speed: 600, rate: 9, color: k % 2 ? '#ffd070' : '#ff8050', burst: [1, 0.8], phase: k * 0.5, len: 22, width: 1.5 });
      const ref = B[2];
      camKeys(w, [{ t: 0, p: [0, 0, 0], l: [0, 0, 0], fov: 44 }, { t: 1, p: [0, 0, 0], l: [0, 0, 0], fov: 42 }], { hand: 0.9, follow: (t) => { const p = ref.path(t); return [p[0] + 16, p[1] + 9, p[2] + 62]; }, look: (t) => { const p = ref.path(t); return [p[0] - 10, p[1] - 6, p[2] - 420]; } });
      return finish(ctx, { plumeCol: { dark: '#0a0908', lit: '#3a3632', amb: '#26282a' } });
    },
  });

  /* ---------------------------------------------------------------- Anatolian towns */
  /* a rubble mound of mud brick or stone: a low base heaped with broken chunks, a jagged wall stub,
     fallen beams; o.snow dusts it white */
  function ruinHeap(K, x, y, z, r, o = {}) {
    const R = W3.rng(((x * 13.7 + z * 7.3) | 0) + 11);
    const mat = o.mat || 'mud', col = o.col || '#7a6a54';
    const cA = new T.Color(col), cB = new T.Color(o.snow ? '#dfe3e9' : col).lerp(new T.Color('#000000'), o.snow ? 0 : 0.25);
    const g = new T.SphereGeometry(1, 10, 5, 0, TAU, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.7 + W3.fbm(p.getX(i) * 2 + x, p.getZ(i) * 2 + z, 2) * 0.6;
      p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * r * (o.hk || 0.26) * k, p.getZ(i) * r * 0.8 * k);
    }
    g.computeVertexNormals();
    g.rotateY(R() * TAU);
    g.translate(x, y - 0.25, z);
    K.put(mat, g, o.snow ? '#d8dce2' : col);
    const n = o.n || 26;
    for (let k = 0; k < n; k++) {
      const s = 0.25 + Math.pow(R(), 2) * 1.3;
      const b = new T.BoxGeometry(s * (1 + R() * 1.5), s * (0.4 + R() * 0.5), s * (0.6 + R()));
      b.rotateX((R() - 0.5) * 1.2);
      b.rotateY(R() * 3);
      b.rotateZ((R() - 0.5) * 1.2);
      const a = R() * TAU, rr = Math.sqrt(R()) * r * 0.95;
      const hy = r * (o.hk || 0.26) * (1 - (rr / r) * (rr / r)) * 0.9;
      b.translate(x + Math.cos(a) * rr, y + hy, z + Math.sin(a) * rr * 0.8);
      const c = cA.clone().lerp(cB, o.snow ? (R() < 0.55 ? 0.85 : 0.1) : R() * 0.6).multiplyScalar(0.8 + R() * 0.35);
      K.put(mat, b, '#' + c.getHexString());
    }
    if (o.wall !== false && R() < 0.85) {
      const ww = r * (0.7 + R() * 0.9), hh2 = 1.4 + R() * (o.wallH || 2.6);
      const wg = new T.BoxGeometry(ww, hh2, 0.5, 6, 3, 1);
      const q = wg.attributes.position;
      for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setY(i, q.getY(i) - R() * hh2 * 0.6);
      wg.computeVertexNormals();
      wg.translate(0, hh2 / 2, 0);
      wg.rotateY(o.ry == null ? R() * 3 : o.ry);
      wg.translate(x + (R() - 0.5) * r * 0.6, y, z - r * 0.35);
      K.put(mat, wg, o.wallCol || col);
    }
    for (let k = 0; k < (o.beams == null ? 4 : o.beams); k++) {
      const b = new T.BoxGeometry(2.5 + R() * 3.5, 0.18, 0.18);
      b.rotateZ((R() - 0.3) * 0.9);
      b.rotateY(R() * 3);
      b.translate(x + (R() - 0.5) * r, y + r * 0.2 + R() * 0.7, z + (R() - 0.5) * r * 0.8);
      K.put('wood', b, '#3a2e24');
    }
  }
  /* a standing Anatolian house: 'mud' (flat earth roof), 'timber' (timber frame and plaster under a
     hipped tile roof, sometimes a jettied upper floor), 'stone'; o.damaged cracks it and tilts the roof */
  function anaHouse(K, x, y, z, ry, o = {}) {
    const w = o.w || 9, d = o.d || 8, st = o.style || 'mud';
    const h = o.h || (st === 'timber' ? 3.2 : 3.4);
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    const wallC = o.col || (st === 'mud' ? '#a88e6c' : st === 'timber' ? '#cac0ac' : '#a09684');
    const wm = st === 'mud' ? 'mud' : st === 'stone' ? 'stone' : 'plaster';
    K.box(wm, w, h, d, x, y, z, ry, wallC);
    let top = y + h;
    if (st === 'timber' && o.floors !== 1) {
      const [a, b] = P(0, 0.35);
      K.box('plaster', w + 0.6, 2.8, d + 0.7, a, top, b, ry, o.col2 || '#d4cab6');
      for (let k = -2; k <= 2; k++) {
        const [pa, pb] = P((k / 2.3) * (w / 2), d / 2 + 0.72);
        K.box('wood', 0.16, 2.8, 0.1, pa, top, pb, ry, '#3e3024');
      }
      top += 2.8;
    }
    if (st === 'mud') {
      K.box('mud', w + 0.3, 0.5, d + 0.3, x, top, z, ry, o.roofCol || '#86745a');
      for (let k = 0; k < 5; k++) {
        const [a, b] = P(-w / 2 + 1 + k * ((w - 2) / 4), d / 2 + 0.3);
        K.box('wood', 0.18, 0.18, 0.6, a, top - 0.3, b, ry, '#3a2e22');
      }
      if (o.snow) K.box('plaster', w + 0.2, 0.3, d + 0.2, x, top + 0.5, z, ry, '#e8ecf0');
    } else {
      K.gable('tile', w + 1.3, d + 1.4, st === 'timber' ? 2.6 : 2.2, x, top, z, ry, o.snow ? '#dfe3e8' : o.roofCol || '#8a4a36', 0.4);
    }
    // windows and door on the front (+z) side
    const nWin = Math.max(1, Math.floor(w / 3));
    for (let k = 0; k < nWin; k++) {
      const [a, b] = P(-w / 2 + (k + 0.5) * (w / nWin), d / 2 + 0.03);
      K.box('wood', 0.9, 1.1, 0.1, a, y + 1.3, b, ry, '#1e1a16');
      if (top > y + h + 1) K.box('wood', 0.9, 1.2, 0.1, a, y + h + 1.1, b + 0.0, ry, '#1e1a16');
    }
    const [da, db] = P(w * 0.3, d / 2 + 0.04);
    K.box('wood', 1.1, 2.0, 0.1, da, y, db, ry, '#2a2018');
    if (o.chimney) {
      const [ca, cb] = P(w * 0.25, -d * 0.2);
      K.box(wm, 0.8, 1.6, 0.8, ca, top + 0.8, cb, ry, wallC);
      return [ca, top + 2.6, cb];
    }
    return null;
  }
  /* a small-town mosque: stone prayer hall with a hipped roof (or a low dome), a porch, one minaret */
  function townMosque(K, x, y, z, ry, o = {}) {
    const col = o.col || '#b4a894';
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    K.box('stone', 15, 7.5, 13, x, y, z, ry, col);
    if (o.dome) {
      K.cyl('stone', 5.6, 6, 1.6, x, y + 7.5, z, 16, col);
      K.dome('lead', 5.7, x, y + 9.1, z, 0.85, '#5a646c', 16);
    } else K.gable('tile', 16, 14, 3.4, x, y + 7.5, z, ry, o.snow ? '#dde2e8' : '#7a4636', 0.45);
    const [pa, pb] = P(0, 8.5);
    K.box('wood', 15, 0.3, 4, pa, y + 4.2, pb, ry, '#4a3a2c');
    for (let k = -3; k <= 3; k++) {
      const [qa, qb] = P(k * 2.3, 10.2);
      K.box('wood', 0.25, 4.2, 0.25, qa, y, qb, ry, '#4a3a2c');
    }
    const [ma, mb] = P(8.6, 5.5);
    minaret(K, ma, y, mb, o.mh || 26, { r: 1.05, col: o.mcol || '#d4ccbc', balc: [0.72], cap: 0.2, capCol: '#5a646c' });
  }
  /* a steam locomotive with a few carriages along +x (for relief trains); returns the chimney point */
  function train(w, K, x, y, z, ry, o = {}) {
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    let a, b;
    [a, b] = P(0, 0);
    const bg = new T.CylinderGeometry(1.3, 1.3, 8, 16).rotateZ(Math.PI / 2).rotateY(ry).translate(a, y + 2.6, b);
    K.put('lead', bg, '#1e1e1e');
    [a, b] = P(-5.2, 0);
    K.box('lead', 3, 3.6, 3, a, y + 1, b, ry, '#1a1a1a');
    [a, b] = P(3.2, 0);
    K.cyl('lead', 0.45, 0.55, 1.4, a, y + 3.8, b, 10, '#161616');
    const chim = [a, y + 5.3, b];
    for (let i = 0; i < (o.cars || 5); i++) {
      [a, b] = P(-10.5 - i * 13.5, 0);
      K.box('wood', 12.5, 3.2, 2.9, a, y + 1, b, ry, i % 2 ? '#4a3a30' : '#3e3228');
      K.gable('lead', 12.6, 3, 0.5, a, y + 4.2, b, ry, o.snow ? '#d8dce2' : '#2a2a2a');
    }
    return chim;
  }
  const TRV = (pose, pal, hat) => ({ army: 'civ', pose, t: 0.35, pal: Object.assign({ tunic: '#5a5840', trousers: '#54523c', boots: '#16130e', skin: '#b08a6c', hair: '#1e1812' }, pal || {}), hat: hat === undefined ? 'cap' : hat, hatCol: '#4a4a38' });
  const TRC = (pose, w, k) => ({ army: 'civ', pose, t: 0.35, pal: { tunic: ['#3a3430', '#4a3e34', '#2e2c2a', '#5a4a3a'][k % 4], trousers: '#2a2622', boots: '#161412', skin: '#b08a6c', hair: '#1e1812', dress: !!w }, hat: w ? 'headscarf' : k % 2 ? 'flatcap' : undefined, hatCol: w ? ['#6a5a4a', '#4a4a5a', '#7a3a30'][k % 3] : '#2a2622' });
  /* an Anatolian town after an earthquake; o: look, style, snow, night, dust, train, mtn, mosque */
  function quakeTown(C, o) {
    const d = C.dur;
    const ctx = cityCtx(C, o.look, o.lookO, { fov: o.fov || 42 });
    const w = ctx.world;
    const hf = (x, z) => (W3.fbm(x * 0.004, z * 0.004, 3) - 0.5) * 6 * clamp(-z / 150) + (W3.fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.4 + (o.slope ? Math.max(0, -z - 250) * o.slope : 0);
    land(w, { h: hf, size: 6000, seg: 170, center: [0, -1500], veg: o.snow ? '#d8dce2' : o.veg || '#7a7050', veg2: o.snow ? '#cdd2da' : o.veg2 || '#8a7c5a', sand: o.snow ? '#d4d8de' : '#8a7c62', rock: o.snow ? '#9a9ca2' : '#7a6e5a', beach: -40, snowLine: o.snow ? -100 : undefined, snow: '#e2e6ec' });
    w.height = hf;
    if (o.mtn) range(w, Object.assign({ z0: -2600, z1: -9000, x0: -9000, x1: 9000, height: 1300, rise: 1800, snowLine: o.snow ? 200 : 900, seed: 7, rock: '#6a645a', rock2: '#4a463e', veg: '#3a3a2c', vegAmt: 0.4, hazeDensity: 0.00012, haze: o.lookO && o.lookO.fog ? o.lookO.fog : '#8a8e94', snow: '#e4e8ee' }, o.mtn));
    const K = Arch(w);
    const R = W3.rng(o.seed || 5);
    const chims = [];
    // the street: ruins close by, damaged houses further off
    for (let i = 0; i < (o.n || 60); i++) {
      const side = i % 2 ? 1 : -1;
      const zz = 10 - Math.floor(i / 2) * (9 + R() * 4);
      const xx = side * (9 + R() * 6) + (R() - 0.5) * 3;
      if (zz < -380) break;
      const y = hf(xx, zz);
      const ruin = R() < (o.ruin == null ? 0.65 : o.ruin) * (zz > -120 ? 1 : 0.7);
      if (ruin) ruinHeap(K, xx, y, zz, 3.5 + R() * 2.5, { mat: o.style === 'mud' ? 'mud' : 'stone', col: o.style === 'mud' ? '#7e6c54' : '#8a7e6e', wallCol: o.style === 'timber' ? '#b0a694' : undefined, ry: side > 0 ? Math.PI / 2 : -Math.PI / 2, snow: o.snow });
      else {
        const c = anaHouse(K, xx, y, zz, side > 0 ? -Math.PI / 2 : Math.PI / 2, { w: 7 + R() * 5, d: 7 + R() * 3, style: o.style, snow: o.snow, chimney: R() < 0.6 });
        if (c) chims.push(c);
      }
    }
    // the rest of the town beyond
    for (let i = 0; i < 90; i++) {
      const xx = -380 + R() * 760, zz = -120 - R() * 420;
      if (Math.abs(xx) < 30) continue;
      const y = hf(xx, zz);
      if (R() < (o.ruin == null ? 0.5 : o.ruin * 0.7)) ruinHeap(K, xx, y, zz, 4 + R() * 3, { mat: o.style === 'mud' ? 'mud' : 'stone', col: o.style === 'mud' ? '#7e6c54' : '#8a7e6e', n: 8, beams: 1, snow: o.snow });
      else anaHouse(K, xx, y, zz, R() * 3, { w: 7 + R() * 5, d: 7 + R() * 3, style: o.style, snow: o.snow });
    }
    const mq = o.mosque || [-40, -150];
    townMosque(K, mq[0], hf(mq[0], mq[1]), mq[1], 0.4, { snow: o.snow, dome: o.dome, mh: o.mh || 28 });
    let chimTrain = null;
    if (o.train) chimTrain = train(w, K, o.train[0], hf(o.train[0], o.train[1]), o.train[1], o.train[2] || 0.1, { snow: o.snow, cars: 6 });
    K.flush();
    if (o.trees) W3.trees(w, Object.assign({ kind: o.snow ? 'conifer' : 'broadleaf', snow: !!o.snow, count: 160, seed: 9, x0: -600, x1: 600, z0: -700, z1: -60, scale: 1.2, density: 0.6, cam: [0, 2, 30], avoid: (x, z) => Math.abs(x) < 40 }, o.trees));
    // people digging in the rubble and carrying the injured; some with lanterns at night
    if (W3.peopleReady && W3.peopleReady()) {
      const V = [TRV('reach'), TRV('kneel'), TRC('reach', 0, 1), TRC('carry', 0, 2), TRC('stand', 1, 3), TRC('mourn', 1, 0), TRV('carry'), TRC('kneel', 0, 3), TRV('stand')];
      const pts = [];
      for (let i = 0; i < 30; i++) {
        const side = i % 2 ? 1 : -1;
        const zz = -2 - i * 4.2 - R() * 3, xx = side * (2.5 + R() * 5.5);
        pts.push([xx, hf(xx, zz), zz, side > 0 ? -Math.PI / 2 + (R() - 0.5) * 1.4 : Math.PI / 2 + (R() - 0.5) * 1.4]);
      }
      crowdOnLand(ctx, V, pts);
      if (o.night) {
        const lamps = [];
        for (let i = 0; i < 7; i++) {
          const x0 = (i % 2 ? 1 : -1) * (3 + R() * 6), z0 = -20 - i * 16, sp = 0.4 + R() * 0.5;
          const at = (t) => { const zz = z0 + Math.sin(t * 0.1 + i) * 6 + t * sp * (i % 3 === 0 ? 1 : 0); return [x0 + Math.sin(t * 0.3 + i) * 1.5, hf(x0, zz) + 1.1, zz]; };
          lamps.push(at);
          lantern(ctx, at, { power: 60, glow: 0.8, light: i < 2 });
        }
        crowdOnLand(ctx, [TRC('torch', 0, 1), TRV('torch')], lamps.map((f, i) => { const p = f(d * 0.5); return [p[0] - 0.35, p[1] - 1.1, p[2], (i % 2 ? 1 : -1) * 0.8]; }));
      }
    }
    for (const c of chims.slice(0, o.chimSmoke || 0)) ctx.smokes.push({ x: c[0], y: c[1], z: c[2], size: 1.6, rise: 26, life: 9, dark: 0.35, lit: 0, alpha: 0.5, spread: 0.6, wind: [1.2, -0.3] });
    if (chimTrain) {
      ctx.smokes.push({ x: chimTrain[0], y: chimTrain[1], z: chimTrain[2], size: 3, rise: 30, life: 10, dark: o.night ? 0.2 : 0.6, lit: 0, alpha: 0.7, spread: 1, wind: [2, -0.5], steam: 1 });
      if (o.night) lightsAt(w, [{ x: o.train[0] + 5, y: hf(o.train[0], o.train[1]) + 2.4, z: o.train[1] }], { col: '#ffd8a0', size: 10 });
    }
    if (o.snowfall) snow(w, { count: 2600, box: 60, size: 0.08, bright: o.night ? 0.45 : 0.8, wind: 1.2 });
    if (o.dust) haze(w, { count: 40, x0: -400, x1: 400, z0: -500, z1: -20, y: 0, size: 60, lift: 0.3, alpha: o.dust, col: o.dustCol || '#b8a488', wind: 0.6 });
    camKeys(w, o.cam || [{ t: 0, p: [0.5, hf(0.5, 30) + 1.7, 30], l: [-6, 9, -200], fov: o.fov || 42 }, { t: 1, p: [0.8, hf(0.8, 18) + 1.7, 18], l: [-4, 10, -200], fov: (o.fov || 42) - 2 }], { hand: 0.45 });
    return finish(ctx);
  }
  CITY('1939-12#6', {
    grade: 'night',
    gradeO: { exposure: 1.3, contrast: 1.1 },
    make(C) {
      return quakeTown(C, { look: 'snownight', lookO: { sun: [0.55, 0.4, 0.7], key: 0.85, hemi: 1.05, fogD: 0.0016, fog: '#2e3a4e', sky: { moon: 0, cloud: 0.8, stars: 0.1, cloudLit: '#56647a' } }, style: 'mud', snow: true, night: true, snowfall: true, train: [180, -330, 0.25], mtn: { height: 1100 }, mosque: [-34, -110], ruin: 0.75, seed: 3, cam: [{ t: 0, p: [0.5, 3.2, 34], l: [-6, 6, -200], fov: 42 }, { t: 1, p: [0.8, 3.0, 22], l: [-4, 7, -200], fov: 40 }] });
    },
  });
  CITY('1940-01#4', {
    grade: 'cold',
    gradeO: { exposure: 1.02, contrast: 1.14, sat: 0.45 },
    make(C) {
      return quakeTown(C, { look: 'snowday', lookO: { sun: [0.5, 0.5, 0.6], key: 1.4, fogD: 0.0012, sky: { cloud: 0.92 } }, style: 'mud', snow: true, snowfall: true, train: [160, -300, 0.2], mtn: { height: 1200 }, mosque: [38, -130], ruin: 0.7, seed: 8, chimSmoke: 3, cam: [{ t: 0, p: [0.5, 3.0, 34], l: [4, 6, -200], fov: 42 }, { t: 1, p: [0.8, 2.8, 22], l: [6, 7, -200], fov: 40 }] });
    },
  });
  CITY('1943-06#6', {
    grade: 'dawn',
    gradeO: { exposure: 1.02, contrast: 1.1, sat: 0.55 },
    make(C) {
      return quakeTown(C, { look: 'dawn', lookO: { sun: [-0.75, 0.16, -0.4], key: 2.2, hemi: 1.25, fog: '#a8927c', fogD: 0.0014, sky: { hor: '#d4a47e', cloud: 0.25 } }, style: 'timber', dust: 0.3, dustCol: '#c8b090', mosque: [-36, -120], ruin: 0.6, seed: 12, trees: { count: 220 }, veg: '#6a7044', veg2: '#7a7a4a', cam: [{ t: 0, p: [0.5, 3.0, 34], l: [-6, 7, -200], fov: 42 }, { t: 1, p: [0.8, 2.8, 22], l: [-4, 8, -200], fov: 40 }] });
    },
  });
  CITY('1944-02#5', {
    grade: 'cold',
    gradeO: { exposure: 1.04, contrast: 1.12, sat: 0.5 },
    make(C) {
      return quakeTown(C, { look: 'snowday', lookO: { sun: [0.75, 0.2, -0.3], key: 1.8, keyCol: '#ffd8c0', hemi: 1.3, fogD: 0.001, sky: { cloud: 0.55, hor: '#c8b8b0' } }, style: 'timber', snow: true, mosque: [34, -115], ruin: 0.6, seed: 21, chimSmoke: 5, mtn: { height: 1400, snowLine: 150 }, trees: { count: 260, x0: -900, x1: 900, z0: -900, z1: -200 }, slope: 0.06, cam: [{ t: 0, p: [0.5, 3.0, 34], l: [4, 7, -200], fov: 42 }, { t: 1, p: [0.8, 2.8, 22], l: [6, 8, -200], fov: 40 }] });
    },
  });

  /* ---------------------------------------------------------------- European streets */
  /* a row of town buildings along a street front: from (x0, z) to (x1, z) facing +z (rotated by ry
     about (0,0)); rusticated ground floor, window rows, cornice, mansard or gable roof; o.lit is the
     share of lit windows (unlit ones are dark glass), o.burn the share of windows glowing with fire */
  function facadeRow(K, x0, x1, z, o = {}) {
    const R = W3.rng(o.seed || 7);
    const ry = o.ry || 0, ca = Math.cos(ry), sa = Math.sin(ry);
    const P = (lx, lz) => [ca * lx + sa * lz, -sa * lx + ca * lz];
    const y0 = o.y || 0, hf = o.h || (() => y0);
    let x = x0;
    const out = [];
    while (x < x1) {
      const bw = (o.bw || 18) * (0.7 + R() * 0.6);
      const fl = (o.floors || 5) - (R() < 0.3 ? 1 : 0), fh = o.fh || 3.6, H = fl * fh + 1.2;
      const d = o.depth || 14;
      const col = (o.cols || ['#8a8274', '#7e766a', '#948a7a', '#6e685e'])[Math.floor(R() * (o.cols || [0, 0, 0, 0]).length)];
      const cx = x + bw / 2;
      const yb = hf(...P(cx, z - d / 2));
      let [a, b] = P(cx, z - d / 2);
      const ruin = o.ruin && R() < o.ruin;
      const Hh = ruin ? H * (0.35 + R() * 0.4) : H;
      K.box(o.mat || 'stone', bw - 0.2, Hh, d, a, yb, b, ry, col);
      if (!ruin) {
        [a, b] = P(cx, z + 0.25);
        K.box(o.mat || 'stone', bw - 0.1, fh * 0.95, 0.6, a, yb, b, ry, o.baseCol || col);
        [a, b] = P(cx, z + 0.2);
        K.box(o.mat || 'stone', bw, 0.6, 1.0, a, yb + H - 0.6, b, ry, o.corniceCol || col);
        [a, b] = P(cx, z - d / 2);
        if (o.roof !== false) K.gable(o.roofMat || 'slate', bw - 0.2, d + 0.6, o.roofH || 4.5, a, yb + H, b, ry, o.roofCol || '#3a3c3e', o.hip == null ? 0.15 : o.hip);
      }
      const nw = Math.max(2, Math.floor(bw / (o.ws || 3.4)));
      for (let f = 1; f < fl; f++)
        for (let k = 0; k < nw; k++) {
          const wy = yb + f * fh + fh * 0.28;
          if (wy + 1.8 > yb + Hh) continue;
          const wx = x + (k + 0.5) * (bw / nw);
          [a, b] = P(wx, z + 0.06);
          const rr = R();
          const c = rr < (o.burn || 0) ? '#ff7a2a' : rr < (o.burn || 0) + (o.lit || 0) ? (o.litCol || '#e0a860') : o.glass || '#15161a';
          K.box(rr < (o.burn || 0) + (o.lit || 0) ? 'win' : 'stone', 1.25, 1.9, 0.12, a, wy, b, ry, c);
        }
      // shop fronts / doors at street level
      for (let k = 0; k < Math.max(1, Math.floor(bw / 7)); k++) {
        [a, b] = P(x + (k + 0.5) * (bw / Math.max(1, Math.floor(bw / 7))), z + 0.58);
        K.box('wood', 2.2, 2.8, 0.1, a, yb, b, ry, o.shopCol || '#1c1a18');
      }
      out.push({ x: cx, z, w: bw, h: Hh });
      x += bw;
    }
    return out;
  }
  /* a 1930s saloon car facing +x */
  function car30(w, x, y, z, ry, o = {}) {
    const g = new T.Group();
    const M = new T.MeshStandardMaterial({ color: o.col || '#141618', roughness: 0.35, metalness: 0.5 });
    const D = new T.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.9 });
    const G = new T.MeshStandardMaterial({ color: '#2a3036', roughness: 0.1, metalness: 0.6 });
    const add = (geo, m, px, py, pz) => { const q = new T.Mesh(geo, m); q.position.set(px, py, pz); g.add(q); return q; };
    add(new T.BoxGeometry(4.6, 0.7, 1.7), M, 0, 0.75, 0);
    add(new T.BoxGeometry(2.3, 0.75, 1.55), G, -0.5, 1.45, 0);
    add(new T.BoxGeometry(2.2, 0.12, 1.5), M, -0.5, 1.86, 0);
    add(new T.BoxGeometry(1.5, 0.5, 1.2), M, 1.55, 1.2, 0);
    for (const [wx, wz] of [[1.5, 0.82], [1.5, -0.82], [-1.5, 0.82], [-1.5, -0.82]]) add(new T.CylinderGeometry(0.38, 0.38, 0.24, 14).rotateX(Math.PI / 2), D, wx, 0.38, wz);
    for (const [wx, wz] of [[1.45, 0.9], [1.45, -0.9], [-1.45, 0.9], [-1.45, -0.9]]) add(new T.BoxGeometry(1.1, 0.12, 0.35), M, wx, 0.82, wz);
    const hl = [];
    for (const lz of [0.55, -0.55]) hl.push(add(new T.SphereGeometry(0.13, 8, 6), new T.MeshBasicMaterial({ color: o.lights ? '#ffe0b0' : '#3a3a34' }), 2.32, 1.0, lz));
    g.position.set(x, y, z);
    g.rotation.y = ry;
    w.scene.add(g);
    return g;
  }
  /* Ankara's Assembly building (1924): a two-storey stone block with a hipped roof and a porch */
  function assembly(K, x, y, z, ry, o = {}) {
    const col = o.col || '#b09a86';
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    K.box('stone', 46, 11, 18, x, y, z, ry, col);
    K.box('stone', 47, 1.0, 19, x, y, z, ry, '#8e7a68');
    K.box('stone', 47, 0.6, 19, x, y + 10.6, z, ry, '#9a8674');
    K.gable('tile', 47, 19, 4.5, x, y + 11.2, z, ry, '#8a4a36', 0.45);
    let a, b;
    [a, b] = P(0, 10.5);
    K.box('stone', 14, 9, 3, a, y + 1, b, ry, col);
    K.gable('tile', 14.4, 3.4, 2, a, y + 10, b, ry, '#8a4a36', 0.2);
    for (let k = 0; k < 4; k++) {
      [a, b] = P(-5.2 + k * 3.47, 12.3);
      K.cyl('stone', 0.4, 0.45, 8, a, y + 1, b, 10, '#c0ae9c');
    }
    [a, b] = P(0, 13.2);
    K.box('stone', 10, 1, 3, a, y, b, ry, '#8e7a68');
    for (let f = 0; f < 2; f++)
      for (let k = 0; k < 12; k++) {
        const lx = -21 + k * 3.8;
        if (Math.abs(lx) < 7.5) continue;
        [a, b] = P(lx, 9.06);
        K.box('stone', 1.4, 2.4, 0.12, a, y + 2.2 + f * 4.6, b, ry, '#2a2420');
        K.cyl('stone', 0.7, 0.7, 0.12, a, y + 4.6 + f * 4.6, b, 10, '#2a2420');
      }
  }
  CITY('1940-04#6', {
    grade: 'dawn',
    gradeO: { exposure: 1.08, contrast: 1.14, sat: 0.62 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'day', { sun: [0.72, 0.4, 0.42], key: 2.9, keyCol: '#ffe2c4', hemi: 1.15, sky: { zen: '#35557a', mid: '#6e88a2', hor: '#b8b8b0', cloud: 0.3, cloudLit: '#f0e4d4', cirrus: 0.3, sunAmt: 0.5 }, fog: '#b4b0a8', fogD: 0.0006 }, { fov: 30, shadows: true, extent: 75, tx: 22, tz: -52, map: 2048 });
      const w = ctx.world;
      // the citadel hill behind, the steppe rolling away; the town flat about the Assembly
      const hf = (x, z) => {
        const hill = 95 * Math.exp(-(Math.pow((x + 120) / 260, 2) + Math.pow((z + 700) / 200, 2)));
        const steppe = (W3.fbm(x * 0.0012, z * 0.0012, 4) - 0.4) * 90 * clamp((-z - 400) / 900);
        return (hill + Math.max(0, steppe)) * clamp((Math.hypot(x - 18, z + 60) - 120) / 200) + (W3.fbm(x * 0.03, z * 0.03, 2) - 0.5) * 0.3;
      };
      land(w, { h: hf, size: 9000, seg: 220, center: [0, -2500], veg: '#8a8058', veg2: '#9a8a62', rock: '#8a7a68', sand: '#a09070', beach: -30 });
      w.height = hf;
      const S3 = NF.STREET3D;
      const M = S3 && S3.materials ? S3.materials({}) : null;
      if (M && S3.envFor) M.glass.envMap = S3.envFor(W3.renderer(), 'day');
      // the Assembly, seen three-quarters from across Çankırı Street
      const ry = 0.1;
      const E = [26, -45];
      const BX = E[0] - Math.sin(ry) * 15, BZ = E[1] - Math.cos(ry) * 15, BY = hf(BX, BZ) + 0.05;
      const grp = new T.Group();
      const A = assembly24({ scene: grp }, M, 0, 0, 0);
      grp.position.set(BX, BY, BZ);
      grp.rotation.y = ry;
      w.scene.add(grp);
      const L2W = (lx, lz) => [BX + lx * Math.cos(ry) + lz * Math.sin(ry), BZ - lx * Math.sin(ry) + lz * Math.cos(ry)];
      const K = Arch(w);
      // forecourt paving, the street, kerbs
      {
        const [fx, fzz] = L2W(0, 27);
        K.box('stone', 84, 0.14, 26, fx, BY - 0.1, fzz, ry, '#a8a296');
        const [rx, rz] = L2W(0, 47);
        K.box('plaster', 400, 0.1, 14, rx, BY - 0.12, rz, ry, '#7a766e');
        for (const s of [-1, 1]) {
          const [kx, kz] = L2W(0, 47 + s * 7.1);
          K.box('stone', 400, 0.2, 0.3, kx, BY - 0.1, kz, ry, '#8a867c');
        }
      }
      // the citadel: rock, walls and towers on the crest, old houses climbing its slopes
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU, x = -120 + Math.cos(a) * 120, z = -700 + Math.sin(a) * 80;
        const y = hf(x, z);
        K.box('stone', 34, 14, 4, x, y - 2, z, -a + Math.PI / 2, '#a08e7c');
        if (i % 2 === 0) K.box('stone', 9, 19, 9, x, y - 2, z, -a, '#94826e');
      }
      for (let i = 0; i < 230; i++) {
        const a = hh(i * 3.3) * TAU, r = 50 + hh(i * 5.1) * 210;
        const x = -120 + Math.cos(a) * r * 1.3, z = -700 + Math.sin(a) * r * 0.9;
        if (z > -470) continue;
        anaHouse(K, x, hf(x, z), z, hh(i) * 3, { style: 'timber', w: 6 + hh(i * 7) * 4, d: 6 + hh(i * 9) * 3, floors: hh(i * 11) < 0.5 ? 1 : 2 });
      }
      K.flush();
      // young street trees, still bare in April, and the lamp posts
      W3.trees(w, { kind: 'broadleaf', bare: true, count: 9, seed: 12, x0: -70, x1: -12, z0: -80, z1: -40, scale: 0.75, density: 1, cam: [0, 2, 0] });
      W3.trees(w, { kind: 'broadleaf', bare: true, count: 5, seed: 13, x0: 62, x1: 90, z0: -70, z1: -45, scale: 0.75, density: 1, cam: [0, 2, 0] });
      const KL = Arch(w);
      for (let i = 0; i < 6; i++) {
        const [lx, lz] = L2W(-64 + i * 22, 39.4);
        KL.cyl('lead', 0.08, 0.12, 5.2, lx, hf(lx, lz), lz, 8, '#262624');
        KL.box('lead', 0.36, 0.55, 0.36, lx, hf(lx, lz) + 5.2, lz, ry, '#2e2e2a');
      }
      KL.flush();
      // Ulus beyond: rendered blocks of the new capital between us and the citadel
      if (M && S3.building) {
        const ub = [];
        let ux = -200;
        for (let i = 0; i < 9; i++) {
          const bw = 14 + hh(i * 5) * 10;
          const b = S3.building(M, { w: bw, floors: 2 + Math.floor(hh(i * 7) * 3), style: ['plaster', 'mansard', 'plaster', 'ottoman'][i % 4], seed: 60 + i * 3, tint: ['#d8ccb4', '#c8bca4', '#e0d4bc', '#d0c0a8'][i % 4], roofTint: '#8a4a3a', depth: 12 });
          b.position.set(ux, hf(ux, -330), -330 - hh(i * 3) * 30);
          b.rotation.y = 0.05;
          ub.push(b);
          ux += bw + 2 + hh(i * 11) * 6;
        }
        const ug = new T.Group();
        for (const b of ub) ug.add(b);
        bakeGroup(w, ug);
        glassOf(w, M, ub);
      }
      // the flag over the entrance
      if (S3 && S3.flagMesh) {
        const fl = S3.flagMesh('tr', 3.2, 2.1);
        const [fx, fzz] = L2W(A.flag[0], A.flag[2]);
        fl.position.set(fx, BY + A.flag[1] - 1.1, fzz);
        fl.rotation.y = ry + 1.2;
        w.scene.add(fl);
        w.on((t) => fl.userData.wave(t, 1.2));
      }
      // cars drawn up at the kerb
      if (S3 && S3.car)
        for (const [lx, col] of [[16, '#1c1e20']]) {
          const c = S3.car({ color: col });
          const [cx, cz] = L2W(lx, 24);
          c.position.set(cx, BY, cz);
          c.rotation.y = ry + (lx < 0 ? 0 : Math.PI);
          w.scene.add(c);
        }
      // deputies: some going up the steps, a knot talking at the foot, two crossing towards us
      if (W3.peopleReady && W3.peopleReady()) {
        const dep = (k, pose) => ({ army: 'civ', pose: pose || 'walk', t: 0.3 + k * 0.1, pal: { tunic: ['#1e1e22', '#2a2826', '#26282e', '#34302c', '#3a3a3c'][k % 5], trousers: ['#1e1e22', '#2a2826', '#26282e'][k % 3], boots: '#0e0e0e', skin: ['#b08a6c', '#a07a5c', '#c09a7c'][k % 3], hair: '#1a1410' }, hat: k % 4 === 3 ? undefined : 'fedora', hatCol: ['#1a1a1c', '#2e2a26', '#3a3632', '#4a4640'][k % 4], period: 1.05 });
        const V = [0, 1, 2, 3, 4].map((k) => dep(k));
        const PZ = A.pz, NSD = A.steps[3], P = A.steps[4];
        const up = [];
        for (let i = 0; i < 5; i++) {
          const lx0 = -4.5 + i * 2.2 + hh(i) * 0.8, lz0 = PZ + NSD + 5 + hh(i * 3) * 4 + i * 1.3;
          const sp = 0.85 + hh(i * 7) * 0.2;
          up.push({ x: 0, z: 0, v: i, phase: hh(i * 9), fn: (t, out) => {
            const lz = lz0 - sp * t;
            const [x, z] = L2W(lx0, lz);
            out.x = x;
            out.z = z;
            out.y = BY + P * clamp((PZ + NSD - lz) / NSD);
            out.heading = ry + Math.PI;
            out.hide = lz < PZ - 1.2;
          } });
        }
        for (let i = 0; i < 2; i++) {
          const lx0 = -30 + i * 1.3, lz0 = 33 + i * 0.9;
          up.push({ x: 0, z: 0, v: 3 + i, phase: hh(i * 13), fn: (t, out) => {
            const [x, z] = L2W(lx0 + 1.05 * t, lz0 - 0.25 * t);
            out.x = x;
            out.z = z;
            out.y = BY;
            out.heading = ry + Math.PI / 2 + 0.24;
          } });
        }
        walkers(ctx, V, up);
        const S = [0, 1, 2, 3].map((k) => dep(k + 1, k % 2 ? 'stand' : 'gesture'));
        const knot = [];
        const [gx, gz] = L2W(8.5, PZ + NSD + 3.2);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          knot.push([gx + Math.cos(a) * 0.9, BY, gz + Math.sin(a) * 0.9, Math.atan2(-Math.cos(a), -Math.sin(a))]);
        }
        const [hx, hz] = L2W(-9, PZ + NSD + 2.4);
        knot.push([hx, BY, hz, ry + 0.6], [hx + 0.9, BY, hz - 0.4, ry - 2.4]);
        crowdOnLand(ctx, S, knot);
      }
      camKeys(w, [{ t: 0, p: [0, hf(0, 0) + 1.65, 0], l: [15, hf(15, -60) + 7.5, -60], fov: 30 }, { t: 1, p: [1.2, hf(1.2, -1.5) + 1.65, -1.5], l: [16, hf(16, -60) + 7.3, -60], fov: 29 }], { hand: 0.35 });
      return finish(ctx);
    },
  });
  CITY('1944-05#6', {
    grade: 'night',
    gradeO: { exposure: 1.3, contrast: 1.1 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'night', { sun: [-0.3, 0.35, -1], key: 0.55, hemi: 1.0, sky: { moon: 0.15, moonSize: 0.6, cloud: 0.55, stars: 0.2, hor: '#56647a', mid: '#2a3648' }, fog: '#3a4658', fogD: 0.00045 }, { water: true, fov: 40, ocean: { amp: 0.12, len: 0.4, rip: 0.8, glitter: 0.4, sheen: 0.8, center: [0, -1400], R: 6000 } });
      const w = ctx.world;
      // Pera's hill falls to the Golden Horn; the old city's skyline across the water
      const hf = (x, z) => {
        if (z > -60) return 38 + (W3.fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.3;
        if (z > -300) return 38 - (-60 - z) * 0.16 - 1;
        if (z > -820) return -4;
        return 16 + Math.min(40, (-820 - z) * 0.1) + (W3.fbm(x * 0.004, z * 0.004, 3) - 0.5) * 12;
      };
      land(w, { h: hf, size: 8000, seg: 220, center: [0, -1500], veg: '#2a2a2c', veg2: '#303032', sand: '#2e2e30', rock: '#2a2a2c', wet: '#1a1a1c', beach: 0.5 });
      w.height = hf;
      const K = Arch(w);
      // the hotel and its neighbours along the street on the right
      facadeRow(K, -40, 40, -6.5, { ry: -Math.PI / 2, y: 38, floors: 5, cols: ['#8a8070', '#7a7466', '#968a78'], lit: 0.18, litCol: '#e8b070', seed: 4 });
      facadeRow(K, -40, 40, -6.5, { ry: Math.PI / 2, y: 38, floors: 4, cols: ['#6e685e', '#7a7266'], lit: 0.1, litCol: '#d8a060', seed: 9 });
      // the old city: domes, minarets, houses on the hills
      hagiaSophia(K, 330, hf(330, -1150), -1150, { s: 1.0, col: '#8a7462' });
      mosque(K, 90, hf(90, -1080), -1080, { s: 0.95, court: false, six: true, minarets: [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5], [3, 1.5], [-3, 1.5]], col: '#9a9282' });
      mosque(K, -330, hf(-330, -1020), -1020, { s: 1.0, court: false, col: '#968e7e' });
      K.flush();
      const town = gridCity({ x0: -1600, x1: 1600, z0: -1900, z1: -860, c: [0, 0], block: 38, street: 7, depth: 9, hMin: 7, hMax: 12, seed: 5, pitch: 0.45, h: (x, z) => hf(x, z), avoid: (x, z, r) => Math.hypot(x - 330, z + 1150) < 80 + r || Math.hypot(x - 90, z + 1080) < 80 + r || Math.hypot(x + 330, z + 1020) < 70 + r });
      blocks(w, town, { col: '#4a4640', lit: 0.12, win: '#e0a860', roofs: true, roofCol: '#3a2e2a' });
      // ferries and boats on the water, their lights in the mist
      const boats = [];
      for (let i = 0; i < 9; i++) boats.push({ x: -900 + i * 230 + hh(i) * 80, y: 3 + hh(i * 3) * 2, z: -380 - hh(i * 5) * 380, s: 5 + hh(i * 7) * 4, k: 0.8 });
      lightsAt(w, boats, { col: '#f0c890', size: 6 });
      for (const b of boats.slice(0, 5)) waterLight(w, { x: b.x, y: b.y, z: b.z, col: '#f0c890', k: 1, w: 1 });
      haze(w, { count: 40, x0: -1500, x1: 1500, z0: -1000, z1: -300, y: 0, size: 140, lift: 0.2, alpha: 0.14, col: '#5a6474', wind: 1 });
      // the car, the hotel door, the man with his suitcase
      car30(w, 3.4, 38, -37, Math.PI / 2 + 0.08, { lights: true });
      lightsAt(w, [{ x: 5.4, y: 41.5, z: -34, s: 1.4 }, { x: 5.4, y: 41.5, z: -24, s: 1.4 }], { col: '#f0c080', k: 0.7 });
      pointLight(w, { x: 4.6, y: 41, z: -30, col: '#f0b070', power: 60, water: false });
      if (W3.peopleReady && W3.peopleReady()) {
        crowdOnLand(ctx, [{ army: 'civ', pose: 'suitcase', t: 0.3, pal: { tunic: '#2a2a2e', trousers: '#222226', boots: '#0e0e0e', skin: '#b08a6c', hair: '#1a1410' }, hat: 'fedora', hatCol: '#1e1e20' }], [[1.3, 38, -33.5, 2.5]]);
        crowdOnLand(ctx, [{ army: 'civ', pose: 'stand', t: 0.3, pal: { tunic: '#3a3228', trousers: '#2a2622', boots: '#0e0e0e', skin: '#b08a6c', hair: '#1a1410' }, hat: 'peaked', hatCol: '#1e1e20' }], [[4.9, 38, -40.5, -2.3]]);
      }
      camKeys(w, [{ t: 0, p: [-2.6, 39.7, -20], l: [20, 30, -1000], fov: 40 }, { t: 1, p: [-2.4, 39.7, -23], l: [20, 31, -1000], fov: 38 }], { hand: 0.35 });
      return finish(ctx);
    },
  });
  CITY('1940-05#3', {
    grade: 'cold',
    gradeO: { exposure: 1.0, contrast: 1.16, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'overcast', { sun: [0.4, 0.55, -0.5], key: 1.6, hemi: 1.3, sky: { cloud: 0.8, zen: '#4a5058', mid: '#6e6e70', hor: '#968a80' }, fog: '#7e7872', fogD: 0.0014 }, { fov: 42 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.2;
      land(w, { h: hf, size: 3000, seg: 100, center: [0, -600], veg: '#4a4440', veg2: '#524a44', sand: '#4e4640', rock: '#4a4440', beach: -10 });
      w.height = hf;
      const K = Arch(w);
      // a street of brick houses with stepped and bell gables, some fallen in
      const L = [];
      for (const sd of [-1, 1]) {
        let z = 30;
        let k = 0;
        while (z > -260) {
          const bw = 7 + hh(k * 3.1 + sd) * 4;
          const ruin = hh(k * 7.7 + sd * 3) < 0.35;
          if (ruin) ruinHeap(K, sd * 13, 0, z - bw / 2, 4.5, { mat: 'brick', col: '#6a4a3e', wallCol: '#5e4034', n: 30, wallH: 5 });
          else L.push({ x: sd * 13, z: z - bw / 2, w: bw, h: 9 + hh(k * 5 + sd) * 5, d: 12, col: ['#6a4a3e', '#5e4438', '#7a5646', '#4e3a32'][k % 4] });
          z -= bw + 0.3;
          k++;
        }
      }
      for (const b of L) {
        const sd = Math.sign(b.x);
        K.box('brick', 12, b.h, b.w, b.x, 0, b.z, 0, b.col);
        const steps = 4;
        for (let s = 0; s < steps; s++) K.box('brick', 0.8, b.w * 0.18, b.w * (1 - s / steps), b.x - sd * 5.6, b.h + s * b.w * 0.18, b.z, 0, b.col);
        K.gable('tile', b.w, 12, b.w * 0.7, b.x, b.h, b.z, Math.PI / 2, '#3a2a24');
        for (let f = 0; f < 3; f++) for (let q = 0; q < 2; q++) K.box('stone', 0.12, 1.8, 1.1, b.x - sd * 6.05, 1.2 + f * 3.1, b.z - b.w / 4 + q * (b.w / 2), 0, hh(b.z * 3 + f + q) < 0.2 ? '#ff6a24' : '#141416');
      }
      // the Laurenskerk tower over the roofs
      church(K, 40, 0, -420, { s: 1.1, col: '#6a6258', roof: '#2e3032', len: 70, w: 26, hn: 26, th: 62, tw: 14, spire: false });
      K.flush();
      const town = gridCity({ x0: -900, x1: 900, z0: -1200, z1: 200, c: [0, -300], block: 50, street: 12, depth: 12, hMin: 9, hMax: 15, seed: 4, ruin: 0.35, avoid: (x, z, r) => (Math.abs(x) < 26 + r && z > -300) || Math.hypot(x - 40, z + 440) < 60 + r });
      blocks(w, town, { col: '#5a4038', fireWin: 0.1, fireK: 0.6, roofs: true, roofCol: '#2e2622' });
      town.forEach((b, i) => { if (hh(i * 1.9) < 0.12) ctx.fires.push({ x: b.x, y: b.h, z: b.z, size: 5 + hh(i) * 6 }); });
      for (const [x, z, s] of [[-13, -40, 5], [13, -95, 6], [-13, -160, 7]]) ctx.fires.push({ x, y: 6, z, size: s, light: 9000 });
      ctx.plumes.push({ x: 120, y: 0, z: -700, h: 1600, w0: 120, w1: 800, bend: [500, -200], fire: true, alpha: 0.95, pow: 0.45 });
      ctx.plumes.push({ x: -260, y: 0, z: -560, h: 1100, w0: 80, w1: 500, bend: [400, -150], fire: true, alpha: 0.9, pow: 0.5 });
      ctx.smokes.push({ x: 0, y: 1, z: -120, size: 18, rise: 40, life: 14, dark: 0.35, lit: 0, alpha: 0.35, spread: 3, wind: [2, -1] });
      if (W3.peopleReady && W3.peopleReady()) {
        const V = [TRC('walk', 0, 0), TRC('walk', 1, 1), TRC('carry', 0, 2), TRC('walk', 1, 3), TRC('walk', 0, 1)];
        walkers(ctx, V, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: -4 + (i % 4) * 2.5 + hh(i) * 1.5, z: -30 - i * 7, heading: Math.PI + (hh(i * 3) - 0.5) * 0.4, speed: 0.7 + hh(i * 5) * 0.4, v: i % 5 })));
      }
      camKeys(w, [{ t: 0, p: [1, 1.7, 28], l: [4, 16, -300], fov: 42 }, { t: 1, p: [1, 1.7, 20], l: [6, 18, -300], fov: 40 }], { hand: 0.5 });
      return finish(ctx, { plumeCol: { dark: '#0e0c0b', lit: '#4a4440', amb: '#2c2a28' } });
    },
  });
  CITY('1940-08#4', {
    grade: 'night',
    gradeO: { exposure: 1.25, contrast: 1.14, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'night', { sun: [0.3, 0.75, 0.3], key: 0.35, keyCol: '#8a9ab8', hemiS: '#56688a', hemiG: '#24262c', hemi: 1.7, sky: { moon: 0, cloud: 0.88, cloudLit: '#56627a', cloudDark: '#1a1e28', stars: 0, zen: '#0e121c', mid: '#1c2432', hor: '#2c3444' }, fog: '#1e2430', fogD: 0.0017 }, { fov: 44 });
      const w = ctx.world;
      land(w, { h: () => -0.05, size: 3000, seg: 20, center: [0, -600], veg: '#2a2a2c', veg2: '#2c2c2e', sand: '#2a2a2c', rock: '#2a2a2c', beach: -10 });
      const S3 = NF.STREET3D;
      if (S3 && S3.street && S3.materials) {
        const M = S3.materials({});
        // a Wilhelmine street of five-storey blocks: cornices, mansards, shops shuttered, blacked-out
        streetAt(w, M, { city: 'berlin', width: 17, walk: 4.5, z0: 30, z1: -420, seed: 23, lit: 0.015, night: true, lamps: true, lampsOn: false, tram: 'double', shopRate: 0.35 }, 0, 0, 0);
        // the far end of the street closed by a big stone block
        const far = S3.building(M, { w: 34, floors: 5, style: 'baroque', seed: 5, tint: '#a8a294', roofTint: '#3a3a3c', depth: 14 });
        far.position.set(-17, 0, -452);
        w.scene.add(far);
      }
      // the sky over the city: searchlights on the low cloud, flak bursting soundlessly
      cloudDeck(w, { y: 1200, cover: 0.72, scale: 0.0011, lit: '#56627a', dark: '#161a22', sun: [0.3, 0.75, 0.3], soft: 0.35, glow: '#9aaac8', glowK: 0.1 });
      for (let i = 0; i < 9; i++) ctx.beams.push({ x: -700 + i * 170, y: 0, z: -420 - (i % 3) * 260, az: (hh(i) - 0.5) * 1.1, el: 1.0 + hh(i * 3) * 0.35, sweep: 0.3, speed: 0.12 + hh(i * 5) * 0.1, phase: i * 1.9, len: 1400 });
      flak(w, { count: 26, night: true, lit: 0.07, box: { x0: -700, x1: 700, y0: 700, y1: 1150, z0: -1300, z1: -300 }, size: 20, period: 3.2 });
      // Berliners out in the street, staring up
      if (W3.peopleReady && W3.peopleReady()) {
        const V = (S3 && S3.civVariants ? S3.civVariants(7, 8, { pose: 'lookup', still: true, women: 0.45, t: 0.3 }) : []).concat(S3 && S3.civVariants ? S3.civVariants(9, 2, { pose: 'point', still: true, women: 0.2, t: 0.4 }) : []);
        const pts = [];
        for (let i = 0; i < 60; i++) {
          const near = i < 14;
          const x = near ? (i % 2 ? 1 : -1) * (2.2 + hh(i) * 5.5) : (hh(i) - 0.5) * 22;
          const z = near ? 6 - hh(i * 3) * 10 : -4 - Math.pow(hh(i * 3), 0.9) * 40;
          pts.push([x, Math.abs(x) > 8.5 ? 0.16 : 0, z, Math.PI + (hh(i * 5) - 0.5) * 1.4]);
        }
        if (V.length) crowdOnLand(ctx, V, pts);
      }
      // the searchlights' glow off the cloud: a cold wash on the upper facades
      pointLight(w, { x: 0, y: 160, z: -120, col: '#8a9ac0', power: 2.4e4, water: false });
      pointLight(w, { x: 0, y: 30, z: 20, col: '#6a7a9a', power: 500, water: false });
      camKeys(w, [{ t: 0, p: [0.8, 1.55, 14], l: [-1, 16, -120], fov: 46 }, { t: 1, p: [0.5, 1.55, 10], l: [-2, 20, -120], fov: 44 }], { hand: 0.5 });
      return finish(ctx, { beamO: { amt: 0.07, len: 1400, r: 20, lamp: false } });
    },
  });

  /* pages of a burning library drifting through smoke: paper that glows at its edges and fades */
  function burningPages(w, o) {
    parts2(w, {
      count: o.count || 260,
      tex: paperTex(),
      order: 15,
      additive: false,
      fn: (i, t, out) => {
        const life = 7 + hh(i * 3.1) * 6;
        const ph = ((t + hh(i * 7.3) * life) % life) / life;
        const r = hh(i * 2.9) * o.r;
        const a = hh(i * 5.1) * TAU;
        out.x = o.x + Math.cos(a) * r + ph * (o.wind || 30) + Math.sin(t * 1.4 + i) * 1.5;
        out.y = o.y + Math.sin(ph * Math.PI) * (o.h || 60) * (0.5 + hh(i) * 0.5) + (1 - ph) * 4;
        out.z = o.z + Math.sin(a) * r * 0.6 + Math.cos(t * 1.1 + i) * 1.5;
        const flip = Math.abs(Math.sin(t * (2 + hh(i) * 4) + i));
        const s = (o.size || 0.5) * (0.6 + hh(i * 9) * 0.8);
        out.w = s * (0.3 + 0.7 * flip);
        out.h = s * 0.72;
        const burn = clamp((ph - 0.3) * 2);
        const v = (0.55 + 0.35 * flip) * (1 - burn * 0.7);
        out.r = v + burn * 0.9;
        out.g = v * 0.95 + burn * 0.35;
        out.b = v * 0.85;
        out.a = 1 - sstep(0.85, 1, ph);
        out.rot = t * (1 + hh(i * 11)) + i;
      },
    });
  }
  CITY('1941-04#0', {
    grade: 'dawn',
    gradeO: { exposure: 1.0, contrast: 1.16, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'dawn', { sun: [-0.8, 0.16, -0.45], key: 2.2, keyCol: '#ffc49a', hemi: 1.1, hemiS: '#8a8494', sky: { hor: '#c89274', mid: '#6a5a66', zen: '#28324a', cloud: 0.35, cloudLit: '#e0a888', sunAmt: 0.6, disc: 0 }, fog: '#8a7470', fogD: 0.0016 }, { fov: 42 });
      const w = ctx.world;
      land(w, { h: () => 0, size: 5000, seg: 16, center: [0, -900], veg: '#4a463c', veg2: '#4e483e', sand: '#57503f', rock: '#4a463c', beach: -10 });
      w.height = () => 0;
      const RH = 13, CX = 2, CZ = 34;
      // ---- the Kalemegdan rampart under our feet: the wall walk and its parapet of worn blocks; the
      // curtain wall running off to the left to a square tower with merlons
      const K = Arch(w), KP = Arch(w);
      const SC = '#948a76', SC2 = '#80786a';
      K.box('stone', 70, RH, 24, CX - 10, 0, CZ + 10.7, 0, SC2);
      const tones = ['#a8aaa8', '#9c9e9c', '#b0aea6', '#94989a', '#a4a29a', '#8c8e8c'];
      for (let i = 0; i < 30; i++) {
        const x = CX - 22 + i * 1.46 + (hh(i * 2.1) - 0.5) * 0.04;
        const hgt = 1.0 + (hh(i * 3.1) - 0.5) * 0.07;
        KP.box('stone', 1.42, hgt, 1.05, x, RH, CZ - 1.85, (hh(i * 7) - 0.5) * 0.015, tones[(i * 5) % 6]);
        const cg = new T.BoxGeometry(1.4, 0.18, 1.3);
        cg.rotateZ((hh(i * 17) - 0.5) * 0.03);
        cg.rotateX((hh(i * 19) - 0.5) * 0.03);
        cg.rotateY((hh(i * 5) - 0.5) * 0.03);
        cg.translate(x + 0.01, RH + hgt + 0.09 + (hh(i * 23) - 0.5) * 0.03, CZ - 1.88);
        KP.put('stone', cg, tones[(i * 7 + 2) % 6]);
      }
      KP.flush({ mat: { stone: rockMat({ rep: 0.7, bump: 3.5 }) } });
      const tx = CX - 58, tz = CZ - 96;
      const ax = CX - 14, az = CZ - 1.5;
      const cl = Math.hypot(tx - ax, tz - az), cr = Math.atan2(-(tz - az), tx - ax);
      K.box('stone', cl, RH, 7, (ax + tx) / 2, 0, (az + tz) / 2, cr, SC2);
      const cux = (tx - ax) / cl, cuz = (tz - az) / cl, cnx = -cuz, cnz = cux;
      for (let s = 2; s < cl - 5; s += 3.2) {
        const x = ax + cux * s - cnx * 3.1, z = az + cuz * s - cnz * 3.1;
        K.box('stone', 3.2, 1.0, 0.9, x, RH, z, cr, SC);
        K.box('stone', 1.7, 1.0, 0.9, x + cux * 0.8, RH + 1.0, z + cuz * 0.8, cr, s % 2 < 1 ? SC : SC2);
      }
      const tr0 = 0.35, cs = Math.cos(tr0), sn = Math.sin(tr0);
      K.box('stone', 12, RH + 14, 12, tx, 0, tz, tr0, '#8a7e6a');
      K.box('stone', 12.8, 0.5, 12.8, tx, RH + 14, tz, tr0, '#948a78');
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 4; j++) {
          const e = -5 + j * 3.33;
          const pts = [[e, -5.9], [e, 5.9], [-5.9, e], [5.9, e]][k];
          K.box('stone', 1.7, 1.7, 1.0, tx + pts[0] * cs + pts[1] * sn, RH + 14.5, tz - pts[0] * sn + pts[1] * cs, tr0 + (k > 1 ? Math.PI / 2 : 0), SC);
        }
      for (const y of [RH + 4, RH + 9]) K.box('win', 0.5, 1.8, 0.1, tx + 6.02 * sn, y, tz + 6.02 * cs, tr0, '#0a0908');
      K.flush();
      // the park below the walls: trees not yet in leaf
      W3.trees(w, { kind: 'broadleaf', bare: true, count: 22, seed: 41, x0: -70, x1: 30, z0: -20, z1: 22, scale: 0.85, density: 1, cam: [CX, RH, CZ] });
      const S3 = NF.STREET3D;
      let libZ = null;
      const SX = 6;
      if (S3 && S3.street && S3.materials) {
        const M = S3.materials({});
        const ruins = [];
        // Knez Mihailova running away from the fortress; the National Library on the right, its dome
        const res = streetAt(w, M, {
          city: 'belgrade', width: 15, walk: 4, z0: -14, z1: -420, seed: 41, lit: 0, dawn: true, lamps: true, lampsOn: false, shopRate: 0.5, tram: 'double',
          ruinAt: (side, z, R) => (z < -110 && hh(z * 0.37 + side * 3) < 0.14 ? (ruins.push([side, z]), 0.5 + R() * 0.3) : 0),
          gapAt: (side, z) => (side > 0 && libZ === null ? ((libZ = z), 40) : 0),
        }, SX, 0, 0);
        const bs = res.buildings;
        // a row of houses fronting the park on the right, beyond the corner
        const extra = [];
        let xr = SX + 7.5 + 4 + 19;
        for (let i = 0; i < 8; i++) {
          const bw = 13 + hh(i * 3.3) * 6;
          const b = S3.building(M, { w: bw, floors: i < 2 ? 3 : 3 + Math.floor(hh(i * 5.1) * 3), style: ['mansard', 'baroque', 'plaster'][i % 3], seed: 9 + i * 7, tint: ['#c8b8a0', '#b8b0a0', '#d0c4a8', '#c0a888'][i % 4], roofTint: '#4a4a4c', depth: 12 });
          b.position.set(xr, 0, -13.6 - (i % 2) * 0.3);
          extra.push(b);
          xr += bw + 0.1;
        }
        // the corner house closing the near end of the left-hand row, its front to the park
        const cA = S3.building(M, { w: 16, floors: 3, style: 'plaster', seed: 5, tint: '#c8b8a0', roofTint: '#4a4a4c', depth: 12, frameTint: '#d6d0c2' });
        cA.position.set(SX - 7.5 - 4 - 16.4, 0, -13.6);
        extra.push(cA);
        // the library: a long stone front with a rotunda on the corner under a copper dome
        const lz0 = libZ == null ? -14 : libZ;
        const lib = S3.building(M, { w: 40, floors: 2, style: 'baroque', seed: 21, tint: '#b8aa90', roofTint: '#3e4642', depth: 18 });
        lib.rotation.y = -Math.PI / 2;
        lib.position.set(SX + 7.5 + 4 + 0.45, 0, lz0 - 40);
        const lib2 = S3.building(M, { w: 14, floors: 2, style: 'baroque', seed: 22, tint: '#b8aa90', roofTint: '#3e4642', depth: 16 });
        lib2.position.set(SX + 7.5 + 4 + 5, 0, lz0 + 0.4);
        extra.push(lib, lib2);
        const g = new T.Group();
        for (const b of extra) g.add(b);
        bakeGroup(w, g);
        glassOf(w, M, extra);
        const lx = SX + 7.5 + 4 + 4.8, lzc = lz0 - 4.5;
        const K2 = Arch(w);
        K2.cyl('stone', 6.2, 6.4, 13.2, lx, 0, lzc, 32, '#b4a68c');
        K2.cyl('stone', 6.9, 6.9, 0.8, lx, 13.2, lzc, 32, '#c4b69c');
        K2.cyl('stone', 5.4, 5.6, 4.4, lx, 14, lzc, 32, '#b0a288');
        K2.cyl('stone', 5.9, 5.9, 0.5, lx, 18.1, lzc, 32, '#c4b69c');
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          K2.box('win', 0.9, 2.4, 0.2, lx + Math.cos(a) * 5.5, 14.9, lzc + Math.sin(a) * 5.5, -a + Math.PI / 2, '#16120e');
          K2.box('win', 1.3, 4.4, 0.2, lx + Math.cos(a) * 6.32, 5.6, lzc + Math.sin(a) * 6.32, -a + Math.PI / 2, '#16120e');
          K2.box('stone', 0.5, 12.4, 0.5, lx + Math.cos(a + 0.22) * 6.45, 0.4, lzc + Math.sin(a + 0.22) * 6.45, -a, '#c0b298');
        }
        K2.flush();
        const dome = new T.Mesh(new T.SphereGeometry(5.8, 32, 14, 0, TAU, 0, Math.PI / 2), archMat('copper'));
        const dc = new Float32Array(dome.geometry.attributes.position.count * 3);
        for (let i = 0; i < dc.length; i += 3) { dc[i] = 0.34; dc[i + 1] = 0.5; dc[i + 2] = 0.42; }
        dome.geometry.setAttribute('color', new T.BufferAttribute(dc, 3));
        dome.castShadow = true;
        const lant = new T.Mesh(new T.CylinderGeometry(0.9, 1.1, 2.4, 12).translate(0, 6.6, 0), archMat('copper'));
        lant.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(lant.geometry.attributes.position.count * 3).fill(0.4), 3));
        dome.add(lant);
        // ribs down the dome
        const ribs = [];
        for (let i = 0; i < 12; i++) {
          const rb = new T.TorusGeometry(5.84, 0.11, 5, 18, Math.PI / 2);
          rb.rotateY((i / 12) * TAU);
          ribs.push(rb);
        }
        const rg = W3.mergeGeos(ribs);
        rg.setAttribute('color', new T.BufferAttribute(new Float32Array(rg.attributes.position.count * 3).fill(0.46), 3));
        dome.add(new T.Mesh(rg, archMat('copper')));
        w.scene.add(dome);
        const tHit = d * 0.42;
        w.on((t) => {
          const u = clamp((t - tHit - 0.5) / 2.0);
          dome.position.set(lx + u * 1.2, 18.6 - u * u * 4.6, lzc);
          dome.rotation.set(u * 0.5, 0, -u * 0.38);
          dome.scale.set(1, 1 - u * 0.3, 1);
        });
        const litK = (t) => sstep(tHit + 0.3, tHit + 3, t);
        ctx.booms.push({ t: tHit, x: lx, y: 20, z: lzc, size: 22, smoke: 1 });
        ctx.fires.push({ x: lx + 1, y: 15, z: lzc - 1, size: 5, k: litK, light: 3500, inten: 0.6 });
        ctx.plumes.push({ x: lx, y: 18, z: lzc, h: 520, w0: 16, w1: 110, bend: [150, -60], fire: true, alpha: 0.9, pow: 0.55, k: litK, grow: (t) => sstep(tHit, tHit + 9, t) });
        windowFires(ctx, winsOf(lib).concat(winsOf(lib2)).filter((q) => q.floor >= 1), { k: litK, seed: 3, flameK: 0.18, size: 1.4 });
        embers(w, { x: lx, y: 18, z: lzc - 10, r: 14, h: 80, count: 90, wind: 18, size: 0.3 });
        // houses burning along the street, smoking ruins with their rubble in the road
        const pick = bs.filter((b) => b.position.z < -90 && b.position.z > -280 && b.userData.windows.length > 6);
        const burning = [];
        for (let k = 0; k < 4 && pick.length; k++) {
          const b = pick[Math.floor(hh(k * 7.3 + 1) * pick.length)];
          if (burning.includes(b)) continue;
          burning.push(b);
          windowFires(ctx, winsOf(b).filter((q) => q.floor >= 2 && !q.shop), { seed: 10 + k, flameK: 0.3, size: 1.4 });
          const c = new T.Vector3(3, b.userData.height + 2, -5).applyMatrix4(b.matrixWorld);
          ctx.fires.push({ x: c.x, y: c.y, z: c.z, size: 4, inten: 0.8, light: k === 0 ? 5000 : false });
          if (k < 2) ctx.plumes.push({ x: c.x, y: c.y + 2, z: c.z, h: 420, w0: 9, w1: 100, bend: [140, -50], fire: true, alpha: 0.88, pow: 0.55 });
        }
        for (const [side, z] of ruins) {
          S3.rubble(w, [{ x: SX + side * (7.5 + 1.5), z: z - 6, r: 4.5, h: 1.8, n: 70 }]);
          ctx.smokes.push({ x: SX + side * 14, y: 6, z: z - 6, size: 6, rise: 40, life: 12, dark: 0.14, lit: 0.3, alpha: 0.6, wind: [3, -1] });
        }
        // a burnt-out tram slewed across the rails
        if (S3.tram) {
          const tr = S3.tram({ colors: ['#6a1c18', '#d8ccb0'], burnt: true });
          tr.position.set(SX - 1.6, 0, -128);
          tr.rotation.y = Math.PI / 2 + 0.3;
          w.scene.add(tr);
        }
        // people running out of the centre towards the fortress
        if (W3.peopleReady && W3.peopleReady() && S3.civVariants) {
          const V = S3.civVariants(17, 6, { pose: 'run', women: 0.4 });
          const L = [];
          for (let i = 0; i < 16; i++) L.push({ x: SX + (hh(i * 3.3) - 0.5) * 16, z: -40 - hh(i * 5.1) * 90, heading: (hh(i * 7) - 0.5) * 0.5, speed: 3.2 + hh(i * 9) * 1.6, v: i, phase: hh(i * 11) });
          walkers(ctx, V, L);
        }
      }
      // the rest of the city: a skyline in the smoke, fires in the quarters behind the rows, bombs bursting
      const town = gridCity({ x0: -200, x1: 700, z0: -1400, z1: -60, c: [0, 0], ang: 0.05, block: 50, street: 12, depth: 12, hMin: 12, hMax: 20, seed: 11, cam: [CX, CZ], near: 60, pitch: 0.9, avoid: (x, z, r) => (x > SX - 26 - r && x < SX + 30 + r && z > -440) || (x < 40 + r && z > -440) || (z > -40 - r) });
      blocks(w, town, { col: '#9a8a76', lit: 0, fireWin: 0.02, fireK: 0.6, roofs: true, roofCol: '#5a4a44' });
      for (const [x, z, s] of [[-70, -300, 6], [110, -340, 6], [-150, -560, 8], [70, -640, 8], [260, -500, 8]]) {
        ctx.fires.push({ x, y: 18, z, size: s, inten: 0.55 });
        ctx.plumes.push({ x, y: 20, z, h: 420 + s * 20, w0: s * 2.2, w1: 100, bend: [170, -60], fire: true, alpha: 0.86, pow: 0.55 });
      }
      for (let i = 0; i < 5; i++) ctx.booms.push({ t: 0.8 + i * (d / 5.2), x: -160 + hh(i * 9.1) * 380, y: 16, z: -300 - hh(i * 7.3) * 380, size: 18, smoke: 0.8 });
      // Stukas: one going down over the centre at each moment, the others pulling out and climbing
      const Sk = [];
      const dives = [[0.3, -20, -150, 70], [0.55, 60, -520, 90], [0.8, -60, -230, 90], [1.0, 40, -600, 80]];
      for (const [f, x, z, y] of dives) {
        const t1 = d * f;
        Sk.push({ id: 'stuka', scheme: 'lw', path: keyPath([[t1 - 6, x - 260, y + 1000, z - 240], [t1 - 2.2, x - 70, y + 330, z - 60], [t1, x, y, z], [t1 + 1.5, x + 50, y - 30, z + 60], [t1 + 3.5, x + 200, y + 10, z + 120], [t1 + 7, x + 480, y + 300, z + 160]]) });
      }
      fly(w, Sk);
      flak(w, { count: 12, box: { x0: -500, x1: 600, y0: 450, y1: 1100, z0: -1100, z1: -300 }, size: 12, period: 3.5 });
      haze(w, { x0: -400, x1: 600, z0: -700, z1: -200, y: 0, size: 70, count: 14, col: '#7a6660', alpha: 0.2, wind: 2 });
      const cy = RH + 1.72;
      camKeys(w, [{ t: 0, p: [CX, cy, CZ], l: [9, 13, -260], fov: 42 }, { t: 1, p: [CX + 0.3, cy, CZ - 0.2], l: [13, 14, -260], fov: 40 }], { hand: 0.4 });
      return finish(ctx, { plumeCol: { dark: '#141210', lit: '#6a5a50', amb: '#3a3234' } });
    },
  });
  CITY('1941-09#1', {
    grade: 'fire',
    gradeO: { exposure: 1.18, contrast: 1.12 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'night', { sun: [0.4, 0.4, 0.8], key: 0.6, hemiS: '#4a4a5a', hemi: 1.1, sky: { moon: 0, cloud: 0.7, cloudLit: '#6a4a3e', cloudDark: '#141418', stars: 0.1, glow: 0.9, glowCol: '#ff6a24', glowDir: [0.55, 0, -0.85], glowUp: 0.35 }, fog: '#262430', fogD: 0.00055 }, { water: true, fov: 44, ocean: { amp: 0.08, len: 0.35, rip: 0.9, glitter: 0.5, sheen: 0.9, center: [0, -600], R: 5000 } });
      const w = ctx.world;
      const Y0 = 22;
      // the city at roof height, the Neva curving past on the left
      const hf = (x, z) => (x < -140 - z * 0.25 && x > -560 - z * 0.25 ? -3 : 2);
      land(w, { h: hf, size: 8000, seg: 200, center: [0, -1500], veg: '#2a2826', veg2: '#302e2a', sand: '#2e2c28', rock: '#2a2826', wet: '#1a1816', beach: 0.5 });
      w.height = hf;
      const town = gridCity({ x0: -2400, x1: 2400, z0: -3200, z1: 200, c: [0, 0], ang: 0.08, block: 70, street: 18, depth: 14, hMin: 16, hMax: 22, seed: 13, pitch: 0.25, avoid: (x, z, r) => hf(x, z) < 0 || Math.abs(x + 150 + z * 0.25) < 30 + r || Math.hypot(x - 20, z - 20) < 40 + r || Math.hypot(x + 60, z + 700) < 90 + r });
      blocks(w, town, { col: '#4a4644', lit: 0, roofs: true, roofCol: '#3a3c3e' });
      const K = Arch(w);
      // the rooftop fire-post under our feet
      K.box('lead', 40, 0.6, 30, 10, Y0 - 0.6, 10, 0, '#3a3c3e');
      K.gable('lead', 40, 30, 3, 10, Y0 - 3.6, 10, 0, '#3a3c3e');
      for (const [x, z] of [[-16, -2], [22, 6], [28, -8]]) K.box('brick', 1.6, 2.6, 0.9, x, Y0, z, 0.1, '#5a4034');
      K.box('wood', 1.6, 0.8, 1.1, 4, Y0, -2, 0.2, '#4a3e30');
      K.cyl('lead', 0.3, 0.25, 0.5, 5.4, Y0, -1.8, 10, '#6a6a6a');
      K.box('lead', 3, 1.1, 0.05, 8, Y0, -5, 0, '#3a3a3a');
      // the Admiralty with its golden needle across the river
      needleSpire(K, -60, 2, -700, { s: 1, th: 36, sh: 62, col: '#c8b890', body: [180, 18, 20] });
      K.flush();
      if (W3.peopleReady && W3.peopleReady()) {
        crowdOnLand(ctx, [{ army: 'civw', pose: 'stand', t: 0.3, hat: 'headscarf', hatCol: '#4a3a34' }, { army: 'worker', pose: 'point', t: 0.4 }], [[3, Y0, -4, 2.6], [5.2, Y0, -3.4, 2.4]]);
      }
      // the Badayev warehouses: a long line of fire on the city's edge, smoke leaning over the sky
      for (let i = 0; i < 16; i++) {
        const x = 1500 + i * 70, z = -2600 - i * 22;
        ctx.fires.push({ x, y: 6, z, size: 26 + hh(i) * 16, light: i % 5 === 0 ? 3e5 : false });
        if (i % 5 === 1) ctx.plumes.push({ x, y: 10, z, h: 900 + hh(i) * 500, w0: 60, w1: 420, bend: [-700 - i * 30, 250], fire: true, alpha: 0.88, pow: 0.55 });
      }
      embers(w, { x: 2000, y: 20, z: -2800, r: 400, h: 600, count: 200, wind: -60, size: 3 });
      for (let i = 0; i < 7; i++) ctx.beams.push({ x: -1500 + i * 450, y: 0, z: -1200 - (i % 3) * 500, az: (hh(i) - 0.5) * 1.2, el: 0.95 + hh(i * 3) * 0.4, sweep: 0.35, speed: 0.08 + hh(i * 5) * 0.08, phase: i * 1.7, len: 3500 });
      camKeys(w, [{ t: 0, p: [-4, Y0 + 0.9, 10], l: [700, 190, -1800], fov: 44 }, { t: 1, p: [-6, Y0 + 0.9, 8], l: [500, 180, -1800], fov: 42 }], { hand: 0.35 });
      return finish(ctx, { beamO: { amt: 0.05, len: 3500, r: 45, lamp: false } });
    },
  });
  /* a five-storey pagoda */
  function pagoda(K, x, y, z, o = {}) {
    const s = o.s || 1;
    let yy = y;
    for (let k = 0; k < 5; k++) {
      const wdt = (9 - k * 1.1) * s;
      K.box('wood', wdt, 3.6 * s, wdt, x, yy, z, 0, '#5a3a2a');
      K.gable('tile', wdt * 1.9, wdt * 1.9, 1.6 * s, x, yy + 3.6 * s, z, 0, '#2a2c30', 0.46);
      yy += 4.4 * s;
    }
    K.cyl('gold', 0.25 * s, 0.35 * s, 9 * s, x, yy, z, 8, '#6a5a3a');
  }
  CITY('1942-04#5', {
    grade: 'day',
    gradeO: { exposure: 1.0, contrast: 1.16, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'day', { sun: [0.3, 0.8, 0.45], key: 2.7, hemi: 1.15, sky: { zen: '#3e5a7a', mid: '#7a8ea2', hor: '#b4b8b4', cloud: 0.3, cirrus: 0.25 }, fog: '#a8aca8', fogD: 0.0011 }, { fov: 46, shadows: true, extent: 110, map: 2048, tz: -70 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.003 + 3, z * 0.003, 3) - 0.5) * 5 * clamp((Math.hypot(x, z) - 80) / 500);
      land(w, { h: hf, size: 6000, seg: 120, center: [0, -1500], veg: '#6a6454', veg2: '#5e5a4c', sand: '#6e6858', rock: '#5a5a48', beach: -10 });
      w.height = hf;
      const CY = 9.6;
      const TX = 150, TZ = -330;
      tokyoTown(w, { seed: 7, ang: 0.12, cam: [0, 0], nearR: 150, farR: 950, wedge: 1.35, h: hf, avoid: (x, z, r) => Math.hypot(x, z) < 5 + r * 0.4 || Math.hypot(x - TX, z - TZ) < 38 + r || Math.hypot(x - 40, z + 210) < 10 + r || Math.hypot(x + 60, z + 140) < 5 + r });
      const K = Arch(w);
      // the roof we stand on: the drying platform (monohoshi) on its posts, its rail before us
      K.box('wood', 3.2, 0.12, 2.6, 0, CY - 1.72, -0.6, 0.12, '#5a4a3a');
      for (const [px, pz] of [[-1.5, -1.8], [1.5, -1.8], [-1.5, 0.6], [1.5, 0.6]]) K.box('wood', 0.1, 1.0, 0.1, px, CY - 1.6, pz, 0.12, '#4a3c30');
      K.box('wood', 3.3, 0.07, 0.07, 0, CY - 0.72, -1.85, 0.12, '#4a3c30');
      K.box('wood', 3.3, 0.05, 0.05, 0, CY - 1.15, -1.85, 0.12, '#4a3c30');
      const K2 = Arch(w);
      jHouse(K2, 0.3, 0, 1.2, 0.12, 8, 9, { two: true, tile: '#7a7c82', roof: 'hip' });
      // the temple across the roofs: the great hall and its pagoda among trees
      jHouse(K2, TX, hf(TX, TZ) + 1.2, TZ, 0.12, 26, 19, { tile: '#5e6268', wood: '#4a2c22', roof: 'irimoya' });
      K.box('stone', 30, 1.2, 23, TX, hf(TX, TZ), TZ, 0.12, '#8a867c');
      pagoda(K, TX + 34, hf(TX + 34, TZ - 20), TZ - 20, { s: 1.1 });
      // the bath-house chimney and the fire-watch tower
      K.cyl('brick', 1.0, 0.62, 25, 40, hf(40, -210), -210, 14, '#6a5448');
      K.cyl('brick', 0.72, 0.72, 0.5, 40, hf(40, -210) + 25, -210, 14, '#4a3a32');
      jHouse(K2, 40, hf(40, -222), -222, 0.12, 16, 12, { tile: '#6e7076', roof: 'irimoya' });
      {
        const fx = -60, fz = -140, fy = hf(fx, fz);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box('lead', 0.2, 16, 0.2, fx + a * 1.2, fy, fz + b * 1.2, 0, '#2a2a2a');
        for (let k = 1; k < 5; k++) for (const s of [-1, 1]) { K.box('lead', 2.5, 0.08, 0.08, fx, fy + k * 3.4, fz + s * 1.2, 0, '#2a2a2a'); K.box('lead', 0.08, 0.08, 2.5, fx + s * 1.2, fy + k * 3.4, fz, 0, '#2a2a2a'); }
        K.box('wood', 3.2, 0.2, 3.2, fx, fy + 16, fz, 0, '#3a3028');
        K.pyramid('kawara', 3.6, 3.6, 1.6, fx, fy + 18.2, fz, 0, '#5a5c60');
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box('lead', 0.12, 2.2, 0.12, fx + a * 1.4, fy + 16, fz + b * 1.4, 0, '#2a2a2a');
        K.cyl('copper', 0.35, 0.45, 0.7, fx, fy + 17.2, fz, 12, '#5a4a2a');
      }
      // office blocks of the modern city far off in the haze
      for (const [x, z, bw, bh] of [[-260, -620, 40, 22], [-180, -700, 26, 30], [120, -820, 44, 26], [330, -560, 34, 20], [-420, -520, 30, 18]]) {
        const y = hf(x, z);
        K.box('plaster', bw, bh, 22, x, y, z, 0.12, '#b8b4a8');
        for (let f = 0; f < Math.floor(bh / 3.6) - 1; f++) K.box('plaster', bw * 0.92, 1.3, 0.2, x, y + 3 + f * 3.6, z + 11.05, 0.12, '#3a3a3c');
      }
      roofUV(K.flush({ mat: { kawara: kawaraMat() } }));
      W3.trees(w, { kind: 'broadleaf', count: 40, seed: 17, x0: TX - 60, x1: TX + 60, z0: TZ - 50, z1: TZ + 40, scale: 0.8, density: 1, cam: [0, CY, 0], avoid: (x, z) => Math.hypot(x - TX, z - TZ) < 16 });
      W3.trees(w, { kind: 'broadleaf', count: 70, seed: 19, x0: -500, x1: 500, z0: -700, z1: -40, scale: 0.7, density: 0.35, cam: [0, CY, 0] });
      farPeak(w, { x: -10800, y: 0, z: -14400, r: 4140, h: 782, haze: '#a4b0c0', rock: '#5a6474', snow: '#f2f4f6', hazeK: 0.5, fade: 0.3 });
      // telegraph poles and sagging wires along the lane below
      {
        const poles = [];
        for (let i = 0; i < 7; i++) {
          const lx = -70 + i * 19, lz = -27;
          poles.push([lx * Math.cos(0.12) + lz * Math.sin(0.12), -lx * Math.sin(0.12) + lz * Math.cos(0.12)]);
        }
        const KP = Arch(w);
        for (const [x, z] of poles) {
          KP.cyl('wood', 0.11, 0.15, 9.2, x, hf(x, z), z, 8, '#3a3026');
          KP.box('wood', 1.8, 0.1, 0.1, x, hf(x, z) + 8.4, z, 0.12 + Math.PI / 2, '#3a3026');
        }
        KP.flush();
        const pts = [];
        for (let i = 0; i < poles.length - 1; i++)
          for (const off of [-0.8, -0.3, 0.3, 0.8]) {
            const a = poles[i], b = poles[i + 1];
            for (let k = 0; k < 10; k++) {
              for (const kk of [k, k + 1]) {
                const u = kk / 10;
                pts.push(lerp(a[0], b[0], u), hf(a[0], a[1]) + 8.5 - Math.sin(Math.PI * u) * 0.55, lerp(a[1], b[1], u) + off);
              }
            }
          }
        const lg = new T.BufferGeometry();
        lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
        w.scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#1a1a1a' })));
      }
      // people on the next drying platform, staring up
      if (W3.peopleReady && W3.peopleReady()) {
        const pal = (k) => ({ tunic: ['#5a5440', '#3a3a3c', '#4a4038'][k % 3], trousers: ['#4a4636', '#2a2a2c', '#3a3a3a'][k % 3], boots: '#1a1612', skin: '#c8a080', hair: '#141210', dress: k === 1 });
        const V = [0, 1, 2].map((k) => ({ army: 'civ', pal: pal(k), pose: k === 2 ? 'point' : 'lookup', t: 0.3 + k * 0.1, hat: undefined }));
        crowdOnLand(ctx, V, [[10.2, 7.22, -14.6, 3.0], [11.4, 7.22, -15.4, 2.8], [12.3, 7.22, -14.5, 3.4]]);
        const KD = Arch(w);
        KD.box('wood', 3.6, 0.12, 2.8, 11.3, 7.1, -15, 0.12, '#5a4a3a');
        for (const [px, pz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) KD.box('wood', 0.1, 1.0, 0.1, 11.3 + px, 6.1, -15 + pz, 0.12, '#4a3c30');
        KD.box('wood', 3.7, 0.06, 0.06, 11.3, 8.1, -16.3, 0.12, '#4a3c30');
        KD.flush();
        jHouse(K2, 11.3, 0, -15.5, 0.12, 8, 8.5, { two: true, tile: '#8a8c90', roof: 'hip' });
      }
      roofUV(K2.flush({ mat: { kawara: kawaraMat() } }));
      // B-25s racing in over the roofs, the flak bursting too late behind them
      const tA = d * 0.3, tC = d * 0.8;
      const B = [
        { id: 'b25', scheme: 'usaaf', path: (t) => [50 - 95 * (t - tA), 58 + Math.sin(t * 0.7) * 1.5, -140 - 8 * (t - tA)] },
        { id: 'b25', scheme: 'usaaf', path: (t) => [115 - 95 * (t - tA), 70 + Math.sin(t * 0.6 + 1) * 1.5, -195 - 8 * (t - tA)] },
        { id: 'b25', scheme: 'usaaf', path: (t) => [-40 + 96 * (t - tC), 50 + Math.sin(t * 0.6) * 1.2, -105 + 6 * (t - tC)] },
      ];
      fly(w, B);
      const puffs = [];
      for (let i = 0; i < 22; i++) {
        const k = i % 3, ti = (k === 2 ? tC - 1.5 : tA - 2.5) + Math.floor(i / 3) * 0.6;
        const p = B[k].path(ti - 1.4);
        puffs.push({ t: ti, x: p[0] + (k === 2 ? -110 : 110) + (hh(i) - 0.5) * 60, y: p[1] + 25 + hh(i * 3) * 70, z: p[2] - 30 + (hh(i * 5) - 0.5) * 60 });
      }
      W3.particles(w, {
        count: puffs.length * 3,
        tex: 'puff',
        order: 11,
        fn: (i, t, out) => {
          const q = puffs[Math.floor(i / 3)], j = i % 3;
          const age = t - q.t;
          if (age < 0 || age > 9) return;
          out.x = q.x + (hh(i) - 0.5) * 6 + age * 3;
          out.y = q.y + (hh(i * 3) - 0.5) * 4 + age * 0.6;
          out.z = q.z + (hh(i * 5) - 0.5) * 6;
          out.w = out.h = (8 + age * 2.5) * (j ? 0.7 : 1);
          out.r = out.g = out.b = 0.06;
          out.a = Math.max(0, 1 - age / 9) * 0.85;
          out.rot = hh(i) * TAU;
        },
      });
      ctx.booms.push(...puffs.map((q) => ({ t: q.t, x: q.x, y: q.y, z: q.z, size: 3, smoke: 0, flash: 0.05 })));
      // smoke from a hit on the far side of the city
      ctx.smokes.push({ x: 260, y: 4, z: -760, size: 26, rise: 260, life: 22, dark: 0.1, alpha: 0.7, wind: [5, -1] });
      camKeys(w, [
        { t: 0, p: [0, CY, 0], l: [130, 36, -230], fov: 46 },
        { t: 0.3, p: [0, CY, 0], l: [45, 30, -200], fov: 46 },
        { t: 0.55, p: [0, CY, 0], l: [-60, 29, -200], fov: 46 },
        { t: 0.8, p: [0, CY, 0], l: [-45, 29, -200], fov: 46 },
        { t: 1, p: [0, CY, 0], l: [30, 30, -200], fov: 46 },
      ], { hand: 0.6, shake: 1.2 });
      return finish(ctx);
    },
  });
  CITY('1942-08#6', {
    grade: 'dusk',
    gradeO: { exposure: 1.06, contrast: 1.16, sat: 0.55 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'dusk', { sun: [-0.7, 0.06, 0.7], key: 1.4, hemi: 1.0, sky: { hor: '#b0603a', mid: '#4e3840', zen: '#1a1c2c', cloud: 0.4, sunAmt: 0.5, disc: 0, glow: 0.5, glowCol: '#ff5a1e', glowDir: [0.2, 0, -1], glowUp: 0.25 }, fog: '#4a3430', fogD: 0.00045 }, { water: true, fov: 42, ocean: { amp: 0.25, len: 0.7, rip: 0.9, glitter: 0.5, sheen: 0.8, center: [0, -800], R: 8000 } });
      const w = ctx.world;
      // the high west bank across the Volga, 1.4 km away
      const hf = (x, z) => (z > 10 ? 1 + (z - 10) * 0.02 : z < -1400 ? Math.min(70, (-1400 - z) * 0.35) + (W3.fbm(x * 0.003, z * 0.003, 3) - 0.5) * 16 : -4);
      land(w, { h: hf, size: 12000, seg: 220, center: [0, -2000], veg: '#4a4234', veg2: '#524838', sand: '#6a5e4a', rock: '#5a5044', wet: '#2a2622', beach: 1.5 });
      w.height = hf;
      const town = gridCity({ x0: -3500, x1: 3500, z0: -3400, z1: -1540, c: [0, 0], block: 80, street: 22, depth: 14, hMin: 12, hMax: 22, seed: 17, h: hf, ruin: 0.2 });
      blocks(w, town, { col: '#6a5e52', fireWin: 0.08, fireK: 0.7, roofs: true, roofCol: '#3a3634' });
      const K = Arch(w);
      K.box('stone', 60, 55, 24, 700, hf(700, -1600), -1600, 0, '#8a8278');
      for (const x of [-900, -700, -300]) K.cyl('brick', 3, 4, 70, x, hf(x, -1700), -1700, 12, '#5a4a40');
      // the oil tanks on the waterfront, exploding and burning
      const tanks = [];
      for (let i = 0; i < 9; i++) {
        const x = -1400 + i * 110 + hh(i) * 30, z = -1450 - hh(i * 3) * 60;
        K.cyl('lead', 14, 14, 11, x, hf(x, z), z, 24, '#7a7670');
        tanks.push([x, z]);
      }
      K.flush();
      tanks.forEach(([x, z], i) => {
        const t0 = i < 5 ? -20 : d * (0.15 + (i - 5) * 0.18);
        ctx.fires.push({ x, y: hf(x, z) + 12, z, size: 36, k: (t) => sstep(t0, t0 + 1, t), light: i < 2 ? 4e5 : false, water: 1.2 });
        ctx.plumes.push({ x, y: hf(x, z) + 12, z, h: 1800 + i * 80, w0: 40, w1: 700, bend: [700, 300], fire: true, alpha: 0.96, pow: 0.45, k: (t) => sstep(t0, t0 + 1.5, t), grow: (t) => sstep(t0, t0 + 10, t) });
        if (i >= 5) ctx.booms.push({ t: t0, x, y: hf(x, z) + 14, z, size: 70, smoke: 1 });
      });
      for (let i = 0; i < 10; i++) waterLight(w, { x: -1500 + i * 120, y: 20, z: -1420, col: '#ff6a2a', k: 1.4, w: 1.5 });
      // Heinkels droning over, dark against the red
      const he = formation((t) => [-1300 + 70 * t, 620, -700], [[0, 0, 0], [-60, -10, 70], [-60, 12, -70], [-130, 5, 10], [-190, -8, 90], [-190, 10, -80]], { id: 'he111', scheme: 'lw' });
      const he2 = formation((t) => [-2000 + 70 * t, 760, -1000], [[0, 0, 0], [-60, -10, 70], [-60, 12, -70]], { id: 'he111', scheme: 'lw' });
      fly(w, [...he, ...he2]);
      camKeys(w, [{ t: 0, p: [200, 3.5, 60], l: [-500, 160, -1500], fov: 42 }, { t: 1, p: [180, 3.5, 50], l: [-560, 170, -1500], fov: 40 }], { hand: 0.4, bob: 0 });
      return finish(ctx, { plumeCol: { dark: '#0a0808', lit: '#4a2e24', amb: '#2a1e1c' } });
    },
  });

  /* a charcoal Madonna drawn on the back of a map: canvas texture */
  function madonnaTex() {
    const c = mkCanvas(512, 640), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#d8ccb0';
    g.fillRect(0, 0, 512, 640);
    // the map showing through: faint grid, contours
    g.strokeStyle = 'rgba(120,100,80,0.18)';
    g.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      g.beginPath(); g.moveTo(0, i * 56); g.lineTo(512, i * 56 + 10); g.stroke();
      g.beginPath(); g.moveTo(i * 46, 0); g.lineTo(i * 46 - 8, 640); g.stroke();
    }
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      for (let a = 0; a <= 40; a++) { const t = (a / 40) * TAU; const r = 60 + k * 22 + Math.sin(t * 3 + k) * 12; const x = 300 + Math.cos(t) * r * 1.3, y = 420 + Math.sin(t) * r * 0.7; a ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    // the Madonna: a mother wrapped in a great cloak, her head bowed over the child held to her cheek
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const curve = (w, a, pts) => {
      g.lineWidth = w;
      g.strokeStyle = `rgba(28,24,20,${a})`;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i + 2 < pts.length + 1; i += 3) g.bezierCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i + 2][0], pts[i + 2][1]);
      g.stroke();
    };
    // the cloak: one great enclosing sweep
    curve(7, 0.85, [[250, 104], [170, 110], [120, 250], [128, 360], [134, 470], [180, 560], [262, 566], [340, 572], [392, 500], [388, 400], [384, 300], [352, 170], [300, 120], [284, 108], [262, 102], [250, 104]]);
    // the hood framing the bowed face
    curve(4, 0.8, [[244, 118], [206, 132], [196, 196], [214, 246]]);
    curve(3, 0.75, [[252, 150], [262, 160], [268, 178], [262, 192], [258, 204], [250, 212], [240, 214]]);
    curve(2, 0.6, [[248, 176], [252, 178], [256, 178], [258, 176]]);
    // the child: a small head at her cheek, a bundle held in her arms
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(28,24,20,0.8)';
    g.beginPath();
    g.arc(284, 226, 21, 0, Math.PI * 2);
    g.stroke();
    curve(3.5, 0.75, [[262, 246], [236, 300], [250, 360], [300, 372], [346, 380], [360, 330], [336, 280], [322, 250], [306, 244], [300, 242]]);
    curve(3, 0.7, [[214, 300], [240, 330], [290, 340], [330, 320]]);
    curve(2.5, 0.6, [[322, 300], [334, 296], [346, 304], [342, 318]]);
    // folds and shading in the cloak
    for (let k = 0; k < 9; k++) curve(1.6, 0.35, [[160 + k * 9, 380 + k * 6], [170 + k * 10, 440], [176 + k * 12, 500], [184 + k * 12, 548]]);
    for (let k = 0; k < 6; k++) curve(1.4, 0.3, [[352 - k * 7, 400], [350 - k * 8, 450], [344 - k * 9, 500], [336 - k * 10, 546]]);
    g.fillStyle = 'rgba(28,24,20,0.12)';
    g.beginPath();
    g.moveTo(250, 104); g.bezierCurveTo(170, 110, 120, 250, 128, 360); g.bezierCurveTo(134, 470, 180, 560, 262, 566); g.lineTo(230, 420); g.bezierCurveTo(200, 330, 196, 200, 244, 118);
    g.fill();
    g.fillStyle = 'rgba(28,24,20,0.85)';
    g.font = 'italic 25px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('Licht · Leben · Liebe', 256, 612);
    g.font = '15px Georgia, serif';
    g.fillText('Weihnachten im Kessel 1942', 256, 50);
    g.fillText('Festung Stalingrad', 256, 72);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  CITY('1942-12#6', {
    grade: 'night',
    gradeO: { exposure: 1.24, contrast: 1.12 },
    dip: [0.45],
    make(C) {
      const d = C.dur, tc = d * 0.45;
      const ctx = cityCtx(C, 'snownight', { sun: [0.5, 0.45, 0.6], key: 0.85, hemi: 1.1, sky: { moon: 0, cloud: 0.85, stars: 0 }, fog: '#2e3848', fogD: 0.0016 }, { fov: 42 });
      const w = ctx.world;
      const hf = (x, z) => (W3.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 2;
      land(w, { h: hf, size: 3000, seg: 120, center: [0, -600], veg: '#d4d8de', veg2: '#c8ced6', sand: '#d0d4da', rock: '#9a9ca2', beach: -10, snowLine: -100, snow: '#dfe3e8' });
      w.height = hf;
      const K = Arch(w);
      // silent ruins: gutted blocks, heaps, a factory chimney
      const town = gridCity({ x0: -600, x1: 600, z0: -800, z1: 100, c: [0, -200], block: 50, street: 16, depth: 12, hMin: 12, hMax: 20, seed: 23, ruin: 0.85, avoid: (x, z, r) => Math.abs(x) < 16 + r && z > -260 });
      blocks(w, town, { col: '#4a4644', lit: 0, roofs: true, roofCol: '#d8dce2' });
      for (let i = 0; i < 16; i++) ruinHeap(K, (i % 2 ? 1 : -1) * (10 + hh(i) * 8), 0, 10 - i * 16, 5 + hh(i * 3) * 3, { mat: 'brick', col: '#5a4a44', snow: true, wallH: 6, n: 24 });
      K.cyl('brick', 2.5, 3.4, 42, 60, 0, -300, 12, '#4a3e38');
      // the dugout: timber wall, the map pinned to it, a candle
      const DX = 0, DZ = 400;
      K.box('wood', 6, 3, 0.3, DX, 0, DZ - 1.6, 0, '#4a3a2a');
      for (let k = 0; k < 9; k++) K.box('wood', 6.2, 0.05, 0.05, DX, 0.3 + k * 0.33, DZ - 1.44, 0, '#241a12');
      K.box('wood', 0.25, 3, 0.25, DX - 1.8, 0, DZ - 1.4, 0, '#3a2c1e');
      K.box('wood', 0.25, 3, 0.25, DX + 1.8, 0, DZ - 1.4, 0, '#3a2c1e');
      K.box('wood', 6, 0.25, 3.5, DX, 3, DZ, 0, '#3a2c1e');
      K.box('wood', 1.6, 0.08, 0.7, DX + 0.4, 0.9, DZ - 1.1, 0, '#4a3a2a');
      K.box('wood', 0.1, 0.9, 0.1, DX + 0.4, 0, DZ - 1.1, 0, '#3a2c1e');
      K.flush();
      const pic = new T.Mesh(new T.PlaneGeometry(0.62, 0.78), new T.MeshStandardMaterial({ map: madonnaTex(), roughness: 0.9 }));
      pic.position.set(DX - 0.3, 1.75, DZ - 1.39);
      pic.rotation.z = 0.02;
      w.scene.add(pic);
      const candle = [DX + 0.55, 1.08, DZ - 1.0];
      const cm = new T.Mesh(new T.CylinderGeometry(0.03, 0.035, 0.14, 10).translate(0, 0.07, 0), new T.MeshStandardMaterial({ color: '#d8ccb0', roughness: 0.8 }));
      cm.position.set(candle[0], 0.94, candle[2]);
      w.scene.add(cm);
      ctx.fires.push({ x: candle[0], y: candle[1], z: candle[2], size: 0.05, inten: 0.8 });
      W3.particles(w, { count: 2, tex: 'glow', additive: true, order: 14, fn: (i, t, out) => { out.x = candle[0]; out.y = candle[1] + 0.03; out.z = candle[2]; out.w = out.h = i ? 0.9 : 0.12; const fl = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7); out.r = (i ? 0.25 : 3) * fl; out.g = (i ? 0.16 : 2) * fl; out.b = (i ? 0.06 : 0.8) * fl; out.a = 1; } });
      pointLight(w, { x: candle[0], y: candle[1] + 0.1, z: candle[2] + 0.1, col: '#ffb060', power: 1.4, k: (t) => (t > tc ? 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7) : 0), water: false });
      snow(w, { count: 2400, box: 50, size: 0.08, bright: 0.5, wind: 1.1 });
      w.camFn = (t, c) => {
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * 0.3, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * 0.3;
        if (t < tc) {
          const u = t / tc;
          c.position.set(1 + sx2, 2.2 + sy2, 40 - u * 10);
          c.lookAt(-4, 9, -200);
          c.fov = 42;
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(DX + 0.25 + sx2 * 0.2, 1.62 + sy2 * 0.2, DZ + 0.9 - u * 0.35);
          c.lookAt(DX - 0.1, 1.55, DZ - 1.45);
          c.fov = 34;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx);
    },
  });
  CITY('1942-09#6', {
    grade: 'night',
    gradeO: { exposure: 1.18, contrast: 1.16, sat: 0.5 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'night', { sun: [-0.45, 0.42, 0.65], key: 0.5, keyCol: '#9aa8c4', hemiS: '#343c4e', hemiG: '#141210', hemi: 0.8, sky: { moon: 0, cloud: 0.8, cloudLit: '#3a3a46', cloudDark: '#101014', stars: 0.1, glow: 0.3, glowCol: '#ff5a1e', glowDir: [0.2, 0, -1], glowUp: 0.12, zen: '#08090e', mid: '#15161e', hor: '#2a2228' }, fog: '#1e1e24', fogD: 0.0018 }, { fov: 38 });
      const w = ctx.world;
      const R = W3.rng(42);
      // 9 January Square: a churned field of rubble and shell holes
      const craters = W3.craterField(911, { count: 34, x0: -60, x1: 55, z0: -118, z1: -8, big: 0.25, avoid: (x, z) => Math.hypot(x + 24, z + 36) < 7 });
      craters.push({ x: -8, z: -80, r: 5.2, d: 1.6 }, { x: -14, z: -24, r: 3.4, d: 1.3 });
      const mounds = [];
      W3.field(w, { kind: 'rubble', cx: 0, cz: -70, sx: 700, sf: 900, sn: 120, seg: 200, kw: 0.09, craters, mounds, amp: 0.6, roads: [{ pts: [[-120, -10], [120, -18]], w: 9 }], scorch: '#1e1a18' });
      const M = w.ruinM || (w.ruinM = W3.ruinMaterials());
      // Pavlov's House: four storeys, gutted, the top broken, floors hanging, holed by shells
      const pavlov = ruinAt(w, M, { w: 52, d: 13, floors: 4, fh: 3.25, gh: 3.7, dmg: 0.5, frontDmg: 0.75, mat: 'plaster', tint: '#a89e8c', parapet: 0.9, ground: 'door', steelBeams: false }, -24, -122, -0.32, 1942);
      ruinAt(w, M, { w: 14, d: 36, floors: 4, fh: 3.25, gh: 3.7, dmg: 0.6, mat: 'plaster', tint: '#9e9484', parapet: 0.9, missing: [1] }, 26, -104, -0.32 - Math.PI / 2, 1943);
      // the Gerhardt mill: red brick, gutted by fire, arched windows, no floors left
      ruinAt(w, M, { w: 40, d: 18, floors: 4, fh: 3.9, gh: 4.4, dmg: 0.72, mat: 'brick', brickTint: '#7a4a3a', arch: true, bay: 3.6, parapet: 1.4, noSlabs: true, missing: [1], blindAll: false }, -84, -62, Math.PI / 2 - 0.45, 1944);
      ruinAt(w, M, { w: 16, d: 12, floors: 3, fh: 3.9, gh: 4.4, dmg: 0.8, mat: 'brick', brickTint: '#6e4436', arch: true, parapet: 1, noSlabs: true }, -100, -106, Math.PI / 2 - 0.3, 1945);
      // the rest of the square: gutted flats, gaps, stumps of walls
      const others = [
        [60, -20, -Math.PI / 2 + 0.1, { w: 30, d: 12, floors: 4, dmg: 0.85, mat: 'mixed' }],
        [70, -62, -Math.PI / 2 + 0.05, { w: 24, d: 12, floors: 3, dmg: 0.9, mat: 'plaster' }],
        [-70, -110, 0.35, { w: 22, d: 12, floors: 3, dmg: 0.85, mat: 'plaster' }],
        [40, -150, -0.25, { w: 36, d: 12, floors: 5, dmg: 0.7, mat: 'brick' }],
        [-110, -150, 0.2, { w: 40, d: 12, floors: 4, dmg: 0.8, mat: 'mixed' }],
        [95, -120, -0.6, { w: 30, d: 12, floors: 4, dmg: 0.9, mat: 'plaster' }],
      ];
      others.forEach(([x, z, f, o], i) => ruinAt(w, M, Object.assign({ fh: 3.3, gh: 3.8, tint: ['#9a9282', '#a8a090', '#8c867a'][i % 3], brickTint: ['#8a5e4c', '#7a5444'][i % 2], parapet: 0.9, ground: 'shop', missing: i % 2 ? [1, 2] : [1] }, o), x, z, f, 2000 + i * 17));
      W3.ruinSkyline(w, { seed: 77, z0: -230, z1: -520, n: 36, chimneys: 2, color: '#2a2826' });
      // rubble spilling from the walls, heaps across the square
      const heaps = [{ x: -10, z: -112, r: 7, h: 2.2, n: 90 }, { x: 14, z: -100, r: 6, h: 1.8, n: 70 }, { x: -58, z: -52, r: 8, h: 2.6, n: 90 }, { x: 52, z: -36, r: 7, h: 2.4, n: 80 }, { x: 34, z: -80, r: 5, h: 1.4, n: 50 }, { x: -44, z: -88, r: 6, h: 1.6, n: 60 }];
      W3.rubbleHeaps(w, heaps);
      W3.debris(w, { seed: 9, x0: -45, x1: 45, z0: -112, z1: -62, near: craters.filter((c) => c.z < -62).slice(0, 14), stone: '#3e3832', kinds: { stones: 360, planks: 18, crates: 1, cans: 3, drums: 2, helmets: 4, shells: 24 } });
      // a knocked-out Panzer in a crater in the middle of the square
      const tk = W3.tank('panzer', '#23211e');
      const ty = w.height(-8, -80);
      tk.position.set(-8, ty + 0.1, -80);
      tk.rotation.set(0.1, 2.3, -0.07);
      w.scene.add(tk);
      ctx.smokes.push({ x: -8, y: ty + 2, z: -80, size: 4, rise: 40, life: 12, dark: 0.12, lit: 0.3, alpha: 0.5, spread: 0.8, wind: [2, -1] });
      ctx.fires.push({ x: -8.3, y: ty + 1.7, z: -79.5, size: 1.1, inten: 0.6, light: 600 });
      // fires smouldering inside the gutted shells
      for (const [x, z, s] of [[-64, -44, 2.5], [-80, -60, 3], [66, -40, 2.2], [48, -150, 3.5], [-100, -150, 4]]) {
        ctx.fires.push({ x, y: w.height(x, z) + 1, z, size: s, inten: 0.6 });
        ctx.smokes.push({ x, y: w.height(x, z) + 6, z, size: 10, rise: 70, life: 16, dark: 0.08, lit: 0.6, alpha: 0.45, spread: 1.5, wind: [3, -1] });
      }
      // one faint glow in a cellar window: the defenders
      const cw = pavlov.mtx;
      const cp = new T.Vector3(16, 0.55, 0.12).applyMatrix4(cw);
      const glowM = new T.Mesh(new T.PlaneGeometry(1.2, 0.5), new T.MeshBasicMaterial({ color: '#ff9a48' }));
      glowM.position.copy(cp);
      glowM.rotation.y = -0.32;
      w.scene.add(glowM);
      pointLight(w, { x: cp.x + 0.6, y: 0.9, z: cp.z + 1.4, col: '#ff9a50', power: 30, water: false });
      W3.particles(w, { count: 1, tex: 'glow', additive: true, order: 14, fn: (i, t, out) => { out.x = cp.x; out.y = cp.y; out.z = cp.z + 0.2; out.w = out.h = 2.4; const f = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1); out.r = 0.55 * f; out.g = 0.28 * f; out.b = 0.08 * f; out.a = 1; } });
      // flares hanging over the square; tracer across it both ways
      ctx.flares.push({ t0: -6, x: -20, y0: 125, z: -70, fall: 1.8, life: 45, size: 0.8 }, { t0: d * 0.45, x: 40, y0: 140, z: -150, fall: 1.8, life: 45, size: 0.8 });
      for (let k = 0; k < 5; k++) ctx.trs.push({ from: [-120 - k * 10, 4 + k * 2, -60 - k * 20], to: [-10 + k * 8, 6 + k * 2.5, -118 + k * 3], speed: 520, rate: 9, color: k % 2 ? '#ffd070' : '#ff8050', burst: [0.7, 2.4], phase: k * 1.1, len: 14, width: 0.9 });
      for (let k = 0; k < 3; k++) ctx.trs.push({ from: [-6 + k * 10, 9 + k * 3, -118], to: [-120, 6, -40 - k * 20], speed: 520, rate: 10, color: '#b0ff8a', burst: [0.6, 3], phase: 1.5 + k, len: 14, width: 0.9 });
      haze(w, { count: 18, x0: -120, x1: 120, z0: -130, z1: -60, y: 0, size: 26, lift: 0.25, alpha: 0.16, col: '#4a4448', wind: 1.2 });
      camKeys(w, [{ t: 0, p: [-30, 3.4, -40], l: [-6, 7, -120], fov: 44 }, { t: 1, p: [-27, 3.2, -46], l: [-4, 7.5, -120], fov: 42 }], { hand: 0.4 });
      return finish(ctx, { flarePower: 3e4, flareLights: 2 });
    },
  });
  CITY('1944-01#1', {
    grade: 'night',
    gradeO: { exposure: 1.2, contrast: 1.1 },
    flashK: 0.25,
    flashMax: 0.2,
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'snownight', { sun: [0.3, 0.4, 0.8], key: 0.8, hemi: 1.1, sky: { moon: 0, cloud: 0.4, stars: 0.4 }, fog: '#26303e', fogD: 0.0007 }, { fov: 42 });
      const w = ctx.world;
      // the frozen Neva: a sheet of snow and ice between granite embankments
      const hf = (x, z) => (z < -20 && z > -520 ? -2.5 + (W3.fbm(x * 0.02, z * 0.02, 2) - 0.5) * 0.3 : 1.5);
      land(w, { h: hf, size: 6000, seg: 220, center: [0, -1200], veg: '#8a94a4', veg2: '#7e8898', sand: '#8a92a0', rock: '#6a6e76', wet: '#7a8494', beach: -10, snowLine: -100, snow: '#9aa4b2' });
      w.height = hf;
      quay(w, -1400, -18, 1400, -18, 3, 1.5, { col: '#5a5654' });
      quay(w, -1400, -522, 1400, -522, 3, 1.5, { col: '#5a5654' });
      const K = Arch(w);
      for (let i = 0; i < 40; i++) K.box('stone', 1.4, 1.1, 0.5, -60 + i * 3.2, 1.5, -16.5, 0, '#6a6664');
      domeChurch(K, 180, 1.5, -760, { s: 1.05, col: '#8a8478', domeCol: '#a8904a', domeMat: 'gold', small: [[-22, -22], [22, -22], [-22, 22], [22, 22]], bw: 60, bd: 80 });
      needleSpire(K, -260, 1.5, -640, { s: 1, th: 36, sh: 64, col: '#b8a888', body: [160, 18, 20] });
      K.flush();
      const town = gridCity({ x0: -1600, x1: 1600, z0: -1500, z1: -540, c: [0, 0], block: 70, street: 18, depth: 14, hMin: 16, hMax: 22, seed: 31, pitch: 0.25, avoid: (x, z, r) => Math.hypot(x - 180, z + 760) < 80 + r || Math.hypot(x + 260, z + 640) < 50 + r });
      blocks(w, town, { col: '#6a6460', lit: 0.04, win: '#d8a860', roofs: true, roofCol: '#d0d6de' });
      // the salute: salvo after salvo of rockets bursting over the river
      const FW = [];
      for (let s = 0; s < 12; s++)
        for (let k = 0; k < 7; k++) FW.push({ t: 0.6 + s * (d / 12.5) + hh(s * 7 + k) * 0.4, x: -700 + k * 230 + (hh(s + k * 3) - 0.5) * 80, z: -300 - hh(s * 3 + k) * 500, y: 220 + hh(s * 5 + k) * 120, col: ['#fff0dc', '#ff6a5a', '#8aff9a', '#ffe070', '#fff0dc', '#a8c8ff'][(s + k) % 6], n: 36, star: 5.5, speed: 55, life: 3.6 });
      fireworks(w, FW, { stars: 44, power: 1.4e5, lights: 2, flash: 0.3, glowK: 0.22, glowSize: 2.2 });
      if (W3.peopleReady && W3.peopleReady()) {
        const V = [
          { army: 'civw', pose: 'lookup', t: 0.3, hat: 'headscarf', hatCol: '#4a3e3a', pal: { tunic: '#3a3230', trousers: '#2a2624', dress: true } },
          { army: 'civw', pose: 'mourn', t: 0.4, hat: 'headscarf', hatCol: '#5a4a44', pal: { tunic: '#4a3e38', trousers: '#2a2624', dress: true } },
          { army: 'civ', pose: 'lookup', t: 0.3, hat: 'ushanka', hatCol: '#2a2622', pal: { tunic: '#34302c', trousers: '#262422' } },
          { army: 'su', pose: 'lookup', t: 0.3, hat: 'ushanka', hatCol: '#3a3a30' },
        ];
        const pts = [[-4, 1.5, -10, Math.PI * 1.05], [-1.6, 1.5, -8.5, Math.PI * 0.95], [2, 1.5, -12, Math.PI], [4.5, 1.5, -9, Math.PI * 1.1], [7, 1.5, -11.5, Math.PI], [-7, 1.5, -12.5, Math.PI * 0.9], [10, 1.5, -10, Math.PI * 1.05], [-10, 1.5, -9.5, Math.PI]];
        crowdOnLand(ctx, V, pts);
      }
      snow(w, { count: 1200, box: 40, size: 0.06, bright: 0.4, wind: 0.8 });
      camKeys(w, [{ t: 0, p: [2, 3.2, 6], l: [40, 90, -500], fov: 44 }, { t: 1, p: [1, 3.2, 3], l: [30, 100, -500], fov: 42 }], { hand: 0.35 });
      return finish(ctx);
    },
  });
  /* a terrace of London brick houses with bay windows and chimney stacks, facing +z */
  function terrace(K, x0, x1, z, o = {}) {
    for (let x = x0; x < x1; x += 5.6) {
      K.box('brick', 5.5, 8.5, 9, x + 2.8, 0, z - 4.5, 0, o.col || '#7a5a48');
      K.box('stone', 2.4, 3.2, 1.1, x + 1.6, 0, z + 0.5, 0, '#c8c0b0');
      K.box('stone', 1.8, 1.6, 0.1, x + 1.6, 0.9, z + 1.06, 0, '#1a1c20');
      K.box('stone', 1.4, 1.5, 0.1, x + 1.6, 4.6, z + 0.05, 0, '#1a1c20');
      K.box('stone', 1.0, 1.5, 0.1, x + 4.2, 4.6, z + 0.05, 0, '#1a1c20');
      K.box('wood', 1.0, 2.2, 0.1, x + 4.2, 0, z + 0.05, 0, ['#1e2a22', '#3a1e1a', '#1e222e'][Math.floor(x) % 3 < 0 ? 0 : Math.floor(x) % 3]);
      K.gable('slate', 5.6, 9.4, 3.2, x + 2.8, 8.5, z - 4.5, Math.PI / 2, '#3a3c40');
      if (Math.floor(x / 5.6) % 2 === 0) K.box('brick', 1.2, 2.2, 3, x + 5.6, 10.5, z - 4.5, 0, o.col || '#7a5a48');
    }
  }
  CITY('1944-09#1', {
    grade: 'dusk',
    gradeO: { exposure: 1.08, contrast: 1.12, sat: 0.52 },
    make(C) {
      const d = C.dur;
      const ctx = cityCtx(C, 'dusk', { sun: [-0.85, 0.12, 0.35], key: 2.2, keyCol: '#ffb88a', hemi: 1.35, hemiS: '#6a6478', hemiG: '#3a3432', sky: { hor: '#c08a6a', mid: '#5a5462', zen: '#20283a', cloud: 0.45, sunAmt: 0.6, disc: 0 }, fog: '#6a5e5a', fogD: 0.0014 }, { fov: 40 });
      const w = ctx.world;
      land(w, { h: () => -0.02, size: 3000, seg: 30, center: [0, -600], veg: '#3a3c34', veg2: '#40423a', sand: '#3e3e38', rock: '#3a3c34', beach: -10 });
      const S3 = NF.STREET3D;
      const width = 10, walk = 6.2;
      if (S3 && S3.street && S3.materials) {
        const M = S3.materials({});
        // a Chiswick street of brick terraces: stucco ground floors, sash windows, chimney stacks
        streetAt(w, M, { city: 'london', width, walk, z0: 70, z1: -150, seed: 31, lit: 0.05, dawn: true, lamps: true, lampsOn: false, lampGap: 26, shops: false }, 0, 0, 0);
        // front gardens: a strip of earth and privet behind a low brick wall with piers on each side
        const K = Arch(w);
        for (const sd of [-1, 1]) {
          const xw = sd * (width / 2 + 2.9);
          K.box('brick', 0.32, 0.85, 220, xw, 0.16, -40, 0, '#6a4838');
          K.box('stone', 0.44, 0.1, 220, xw, 1.01, -40, 0, '#a8a296');
          for (let z = 68; z > -150; z -= 5.8) {
            K.box('brick', 0.5, 1.15, 0.5, xw, 0.16, z, 0, '#5e4032');
            K.box('stone', 0.6, 0.1, 0.6, xw, 1.31, z, 0, '#a8a296');
          }
          K.box('mud', 3, 0.2, 220, sd * (width / 2 + 4.7), 0.12, -40, 0, '#2e2a22');
        }
        K.flush();
        W3.trees(w, { kind: 'broadleaf', count: 70, seed: 5, x0: width / 2 + 3.4, x1: width / 2 + 5.8, z0: -150, z1: 70, scale: 0.16, density: 1, cam: [-6, 1.7, 8] });
        W3.trees(w, { kind: 'broadleaf', count: 70, seed: 6, x0: -width / 2 - 5.8, x1: -width / 2 - 3.4, z0: -150, z1: 70, scale: 0.16, density: 1, cam: [-6, 1.7, 8] });
        W3.trees(w, { kind: 'broadleaf', count: 5, seed: 9, x0: width / 2 + 0.4, x1: width / 2 + 1.2, z0: -110, z1: 40, scale: 0.8, density: 1, cam: [-6, 1.7, 8] });
      }
      // no siren, no warning: the flash behind the roofs, the dust climbing
      const tV = d * 0.55, vx = 55, vz = -150;
      ctx.booms.push({ t: tV, x: vx, y: 6, z: vz, size: 45, smoke: 1, flash: 1.2, rise: 12, life: 22 });
      ctx.plumes.push({ x: vx, y: 0, z: vz, h: 260, w0: 30, w1: 180, bend: [40, -30], alpha: 0.95, pow: 0.55, k: (t) => sstep(tV, tV + 0.5, t), grow: (t) => sstep(tV, tV + 5, t) });
      ctx.smokes.push({ x: vx, y: 4, z: vz, size: 30, rise: 60, life: 12, dark: 0.35, lit: 0.1, alpha: 0.75, spread: 3, t0: tV, k: (t) => (t > tV ? 1 : 0), wind: [1, -1], grow: 3 });
      for (let i = 0; i < 40; i++) {
        const a = hh(i) * TAU, sp = 12 + hh(i * 3) * 25;
        ctx.trs.push({ from: [vx, 8, vz], dir: [Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6], speed: sp * 3, rate: 0.12, color: '#3a3430', len: 1.2, width: 0.8, life: 3, burst: [0.1, 99], phase: -tV + 99, spread: 0.5, bright: 0.4, drop: true });
      }
      if (W3.peopleReady && W3.peopleReady()) walkers(ctx, [TRC('walk', 1, 0), TRC('walk', 0, 1)], [{ x: -width / 2 - 1.2, z: -30, heading: Math.PI, speed: 1.1, v: 0 }, { x: width / 2 + 1.4, z: -46, heading: 0, speed: 1.2, v: 1 }]);
      camKeys(w, [{ t: 0, p: [-3.6, 1.6, 26], l: [12, 11, -90], fov: 44 }, { t: 1, p: [-3.6, 1.6, 22], l: [14, 15, -90], fov: 44 }], { hand: 0.4 });
      return finish(ctx, { plumeCol: { dark: '#3a3430', lit: '#8a7a6a', amb: '#4a4442' } });
    },
  });
  CITY('1944-12#6', {
    grade: 'night',
    gradeO: { exposure: 1.25, contrast: 1.1 },
    dip: [0.5],
    make(C) {
      const d = C.dur, tc = d * 0.5;
      const ctx = cityCtx(C, 'snownight', { sun: [0.4, 0.4, 0.8], key: 0.6, hemi: 1.0, sky: { moon: 0, cloud: 0.75, stars: 0.1 }, fog: '#262e3a', fogD: 0.0008 }, { water: true, fov: 40, ocean: { amp: 0.1, len: 0.4, rip: 0.8, glitter: 0.6, sheen: 0.9, center: [0, -600], R: 5000 } });
      const w = ctx.world;
      // the Danube between Buda and Pest; a broken bridge; the Parliament on the far bank
      const hf = (x, z) => (z > -20 ? 3 : z < -420 ? 3 + Math.max(0, (-420 - z) * 0.05) + (x < -400 ? Math.min(60, (-400 - x) * 0.15) : 0) : -4);
      land(w, { h: hf, size: 8000, seg: 200, center: [0, -1500], veg: '#bcc2cc', veg2: '#b0b8c2', sand: '#b8bec8', rock: '#6a6e76', wet: '#2a2e36', beach: 0.5, snowLine: -100, snow: '#c8ced6' });
      w.height = hf;
      bankWalls(w, [-2000, 2000], -20, -420, 3, '#4a4a4c');
      const K = Arch(w);
      // the Parliament: long front, central dome, spires
      K.box('stone', 260, 26, 60, 200, 3, -500, 0, '#7a7068');
      K.cyl('stone', 18, 20, 20, 200, 29, -500, 16, '#7a7068');
      K.dome('lead', 18, 200, 49, -500, 1.4, '#3e4448', 20);
      K.cone('lead', 3, 22, 200, 73, -500, 8, '#3e4448');
      for (let k = 0; k < 14; k++) K.cone('stone', 2, 18, 80 + k * 18.5, 29, -472, 6, '#6a6058');
      // the chain bridge, broken, its span in the river
      for (const x of [-350, -170]) {
        K.box('stone', 18, 48, 12, x, -4, -220, 0, '#6a6660');
        K.box('stone', 12, 12, 13, x, 44, -220, 0, '#6a6660');
      }
      const deck = new T.BoxGeometry(170, 3, 14);
      deck.rotateZ(0.12);
      deck.translate(-260, 2, -220);
      K.put('lead', deck, '#2a2c2e');
      const deck2 = new T.BoxGeometry(160, 3, 14);
      deck2.rotateZ(-0.25);
      deck2.translate(-460, 0, -220);
      K.put('lead', deck2, '#2a2c2e');
      K.flush();
      const town = gridCity({ x0: -2400, x1: 2400, z0: -1800, z1: -440, c: [0, 0], block: 70, street: 18, depth: 14, hMin: 14, hMax: 22, seed: 41, h: hf, ruin: 0.25, avoid: (x, z, r) => (x > 50 - r && x < 350 + r && z > -560 - r) });
      blocks(w, town, { col: '#5a5654', lit: 0, fireWin: 0.03, fireK: 0.5, roofs: true, roofCol: '#b8c0ca' });
      ctx.flares.push({ t0: -3, x: -100, y0: 420, z: -300, fall: 2.5, life: 40, size: 1.3 }, { t0: 1, x: 300, y0: 460, z: -700, fall: 2.5, life: 40, size: 1.3 }, { t0: 4, x: -500, y0: 400, z: -600, fall: 2.5, life: 40, size: 1.3 });
      for (let i = 0; i < 6; i++) ctx.plumes.push({ x: -1200 + i * 450, y: 20, z: -1300 - hh(i) * 300, h: 700, w0: 30, w1: 260, bend: [200, -60], fire: true, alpha: 0.8, pow: 0.5 });
      // the ghetto street: a crowded house, candles in the windows, snow
      const GZ = 900;
      const K2 = Arch(w);
      facadeRow(K2, -60, 60, GZ, { ry: 0, floors: 4, fh: 3.8, cols: ['#6a625a', '#5e5850', '#72685e'], lit: 0.3, litCol: '#7a4a1e', seed: 12 });
      facadeRow(K2, -60, 60, GZ + 26, { ry: Math.PI, floors: 4, fh: 3.8, cols: ['#625a52', '#6a6258'], lit: 0.1, litCol: '#6a3e18', seed: 14 });
      K2.flush();
      land(w, { h: () => 0.1, size: 200, seg: 10, center: [0, GZ + 12], veg: '#c4cad2', veg2: '#bcc2ca', sand: '#c0c6ce', rock: '#9a9ea6', beach: -10, snowLine: -100, snow: '#ced4dc' });
      lightsAt(w, Array.from({ length: 10 }, (_, i) => ({ x: -44 + i * 9.5 + hh(i) * 3, y: 4.9 + (i % 3) * 3.8, z: GZ + 0.35, s: 0.9 })), { col: '#ffa040', k: 0.55 });
      pointLight(w, { x: -6, y: 3, z: GZ + 4, col: '#ff9a40', power: 60, water: false });
      snow(w, { count: 1600, box: 40, size: 0.06, bright: 0.45, wind: 1 });
      w.camFn = (t, c) => {
        const sx2 = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * 0.35, sy2 = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * 0.35;
        if (t < tc) {
          const u = t / tc;
          c.position.set(-40 + u * 8 + sx2, 7 + sy2, 60 - u * 6);
          c.lookAt(0, 60, -500);
          c.fov = 42;
        } else {
          const u = (t - tc) / (d - tc);
          c.position.set(8 + sx2, 1.7 + sy2, GZ + 20 - u * 2);
          c.lookAt(-6, 8, GZ);
          c.fov = 44;
        }
        c.updateProjectionMatrix();
      };
      return finish(ctx, { flarePower: 8e4, flareLights: 2 });
    },
  });

  /* ---------------------------------------------------------------- ruined cities (battle-kit shells) */
  /* place a W3.ruinShell (facade on local z = 0 facing +z, footprint x 0..w, z -d..0) with a matrix */
  function addRuin(world, sh, mtx, M) {
    for (const k of ['brick', 'plaster', 'concrete', 'stone', 'wood', 'steel']) {
      if (!sh[k] || !sh[k].length) continue;
      const g = W3.mergeGeos(sh[k].map((q) => q.applyMatrix4(mtx)));
      const m = new T.Mesh(g, M[k]);
      m.castShadow = m.receiveShadow = true;
      world.scene.add(m);
    }
  }
  /* a shell standing at (x, z), facade facing angle `face` (radians, 0 = +z); returns the facade's
     world-space frame {mtx, along [dx,dz], normal [nx,nz], sh} */
  function ruinAt(world, M, o, x, z, face, seed) {
    const sh = W3.ruinShell(o, seed);
    const y = world.height ? world.height(x, z) - 0.3 : 0;
    const mtx = new T.Matrix4().makeRotationY(face).setPosition(x, y, z);
    // windows first (the geometry is transformed in place by addRuin)
    const wins = sh.windows.map((q) => new T.Vector3(q.x, q.y, 0.05).applyMatrix4(mtx));
    addRuin(world, sh, mtx, M);
    return { mtx, sh, wins, along: [Math.cos(face), -Math.sin(face)], normal: [Math.sin(face), Math.cos(face)], h: sh.height };
  }

  /* bake a group of STREET3D buildings into one mesh per material (instanced glass kept as is) */
  function bakeGroup(world, group) {
    group.updateMatrixWorld(true);
    const byMat = new Map(), keep = [];
    group.traverse((m) => {
      if (!m.isMesh) return;
      if (m.isInstancedMesh || (m.material && m.material.map && m.material.map.isCanvasTexture && !m.material.vertexColors)) {
        keep.push(m);
        return;
      }
      const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (!byMat.has(m.material)) byMat.set(m.material, []);
      byMat.get(m.material).push(geo);
    });
    for (const [mat, list] of byMat) {
      const mesh = new T.Mesh(W3.mergeGeos(list), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      world.scene.add(mesh);
    }
    for (const m of keep) {
      const mw = m.matrixWorld.clone();
      m.removeFromParent();
      mw.decompose(m.position, m.quaternion, m.scale);
      world.scene.add(m);
    }
  }
  /* a STREET3D street (along -z) placed at x0 and rotated by ry about its origin, baked */
  function streetAt(world, M, o, x0, z0, ry) {
    const S3 = NF.STREET3D;
    const g = new T.Group();
    const res = S3.street({ scene: g }, M, o);
    g.position.set(x0 || 0, o.y || 0, z0 || 0);
    g.rotation.y = ry || 0;
    bakeGroup(world, g);
    return res;
  }

  /* dark glass for STREET3D buildings made outside street() */
  function glassOf(world, M, bs) {
    const list = [];
    for (const b of bs) {
      b.updateMatrixWorld(true);
      for (const wn of b.userData.windows) {
        if (wn.broken) continue;
        list.push(new T.Matrix4().makeTranslation(wn.x, wn.y, wn.z).premultiply(b.matrixWorld).multiply(new T.Matrix4().makeScale(wn.w, wn.h, 1)));
      }
    }
    if (!list.length) return null;
    const im = new T.InstancedMesh(new T.PlaneGeometry(1, 1), M.glass, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.receiveShadow = true;
    world.scene.add(im);
    return im;
  }
  /* the windows of a STREET3D building in world space: [{p, n, w, h, floor, shop}] */
  function winsOf(b) {
    b.updateMatrixWorld(true);
    const nm = new T.Matrix3().getNormalMatrix(b.matrixWorld);
    return b.userData.windows.map((wn) => ({ p: new T.Vector3(wn.x, wn.y, wn.z).applyMatrix4(b.matrixWorld), n: new T.Vector3(0, 0, 1).applyMatrix3(nm).normalize(), w: wn.w, h: wn.h, floor: wn.floor || 0, shop: !!wn.shop }));
  }
  /* fire inside a building: glowing panes that flicker (some rooms dark), flames licking out of a
     few windows, smoke rolling up the facade. wins from winsOf; o.k(t) 0..1 */
  function windowFires(ctx, wins, o = {}) {
    const w = ctx.world;
    if (!wins.length) return;
    const mat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    const im = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, wins.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), z = new T.Vector3(0, 0, 1);
    const seed = o.seed || 0;
    wins.forEach((wn, i) => {
      q.setFromUnitVectors(z, wn.n);
      m4.compose(wn.p.clone().addScaledVector(wn.n, 0.04), q, new T.Vector3(wn.w, wn.h, 1));
      im.setMatrixAt(i, m4);
      const r = hh(i * 3.7 + seed);
      const v = r < (o.dark == null ? 0.3 : o.dark) ? 0.06 : 0.45 + hh(i * 5.1 + seed) * 0.55;
      c.setRGB(1.0 * v, 0.38 * v, 0.1 * v);
      im.setColorAt(i, c);
    });
    im.renderOrder = 8;
    w.scene.add(im);
    const k = o.k || (() => 1);
    w.on((t) => {
      const fl = 0.82 + 0.18 * Math.sin(t * 7.3 + seed) * Math.sin(t * 4.1 + 1 + seed);
      mat.opacity = clamp(k(t)) * fl * (o.glow || 1.2);
    });
    const flameK = o.flameK == null ? 0.25 : o.flameK;
    wins.forEach((wn, i) => {
      if (hh(i * 5.3 + seed * 1.7) > flameK) return;
      const p = wn.p.clone().addScaledVector(wn.n, 0.5);
      ctx.fires.push({ x: p.x, y: p.y + wn.h * 0.25, z: p.z, size: (o.size || 1.5) * (0.7 + hh(i * 9.1) * 0.6), k: o.k, inten: 0.85, light: false });
      if (o.smoke !== false && hh(i * 7.7 + seed) < 0.5) ctx.smokes.push({ x: p.x, y: p.y + wn.h * 0.5, z: p.z, size: 3, rise: 5, life: 7, dark: 0.1, lit: 0.5, alpha: 0.5, k: o.k, wind: [2.5, 0], spread: 1.5 });
    });
  }

  /* weathered stone for near foreground masonry: periodic value-noise grain, pits, lichen and moss */
  const ROCKC = {};
  function rockMat(o = {}) {
    const key = (o.tone || 'grey') + (o.res || 512);
    if (ROCKC[key] && ROCKC[key].__T === T) return ROCKC[key];
    const S = o.res || 512;
    const c = mkCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
    const cb = mkCanvas(S, S), gb = cb.getContext('2d', { willReadFrequently: true });
    const img = g.createImageData(S, S), bim = gb.createImageData(S, S);
    const D = img.data, B = bim.data;
    // periodic value noise from lattice tables (one per period and seed), cheap to sample
    const TB = new Map();
    const tab = (P, sd) => {
      const k = P * 1000 + sd;
      let t = TB.get(k);
      if (!t) {
        t = new Float32Array(P * P);
        for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) t[j * P + i] = hh(i * 127.1 + j * 311.7 + sd);
        TB.set(k, t);
      }
      return t;
    };
    const pn = (x, y, P, sd) => {
      const t = tab(P, sd);
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const i0 = ((ix % P) + P) % P, j0 = ((iy % P) + P) % P, i1 = (i0 + 1) % P, j1 = (j0 + 1) % P;
      const a = t[j0 * P + i0], b = t[j0 * P + i1], cc = t[j1 * P + i0], d = t[j1 * P + i1];
      return a + (b - a) * u + (cc - a) * v + (a - b - cc + d) * u * v;
    };
    const pf = (u, v, f, oct, sd) => {
      let s = 0, a = 0.5;
      for (let i = 0; i < oct; i++) {
        s += a * pn(u * f, v * f, f, sd + i * 17.3);
        f *= 2;
        a *= 0.5;
      }
      return s;
    };
    const base = o.tone === 'warm' ? [0.64, 0.58, 0.5] : [0.6, 0.6, 0.58];
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        const n1 = pf(u, v, 3, 5, 3.1);
        const n2 = pf(u, v, 12, 3, 9.7);
        const li = pf(u, v, 6, 5, 51.3), mo = pf(u, v, 8, 4, 88.1);
        const cr = 1 - Math.abs(2 * pf(u, v, 4, 4, 23.9) - 1);
        const gr = hh(x * 1.37 + y * 911.3);
        let k = 0.78 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.2 + (gr - 0.5) * 0.07;
        let r = base[0] * k, gg = base[1] * k, b = base[2] * k;
        const crack = sstep(0.955, 0.985, cr) * sstep(0.45, 0.6, pf(u, v, 3, 2, 71.7));
        const lk = sstep(0.62, 0.66, li) * (0.55 + 0.45 * gr);
        r = lerp(r, 0.8, lk);
        gg = lerp(gg, 0.8, lk);
        b = lerp(b, 0.72, lk);
        const mk2 = sstep(0.66, 0.7, mo) * (0.6 + 0.4 * hh(x * 3.1 + y * 7.7)) * 0.85;
        r = lerp(r, 0.2, mk2);
        gg = lerp(gg, 0.22, mk2);
        b = lerp(b, 0.18, mk2);
        const pit = (gr < 0.004 ? 0.4 : 1) * (1 - crack * 0.6);
        const i4 = (y * S + x) * 4;
        D[i4] = clamp(r * pit) * 255;
        D[i4 + 1] = clamp(gg * pit) * 255;
        D[i4 + 2] = clamp(b * pit) * 255;
        D[i4 + 3] = 255;
        const hgt = clamp(0.55 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.35 + (gr - 0.5) * 0.06 - (gr < 0.004 ? 0.3 : 0) - crack * 0.45 + lk * 0.08);
        B[i4] = B[i4 + 1] = B[i4 + 2] = hgt * 255;
        B[i4 + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    gb.putImageData(bim, 0, 0);
    const map = new T.CanvasTexture(c), bump = new T.CanvasTexture(cb);
    map.colorSpace = T.SRGBColorSpace;
    for (const t of [map, bump]) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(o.rep || 0.75, o.rep || 0.75);
      t.anisotropy = 4;
    }
    const m = new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: o.bump || 3, roughness: 0.94, vertexColors: true });
    m.__T = T;
    ROCKC[key] = m;
    return m;
  }

  /* Iznik-style glazed tiles for Ottoman-revival façades */
  let TILEM = null;
  function tileMat() {
    if (TILEM && TILEM.__T === T) return TILEM;
    const S = 256, c = mkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#1d3f7a';
    g.fillRect(0, 0, S, S);
    const cell = 128;
    for (let cy = 0; cy < 2; cy++)
      for (let cx = 0; cx < 2; cx++) {
        const ox = cx * cell + cell / 2, oy = cy * cell + cell / 2;
        for (const [col, r] of [['#e8e4d8', 36], ['#2a8a9a', 28]])
          for (const a0 of [0, Math.PI / 4]) {
            g.save();
            g.translate(ox, oy);
            g.rotate(a0);
            g.fillStyle = col;
            g.fillRect(-r, -r, 2 * r, 2 * r);
            g.restore();
          }
        g.fillStyle = '#e8e4d8';
        g.beginPath();
        g.arc(ox, oy, 15, 0, TAU);
        g.fill();
        g.fillStyle = '#a8342a';
        g.beginPath();
        g.arc(ox, oy, 8, 0, TAU);
        g.fill();
        g.fillStyle = '#3aa0a8';
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          g.beginPath();
          g.ellipse(ox + dx * 54, oy + dy * 54, 15, 6, Math.atan2(dy, dx), 0, TAU);
          g.fill();
        }
      }
    g.strokeStyle = 'rgba(230,226,214,0.85)';
    g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * cell, 0);
      g.lineTo(i * cell, S);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * cell);
      g.lineTo(S, i * cell);
      g.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1.7, 1.7);
    tex.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.05, vertexColors: true });
    m.__T = T;
    TILEM = m;
    return m;
  }
  /* a two-centred pointed arch from the left springing point through the apex to the right one */
  function ptArchPts(s, hs, k, n = 10) {
    const r = k * s, cL = -s / 2 + r, ta = Math.acos((s / 2 - r) / r);
    const L = [];
    for (let i = 0; i <= n; i++) {
      const th = Math.PI + (ta - Math.PI) * (i / n);
      L.push([cL + r * Math.cos(th), hs + r * Math.sin(th)]);
    }
    return L.concat(L.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
  }
  function ptShape(s, hs, k, pad = 0, y0 = 0) {
    const sh = new T.Shape();
    sh.moveTo(-s / 2 - pad, y0 - pad);
    for (const [x, y] of ptArchPts(s + pad * 2, hs, k)) sh.lineTo(x, y);
    sh.lineTo(s / 2 + pad, y0 - pad);
    sh.closePath();
    return sh;
  }
  function ptPath(s, hs, k, y0 = 0) {
    const p = new T.Path();
    p.moveTo(-s / 2, y0);
    for (const [x, y] of ptArchPts(s, hs, k)) p.lineTo(x, y);
    p.lineTo(s / 2, y0);
    p.closePath();
    return p;
  }
  /* the second Grand National Assembly, Ankara (Vedat Tek, 1924): two storeys of dressed andesite,
     pointed-arch windows with tile lunettes, a raised entrance loggia of three pointed arches up a
     flight of steps, a hipped tiled roof on wide bracketed eaves. Centred on (X, Z), front facing +z */
  function assembly24(w, M, X, Y, Z) {
    const K = Arch(w);
    const W = 52, D = 20, P = 1.3, GH = 5.4, UH = 4.6, PR = 5, CW = 16;
    const yT = Y + P + GH + UH;
    const ST = '#c9b29a', ST2 = '#b49c84', DK = '#8e7c6a', WD = '#4a3628', FR = '#2c2620';
    const fz = Z + D / 2, pz = fz + PR;
    // plinth, walls, string course, cornice, pilasters
    K.box('stone', W + 0.3, P, D + 0.3, X, Y, Z, 0, DK);
    K.box('stone', W, GH + UH, D, X, Y + P, Z, 0, ST);
    K.box('stone', W + 0.24, 0.34, D + 0.24, X, Y + P + GH - 0.12, Z, 0, ST2);
    K.box('stone', W + 0.5, 0.42, D + 0.5, X, yT - 0.42, Z, 0, ST2);
    for (const sx of [-1, 1]) {
      K.box('stone', 1.3, GH + UH - 0.4, 0.22, X + sx * (W / 2 - 0.65), Y + P, fz + 0.1, 0, ST2);
      K.box('stone', 0.22, GH + UH - 0.4, 1.3, X + sx * (W / 2 + 0.1), Y + P, fz - 0.65, 0, ST2);
      K.box('stone', 0.22, GH + UH - 0.4, 1.3, X + sx * (W / 2 + 0.1), Y + P, Z - D / 2 + 0.65, 0, ST2);
    }
    // windows: [x, z, face ry] ; ground floor rectangular under a tiled relieving arch, upper floor pointed
    const faces = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) faces.push([X + sx * (CW / 2 + 2.3 + i * 3.9), fz, 0]);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) faces.push([X + sx * W / 2, Z - 6.6 + i * 4.4, sx * Math.PI / 2]);
    const surround = [], glass = [], tiles = [], frames = [], lintels = [];
    const place = (geo, x, y, z, ry, out) => {
      geo.rotateY(ry);
      geo.translate(x, y, z);
      out.push(geo);
    };
    const offs = (x, z, ry, d) => [x + Math.sin(ry) * d, z + Math.cos(ry) * d];
    for (const [x, z, ry] of faces) {
      // ground floor
      let [a, b] = offs(x, z, ry, 0.02);
      const wy = Y + P + 0.7;
      place(new T.PlaneGeometry(1.5, 2.5).translate(0, 1.25, 0), a, wy, b, ry, glass);
      place(new T.BoxGeometry(0.08, 2.5, 0.06).translate(0, 1.25, 0.03), a, wy, b, ry, frames);
      place(new T.BoxGeometry(1.5, 0.08, 0.06).translate(0, 1.7, 0.03), a, wy, b, ry, frames);
      const ts = new T.Shape();
      const ap = ptArchPts(1.9, 2.85, 0.8);
      ts.moveTo(-0.95, 2.85);
      for (const [px, py] of ap) ts.lineTo(px, py);
      ts.closePath();
      place(new T.ShapeGeometry(ts, 6), a, wy, b, ry, tiles);
      [a, b] = offs(x, z, ry, 0.0);
      const ring = ptShape(1.9, 2.85, 0.8, 0.24, 2.6);
      ring.holes.push(ptPath(1.9, 2.85, 0.8, 2.6));
      place(new T.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: false, curveSegments: 6 }), a, wy, b, ry, surround);
      place(new T.BoxGeometry(2.1, 0.3, 0.2).translate(0, 2.65, 0.1), a, wy, b, ry, lintels);
      place(new T.BoxGeometry(1.9, 0.14, 0.3).translate(0, -0.07, 0.15), a, wy, b, ry, lintels);
      for (const sx of [-1, 1]) place(new T.BoxGeometry(0.2, 2.6, 0.14).translate(sx * 0.85, 1.25, 0.07), a, wy, b, ry, lintels);
      // upper floor: pointed window, tile lunette
      const uy = Y + P + GH + 0.75;
      [a, b] = offs(x, z, ry, 0.02);
      place(new T.PlaneGeometry(1.5, 2.2).translate(0, 1.1, 0), a, uy, b, ry, glass);
      place(new T.BoxGeometry(0.08, 2.2, 0.06).translate(0, 1.1, 0.03), a, uy, b, ry, frames);
      place(new T.BoxGeometry(1.5, 0.08, 0.06).translate(0, 2.2, 0.03), a, uy, b, ry, frames);
      const ls = new T.Shape();
      const lp = ptArchPts(1.5, 2.2, 0.8);
      ls.moveTo(-0.75, 2.2);
      for (const [px, py] of lp) ls.lineTo(px, py);
      ls.closePath();
      place(new T.ShapeGeometry(ls, 6), a, uy, b, ry, tiles);
      [a, b] = offs(x, z, ry, 0.0);
      const r2 = ptShape(1.5, 2.2, 0.8, 0.22, 0);
      r2.holes.push(ptPath(1.5, 2.2, 0.8, 0));
      place(new T.ExtrudeGeometry(r2, { depth: 0.14, bevelEnabled: false, curveSegments: 6 }), a, uy, b, ry, surround);
      place(new T.BoxGeometry(1.95, 0.14, 0.3).translate(0, -0.07, 0.15), a, uy, b, ry, lintels);
    }
    // the entrance: a projecting bay, open below in three pointed arches on columns
    const la = new T.Shape();
    la.moveTo(-CW / 2, 0);
    la.lineTo(CW / 2, 0);
    la.lineTo(CW / 2, GH);
    la.lineTo(-CW / 2, GH);
    la.closePath();
    for (const ax of [-5, 0, 5]) {
      const h = new T.Path();
      h.moveTo(ax - 1.7, 0);
      for (const [px, py] of ptArchPts(3.4, 2.7, 0.75)) h.lineTo(ax + px, py);
      h.lineTo(ax + 1.7, 0);
      h.closePath();
      la.holes.push(h);
    }
    const lg = new T.ExtrudeGeometry(la, { depth: 0.9, bevelEnabled: false, curveSegments: 8 });
    lg.translate(X, Y + P, pz - 0.9);
    K.put('stone', lg, ST);
    for (const ax of [-5, 0, 5]) {
      const ring = ptShape(3.4, 2.7, 0.75, 0.3, 0.0);
      ring.holes.push(ptPath(3.4, 2.7, 0.75, 0.0));
      const rg = new T.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: false, curveSegments: 8 });
      rg.translate(X + ax, Y + P, pz);
      K.put('stone', rg, ST2);
    }
    for (const cx of [-7.35, -2.5, 2.5, 7.35]) {
      K.cyl('stone', 0.3, 0.34, 2.5, X + cx, Y + P + 0.3, pz + 0.3, 14, '#d4c0a8');
      K.box('stone', 0.9, 0.3, 0.9, X + cx, Y + P, pz + 0.3, 0, ST2);
      K.box('stone', 0.95, 0.4, 0.95, X + cx, Y + P + 2.8, pz + 0.3, 0, ST2);
    }
    for (const sx of [-1, 1]) K.box('stone', 0.9, GH, PR, X + sx * (CW / 2 - 0.45), Y + P, fz + PR / 2, 0, ST);
    K.box('stone', CW, P, PR, X, Y, fz + PR / 2, 0, DK);
    K.box('stone', CW, UH, PR, X, Y + P + GH, fz + PR / 2, 0, ST);
    K.box('stone', CW + 0.24, 0.34, PR + 0.24, X, Y + P + GH - 0.12, fz + PR / 2, 0, ST2);
    K.box('stone', CW + 0.5, 0.42, PR + 0.5, X, yT - 0.42, fz + PR / 2 + 0.12, 0, ST2);
    // doors in the loggia's back wall, tile panels above them, a tile frieze across the bay
    for (const ax of [-5, 0, 5]) {
      K.box('wood', 1.9, 3.3, 0.12, X + ax, Y + P, fz + 0.06, 0, '#3a2618');
      K.box('stone', 2.4, 0.3, 0.2, X + ax, Y + P + 3.3, fz + 0.1, 0, ST2);
      tiles.push(new T.PlaneGeometry(2.2, 1.0).translate(X + ax, Y + P + 4.1, fz + 0.03));
    }
    tiles.push(new T.PlaneGeometry(CW - 1.2, 0.62).translate(X, Y + P + GH - 0.55, pz + 0.02));
    tiles.push(new T.PlaneGeometry(CW - 1.2, 0.5).translate(X, yT - 0.8, pz + 0.02));
    for (const ax of [-5, 0, 5]) {
      const uy = Y + P + GH + 0.6;
      glass.push(new T.PlaneGeometry(2.0, 2.3).translate(X + ax, uy + 1.15, pz + 0.02));
      frames.push(new T.BoxGeometry(0.09, 2.3, 0.06).translate(X + ax, uy + 1.15, pz + 0.05), new T.BoxGeometry(2.0, 0.09, 0.06).translate(X + ax, uy + 2.3, pz + 0.05));
      const ls = new T.Shape();
      const lp = ptArchPts(2.0, 2.3, 0.8);
      ls.moveTo(-1.0, 2.3);
      for (const [px, py] of lp) ls.lineTo(px, py);
      ls.closePath();
      tiles.push(new T.ShapeGeometry(ls, 6).translate(X + ax, uy, pz + 0.02));
      const r2 = ptShape(2.0, 2.3, 0.8, 0.26, 0);
      r2.holes.push(ptPath(2.0, 2.3, 0.8, 0));
      surround.push(new T.ExtrudeGeometry(r2, { depth: 0.14, bevelEnabled: false, curveSegments: 6 }).translate(X + ax, uy, pz));
      lintels.push(new T.BoxGeometry(2.5, 0.14, 0.34).translate(X + ax, uy - 0.07, pz + 0.17));
    }
    // steps and cheek walls, lamps
    const NS = 8;
    for (let i = 0; i < NS; i++) K.box('stone', 13, (P * (NS - i)) / NS, 0.42, X, Y, pz + 0.21 + i * 0.42, 0, i % 2 ? '#a8a092' : '#b0a898');
    for (const sx of [-1, 1]) {
      K.box('stone', 0.9, P + 0.55, NS * 0.42, X + sx * 6.95, Y, pz + (NS * 0.42) / 2, 0, DK);
      K.cyl('lead', 0.07, 0.09, 2.6, X + sx * 6.95, Y + P + 0.55, pz + NS * 0.42 - 0.4, 8, '#1a1a1a');
      K.box('lead', 0.42, 0.62, 0.42, X + sx * 6.95, Y + P + 3.1, pz + NS * 0.42 - 0.4, 0, '#22221e');
    }
    // eaves: a deep soffit on carved brackets, the hipped tile roof; the entrance bay under its own hip
    K.box('wood', W + 3.6, 0.28, D + 3.6, X, yT + 0.3, Z, 0, WD);
    K.box('wood', CW + 3.6, 0.28, PR + 1.8, X, yT + 0.3, fz + (PR + 1.8) / 2, 0, WD);
    for (let x = -W / 2 - 1.2; x <= W / 2 + 1.2; x += 1.45) {
      const inBay = Math.abs(x) < CW / 2 + 1.2;
      K.box('wood', 0.2, 0.5, 1.7, X + x, yT - 0.2, (inBay ? pz : fz) + 0.85, 0, WD);
      K.box('wood', 0.2, 0.5, 1.7, X + x, yT - 0.2, Z - D / 2 - 0.85, 0, WD);
    }
    for (let z = -D / 2 - 1.2; z <= D / 2 + 1.2; z += 1.45)
      for (const sx of [-1, 1]) K.box('wood', 1.7, 0.5, 0.2, X + sx * (W / 2 + 0.85), yT - 0.2, Z + z, 0, WD);
    K.gable('tile', W + 3.0, D + 3.0, 5.4, X, yT + 0.58, Z, 0, '#b8644a', 0.42);
    K.gable('tile', 12.2, CW + 3.0, 4.6, X, yT + 0.58, fz + 0.4, Math.PI / 2, '#b8644a', 0.5);
    // flagpole on the roof of the entrance bay
    K.cyl('lead', 0.06, 0.09, 5.4, X, yT + 3.5, fz + 3.2, 8, '#d8d4cc');
    const put = (mat, list, col) => {
      for (const g of list) K.put(mat, g, col);
    };
    put('stone', surround, '#d8c6ae');
    put('stone', lintels, ST2);
    put('glass', glass, '#ffffff');
    put('frame', frames, FR);
    put('izn', tiles, '#ffffff');
    const glassM = M && M.glass ? M.glass : new T.MeshStandardMaterial({ color: '#1a1e22', roughness: 0.08, metalness: 0.6 });
    K.flush({ mat: { glass: glassM, izn: tileMat(), frame: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) } });
    return { yT, fz, pz, flag: [X, yT + 8.7, fz + 3.2], steps: [X, Y, pz, NS * 0.42, P] };
  }

  /* kawara: grey fired-clay roof tiles laid in rounded rows (2.4 m per repeat) */
  let KAWARA = null;
  function kawaraMat() {
    if (KAWARA && KAWARA.__T === T) return KAWARA;
    const S = 512, c = mkCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
    const cb = mkCanvas(S, S), gb = cb.getContext('2d', { willReadFrequently: true });
    const img = g.createImageData(S, S), bim = gb.createImageData(S, S);
    const D = img.data, B = bim.data;
    const cw = 64, rh = 64;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const col = Math.floor(x / cw), row = Math.floor(y / rh);
        const u = (x % cw) / cw, v = (y % rh) / rh;
        // rounded pan: bright crown, dark gutters; the lower lip of each tile throws a shadow
        const crown = Math.sin(Math.PI * u);
        const lip = sstep(0.86, 0.98, v);
        const tone = 0.9 + hh(col * 13.1 + row * 7.7) * 0.16;
        const gr = hh(x * 3.1 + y * 17.3);
        let k = (0.62 + 0.38 * Math.pow(crown, 0.7)) * tone * (1 - lip * 0.28) + (gr - 0.5) * 0.05;
        const i4 = (y * S + x) * 4;
        D[i4] = clamp(k * 0.78) * 255;
        D[i4 + 1] = clamp(k * 0.79) * 255;
        D[i4 + 2] = clamp(k * 0.82) * 255;
        D[i4 + 3] = 255;
        const hgt = clamp(0.25 + 0.6 * crown - lip * 0.18 + v * 0.1);
        B[i4] = B[i4 + 1] = B[i4 + 2] = hgt * 255;
        B[i4 + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    gb.putImageData(bim, 0, 0);
    const map = new T.CanvasTexture(c), bump = new T.CanvasTexture(cb);
    map.colorSpace = T.SRGBColorSpace;
    for (const t of [map, bump]) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(1 / 2.4, 1 / 2.4);
      t.anisotropy = 4;
    }
    const m = new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.5, roughness: 0.78, vertexColors: true });
    m.__T = T;
    KAWARA = m;
    return m;
  }
  /* tile courses run down each roof slope: u along the eaves, v down the fall of the roof */
  function roofUV(meshes) {
    for (const m of meshes || []) {
      if (!KAWARA || m.material !== KAWARA) continue;
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      if (!uv || !n) continue;
      for (let i = 0; i < p.count; i++) {
        const ny = n.getY(i);
        let dx = n.getX(i), dz = n.getZ(i);
        const l = Math.hypot(dx, dz);
        if (l < 0.05 || ny < 0.2) continue;
        dx /= l;
        dz /= l;
        const x = p.getX(i), z = p.getZ(i);
        uv.setXY(i, -x * dz + z * dx, (x * dx + z * dz) / ny);
      }
      uv.needsUpdate = true;
    }
  }
  /* a Tokyo house: dark cedar walls, plaster above, a tile skirt round a two-storey house, a hipped,
     hip-and-gable or gabled kawara roof with deep eaves and a ridge; shoji windows when near */
  function jHouse(K, x, y, z, ry, w, d, o = {}) {
    const P = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    const wood = o.wood || '#3e342a', plas = o.plaster || '#aaa292', tile = o.tile || '#8a8c90';
    const h1 = 2.9;
    let top = y + h1, tw = w, td = d;
    K.box('wood', w, h1, d, x, y, z, ry, wood);
    if (o.two) {
      // the skirt roof (hisashi) round the ground floor, then the set-back upper storey
      for (const s of [-1, 1]) {
        let a, b;
        [a, b] = P(0, s * (d / 2 + 0.45));
        const g1 = new T.BoxGeometry(w + 1.1, 0.09, 1.15);
        g1.rotateX(s * 0.36);
        g1.rotateY(ry);
        g1.translate(a, top - 0.05, b);
        K.put('kawara', g1, tile);
        [a, b] = P(s * (w / 2 + 0.45), 0);
        const g2 = new T.BoxGeometry(1.15, 0.09, d + 1.1);
        g2.rotateZ(-s * 0.36);
        g2.rotateY(ry);
        g2.translate(a, top - 0.05, b);
        K.put('kawara', g2, tile);
      }
      tw = w * 0.92;
      td = d * 0.82;
      K.box(o.upWood ? 'wood' : 'plaster', tw, 2.6, td, x, top, z, ry, o.upWood ? wood : plas);
      top += 2.6;
    }
    // roof: long side along local x
    let rw = tw + 1.3, rd = td + 1.5, rr = ry;
    if (rd > rw) {
      [rw, rd] = [rd, rw];
      rr = ry + Math.PI / 2;
    }
    const kind = o.roof || 'hip';
    const hip = kind === 'gable' ? 0 : kind === 'irimoya' ? ((rd + 0.6) / (rw + 0.6)) * 0.55 : (rd + 0.6) / (rw + 0.6);
    const rh = rd * 0.27;
    K.gable('kawara', rw, rd, rh, x, top - 0.25, z, rr, tile, Math.min(0.98, hip));
    // ridge
    const rl = (rw + 0.6) * (1 - Math.min(0.98, hip)) + 0.3;
    if (rl > 0.6) {
      const rg = new T.BoxGeometry(rl, 0.3, 0.34);
      rg.rotateY(rr);
      rg.translate(x, top - 0.25 + rh + 0.05, z);
      K.put('kawara', rg, '#5a5c62');
      if (kind === 'irimoya')
        for (const s of [-1, 1]) {
          // the little gable at each end of a hip-and-gable roof
          const tri = new T.Shape();
          const gw = rd * 0.34;
          tri.moveTo(-gw, 0);
          tri.lineTo(gw, 0);
          tri.lineTo(0, rh * 0.36);
          tri.closePath();
          const tg = new T.ShapeGeometry(tri);
          tg.rotateY(Math.PI / 2);
          tg.translate(s * (rl / 2 - 0.1), top - 0.25 + rh * 0.66, 0);
          tg.rotateY(rr);
          tg.translate(x, 0, z);
          K.put('wood', tg, '#2e2822');
        }
    }
    if (o.near) {
      // shoji and glass: pale panels with dark frames on the long walls
      for (const s of [-1, 1])
        for (let k = 0; k < Math.max(1, Math.floor(w / 2.6)); k++) {
          const lx = -w / 2 + (k + 0.5) * (w / Math.max(1, Math.floor(w / 2.6)));
          let a, b;
          [a, b] = P(lx, s * (d / 2 + 0.02));
          K.box('plaster', 1.5, 1.1, 0.06, a, y + 1.0, b, ry, hh(x * 0.3 + k + s) < 0.4 ? '#2a2a2c' : '#cfc6b0');
          K.box('wood', 1.6, 0.07, 0.1, a, y + 2.1, b, ry, '#1e1a16');
          if (o.two) {
            [a, b] = P(lx * 0.92, s * (td / 2 + 0.02));
            K.box('plaster', 1.3, 1.0, 0.06, a, y + h1 + 0.9, b, ry, hh(z * 0.3 + k + s) < 0.5 ? '#26282a' : '#d4ccb6');
            K.box('wood', 1.5, 0.5, 0.06, a, y + h1 + 0.9, b + 0.0, ry, '#2a221a');
          }
        }
    }
  }
  /* shitamachi: lanes of tile-roofed houses, dense near the camera in full detail, instanced far off */
  function tokyoTown(w, o) {
    const R = W3.rng(o.seed || 5);
    const ang = o.ang || 0, ca = Math.cos(ang), sa = Math.sin(ang);
    const toW = (lx, lz) => [ca * lx + sa * lz, -sa * lx + ca * lz];
    const cam = o.cam, nearR = o.nearR || 150, farR = o.farR || 900;
    const K = Arch(w);
    const far = [];
    const woods = ['#3e342a', '#4a3e32', '#2e2822', '#443a30', '#36302a'];
    const plas = ['#aaa292', '#9a9486', '#b4ac9a', '#8e887a'];
    const tiles = ['#9a9ca0', '#8a8c92', '#7e8086', '#a2a4a8', '#8e9298', '#6e7478', '#7a6a5c', '#94969a'];
    const lane = 3.4, depth = 10.5;
    let nNear = 0;
    for (let gz = -farR; gz < (o.z1 || 40); gz += 2 * depth + lane) {
      const main = Math.abs(((gz / (2 * depth + lane)) | 0) % 5) === 0;
      for (const row of [0, 1]) {
        const lzc = gz + lane / 2 + depth / 2 + row * depth;
        let lx = -farR - R() * 8;
        while (lx < farR) {
          if (Math.abs(((lx + farR) % 120)) < (main ? 9 : 6)) {
            lx += main ? 9 : 6;
            continue;
          }
          const lw = 5.5 + R() * 5.5;
          const cx = lx + lw / 2;
          lx += lw + 0.4 + R() * 0.9;
          const [x, z] = toW(cx, lzc);
          const dx = x - cam[0], dz = z - cam[1];
          const dist = Math.hypot(dx, dz);
          if (dist > farR) continue;
          if (o.avoid && o.avoid(x, z, lw / 2 + 5)) continue;
          if (dist > 12 && Math.abs(Math.atan2(dx, -dz)) > (o.wedge || 1.6)) continue;
          if (R() < 0.06) continue;
          const d = depth - 1.2 - R() * 2.5;
          const zz = z + (row ? -1 : 1) * (depth - d) * 0.5 * ca;
          const two = R() < (dist < 300 ? 0.45 : 0.4);
          const tile = tiles[Math.floor(R() * tiles.length)];
          const wd = woods[Math.floor(R() * woods.length)];
          const pl = plas[Math.floor(R() * plas.length)];
          const rk = R();
          if (dist < nearR) {
            jHouse(K, x, (o.h ? o.h(x, zz) : 0) - 0.05, zz, ang, lw, d, { two, tile, wood: wd, plaster: pl, roof: rk < 0.5 ? 'hip' : rk < 0.85 ? 'irimoya' : 'gable', near: dist < 55, upWood: R() < 0.4 });
            nNear++;
          } else far.push({ x, z: zz, w: lw, d, h: two ? 5.6 : 3.0, tile, wood: two ? pl : wd, rot: ang });
        }
      }
    }
    roofUV(K.flush({ mat: { kawara: kawaraMat() } }));
    // far houses: an instanced wall box and an instanced hipped roof
    if (far.length) {
      const box = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      const wm = new T.InstancedMesh(box, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), far.length);
      const s = new T.Shape();
      s.moveTo(-0.5, 0);
      s.lineTo(0.5, 0);
      s.lineTo(0, 1);
      s.closePath();
      const rg = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      rg.translate(0, 0, -0.5);
      rg.rotateY(Math.PI / 2);
      const p = rg.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.99) p.setX(i, p.getX(i) * 0.45);
      rg.computeVertexNormals();
      const rm = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), far.length);
      const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color();
      far.forEach((b, i) => {
        const y0 = o.h ? o.h(b.x, b.z) - 0.1 : 0;
        q.setFromAxisAngle(up, b.rot);
        m4.compose(new T.Vector3(b.x, y0, b.z), q, new T.Vector3(b.w, b.h, b.d));
        wm.setMatrixAt(i, m4);
        wm.setColorAt(i, c.set(b.wood).multiplyScalar(0.7));
        m4.compose(new T.Vector3(b.x, y0 + b.h - 0.2, b.z), q, new T.Vector3(b.w + 1.3, b.d * 0.3, b.d + 1.5));
        rm.setMatrixAt(i, m4);
        rm.setColorAt(i, c.set(b.tile).multiplyScalar(0.5 + hh(i * 3.7) * 0.22));
      });
      wm.castShadow = wm.receiveShadow = rm.castShadow = rm.receiveShadow = true;
      w.scene.add(wm, rm);
    }
    return { nNear, nFar: far.length };
  }

  /* a blizzard: flakes driven almost level by the wind, streaked by their speed, thick near the lens
     and thinning into a white veil further off */
  function blizzard(world, o = {}) {
    const n = o.count || 6000;
    const c = new T.Color(o.col || '#d8dde6');
    const wind = o.wind || 11, fall = o.fall || 2.2;
    const ang = Math.atan2(fall, wind);
    const near = o.near || 2, far = o.far || 70;
    W3.particles(world, {
      count: n,
      tex: 'spark',
      order: 20,
      soft: 0,
      fn: (i, t, out) => {
        const cam = world.camera.position;
        // depth in front of the camera (biased near), lateral spread grows with depth
        const dz = near + Math.pow(hh(i * 2.2), 1.7) * (far - near);
        const span = dz * 1.2 + 6;
        const ox = ((hh(i * 1.1) * 2 - 1) * span + wind * t * (1 + hh(i * 7) * 0.4)) % (span * 2);
        const px = ((ox + span * 3) % (span * 2)) - span;
        const h = dz * 0.5 + 4;
        const oy = ((hh(i * 3.3) * 2 * h - fall * t * (1 + hh(i * 5) * 0.5)) % (2 * h) + 2 * h) % (2 * h) - h;
        const dir = o.dir || [0, -1];
        out.x = cam.x + dir[0] * dz - dir[1] * px;
        out.z = cam.z + dir[1] * dz + dir[0] * px;
        out.y = cam.y + oy;
        const sz = (o.size || 0.045) * (0.6 + hh(i * 9) * 0.8);
        const streak = o.streak || 4;
        out.w = sz * streak;
        out.h = sz;
        const v = (o.bright || 0.7) * (0.55 + 0.45 * hh(i * 13)) * clamp(1.25 - dz / far);
        out.r = c.r * v;
        out.g = c.g * v;
        out.b = c.b * v;
        out.a = 0.75;
        out.rot = -ang;
      },
    });
  }

  /* a harvested field seen close: straw stubble in drill rows over dry soil, litter (2 m per repeat) */
  let STUBBLE = null;
  function stubbleMat() {
    if (STUBBLE && STUBBLE.__T === T) return STUBBLE;
    const S = 512, c = mkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#8a7a58';
    g.fillRect(0, 0, S, S);
    const R = W3.rng(21);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${100 + R() * 40 | 0},${84 + R() * 30 | 0},${56 + R() * 20 | 0},0.5)`;
      g.fillRect(R() * S, R() * S, 2 + R() * 6, 2 + R() * 6);
    }
    for (let row = 0; row < 11; row++) {
      const y0 = (row + 0.5) * (S / 11);
      for (let i = 0; i < 260; i++) {
        const x = R() * S, y = y0 + (R() - 0.5) * 10;
        const v = 170 + R() * 60;
        g.fillStyle = `rgba(${v | 0},${v * 0.86 | 0},${v * 0.55 | 0},0.95)`;
        g.fillRect(x, y, 2 + R() * 2, 2 + R() * 3);
      }
    }
    g.lineWidth = 1.5;
    for (let i = 0; i < 700; i++) {
      const x = R() * S, y = R() * S, a = R() * Math.PI, l = 8 + R() * 22;
      const v = 190 + R() * 50;
      g.strokeStyle = `rgba(${v | 0},${v * 0.88 | 0},${v * 0.6 | 0},0.8)`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${60 + R() * 30 | 0},${90 + R() * 40 | 0},${40 + R() * 20 | 0},0.7)`;
      g.beginPath();
      g.arc(R() * S, R() * S, 2 + R() * 5, 0, TAU);
      g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    const m = new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.5, roughness: 1 });
    m.__T = T;
    STUBBLE = m;
    return m;
  }
  /* a stook: eight sheaves of wheat stood up in two leaning rows, ears at the top */
  function stookGeo() {
    // a sheaf: cut butts splayed at the foot, the band, the ears spread in a loose brush at the top
    const prof = [[0.001, 0], [0.16, 0.01], [0.13, 0.3], [0.09, 0.5], [0.1, 0.6], [0.2, 0.84], [0.17, 1.0], [0.001, 1.08]].map(([r, y]) => new T.Vector2(r, y));
    const parts = [];
    for (let k = 0; k < 10; k++) {
      const sh = new T.LatheGeometry(prof, 6);
      const side = k % 2 ? 1 : -1, along = (Math.floor(k / 2) - 2) * 0.22;
      sh.scale(1, 1.0 + hh(k * 3.1) * 0.15, 0.85);
      sh.rotateX(-side * (0.3 + hh(k * 7.3) * 0.08));
      sh.rotateZ((hh(k * 5.3) - 0.5) * 0.18);
      sh.translate(along + (hh(k * 9.1) - 0.5) * 0.06, 0, side * 0.26);
      parts.push(sh);
    }
    return W3.mergeColor(parts, (i) => ['#a8894e', '#9c804a', '#b39456', '#a48a50', '#94784a'][i % 5]);
  }
  /* a field of stooks in rows: [x, z] list; ground from world.height */
  function stooks(world, list) {
    const geo = stookGeo();
    const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), list.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    list.forEach(([x, z], i) => {
      const y = world.height ? world.height(x, z) - 0.05 : 0;
      q.setFromAxisAngle(up, 0.1 + (hh(i * 7.7) - 0.5) * 0.4);
      const s = 0.95 + hh(i * 3.9) * 0.15;
      m4.compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s, s));
      m.setMatrixAt(i, m4);
    });
    m.castShadow = m.receiveShadow = true;
    world.scene.add(m);
    return m;
  }

  /* stooks as crossed cards painted stalk by stalk: straw splayed at the foot, the ears in a brush */
  let STOOKT = null;
  function stookTex() {
    if (STOOKT && STOOKT.__T === T) return STOOKT;
    const S = 256, c = mkCanvas(S, S), g = c.getContext('2d');
    const R = W3.rng(17);
    g.lineCap = 'round';
    const straw = (x0, y0, x1, y1, w, v) => {
      g.strokeStyle = `rgb(${v * 0.86 | 0},${v * 0.7 | 0},${v * 0.4 | 0})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + (R() - 0.5) * 8, (y0 + y1) / 2, x1, y1);
      g.stroke();
    };
    // stalks: from a splayed foot up to the waist, then fanning into the heads
    for (let i = 0; i < 520; i++) {
      const s = R() * 2 - 1;
      const xb = 128 + s * 96 + (R() - 0.5) * 10, yb = 250 - R() * 6;
      const xw = 128 + s * 26 + (R() - 0.5) * 6, yw = 150 + R() * 10;
      const xt = 128 + s * 48 + (R() - 0.5) * 20, yt = 64 + R() * 30;
      const shade = 0.55 + 0.45 * (0.5 + 0.5 * s) * 0.8 + R() * 0.2;
      const v = (150 + R() * 70) * shade;
      straw(xb, yb, xw, yw, 1.4 + R(), v);
      straw(xw, yw, xt, yt, 1.2 + R() * 0.8, v * 1.05);
    }
    // the band round each sheaf, and the ears: short plump strokes massed at the top
    g.fillStyle = 'rgba(60,44,24,0.8)';
    g.fillRect(100, 150, 56, 5);
    for (let i = 0; i < 420; i++) {
      const a = R() * Math.PI, r = R();
      const x = 128 + Math.cos(a) * r * 62, y = 78 - Math.sin(a) * r * 44 + R() * 22;
      const v = 170 + R() * 70;
      g.fillStyle = `rgb(${v * 0.88 | 0},${v * 0.74 | 0},${v * 0.42 | 0})`;
      g.save();
      g.translate(x, y);
      g.rotate(-Math.PI / 2 + (x - 128) / 90 + (R() - 0.5) * 0.6);
      g.beginPath();
      g.ellipse(0, 0, 6 + R() * 4, 1.8 + R(), 0, 0, TAU);
      g.fill();
      g.restore();
    }
    // the dark tunnel down the middle
    const gr = g.createLinearGradient(0, 150, 0, 250);
    gr.addColorStop(0, 'rgba(40,30,16,0)');
    gr.addColorStop(1, 'rgba(40,30,16,0.75)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(116, 150);
    g.lineTo(140, 150);
    g.lineTo(150, 252);
    g.lineTo(106, 252);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.__T = T;
    STOOKT = t;
    return t;
  }
  function stookCards(world, list) {
    const tex = stookTex();
    const a = new T.PlaneGeometry(1.5, 1.5).translate(0, 0.72, 0);
    const b = a.clone().rotateY(Math.PI / 2).scale(0.8, 1, 1);
    const geo = W3.mergeGeos([a, b]);
    const mat = new T.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: T.DoubleSide, roughness: 1 });
    const m = new T.InstancedMesh(geo, mat, list.length);
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: 0.45 });
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    list.forEach(([x, z], i) => {
      const y = world.height ? world.height(x, z) - 0.04 : 0;
      q.setFromAxisAngle(up, (hh(i * 7.7) - 0.5) * 0.9);
      const s = 0.9 + hh(i * 3.9) * 0.2;
      m4.compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s * (0.92 + hh(i * 5.3) * 0.16), s));
      m.setMatrixAt(i, m4);
    });
    m.castShadow = m.receiveShadow = true;
    world.scene.add(m);
    return m;
  }

  /* olive foliage: sprays of narrow leaves, dark grey-green above, silver beneath */
  let OLIVET = null;
  function oliveLeafTex() {
    if (OLIVET && OLIVET.__T === T) return OLIVET;
    const S = 256, c = mkCanvas(S, S), g = c.getContext('2d');
    const R = W3.rng(33);
    for (let s = 0; s < 15; s++) {
      // a twig with leaves in opposite pairs
      const x0 = 30 + R() * 196, y0 = 30 + R() * 196, a = R() * TAU, len = 60 + R() * 60;
      g.strokeStyle = 'rgba(70,60,44,1)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len);
      g.stroke();
      for (let k = 0; k < 9; k++) {
        const u = 0.12 + (k / 9) * 0.88;
        const px = x0 + Math.cos(a) * len * u, py = y0 + Math.sin(a) * len * u;
        for (const sd of [-1, 1]) {
          const la = a + sd * (0.55 + R() * 0.35);
          const ll = 13 + R() * 9;
          const silver = R() < 0.45;
          const v = silver ? 150 + R() * 40 : 70 + R() * 30;
          g.fillStyle = silver ? `rgb(${v * 0.9 | 0},${v | 0},${v * 0.82 | 0})` : `rgb(${v * 0.78 | 0},${v | 0},${v * 0.62 | 0})`;
          g.save();
          g.translate(px + Math.cos(la) * ll * 0.5, py + Math.sin(la) * ll * 0.5);
          g.rotate(la);
          g.beginPath();
          g.ellipse(0, 0, ll * 0.5, 2.1 + R() * 0.8, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.__T = T;
    OLIVET = t;
    return t;
  }
  /* an old olive: a squat, twisted, split trunk, limbs spreading low, a broken open crown of sprays */
  function oliveGeo(seed) {
    const R = W3.rng(seed || 3);
    const wood = [], leaves = [];
    const seg = (a, b, r0, r1) => {
      const d = new T.Vector3().subVectors(b, a);
      const len = d.length();
      const cg = new T.CylinderGeometry(r1, r0, len * 1.04, 9, 3);
      const p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const ang = Math.atan2(z, x);
        // fluted, gnarled bark: lobes round the stem that wander up it
        const k = 1 + 0.16 * Math.sin(ang * 3 + y * 2.1 + seed) + 0.08 * Math.sin(ang * 7 - y * 3.3);
        p.setXYZ(i, x * k, y, z * k);
      }
      cg.computeVertexNormals();
      cg.translate(0, len / 2, 0);
      cg.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
      cg.translate(a.x, a.y, a.z);
      wood.push(cg);
    };
    const limb = (a, dir, len, r, depth) => {
      let p = a.clone(), dv = dir.clone();
      const n = 3;
      for (let i = 0; i < n; i++) {
        dv.add(new T.Vector3((R() - 0.5) * 0.7, (R() - 0.3) * 0.4, (R() - 0.5) * 0.7)).normalize();
        const q = p.clone().addScaledVector(dv, len / n);
        const r1 = r * (1 - (0.35 * (i + 1)) / n);
        seg(p, q, r * (1 - (0.35 * i) / n), r1);
        p = q;
      }
      if (depth > 0) {
        const nb = 3;
        for (let k = 0; k < nb; k++) {
          const d2 = dv.clone().add(new T.Vector3((R() - 0.5) * 1.5, 0.1 + R() * 0.45, (R() - 0.5) * 1.5)).normalize();
          limb(p, d2, len * (0.55 + R() * 0.2), r * 0.6, depth - 1);
        }
      }
      if (depth <= 1) {
        // foliage: a dense spray of cards round the twig, hanging a little, massing into clumps
        const nc = depth === 0 ? 16 : 7;
        for (let k = 0; k < nc; k++) {
          const q = new T.PlaneGeometry(1.2 + R() * 0.7, 1.0 + R() * 0.6);
          q.rotateX(R() * TAU);
          q.rotateY(R() * TAU);
          q.rotateZ(R() * TAU);
          q.translate(p.x + (R() - 0.5) * 2.0, p.y + (R() - 0.6) * 1.2, p.z + (R() - 0.5) * 2.0);
          leaves.push(q);
        }
      }
    };
    // the bole: short, thick, leaning, split into two or three stems
    const base = new T.Vector3(0, 0, 0);
    const lean = new T.Vector3((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5).normalize();
    const top = base.clone().addScaledVector(lean, 1.1 + R() * 0.5);
    seg(base.clone().add(new T.Vector3(0, -0.3, 0)), top, 0.55, 0.42);
    const ns = 2 + Math.floor(R() * 2);
    for (let k = 0; k < ns; k++) {
      const a = (k / ns) * TAU + R();
      const d = new T.Vector3(Math.cos(a) * 0.9, 0.9 + R() * 0.4, Math.sin(a) * 0.9).normalize();
      limb(top.clone().add(new T.Vector3(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15)), d, 1.7 + R() * 0.6, 0.3, 2);
    }
    const wg = W3.mergeColor(wood, () => '#6a5e50');
    const lg = W3.mergeGeos(leaves);
    return { wg, lg };
  }
  /* olives at [x, y, z, scale, rot] */
  function oliveTrees(world, list, o = {}) {
    const vars = [0, 1, 2].map((k) => oliveGeo((o.seed || 5) + k * 17));
    const lt = oliveLeafTex();
    const wm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const lm = new T.MeshStandardMaterial({ map: lt, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.85, color: o.leafTint || '#c8ccb8', emissive: new T.Color(o.glow || '#1c1e18') });
    const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lt, alphaTest: 0.42 });
    vars.forEach((v, k) => {
      const L = list.filter((_, i) => i % 3 === k);
      if (!L.length) return;
      const wi = new T.InstancedMesh(v.wg, wm, L.length), li = new T.InstancedMesh(v.lg, lm, L.length);
      li.customDepthMaterial = dm;
      L.forEach((p, i) => {
        const m = new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), p[4] == null ? hh(i * 3.3 + k) * TAU : p[4]), new T.Vector3(p[3] || 1, (p[3] || 1) * 0.92, p[3] || 1));
        wi.setMatrixAt(i, m);
        li.setMatrixAt(i, m);
      });
      wi.castShadow = li.castShadow = true;
      wi.receiveShadow = li.receiveShadow = true;
      world.scene.add(wi, li);
    });
  }

  /* @@END@@ */
})();
