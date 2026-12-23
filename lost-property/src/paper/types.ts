/**
 * How a document is described. A document has no words of its own: it names string keys and says how they are set.
 * All lengths are plate px at 100 % text size. x grows to the right, y downwards, angles in degrees, clockwise.
 * See docs/engine/paper.md for examples.
 */
import type { Kit, PlateDef } from '../render/kit.ts';

export type StockId = 'form' | 'letter' | 'card' | 'ticket' | 'newsprint' | 'label' | 'ledger' | 'oilcloth' | 'telegram' | 'tissue' | 'wrapping' | 'photograph' | 'poster';
/** Type faces by job, not by name. See src/paper/fonts.ts. */
export type FaceId =
  | 'form' | 'formItalic' | 'formBold' | 'formCaps' // printed forms, certificates, books; formCaps sets lower case as small capitals
  | 'typewriter'
  | 'sign' | 'enamel' //                               posters and doors; enamel plates and the company's own lettering
  | 'ticket' | 'ticketBold' //                         tickets, labels, small print in a plain face
  | 'news' | 'newsItalic' | 'newsBold' | 'newsHead' | 'newsFat' | 'masthead'
  | 'stencil'
  | 'ui' | 'uiBold';
/** Somebody's handwriting. See src/paper/hands.ts. */
export type HandId = string;
/** Gives the words of a key. */
export type Say = (key: string) => string;

export interface Tab { x: number; align?: 'left' | 'right' | 'center'; /** Fill the gap before it with dots. */ dots?: boolean }

/** How words are set. */
export interface Setting {
  face?: FaceId; hand?: HandId;
  /** Font size for print. For handwriting the size at which it reads like print of that size (evened out between hands). */
  size?: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  /** px from line to line. Default 1.28 × size for print, 1.35 for hands. */
  lead?: number;
  /** Extra px between letters. */
  track?: number;
  ink?: string;
  /** 0..1. Below about .15 it can only be read by its pressure under a low lamp. */
  strength?: number;
  /** px the pen, key or type pressed into the paper. */
  press?: number;
  /** First line moved in by this much; `hang` moves in all the others. */
  indent?: number; hang?: number;
  tabs?: Tab[];
  /** Set everything in capitals. The transcript keeps the string as it is written. */
  caps?: boolean;
  /** Crossed out as a whole; underlined as a whole. Parts: {~|words} and _words_ in the string. */
  struck?: boolean; underline?: boolean;
  /** Divide long words at line ends. Default: only in justified print. */
  hyphen?: boolean;
}

export interface Run extends Setting {
  /** Region id. Default: the last part of the key. Long texts get one region per line of writing: id, id.2, id.3 … */
  id?: string;
  key?: string;
  /** Text that is not language, such as a serial number. */
  raw?: string;
  /** y is the base line of the first line. With align center or right, x is the middle or the right end, unless w is given: then x is always the left side of the box. */
  x: number; y: number;
  /** Lines are broken at this width. */
  w?: number;
  /** Room for the lines, from the top of the first to the bottom of the last. More than that is reported. */
  h?: number;
  size: number;
  rot?: number;
}

/** A paragraph in a flow, or something that stands between paragraphs. */
export type Para =
  | (Setting & { id?: string; key?: string; raw?: string; before?: number; after?: number; /** Large first letter, this many lines deep. */ drop?: number; /** Keep with the next paragraph. */ keep?: boolean })
  | { line: 'thin' | 'thick' | 'double' | 'short' | 'dots'; before?: number; after?: number }
  | { space: number };

/** Paragraphs one under the other, in one or more columns. y is the upper edge. */
export interface Flow extends Setting { flow: Para[]; x: number; y: number; w: number; h?: number; cols?: number; gap?: number; /** A thin rule between columns. */ rules?: boolean; /** Make the columns equally long. */ even?: boolean }

/** A printed heading, a dotted line, and writing on it. y is the base line. */
export interface Field {
  field?: string; value?: string; raw?: string;
  x: number; y: number; w: number;
  /** Region of the writing. Default: last part of the value key. The heading gets `id.head`, the empty line `id`. */
  id?: string;
  hand?: HandId; face?: FaceId; size?: number; ink?: string; strength?: number; press?: number; struck?: boolean;
  headSize?: number; headFace?: FaceId;
  /** Number of dotted lines and their distance. */
  lines?: number; lead?: number;
  /** Where the writing starts, from x. Default: after the heading. Further lines start at `start2` (default 8). */
  start?: number; start2?: number;
  /** 'none' leaves out the dots. */
  dots?: 'dots' | 'line' | 'none';
}

export interface Col extends Setting { w: number; head?: string; /** Region id of the column; cells are `row.col`. */ id?: string }
/** Rows and columns with printed rules. y is the upper edge. A cell is a key, raw text, or its own setting. */
export interface Table extends Setting {
  table: Col[]; rows: { id?: string; cells: (string | null | (Setting & { key?: string; raw?: string; id?: string }))[]; h?: number }[];
  x: number; y: number; rowH: number; headH?: number; headFace?: FaceId; headSize?: number;
  /** Which rules are printed. */
  rules?: 'all' | 'cols' | 'none'; ruleInk?: string;
}

export type StampStyle = 'bar' | 'box' | 'round' | 'oval' | 'date' | 'plain';
export interface Stamp {
  stamp: StampStyle;
  /** The lines are divided by | in the string. round and oval: top | middle | bottom. */
  key?: string; raw?: string;
  /** The middle of the stamp. */
  x: number; y: number;
  /** Height of the largest letters. Default 34. */
  size?: number;
  rot?: number; ink?: string;
  /** 0 = fresh and even, 1 = a dry pad and a hurried hand. */
  wear?: number;
  id?: string;
}

export type Block = Run | Flow | Field | Table | Stamp
  | { rule: [x0: number, y0: number, x1: number, y1: number]; width?: number; dotted?: boolean; double?: boolean; /** A thick and a thin line. */ oxford?: boolean; ink?: string }
  | { box: [x: number, y: number, w: number, h: number]; width?: number; id?: string; double?: boolean; oxford?: boolean; round?: number; fill?: string; ink?: string }
  /** Anything else. Drawn in the coordinates of the document. `at` makes it a region, `alt` names it in the transcript. */
  | { draw: (k: Kit) => void; at?: [x: number, y: number, w: number, h: number]; id?: string; alt?: string };

export type Corner = 'tl' | 'tr' | 'br' | 'bl';
export type Wear =
  | { fold: 'half' | 'thirds' | 'quarters' | [number, number, number, number][]; depth?: number; id?: string }
  | { stain: [x: number, y: number, r: number]; kind?: 'tea' | 'water' | 'grease' | 'ink'; id?: string }
  /** `at`: which corner. Default: torn and burnt top right, dog-ear bottom right. On the back everything is mirrored. */
  | { torn: 'top' | 'bottom' | 'left' | 'right' | 'corner'; depth?: number; at?: Corner; id?: string }
  /** The sheet was wet: it cockles, and pen ink runs. 0..1 */
  | { wet: number }
  | { burnt: 'corner' | 'edge'; depth?: number; at?: Corner; id?: string }
  | { hole: [x: number, y: number, r: number]; id?: string }
  | { dogear: true | number; at?: Corner; id?: string }
  | { crumple: number };

/** Feint printed lines under everything, as on a ledger page or in an exercise book. */
export interface Ruled { from: number; lead: number; to?: number; x0?: number; x1?: number; ink?: string; /** Upright lines at these x. */ margins?: number[]; marginInk?: string }

export interface Doc {
  id: string; w: number; h: number; stock: StockId;
  body: Block[]; back?: Block[];
  /** Books: pages in order, each a list of blocks. `body` may then be empty. */
  pages?: Block[][];
  wear?: Wear[];
  /** Another colour of the same stock, such as a green ticket. */
  tint?: string;
  ruled?: Ruled;
  /** Corner radius, px. Default comes with the stock. */
  round?: number;
  /** At a larger text size the lines are broken again and the sheet grows downwards, instead of the whole sheet growing. For letters, telegrams, rules, books. */
  reflow?: boolean;
  seed?: string;
}

export interface PaperOptions {
  /** Text size, 1 = 100 % … 2 = 200 %. */
  text?: number;
  /** With `reflow`: a sheet that would become wider than this is kept to it. Default 840, or the width of the document if that is larger. */
  maxW?: number;
}

/** What can be pointed at. Later ones lie on top. `rot` turns it about its own middle. */
export interface RegionRect { id: string; x: number; y: number; w: number; h: number; rot?: number }
export interface Issue { side: string; id: string; kind: 'too wide' | 'too long' | 'off the sheet' | 'on another text' | 'same id twice' | 'no words' | 'sign missing'; by: number; text: string }
export interface Side {
  name: string; w: number; h: number;
  plate: PlateDef;
  /** Everything that can be pointed at, from the bottom to the top. Complete, also where the plate has more than it can hold. */
  regions: RegionRect[];
  pick(x: number, y: number): string;
}
export interface Paper { doc: Doc; text: number; front: Side; back?: Side; sides: Side[]; issues: Issue[] }
