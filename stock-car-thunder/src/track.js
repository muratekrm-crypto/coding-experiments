import * as THREE from 'three';
import { TAU, clamp, lerp, wrap, mulberry32, makeCanvas, canvasTex, smoothstep } from './util.js';

// Tri-oval superspeedway. s = distance along the inner edge of the racing
// surface (the yellow line), d = lateral meters from that line: 0..SURF_W is
// the banked racing surface, negative d is apron/infield, wall at SURF_W.
export const SURF_W = 19;
export const APRON_W = 9;
export const WALL_D = SURF_W;
export const GRASS_D = -APRON_W;

const DS = 2;

export function buildTrack() {
  // [type, radius, degrees] arcs / ['s', length] straights. Palindromic around
  // the backstretch so the loop closes; total turn = 20+160+160+20 = 360.
  const segs = [
    ['a', 700, 20], ['s', 250, 0], ['a', 380, 160],
    ['s', 800, 0], ['a', 380, 160], ['s', 250, 0], ['a', 700, 20],
  ];
  const bankDeg = [18, 13, 31, 4, 31, 13, 18];

  const segLen = segs.map(g => g[0] === 'a' ? g[1] * g[2] * Math.PI / 180 : g[1]);
  const total = segLen.reduce((a, b) => a + b, 0);
  const n = Math.round(total / DS);
  const len = n * DS;

  const curv = new Float32Array(n);
  const bank = new Float32Array(n);
  {
    let acc = 0, gi = 0;
    for (let i = 0; i < n; i++) {
      const s = i * DS;
      while (gi < segs.length - 1 && s >= acc + segLen[gi]) { acc += segLen[gi]; gi++; }
      curv[i] = segs[gi][0] === 'a' ? 1 / segs[gi][1] : 0;
      bank[i] = bankDeg[gi] * Math.PI / 180;
    }
  }
  blurWrap(curv, 55);
  blurWrap(bank, 65);

  // Integrate the smoothed curvature into the closed path, then distribute the
  // tiny closure error so the loop is exactly seamless.
  const px = new Float32Array(n), pz = new Float32Array(n), heading = new Float32Array(n);
  {
    let x = 0, z = 0, phi = 0;
    for (let i = 0; i < n; i++) {
      px[i] = x; pz[i] = z; heading[i] = phi;
      x += Math.cos(phi) * DS;
      z += -Math.sin(phi) * DS;
      phi += curv[i] * DS;
    }
    const gx = x - px[0], gz = z - pz[0];
    for (let i = 0; i < n; i++) { const t = i / n; px[i] -= gx * t; pz[i] -= gz * t; }
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += px[i]; cz += pz[i]; }
    cx /= n; cz /= n;
    for (let i = 0; i < n; i++) { px[i] -= cx; pz[i] -= cz; }
  }

  const t = {
    len, n, px, pz, heading, curv, bank,
    curvAt(s) { return sampleWrap(curv, s / DS, n); },
    bankAt(s) { return sampleWrap(bank, s / DS, n); },
    headingAt(s) {
      const i = wrap(s / DS, n), i0 = Math.floor(i), f = i - i0;
      const a = heading[i0 % n], b0 = heading[(i0 + 1) % n];
      let b = b0; if (b - a > Math.PI) b -= TAU; if (b - a < -Math.PI) b += TAU;
      return a + (b - a) * f;
    },
    apronBankAt(s) { return Math.min(0.11, t.bankAt(s) * 0.42); },
    // {lat, y}: horizontal offset from the d=0 path and height, honoring bank
    // foreshortening so the surface has true width on the slope.
    cross(s, d) {
      const b = t.bankAt(s), ab = t.apronBankAt(s);
      const apH = APRON_W * Math.sin(ab) + 0.07;
      if (d >= 0) return { lat: d * Math.cos(b), y: apH + d * Math.sin(b) };
      if (d >= -APRON_W) return { lat: d * Math.cos(ab), y: apH + d * Math.sin(ab) };
      return { lat: -APRON_W * Math.cos(ab) + (d + APRON_W), y: 0.07 };
    },
    surfaceY(s, d) { return t.cross(s, d).y; },
    pathAt(s, out) {
      const i = wrap(s / DS, n), i0 = Math.floor(i) % n, i1 = (i0 + 1) % n, f = i - Math.floor(i);
      out.x = px[i0] + (px[i1] - px[i0]) * f;
      out.z = pz[i0] + (pz[i1] - pz[i0]) * f;
      return out;
    },
    worldFromTrack(s, d, out = new THREE.Vector3()) {
      t.pathAt(s, _p);
      const phi = t.headingAt(s);
      const rx = Math.sin(phi), rz = Math.cos(phi);
      const c = t.cross(s, d);
      out.set(_p.x + rx * c.lat, c.y, _p.z + rz * c.lat);
      return out;
    },
    // Nearest (s,d) to a world point, walking outward from a hint index.
    trackFromWorld(x, z, sHint) {
      let bi = Math.round(wrap(sHint / DS, n)), bd = Infinity;
      const win = 40;
      for (let k = -win; k <= win; k++) {
        const i = (bi + k + n) % n;
        const dx = x - px[i], dz = z - pz[i];
        const q = dx * dx + dz * dz;
        if (q < bd) { bd = q; _bi = i; }
      }
      const i = _bi;
      const phi = heading[i];
      const fx = Math.cos(phi), fz = -Math.sin(phi);
      const rx = Math.sin(phi), rz = Math.cos(phi);
      const dx = x - px[i], dz = z - pz[i];
      const along = dx * fx + dz * fz;
      const latW = dx * rx + dz * rz;
      const s = wrap(i * DS + along, len);
      const b = t.bankAt(s), ab = t.apronBankAt(s);
      let d;
      if (latW >= 0) d = latW / Math.cos(b);
      else if (latW >= -APRON_W * Math.cos(ab)) d = latW / Math.cos(ab);
      else d = latW + APRON_W * Math.cos(ab) - APRON_W;
      return { s, d };
    },
    normalAt(s, d, out = new THREE.Vector3()) {
      const b = d >= 0 ? t.bankAt(s) : (d >= -APRON_W ? t.apronBankAt(s) : 0);
      const phi = t.headingAt(s);
      const rx = Math.sin(phi), rz = Math.cos(phi);
      out.set(-rx * Math.sin(b), Math.cos(b), -rz * Math.sin(b));
      return out;
    },
  };
  return t;
}

const _p = { x: 0, z: 0 };
let _bi = 0;

function blurWrap(arr, half) {
  const n = arr.length, out = new Float32Array(n), w = half * 2 + 1;
  let sum = 0;
  for (let k = -half; k <= half; k++) sum += arr[(k + n) % n];
  for (let i = 0; i < n; i++) {
    out[i] = sum / w;
    sum += arr[(i + half + 1) % n] - arr[(i - half + n) % n];
  }
  arr.set(out);
}

function sampleWrap(arr, i, n) {
  const j = wrap(i, n), j0 = Math.floor(j), f = j - j0;
  return arr[j0 % n] * (1 - f) + arr[(j0 + 1) % n] * f;
}

// ---------------------------------------------------------------------------
// Ribbon sweep: sample s along the loop, place a lateral profile at each ring.
function sweep(track, s0, s1, ds, profileFn, mat, { uAcross = 1, vPerM = 1 / 8, shadow = false } = {}) {
  const rings = [];
  const L = track.len;
  const span = s1 > s0 ? s1 - s0 : s1 + L - s0;
  const count = Math.max(2, Math.ceil(span / ds) + 1);
  for (let r = 0; r < count; r++) {
    const s = s0 + span * (r / (count - 1));
    rings.push({ s: wrap(s, L), sRaw: s, pts: profileFn(wrap(s, L)) });
  }
  const cols = rings[0].pts.length;
  const pos = [], uv = [], idx = [];
  const v3 = new THREE.Vector3();
  for (let r = 0; r < count; r++) {
    const { s, sRaw, pts } = rings[r];
    track.pathAt(s, _p);
    const phi = track.headingAt(s);
    const rx = Math.sin(phi), rz = Math.cos(phi);
    for (let c = 0; c < cols; c++) {
      const q = pts[c];
      v3.set(_p.x + rx * q.lat, q.y, _p.z + rz * q.lat);
      pos.push(v3.x, v3.y, v3.z);
      uv.push(q.u !== undefined ? q.u * uAcross : (c / (cols - 1)) * uAcross, sRaw * vPerM);
    }
  }
  for (let r = 0; r < count - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, e = a + cols, f = e + 1;
      idx.push(a, b, e, b, f, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = shadow;
  return m;
}

// ---------------------------------------------------------------------------
// Textures
function asphaltTexture(rng) {
  const W = 1024, H = 1024;
  const { cv, ctx } = makeCanvas(W, H);
  const xOf = d => ((d + APRON_W) / (APRON_W + SURF_W)) * W;
  ctx.fillStyle = '#3c3d40'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#333438'; ctx.fillRect(0, 0, xOf(0), H);
  // paving lanes
  for (const d of [4.75, 9.5, 14.25, -4.5]) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(xOf(d) - 1.5, 0, 3, H);
  }
  // rubbered-in groove
  const grad = ctx.createLinearGradient(xOf(1.5), 0, xOf(11.5), 0);
  grad.addColorStop(0, 'rgba(18,18,20,0)');
  grad.addColorStop(0.35, 'rgba(16,16,18,0.42)');
  grad.addColorStop(0.7, 'rgba(16,16,18,0.30)');
  grad.addColorStop(1, 'rgba(18,18,20,0)');
  ctx.fillStyle = grad; ctx.fillRect(xOf(1), 0, xOf(12) - xOf(1), H);
  // speckle
  for (let i = 0; i < 26000; i++) {
    const x = rng() * W, y = rng() * H, v = 44 + rng() * 56;
    ctx.fillStyle = `rgba(${v},${v},${v + 4},${0.10 + rng() * 0.13})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // tire streaks along track direction
  for (let i = 0; i < 54; i++) {
    const x = xOf(1.5 + rng() * 10), y = rng() * H, l = 60 + rng() * 300;
    ctx.strokeStyle = `rgba(12,12,14,${0.03 + rng() * 0.08})`;
    ctx.lineWidth = 2 + rng() * 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 10, y + l); ctx.stroke();
  }
  // yellow apron boundary (double line) + white line near wall
  ctx.fillStyle = '#e8b813';
  ctx.fillRect(xOf(-0.15) - 5, 0, 10, H); ctx.fillRect(xOf(0.55) - 5, 0, 10, H);
  ctx.fillStyle = 'rgba(238,240,244,0.92)';
  ctx.fillRect(xOf(17.9) - 6, 0, 12, H);
  const t = canvasTex(cv, { aniso: 8 });
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

function grassTexture(rng) {
  const { cv, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#4d6b2f'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, i * 64, 512, 32);
  }
  for (let i = 0; i < 14000; i++) {
    const g = 90 + rng() * 60;
    ctx.fillStyle = `rgba(${g * 0.55},${g},${g * 0.32},0.25)`;
    ctx.fillRect(rng() * 512, rng() * 512, 2, 2);
  }
  return canvasTex(cv, { repeat: [1, 1], aniso: 4 });
}

function wallTexture(rng) {
  // texture X = up the wall face (u 0 base → 1 top), Y = along the track
  const { cv, ctx } = makeCanvas(128, 1024);
  ctx.fillStyle = '#e3e4e6'; ctx.fillRect(0, 0, 128, 1024);
  ctx.fillStyle = '#e8b813'; ctx.fillRect(0, 0, 16, 1024);
  for (let i = 0; i < 120; i++) {
    const y = rng() * 1024, x = 20 + rng() * 80, l = 30 + rng() * 220;
    ctx.strokeStyle = `rgba(${40 + rng() * 60},${38 + rng() * 50},${36 + rng() * 45},${0.05 + rng() * 0.22})`;
    ctx.lineWidth = 2 + rng() * 8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 18, y + l); ctx.stroke();
  }
  for (let y = 0; y < 1024; y += 170) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, y, 128, 3);
  }
  const t = canvasTex(cv, { aniso: 4 });
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

function fenceTexture() {
  const { cv, ctx } = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(120,126,136,0.85)';
  ctx.lineWidth = 1.1;
  for (let x = -128; x < 256; x += 13) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 64, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 64, 0); ctx.lineTo(x, 128); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,74,82,0.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(128, 4); ctx.stroke();
  const t = canvasTex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function pitTexture(rng) {
  const { cv, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#8f9094'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 110 + rng() * 60;
    ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    ctx.fillRect(rng() * 512, rng() * 512, 2, 2);
  }
  ctx.strokeStyle = 'rgba(240,220,60,0.55)'; ctx.lineWidth = 5;
  ctx.strokeRect(36, 10, 440, 492);
  const t = canvasTex(cv, { aniso: 4 });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

function adTexture(text, bg, fg, sub) {
  const { cv, ctx } = makeCanvas(512, 128);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, 0, 512, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 116, 512, 12);
  ctx.fillStyle = fg;
  ctx.font = '900 italic 64px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, sub ? 52 : 64);
  if (sub) { ctx.font = '700 24px Arial'; ctx.fillText(sub, 256, 100); }
  return canvasTex(cv);
}

// ---------------------------------------------------------------------------
export function buildEnvironment(scene, track, quality, renderer) {
  const rng = mulberry32(20260814);
  const env = new THREE.Group();
  scene.add(env);

  // sky + lighting -----------------------------------------------------------
  const sunDir = new THREE.Vector3(-0.36, 0.48, -0.56).normalize();
  const sky = makeSky(sunDir);
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffe7c4, 3.1);
  sun.position.copy(sunDir).multiplyScalar(900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.near = 200; sc.far = 1700;
  sc.left = -150; sc.right = 150; sc.top = 150; sc.bottom = -150;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun); scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xbdd2f2, 0x54524a, 1.05);
  scene.add(hemi);

  scene.fog = new THREE.FogExp2(0xc3d2e8, 0.00017);

  // environment reflections from a matching sky
  {
    const es = new THREE.Scene();
    es.add(makeSky(sunDir));
    const g = new THREE.Mesh(new THREE.CircleGeometry(4000, 32),
      new THREE.MeshBasicMaterial({ color: 0x585650 }));
    g.rotation.x = -Math.PI / 2; g.position.y = -2;
    es.add(g);
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(es, 0.05);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.9;
    pm.dispose();
  }

  // track surface ------------------------------------------------------------
  const asphalt = new THREE.MeshStandardMaterial({
    map: asphaltTexture(rng), roughness: 0.94, metalness: 0.0, envMapIntensity: 0.35,
  });
  const surface = sweep(track, 0, track.len, 6,
    s => [-APRON_W, -4.5, -0.001, 0.001, 2, 4.75, 9.5, 14.25, 17, SURF_W].map(d => {
      const c = track.cross(s, d);
      return { lat: c.lat, y: c.y, u: (d + APRON_W) / (APRON_W + SURF_W) };
    }),
    asphalt, { vPerM: 1 / 14, shadow: true });
  surface.material.map.wrapT = THREE.RepeatWrapping;
  env.add(surface);

  // start/finish checker line
  {
    const { cv, ctx } = makeCanvas(256, 64);
    for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#141414' : '#f2f2f2';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
    const m = new THREE.MeshStandardMaterial({ map: canvasTex(cv), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
    const line = sweep(track, track.len - 1.4, 1.4, 0.7,
      s => [0, SURF_W].map(d => { const c = track.cross(s, d); return { lat: c.lat, y: c.y + 0.02 }; }),
      m, { vPerM: 1 / 2.8 });
    env.add(line);
  }

  // outside wall + catch fence ----------------------------------------------
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTexture(rng), roughness: 0.8, envMapIntensity: 0.4 });
  const wall = sweep(track, 0, track.len, 6, s => {
    const c = track.cross(s, WALL_D);
    return [
      { lat: c.lat + 0.42, y: c.y - 0.6, u: 0 },
      { lat: c.lat + 0.05, y: c.y + 0.75, u: 0.55 },
      { lat: c.lat, y: c.y + 1.5, u: 1 },
    ];
  }, wallMat, { vPerM: 1 / 24, shadow: true });
  env.add(wall);
  const wallCap = sweep(track, 0, track.len, 8, s => {
    const c = track.cross(s, WALL_D);
    return [{ lat: c.lat, y: c.y + 1.5 }, { lat: c.lat + 0.3, y: c.y + 1.5 }];
  }, new THREE.MeshStandardMaterial({ color: 0xcfd0d3, roughness: 0.7 }));
  env.add(wallCap);

  const fenceMat = new THREE.MeshBasicMaterial({
    map: fenceTexture(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide,
    color: 0x888c94, depthWrite: false,
  });
  const fence = sweep(track, 0, track.len, 10, s => {
    const c = track.cross(s, WALL_D);
    return [{ lat: c.lat + 0.1, y: c.y + 1.5, u: 0 }, { lat: c.lat - 0.5, y: c.y + 6.3, u: 1 }];
  }, fenceMat, { uAcross: 3, vPerM: 1 / 1.6 });
  fence.renderOrder = 3;
  env.add(fence);
  // fence poles
  {
    const poleG = new THREE.CylinderGeometry(0.09, 0.11, 5.2, 6);
    const poleM = new THREE.MeshStandardMaterial({ color: 0x33363c, roughness: 0.6, metalness: 0.6 });
    const count = Math.floor(track.len / 12);
    const inst = new THREE.InstancedMesh(poleG, poleM, count);
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < count; i++) {
      const s = i * 12;
      const c = track.cross(s, WALL_D);
      track.pathAt(s, _p);
      const phi = track.headingAt(s);
      P.set(_p.x + Math.sin(phi) * (c.lat - 0.2), c.y + 3.9, _p.z + Math.cos(phi) * (c.lat - 0.2));
      Q.setFromEuler(new THREE.Euler(0, phi, -0.08));
      M.compose(P, Q, S);
      inst.setMatrixAt(i, M);
    }
    env.add(inst);
  }

  // earth berm outside the banking
  const bermMat = new THREE.MeshStandardMaterial({ map: grassTexture(rng), roughness: 1 });
  bermMat.map = bermMat.map.clone(); bermMat.map.repeat.set(3, 400);
  const berm = sweep(track, 0, track.len, 10, s => {
    const c = track.cross(s, WALL_D);
    return [{ lat: c.lat + 0.4, y: c.y - 0.5 }, { lat: c.lat + 6 + c.y * 1.6, y: 0.02 }, { lat: c.lat + 30 + c.y * 1.6, y: 0.01 }];
  }, bermMat, { vPerM: 1 / 40 });
  env.add(berm);

  // infield + outer ground ---------------------------------------------------
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTexture(rng), roughness: 1 });
  grassMat.map.repeat.set(140, 140);
  {
    const shape = new THREE.Shape();
    const step = 40;
    for (let s = 0; s <= track.len; s += step) {
      const c = track.cross(wrap(s, track.len), -APRON_W + 0.3);
      track.pathAt(wrap(s, track.len), _p);
      const phi = track.headingAt(wrap(s, track.len));
      const x = _p.x + Math.sin(phi) * c.lat, z = _p.z + Math.cos(phi) * c.lat;
      if (s === 0) shape.moveTo(x, z); else shape.lineTo(x, z);
    }
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(Math.PI / 2);
    const uvA = g.attributes.uv, posA = g.attributes.position;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, posA.getX(i) / 14, posA.getZ(i) / 14);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: grassMat.map, roughness: 1, side: THREE.DoubleSide }));
    m.position.y = 0.045;
    m.receiveShadow = true;
    env.add(m);
  }
  {
    const g = new THREE.CircleGeometry(5200, 48);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x55663d, roughness: 1 }));
    m.position.y = -0.06;
    env.add(m);
  }
  // infield lake
  {
    const g = new THREE.CircleGeometry(90, 28);
    g.rotateX(-Math.PI / 2);
    g.scale(1.9, 1, 1);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2e5f86, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.2 }));
    const c = track.worldFromTrack(track.len * 0.5, -170);
    m.position.set(c.x, 0.09, c.z);
    env.add(m);
  }

  // pit road -----------------------------------------------------------------
  const pitMat = new THREE.MeshStandardMaterial({ map: pitTexture(rng), roughness: 0.9 });
  const pitS0 = track.len - 320, pitS1 = 330;
  const pit = sweep(track, pitS0, pitS1, 8, s => {
    return [{ lat: track.cross(s, -21).lat, y: 0.1, u: 0 }, { lat: track.cross(s, -13).lat, y: 0.1, u: 1 }];
  }, pitMat, { vPerM: 1 / 7.5 });
  env.add(pit);
  {
    const wallG = new THREE.BoxGeometry(6.5, 0.95, 0.35);
    const wallM = new THREE.MeshStandardMaterial({ color: 0xe8e9eb, roughness: 0.65 });
    const n = 38;
    const inst = new THREE.InstancedMesh(wallG, wallM, n);
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const s = wrap(pitS0 + 30 + i * 8.2, track.len);
      const c = track.cross(s, -12.4);
      track.pathAt(s, _p);
      const phi = track.headingAt(s);
      P.set(_p.x + Math.sin(phi) * c.lat, 0.55, _p.z + Math.cos(phi) * c.lat);
      Q.setFromEuler(new THREE.Euler(0, phi, 0));
      M.compose(P, Q, S);
      inst.setMatrixAt(i, M);
    }
    inst.castShadow = true;
    env.add(inst);
  }
  // garage + haulers
  {
    const gm = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.6, metalness: 0.3 });
    const c1 = track.worldFromTrack(150, -98);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(120, 9, 30), gm);
    b1.position.set(c1.x, 4.5, c1.z);
    b1.rotation.y = track.headingAt(150);
    b1.castShadow = true;
    env.add(b1);
    const hm = [0xd8d9dd, 0x30353d, 0x82302c, 0x2a4a7a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.4, envMapIntensity: 0.8 }));
    for (let i = 0; i < 12; i++) {
      const c = track.worldFromTrack(wrap(track.len - 200 + i * 22, track.len), -58 - (i % 2) * 14);
      const h = new THREE.Mesh(new THREE.BoxGeometry(16.5, 4.2, 2.6), hm[i % 4]);
      h.position.set(c.x, 2.1, c.z);
      h.rotation.y = track.headingAt(wrap(track.len - 200 + i * 22, track.len)) + 0.12;
      h.castShadow = true;
      env.add(h);
    }
  }

  // grandstands --------------------------------------------------------------
  buildStands(env, track, rng, track.len - 470, 470, 26, quality);
  buildStands(env, track, rng, track.len * 0.5 - 190, track.len * 0.5 + 190, 13, quality);

  // billboards on the backstretch / turns
  {
    const ads = [
      ['APEX FUEL', '#c8102e', '#fff', 'OFFICIAL FUEL'], ['VOLT ENERGY', '#0a1c3f', '#3fd7ff', 'CHARGE UP'],
      ['TrueSouth Bank', '#0d4f2c', '#ffe9a8', ''], ['IRONHIDE TIRES', '#1a1a1e', '#ffd214', 'GRIP EVERYTHING'],
      ['SKYWAY AIR', '#124a8a', '#fff', ''], ['BOLT COLA', '#7a1020', '#ffe9a8', 'ICE COLD'],
    ];
    ads.forEach((a, i) => {
      const s = wrap(track.len * 0.30 + i * 300, track.len);
      const c = track.cross(s, WALL_D);
      track.pathAt(s, _p);
      const phi = track.headingAt(s);
      const bb = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.6),
        new THREE.MeshStandardMaterial({ map: adTexture(...a), roughness: 0.55 }));
      const lat = c.lat + 3.2;
      bb.position.set(_p.x + Math.sin(phi) * lat, c.y + 3.4, _p.z + Math.cos(phi) * lat);
      bb.rotation.y = phi + Math.PI;
      env.add(bb);
    });
  }

  // scoring pylon ------------------------------------------------------------
  {
    const c = track.worldFromTrack(80, -46);
    const g = new THREE.Group();
    const col = new THREE.Mesh(new THREE.BoxGeometry(3.4, 30, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.5, metalness: 0.4 }));
    col.position.y = 15; col.castShadow = true;
    g.add(col);
    const { cv, ctx } = makeCanvas(128, 512);
    ctx.fillStyle = '#0a0c12'; ctx.fillRect(0, 0, 128, 512);
    ctx.fillStyle = '#ffd214'; ctx.font = '900 italic 40px Arial'; ctx.textAlign = 'center';
    ctx.fillText('THUNDER', 64, 46);
    ctx.font = '700 22px Arial'; ctx.fillStyle = '#fff'; ctx.fillText('SPEEDWAY', 64, 76);
    const nums = [24, 7, 48, 11, 3, 90, 17, 55, 31, 66];
    nums.forEach((nu, i) => {
      ctx.fillStyle = '#101521'; ctx.fillRect(14, 96 + i * 40, 100, 34);
      ctx.fillStyle = i === 0 ? '#ffd214' : '#e8ecf4';
      ctx.font = '900 26px Arial'; ctx.fillText(String(nu), 64, 122 + i * 40);
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 12.4),
      new THREE.MeshBasicMaterial({ map: canvasTex(cv) }));
    panel.position.set(0, 22.6, 0.85);
    g.add(panel);
    const panel2 = panel.clone(); panel2.rotation.y = Math.PI; panel2.position.z = -0.85;
    g.add(panel2);
    g.position.set(c.x, 0, c.z);
    env.add(g);
  }

  // start/finish gantry ------------------------------------------------------
  const gantry = buildGantry(track, env);

  // light poles --------------------------------------------------------------
  {
    const g = new THREE.Group();
    const poleM = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.5, metalness: 0.7 });
    const headM = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.4, metalness: 0.6, emissive: 0x667080, emissiveIntensity: 0.25 });
    for (let s = 60; s < track.len; s += 190) {
      const c = track.cross(s, WALL_D);
      track.pathAt(s, _p);
      const phi = track.headingAt(s);
      const lat = c.lat + 12;
      const x = _p.x + Math.sin(phi) * lat, z = _p.z + Math.cos(phi) * lat;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 34, 8), poleM);
      pole.position.set(x, 17, z);
      const head = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.6, 0.7), headM);
      head.position.set(x, 33.5, z);
      head.rotation.y = phi;
      g.add(pole, head);
    }
    env.add(g);
  }

  // trees + clouds -----------------------------------------------------------
  buildTrees(env, track, rng);
  buildClouds(scene, rng);

  return {
    sun, sky, gantry,
    followShadow(x, z) {
      const q = 300 / 2048;
      const sx = Math.round(x / q) * q, sz = Math.round(z / q) * q;
      sun.target.position.set(sx, 0, sz);
      sun.position.set(sx + sunDir.x * 900, sunDir.y * 900, sz + sunDir.z * 900);
    },
  };
}

function buildStands(env, track, rng, s0, s1, rows, quality) {
  const L = track.len;
  const span = s1 > s0 ? s1 - s0 : s1 + L - s0;
  const baseLat = s => track.cross(s, WALL_D).lat + 14;
  // stepped concrete tiers
  const tierMat = new THREE.MeshStandardMaterial({ color: 0x6f7278, roughness: 0.85 });
  const stand = sweep(track, s0, s1, 14, s => {
    const b = baseLat(s), pts = [{ lat: b, y: 0.1, u: 0 }];
    for (let r = 0; r < rows; r++) {
      const lat = b + 3 + r * 1.75, y = 2.6 + r * 1.06;
      pts.push({ lat, y, u: (r + 0.5) / rows }, { lat: lat + 1.75, y, u: (r + 1) / rows });
    }
    return pts;
  }, tierMat, {});
  stand.castShadow = false;
  env.add(stand);
  // back wall + roof
  const backMat = new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.7, metalness: 0.3 });
  env.add(sweep(track, s0, s1, 20, s => {
    const b = baseLat(s), topLat = b + 3 + rows * 1.75, topY = 2.6 + rows * 1.06;
    return [{ lat: topLat, y: topY }, { lat: topLat + 0.4, y: 0.1 }];
  }, backMat, {}));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide });
  env.add(sweep(track, s0, s1, 20, s => {
    const b = baseLat(s), topLat = b + 3 + rows * 1.75, topY = 2.6 + rows * 1.06;
    return [{ lat: b + 1, y: topY + 4.2 }, { lat: topLat + 2.5, y: topY + 5.6 }];
  }, roofMat, {}));
  // roof support columns
  {
    const colG = new THREE.CylinderGeometry(0.28, 0.28, 30, 6);
    const colM = new THREE.MeshStandardMaterial({ color: 0x9ba0a8, roughness: 0.5, metalness: 0.6 });
    const n = Math.floor(span / 45);
    const inst = new THREE.InstancedMesh(colG, colM, n);
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const s = wrap(s0 + 20 + i * 45, L);
      const b = baseLat(s), topY = 2.6 + rows * 1.06;
      track.pathAt(s, _p);
      const phi = track.headingAt(s);
      const lat = b + 3 + rows * 1.75 + 1.5;
      P.set(_p.x + Math.sin(phi) * lat, (topY + 5) / 2 + topY / 2 - 7, _p.z + Math.cos(phi) * lat);
      P.y = (topY + 5.2) - 15;
      Q.setFromEuler(new THREE.Euler(0, phi, 0));
      M.compose(P, Q, S);
      inst.setMatrixAt(i, M);
    }
    env.add(inst);
  }
  // crowd
  const density = quality === 'perf' ? 2.1 : 1.25;
  const cols = Math.floor(span / density);
  const total = Math.floor(cols * rows * 0.62);
  const crowdG = new THREE.PlaneGeometry(0.46, 0.6);
  crowdG.translate(0, 0.3, 0);
  const crowdM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const inst = new THREE.InstancedMesh(crowdG, crowdM, total);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  const C = new THREE.Color();
  const palette = [0xd8d3c8, 0xb8352c, 0x2c4a80, 0x3e3e46, 0xe0e2e6, 0x8c2b3a, 0x365a34, 0xd8b03a, 0x704a2a, 0x22262e, 0x9a4a8a, 0xc86428];
  let k = 0;
  for (let ci = 0; ci < cols && k < total; ci++) {
    const s = wrap(s0 + (ci + 0.5) * density, L);
    track.pathAt(s, _p);
    const phi = track.headingAt(s);
    const b = baseLat(s);
    for (let r = 0; r < rows && k < total; r++) {
      if (rng() > 0.62) continue;
      const lat = b + 3 + r * 1.75 + 0.85 + (rng() - 0.5) * 0.5;
      const y = 2.6 + r * 1.06 + (rng() < 0.25 ? 0 : 0.12);
      P.set(_p.x + Math.sin(phi) * lat + (rng() - 0.5) * 0.4, y, _p.z + Math.cos(phi) * lat);
      Q.setFromEuler(new THREE.Euler(0, phi + Math.PI / 2 + (rng() - 0.5) * 0.5, 0));
      M.compose(P, Q, S);
      inst.setMatrixAt(k, M);
      const col = palette[(rng() * palette.length) | 0];
      C.setHex(col).multiplyScalar(0.34 + rng() * 0.34);
      inst.setColorAt(k, C);
      k++;
    }
  }
  inst.count = k;
  env.add(inst);
}

function buildGantry(track, env) {
  const g = new THREE.Group();
  const s = 0;
  track.pathAt(s, _p);
  const phi = track.headingAt(s);
  const rx = Math.sin(phi), rz = Math.cos(phi);
  const cIn = track.cross(s, -3), cOut = track.cross(s, WALL_D + 2);
  const topY = Math.max(cIn.y, cOut.y) + 10;
  const mat = new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.45, metalness: 0.7 });
  const mkCol = (lat, baseY) => {
    const h = topY - baseY + 2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1), mat);
    c.position.set(_p.x + rx * lat, baseY + h / 2, _p.z + rz * lat);
    c.castShadow = true;
    return c;
  };
  g.add(mkCol(cIn.lat, cIn.y), mkCol(cOut.lat, cOut.y));
  const spanLen = Math.abs(cOut.lat - cIn.lat) + 2;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, spanLen), mat);
  const midLat = (cIn.lat + cOut.lat) / 2;
  beam.position.set(_p.x + rx * midLat, topY + 1, _p.z + rz * midLat);
  beam.rotation.y = phi;
  beam.castShadow = true;
  g.add(beam);
  // banner
  const { cv, ctx } = makeCanvas(1024, 128);
  ctx.fillStyle = '#101319'; ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#ffd214'; ctx.font = '900 italic 74px "Arial Black", Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('THUNDER 400', 512, 62);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#101319';
    ctx.fillRect(i * 64, 0, 64, 10); ctx.fillRect(((i + 1) % 16) * 64, 118, 64, 10);
  }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(spanLen - 4, 2.6),
    new THREE.MeshBasicMaterial({ map: canvasTex(cv), side: THREE.DoubleSide }));
  banner.position.set(_p.x + rx * midLat, topY - 0.8, _p.z + rz * midLat);
  banner.rotation.y = phi - Math.PI / 2;
  g.add(banner);
  // flag light box
  const light = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x15181d, emissive: 0x0a5f18, emissiveIntensity: 0 }));
  light.position.set(_p.x + rx * (midLat), topY - 2.6, _p.z + rz * midLat);
  g.add(light);
  env.add(g);
  return {
    group: g,
    setFlag(state) {
      const m = light.material;
      if (state === 'green') { m.emissive.setHex(0x14c93c); m.emissiveIntensity = 3.2; }
      else if (state === 'white') { m.emissive.setHex(0xf2f4f8); m.emissiveIntensity = 3.0; }
      else if (state === 'checker') { m.emissive.setHex(0xf2f4f8); m.emissiveIntensity = 1.2; }
      else m.emissiveIntensity = 0;
    },
  };
}

function buildTrees(env, track, rng) {
  const { cv, ctx } = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) {
    const x = 24 + rng() * 80, y = 14 + rng() * 70, r = 10 + rng() * 22;
    const g = 60 + rng() * 60;
    ctx.fillStyle = `rgba(${g * 0.42},${g},${g * 0.36},0.85)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#4a382a'; ctx.fillRect(58, 84, 12, 44);
  const tex = canvasTex(cv);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: 0xbac4b0 });
  const geo = new THREE.PlaneGeometry(26, 26);
  geo.translate(0, 12, 0);
  const n = 70;
  const inst = new THREE.InstancedMesh(geo, mat, n * 2);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = rng() * track.len;
    const zone = wrap(s, track.len);
    if (zone < 600 || zone > track.len - 600) continue;
    const c = track.cross(s, WALL_D);
    track.pathAt(s, _p);
    const phi = track.headingAt(s);
    const lat = c.lat + 55 + rng() * 160;
    P.set(_p.x + Math.sin(phi) * lat, 0, _p.z + Math.cos(phi) * lat);
    const sc = 0.7 + rng() * 0.9;
    S.set(sc, sc, sc);
    for (const rot of [0, Math.PI / 2]) {
      Q.setFromEuler(new THREE.Euler(0, rot + rng() * 0.4, 0));
      M.compose(P, Q, S);
      inst.setMatrixAt(k++, M);
    }
  }
  inst.count = k;
  env.add(inst);
}

function buildClouds(scene, rng) {
  const { cv, ctx } = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    const x = 30 + rng() * 196, y = 40 + rng() * 50, r = 14 + rng() * 26;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  const tex = canvasTex(cv);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(mat);
    const a = rng() * TAU, r = 1500 + rng() * 2600;
    sp.position.set(Math.cos(a) * r, 300 + rng() * 320, Math.sin(a) * r);
    const s = 500 + rng() * 700;
    sp.scale.set(s, s * 0.4, 1);
    scene.add(sp);
  }
}

function makeSky(sunDir) {
  const geo = new THREE.SphereGeometry(6400, 32, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir.clone() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        vec3 zen = vec3(0.16, 0.34, 0.66);
        vec3 mid = vec3(0.55, 0.71, 0.90);
        vec3 hor = vec3(0.93, 0.90, 0.84);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.18, h));
        col = mix(col, zen, smoothstep(0.18, 0.75, h));
        float sd = dot(d, normalize(sunDir));
        col += vec3(1.0, 0.82, 0.55) * pow(clamp(sd, 0.0, 1.0), 340.0) * 8.0;
        col += vec3(1.0, 0.75, 0.42) * pow(clamp(sd, 0.0, 1.0), 22.0) * 0.30;
        col += vec3(0.95, 0.72, 0.45) * pow(1.0 - abs(d.y), 6.0) * 0.24;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}
