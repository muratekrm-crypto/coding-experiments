// Distance-based LOD for landmarks: each item has a world bounding box and levels
// [{ max: metres, objects: [Object3D] }] ordered near -> far. Objects of the active level are visible.
import * as THREE from 'three';

export class LodManager {
  constructor() { this.items = []; this.scale = 1; }
  add(name, box, levels) {
    const it = { name, box: box.clone(), levels, cur: -2 };
    for (const l of levels) for (const o of l.objects) o.visible = false;
    this.items.push(it);
    return it;
  }
  /** Distance scale (quality): >1 keeps detail further away. */
  setScale(s) { this.scale = s; }
  update(cam) {
    for (const it of this.items) {
      const d = it.box.distanceToPoint(cam) / this.scale;
      let lv = -1;
      for (let k = 0; k < it.levels.length; k++) {
        const m = it.levels[k].max * (k === it.cur ? 1.06 : k === it.cur + 1 ? 0.97 : 1);
        if (d < m) { lv = k; break; }
      }
      if (lv === it.cur) continue;
      if (it.cur >= 0) for (const o of it.levels[it.cur].objects) o.visible = false;
      if (lv >= 0) for (const o of it.levels[lv].objects) o.visible = true;
      it.cur = lv;
    }
  }
  /** Force a level for all items (debug / screenshots). */
  forceLevel(lv) {
    for (const it of this.items) {
      for (let k = 0; k < it.levels.length; k++) for (const o of it.levels[k].objects) o.visible = k === Math.min(lv, it.levels.length - 1);
      it.cur = -3;
    }
  }
}

export function boxOf(obj) { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj); }
