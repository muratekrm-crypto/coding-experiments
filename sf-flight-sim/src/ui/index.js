// STUB — to be implemented by: Agent H (UI, camera, audio)
// Loading screen, main menu, HUD, map, pause menu.
// Contract: see ARCHITECTURE.md. Must export: async function create(engine, { onProgress }) -> system | null

export async function create(engine, { onProgress } = {}) {
  onProgress?.(1);
  return null;
}
