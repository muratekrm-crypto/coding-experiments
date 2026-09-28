/* WW2 Chronicle — 3D people for wide shots: a low-poly skinned MakeHuman body (CC0)
   dressed as soldiers or civilians, animated procedurally (walk, run, aim, kneel, stand,
   carry, wave), with helmets, caps, rifles and packs. Used by the 3D world kits. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null, BODY = null;

  // uniform palettes: [tunic, trousers, boots, helmet]
  const ARMY = {
    de: { tunic: '#4c4e44', trousers: '#44463e', boots: '#15130f', helmet: 'de', helmetCol: '#3e4238', skin: '#b89078' },
    su: { tunic: '#5a5a40', trousers: '#4e4e38', boots: '#16130e', helmet: 'su', helmetCol: '#3e4830', skin: '#b89078' },
    us: { tunic: '#565240', trousers: '#4a4636', boots: '#2a2016', helmet: 'us', helmetCol: '#44472e', skin: '#b89078' },
    uk: { tunic: '#5e5640', trousers: '#5a523c', boots: '#16130e', helmet: 'uk', helmetCol: '#4a4a36', skin: '#b89078' },
    jp: { tunic: '#6a6040', trousers: '#645a3c', boots: '#2a2216', helmet: 'jp', helmetCol: '#56553a', skin: '#b8966e' },
    fi: { tunic: '#c4c8cc', trousers: '#b8bcc0', boots: '#1a1612', helmet: 'fi_cap', helmetCol: '#d0d4d8', skin: '#b89078' },
    fr: { tunic: '#6a6450', trousers: '#5e5846', boots: '#16130e', helmet: 'fr', helmetCol: '#4a4c40', skin: '#b89078' },
    it: { tunic: '#6a6448', trousers: '#5e5840', boots: '#16130e', helmet: 'it', helmetCol: '#4e5040', skin: '#b89078' },
    pl: { tunic: '#58563e', trousers: '#4e4c38', boots: '#16130e', helmet: 'pl', helmetCol: '#44463a', skin: '#b89078' },
    civ: { tunic: '#2a2a2e', trousers: '#26262a', boots: '#141414', helmet: 'none', helmetCol: '#222', skin: '#b89078' },
    civw: { tunic: '#3a3036', trousers: '#2e2a2e', boots: '#141414', helmet: 'none', helmetCol: '#222', skin: '#c49a84', dress: true },
    worker: { tunic: '#3a3c40', trousers: '#2e3034', boots: '#141414', helmet: 'cap', helmetCol: '#2a2a2c', skin: '#b89078' },
    sailor: { tunic: '#1c2236', trousers: '#1c2236', boots: '#101010', helmet: 'sailor', helmetCol: '#e0e0e0', skin: '#b89078' },
  };
  W3.ARMY = ARMY;
  const FROM_ID = { soldier_de: 'de', soldier_su: 'su', soldier_us: 'us', soldier_uk: 'uk', soldier_jp: 'jp', soldier_fi: 'fi', soldier_fr: 'fr', soldier_it: 'it', soldier_pl: 'pl', soldier_tr: 'uk' };
  W3.armyOf = (id) => FROM_ID[id] || (/woman|girl|mother/.test(id || '') ? 'civw' : /worker/.test(id || '') ? 'worker' : /sailor/.test(id || '') ? 'sailor' : /civil|refugee|crowd/.test(id || '') ? 'civ' : 'de');

  function boot() {
    if (BODY) return BODY;
    THREE = W3.T();
    const src = NF.B3 && NF.B3.body;
    if (!src) return null;
    const { meta, buf } = src;
    const sec = (k, T) => new T(buf, meta[k][0], meta[k][1]);
    const pos = sec('pos', Float32Array), idx = sec('idx', Uint16Array), si = sec('skinIndex', Uint8Array), sw = sec('skinWeight', Float32Array), region = sec('region', Uint8Array);
    // vertex normals of the base body
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    BODY = { meta, pos, idx, si, sw, region, normal: g.attributes.normal.array, geos: new Map() };
    return BODY;
  }
  // per-army geometry: inflated by region (loose uniforms), vertex colours, in metres
  function bodyGeo(army, pal) {
    const B = BODY;
    const gkey = pal ? JSON.stringify(pal) : army;
    if (B.geos.has(gkey)) return B.geos.get(gkey);
    const A = pal || ARMY[army] || ARMY.de;
    const n = B.pos.length / 3;
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    const cols = [new THREE.Color(A.skin), new THREE.Color(A.tunic), new THREE.Color(A.trousers), new THREE.Color(A.boots), new THREE.Color(A.skin), new THREE.Color(A.hair || '#1c1712')];
    const infl = [0, 0.32, 0.36, 0.18, 0, 0.08];
    for (let i = 0; i < n; i++) {
      const r = B.region[i];
      let d = infl[r];
      const y = B.pos[i * 3 + 1];
      // skirt / coat hem flare for dresses
      if (A.dress && r === 2 && y > -3.2) d += 0.8 * Math.max(0, Math.min(1, (0.8 - y) / 4));
      if (A.coat && r === 2 && y > -3.9) d += 0.34 * Math.max(0, Math.min(1, (0.8 - y) / 4.7));
      for (let k = 0; k < 3; k++) P[i * 3 + k] = (B.pos[i * 3 + k] + B.normal[i * 3 + k] * d) * 0.105; // dm -> m, ~1.75 m tall
      const c = A.coat && r === 2 && y > -3.9 ? cols[1] : cols[r];
      const v = 0.85 + 0.3 * W3.hash(i * 1.7);
      C[i * 3] = c.r * v;
      C[i * 3 + 1] = c.g * v;
      C[i * 3 + 2] = c.b * v;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(B.si), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(B.sw), 4));
    geo.setIndex(new THREE.BufferAttribute(B.idx, 1));
    geo.computeVertexNormals();
    // lift so the feet stand at y = 0
    let minY = 1e9;
    for (let i = 0; i < n; i++) minY = Math.min(minY, P[i * 3 + 1]);
    geo.userData.footY = minY;
    B.geos.set(gkey, geo);
    return geo;
  }

  // ------------------------------------------------------------------ gear
  function lathe(pts, seg = 20) {
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  }
  const GEAR = new Map();
  function gearGeo(kind) {
    if (GEAR.has(kind)) return GEAR.get(kind);
    let g = null;
    // helmets in head-bone space (metres); head bone origin ≈ jaw hinge, top of skull ≈ +0.16
    const r = 0.13;
    if (kind === 'de') g = lathe([[r + 0.045, -0.02], [r + 0.03, 0.02], [r + 0.012, 0.07], [r + 0.005, 0.12], [r - 0.04, 0.2], [0.001, 0.225]]);
    else if (kind === 'us' || kind === 'pl') g = lathe([[r + 0.03, 0.03], [r + 0.025, 0.1], [r - 0.03, 0.2], [0.001, 0.225], [r + 0.045, 0.03]]);
    else if (kind === 'uk') g = lathe([[r + 0.1, 0.07], [r + 0.08, 0.075], [r + 0.02, 0.1], [r - 0.03, 0.18], [0.001, 0.2]]);
    else if (kind === 'su') g = lathe([[r + 0.035, 0.02], [r + 0.03, 0.09], [r - 0.02, 0.19], [0.001, 0.215]]);
    else if (kind === 'jp' || kind === 'it' || kind === 'fr') g = lathe([[r + 0.03, 0.04], [r + 0.022, 0.11], [r - 0.03, 0.2], [0.001, 0.22]]);
    else if (kind === 'fi_cap' || kind === 'cap' || kind === 'sailor') g = lathe([[r + 0.012, 0.07], [r + 0.02, 0.13], [r - 0.02, 0.17], [0.001, 0.175]]);
    else if (kind === 'fedora') g = lathe([[0.15, 0.072], [0.146, 0.08], [0.104, 0.084], [0.1, 0.12], [0.095, 0.168], [0.062, 0.182], [0.022, 0.172], [0.001, 0.174]], 22);
    else if (kind === 'ushanka') g = lathe([[0.114, 0.0], [0.122, 0.08], [0.114, 0.16], [0.074, 0.205], [0.001, 0.21]], 18);
    else if (kind === 'headscarf') g = lathe([[0.102, -0.08], [0.108, 0.02], [0.105, 0.11], [0.072, 0.175], [0.001, 0.185]], 18);
    else if (kind === 'beret') g = lathe([[0.101, 0.095], [0.118, 0.13], [0.1, 0.158], [0.001, 0.163]], 18);
    else if (kind === 'kepi' || kind === 'flatcap') {
      const parts = [kind === 'kepi' ? lathe([[0.102, 0.065], [0.104, 0.15], [0.094, 0.166], [0.001, 0.166]], 18) : lathe([[0.104, 0.075], [0.114, 0.108], [0.098, 0.138], [0.001, 0.143]], 18)];
      const visor = new THREE.CylinderGeometry(0.09, 0.09, 0.01, 16, 1, false, -0.9, 1.8);
      visor.scale(1, 1, 0.62);
      visor.translate(0, kind === 'kepi' ? 0.07 : 0.078, 0.058);
      parts.push(visor);
      g = W3.mergeColor(parts, () => '#ffffff');
      g.deleteAttribute('color');
    }
    else if (kind === 'rifle') {
      const parts = [];
      const stock = new THREE.BoxGeometry(0.05, 0.1, 0.45);
      stock.translate(0, -0.02, -0.25);
      parts.push(stock);
      const body = new THREE.BoxGeometry(0.04, 0.05, 0.5);
      body.translate(0, 0, 0.2);
      parts.push(body);
      const barrel = new THREE.CylinderGeometry(0.011, 0.011, 0.55, 6);
      barrel.rotateX(Math.PI / 2);
      barrel.translate(0, 0.01, 0.7);
      parts.push(barrel);
      g = W3.mergeColor(parts, (i) => (i === 0 ? '#2a1c12' : '#141414'));
    } else if (kind === 'pack') {
      g = new THREE.BoxGeometry(0.3, 0.34, 0.14);
      g.translate(0, 0, -0.12);
    }
    GEAR.set(kind, g);
    return g;
  }

  // ------------------------------------------------------------------ one person
  function person(world, army, o = {}) {
    if (!boot()) return null;
    const A = o.pal || ARMY[army] || ARMY.de;
    const geo = bodyGeo(army, o.pal);
    const mat = o.mat || (world.personMat || (world.personMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })));
    const bones = BODY.meta.bones.map((b) => {
      const bone = new THREE.Bone();
      bone.name = b.name;
      return bone;
    });
    BODY.meta.bones.forEach((b, i) => {
      const h = b.head;
      if (b.parent < 0) bone_set(bones[i], h, null);
      else {
        bone_set(bones[i], h, BODY.meta.bones[b.parent].head);
        bones[b.parent].add(bones[i]);
      }
    });
    function bone_set(bone, h, ph) {
      const s = 0.105;
      if (!ph) bone.position.set(h[0] * s, h[1] * s, h[2] * s);
      else bone.position.set((h[0] - ph[0]) * s, (h[1] - ph[1]) * s, (h[2] - ph[2]) * s);
    }
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const root = bones[0];
    mesh.add(root);
    mesh.updateMatrixWorld(true); // bone world matrices must be current before the bind pose is taken
    mesh.bind(new THREE.Skeleton(bones));
    const holder = new THREE.Group();
    holder.add(mesh);
    mesh.position.y = -geo.userData.footY;
    const B = {};
    bones.forEach((b) => (B[b.name] = b));
    const rest = {};
    bones.forEach((b) => (rest[b.name] = b.position.clone()));
    // gear
    const gm = world.gearMat || (world.gearMat = new THREE.MeshStandardMaterial({ vertexColors: false, color: '#1c1c1a', roughness: 0.7, metalness: 0.3 }));
    let helmet = null;
    if (A.helmet && A.helmet !== 'none' && o.helmet !== false) {
      helmet = new THREE.Mesh(gearGeo(A.helmet), new THREE.MeshStandardMaterial({ color: A.helmetCol, roughness: 0.6, metalness: 0.25 }));
      helmet.castShadow = true;
      helmet.position.set(0, 0.005, 0.01);
      helmet.scale.set(1, 1, 1.12);
      B.head.add(helmet);
    }
    let rifle = null;
    if (o.rifle) {
      rifle = new THREE.Mesh(gearGeo('rifle'), world.rifleMat || (world.rifleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 })));
      rifle.castShadow = true;
      holder.add(rifle);
    }
    if (o.pack) {
      const pk = new THREE.Mesh(gearGeo('pack'), new THREE.MeshStandardMaterial({ color: A.trousers, roughness: 1 }));
      pk.position.set(0, 0.0, -0.02);
      pk.castShadow = true;
      B.chest.add(pk);
    }
    world.scene.add(holder);
    return { holder, mesh, B, rest, rifle, helmet, army, pose: o.pose || 'walk', phase: o.phase || 0 };
  }

  // ------------------------------------------------------------------ procedural poses
  const _v1 = () => new THREE.Vector3();
  function resetPose(P) {
    for (const k in P.B) {
      P.B[k].rotation.set(0, 0, 0);
      P.B[k].position.copy(P.rest[k]);
    }
    // arms from the A-pose down beside the body
    P.B['upperarm.L'].rotation.z = -0.72;
    P.B['upperarm.R'].rotation.z = 0.72;
  }
  function animate(P, t, speedFactor = 1) {
    resetPose(P);
    const B = P.B;
    const kind = P.pose;
    const ph = kind === 'run' ? t / 0.62 + P.phase : t / 1.05 + P.phase;
    const a = TAU * (ph % 1);
    const s = Math.sin(a), c = Math.cos(a);
    const set = (n, x, y, z) => {
      const b = B[n];
      if (!b) return;
      if (x != null) b.rotation.x += x;
      if (y != null) b.rotation.y += y;
      if (z != null) b.rotation.z += z;
    };
    if (kind === 'walk' || kind === 'march' || kind === 'run' || kind === 'advance') {
      const run = kind === 'run', adv = kind === 'advance';
      const amp = run ? 0.75 : adv ? 0.5 : 0.42;
      set('thigh.L', -amp * s - (run ? 0.25 : adv ? 0.25 : 0), 0, 0);
      set('thigh.R', amp * s - (run ? 0.25 : adv ? 0.25 : 0), 0, 0);
      set('shin.L', 0.15 + (run ? 1.3 : 0.75) * Math.max(0, c) + (adv ? 0.3 : 0), 0, 0);
      set('shin.R', 0.15 + (run ? 1.3 : 0.75) * Math.max(0, -c) + (adv ? 0.3 : 0), 0, 0);
      set('foot.L', -0.2 * Math.max(0, c), 0, 0);
      set('foot.R', -0.2 * Math.max(0, -c), 0, 0);
      B.root.position.y += (run ? 0.05 : 0.025) * Math.abs(c) - (adv ? 0.12 : 0);
      set('spine', run ? 0.32 : adv ? 0.35 : 0.06, 0.06 * s, 0);
      set('head', run ? -0.2 : adv ? -0.25 : -0.05, 0, 0);
      if (P.rifle) {
        // rifle held across the body (port arms)
        set('upperarm.L', -0.55, 0.2, 0.55);
        set('forearm.L', -1.35, 0, 0);
        set('upperarm.R', -0.35, -0.2, -0.45);
        set('forearm.R', -1.1, 0, 0);
      } else {
        set('upperarm.L', 0.4 * s * (run ? 1.6 : 1), 0, 0);
        set('upperarm.R', -0.4 * s * (run ? 1.6 : 1), 0, 0);
        set('forearm.L', run ? -1.2 : -0.25, 0, 0);
        set('forearm.R', run ? -1.2 : -0.25, 0, 0);
      }
    } else if (kind === 'aim') {
      set('thigh.L', -0.15, 0, 0.08);
      set('thigh.R', 0.12, 0, -0.08);
      set('spine', 0.05, 0.25, 0);
      set('chest', 0.05, 0.15, 0);
      set('head', 0.1, -0.35, 0);
      set('upperarm.L', -1.3, 0.2, 0.75);
      set('forearm.L', -0.25, 0, 0);
      set('upperarm.R', -0.85, -0.5, -0.2);
      set('forearm.R', -1.7, 0, 0);
    } else if (kind === 'kneel') {
      B.root.position.y -= 0.42;
      set('thigh.L', -1.45, 0, 0);
      set('shin.L', 1.45, 0, 0);
      set('thigh.R', 0.15, 0, 0);
      set('shin.R', 1.6, 0, 0);
      set('foot.R', 0.6, 0, 0);
      set('spine', 0.18, 0.25, 0);
      set('head', 0.05, -0.3, 0);
      set('upperarm.L', -1.3, 0.2, 0.75);
      set('forearm.L', -0.25, 0, 0);
      set('upperarm.R', -0.85, -0.5, -0.2);
      set('forearm.R', -1.7, 0, 0);
    } else if (kind === 'prone') {
      B.root.position.y -= 0.8;
      B.root.rotation.x = 1.45;
      set('head', -1.0, 0, 0);
      set('upperarm.L', -2.4, 0, 0.6);
      set('upperarm.R', -2.4, 0, -0.6);
      set('forearm.L', 0.5, 0, 0);
      set('forearm.R', 0.5, 0, 0);
    } else if (kind === 'sit' || kind === 'sit_talk' || kind === 'sit_write') {
      B.root.position.y -= 0.43;
      set('thigh.L', -1.5, 0, 0.05);
      set('thigh.R', -1.5, 0, -0.05);
      set('shin.L', 1.5, 0, 0);
      set('shin.R', 1.5, 0, 0);
      set('spine', 0.12, 0, 0);
      const talk = kind === 'sit_talk' ? Math.sin(t * 2.2 + P.phase * 9) : 0;
      set('head', 0.08 + 0.05 * talk, 0.15 * Math.sin(t * 0.4 + P.phase * 7), 0);
      set('upperarm.L', -0.55 - (kind === 'sit_talk' ? 0.25 + 0.15 * talk : 0), 0, 0.1);
      set('upperarm.R', -0.55 - (kind === 'sit_write' ? 0.1 : 0), 0, -0.1);
      set('forearm.L', -0.9 - (kind === 'sit_talk' ? 0.3 : 0), 0, 0);
      set('forearm.R', -1.0, 0, 0);
    } else if (kind === 'gesture' || kind === 'toast' || kind === 'handshake' || kind === 'behind') {
      set('spine', 0.02, 0, 0);
      set('head', 0.03 * Math.sin(t * 0.8 + P.phase * 5), 0.12 * Math.sin(t * 0.35 + P.phase * 9), 0);
      if (kind === 'gesture') {
        const g = Math.sin(t * 2.4 + P.phase * 9);
        set('upperarm.R', -0.7 - 0.2 * g, 0, -0.2);
        set('forearm.R', -0.9 - 0.2 * g, 0, 0);
      } else if (kind === 'toast') {
        set('upperarm.R', -1.1, 0, -0.1);
        set('forearm.R', -1.4, 0, 0);
      } else if (kind === 'handshake') {
        set('upperarm.R', -0.6, 0, -0.35);
        set('forearm.R', -0.5 + 0.08 * Math.sin(t * 5), 0, 0);
      } else {
        set('upperarm.L', 0.12, 0, 0.05);
        set('upperarm.R', 0.12, 0, -0.05);
        set('forearm.L', -0.25, 0, 0);
        set('forearm.R', -0.25, 0, 0);
      }
    } else if (kind === 'wave' || kind === 'cheer') {
      const w = Math.sin(t * 7 + P.phase * 10);
      set('upperarm.R', -2.6 + 0.2 * w, 0, 0.3);
      set('forearm.R', -0.3, 0, 0);
      if (kind === 'cheer') {
        set('upperarm.L', -2.6 - 0.2 * w, 0, -0.3);
        set('forearm.L', -0.3, 0, 0);
      }
      set('head', -0.2, 0, 0);
    } else if (kind === 'carry') {
      // carrying a load in both arms, walking slowly
      set('thigh.L', -0.3 * s, 0, 0);
      set('thigh.R', 0.3 * s, 0, 0);
      set('shin.L', 0.1 + 0.5 * Math.max(0, c), 0, 0);
      set('shin.R', 0.1 + 0.5 * Math.max(0, -c), 0, 0);
      set('spine', 0.12, 0, 0);
      set('upperarm.L', -0.7, 0, 0.3);
      set('upperarm.R', -0.7, 0, -0.3);
      set('forearm.L', -1.1, 0, 0);
      set('forearm.R', -1.1, 0, 0);
    } else if (kind === 'mournwalk' || kind === 'torch' || kind === 'suitcase') {
      // slow procession walk with bowed head / torch-bearing march / walking with a case in one hand
      const amp = kind === 'mournwalk' ? 0.26 : kind === 'torch' ? 0.42 : 0.34;
      set('thigh.L', -amp * s, 0, 0);
      set('thigh.R', amp * s, 0, 0);
      set('shin.L', 0.12 + 0.6 * Math.max(0, c), 0, 0);
      set('shin.R', 0.12 + 0.6 * Math.max(0, -c), 0, 0);
      set('foot.L', -0.15 * Math.max(0, c), 0, 0);
      set('foot.R', -0.15 * Math.max(0, -c), 0, 0);
      B.root.position.y += 0.018 * Math.abs(c);
      if (kind === 'mournwalk') {
        set('spine', 0.14, 0, 0);
        set('head', 0.38, 0, 0);
        set('upperarm.L', 0.12 * s, 0, 0.08);
        set('upperarm.R', -0.12 * s, 0, -0.08);
        set('forearm.L', -0.2, 0, 0);
        set('forearm.R', -0.2, 0, 0);
      } else if (kind === 'torch') {
        set('spine', 0.04, 0, 0);
        set('upperarm.R', -1.85, 0, -0.25);
        set('forearm.R', -0.55, 0, 0);
        set('upperarm.L', 0.35 * s, 0, 0);
        set('forearm.L', -0.25, 0, 0);
      } else {
        set('spine', 0.06, 0, 0.06);
        set('upperarm.R', 0.03, 0, -0.12);
        set('forearm.R', -0.05, 0, 0);
        set('upperarm.L', 0.35 * s, 0, 0.05);
        set('forearm.L', -0.3, 0, 0);
      }
    } else if (kind === 'point' || kind === 'reach' || kind === 'lookup' || kind === 'umbrella' || kind === 'pass') {
      set('spine', 0.02 * Math.sin(t * 1.3 + P.phase * 9), 0, 0);
      if (kind === 'point') {
        // arm level, pointing ahead
        set('head', -0.05, 0.1, 0);
        set('upperarm.R', -1.45, 0, -0.15);
        set('forearm.R', -0.08, 0, 0);
      } else if (kind === 'reach') {
        // leaning over a table, arm reaching forward and down
        set('spine', 0.32, 0, 0);
        set('head', 0.2, 0, 0);
        set('upperarm.R', -1.05, 0, -0.1);
        set('forearm.R', -0.25, 0, 0);
        set('upperarm.L', -0.3, 0, 0.2);
        set('forearm.L', -0.9, 0, 0);
      } else if (kind === 'lookup') {
        set('head', -0.45, 0.15 * Math.sin(t * 0.3 + P.phase * 7), 0);
        set('upperarm.L', 0.15, 0, 0.05);
        set('upperarm.R', 0.15, 0, -0.05);
        set('forearm.L', -0.3, 0, 0);
        set('forearm.R', -0.3, 0, 0);
      } else if (kind === 'umbrella') {
        set('head', 0.05, 0.1 * Math.sin(t * 0.3 + P.phase * 7), 0);
        set('upperarm.R', -1.05, 0, -0.35);
        set('forearm.R', -1.35, 0, 0);
      } else {
        // passing bricks along a line: turn to take, turn to give
        const k = Math.sin(t * 2.6 + P.phase * 9);
        set('spine', 0.3 + 0.1 * Math.abs(k), 0.55 * k, 0);
        set('head', 0.15, 0.2 * k, 0);
        set('upperarm.L', -0.9, 0, 0.3);
        set('upperarm.R', -0.9, 0, -0.3);
        set('forearm.L', -0.7, 0, 0);
        set('forearm.R', -0.7, 0, 0);
        set('thigh.L', -0.08, 0, 0.08);
        set('thigh.R', -0.08, 0, -0.08);
        set('shin.L', 0.12, 0, 0);
        set('shin.R', 0.12, 0, 0);
        B.root.position.y -= 0.015;
      }
    } else if (kind === 'mourn') {
      set('spine', 0.25, 0, 0);
      set('head', 0.5, 0, 0);
      set('upperarm.L', -0.3, 0, 0.35);
      set('upperarm.R', -0.3, 0, -0.35);
      set('forearm.L', -1.3, 0, 0);
      set('forearm.R', -1.3, 0, 0);
    } else {
      // stand, with breathing
      set('spine', 0.02 * Math.sin(t * 1.3 + P.phase * 9), 0, 0);
      set('head', 0.03 * Math.sin(t * 0.7 + P.phase * 5), 0.1 * Math.sin(t * 0.3 + P.phase * 7), 0);
      if (P.rifle) {
        set('upperarm.R', 0.05, 0, -0.35);
        set('forearm.R', -0.5, 0, 0);
      }
    }
    P.mesh.updateMatrixWorld(true);
    if (P.rifle) placeRifle(P, kind);
  }
  function placeRifle(P, kind) {
    const hL = _v1(), hR = _v1();
    P.B['hand.L'].getWorldPosition(hL);
    P.B['hand.R'].getWorldPosition(hR);
    const r = P.rifle;
    // work in holder space
    P.holder.worldToLocal(hL);
    P.holder.worldToLocal(hR);
    if (kind === 'aim' || kind === 'kneel' || kind === 'prone') {
      const dir = hL.clone().sub(hR).normalize();
      r.position.copy(hR).addScaledVector(dir, 0.1);
      r.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
    } else {
      const mid = hL.clone().add(hR).multiplyScalar(0.5);
      const dir = hL.clone().sub(hR).normalize();
      dir.y += 0.9;
      dir.normalize();
      r.position.copy(mid);
      r.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
    }
  }

  /* A group of people moving across the terrain.
     list: [{x, z, heading (radians, 0 = +z), speed (m/s), phase}] */
  W3.people = function (world, army, pose, list, o = {}) {
    if (!boot()) return null;
    const P = list.map((s, i) => {
      const p = person(world, army, { pose, phase: s.phase != null ? s.phase : W3.hash(i * 3.7), pal: o.pal, rifle: o.rifle !== false && !/civ|worker|sailor/.test(army), pack: o.pack !== false && !/civ|worker|sailor/.test(army), helmet: o.helmet });
      p.spec = s;
      p.pose = s.pose || pose;
      p.holder.scale.setScalar(s.scale || 1);
      return p;
    });
    world.on((t) => {
      for (const p of P) {
        const s = p.spec;
        const hd = s.heading || 0;
        const moving = /walk|march|run|advance|carry|torch|suitcase/.test(p.pose);
        const d = moving ? (s.speed == null ? 1.3 : s.speed) * t : 0;
        const x = s.x + Math.sin(hd) * d, z = s.z + Math.cos(hd) * d;
        const y = world.height ? world.height(x, z) : 0;
        p.holder.position.set(x, y + (s.y || 0), z);
        p.holder.rotation.y = hd;
        animate(p, t);
      }
    });
    return P;
  };
  W3.peopleReady = () => !!(NF.B3 && NF.B3.body);
  /* Crowds: bodies baked into a pose once (CPU skinning) and drawn with instancing.
     variants: [{army|pal, pose, t}] ; positions: [{x, y, z, heading, v (variant index), s (scale)}] */
  const BAKED = new Map();
  function baked(world, army, pal, pose, t, hat, hatCol, rifle) {
    const key = army + '|' + JSON.stringify(pal || '') + '|' + pose + '|' + t + '|' + (hat || '') + (hatCol || '') + (rifle ? '|r' : '');
    if (BAKED.has(key)) return BAKED.get(key);
    const tmp = { scene: new THREE.Scene(), on() {} };
    const p = person(tmp, army, { pose, phase: 0, pal, rifle: !!rifle, pack: false, helmet: false });
    p.pose = pose;
    animate(p, t);
    p.holder.updateMatrixWorld(true);
    p.mesh.skeleton.update();
    const src = p.mesh.geometry;
    const n = src.attributes.position.count;
    const out = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i);
      p.mesh.applyBoneTransform(i, v);
      v.applyMatrix4(p.mesh.matrix);
      out[i * 3] = v.x;
      out[i * 3 + 1] = v.y;
      out[i * 3 + 2] = v.z;
    }
    const g = new THREE.BufferGeometry();
    if (hat && gearGeo(hat)) {
      // merge the hat, placed on the posed head, into the baked body
      const hg = gearGeo(hat).index ? gearGeo(hat).clone() : gearGeo(hat).clone();
      hg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.005, 0.01), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1.12)));
      p.B.head.updateMatrixWorld(true);
      hg.applyMatrix4(p.B.head.matrixWorld);
      const hp = hg.attributes.position;
      const m = hp.count;
      const P2 = new Float32Array((n + m) * 3), C2 = new Float32Array((n + m) * 3);
      P2.set(out);
      C2.set(src.attributes.color.array);
      const hc = new THREE.Color(hatCol || '#1c1a18');
      for (let i = 0; i < m; i++) {
        P2[(n + i) * 3] = hp.getX(i);
        P2[(n + i) * 3 + 1] = hp.getY(i);
        P2[(n + i) * 3 + 2] = hp.getZ(i);
        const v2 = 0.9 + 0.2 * W3.hash(i * 3.1);
        C2[(n + i) * 3] = hc.r * v2;
        C2[(n + i) * 3 + 1] = hc.g * v2;
        C2[(n + i) * 3 + 2] = hc.b * v2;
      }
      const bi = src.index.array;
      let hi;
      if (hg.index) hi = hg.index.array;
      else {
        hi = new Uint32Array(m);
        for (let i = 0; i < m; i++) hi[i] = i;
      }
      const I2 = new Uint32Array(bi.length + hi.length);
      I2.set(bi);
      for (let i = 0; i < hi.length; i++) I2[bi.length + i] = hi[i] + n;
      g.setAttribute('position', new THREE.BufferAttribute(P2, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C2, 3));
      g.setIndex(new THREE.BufferAttribute(I2, 1));
    } else {
      g.setAttribute('position', new THREE.BufferAttribute(out, 3));
      g.setAttribute('color', src.attributes.color);
      g.setIndex(src.index);
    }
    if (rifle && p.rifle) {
      p.rifle.updateMatrixWorld(true);
      const rg = p.rifle.geometry.clone();
      rg.applyMatrix4(p.rifle.matrixWorld);
      const P0 = g.attributes.position.array, C0 = g.attributes.color.array, I0 = g.index.array;
      const n0 = P0.length / 3, m = rg.attributes.position.count;
      const P2 = new Float32Array((n0 + m) * 3), C2 = new Float32Array((n0 + m) * 3);
      P2.set(P0);
      C2.set(C0);
      P2.set(rg.attributes.position.array, n0 * 3);
      C2.set(rg.attributes.color.array, n0 * 3);
      const I2 = new Uint32Array(I0.length + m);
      I2.set(I0);
      for (let i = 0; i < m; i++) I2[I0.length + i] = n0 + i;
      g.setAttribute('position', new THREE.BufferAttribute(P2, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C2, 3));
      g.setIndex(new THREE.BufferAttribute(I2, 1));
    }
    g.computeVertexNormals();
    BAKED.set(key, g);
    return g;
  }
  W3.crowd = function (world, variants, positions, o = {}) {
    if (!boot()) return null;
    const mat = world.crowdMat || (world.crowdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const groups = variants.map(() => []);
    positions.forEach((q) => groups[(q.v || 0) % variants.length].push(q));
    const m4 = new THREE.Matrix4(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const meshes = [];
    variants.forEach((vr, k) => {
      const list = groups[k];
      if (!list.length) return;
      const geo = baked(world, vr.army || 'civ', vr.pal || null, vr.pose || 'stand', vr.t || 0.3, vr.hat, vr.hatCol, vr.rifle);
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((q, i) => {
        qu.setFromAxisAngle(up, q.heading || 0);
        const s = q.s || 1;
        sc.set(s, s, s);
        ps.set(q.x, q.y || 0, q.z);
        m4.compose(ps, qu, sc);
        inst.setMatrixAt(i, m4);
      });
      inst.castShadow = !!o.shadows;
      inst.receiveShadow = true;
      world.scene.add(inst);
      meshes.push(inst);
    });
    return meshes;
  };
  /* Animated crowds: every variant is baked into F frames of a periodic pose (walk, march, run,
     carry, cheer...) and each person shows the frame for its own phase, so hundreds of people can
     walk for the cost of a few instanced draws. list: [{x, y, z, heading, speed, phase, rate, v, s,
     fn(t, out)}] — fn may move a person (out.x/y/z/heading), stop them (out.moving = 0) or hide them. */
  W3.walkers = function (world, variants, list, o = {}) {
    if (!boot()) return null;
    const F = o.frames || 8;
    const mat = world.crowdMat || (world.crowdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const groups = variants.map(() => []);
    list.forEach((q) => groups[(q.v || 0) % variants.length].push(q));
    const sets = [];
    variants.forEach((vr, k) => {
      const L = groups[k];
      if (!L.length) return;
      const pose = vr.pose || 'walk';
      const period = vr.period || (pose === 'run' ? 0.62 : 1.05);
      const frames = [];
      const nF = vr.still ? 1 : F;
      for (let f = 0; f < nF; f++) {
        const geo = baked(world, vr.army || 'civ', vr.pal || null, pose, vr.still ? vr.t || 0.3 : (f / nF) * period, vr.hat, vr.hatCol, vr.rifle);
        const inst = new THREE.InstancedMesh(geo, mat, L.length);
        inst.count = 0;
        inst.castShadow = !!o.shadows;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        world.scene.add(inst);
        frames.push(inst);
      }
      sets.push({ frames, L, period });
    });
    const m4 = new THREE.Matrix4(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const out = { x: 0, y: 0, z: 0, heading: 0, moving: 1, hide: false };
    world.on((t) => {
      for (const G of sets) {
        for (const f of G.frames) f.count = 0;
        for (const q of G.L) {
          out.x = q.x;
          out.y = q.y || 0;
          out.z = q.z;
          out.heading = q.heading || 0;
          out.moving = q.speed === 0 && !q.fn ? 0 : 1;
          out.hide = false;
          if (q.fn) q.fn(t, out);
          else if (q.speed) {
            const d = q.speed * t;
            out.x += Math.sin(out.heading) * d;
            out.z += Math.cos(out.heading) * d;
          }
          if (out.hide) continue;
          let fi = 0;
          if (G.frames.length > 1) {
            const ph = out.moving ? (t / G.period) * (q.rate || 1) + (q.phase || 0) : q.phase || 0;
            fi = Math.floor((((ph % 1) + 1) % 1) * G.frames.length) % G.frames.length;
          }
          const inst = G.frames[fi];
          qu.setFromAxisAngle(up, out.heading);
          const s = q.s || 1;
          sc.set(s, s, s);
          ps.set(out.x, out.y, out.z);
          m4.compose(ps, qu, sc);
          inst.setMatrixAt(inst.count++, m4);
        }
        for (const f of G.frames) f.instanceMatrix.needsUpdate = true;
      }
    });
    return sets;
  };
  W3.randomPalette = function (seed, kind) {
    const R = (k) => W3.hash(seed * 13.1 + k);
    const suits = ['#1c1c20', '#2a2622', '#26282e', '#34302a', '#1e2228', '#3a3632'];
    const dresses = ['#3a2a2e', '#2a3040', '#4a3a30', '#302a36', '#44403a'];
    const hair = ['#15110d', '#231a13', '#3a2a1e', '#6e6a64', '#8a7048'];
    const skin = ['#c49a80', '#b88a6c', '#d2ac96', '#a8795a'];
    const w = kind === 'women' || (kind !== 'men' && R(1) < 0.4);
    const top = w ? dresses[Math.floor(R(2) * dresses.length)] : suits[Math.floor(R(3) * suits.length)];
    return { tunic: top, trousers: w ? top : suits[Math.floor(R(4) * suits.length)], boots: '#101010', skin: skin[Math.floor(R(5) * skin.length)], hair: hair[Math.floor(R(6) * hair.length)], dress: w };
  };
  const OUTFIT = { suit: '#222226', morning: '#1c1c20', overcoat: '#26272a', tunic: '#4a4a3c', tunic_high: '#6b6552', naval: '#15182a', naval_white: '#cfccc2', greatcoat: '#3c3c34', cape: '#1e2026', dress: '#2a2228', ike: '#4a4632', raf: '#4a5468', sweater: '#3a3632', flightjacket: '#4a3222', overalls: '#3a3a40', sailor: '#1a1f36' };
  /* palette for a named character, from its 2D spec and 3D look */
  W3.paletteFor = function (id) {
    const s = (NF.charSpec && NF.charSpec(id)) || {};
    const look = NF.B3 && NF.B3.lookFor ? NF.B3.lookFor(id) : {};
    const top = OUTFIT[s.outfit] || '#232327';
    const bald = look.hair && (look.hair.style === 'bald' || look.hair.style === 'wisps');
    return {
      tunic: top,
      trousers: s.outfit === 'naval_white' ? '#cfccc2' : s.outfit === 'suit' || s.outfit === 'morning' ? '#1c1c20' : top,
      boots: '#0e0e0e',
      skin: look.skin || '#c49a80',
      hair: bald ? look.skin || '#c49a80' : (look.hair && look.hair.color) || '#1c1712',
      dress: s.outfit === 'dress',
    };
  };
  /* named characters (for rooms): list of {id, x, z, heading, pose, phase} */
  W3.cast = function (world, list) {
    if (!boot()) return null;
    const P = list.map((s, i) => {
      const p = person(world, 'civ', { pose: s.pose, phase: s.phase != null ? s.phase : W3.hash(i * 5.1), pal: W3.paletteFor(s.id), rifle: false, pack: false, helmet: false });
      p.spec = s;
      p.pose = s.pose || 'stand';
      p.holder.scale.setScalar(s.scale || 1);
      p.holder.position.set(s.x, s.y || 0, s.z);
      p.holder.rotation.y = s.heading || 0;
      return p;
    });
    world.on((t) => {
      for (const p of P) {
        p.pose = typeof p.spec.poseAt === 'function' ? p.spec.poseAt(t) : p.spec.pose || 'stand';
        animate(p, t);
      }
    });
    return P;
  };
})();
