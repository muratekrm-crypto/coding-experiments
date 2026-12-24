import type { ACT1 } from './data/act1.ts';
import type { ACT2 } from './data/act2.ts';
import type { ACT3 } from './data/act3.ts';
import type { ACT4, DISTRICTS } from './data/act4.ts';
import type { MOODS } from './data/stops.ts';

/** The rules of the game: pure, seeded, and without a picture. See docs/architecture.md. */
export { BOOK, Game, WHOLE, type Frozen, type Loaded } from './game.ts';
export type { Command, Refusal } from './commands.ts';
export type { Antic, Cue, GameEvent, GameEvents } from './events.ts';
export type { Bill, Receipt } from './fares.ts';
export type { Goal } from './goals.ts';
export type { Offer, Wall } from './shop.ts';
export type { Live } from './live.ts';
export type { Sheet, Stat } from './sheet.ts';
export type * from './state.ts';
export type { Glance } from './stops.ts';
export { glanceAtAlbum, type Album, type AlbumGlance, type PageGlance, type StampGlance } from './album.ts';
export { PAGES, STAMPS, type PageId, type StampDef, type StampId } from './data/stamps.ts';
export { SLOTS, type Condition, type Content, type KindDef, type Milestone, type MoodDef, type PartDef, type Slot } from './content.ts';
export type { Effect, Trigger } from './effects.ts';
export { air, EIGHTHS, EXHALE, judge, LONG_BEAT, type Moment } from './breath.ts';
export { FEEL } from './data/feel.ts';
export { NO, WHY } from './data/text.ts';
export { makeRulebook, type Rulebook } from './rulebook.ts';
export type { Act } from './acts/act.ts';
export type { Belly, DoughCommand, DoughEvent } from './acts/dough.ts';
export type { CityCommand, CityEvent, CityGlance, GiantGlance, Place, Stage } from './acts/city.ts';
export type { Gesture, RuleGlance, RuleId } from './acts/cityrules.ts';
export type { NightEvent, NightGlance, NightResult } from './acts/night.ts';
export { GUEST_SIGN, NIGHT, NIGHT_TALK, TITLES, VISITORS, WISHES, type Visitor, type WishDef } from './data/night.ts';
export { bringStamps, enterNight, loadNight, NIGHT_BOOK, nightOpen, nightSeed, NO_NIGHTS, packNights, startNight, unpackNights, type NightBook } from './nightshift.ts';
export type { Glimpse, Guide, InsideCommand, InsideEvent, Insight, TrickStep } from './acts/inside.ts';
export { TRICK, type TrickId } from './data/act3.ts';
export { SHOWN } from './acts/index.ts';
export { VERSION, type SaveError } from './save/save.ts';
export { behind, towards, worst, type Spot } from './play/dough.ts';
export { cityHint, type CityHint } from './play/city.ts';
export { below, comesOut, COMPASS, goesIn, here, knack, type Compass, type Knack } from './play/inside.ts';
export { respond, type Hint } from './play/moods.ts';
export { play, type Played, type Player, type Sight } from './play/player.ts';
export { SteadyHand, type Habits } from './play/steady.ts';

// The state has plain strings, so that saves of other versions can be read. These are for tables that must not miss any.
type Parts = (typeof ACT1.parts)[number];
export type KindId = (typeof ACT1.kinds)[number]['id'];
export type MoodId = (typeof MOODS)[number]['id'];
export type PartId = Parts['id'];
export type OpeningId = (typeof ACT1.openings)[number] | Extract<Parts['effects'][number], { type: 'opening' }>['opening'];
/** The same for Act II. */
export type DoughKindId = (typeof ACT2.kinds)[number]['id'];
export type DoughPartId = (typeof ACT2.parts)[number]['id'];
export type DoughMoodId = (typeof ACT2.moods)[number]['id'];
/** And for Act III. */
export type InsideKindId = (typeof ACT3.kinds)[number]['id'];
export type InsidePartId = (typeof ACT3.parts)[number]['id'];
export type InsideMoodId = (typeof ACT3.moods)[number]['id'];
/** And for Act IV. */
export type CityKindId = (typeof ACT4.kinds)[number]['id'];
export type CityPartId = (typeof ACT4.parts)[number]['id'];
export type DistrictId = (typeof DISTRICTS)[number]['id'];
