// Hornet cockpit: tub with side consoles, two DDIs + centre display, UFC, stick and throttles,
// canopy frames seen from inside, and a collimated green HUD on the combiner glass.
import * as THREE from 'three';
import { ModelBuilder, emitSurface, loftFn, linspace, emitBox, patchFn, pose } from '../build/geom.js';
import { Atlas } from '../build/atlas.js';
import { strut } from '../build/parts.js';
import { fa18Section } from '../models/fa18.js';
import { drawDDI, drawHUD, makeCanvas } from './instruments.js';
import { interiorMaterials, canvasTexture } from './common.js';

const PANEL = { x0: -0.36, x1: 0.36, y0: 0.44, y1: 0.8, z: 4.55, W: 1024, H: 512 };
// HUD combiner (must match the exterior glass patch in models/fa18.js)
export const HUD = { x0: -0.1, x1: 0.1, y0: 0.97, y1: 1.2, z0: 4.62, z1: 4.7 };
const DEG = Math.PI / 180;
const _q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

export function buildFA18Cockpit(model, ctx) {
  const renderer = ctx?.renderer;
  const atlas = new Atlas(512);
  const sw = {
    tub: atlas.swatch('tub', '#3a3e44', 0.85, 0.05),
    console: atlas.swatch('console', '#23262a', 0.8, 0.05),
    frame: atlas.swatch('frame', '#1a1c20', 0.6, 0.2),
    stick: atlas.swatch('stick', '#141516', 0.5, 0.1),
    grip: atlas.swatch('grip', '#2c2c2c', 0.8, 0),
    lever: atlas.swatch('lever', '#8d9197', 0.35, 0.8),
    floor: atlas.swatch('floor', '#1b1d20', 1, 0),
  };
  const panelCanvas = makeCanvas(PANEL.W, PANEL.H);
  const pxX = (x) => ((x - PANEL.x0) / (PANEL.x1 - PANEL.x0)) * PANEL.W;
  const pxY = (y) => ((PANEL.y1 - y) / (PANEL.y1 - PANEL.y0)) * PANEL.H;
  const ddi = (cx, cy, s) => [pxX(cx - s / 2), pxY(cy + s / 2), pxX(cx + s / 2) - pxX(cx - s / 2), pxY(cy - s / 2) - pxY(cy + s / 2)];
  const L = ddi(-0.2, 0.6, 0.13);
  const Rr = ddi(0.2, 0.6, 0.13);
  const C = ddi(0, 0.52, 0.12);
  const bg = makeCanvas(PANEL.W, PANEL.H);
  if (bg) {
    const g = bg.getContext('2d');
    g.fillStyle = '#3c4046';
    g.fillRect(0, 0, PANEL.W, PANEL.H);
    for (const r of [L, Rr, C]) {
      g.fillStyle = '#16181b';
      g.fillRect(r[0] - 22, r[1] - 22, r[2] + 44, r[3] + 44);
    }
    // UFC (up-front control) under the HUD
    g.fillStyle = '#1d2024';
    g.fillRect(pxX(-0.09), pxY(0.79), pxX(0.09) - pxX(-0.09), pxY(0.67) - pxY(0.79));
    g.fillStyle = '#0a1a0e';
    for (let i = 0; i < 5; i++) g.fillRect(pxX(-0.075), pxY(0.785) + i * 14, pxX(0.075) - pxX(-0.075), 10);
    g.fillStyle = '#3d4248';
    for (let i = 0; i < 12; i++) g.fillRect(pxX(-0.08) + (i % 4) * 36, pxY(0.705) + Math.floor(i / 4) * 16, 26, 11);
    g.fillStyle = '#b8232b';
    g.fillRect(pxX(-0.33), pxY(0.78), 60, 24);
    g.fillStyle = '#e8b52a';
    g.fillRect(pxX(0.27), pxY(0.78), 60, 24);
  }
  const panelTex = canvasTexture(panelCanvas, renderer);
  const hudCanvas = makeCanvas(512, 589);
  const hudTex = canvasTexture(hudCanvas, renderer, { mipmaps: false });
  const tex = atlas.toTextures(renderer);
  const mats = interiorMaterials({ map: tex.map, panelTex, name: 'fa18' });
  const hudMat = new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });

  const mb = new ModelBuilder();
  const inner = mb.buf('interior');
  // tub: fuselage section below the canopy sill, seen from inside
  const shell = loftFn(4.3, 7.3, fa18Section);
  const inward = (p) => {
    const S = fa18Section(p.z, {});
    return new THREE.Vector3(-p.x, S.yc - p.y, 0);
  };
  emitSurface(inner, shell, linspace(20), linspace(33), { uv: sw.tub, expect: { s: 0.5, t: 0.5, dir: inward } });
  emitSurface(inner, patchFn([-0.45, 0.28, 4.6], [0.45, 0.28, 4.6], [0.45, 0.28, 7.0], [-0.45, 0.28, 7.0]), linspace(2), linspace(2), { uv: sw.floor, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
  // side consoles
  for (const sx of [-1, 1]) {
    emitSurface(inner, patchFn([sx * 0.26, 0.66, 5.05], [sx * 0.52, 0.66, 5.05], [sx * 0.52, 0.66, 6.3], [sx * 0.26, 0.66, 6.3]), linspace(2), linspace(2), { uv: sw.console, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
    emitSurface(inner, patchFn([sx * 0.26, 0.3, 5.05], [sx * 0.26, 0.66, 5.05], [sx * 0.26, 0.66, 6.3], [sx * 0.26, 0.3, 6.3]), linspace(2), linspace(2), { uv: sw.tub, expect: { s: 0.5, t: 0.5, dir: [-sx, 0, 0] } });
  }
  // main panel
  const pbuf = mb.buf('panel');
  emitSurface(pbuf, (s, t, out) => {
    const x = PANEL.x0 + (PANEL.x1 - PANEL.x0) * s;
    out.set(x, PANEL.y0 + (PANEL.y1 - PANEL.y0) * t, PANEL.z + 0.08 * (x / 0.36) ** 2 - 0.02 * t);
  }, linspace(10), linspace(2), { uv: (p, s, t, out) => ((out[0] = s), (out[1] = t), out), expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] } });
  // canopy frames from inside (windscreen arch + bow)
  for (const [z, w, top] of [[4.33, 0.49, 1.19], [6.0, 0.53, 1.36]]) {
    emitSurface(inner, (s, t, out) => {
      const a = (t - 0.5) * Math.PI;
      const zz = z + (s - 0.5) * 0.05;
      const base = 0.84;
      out.set(Math.sin(a) * w * 0.98, base + (top - 0.01 - base) * Math.pow(Math.cos(a), 0.7), zz);
    }, linspace(2), linspace(15), { uv: sw.frame, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
  }
  // stick + throttles
  const stick = mb.addBone('stick', { parent: 'root', pivot: [0, 0.34, 5.42], axis: [1, 0, 0] });
  strut(mb, [0, 0.3, 5.42], [0, 0.6, 5.44], 0.014, { bone: stick, uv: sw.stick, segments: 8, mat: 'interior' });
  strut(mb, [0, 0.6, 5.44], [0, 0.72, 5.42], [0.025, 0.03], { bone: stick, uv: sw.grip, segments: 8, mat: 'interior' });
  const thr = mb.addBone('throttle', { parent: 'root', pivot: [-0.36, 0.66, 5.6], axis: [1, 0, 0] });
  for (const x of [-0.39, -0.33]) {
    strut(mb, [x, 0.66, 5.6], [x, 0.78, 5.57], 0.01, { bone: thr, uv: sw.lever, segments: 6, mat: 'interior' });
    emitBox(inner, [x, 0.8, 5.56], [0.05, 0.05, 0.07], { uv: sw.grip, bone: thr });
  }
  // HUD symbology quad on the combiner glass
  const hbuf = mb.buf('hud');
  emitSurface(hbuf, (s, t, out) => out.set(HUD.x0 + (HUD.x1 - HUD.x0) * s, HUD.y0 + (HUD.y1 - HUD.y0) * t, HUD.z0 + (HUD.z1 - HUD.z0) * t - 0.004), linspace(2), linspace(2), {
    uv: (p, s, t, out) => ((out[0] = s), (out[1] = t), out),
    expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] },
  });
  // combiner glass: a barely-there green tinted plate with its frame
  const gbuf = mb.buf('hudGlass');
  emitSurface(gbuf, (s, t, out) => out.set(HUD.x0 + (HUD.x1 - HUD.x0) * s, HUD.y0 + (HUD.y1 - HUD.y0) * t, HUD.z0 + (HUD.z1 - HUD.z0) * t), linspace(2), linspace(2), {
    uv: [0.5, 0.5],
    expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] },
  });
  emitBox(inner, [0, HUD.y0 - 0.02, (HUD.z0 + HUD.z1) / 2 - 0.02], [0.24, 0.05, 0.12], { uv: sw.console });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fe8b0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
  const built = mb.build({ interior: mats.interior, panel: mats.panel, hud: hudMat, hudGlass: glassMat }, { castShadow: false, receiveShadow: true });
  built.group.name = 'cockpit-fa18';
  if (built.meshes.hud) built.meshes.hud.renderOrder = 8;
  const b = built.bones;
  const g = panelCanvas?.getContext('2d');
  const hg = hudCanvas?.getContext('2d');
  // HUD scale: the glass spans 0.2 m at ~0.45 m from the eye
  const eye = model.desc.eye;
  const dist = Math.abs(eye[2] - (HUD.z0 + HUD.z1) / 2);
  const pxPerRad = (512 / (HUD.x1 - HUD.x0)) * dist;
  const boresightY = (HUD.y1 - eye[1]) / (HUD.y1 - HUD.y0);
  return {
    root: built.group,
    textures: [panelTex, hudTex].filter(Boolean),
    panelMaterial: mats.panel,
    emissiveDay: 0.9,
    emissiveNight: 0.7,
    interval: 1 / 30,
    redraw(I) {
      if (g) {
        g.drawImage(bg, 0, 0);
        drawDDI(g, ...L, I, 'adi');
        drawDDI(g, ...Rr, I, 'eng');
        drawDDI(g, ...C, I, 'adi');
      }
      if (hg) drawHUD(hg, 512, 589, I, pxPerRad, boresightY);
    },
    animate(vs, st) {
      pose(b.stick, b.stick.userData.axis, vs.elevator * 12 * DEG);
      b.stick.quaternion.multiply(_q.setFromAxisAngle(Z, -vs.aileron * 12 * DEG));
      pose(b.throttle, b.throttle.userData.axis, -((st.throttle ?? 0) * 0.8 + (st.afterburner ?? 0) * 0.2) * 35 * DEG);
    },
    dispose() {
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      mats.interior.dispose();
      mats.panel.dispose();
      hudMat.dispose();
      glassMat.dispose();
      tex.map?.dispose();
      tex.orm?.dispose();
      panelTex?.dispose();
      hudTex?.dispose();
      built.skeleton.dispose();
    },
  };
}
