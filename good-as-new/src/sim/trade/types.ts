/**
 * Parts, tools and the neighbours they come from. A part is one thing: it has a number, it is in one
 * place, and it remembers who had it before and what you gave for it. What is wrong with it is true
 * whether anybody knows or not. Money is in lira.
 */
import type { Act } from '../car/module.ts';
import type { Air, Observation, Test } from '../car/observe/types.ts';
import type { CarId, Grade, KindId, MaterialId, PartState, SlotId } from '../car/types.ts';
import type { PersonId } from '../people/types.ts';

// ---------------------------------------------------------------------------------------------
// What is written down (src/content/{stock,tools,riza}.ts)
// ---------------------------------------------------------------------------------------------

export type Neighbour = 'nurten' | 'riza' | 'vahit';
export type ToolId = string;
/** Somebody who goes for you. */
export type Runner = 'boy' | 'zeyno';

/** What a copy of this kind is worth. `fair` ones are what everybody expects of a copy. */
export type Copy = 'good' | 'fair' | 'poor';

/** What Vahit Usta does to it. */
export type Craft = 'solders' | 'presses' | 'skims' | 'welds' | 'grinds' | 'turns';

/** The three numbers of a part that can be wrong. */
export type Trait = 'wear' | 'damage' | 'dirt';
/** What one can do with a part in one's hands. */
export type How = 'spin' | 'rock' | 'look' | 'press' | 'sniff' | 'shake';

export interface Left {
  kind: KindId;
  grade: Grade;
  own?: Partial<Own>;
}

export interface Stock {
  /** What Sabri has left you. */
  shelf: readonly Left[];
  box: readonly Left[];
  /** `holds`: how often one can use it before it's gone. What comes from the `house` costs nothing and is there again in the morning. */
  materials: Record<MaterialId, { holds: number; price: number; from: 'nurten' | 'riza' | 'house' }>;
  /** What the factory takes off its own box for whoever mends for a living, as a share. The customer pays what the list says. */
  rebate: number;
  /** The copies that aren't what everybody expects of a copy. */
  copies: Record<KindId, Exclude<Copy, 'fair'>>;
  /** What can be mended on Vahit's bench, and what he takes for it. */
  mends: Record<KindId, { how: Craft; price: number }>;
  runners: Record<Runner, { coin: number; minutes: number; /** The scene of the plan with which they turn up. */ since?: string }>;
  /** Scenes of the plan during which a neighbour's shutter is down. */
  shut: Partial<Record<Neighbour, readonly string[]>>;
}

export interface ToolSpec {
  /** With its article. */
  name: string;
  price: number;
  /** It hangs there on the first morning. */
  first?: true;
  /** Who sells it, or gives it to you, and in which scene of the plan. */
  from?: PersonId;
  scene?: string;
  /** Ways of testing nobody has without it. Some of them only the later gauges know. */
  opens?: readonly (Test['kind'] | 'compression' | 'timing' | 'current')[];
  /** What is left of the minutes an act takes. */
  saves?: Partial<Record<Act['type'], number>>;
  /** It clicks when a bolt is right, and nobody goes past that by accident. */
  clicks?: true;
}

/** How a sort of part shows in one's hands what is wrong with it, besides what one sees on it (`KindSpec.shows`) and how far it rocks (`KindSpec.rocks`). */
export interface Feel {
  /** Has a shaft. */
  spins?: true;
  /** The number that fingers find in its rubber. */
  press?: Trait;
  sniff?: { of: Trait; smells: keyof Air };
  shake?: Trait;
}

export interface Table {
  /** What turns up on it, and how often against the others. */
  kinds: Record<KindId, Feel & { often: number }>;
  /** It has had one owner, and that was a doctor. */
  doctors: readonly string[];
  /** And this is all that he ever did with it. */
  lives: readonly string[];
}

export interface TradeContent {
  trade: { stock: Stock; tools: Record<ToolId, ToolSpec>; table: Table };
}

// ---------------------------------------------------------------------------------------------
// What is saved
// ---------------------------------------------------------------------------------------------

/** Counts through the whole game. */
export type ThingNo = number;

/** On the shelf, on the cloth beside the car it came out of, in the box with what is broken, in a car, or with a neighbour. */
export type Place = 'shelf' | 'cloth' | 'box' | 'car' | 'vahit' | 'riza';

/** What a part is like by itself. */
export type Own = Pick<PartState, 'wear' | 'damage' | 'dirt' | 'adjust' | 'baked' | 'soft'>;

export interface Thing {
  no: ThingNo;
  kind: KindId;
  grade: Grade;
  at: Place;
  /** Null while it sits in a car: then it is in `cars`, and nowhere else. No view may show these numbers. */
  own: Own | null;
  /** The car it sits in, or the last one it came out of, and since when. */
  car: { id: CarId; slot: SlotId; day: number } | null;
  /** Who had it before you: a neighbour, whoever owned the car, or null for what lay there before your time. */
  from: PersonId | null;
  paid: number;
  /** Since when it has been yours. */
  day: number;
  /** The day it was mended, or will be ready while it is still with him. */
  mended?: number;
  /** On Rıza's table. */
  offer?: Offer;
}

export interface Offer {
  /** What he wants for it, and what he would let it go for. */
  ask: number;
  floor: number;
  doctor: string;
  life: string;
  /** Mornings it has lain there. Every one of them it has had another doctor. */
  mornings: number;
  tried: How[];
  bids: number;
  /** It has been yours before. */
  yours?: true;
}

/** Something you want: a part by its number, a roll of something, or a tool. */
export type Wish = { kind: KindId; grade: 'original' | 'copy' } | { material: MaterialId } | { tool: ToolId };

/** Something that is on its way. */
export interface Errand {
  /** Null: ordered by telephone. It comes with whoever comes this way next. */
  who: Runner | null;
  what: { wish: Wish; paid: number; book: boolean }[];
  /** Nights from the first, and minutes since midnight. */
  left: { day: number; minute: number };
  back: { day: number; minute: number } | null;
  /** Jobs whose car somebody would have been watching meanwhile. */
  missed: number[];
}

/** A way on when there isn't enough in the tin for a part that has been promised. */
export type WayOn =
  /** On the book at Nurten's. */
  | { how: 'book'; who: 'nurten'; costs: number }
  /** One lies on Rıza's table. */
  | { how: 'used'; who: 'riza'; costs: number; thing: ThingNo }
  /** The old one, on Vahit's bench. */
  | { how: 'mend'; who: 'vahit'; costs: number }
  /** The owner pays for the part first. */
  | { how: 'ahead'; who: PersonId; costs: 0 }
  /** Rıza buys what lies in the box. */
  | { how: 'sell'; who: 'riza'; costs: 0 }
  /** Something from the shelf of tapes, and saying so. */
  | { how: 'patch'; who: 'sabri'; costs: 0 };

export interface Stuck {
  job: number;
  slot: SlotId;
  kind: KindId;
  /** What the cheapest new one costs. */
  needs: number;
  /** What there is instead, the best first. There is always one. */
  ways: WayOn[];
}

export interface Trade {
  things: Thing[];
  /** The number of the last thing there has been. */
  count: number;
  /** How often each roll and tin can still be used. */
  materials: Record<MaterialId, number>;
  tools: ToolId[];
  /** Where you stand when it isn't in your own shop, whether you have asked your question there, and since when you have been gone, in minutes from the first night. */
  out: { to: Neighbour; asked: boolean; since: number } | null;
  /** What Nurten has said about her copies. */
  told: Record<KindId, Copy>;
  /** At Nurten's. `looks`: Saturdays on which she had to look at you. `late`: and nothing more goes on it until it is paid. */
  book: { owes: number; looks: number; late: boolean };
  errands: Errand[];
  stuck: Stuck | null;
  /** The last morning on which everybody put out what they have. */
  morning: number;
}

/** Missing in a game without a shelf. There everything is simply there, as it always was. */
export interface TradeState {
  trade?: Trade;
}

// ---------------------------------------------------------------------------------------------
// Commands and events
// ---------------------------------------------------------------------------------------------

export type TradeCommand =
  /** Over to a neighbour, from one to the next, or home. */
  | { type: 'trade.go'; to: Neighbour | null }
  /** Over the counter of whoever you are with. `book`: put it on the book. */
  | { type: 'trade.buy'; what: Wish; book?: boolean }
  /** "Is the other one any good?" One question a visit. */
  | { type: 'trade.ask'; kind: KindId }
  /** By telephone, from Nurten. */
  | { type: 'trade.order'; what: readonly Wish[]; book?: boolean }
  /** Somebody else goes, to Nurten. */
  | { type: 'trade.send'; who: Runner; what: readonly Wish[]; book?: boolean }
  /** What you owe her, or some of it: with her, or wherever you are on a Saturday. */
  | { type: 'trade.settle'; amount?: number }
  /** Onto Vahit's bench. */
  | { type: 'trade.mend'; thing: ThingNo }
  /** To the scrap. */
  | { type: 'trade.throw'; thing: ThingNo }
  | { type: 'offer.try'; thing: ThingNo; how: How }
  /** "I'll give you so much for it." */
  | { type: 'offer.bid'; thing: ThingNo; price: number }
  | { type: 'offer.take'; thing: ThingNo }
  /** What you have taken off somebody's car, or don't need. */
  | { type: 'offer.sell'; thing: ThingNo }
  | { type: 'tool.give'; tool: ToolId; who: PersonId };

/** What everybody knows about a thing who has it in their hand. */
export interface Seen {
  thing: ThingNo;
  kind: KindId;
  grade: Grade;
}

export type TradeEvent =
  /** `alone`: whoever stays behind in your shop with their car. */
  | { type: 'trade.went'; to: Neighbour | null; from: Neighbour | null; alone: PersonId[]; minutes: number }
  /** The shutter over there is down today. */
  | { type: 'trade.shut'; who: Neighbour; minutes: number }
  /** `before`: how many of this kind you have had from them already. `errand`: it was brought. */
  | ({ type: 'trade.got'; from: Neighbour; paid: number; book: boolean; before: number; errand: boolean } & Seen)
  | { type: 'trade.stocked'; material: MaterialId; from: Neighbour; paid: number; book: boolean; errand: boolean }
  | { type: 'trade.tool'; tool: ToolId; from: PersonId; paid: number; book: boolean }
  /** Not enough in the tin. `credit`: whether it could go on the book. */
  | { type: 'trade.short'; who: Neighbour; price: number; left: number; credit: boolean }
  /** `before`: how many copies of this you have bought without asking. */
  | { type: 'trade.told'; kind: KindId; copy: Copy; before: number }
  /** `why`: something new went on it, it is Saturday, you didn't settle that day, or you have paid. */
  | { type: 'trade.owed'; owes: number; why: 'bought' | 'saturday' | 'late' | 'paid'; looks: number }
  /** What Rıza says about a part when you pick it up. `leaves`: what he doesn't mention. Whoever writes his lines needs that, no view may show it. */
  | ({ type: 'offer.shown'; ask: number; doctor: string; life: string; praises: Trait[]; leaves: Trait[]; mornings: number; yours: boolean } & Seen)
  /** `seen`: null if there is nothing to be learned that way, for a hose doesn't turn. */
  | ({ type: 'offer.tried'; how: How; seen: Observation | null; minutes: number } & Seen)
  /** `found`: what is wrong with it and he has seen you find. */
  | ({ type: 'offer.answered'; price: number; ask: number; takes: boolean; bids: number; found: Trait[] } & Seen)
  /** `scrap`: nobody will ever put that into a car again. `from`: whose car it came out of. */
  | ({ type: 'offer.bought'; got: number; scrap: boolean; from: PersonId | null } & Seen)
  /** He has had his thumb on it. `finds`: what is wrong with it. */
  | ({ type: 'vahit.took'; how: Craft; price: number; ready: number; finds: Trait[] } & Seen)
  | ({ type: 'vahit.no'; why: 'never' | 'too far' | 'sound'; finds: Trait[] } & Seen)
  /** He has brought it over. */
  | ({ type: 'mended'; how: Craft; from: PersonId | null } & Seen)
  /** `by`: not everybody who runs an errand is somebody with a car and an opinion. Null: by telephone. */
  | { type: 'errand.gone'; by: Runner | null; what: Wish[] }
  /** `by`: whoever brought it, the next customer for something ordered by telephone. Null: it lay there in the morning. */
  | { type: 'errand.back'; by: PersonId | Runner | null; what: Wish[]; missed: number[] }
  /** While you were out somebody has looked under their own bonnet. */
  | { type: 'shop.peeked'; job: number; who: PersonId; car: CarId }
  /** It is nobody's business any more: with its owner, in the scrap, or driven off with a car that has left town. */
  | ({ type: 'thing.gone'; to: PersonId | 'scrap' | 'away' } & Seen)
  | ({ type: 'trade.stuck' } & Stuck);
