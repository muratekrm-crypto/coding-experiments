/**
 * What shoppers remark on, one key per cause. The words are in remarks.ts. Every remark tells the player something true
 * about the shop: `shopper.remarked` comes with the product or group it is about and the slot or place it happened at.
 */
export const remarkKeys = {
  /** It was on the list and cannot be found; they leave without it. */
  not_found: 'product',
  /** It used to stand here. */
  moved: 'product',
  /** The place is there, the tag is there, the goods are not. */
  empty: 'product',
  /** Has it in the hand and puts it back. */
  dear: 'product',
  /** Takes it, and is pleased about the price. */
  cheap: 'product',
  /** Something nice that was not on the list. */
  surprise: 'product',
  /** On the list, and found after looking for it. */
  found: 'product',
  /** Does not get at the shelf because others stand there. */
  crowded: 'place',
  /** Does not fit into an aisle with a pram or a wheelchair; or nobody does, or cartons are in the way. With a product if they were after one. */
  narrow: 'place',
  /** A dark corner. */
  dark: 'place',
  dirty: 'place',
  /** Has waited too long, sighs, and may leave everything on the counter. */
  waiting: 'place',
  /** Everything found, fair prices, quick service: comes back. */
  delighted: 'visit',
  /** Asks the player or staff for something. */
  asks: 'product',
  /** Has got an answer. */
  thanks: 'product',
} as const satisfies Record<string, 'product' | 'place' | 'visit'>;

export type RemarkKey = keyof typeof remarkKeys;
