// STUB — to be implemented by: Agent A (data pipeline)
// Contract: see ARCHITECTURE.md §Data. Must export:
//   async function loadWorldData(engine, onProgress(fraction, label)) -> WorldData
export async function loadWorldData(engine, onProgress) {
  onProgress?.(1, 'no data');
  return null;
}
