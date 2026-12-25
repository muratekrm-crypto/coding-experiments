/** Three bottles that the pack of the tools hasn't got: what the street keeps coolant, petrol and brake cleaner in. */
import { Matrix4, Vector3 } from 'three';
import { all, turned } from '../../../world/corner/shape.ts';
import type { P2, Shape } from '../../../world/corner/shape.ts';
import type { Looks } from './vessel.ts';

/** Metres over its foot where a hand takes one. */
const TAKEN = 0.085;

/** A strip of paper round it, a hair off the glass. */
const band = (r: number, low: number, high: number): Shape => turned([[r + 0.0003, low], [r + 0.0007, low + 0.0004], [r + 0.0007, high - 0.0004], [r + 0.0003, high]], { round: 0, worn: 0 });

/** `like` is a `grip:` of the pack on the −x side of its bottle; this one is so thick. */
const grips = (like: Matrix4, r: number): Matrix4 => like.clone().setPosition(new Vector3(-r, TAKEN, 0));

const COOLANT: readonly P2[] = [[0, 0.004], [0.031, 0.001], [0.0365, 0.005], [0.037, 0.012], [0.037, 0.062], [0.0345, 0.067], [0.037, 0.072], [0.0365, 0.112], [0.029, 0.142], [0.0145, 0.163], [0.0135, 0.18]];
/** One litre, with ribs for wet fingers. */
export function coolant(like: Matrix4): Looks {
  const cap = turned([[0.0155, 0.17], [0.0162, 0.1712], [0.0162, 0.186], [0.0145, 0.1885], [0, 0.189]], { segments: 26, worn: 0.6 }).of('bakelite', 'tomato');
  const open = turned([[0.0128, 0.166], [0.0141, 0.167], [0.0141, 0.181], [0.0122, 0.182], [0.0112, 0.176]], { segments: 24 }).of('resin', 'cream');
  return {
    solid: all(open, band(0.037, 0.017, 0.055).of('paper', 'paper_yellow'), band(0.0373, 0.0415, 0.048).of('paper', 'green'), band(0.0373, 0.0225, 0.0245).of('paper', 'green')).geometry(),
    glass: { geometry: turned(COOLANT, { segments: 34 }).of('resin', 'cream').geometry(), tint: 0.3, clean: 0.45 },
    stopper: cap.geometry(), grip: grips(like, 0.037),
  };
}

const PETROL: readonly P2[] = [[0, 0.007], [0.02, 0.004], [0.0245, 0.001], [0.0275, 0.005], [0.028, 0.012], [0.028, 0.108], [0.0265, 0.12], [0.017, 0.146], [0.0128, 0.164], [0.0122, 0.194], [0.0145, 0.196], [0.0145, 0.203], [0.0122, 0.205]];
/** Was lemonade once. */
export function petrol(like: Matrix4): Looks {
  // A twist of cloth is good enough for a cork.
  const rag = all(
    turned([[0.0095, 0.193], [0.0112, 0.2], [0.0105, 0.206], [0.0142, 0.213], [0.0118, 0.222], [0.0055, 0.2285], [0, 0.2295]], { segments: 13, round: 0.001 }).of('weave', 'rag_red'),
  );
  return {
    solid: all(band(0.028, 0.07, 0.094).of('paper', 'wool_cream'), band(0.0283, 0.0735, 0.0765).of('paper', 'red'), band(0.0283, 0.0875, 0.0905).of('paper', 'red')).geometry(),
    glass: { geometry: turned(PETROL, { segments: 30 }).of('lens', 'cream').geometry(), tint: 0.12, clean: 0.7 },
    stopper: rag.geometry(), grip: grips(like, 0.028),
  };
}

/** A spray can: its button looks away from the hand, and so does what comes out of it. */
export function cleaner(like: Matrix4): Looks {
  const steel = { segments: 34, worn: 0.5 } as const;
  return {
    solid: all(
      turned([[0, 0.0055], [0.0205, 0.003], [0.0245, 0.0008], [0.0268, 0.003], [0.0262, 0.0055], [0.0262, 0.0062]], steel).of('steel', 'aluminium'),
      turned([[0.0262, 0.006], [0.0262, 0.151]], { segments: 34, round: 0, worn: 0.35 }).of('paint', 'red'),
      band(0.0262, 0.052, 0.112).of('paint', 'cream'), band(0.0265, 0.097, 0.1035).of('paint', 'blue'), band(0.0265, 0.0605, 0.0625).of('paint', 'blue'),
      turned([[0.0264, 0.1505], [0.0272, 0.152], [0.0262, 0.1545], [0.0225, 0.162], [0.0145, 0.1668], [0.0138, 0.1695], [0.0065, 0.1702], [0.0062, 0.1705]], steel).of('steel', 'aluminium'),
      turned([[0.0082, 0.1705], [0.0086, 0.1712], [0.0084, 0.1835], [0.007, 0.1862], [0, 0.1868]], { segments: 20 }).of('bakelite', 'cream'),
      // The little black hole one looks for before pressing.
      turned([[0.0016, 0], [0.0016, 0.0006], [0, 0.0007]], { segments: 10, round: 0 }).of('rubber', 'soot').at(0.0083, 0.1805, 0, 0, 0, -90),
    ).geometry(),
    grip: grips(like, 0.0262),
  };
}
