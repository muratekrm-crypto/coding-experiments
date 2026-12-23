/** What a brand and a product have to say about their label. */
import type { BrandId, Ink, Product } from '../data/types';
import type { Press } from './press';
import type { Face } from './type';

/** What is particular to one product. Name, size and brand come from the product tables. */
export interface Label {
  /** One to three. Each brand says what the first, second and third are for. */
  inks: readonly [Ink, Ink?, Ink?];
  /** Colour of the unprinted sheet: 'paper' unless given. */
  paper?: Ink;
  /** What is in it. */
  contents: string;
  /** One line of instructions. */
  use: string;
  /** Something true, and preferably dry, for people who read packages. */
  aside: string;
  /** Every works numbers its labels: 'No. 7'. */
  number: string;
}

export interface Goods<L extends Label = Label> {
  product: Product;
  label: L;
  /** What the brand is called: only src/data/brands.ts knows, so that a name can be exchanged there. */
  maker: string;
}

export interface LabelBrand<L extends Label = Label> {
  id: BrandId;
  /** All typefaces it prints with; they are loaded before it draws. */
  faces: readonly Face[];
  /** Millimetres the plates may slip, 0.15 unless given; and how uneven the ink is, 1 unless given. */
  slip?: number;
  grain?: number;
  draw(press: Press, goods: Goods<L>): void;
  carton: CartonPrint<L>;
}

/** What a brand has printed on its brown cartons, see carton.ts. */
export interface CartonPrint<L extends Label = Label> {
  /** One dark enough for type on brown card, and one more for the picture. */
  inks(label: L): readonly [dark: Ink, second?: Ink];
  /** Of the name of the product, of numbers and small print. */
  face: Face;
  /** The name of the product, in its lines. */
  name(label: L): readonly string[];
  /** The name of the brand, its baseline beginning at the origin, capitals about 30 high and no more than 186 long. */
  sign(press: Press, ink: Ink, maker: string): void;
  /** About 100 × 100 around the origin. */
  picture(press: Press, goods: Goods<L>): void;
}
