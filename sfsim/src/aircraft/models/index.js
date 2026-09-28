// Aircraft visual models (agent M). Contract: ARCHITECTURE §7.
//
//   const model = await loadAircraftModel('c172p' | 'a320' | 'f16', engine)
//   model.object3d          THREE.Group placed by P at the JSBSim VRP pose (body frame: +X right, +Y up, -Z fwd)
//   model.meta              models/<id>/meta.json (eye, lights, credits, stats)
//   model.eye               Vector3 pilot eye point (body frame, relative to the VRP)
//   model.update(player, dt)  FlightGear animations + instruments + lights + displays
//   model.setView('cockpit' | 'external')
//   model.props             FGProps (FG property emulation; props.set(path, v) overrides for tests)
//   model.dispose()
//
// Assets: models/<id>/model.glb (+ cockpit.glb), anim.json, meta.json produced by tools/M/convert.py.
// Every animated FG object is a bone (pivot baked); merged meshes carry a per-vertex bone index
// (_BONE) and are skinned, so each material is one draw call no matter how many parts move.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fetchArrayBuffer, fetchJSON } from '../../core/net.js';
import { FGProps } from './props.js';
import { buildBones, compileState } from './anim.js';
import { AircraftLights } from './lights.js';
import { createDisplays } from './displays/index.js';
import { tuneMaterial } from './materials.js';
import { AfterburnerFlame } from './effects.js';

export { FGProps };

const _camLocal = new THREE.Vector3();
const _camWorld = new THREE.Vector3();
const _inv = new THREE.Matrix4();

function parseGLB(buffer) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return new Promise((resolve, reject) => loader.parse(buffer, '', resolve, reject));
}

/** Load a converted FlightGear aircraft. Never throws for optional parts (cockpit, displays). */
export async function loadAircraftModel(typeId, engine, opts = {}) {
  const base = `models/${typeId}/`;
  const [meta, anim] = await Promise.all([fetchJSON(base + 'meta.json'), fetchJSON(base + 'anim.json')]);
  const files = Object.keys(meta.files || { 'model.glb': 1 });
  const gltfs = await Promise.all(files.map(async (f) => {
    try { return { file: f, gltf: await parseGLB(await fetchArrayBuffer(base + f, opts.onProgress)) }; }
    catch (e) { console.warn(`[models] ${typeId}/${f} failed`, e); if (f === 'model.glb') throw e; return null; }
  }));
  const props = new FGProps(typeId);
  const skel = buildBones(anim, props);
  const object3d = new THREE.Group();
  object3d.name = `aircraft:${typeId}`;
  object3d.add(skel.root);
  const boneInverses = skel.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.userData.pivot.x, -b.userData.pivot.y, -b.userData.pivot.z));
  const skeleton = new THREE.Skeleton(skel.bones, boneInverses);
  const identity = new THREE.Matrix4();
  const renderer = engine?.renderer;
  const maxAniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);

  const groups = { exterior: new THREE.Group(), cockpit: new THREE.Group(), pilot: new THREE.Group() };
  for (const [k, g] of Object.entries(groups)) { g.name = k; object3d.add(g); }
  const stateMats = new Map();        // state id -> [materials]
  const displayMats = [];
  const meshes = [];
  let tris = 0;
  for (const item of gltfs) {
    if (!item) continue;
    item.gltf.scene.updateMatrixWorld(true);
    const src = [];
    item.gltf.scene.traverse((o) => { if (o.isMesh) src.push(o); });
    for (const m of src) {
      const geo = m.geometry;
      // glTF nodes are identity; bake just in case
      if (!m.matrixWorld.equals(identity)) geo.applyMatrix4(m.matrixWorld);
      const mx = m.material.userData || {};
      const part = mx.part || (item.file === 'cockpit.glb' ? 'cockpit' : 'exterior');
      const mat = tuneMaterial(m.material, { typeId, maxAniso, part, meta });
      let mesh;
      const boneAttr = geo.getAttribute('_bone');
      if (boneAttr) {
        const n = boneAttr.count;
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { si[i * 4] = boneAttr.getX(i); sw[i * 4] = 1; }
        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        geo.deleteAttribute('_bone');
        mesh = new THREE.SkinnedMesh(geo, mat);
        mesh.bind(skeleton, identity);
        mesh.frustumCulled = false;
      } else {
        mesh = new THREE.Mesh(geo, mat);
      }
      mesh.name = m.name;
      mesh.castShadow = part !== 'cockpit' || !!opts.cockpitShadows;
      mesh.receiveShadow = true;
      if (mat.transparent) { mesh.castShadow = false; mesh.renderOrder = mat.userData.glass ? 3 : 2; }
      mesh.userData.part = part;
      (groups[part] || groups.exterior).add(mesh);
      meshes.push(mesh);
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      if (mx.state !== undefined) { if (!stateMats.has(mx.state)) stateMats.set(mx.state, []); stateMats.get(mx.state).push(mat); }
      if (mx.display) displayMats.push({ id: mx.display, mesh, material: mat });
    }
  }
  // material state animations
  const stateUps = [];
  for (const [id, mats] of stateMats) {
    const st = anim.states[id];
    if (!st) continue;
    for (const mat of mats) { const u = compileState(st, mat, props, { emissiveScale: meta.extra?.emissiveScale }); if (u) stateUps.push(u); }
  }
  // lightmaps (FG model-combined lightmap-factor, usually a panel-light property): emissive intensity
  const lmUps = [];
  const LM = meta.extra?.lightmapScale ?? 2.5;
  for (const mesh of meshes) {
    const mat = mesh.material, lm = mat.userData?.lightmap;
    if (!lm || mat.userData._lm) continue;
    mat.userData._lm = true;
    const f = lm.factor;
    const g = f && typeof f === 'object' && f.use ? props.getter(f.use) : null;
    const k = typeof f === 'number' ? f : 1;
    lmUps.push((night) => { const v = g ? g() : k * night; mat.emissiveIntensity = Math.max(0, v) * LM; });
  }
  // lights, displays
  const lights = new AircraftLights(meta.lights, object3d, { engine });
  let displays = null;
  try { displays = await createDisplays(typeId, { displayMats, props, meta, engine, object3d }); } catch (e) { console.warn('[models] displays failed', e); }

  let flame = null;
  const ab = meta.extra?.afterburner;
  if (ab) { const f = ab.fg || [5.4, 0, 0]; flame = new AfterburnerFlame(object3d, { pos: [f[1], f[2], f[0] + 0.15], radius: ab.radius || 0.4, length: ab.length || 3.3 }); }
  const eye = new THREE.Vector3().fromArray(meta.eye || [0, 1, 0]);
  const cockpitRange = meta.cockpitRange || 60;
  let view = 'external';
  let t = 0;
  const ctx = { dt: 0, t: 0, camLocal: _camLocal, camWorld: _camWorld, camDist: 50 };

  const model = {
    typeId, object3d, meta, anim, props, eye, skeleton, meshes, groups, lights, displays,
    eyePitchDeg: meta.eyePitchDeg || 0,
    stats: { triangles: tris, meshes: meshes.length, bones: skel.bones.length },
    get view() { return view; },
    setView(v) {
      view = v === 'cockpit' ? 'cockpit' : 'external';
      groups.pilot.visible = view !== 'cockpit';
      for (const name of meta.hide_in_cockpit || []) { const o = object3d.getObjectByName(name); if (o) o.visible = view !== 'cockpit'; }
    },
    update(player, dt) {
      t += dt;
      const env = engine?.env;
      props.update(player, dt, env, view);
      // camera in the model frame (for billboards / flash / range / light sectors / cockpit LOD)
      const cam = engine?.camera;
      if (cam) {
        object3d.updateWorldMatrix(true, false);
        cam.getWorldPosition(_camWorld);
        _inv.copy(object3d.matrixWorld).invert();
        _camLocal.copy(_camWorld).applyMatrix4(_inv);
      } else { _camLocal.set(15, 5, 25); _camWorld.copy(_camLocal); }
      ctx.dt = dt; ctx.t = t; ctx.camDist = _camLocal.length();
      skel.update(ctx);
      for (let i = 0; i < stateUps.length; i++) stateUps[i]();
      groups.cockpit.visible = view === 'cockpit' || ctx.camDist < cockpitRange;
      const night = env?.nightFactor ?? 0;
      const pxAngle = cam ? THREE.MathUtils.degToRad(cam.fov) / Math.max(1, engine.height || 720) : 0.001;
      lights.update({ lights: player?.lights, props, camLocal: _camLocal, camDist: ctx.camDist, night, pxAngle, t, view });
      if (flame) flame.update(dt, !!player?.state?.afterburner, player?.state?.throttle?.[0] ?? 1);
      if (displays && (view === 'cockpit' || ctx.camDist < 40)) displays.update(player, dt, props, night);
      for (let i = 0; i < lmUps.length; i++) lmUps[i](night);
    },
    dispose() {
      lights.dispose();
      flame?.dispose();
      displays?.dispose?.();
      object3d.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          const m = o.material;
          for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'alphaMap']) m[k]?.dispose?.();
          m.dispose();
        }
      });
      skeleton.dispose();
      object3d.removeFromParent();
    },
  };
  model.setView('external');
  return model;
}
