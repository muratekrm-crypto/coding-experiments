/**
 * Rıza's table. What can turn up on it, and how each sort of part tells a hand what is the matter with
 * it. What one sees on it and how far it rocks is the same as in a car (`cars/kinds.ts`); here is only
 * what the car would hide. He sells no brakes. Even a doctor has only two feet.
 *
 * Doctors and lives are names for whoever writes his stories. No two mornings the same doctor.
 */
import type { Table } from '../sim/trade/types.ts';

export const table: Table = {
  kinds: {
    // A dry bearing rubs. Brushes that are worn down rattle in their holders. Burnt lacquer stinks for years.
    alternator: { often: 3, spins: true, shake: 'wear' },
    starter: { often: 2, spins: true, shake: 'wear', sniff: { of: 'damage', smells: 'paint' } },
    water_pump: { often: 3, spins: true, press: 'wear' },
    distributor: { often: 1.5, spins: true },
    bearing: { often: 1.5, spins: true, shake: 'wear' },
    // Nobody sees what has cooked inside a coil. One that has lost its oil gurgles.
    coil: { often: 2.5, sniff: { of: 'damage', smells: 'paint' }, shake: 'wear' },
    // A cracked float chamber never stops smelling, and a worn spindle clacks.
    carburettor: { often: 1.5, sniff: { of: 'damage', smells: 'petrol' }, shake: 'wear' },
    fuel_pump: { often: 1.5, sniff: { of: 'damage', smells: 'petrol' }, press: 'wear' },
    // Where water has sweated through a seam for a year it smells sweet.
    radiator: { often: 2, sniff: { of: 'wear', smells: 'sweet' } },
    hose: { often: 1.5, press: 'wear' },
    silencer: { often: 1.5, shake: 'wear' },
    damper: { often: 1, shake: 'wear' },
    belt: { often: 1 },
    lead: { often: 1.5 },
    points: { often: 0.5 },
    dist_cap: { often: 1 },
    battery: { often: 1 },
    clutch: { often: 0.5 },
  },
  doctors: ['teeth', 'eyes', 'children', 'bones', 'animals', 'hearts', 'skin', 'ears', 'nerves', 'the navy', 'retired', 'philosophy'],
  lives: ['to the surgery', 'sundays', 'the seaside', 'weddings', 'under a blanket', 'his mother', 'one winter', 'the hospital car park', 'never uphill'],
};
