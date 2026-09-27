// Aircraft 3D models (agent G2). Contract: ARCHITECTURE.md §9.
//
//   createAircraftModel(typeId, engine) -> {
//     object3d,                     // THREE.Group in world space (pose copied every update)
//     update(state, pose, dt),      // animate surfaces, gear, props/fans, lights, cockpit displays
//     setView(mode),                // 'cockpit' | 'external'
//     dispose(),
//   }
//
// Each type module builds a skinned model (one SkinnedMesh per material, moving parts are
// bones) + a LightRig; the cockpit module (src/aircraft/cockpit) adds the interior.

import * as THREE from 'three';
import { AIRCRAFT_DEFS } from '../defs/index.js';
import { buildC172 } from './c172.js';
import { buildA320 } from './a320.js';
import { buildF18 } from './f18.js';
import * as cockpitMod from '../cockpit/index.js';

const BUILDERS = { c172: buildC172, a320: buildA320, f18: buildF18 };
const _cockpitMod = cockpitMod;

/**
 * Create the visual model for an aircraft type.
 * @param {'c172'|'a320'|'f18'} typeId
 * @param {object} engine
 */
export function createAircraftModel(typeId, engine) {
  const def = AIRCRAFT_DEFS[typeId] || AIRCRAFT_DEFS.c172;
  const object3d = new THREE.Group();
  object3d.name = `aircraft-${def.id}`;
  let impl = null, cockpit = null, view = 'external', disposed = false, t = 0;
  const fallback = makeFallback(def);
  object3d.add(fallback);

  const attach = (built) => {
    if (disposed) { built.dispose?.(); return; }
    impl = built;
    object3d.remove(fallback);
    fallback.geometry.dispose(); fallback.material.dispose();
    object3d.add(built.group);
    tryCockpit();
    applyView();
  };
  const tryCockpit = () => {
    if (!impl || cockpit || !_cockpitMod?.createCockpit) return;
    try {
      cockpit = _cockpitMod.createCockpit(def.id, def, engine, impl);
      if (cockpit) impl.group.add(cockpit.group);
    } catch (e) { console.warn('[aircraft-model] cockpit failed', e); cockpit = null; }
  };
  const applyView = () => {
    if (!impl) return;
    impl.setView?.(view);
    cockpit?.setView?.(view);
  };
  try { attach(BUILDERS[def.id](def, engine)); } catch (e) { console.warn(`[aircraft-model] build ${def.id} failed`, e); }

  return {
    object3d,
    get view() { return view; },
    get ready() { return !!impl; },
    update(state, pose, dt = 0) {
      if (disposed) return;
      try {
        if (pose?.position) object3d.position.copy(pose.position);
        else if (state?.position) object3d.position.copy(state.position);
        if (pose?.quaternion) object3d.quaternion.copy(pose.quaternion);
        else if (state?.quaternion) object3d.quaternion.copy(state.quaternion);
        dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.25) : 0;
        t += dt;
        if (!impl || !state) return;
        object3d.updateMatrix();
        impl.animate(state, dt, t, view);
        cockpit?.update?.(state, dt, t, view);
      } catch (e) {
        if (!this._warned) { console.warn('[aircraft-model] update failed', e); this._warned = true; }
      }
    },
    setView(mode) {
      view = mode === 'cockpit' ? 'cockpit' : 'external';
      applyView();
    },
    dispose() {
      disposed = true;
      try { cockpit?.dispose?.(); } catch (e) { console.warn(e); }
      try { impl?.dispose?.(); } catch (e) { console.warn(e); }
      object3d.removeFromParent();
    },
  };
}

function makeFallback(def) {
  const g = def.geometry;
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(g.fuselageWidth / 2, g.length * 0.8, 4, 12).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.5 }));
  m.name = 'aircraft-fallback';
  return m;
}
