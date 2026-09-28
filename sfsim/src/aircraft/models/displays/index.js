// Cockpit glass displays (agent M). FlightGear draws them with Nasal/Canvas, which we cannot run, so we
// render MSFS-like displays with Canvas2D into CanvasTextures mapped on the screen meshes (materials
// tagged extras.display = '<id>' by tools/M). createDisplays(typeId, ctx) -> { update(player, dt, props, night), dispose() } | null
export async function createDisplays(typeId, ctx) {
  if (!ctx.displayMats?.length) return null;
  if (typeId === 'a320') return (await import('./a320.js')).createA320Displays(ctx);
  if (typeId === 'f16') return (await import('./f16.js')).createF16Displays(ctx);
  return null;
}
