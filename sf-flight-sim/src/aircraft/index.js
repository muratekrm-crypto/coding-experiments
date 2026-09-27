// STUB — to be implemented by: Agent G1 (flight dynamics)
// Aircraft manager: FDM, controls, systems; uses aircraft/models for visuals.
// Contract: see ARCHITECTURE.md. Must export: async function create(engine, { onProgress }) -> system | null

export async function create(engine, { onProgress } = {}) {
  onProgress?.(1);
  return null;
}
