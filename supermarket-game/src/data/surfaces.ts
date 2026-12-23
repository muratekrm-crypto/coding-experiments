import type { SurfaceSpec } from './types';

/** What floors, walls and the shopfront can be made of. */
export const floors: SurfaceSpec[] = [
  { id: 'old_boards', name: 'Old boards', material: 'wood_boards', ink: 'oak', second: 'oat' },
  { id: 'terrazzo_grey', name: 'Terrazzo, grey', material: 'terrazzo', ink: 'steel' },
  { id: 'blue_lino', name: 'Blue lino', material: 'lino', ink: 'sea' },
  { id: 'brick', name: 'Brick', material: 'brick', ink: 'clay' },
];

export const finishes: SurfaceSpec[] = [
  { id: 'paint_oat', name: 'Oat paint', material: 'wall_paint', ink: 'paper', tint: { ink: 'butter', share: 0.2 }, low: 'bottle', lowTint: { ink: 'teal', share: 0.6 } },
  { id: 'paint_paper', name: 'Paper white paint', material: 'wall_paint', ink: 'paper', tint: { ink: 'butter', share: 0.1 }, low: 'mint', lowTint: { ink: 'clay', share: 0.22 } },
  { id: 'paint_mint', name: 'Mint paint', material: 'wall_paint', ink: 'mint', low: 'paper' },
];

export const fronts: SurfaceSpec[] = [{ id: 'as_found', name: 'As found', material: 'wood_paint_teal', ink: 'teal' }];
