// F/A-18 Hornet cockpit: tub with side walls and canopy sills, side consoles (painted switch
// panels) with the throttle quadrant on the left, the coaming hood with the HUD (conformal green
// symbology on the combiner, additive), the main panel with two DDIs + AMPCD + UFC (animated),
// standby instruments, the centre stick following the controls, the windscreen frame seen from
// inside with its three rear-view mirrors. The exterior canopy glass and the exterior "seen through
// the glass" cockpit parts are hidden while inside (model.setView).
import * as THREE from 'three';
import { CockpitBuilder, DisplayCanvas, facePlane, displayMesh, slab, partMesh, setInteriorAmbient, paintSwitchPanel } from './common.js';
import { strut, loftGeometry, ellipsoid, box } from '../geom.js';
import { instrumentData, hud, ddi, txt } from './instruments.js';

const DEG = Math.PI / 180;
const RAIL_Y = 2.85; // canopy sill height (design frame)
const PZ = 3.98; // main panel face

export function buildFA18Cockpit(model, { renderer } = {}) {
  const eye = model.design.eye;
  const cb = new CockpitBuilder({ size: 1024, regionTop: 0 });
  const S = {
    tub: cb.swatch('tub', '#2c3035'),
    tubDark: cb.swatch('tubDark', '#1f2226'),
    coaming: cb.swatch('coaming', '#141618'),
    panel: cb.swatch('panel', '#2a2e33'),
    bezel: cb.swatch('bezel', '#101113'),
    stick: cb.swatch('stick', '#18191b'),
    grip: cb.swatch('grip', '#2b2c2e'),
    throttle: cb.swatch('throttle', '#3a3e44'),
    bow: cb.swatch('bow', '#25282c'),
    rail: cb.swatch('rail', '#1a3a7a'),
    mirror: cb.swatch('mirror', '#5d7082'),
    yellow: cb.swatch('yellow', '#d6a92a'),
    hudGlass: cb.swatch('hudGlass', '#3d5a4c'),
    metal: cb.swatch('metal', '#8a9097'),
  };
  // ---- tub: inward U-shaped side walls + floor from the panel back to the seat
  const tubSection = (z, o) => Object.assign(o, { cx: 0, cy: RAIL_Y, hTop: 0.02, hBot: 0.5, w: 0.47 - Math.max(0, 4.1 - z) * 0.25, n: 3.2 });
  const tzs = [];
  for (let z = 3.9; z <= 6.0; z += 0.15) tzs.push(z);
  // two halves (the U wraps through theta = 0 at the bottom)
  for (const th of [[0, Math.PI / 2 - 0.02], [(3 * Math.PI) / 2 + 0.02, Math.PI * 2]]) {
    cb.add(loftGeometry({ zs: tzs, section: tubSection, radial: 12, flip: true, theta: th }), S.tub);
  }
  // canopy sills (blue rails, as the exterior) running along the tub edges
  for (const sx of [-1, 1]) cb.add(slab([sx * 0.47, RAIL_Y + 0.02, 5.0], [0.07, 0.05, 2.2], 0.015), S.rail);

  // ---- side consoles with painted switch panels; throttle quadrant on the left
  const consoleL = cb.paintRegion(192, 384, (g, r) => paintSwitchPanel(g, r, { rows: 8, cols: 3, seed: 11, base: '#2e3237', sub: '#262a2e' }));
  const consoleR = cb.paintRegion(192, 384, (g, r) => paintSwitchPanel(g, r, { rows: 8, cols: 3, seed: 12, base: '#2e3237', sub: '#262a2e' }));
  for (const sx of [-1, 1]) {
    cb.add(slab([sx * 0.35, 2.83, 4.95], [0.2, 0.1, 1.5], 0.02), S.tubDark);
    // the console top (switch panels), facing up
    const f = facePlane([sx * 0.35, 2.885, 4.95], 0.18, 1.45, sx < 0 ? consoleL : consoleR, { tilt: Math.PI / 2 });
    cb.add(f);
  }

  // ---- coaming hood over the panel (arched), HUD on top
  const hood = loftGeometry({
    zs: [3.66, 3.8, 3.94, 4.04],
    radial: 22,
    theta: [Math.PI / 2, (3 * Math.PI) / 2],
    capEnd: true,
    section: (z, o) => Object.assign(o, { cx: 0, cy: 3.04, hTop: 0.14 - (z - 3.66) * 0.08, hBot: 0.01, w: 0.4, n: 3.6 }),
  });
  cb.add(hood, S.coaming);
  // HUD: body sitting in the hood, the combiner frame posts and the (tinted) combiner glass edge
  cb.add(slab([0, 3.235, 3.82], [0.22, 0.07, 0.2], 0.02), S.coaming);
  for (const sx of [-0.1, 0.1]) cb.add(strut([sx, 3.25, 3.86], [sx, 3.47, 3.84], 0.007), S.coaming);
  cb.add(strut([-0.1, 3.47, 3.84], [0.1, 3.47, 3.84], 0.006), S.coaming);
  // standby instruments + caution panel on the hood flanks
  const lights = cb.paintRegion(256, 96, (g, r) => paintSwitchPanel(g, r, { rows: 2, cols: 6, seed: 5, knobs: 0, annunciators: 1, lit: 0.1, base: '#202326', sub: '#1a1c1f' }));
  for (const sx of [-1, 1]) cb.face([sx * 0.27, 3.08, 4.045], 0.14, 0.05, lights, { tilt: 0.25 });

  // ---- main panel (below the hood) with bezels for the DDIs, AMPCD and UFC
  const panelTilt = 12 * DEG;
  const panel = slab([0, 0, 0], [0.76, 0.5, 0.06], 0.03);
  panel.rotateX(-panelTilt);
  panel.translate(0, 2.8, PZ - 0.035);
  cb.add(panel, S.panel);
  const panelFace = cb.paintRegion(512, 256, (g, r) => paintSwitchPanel(g, r, { rows: 5, cols: 8, seed: 21, base: '#2a2e33', sub: '#24282c', knobs: 0.25, annunciators: 0.25 }));
  cb.face([0, 2.8, PZ + 0.0], 0.74, 0.46, panelFace, { tilt: panelTilt });
  // DU bezels (squares with OSB button rows)
  const duY = 2.99;
  const du = 0.15;
  for (const [x, y, w] of [[-0.2, duY, du], [0.2, duY, du], [0, 2.73, 0.135]]) {
    const b = slab([0, 0, 0], [w + 0.045, w + 0.045, 0.02], 0.01);
    b.rotateX(-panelTilt);
    b.translate(x, y, PZ + 0.012 + (2.8 - y) * Math.tan(panelTilt));
    cb.add(b, S.bezel);
  }
  // ejection handle between the knees (yellow / black)
  cb.add(ellipsoid([0, 2.62, 4.5], [0.07, 0.022, 0.022]), S.yellow);

  // ---- windscreen frame from inside (the arch at the windscreen / canopy joint) + mirrors
  const bowSection = (z, o) => Object.assign(o, { cx: 0, cy: RAIL_Y - 0.02, hTop: 0.6, hBot: 0.05, w: 0.47, n: 2.1 });
  cb.add(loftGeometry({ zs: [3.94, 4.01], radial: 30, flip: true, theta: [Math.PI / 2 - 0.05, (3 * Math.PI) / 2 + 0.05], section: bowSection }), S.bow);
  for (const [sx, sy, rz] of [[-0.31, 3.29, 0.8], [0, 3.415, 0], [0.31, 3.29, -0.8]]) {
    const fr = box([0, 0, 0], [0.11, 0.036, 0.014]);
    fr.rotateX(0.3);
    fr.rotateZ(rz);
    fr.translate(sx, sy, 4.02);
    cb.add(fr, S.bow);
    const m = box([0, 0, 0], [0.095, 0.026, 0.004]);
    m.rotateX(0.3);
    m.rotateZ(rz);
    m.translate(sx, sy, 4.029);
    cb.add(m, S.mirror);
  }

  const built = cb.build(renderer, 'fa18-cockpit');
  const group = new THREE.Group();
  group.name = 'fa18-cockpit';
  group.add(built.mesh);

  // ---- DDIs / AMPCD / UFC (one display canvas)
  const data = {};
  const D = new DisplayCanvas(1024, 448, (g) => {
    if (data.heading === undefined) return;
    ddi(g, 0, 0, 320, 320, data, 'adi');
    ddi(g, 352, 0, 320, 320, data, 'sa');
    ddi(g, 704, 0, 320, 320, data, 'sa');
    g.fillStyle = '#050605';
    g.fillRect(0, 320, 512, 128);
    txt(g, `${String(Math.round(data.heading)).padStart(3, '0')}  ${Math.round(data.ias)}  ${Math.round(data.alt)}`, 256, 384, 40, '#6dff8a', 'center', 'middle', 'Courier New, monospace');
  });
  const quadAt = (x, y, w, h, uv, dz = 0.024) => facePlane([x, y, PZ + dz + (2.8 - y) * Math.tan(panelTilt)], w, h, uv, { tilt: panelTilt });
  const quads = [
    quadAt(-0.2, duY, du, du, D.uv(0, 0, 320, 320)),
    quadAt(0.2, duY, du, du, D.uv(352, 0, 320, 320)),
    quadAt(0, 2.73, 0.135, 0.135, D.uv(704, 0, 320, 320)),
    facePlane([0, 3.06, 4.046], 0.15, 0.045, D.uv(0, 320, 512, 128), { tilt: 0.25 }), // UFC on the hood face
  ];
  const displays = displayMesh(quads, D, 'fa18-displays');
  displays.material.toneMapped = true;
  group.add(displays);

  // ---- HUD combiner (additive green symbology, conformal from the design eye)
  const hudW = 0.2;
  const hudH = 0.22;
  const hudC = [0, 3.36, 3.845];
  const hudDist = eye[2] - hudC[2];
  const pxPerDeg = (512 / hudH) * hudDist * Math.tan(DEG);
  const boreY = 256 - ((eye[1] - hudC[1]) / hudH) * 512;
  const H = new DisplayCanvas(512, 512, (g, W, Hh) => {
    if (data.heading === undefined) return;
    hud(g, W, Hh, data, pxPerDeg, boreY);
  }, { hz: 20 });
  const hudPlane = facePlane(hudC, hudW, hudH, H.uv(0, 0, 512, 512));
  const hudMat = new THREE.MeshBasicMaterial({ map: H.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 });
  const hudMesh = new THREE.Mesh(hudPlane, hudMat);
  hudMesh.name = 'fa18-hud';
  hudMesh.renderOrder = 3;
  hudMesh.frustumCulled = false;
  group.add(hudMesh);
  // faint green-tinted combiner glass
  const glassGeo = new THREE.PlaneGeometry(hudW, hudH);
  glassGeo.translate(hudC[0], hudC[1], hudC[2] - 0.002);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x6fae8a, transparent: true, opacity: 0.06, depthWrite: false });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.renderOrder = 2;
  group.add(glass);

  // ---- stick + throttles
  const paint = (parts, sw) => {
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, sw.u, sw.v);
    }
    return parts;
  };
  const stickPivot = [0, 2.5, 4.62];
  const stick = partMesh(
    [
      ...paint([strut([0, 2.5, 4.62], [0, 2.86, 4.58], 0.016), ellipsoid([0, 2.52, 4.62], [0.07, 0.03, 0.07])], S.stick),
      ...paint([slab([0, 2.93, 4.56], [0.04, 0.13, 0.05], 0.018), box([0, 3.0, 4.54], [0.035, 0.02, 0.03])], S.grip),
      ...paint([ellipsoid([0.012, 2.96, 4.535], [0.008, 0.008, 0.008])], S.yellow),
    ],
    built.material,
    stickPivot,
    'fa18-stick',
  );
  group.add(stick);
  const throttles = [];
  for (const dx of [-0.025, 0.025]) {
    const x = -0.36 + dx;
    const pivot = [x, 2.88, 4.75];
    const m = partMesh(paint([strut([x, 2.88, 4.75], [x, 3.0, 4.68], 0.01), slab([x, 3.03, 4.67], [0.03, 0.05, 0.08], 0.012)], S.throttle), built.material, pivot, 'fa18-throttle');
    group.add(m);
    throttles.push(m);
  }

  return {
    group,
    triangles: built.geometry.index.count / 3 + displays.geometry.index.count / 3 + 400,
    update(vs, dt, ctx) {
      const av = ctx?.aircraftVisual;
      if (!av?.holder) return;
      instrumentData(data, vs, av.holder, av.replay?.active ? null : ctx.aircraft?.state, dt);
      D.update(dt);
      setInteriorAmbient(built.material, ctx?.env);
      // screens are dimmed for night flying
      displays.material.color.setScalar(1 - 0.3 * (ctx?.env?.nightFactor ?? 0));
      H.update(dt);
      stick.rotation.set(-(vs.surfaces?.elevator ?? 0) * 12 * DEG, 0, -(vs.surfaces?.aileron ?? 0) * 12 * DEG);
      const thr = (vs.throttle ?? 0) + 0.15 * (vs.afterburner ?? 0);
      for (const t of throttles) t.rotation.x = -(thr - 0.5) * 45 * DEG;
    },
    dispose() {
      built.geometry.dispose();
      built.material.dispose();
      built.texture?.dispose();
      displays.geometry.dispose();
      displays.material.dispose();
      D.dispose();
      H.dispose();
      hudPlane.dispose();
      hudMat.dispose();
      glassGeo.dispose();
      glassMat.dispose();
      stick.geometry.dispose();
      for (const t of throttles) t.geometry.dispose();
    },
  };
}
