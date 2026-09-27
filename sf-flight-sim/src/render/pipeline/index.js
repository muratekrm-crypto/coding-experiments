// STUB — to be implemented by: Agent C1 (atmosphere, lighting, post-processing)
// Contract: see ARCHITECTURE.md §Rendering pipeline.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';

export async function create(engine) {
  engine.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  return {
    name: 'pipeline',
    order: ORDER.UI + 100,
    render() { engine.renderer.render(engine.scene, engine.camera); },
  };
}
