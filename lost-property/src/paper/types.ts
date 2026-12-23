/**
 * How a document is described. First version by the lead; task 0.3 owns it from here.
 * A document has no words of its own: it names string keys and says how they are set.
 */
import type { Kit } from '../render/kit.ts';

export type StockId = 'form' | 'letter' | 'card' | 'ticket' | 'newsprint' | 'label' | 'ledger' | 'oilcloth' | 'telegram' | 'tissue' | 'wrapping' | 'photograph' | 'poster';
/** Type faces by job, not by name. See src/paper/fonts.ts. */
export type FaceId = 'form' | 'formItalic' | 'typewriter' | 'sign' | 'ticket' | 'news' | 'newsHead' | 'stencil' | 'ui';
/** Somebody's handwriting: a font plus habits (slant, size, pressure, ink, how steady, which letters stay open). See src/paper/hands.ts. */
export type HandId = string;

export interface Run {
  /** Region id. Default: the last part of the key. Long texts get one region per line of writing: id, id.2, id.3 … */
  id?: string;
  key?: string;
  /** Text that is not language, such as a serial number. */
  raw?: string;
  x: number; y: number; w?: number; h?: number;
  face?: FaceId; hand?: HandId;
  size: number; align?: 'left' | 'center' | 'right'; lead?: number; track?: number; rot?: number;
  ink?: string;
  /** 0..1. Below about .15 it can only be read by its pressure under a low lamp. */
  strength?: number;
  /** px the pen pressed into the paper. */
  press?: number;
}
export type Block = Run
  | { rule: [x0: number, y0: number, x1: number, y1: number]; width?: number; dotted?: boolean; double?: boolean }
  | { box: [x: number, y: number, w: number, h: number]; width?: number; id?: string }
  | { stamp: string; x: number; y: number; rot?: number; ink?: string; key?: string; wear?: number; id?: string }
  | { draw: (k: Kit) => void };

export type Wear = { fold: 'half' | 'thirds' | 'quarters' | [number, number, number, number][]; depth?: number } | { stain: [x: number, y: number, r: number]; kind?: 'tea' | 'water' | 'grease' } | { torn: 'top' | 'bottom' | 'left' | 'right' | 'corner' } | { wet: number } | { burnt: 'corner' | 'edge' } | { hole: [x: number, y: number, r: number] } | { dogear: true } | { crumple: number };

export interface Doc {
  id: string; w: number; h: number; stock: StockId;
  body: Block[]; back?: Block[];
  wear?: Wear[];
  /** Books: pages in order, each a list of blocks. */
  pages?: Block[][];
}
