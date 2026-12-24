/**
 * Every number the feeling hangs on. Seconds, metres and radians unless it says otherwise; a frame
 * is 1/60 s. Load 1 is a bolt as tight as it should be.
 *
 * What a tight 13 does on paper, in frames from the press, and what these numbers were set to match:
 *
 *    0      fingers close, ring starts down
 *    2-3    ring meets head: clink, half a millimetre of give
 *    3-10   load: handle bends, engine leans a hair, the hand falls behind the cursor, creak climbs
 *   10-16   stick: nothing turns, everything trembles
 *   16      first tick of the crack
 *   18      the bolt jumps, the handle springs back past straight, the engine swings, flecks fly
 *   20      the eye feels it
 *   24-28   ring lifts, fingers open
 *   28-46   the bolt spins up out of its hole
 *   46      pop, flick of the wrist
 *   62      it rings in the tray, and settles by 80
 */
export const LOAD = {
  /** Metres of pull at the hand for a load of 0.8. Up to there the pull is quick to answer. */
  quick: 0.036,
  /** Metres for each further unit. Slow, because that is where tight, right and too tight are. */
  fine: 0.1,
  /** The same for a thread that is past its warning: it gives, but nobody ruins one before they know what they are doing. */
  last: 0.2,
  /** Load per second at most: a flick still shows how the handle takes it. */
  climb: 13,
  /** The same above 1.1, where it takes a full second to ruin it. */
  warning: 0.3,
  /** No pull goes further than this, unless it was so tight before it began and somebody hangs on it for so many seconds. */
  tight: 0.9, enough: 1.15, hangs: 1,
  /** The turn of the hand against the ring, per unit of load. */
  bend: 0.135,
  most: 1.55,
} as const;

/**
 * Where a bolt stands. The machine only counts `turn`; these are the marks on it that a hand can feel.
 * On its last threads (`hangs`) it still keeps what it held where it is. At `last` whoever else is in the room has noticed.
 */
export const TURN = { hangs: 0.3, loose: 0.45, seated: 0.55, right: 1, warning: 1.1, last: 1.2, stripped: 1.4 } as const;

export const CRACK = {
  /** Holds on this long at full load: least, and more for a tight one. */
  stick: [0.05, 0.09],
  /** Load a bolt lets go at, times its turn. */
  hold: 1,
  /** The ring's own jump, on top of where the hand already wants to be. */
  kick: 9,
  /** Settles into its new place in this time. */
  swing: 0.2,
} as const;

/**
 * What one sees of a load without hearing anything. It gets harder: the knuckles go pale, the arm trembles. It is right:
 * the spanner stands, whatever the mouse does. Too much: it goes again, and shoulder and sleeve go after it.
 */
export const SHOWS = {
  /** Loads between which the blood leaves the knuckles. */
  pale: [0.4, 1],
  /** From right to `LOAD.enough` spanner and handle do only this share of what they would. */
  stands: 0.12,
  /** Past it the ring turns so many degrees more for each unit of load, crumbs fall from under the head, so many a second, and the shoulder comes after the hand, in metres. */
  goes: 36, crumbs: 22, coarse: 1.5, follows: 0.16,
  /** Metres higher, for whoever tightens leans over it: until it is right, and with all they have. The elbow goes along by so many degrees. */
  over: [0.12, 0.05], lifts: 20,
  /** What sits under the head is squeezed out all at once when it is right: so many crumbs, and so hard the handle jolts, in radians a second. */
  seats: 9, jolts: 1.6,
  /** Radians the spanner trembles in the hand, and metres the arm does, when it is hard and when it is about to give. */
  shakes: [0.012, 0.03], arm: [0.003, 0.007],
} as const;

export const SEIZED = { hold: 1.22, stick: 0.75, creep: 0.05 } as const;
/** A tired thread never gets hard: load no longer climbs with the pull, and the bolt keeps turning, so much a second at most. */
export const TIRED = { soft: 0.82, most: 0.96, gone: 1.18, turns: 0.8 } as const;

export const PULL = {
  /** Further pull after the crack that takes the bolt all the way out, and the speed that does it at once. */
  out: 0.026,
  flick: 0.42,
  /** This share of the pull in the right direction is enough to count in full. */
  sloppy: 0.3,
  /**
   * Less than this pulls along the handle: the spanner can't answer, and the hand slides on its shaft. Narrow, because
   * straight up is only 0.27 beside the handle of `alt_arm`, and up is how everybody pulls there.
   */
  along: 0.15,
  /** Metres of pull that say which way is meant, a dozen pixels. */
  means: 0.0085,
  /** Shares of its arc at which the handle begins when it is known which way it goes. For a person it begins in the middle. */
  starts: { undo: 0.12, 'do up': 0.78 },
  /** So far from the middle, as such a share, it still has room both ways: tightening takes 13 degrees, and 25 to ruin it. */
  room: 0.22,
  /** Over an empty hole a press gets so many seconds to become a pull that undoes, before the bolt goes in. */
  looks: 0.12,
  /** However quick a pull was, the ring gets so many seconds on the bolt for it. */
  owed: 0.2,
} as const;

/** A pull that goes on over other bolts. */
export const LINE = {
  /** Bolts of a kind somebody has done before it opens. */
  after: 2,
  /** And before a line does the last bit as well, over those that sit already. It feels nothing: so tight does it go, each up to that much differently, and so many seconds it hangs on one at most. */
  nips: 30, right: 1.02, differs: 0.05, most: 0.9,
  /** So tight are they run down. That's where they begin to feel hard, and the rest is a pull of one's own. */
  tight: 0.8,
  /** Metres of pull that say which way is meant. */
  means: 0.03,
  /** Seconds of pulling the other way after which that is meant. */
  minds: 0.25,
  /** Metres from the press where nobody is pulling any more: that far the way of the pull, beside it, and as cosine what "beside" is. */
  reach: { undo: 0.24, 'do up': 0.12 }, aside: 0.1, fan: 0.5,
  /** What is left of a pull of at least so many metres when a hand is back among neighbours that stand close by. */
  back: [0.6, 0.045],
} as const;

/** Degrees a loose bolt is turned before the fingers can do the rest: with a second stroke, or in one. */
export const TURNS = { free: 48, whole: 78 } as const;

/** On its last threads: so many metres out, after so many more turns, which take so many seconds, and this share as crooked as one without a thread. */
export const LAST = { out: 0.0045, turns: 1.5, long: 0.16, crooked: 0.35,
  /** One that shows how loose it is: turns it seems to have made by the time it comes out, and seconds until one sees it. */
  shown: 2.5, shows: 0.07 } as const;

/** With more waiting the hand saves this share of its time for each, up to so many. */
export const HURRY = { each: 0.09, most: 4 } as const;

/** Swings per second and how fast they die away. */
export const SWING = {
  handle: [13, 0.24], handleLoaded: [11, 0.9],
  engine: [8.5, 0.11], radiator: [12, 0.16], body: [14, 0.3], shield: [15, 0.13],
} as const;

/** Metres things give under a full load. */
export const GIVE = { engine: 0.0017, radiator: 0.0014, body: 0.0004, eye: 0.0014 } as const;

export const HAND = {
  /** Travel: least time, and more with the root of the way. Practice shortens it. */
  least: 0.1, further: 0.3,
  /** Height of the ring above a bolt the cursor is on. */
  ready: 0.012,
  /** The cursor rests this long on an empty hole before its bolt is fetched. */
  waits: 0.12,
  /** Heights of the picture a second. A faster cursor is only passing. */
  passes: 0.35,
  /** Seconds it stays where it was with nothing more to do, and how much longer it takes to go and rest. */
  lingers: 0.4, idles: 1.7,
  /** So far up, and so far along a bolt, a hand is clear of everything around it. */
  clear: 0.12,
  /** It goes along with a bolt only so far. A longer one comes out alone, or goes in. */
  rides: 0.05,
  /** Seconds a bolt is still a hand's after that has let go of it: its head may still tremble. */
  keeps: 0.4,
  /** How far the fingers of a hand with nothing in it are closed. */
  open: 0.25,
  /** How far such a hand draws back from what it has just let go. */
  away: 0.05,
  /** A hand that is laid round something without holding it: how far it is closed, and off it. */
  slack: 0.85, laid: 0.004,
} as const;

export const SPIN = {
  turns: 4, pitch: 0.0042, long: 0.35,
  /** Degrees the handle waggles for each turn, and how far it winds back meanwhile for the flick after it. */
  waggle: 3.6, winds: 13,
} as const;
export const GRAVITY = 9.81;
/** Bolts after which a hand is about two thirds as good as it gets. */
export const LEARN = 9;
/** How much of the time a practised hand saves. */
export const SAVES = 0.42;

/** Leaning on the alternator while its bolts still hold it. */
export const HELD = {
  /** Metres of pull that are all one can do, and the share of it from which iron answers. */
  hard: 0.06, answers: 0.5,
  /** Degrees it turns about the only bolt that holds, and with both of them. Then it is the engine that comes along, so many times as far as under a spanner. */
  one: 6, both: 0.3, engine: 2.4,
  /** It gives in jerks, so many a second, and creeps back by such a share until the next: degrees more each time, and degrees a second it is thrown. Each time the hand slips by so many degrees round it, until it has a hold again. */
  jerks: 4.5, creeps: 0.55, thrown: 90, slips: 5, most: 17,
  /** Seconds of that, and the hand slips off: metres to the side and up, seconds until it reaches out again and takes to get there, and what the engine feels of it. */
  holds: 0.62, flies: { far: 0.12, high: 0.03, breath: 0.55, back: 0.3, knocks: 0.05 },
  /**
   * Degrees the head of a bolt gives, crumbs a second that fall from it, how many burst from it with every jerk, and how coarse they are: whoever can't hear the
   * creak has nothing but them, two metres away. The one that has rusted in has more of everything.
   */
  gives: 5, crumbs: 8, bursts: 5, coarse: 1.8, seized: { gives: 6, crumbs: 16, bursts: 10, coarse: 2.4 },
} as const;

/** A bolt whose thread has gone. It hangs in its hole, and nobody takes it for a good one. */
export const GONE = {
  /** Degrees it leans, as long as it is no longer than `short`, and metres it stands out. */
  leans: 15, short: 0.026, out: 0.0032,
  /** Bright crumbs that jump out with it. */
  crumbs: 16,
} as const;

/** A finger on each bolt that holds what wouldn't come (`finding.ts`). */
export const FINDS = {
  /** Seconds on each, how often it goes to and fro in that time, how near is there, and the longest it may be on its way. */
  long: 0.62, turns: 2, near: 0.006, most: 0.8,
  /** Metres above the head, to either side, and short of it where nobody puts a finger. And the degrees the head gives. */
  above: 0.0015, goes: 0.0035, shy: 0.075, gives: 7,
  /** Crumbs for each time to and fro, and how coarse. */
  crumbs: 3, coarse: 1.8,
} as const;

/**
 * Bolts that hide behind something from where one stands: metres the eye has to go to see them. How
 * long that takes, and how long it stays there with nothing to do.
 */
export const CRANES = {
  to: { alt_pivot: [-0.18, 0.03, -0.02] } as Readonly<Record<string, readonly [number, number, number]>>,
  seconds: 0.5, stays: 4,
} as const;

export const BELT = {
  /** Where a finger meets the upper piece, from the pump to the alternator. */
  at: 0.52,
  /** Swings per second of a slack and of a tight one, and how fast they die away. A tight one goes on for a moment, like a string. */
  hum: { least: 7, most: 22, calm: 0.1, rings: 0.035 },
  /** Kind, colour and shine of old rubber, as the pack has it, and of its back, which is dusty and worn grey. */
  skin: [8, 55, 128, 0], back: [8, 10, 100, 0],
  /**
   * How much more it shows than the rules say: hanging, and under a finger while the eye doesn't lean in. When it does,
   * by so much, one sees the truth and it is as large.
   */
  shows: 1.5, lens: 1 / 1.5,
  /** Seconds the eye takes to lean in, and back. */
  leans: 0.25,
  /** Metres the upper piece hangs without any tension, and the tension from which it is straight. */
  sags: 0.026, straight: 0.7,
  /** Metres of finger after which nothing hangs any more. */
  takes: 0.006,
  /** A slack one that runs whips about by this much more than it would, or nobody would see it from where one stands. */
  whips: 2.2,
  /** Speed a tight one trembles with when a finger lets go of it. */
  trembles: 0.32,
  /** Degrees the alternator swings from hanging in its bracket to where the belt is just straight. */
  hangs: 6.5,
  /** Degrees more for each turn of the lever beyond that. The rubber gives that much. */
  gives: 1.1,
  /** Metres at the hand for all of the first part, and for each turn of the lever after it. */
  slack: 0.028, turn: 0.062,
  /** The most a lever can do, as the rules have it. */
  most: 2.6,
  /** How far a finger pulls before it has the belt over the edge. */
  walk: 0.035,
} as const;

/** The alternator, which has sat there for years. */
export const PART = {
  /** Degrees it rocks at first, and more with every time it has been rocked. */
  rocks: 1.6, more: 1.3,
  /** Let go of, it swings: times a second, and how soon it is tired of it. */
  swings: [5, 0.15],
  /** Metres at the hand for all of that, and metres of plain pull that count as rocking for as long as they last. */
  reach: 0.05, tug: 0.09,
  /** Rockings it takes. Steady pulling is worth so many a second. */
  sticks: 3, steady: 3.2,
  /** Share of `reach` one has to go back for it to count as the other way. */
  back: 0.55,
  /** It is heavy: every way takes this much longer than for an empty hand. */
  weight: 1.75,
  /** Metres it jumps when it lets go. */
  pop: 0.055,
  /** What its weight does to a hand: radians it turns in the grip and tips forward, metres it hangs lower. */
  turns: 0.17, tips: 0.06, sinks: 0.022,
  /** It is laid down with more care than anything else, and the hand stays on it until it lies still. */
  lays: 1.35, stays: 0.24,
} as const;
