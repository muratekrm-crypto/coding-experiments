// Cockpit interiors (visible only in the cockpit camera): interior shell with window cut-outs,
// panel with live instruments (canvas texture redrawn ~20 Hz), glareshield, yoke/stick, seats,
// levers. Built lazily the first time the cockpit view is used (keeps aircraft swaps cheap).
// Draw calls: interior (1) + instrument panel (1) (+ HUD combiner on the Hornet).
import * as THREE from 'three';
import { readInstruments } from './instruments.js';
import { buildC172Cockpit } from './c172.js';
import { buildB737Cockpit } from './b737.js';
import { buildFA18Cockpit } from './fa18.js';

const BUILDERS = { c172: buildC172Cockpit, b737: buildB737Cockpit, fa18: buildFA18Cockpit };

/**
 * @param {import('../models/index.js').AircraftModel} model
 * @param {object} ctx engine context (renderer for anisotropy)
 * @returns {Cockpit|null}
 */
export function buildCockpit(model, ctx) {
  const build = BUILDERS[model.id];
  if (!build) return null;
  const parts = build(model, ctx);
  return new Cockpit(model, parts);
}

export class Cockpit {
  constructor(model, parts) {
    this.model = model;
    this.parts = parts;
    this.root = parts.root;
    this.root.visible = false;
    model.inner.add(this.root);
    this.acc = 1;
    this.interval = parts.interval ?? 1 / 20;
  }

  /** Called every frame while the cockpit view is active. */
  update(state, vs, dt, night) {
    const p = this.parts;
    this.acc += dt;
    if (this.acc >= this.interval || dt === 0) {
      this.acc = 0;
      const I = readInstruments(state);
      p.redraw(I, vs);
      for (const t of p.textures ?? []) t.needsUpdate = true;
    }
    p.animate?.(vs, state, dt);
    if (p.panelMaterial) p.panelMaterial.emissiveIntensity = (p.emissiveDay ?? 0.35) + ((p.emissiveNight ?? 0.9) - (p.emissiveDay ?? 0.35)) * night;
  }

  dispose() {
    this.parts.dispose?.();
    this.root.removeFromParent();
  }
}

export { interiorMaterials, canvasTexture, cutWindows } from './common.js';
