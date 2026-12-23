import type { SurfaceSpec } from './types';

/** What floors, walls and the shopfront can be made of. */
export const floors: SurfaceSpec[] = [
  { id: 'old_boards', name: 'Old boards', material: 'wood_floor', ink: 'clay' },
  { id: 'terrazzo_grey', name: 'Terrazzo, grey', material: 'terrazzo', ink: 'steel' },
  { id: 'blue_lino', name: 'Blue lino', material: 'lino', ink: 'sea' },
  { id: 'brick', name: 'Brick', material: 'brick', ink: 'clay' },
];

export const finishes: SurfaceSpec[] = [
  { id: 'paint_oat', name: 'Oat paint', material: 'wall_paint', ink: 'oat' },
  { id: 'paint_paper', name: 'Paper white paint', material: 'wall_paint', ink: 'paper' },
  { id: 'paint_mint', name: 'Mint paint', material: 'wall_paint', ink: 'mint' },
];

export const fronts: SurfaceSpec[] = [{ id: 'as_found', name: 'As found', material: 'wood_paint_teal', ink: 'teal' }];
