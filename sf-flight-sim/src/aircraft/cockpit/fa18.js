// F/A-18 cockpit: coaming + HUD (conformal green symbology on the combiner, additive), two DDIs +
// AMPCD + UFC (animated), side consoles with the throttles, centre stick following the controls,
// inner canopy bow. The exterior canopy glass is hidden while inside (model.setView).
import * as THREE from 'three';
import { CockpitBuilder, DisplayCanvas, facePlane, displayMesh, slab, partMesh, setInteriorAmbient } from './common.js';
import { strut, loftGeometry, ellipsoid } from '../geom.js';
import { instrumentData, hud, ddi, txt } from './instruments.js';

const DEG = Math.PI / 180;

export function buildFA18Cockpit(model, { renderer } = {}) {
  const eye = model.design.eye;
  const cb = new CockpitBuilder({ size: 512 });
  const S = {
    panel: cb.swatch('panel', '#2f3338'),
    coaming: cb.swatch('coaming', '#17191c'),
    console: cb.swatch('console', '#2a2e33'),
    stick: cb.swatch('stick', '#1a1b1d'),
    throttle: cb.swatch('throttle', '#3a3e44'),
    bow: cb.swatch('bow', '#24272b'),
    yellow: cb.swatch('yellow', '#d6a92a'),
  };
  const PZ = 3.86;
  // main panel + coaming
  cb.add(slab([0, 2.9, PZ - 0.04], [0.74, 0.56, 0.08], 0.03), S.panel);
  const coam = slab([0, 3.17, PZ - 0.1], [0.8, 0.06, 0.32], 0.03);
  cb.add(coam, S.coaming);
  // HUD body on the coaming + combiner frame posts
  cb.add(slab([0, 3.22, PZ - 0.06], [0.24, 0.08, 0.2], 0.02), S.coaming);
  for (const sx of [-0.112, 0.112]) cb.add(strut([sx, 3.24, PZ - 0.05], [sx, 3.47, PZ - 0.07], 0.006), S.coaming);
  cb.add(strut([-0.112, 3.47, PZ - 0.07], [0.112, 3.47, PZ - 0.07], 0.006), S.coaming);
  // side consoles
  for (const sx of [-1, 1]) cb.add(slab([sx * 0.38, 2.86, 4.6], [0.16, 0.08, 1.2], 0.02), S.console);
  // inner canopy bow (arch over the pilot at the windscreen frame)
  const railY = 2.85;
  cb.add(
    loftGeometry({
      zs: [3.93, 3.97],
      radial: 24,
      flip: true,
      theta: [Math.PI / 2, (3 * Math.PI) / 2],
      section: (z, o) => Object.assign(o, { cx: 0, cy: railY - 0.02, hTop: 0.62, hBot: 0.05, w: 0.47, n: 2.1 }),
    }),
    S.bow,
  );
  // yellow/black ejection handle in front of the seat
  cb.add(ellipsoid([0, 2.95, 5.15], [0.08, 0.025, 0.025]), S.yellow);

  const built = cb.build(renderer, 'fa18-cockpit');
  const group = new THREE.Group();
  group.name = 'fa18-cockpit';
  group.add(built.mesh);

  // ---- DDIs / AMPCD / UFC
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
  const s = 0.145;
  const quads = [
    facePlane([-0.205, 3.02, PZ + 0.002], s, s, D.uv(0, 0, 320, 320)),
    facePlane([0.205, 3.02, PZ + 0.002], s, s, D.uv(352, 0, 320, 320)),
    facePlane([0, 2.93, PZ + 0.002], 0.12, 0.12, D.uv(704, 0, 320, 320)),
    facePlane([0, 3.105, PZ + 0.003], 0.13, 0.042, D.uv(0, 320, 512, 128)),
  ];
  const displays = displayMesh(quads, D, 'fa18-displays');
  displays.material.toneMapped = true;
  group.add(displays);

  // ---- HUD combiner (additive green symbology, conformal from the design eye)
  const hudW = 0.22;
  const hudH = 0.24;
  const hudC = [0, 3.37, PZ - 0.05];
  const hudDist = eye[2] - hudC[2];
  const pxPerDeg = (512 / hudH) * hudDist * Math.tan(DEG);
  const boreY = 256 - ((eye[1] - hudC[1]) / hudH) * 512;
  const H = new DisplayCanvas(512, 512, (g, W, Hh) => {
    if (data.heading === undefined) return;
    hud(g, W, Hh, data, pxPerDeg, boreY);
  }, { hz: 20 });
  const hudPlane = facePlane(hudC, hudW, hudH, H.uv(0, 0, 512, 512));
  const hudMat = new THREE.MeshBasicMaterial({ map: H.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.9 });
  const hudMesh = new THREE.Mesh(hudPlane, hudMat);
  hudMesh.name = 'fa18-hud';
  hudMesh.renderOrder = 3;
  hudMesh.frustumCulled = false;
  group.add(hudMesh);

  // ---- stick + throttles
  const paint = (parts, sw) => {
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, sw.u, sw.v);
    }
    return parts;
  };
  const stickPivot = [0, 2.6, 4.2];
  const stick = partMesh(paint([strut([0, 2.6, 4.2], [0, 2.92, 4.17], 0.018), slab([0, 2.97, 4.16], [0.045, 0.1, 0.05], 0.02)], S.stick), built.material, stickPivot, 'fa18-stick');
  group.add(stick);
  const thrPivot = [-0.36, 2.9, 4.5];
  const throttle = partMesh(paint([strut([-0.36, 2.9, 4.5], [-0.36, 3.02, 4.42], 0.012), slab([-0.36, 3.04, 4.41], [0.07, 0.05, 0.08], 0.02)], S.throttle), built.material, thrPivot, 'fa18-throttle');
  group.add(throttle);

  return {
    group,
    triangles: built.geometry.index.count / 3 + 200,
    update(vs, dt, ctx) {
      const av = ctx?.aircraftVisual;
      if (!av?.holder) return;
      instrumentData(data, vs, av.holder, av.replay?.active ? null : ctx.aircraft?.state, dt);
      D.update(dt);
      setInteriorAmbient(built.material, ctx?.env);
      H.update(dt);
      stick.rotation.set(-(vs.surfaces?.elevator ?? 0) * 14 * DEG, 0, -(vs.surfaces?.aileron ?? 0) * 14 * DEG);
      throttle.rotation.x = -((vs.throttle ?? 0) - 0.5) * 40 * DEG;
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
      stick.geometry.dispose();
      throttle.geometry.dispose();
    },
  };
}

